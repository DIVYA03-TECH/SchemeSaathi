import express, { type Express, type Request, type Response } from 'express';
import {
  getAdminAuthStatus,
  isRequestAdminAuthorized,
  loginAdminWithSecret,
  logoutAdminToken,
  requireAdminAuth,
  setupInitialAdminPasscode,
} from './adminAuth.ts';
import {
  evaluateOpportunityEligibility,
  normalizeProfileInput,
} from './eligibilityEngine.ts';
import {
  runOfficialSourceIngestion,
  syncRegisteredSource,
  validateSafePublicUrl,
} from './officialIngestion.ts';
import { ingestionScheduler } from './scheduler.ts';
import {
  applyVerificationStatus,
  createSource,
  expirePastDeadlineOpportunities,
  getSourceById,
  getStoreStats,
  listExtractionJobs,
  listOpportunityAuditLogs,
  listSources,
  listStoredOpportunities,
  updateOpportunityReviewFields,
  updateSource,
  upsertOpportunities,
} from './store.ts';
import {
  FALLBACK_PORTAL_SOURCES,
  getAssistantAdminOverview,
  recordAssistantFeedback,
  recordDailyChatCount,
  reindexSaathiKnowledgeBase,
  resolveAssistantFeedbackItem,
  streamSaathiRagAnswer,
  type AssistantSourceCitation,
} from './saathiRag.ts';
import {
  checkSlidingWindowRateLimit,
  sanitizeUserMessage,
  validateSaathiQuestion,
} from './saathiSafety.ts';
import { verifyFirebaseIdToken } from './firebaseTokenVerifier.ts';
import {
  listAllUsersForAdmin,
  loginOrSignupWithGoogle,
  loginUser,
  logoutUserToken,
  requireUserAuth,
  signupUser,
  updateAuthenticatedUserProfile,
  type AuthenticatedUserRequest,
} from './userAuth.ts';
import type {
  OpportunityTypeFilter,
  RecommendationApiResponse,
  RecommendedOpportunityResponseItem,
  SourceCategory,
  SourceType,
  UserProfileInput,
  VerificationStatus,
} from './types.ts';

const VALID_TYPE_FILTERS = new Set<OpportunityTypeFilter>([
  'internships',
  'schemes',
  'scholarships',
  'apprenticeships',
  'all',
]);

const VALID_VERIFICATION_STATUSES = new Set<VerificationStatus>([
  'Discovered',
  'Pending Review',
  'Verified',
  'Rejected',
  'Expired',
]);

function resolveTypeFilter(raw: unknown): OpportunityTypeFilter {
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase() as OpportunityTypeFilter;
    if (VALID_TYPE_FILTERS.has(lower)) return lower;
  }
  return 'all';
}

async function proxyToFastApi(
  req: Request,
  res: Response,
  fastApiBase: string,
): Promise<boolean> {
  try {
    const targetUrl = `${fastApiBase.replace(/\/$/, '')}${req.originalUrl}`;
    const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (req.headers['x-admin-key']) {
      headers['X-Admin-Key'] = String(req.headers['x-admin-key']);
    }
    if (req.headers.authorization) {
      headers.Authorization = String(req.headers.authorization);
    }

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
    });

    const contentType = upstream.headers.get('content-type') ?? 'application/json';
    const text = await upstream.text();
    res.status(upstream.status).set('Content-Type', contentType).send(text);
    return true;
  } catch (err) {
    res.status(502).json({
      error: 'Upstream FastAPI Error',
      message:
        err instanceof Error
          ? `Failed to reach FastAPI at ${fastApiBase}: ${err.message}`
          : `Failed to reach FastAPI at ${fastApiBase}`,
    });
    return true;
  }
}

export function createApiApp(options?: {
  fastApiUrl?: string;
  syncExecutor?: typeof syncRegisteredSource;
}): Express {
  const app = express();
  const fastApiUrl = options?.fastApiUrl?.trim();
  const syncExecutor = options?.syncExecutor ?? syncRegisteredSource;

  app.use(express.json({ limit: '2mb' }));

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin &&
      (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
        /^https:\/\/[a-zA-Z0-9-]+\.(?:asia-east1\.)?run\.app$/.test(origin))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Admin-Key',
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  if (fastApiUrl) {
    app.use('/api', async (req, res, next) => {
      if (req.path === '/ingestion/run' || req.path.startsWith('/admin/auth/')) {
        next();
        return;
      }
      await proxyToFastApi(req, res, fastApiUrl);
    });
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    expirePastDeadlineOpportunities();
    const stats = getStoreStats();
    res.json({
      status: 'ok',
      service: 'India Schemes & Internships Intelligence Portal API',
      backend: fastApiUrl ? 'fastapi-proxy' : 'node-express',
      gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      database: {
        total_opportunities: stats.total,
        verified_opportunities: stats.verified,
        pending_review_opportunities: stats.pendingReview,
        discovered_opportunities: stats.discovered,
        rejected_opportunities: stats.rejected,
        expired_opportunities: stats.expired,
        by_type: stats.byType,
        by_scheme_category: stats.bySchemeCategory,
        last_ingested_at_by_type: stats.lastIngestedAtByType,
      },
    });
  });

  app.get('/api/opportunities', (req: Request, res: Response) => {
    expirePastDeadlineOpportunities();
    const opportunityType = req.query.opportunity_type
      ? resolveTypeFilter(req.query.opportunity_type)
      : undefined;
    const schemeCategory =
      typeof req.query.scheme_category === 'string' &&
      req.query.scheme_category.trim()
        ? req.query.scheme_category.trim()
        : undefined;
    const state =
      typeof req.query.state === 'string' ? req.query.state : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const sortParam =
      req.query.sort === 'latest' || req.query.sort === 'deadline'
        ? req.query.sort
        : undefined;
    const rawLimit =
      typeof req.query.limit === 'string'
        ? Number.parseInt(req.query.limit, 10)
        : undefined;
    const limit =
      typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(rawLimit, 1000)
        : undefined;

    // Only allow unverified records if the caller has valid admin authorization
    const wantsUnverified = req.query.verified_only === 'false';
    const verifiedOnly =
      wantsUnverified && isRequestAdminAuthorized(req) ? false : true;

    const allMatching = listStoredOpportunities({
      opportunityType,
      schemeCategory,
      verifiedOnly,
      state,
      q,
      sort: sortParam,
    });
    const items = limit ? allMatching.slice(0, limit) : allMatching;
    res.json({
      items,
      total: allMatching.length,
    });
  });

  app.post(
    '/api/opportunities/:id/verify',
    requireAdminAuth,
    (req: Request, res: Response) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id < 1) {
        res.status(400).json({ message: 'Invalid opportunity ID.' });
        return;
      }
      const requestedStatus = req.body?.verification_status as
        | VerificationStatus
        | undefined;
      let targetStatus: VerificationStatus;
      if (requestedStatus && VALID_VERIFICATION_STATUSES.has(requestedStatus)) {
        targetStatus = requestedStatus;
      } else {
        const verified =
          typeof req.body?.verified === 'boolean' ? req.body.verified : true;
        targetStatus = verified ? 'Verified' : 'Pending Review';
      }

      const updated = applyVerificationStatus(
        id,
        targetStatus,
        typeof req.body?.review_notes === 'string' ? req.body.review_notes : undefined,
        'admin',
      );
      if (!updated) {
        res.status(404).json({ message: `Opportunity ${id} not found.` });
        return;
      }
      res.json(updated);
    },
  );

  // ---------- Admin Authentication Routes ----------

  app.get('/api/admin/auth/status', (req: Request, res: Response) => {
    res.json(getAdminAuthStatus(req));
  });

  app.post('/api/admin/auth/setup', (req: Request, res: Response) => {
    try {
      const passcode = String(req.body?.passcode ?? '');
      const result = setupInitialAdminPasscode(passcode);
      res.status(201).json(result);
    } catch (err) {
      const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 400;
      res.status(statusCode).json({
        error: 'Admin Setup Error',
        message: err instanceof Error ? err.message : 'Unable to configure admin passcode.',
      });
    }
  });

  app.post('/api/admin/auth/login', (req: Request, res: Response) => {
    try {
      const secret = String(req.body?.secret ?? req.body?.passcode ?? '');
      const result = loginAdminWithSecret(secret);
      res.json(result);
    } catch (err) {
      const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 401;
      res.status(statusCode).json({
        error: 'Authentication Failed',
        message: err instanceof Error ? err.message : 'Invalid admin credentials.',
      });
    }
  });

  app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
    logoutAdminToken(req);
    res.json({ ok: true });
  });

  // ---------- Protected Admin Phase 14 Routes ----------

  app.get('/api/admin/sources', requireAdminAuth, (_req: Request, res: Response) => {
    const sources = listSources();
    res.json({
      registered_sources: sources,
      official_catalog_presets: sources.map((s) => ({
        key: s.name.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        name: s.name,
        source_url: s.source_url,
        category: s.category,
        source_type: s.source_type,
        government_level: s.government_level,
        state: s.state,
        access_status: s.access_status,
        notes: s.notes ?? '',
      })),
    });
  });

  app.post('/api/admin/sources', requireAdminAuth, (req: Request, res: Response) => {
    try {
      const name = String(req.body?.name ?? '').trim();
      const rawUrl = String(req.body?.source_url ?? '').trim();
      if (name.length < 2) {
        res.status(422).json({
          error: 'Validation Error',
          message: 'Source name must be at least 2 characters.',
        });
        return;
      }
      const safeUrl = validateSafePublicUrl(rawUrl);
      const created = createSource({
        name,
        source_url: safeUrl,
        category: (req.body?.category as SourceCategory) ?? 'all',
        source_type: (req.body?.source_type as SourceType) ?? 'webpage',
        government_level: req.body?.government_level ?? 'central',
        state: typeof req.body?.state === 'string' ? req.body.state : null,
        sync_interval_minutes:
          typeof req.body?.sync_interval_minutes === 'number'
            ? req.body.sync_interval_minutes
            : 1440,
        active: typeof req.body?.active === 'boolean' ? req.body.active : true,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : null,
      });
      res.status(201).json(created);
    } catch (err) {
      const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 400;
      res.status(statusCode).json({
        error: 'Source Registration Error',
        message: err instanceof Error ? err.message : 'Unable to register source.',
      });
    }
  });

  app.patch('/api/admin/sources/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isFinite(id) || id < 1) {
      res.status(400).json({ message: 'Invalid source ID.' });
      return;
    }
    try {
      const patch: Record<string, unknown> = {};
      if (typeof req.body?.name === 'string' && req.body.name.trim()) {
        patch.name = req.body.name.trim();
      }
      if (typeof req.body?.source_url === 'string' && req.body.source_url.trim()) {
        patch.source_url = validateSafePublicUrl(req.body.source_url);
      }
      if (typeof req.body?.category === 'string') patch.category = req.body.category;
      if (typeof req.body?.source_type === 'string') {
        patch.source_type = req.body.source_type;
      }
      if (typeof req.body?.government_level === 'string') {
        patch.government_level = req.body.government_level;
      }
      if (req.body?.state !== undefined) patch.state = req.body.state;
      if (typeof req.body?.sync_interval_minutes === 'number') {
        patch.sync_interval_minutes = Math.max(15, req.body.sync_interval_minutes);
      }
      if (typeof req.body?.active === 'boolean') patch.active = req.body.active;
      if (req.body?.notes !== undefined) patch.notes = req.body.notes;

      const updated = updateSource(id, patch);
      if (!updated) {
        res.status(404).json({ message: `Source ${id} not found.` });
        return;
      }
      res.json(updated);
    } catch (err) {
      const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 400;
      res.status(statusCode).json({
        error: 'Source Update Error',
        message: err instanceof Error ? err.message : 'Unable to update source.',
      });
    }
  });

  app.post(
    '/api/admin/sources/:id/sync',
    requireAdminAuth,
    async (req: Request, res: Response) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id < 1) {
        res.status(400).json({ message: 'Invalid source ID.' });
        return;
      }
      try {
        const result = await syncExecutor(id, { triggerType: 'manual' });
        res.json({
          source: result.source,
          job: result.job,
          opportunity_ids: result.records.map((r) => r.id),
          flagged_for_review_count: result.records.filter(
            (r) =>
              r.verification_status === 'Pending Review' ||
              r.verification_status === 'Discovered',
          ).length,
          message: result.message,
        });
      } catch (err) {
        const statusCode =
          (err as Error & { statusCode?: number }).statusCode ?? 500;
        res.status(statusCode).json({
          error: 'Source Sync Failed',
          message: err instanceof Error ? err.message : 'Sync failed.',
        });
      }
    },
  );

  app.post('/api/admin/sync-all', requireAdminAuth, async (_req: Request, res: Response) => {
    const summary = await ingestionScheduler.runDueSourcesOnce({
      forceAll: true,
      syncExecutor,
    });
    res.json(summary);
  });

  app.get('/api/admin/scheduler/status', requireAdminAuth, (_req: Request, res: Response) => {
    res.json(ingestionScheduler.getStatus());
  });

  app.get('/api/admin/extraction-history', requireAdminAuth, (req: Request, res: Response) => {
    const rawLimit =
      typeof req.query.limit === 'string'
        ? Number.parseInt(req.query.limit, 10)
        : 30;
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 30;
    res.json(listExtractionJobs(limit));
  });

  app.get('/api/admin/opportunities', requireAdminAuth, (req: Request, res: Response) => {
    expirePastDeadlineOpportunities();
    const rawVerStatus =
      typeof req.query.verification_status === 'string'
        ? req.query.verification_status.trim()
        : undefined;
    const verificationStatus =
      rawVerStatus && VALID_VERIFICATION_STATUSES.has(rawVerStatus as VerificationStatus)
        ? (rawVerStatus as VerificationStatus)
        : undefined;

    const opportunityType = req.query.opportunity_type
      ? resolveTypeFilter(req.query.opportunity_type)
      : undefined;
    const rawSourceId =
      typeof req.query.source_id === 'string'
        ? Number.parseInt(req.query.source_id, 10)
        : undefined;
    const q = typeof req.query.search === 'string' ? req.query.search : undefined;
    const rawLimit =
      typeof req.query.limit === 'string'
        ? Number.parseInt(req.query.limit, 10)
        : 200;
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 200) : 200;

    const all = listStoredOpportunities({
      verifiedOnly: false,
      verificationStatus,
      opportunityType,
      sourceId: Number.isFinite(rawSourceId) ? rawSourceId : undefined,
      q,
      sort: 'latest',
    });

    res.json({
      items: all.slice(0, limit),
      total: all.length,
    });
  });

  app.patch('/api/admin/opportunities/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isFinite(id) || id < 1) {
      res.status(400).json({ message: 'Invalid opportunity ID.' });
      return;
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      if (typeof body.application_url === 'string' && body.application_url.trim()) {
        body.application_url = validateSafePublicUrl(body.application_url);
      }
      if (typeof body.source_url === 'string' && body.source_url.trim()) {
        body.source_url = validateSafePublicUrl(body.source_url);
      }

      const updated = updateOpportunityReviewFields(id, body, 'admin');
      if (!updated) {
        res.status(404).json({ message: `Opportunity ${id} not found.` });
        return;
      }
      res.json(updated);
    } catch (err) {
      const statusCode =
        (err as Error & { statusCode?: number }).statusCode ?? 400;
      res.status(statusCode).json({
        error: 'Update Failed',
        message: err instanceof Error ? err.message : 'Unable to update record.',
      });
    }
  });

  app.post(
    '/api/admin/opportunities/:id/verify',
    requireAdminAuth,
    (req: Request, res: Response) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id < 1) {
        res.status(400).json({ message: 'Invalid opportunity ID.' });
        return;
      }
      const rawStatus = req.body?.verification_status as VerificationStatus | undefined;
      let targetStatus: VerificationStatus;
      if (rawStatus && VALID_VERIFICATION_STATUSES.has(rawStatus)) {
        targetStatus = rawStatus;
      } else {
        const approved =
          typeof req.body?.approved === 'boolean'
            ? req.body.approved
            : typeof req.body?.verified === 'boolean'
              ? req.body.verified
              : true;
        targetStatus = approved ? 'Verified' : 'Rejected';
      }

      const updated = applyVerificationStatus(
        id,
        targetStatus,
        typeof req.body?.review_notes === 'string' ? req.body.review_notes : undefined,
        'admin',
      );
      if (!updated) {
        res.status(404).json({ message: `Opportunity ${id} not found.` });
        return;
      }
      res.json(updated);
    },
  );

  app.get(
    '/api/admin/opportunities/:id/audit',
    requireAdminAuth,
    (req: Request, res: Response) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id < 1) {
        res.status(400).json({ message: 'Invalid opportunity ID.' });
        return;
      }
      res.json(listOpportunityAuditLogs(id));
    },
  );

  app.post('/api/admin/ingest-catalog', requireAdminAuth, async (_req: Request, res: Response) => {
    const summary = await ingestionScheduler.runDueSourcesOnce({
      forceAll: true,
      syncExecutor,
    });
    res.json({
      portals_attempted: summary.attempted,
      portals_succeeded: summary.succeeded,
      skipped_locked: summary.skipped_locked,
      failed: summary.failed,
      expired_marked: summary.expired_marked,
    });
  });

  // ---------- Legacy Direct Trigger Kept For User Flow Compatibility ----------

  const inFlightIngestion = new Map<
    OpportunityTypeFilter,
    Promise<Awaited<ReturnType<typeof runOfficialSourceIngestion>>>
  >();

  app.post('/api/ingestion/run', async (req: Request, res: Response) => {
    try {
      const opportunityType = resolveTypeFilter(
        req.body?.opportunityType ?? req.body?.opportunity_type,
      );
      const rawProfile = (req.body?.profile ??
        req.body?.user_profile ??
        {}) as UserProfileInput;
      const profile = normalizeProfileInput(rawProfile);

      let ingestionPromise = inFlightIngestion.get(opportunityType);
      if (!ingestionPromise) {
        ingestionPromise = runOfficialSourceIngestion({
          opportunityType,
          profile,
        });
        inFlightIngestion.set(opportunityType, ingestionPromise);
      }

      let extraction: Awaited<ReturnType<typeof runOfficialSourceIngestion>>;
      try {
        extraction = await ingestionPromise;
      } finally {
        if (inFlightIngestion.get(opportunityType) === ingestionPromise) {
          inFlightIngestion.delete(opportunityType);
        }
      }

      const persisted = upsertOpportunities(
        extraction.opportunities,
        opportunityType,
        { preserveVerified: true, actor: 'system' },
      );

      const stats = getStoreStats();
      res.json({
        status: 'completed',
        opportunity_type: opportunityType,
        extracted_count: extraction.opportunities.length,
        created_count: persisted.created,
        updated_count: persisted.updated,
        total_verified_opportunities: stats.verified,
        grounded_sources: extraction.groundedSourceUrls,
        message: extraction.querySummary,
      });
    } catch (err) {
      res.status(500).json({
        error: 'Ingestion Failed',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to ingest opportunities from official portals.',
      });
    }
  });

  // ---------- Public Recommendations (Strictly Verified & Non-Expired) ----------

  app.post('/api/recommendations', (req: Request, res: Response) => {
    expirePastDeadlineOpportunities();

    const rawType = req.body?.opportunityType ?? req.body?.opportunity_type;
    if (
      rawType !== undefined &&
      (typeof rawType !== 'string' ||
        !VALID_TYPE_FILTERS.has(rawType.trim().toLowerCase() as OpportunityTypeFilter))
    ) {
      res.status(422).json({
        error: 'Validation Error',
        message: 'Invalid opportunityType provided.',
      });
      return;
    }

    const opportunityType = resolveTypeFilter(rawType);
    const rawSchemeCategory =
      req.body?.schemeCategory ?? req.body?.scheme_category;
    const schemeCategory =
      typeof rawSchemeCategory === 'string' &&
      rawSchemeCategory.trim() &&
      rawSchemeCategory.trim().toLowerCase() !== 'all'
        ? rawSchemeCategory.trim()
        : undefined;
    const includeIneligible = Boolean(
      req.body?.includeIneligible ?? req.body?.include_ineligible ?? false,
    );
    const rawProfile = (req.body?.profile ??
      req.body?.user_profile ??
      {}) as UserProfileInput;
    const profile = normalizeProfileInput(rawProfile);

    if (profile.age !== null && (profile.age < 14 || profile.age > 99)) {
      res.status(422).json({
        error: 'Validation Error',
        message: 'Age must be between 14 and 99.',
      });
      return;
    }

    if (profile.cgpa !== null && (profile.cgpa < 0 || profile.cgpa > 100)) {
      res.status(422).json({
        error: 'Validation Error',
        message: 'CGPA / Percentage must be between 0 and 100.',
      });
      return;
    }

    const categoryRecords = listStoredOpportunities({
      opportunityType,
      schemeCategory,
      verifiedOnly: true,
    });

    if (categoryRecords.length === 0) {
      const emptyPayload: RecommendationApiResponse = {
        profile_id: null,
        opportunities: [],
        total: 0,
        opportunity_type: opportunityType,
        eligibility_status: 'Not Evaluated',
        match_score: null,
        matching_explanation:
          'No verified records exist in the database for this category yet. Run official source ingestion to populate verified schemes and scholarships.',
        database_empty: true,
        total_verified_in_category: 0,
      };
      res.json(emptyPayload);
      return;
    }

    const stateFiltered = profile.state
      ? categoryRecords.filter(
          (opp) =>
            opp.state.toLowerCase() === 'all india' ||
            opp.state.toLowerCase() === profile.state.toLowerCase(),
        )
      : categoryRecords;

    const candidates =
      stateFiltered.length > 0 ? stateFiltered : categoryRecords;

    const evaluated: RecommendedOpportunityResponseItem[] = [];
    for (const opp of candidates) {
      if (opp.status === 'closed' && !includeIneligible) {
        continue;
      }

      const evalRes = evaluateOpportunityEligibility(opp, profile);
      if (!includeIneligible && evalRes.eligibility_status === 'Not Eligible') {
        continue;
      }

      evaluated.push({
        opportunity: opp,
        eligibility_status: evalRes.eligibility_status,
        eligibility_validated: evalRes.eligibility_validated,
        validated_conditions: evalRes.validated_conditions,
        missing_requirements: evalRes.missing_requirements,
        match_score: evalRes.match_score,
        score_breakdown: evalRes.score_breakdown,
        matching_explanation: evalRes.matching_explanation,
        eligibility_summary: evalRes.eligibility_summary,
        official_source_url: opp.source_url,
        application_url: opp.application_url,
        last_verified_at: opp.last_verified_at,
        citations: [
          {
            source_url: opp.source_url,
            chunk_excerpt: opp.eligibility.slice(0, 260),
            similarity_score: null,
          },
        ],
      });
    }

    evaluated.sort((a, b) => b.match_score - a.match_score);
    const topMatches = evaluated.slice(0, 200);

    if (topMatches.length === 0) {
      const noMatchPayload: RecommendationApiResponse = {
        profile_id: null,
        opportunities: [],
        total: 0,
        opportunity_type: opportunityType,
        eligibility_status: 'No Eligible Matches',
        match_score: null,
        matching_explanation: `Inspected ${candidates.length} verified records in the database, but none passed mandatory eligibility criteria for your profile.`,
        database_empty: false,
        total_verified_in_category: categoryRecords.length,
      };
      res.json(noMatchPayload);
      return;
    }

    const eligibleCount = topMatches.filter(
      (item) => item.eligibility_status === 'Eligible',
    ).length;
    const avgScore = Number(
      (
        topMatches.reduce((acc, item) => acc + item.match_score, 0) /
        topMatches.length
      ).toFixed(1),
    );

    const payload: RecommendationApiResponse = {
      profile_id: null,
      opportunities: topMatches,
      total: topMatches.length,
      opportunity_type: opportunityType,
      eligibility_status:
        eligibleCount > 0
          ? 'Eligible Matches Found'
          : 'Possibly Eligible Matches Found',
      match_score: avgScore,
      matching_explanation: `Evaluated ${candidates.length} verified official records and matched the top ${topMatches.length} opportunities based on your profile and eligibility.`,
      database_empty: false,
      total_verified_in_category: categoryRecords.length,
    };
    res.json(payload);
  });

  // ---------- Saathi Assistant (RAG Chat + Safety + Admin Analytics) ----------

  const VALID_ASSISTANT_LANGS = new Set([
    'en',
    'hi',
    'mr',
    'bn',
    'ta',
    'te',
    'gu',
    'pa',
  ]);

  const getClientIp = (req: Request): string => {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || 'unknown';
  };

  app.post('/api/assistant/ask', async (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const limitCheck = checkSlidingWindowRateLimit(
      `ask:${clientIp}`,
      25,
      10 * 60 * 1000,
    );
    if (!limitCheck.allowed) {
      res.status(429).json({
        error: 'Rate Limit Exceeded',
        message: `You have sent too many questions. Please wait ${limitCheck.retryAfterSeconds} seconds before trying again.`,
      });
      return;
    }

    const safety = validateSaathiQuestion(req.body?.question);
    if (!safety.allowed && (safety.blockType === 'empty' || safety.blockType === 'too_long')) {
      res.status(400).json({
        error: 'Validation Error',
        message: safety.replyMessage,
      });
      return;
    }

    const rawLang =
      typeof req.body?.language === 'string'
        ? req.body.language.trim().toLowerCase()
        : 'en';
    const language = VALID_ASSISTANT_LANGS.has(rawLang) ? rawLang : 'en';
    const savedState = sanitizeUserMessage(req.body?.savedState).slice(0, 80);
    const savedCategory = sanitizeUserMessage(req.body?.savedCategory).slice(0, 40);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    if (!safety.allowed) {
      recordDailyChatCount();
      writeEvent({ type: 'chunk', text: safety.replyMessage ?? '' });
      writeEvent({
        type: 'sources',
        sources:
          safety.blockType === 'medical_legal_financial' ||
          safety.blockType === 'prompt_injection'
            ? FALLBACK_PORTAL_SOURCES
            : [],
        unanswered: false,
      });
      writeEvent({ type: 'done' });
      res.end();
      return;
    }

    try {
      const result = await streamSaathiRagAnswer({
        question: safety.sanitizedText,
        language,
        savedState: savedState || undefined,
        savedCategory: savedCategory || undefined,
        onChunk: (tokenText) => {
          writeEvent({ type: 'chunk', text: tokenText });
        },
      });
      writeEvent({
        type: 'sources',
        sources: result.sources,
        unanswered: result.unanswered,
      });
      writeEvent({ type: 'done' });
      res.end();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Saathi Assistant encountered an unexpected error.';
      console.error('[Saathi Assistant Error]', msg);
      const clientMsg = msg.includes('GEMINI_API_KEY')
        ? 'Saathi AI service is not configured yet. You can still use Guided Check to match schemes.'
        : msg.includes('429') || msg.toLowerCase().includes('rate')
          ? 'Saathi Assistant is receiving many requests right now. Please wait a moment and try again.'
          : msg.includes('503') || msg.includes('UNAVAILABLE')
            ? 'Saathi AI model is temporarily busy due to high demand. Please try again in a few seconds, or use Guided Check.'
            : 'Saathi Assistant could not complete the request right now. Please try again or use the official website.';
      writeEvent({
        type: 'error',
        message: clientMsg,
      });
      writeEvent({ type: 'done' });
      res.end();
    }
  });

  app.post('/api/assistant/feedback', (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const limitCheck = checkSlidingWindowRateLimit(
      `feedback:${clientIp}`,
      40,
      10 * 60 * 1000,
    );
    if (!limitCheck.allowed) {
      res.status(429).json({
        error: 'Rate Limit Exceeded',
        message: `Please wait ${limitCheck.retryAfterSeconds} seconds before submitting more feedback.`,
      });
      return;
    }

    const rating = req.body?.rating;
    if (rating !== 'up' && rating !== 'down' && rating !== 'report') {
      res.status(400).json({
        error: 'Validation Error',
        message: 'Rating must be up, down, or report.',
      });
      return;
    }

    const question = sanitizeUserMessage(req.body?.question).slice(0, 600);
    const answer = sanitizeUserMessage(req.body?.answer).slice(0, 1200);
    if (!question || !answer) {
      res.status(400).json({
        error: 'Validation Error',
        message: 'Question and answer are required.',
      });
      return;
    }

    const rawSources = Array.isArray(req.body?.sources) ? req.body.sources : [];
    const cleanSources: AssistantSourceCitation[] = rawSources
      .slice(0, 5)
      .map((s: Record<string, unknown>) => ({
        name: sanitizeUserMessage(s?.name).slice(0, 160),
        officialUrl: sanitizeUserMessage(s?.officialUrl).slice(0, 300),
        lastVerifiedDate: sanitizeUserMessage(s?.lastVerifiedDate).slice(0, 32),
      }))
      .filter(
        (s: AssistantSourceCitation) =>
          Boolean(s.name) && /^https?:\/\//i.test(s.officialUrl),
      );

    const reason = req.body?.reason
      ? sanitizeUserMessage(req.body.reason).slice(0, 300)
      : null;
    const rawLang =
      typeof req.body?.language === 'string'
        ? req.body.language.trim().toLowerCase()
        : 'en';
    const language = VALID_ASSISTANT_LANGS.has(rawLang) ? rawLang : 'en';

    const saved = recordAssistantFeedback({
      rating,
      question,
      answer,
      sources: cleanSources,
      reason,
      language,
    });

    res.status(201).json({ ok: true, id: saved.id });
  });

  app.get('/api/admin/assistant/overview', requireAdminAuth, (_req: Request, res: Response) => {
    res.json(getAssistantAdminOverview());
  });

  app.post(
    '/api/admin/assistant/reindex',
    requireAdminAuth,
    async (_req: Request, res: Response) => {
      try {
        const summary = await reindexSaathiKnowledgeBase();
        res.json(summary);
      } catch (err) {
        res.status(500).json({
          error: 'Reindex Failed',
          message:
            err instanceof Error
              ? err.message
              : 'Failed to rebuild Saathi RAG index.',
        });
      }
    },
  );

  app.post(
    '/api/admin/assistant/feedback/:id/resolve',
    requireAdminAuth,
    (req: Request, res: Response) => {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id < 1) {
        res.status(400).json({ message: 'Invalid feedback ID.' });
        return;
      }
      const updated = resolveAssistantFeedbackItem(id);
      if (!updated) {
        res.status(404).json({ message: `Feedback item ${id} not found.` });
        return;
      }
      res.json(updated);
    },
  );

  // ---------- User Authentication & Profile Persistence ----------

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const limitCheck = checkSlidingWindowRateLimit(
      `user-signup:${clientIp}`,
      20,
      15 * 60 * 1000,
    );
    if (!limitCheck.allowed) {
      res.status(429).json({
        error: 'Rate Limit Exceeded',
        message: `Too many sign-up attempts. Please wait ${limitCheck.retryAfterSeconds} seconds.`,
      });
      return;
    }

    try {
      const result = signupUser({
        name: req.body?.name,
        email: req.body?.email,
        password: req.body?.password,
        opportunityType: req.body?.opportunityType,
        profileData: req.body?.profileData,
        savedOpportunities: req.body?.savedOpportunities,
      });
      res.status(201).json(result);
    } catch (err) {
      const status = (err as Error & { statusCode?: number }).statusCode ?? 400;
      res.status(status).json({
        error: status === 409 ? 'Account Exists' : 'Validation Error',
        message: err instanceof Error ? err.message : 'Unable to create account.',
      });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const limitCheck = checkSlidingWindowRateLimit(
      `user-login:${clientIp}`,
      30,
      15 * 60 * 1000,
    );
    if (!limitCheck.allowed) {
      res.status(429).json({
        error: 'Rate Limit Exceeded',
        message: `Too many login attempts. Please wait ${limitCheck.retryAfterSeconds} seconds.`,
      });
      return;
    }

    try {
      const result = loginUser({
        email: req.body?.email,
        password: req.body?.password,
        opportunityType: req.body?.opportunityType,
        profileData: req.body?.profileData,
        savedOpportunities: req.body?.savedOpportunities,
      });
      res.json(result);
    } catch (err) {
      const status = (err as Error & { statusCode?: number }).statusCode ?? 401;
      res.status(status).json({
        error: 'Unauthorized',
        message: err instanceof Error ? err.message : 'Invalid credentials.',
      });
    }
  });

  app.post('/api/auth/google', async (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const limitCheck = checkSlidingWindowRateLimit(
      `user-google:${clientIp}`,
      30,
      15 * 60 * 1000,
    );
    if (!limitCheck.allowed) {
      res.status(429).json({
        error: 'Rate Limit Exceeded',
        message: `Too many sign-in attempts. Please wait ${limitCheck.retryAfterSeconds} seconds.`,
      });
      return;
    }

    try {
      const identity = await verifyFirebaseIdToken(req.body?.idToken);
      const result = loginOrSignupWithGoogle({
        uid: identity.uid,
        email: identity.email,
        name: identity.name,
        picture: identity.picture,
        opportunityType: req.body?.opportunityType,
        profileData: req.body?.profileData,
        savedOpportunities: req.body?.savedOpportunities,
      });
      res.json(result);
    } catch (err) {
      const status = (err as Error & { statusCode?: number }).statusCode ?? 401;
      res.status(status).json({
        error: 'Unauthorized',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to verify your Google sign-in. Please try again.',
      });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    logoutUserToken(req);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireUserAuth, (req: AuthenticatedUserRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  app.put(
    '/api/auth/profile',
    requireUserAuth,
    (req: AuthenticatedUserRequest, res: Response) => {
      if (!req.authUser) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
      }
      const updated = updateAuthenticatedUserProfile(req.authUser.id, {
        name: req.body?.name,
        opportunityType: req.body?.opportunityType,
        profileData: req.body?.profileData,
        savedOpportunities: req.body?.savedOpportunities,
      });
      if (!updated) {
        res.status(404).json({ message: 'User account not found.' });
        return;
      }
      res.json({ user: updated });
    },
  );

  app.get('/api/admin/users', requireAdminAuth, (_req: Request, res: Response) => {
    const users = listAllUsersForAdmin();
    res.json({ users, total: users.length });
  });

  // Expose helper check to avoid unused import warning
  void getSourceById;

  return app;
}
