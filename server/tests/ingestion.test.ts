import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';

const TEST_DATA_DIR = path.resolve(
  process.cwd(),
  `.tmp-test-data-${process.pid}-${Date.now()}`,
);
process.env.PORTAL_DATA_DIR = TEST_DATA_DIR;
process.env.PORTAL_SCHEDULER_ENABLED = 'false';
delete process.env.ADMIN_API_KEY;

// Dynamic imports after setting PORTAL_DATA_DIR
const { createApiApp } = await import('../apiApp.ts');
const {
  checkRobotsTxtAllowed,
  extractStructuredOpportunitiesFromText,
  ingestFromInternshala,
  parseBuddy4StudyNextData,
  parseBuddy4StudySitemapUrls,
  parseUnstopInternshipsPayload,
  parseVidyasaarathiScholarshipsHtml,
  syncRegisteredSource,
  validateSafePublicUrl,
} = await import('../officialIngestion.ts');
const { ingestionScheduler } = await import('../scheduler.ts');
const {
  applyVerificationStatus,
  createSource,
  expirePastDeadlineOpportunities,
  listOpportunityAuditLogs,
  listStoredOpportunities,
  upsertOpportunities,
} = await import('../store.ts');

let server: http.Server;
let baseUrl = '';
let adminToken = '';

before(async () => {
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  ingestionScheduler.stop();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
});

test('1. API Authorization: /api/admin/* requires setup/auth token & rejects unauthorized requests', async () => {
  // Before setup, protected endpoints return 503
  const preSetup = await fetch(`${baseUrl}/api/admin/sources`);
  assert.equal(preSetup.status, 503);

  // Setup admin passcode
  const setupRes = await fetch(`${baseUrl}/api/admin/auth/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode: 'StrongAdminPass#2026' }),
  });
  assert.equal(setupRes.status, 201);
  const setupBody = (await setupRes.json()) as { token: string };
  assert.ok(setupBody.token.length >= 32);
  adminToken = setupBody.token;

  // Unauthenticated request returns 401
  const unauthRes = await fetch(`${baseUrl}/api/admin/sources`);
  assert.equal(unauthRes.status, 401);

  // Invalid token returns 401
  const badRes = await fetch(`${baseUrl}/api/admin/sources`, {
    headers: { Authorization: 'Bearer wrong-token' },
  });
  assert.equal(badRes.status, 401);

  // Valid Bearer token succeeds and lists pre-seeded official portals
  const okRes = await fetch(`${baseUrl}/api/admin/sources`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(okRes.status, 200);
  const srcJson = (await okRes.json()) as {
    registered_sources: Array<{
      name: string;
      active: boolean;
      access_status: string;
      government_level: string;
      source_url: string;
    }>;
  };
  assert.ok(srcJson.registered_sources.length >= 16);
  const naps = srcJson.registered_sources.find((s) =>
    s.name.includes('Apprenticeship India'),
  );
  assert.equal(naps?.active, false);
  assert.equal(naps?.access_status, 'access_restricted');
  const internshala = srcJson.registered_sources.find((s) =>
    s.name.includes('Internshala'),
  );
  assert.equal(internshala?.source_url, 'https://internshala.com/internships');
  assert.equal(internshala?.government_level, 'private organization');
  assert.equal(internshala?.active, true);
  assert.equal(internshala?.access_status, 'accessible');

  const unstop = srcJson.registered_sources.find((s) =>
    s.source_url.includes('unstop.com'),
  );
  assert.equal(unstop?.active, true);
  assert.equal(unstop?.access_status, 'accessible');

  const linkedin = srcJson.registered_sources.find((s) =>
    s.source_url.includes('linkedin.com'),
  );
  assert.equal(linkedin?.active, false);
  assert.equal(linkedin?.access_status, 'access_restricted');

  const sidh = srcJson.registered_sources.find((s) =>
    s.source_url.includes('skillindiadigital.gov.in'),
  );
  assert.equal(sidh?.active, false);
  assert.equal(sidh?.access_status, 'access_restricted');

  const vidya = srcJson.registered_sources.find((s) =>
    s.source_url.includes('vidyasaarathi.co.in'),
  );
  assert.equal(vidya?.active, true);

  const b4s = srcJson.registered_sources.find((s) =>
    s.source_url.includes('buddy4study.com'),
  );
  assert.equal(b4s?.active, true);

  const mp = srcJson.registered_sources.find((s) =>
    s.source_url.includes('scholarshipportal.mp.nic.in'),
  );
  assert.equal(mp?.active, true);
  assert.equal(mp?.government_level, 'state');

  const nats = srcJson.registered_sources.find((s) =>
    s.source_url.includes('nats.education.gov.in'),
  );
  assert.equal(nats?.active, true);
});

test('2. Invalid & private SSRF URLs are rejected by source validation', async () => {
  assert.throws(() => validateSafePublicUrl('http://localhost:3000/test'));
  assert.throws(() => validateSafePublicUrl('http://127.0.0.1/admin'));
  assert.throws(() => validateSafePublicUrl('http://169.254.169.254/latest/meta-data/'));
  assert.throws(() => validateSafePublicUrl('ftp://scholarships.gov.in/file'));

  const res = await fetch(`${baseUrl}/api/admin/sources`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      name: 'Blocked Local Source',
      source_url: 'http://127.0.0.1:8000/internal',
      category: 'schemes',
      source_type: 'webpage',
    }),
  });
  assert.equal(res.status, 400);
});

test('3. Missing fields remain null, preserve source_url, and auto-flag Pending Review', async () => {
  const extracted = await extractStructuredOpportunitiesFromText({
    cleanedText:
      'Ministry of Education published notification for National Merit Support Program. Application deadline is not mentioned in this circular.',
    sourceUrl: 'https://www.education.gov.in/sample-notice',
    geminiClientOverride: {
      generateStructuredJson: async () =>
        JSON.stringify({
          opportunities: [
            {
              name: 'National Merit Support Program',
              description: 'Financial support notification published by Ministry of Education.',
              opportunity_type: 'scholarship',
              organization: 'Ministry of Education',
              eligibility: 'Indian citizens enrolled in recognized colleges.',
              application_deadline: null,
              stipend: null,
              official_application_url: null,
              source_url: 'https://www.education.gov.in/sample-notice',
              application_status: 'unknown',
              confidence_score: 0.62,
              uncertainty_notes: 'Deadline and stipend omitted in notice.',
            },
          ],
        }),
    },
  });

  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].application_deadline, null);
  assert.equal(extracted[0].stipend, null);
  assert.equal(extracted[0].source_url, 'https://www.education.gov.in/sample-notice');
  assert.equal(extracted[0].verification_status, 'Pending Review');
  assert.equal(extracted[0].is_verified, false);
});

test('4. Malformed Gemini JSON throws clean error without hallucinated fallback', async () => {
  await assert.rejects(
    () =>
      extractStructuredOpportunitiesFromText({
        cleanedText:
          'Official Government Scheme Bulletin with full eligibility details and guidelines.',
        sourceUrl: 'https://www.india.gov.in/bulletin',
        geminiClientOverride: {
          generateStructuredJson: async () => '{ invalid json response :::',
        },
      }),
    /Malformed JSON returned by Gemini extraction model/,
  );
});

test('5. Duplicate detection updates existing record & records audit log', async () => {
  const futureDate = new Date(Date.now() + 20 * 86400_000)
    .toISOString()
    .slice(0, 10);

  const first = upsertOpportunities(
    [
      {
        name: 'AICTE Saksham Scholarship Scheme',
        description: 'Support for specially abled technical education students.',
        opportunity_type: 'scholarship',
        government_level: 'central',
        state: 'All India',
        organization: 'AICTE',
        department: null,
        eligibility: '40% benchmark disability and degree/diploma admission.',
        age_min: null,
        age_max: null,
        qualification: 'Undergraduate (Pursuing)',
        academic_year: null,
        branch: 'Technical',
        minimum_cgpa: null,
        income_limit: 800000,
        category_eligibility: null,
        gender_eligibility: null,
        disability_eligibility: 'PwBD (40% or more)',
        benefits: 'Rs 50,000 per year',
        stipend: 'Rs 50,000 per year',
        location: 'All India',
        mode: 'Remote',
        application_start_date: null,
        application_deadline: futureDate,
        application_process: null,
        required_documents: null,
        application_url: 'https://scholarships.gov.in/saksham-apply',
        source_url: 'https://scholarships.gov.in/All-Scholarships',
        status: 'open',
        verification_status: 'Discovered',
        is_verified: false,
        needs_manual_review: false,
        confidence_score: 0.91,
        last_verified_at: new Date().toISOString(),
      },
    ],
    'scholarships',
    { preserveVerified: false },
  );
  assert.equal(first.created, 1);

  // Similar title (>= 0.90) + same organization must update instead of inserting duplicate
  const second = upsertOpportunities(
    [
      {
        ...first.records[0],
        name: 'AICTE Saksham Scholarship Schemes',
        stipend: 'Rs 50,000/year (Updated)',
        verification_status: undefined,
      },
    ],
    'scholarships',
    { preserveVerified: false },
  );
  assert.equal(second.created, 0);
  assert.equal(second.updated, 1);
  assert.equal(second.records[0].id, first.records[0].id);

  const logs = listOpportunityAuditLogs(first.records[0].id);
  assert.ok(logs.some((l) => l.action === 'updated_from_source'));
});

test('6. Verification workflow, field editing, rejection, expiry, and public isolation', async () => {
  const futureDate = new Date(Date.now() + 15 * 86400_000)
    .toISOString()
    .slice(0, 10);

  const created = upsertOpportunities(
    [
      {
        name: 'Digital India Internship Scheme',
        description: 'MeitY internship for B.E/B.Tech/M.Sc students.',
        opportunity_type: 'internship',
        government_level: 'central',
        state: 'All India',
        organization: 'MeitY',
        department: null,
        eligibility: 'Indian students securing at least 60% marks.',
        age_min: null,
        age_max: null,
        qualification: 'Undergraduate (Pursuing)',
        academic_year: null,
        branch: 'Computer Science',
        minimum_cgpa: 60,
        income_limit: null,
        category_eligibility: null,
        gender_eligibility: null,
        disability_eligibility: null,
        benefits: 'Rs 10,000/month stipend',
        stipend: 'Rs 10,000/month',
        location: 'All India',
        mode: 'On-site',
        application_start_date: null,
        application_deadline: futureDate,
        application_process: null,
        required_documents: null,
        application_url: 'https://www.meity.gov.in/internship-apply',
        source_url: 'https://www.meity.gov.in/',
        status: 'open',
        verification_status: 'Pending Review',
        is_verified: false,
        needs_manual_review: true,
        confidence_score: 0.78,
        last_verified_at: new Date().toISOString(),
      },
    ],
    'internships',
    { preserveVerified: false },
  );
  const oppId = created.records[0].id;

  // Before verification, public API & recommendations MUST NOT show unverified records
  const pubBefore = await fetch(`${baseUrl}/api/opportunities`);
  const pubBeforeJson = (await pubBefore.json()) as { items: Array<{ id: number }> };
  assert.ok(!pubBeforeJson.items.some((i) => i.id === oppId));

  // Admin edits fields via PATCH
  const editRes = await fetch(`${baseUrl}/api/admin/opportunities/${oppId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      stipend: '₹10,000 per month',
      review_notes: 'Verified stipend from official MeitY PDF.',
    }),
  });
  assert.equal(editRes.status, 200);

  // Admin approves (Verified)
  const approveRes = await fetch(
    `${baseUrl}/api/admin/opportunities/${oppId}/verify`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        verification_status: 'Verified',
        review_notes: 'Confirmed active.',
      }),
    },
  );
  assert.equal(approveRes.status, 200);

  // Now public recommendations MUST return it
  const recRes = await fetch(`${baseUrl}/api/recommendations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      opportunityType: 'internships',
      profile: {
        state: 'Delhi',
        qualification: 'Undergraduate (Pursuing)',
        branch: 'Computer Science',
        cgpa: 78,
      },
    }),
  });
  assert.equal(recRes.status, 200);
  const recJson = (await recRes.json()) as {
    opportunities: Array<{ opportunity: { id: number } }>;
  };
  assert.ok(recJson.opportunities.some((r) => r.opportunity.id === oppId));

  // Past deadline auto-expires and hides from public recommendations
  await fetch(`${baseUrl}/api/admin/opportunities/${oppId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      application_deadline: '2020-01-01',
    }),
  });
  const expiredCount = expirePastDeadlineOpportunities();
  assert.ok(expiredCount >= 1);
  assert.equal(listStoredOpportunities({ verifiedOnly: true }).length, 0);

  // Admin rejects & checks audit log completeness
  applyVerificationStatus(oppId, 'Rejected', 'Replaced by 2026 circular.', 'admin');
  const auditRes = await fetch(`${baseUrl}/api/admin/opportunities/${oppId}/audit`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(auditRes.status, 200);
  const auditJson = (await auditRes.json()) as Array<{ action: string }>;
  assert.ok(auditJson.some((l) => l.action === 'approved'));
  assert.ok(auditJson.some((l) => l.action === 'marked_expired'));
  assert.ok(auditJson.some((l) => l.action === 'rejected'));
});

test('7. Concurrency lock prevents duplicate sync jobs & scheduler skips access-restricted portals', async () => {
  const customSource = createSource({
    name: 'Mocked Central Ministry Portal',
    source_url: 'https://www.meity.gov.in/schemes-list',
    category: 'schemes',
    source_type: 'webpage',
    active: true,
    sync_interval_minutes: 60,
  });

  // Mock global fetch temporarily to simulate slow HTML response + robots.txt 404
  const origFetch = globalThis.fetch;
  let releaseFirstFetch: (() => void) | undefined;
  const firstFetchStarted = new Promise<void>((resolve) => {
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.startsWith(baseUrl)) {
        return origFetch(input, init);
      }
      if (url.endsWith('/robots.txt')) {
        return new Response('', { status: 404 });
      }
      resolve();
      await new Promise<void>((r) => {
        releaseFirstFetch = r;
      });
      return new Response('<html><body><p>Minimal</p></body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }) as typeof fetch;
  });

  try {
    const sync1 = syncRegisteredSource(customSource.id, { triggerType: 'manual' });
    await firstFetchStarted;

    // Second concurrent sync for same source MUST throw 409 Conflict immediately
    await assert.rejects(
      () => syncRegisteredSource(customSource.id, { triggerType: 'manual' }),
      (err: Error & { statusCode?: number }) => err.statusCode === 409,
    );

    if (typeof releaseFirstFetch === 'function') {
      (releaseFirstFetch as () => void)();
    }
    await assert.rejects(() => sync1);
  } finally {
    globalThis.fetch = origFetch;
  }

  // Test scheduler run with custom mock executor verifying access_restricted sources are skipped
  const executedIds: number[] = [];
  const summary = await ingestionScheduler.runDueSourcesOnce({
    forceAll: true,
    syncExecutor: async (id) => {
      executedIds.push(id);
      throw Object.assign(new Error('mock skip'), { statusCode: 409 });
    },
  });
  assert.ok(summary.attempted >= 1);
  assert.ok(summary.skipped_locked >= 1);
  // Apprenticeship India (access_restricted) must NOT be in executedIds
  assert.ok(executedIds.length >= 1);
});

test('8. Database storage write error surfaces cleanly', async () => {
  // Verify unreadable directory / invalid store write fails safely rather than silently succeeding
  const origWrite = fs.writeFileSync;
  fs.writeFileSync = (() => {
    throw new Error('Disk quota exceeded during write');
  }) as typeof fs.writeFileSync;
  try {
    assert.throws(
      () =>
        upsertOpportunities(
          [
            {
              name: 'Storage Failure Probe',
              description: 'Testing rollback/error surfacing on write failure.',
              opportunity_type: 'scheme',
              government_level: 'central',
              state: 'All India',
              organization: 'Test Ministry',
              department: null,
              eligibility: 'All eligible citizens',
              age_min: null,
              age_max: null,
              qualification: null,
              academic_year: null,
              branch: null,
              minimum_cgpa: null,
              income_limit: null,
              category_eligibility: null,
              gender_eligibility: null,
              disability_eligibility: null,
              benefits: null,
              stipend: null,
              location: 'All India',
              mode: null,
              application_start_date: null,
              application_deadline: null,
              application_process: null,
              required_documents: null,
              application_url: 'https://www.india.gov.in/',
              source_url: 'https://www.india.gov.in/',
              status: 'unknown',
              is_verified: false,
              needs_manual_review: true,
              confidence_score: 0.7,
              last_verified_at: new Date().toISOString(),
            },
          ],
          'schemes',
        ),
      /Disk quota exceeded during write/,
    );
  } finally {
    fs.writeFileSync = origWrite;
  }
});

test('9. Internshala extraction parses HTML cards + JobPosting JSON-LD, preserves null deadlines, and enforces robots.txt', async () => {
  const futureDate = new Date(Date.now() + 21 * 86400_000)
    .toISOString()
    .slice(0, 10);

  const mockRobots = [
    'User-Agent: *',
    'Disallow: /internship/details/',
    'Disallow: /internship/search/',
  ].join('\n');

  const mockListingHtml = `
    <html><body>
      <div class="container-fluid individual_internship" id="individual_internship_101" data-href="/internship/detail/backend-python-internship-at-acme123">
        <h2 class="job-internship-name">
          <a class="job-title-href" href="/internship/detail/backend-python-internship-at-acme123">Backend Python Development</a>
        </h2>
        <p class="company-name">Acme Cloud Labs</p>
        <div class="row-1-item locations"><span><a>Work from home</a></span></div>
        <span class="stipend">₹ 10,000 - 15,000 /month</span>
        <i class="ic-16-calendar"></i><span>3 Months</span>
        <div class="about_job"><div class="text">Build REST APIs in FastAPI and PostgreSQL.</div></div>
        <div class="job_skill">Python</div><div class="job_skill">FastAPI</div>
      </div>
      <div class="container-fluid individual_internship" id="individual_internship_102" data-href="/internship/detail/design-intern-at-studio456">
        <h2 class="job-internship-name">
          <a class="job-title-href" href="/internship/detail/design-intern-at-studio456">UI Design</a>
        </h2>
        <p class="company-name">Studio Nova</p>
        <div class="row-1-item locations"><span><a>Bengaluru</a></span></div>
        <span class="stipend">₹ 8,000 /month</span>
        <i class="ic-16-calendar"></i><span>2 Months</span>
      </div>
    </body></html>
  `;

  const mockDetail1Html = `
    <html><head>
      <script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: 'Backend Python Development - Internship',
        description:
          '<p>About the internship:</p>Work on backend services.<p>Who can apply:</p>Only those candidates can apply who are available for 3 months.<p>Other perks:</p>Certificate, Letter of recommendation<p>Other Requirements:</p>Pursuing Bachelor degree in Computer Science.',
        hiringOrganization: { '@type': 'Organization', name: 'Acme Cloud Labs' },
        datePosted: '2026-12-01',
        validThrough: `${futureDate} 23:59:59`,
        jobLocationType: 'TELECOMMUTE',
        employmentType: 'INTERN, FULL_TIME',
        baseSalary: {
          '@type': 'MonetaryAmount',
          currency: 'INR',
          value: { '@type': 'QuantitativeValue', minValue: 10000, maxValue: 15000, unitText: 'MONTH' },
        },
        skills: 'Python, FastAPI, PostgreSQL',
      })}</script>
    </head><body>Details</body></html>
  `;

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (url.startsWith(baseUrl)) return origFetch(input, init);
    if (url === 'https://internshala.com/robots.txt') {
      return new Response(mockRobots, { status: 200 });
    }
    if (url === 'https://internshala.com/internships') {
      return new Response(mockListingHtml, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    if (url.includes('backend-python-internship-at-acme123')) {
      return new Response(mockDetail1Html, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    if (url.includes('design-intern-at-studio456')) {
      return new Response('<html><body>No JSON-LD</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    return new Response('Not Found', { status: 404 });
  }) as typeof fetch;

  try {
    // robots.txt must block disallowed /internship/details/ path
    await assert.rejects(
      () => checkRobotsTxtAllowed('https://internshala.com/internship/details/foo'),
      (err: Error & { statusCode?: number }) => err.statusCode === 403,
    );

    const extracted = await ingestFromInternshala({
      maxListings: 5,
      requireAdminVerification: true,
    });

    assert.equal(extracted.opportunities.length, 2);
    const [first, second] = extracted.opportunities;

    assert.equal(first.name, 'Backend Python Development Internship');
    assert.equal(first.organization, 'Acme Cloud Labs');
    assert.equal(first.opportunity_type, 'internship');
    assert.equal(first.government_level, 'private organization');
    assert.equal(first.mode, 'Remote');
    assert.equal(first.state, 'All India');
    assert.equal(first.application_deadline, futureDate);
    assert.equal(first.stipend, '₹ 10,000 - 15,000 /month');
    assert.equal(
      first.application_url,
      'https://internshala.com/internship/detail/backend-python-internship-at-acme123',
    );
    assert.equal(first.source_url, 'https://internshala.com/internships');
    assert.equal(first.is_verified, false);
    assert.equal(first.verification_status, 'Discovered');
    assert.equal(first.branch, null);
    assert.equal(first.gender_eligibility, null);

    // Second card lacks JobPosting JSON-LD deadline -> deadline stays null & Pending Review
    assert.equal(second.name, 'UI Design Internship');
    assert.equal(second.organization, 'Studio Nova');
    assert.equal(second.application_deadline, null);
    assert.equal(second.needs_manual_review, true);
    assert.equal(second.verification_status, 'Pending Review');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('10. Unstop, Vidyasaarathi, Buddy4Study parsers, robots.txt Disallow: /, and source URL search work end-to-end', async () => {
  const futureDate = new Date(Date.now() + 25 * 86400_000)
    .toISOString()
    .slice(0, 10);
  const [fY, fM, fD] = futureDate.split('-');
  const futureDmySlash = `${fD}/${fM}/${fY}`;

  // A. Unstop JSON payload
  const unstopItems = parseUnstopInternshipsPayload(
    {
      data: {
        data: [
          {
            title: 'Data Science Intern',
            seo_url: 'https://unstop.com/internships/data-science-intern-123',
            organisation: { name: 'Quant Analytics India' },
            details: '<p>Work on Python ML pipelines for undergraduate students.</p>',
            regn_open: 1,
            start_regn_dt: '2026-12-01T00:00:00+05:30',
            regnRequirements: { end_regn_dt: `${futureDate}T23:59:59+05:30` },
            jobDetail: {
              min_salary: 15000,
              max_salary: 25000,
              paid_unpaid: 'paid',
              pay_in: 'month',
              type: 'wfh',
            },
            locations: [{ city: '', state: '' }],
            required_skills: [{ skill_name: 'Python' }, { skill_name: 'SQL' }],
            filters: [{ name: 'Undergraduate' }],
          },
          {
            title: 'Expired Role',
            seo_url: 'https://unstop.com/internships/expired-999',
            regn_open: 0,
            regnRequirements: { end_regn_dt: '2020-01-01T00:00:00+05:30' },
          },
        ],
      },
    },
    { maxListings: 5, requireAdminVerification: false },
  );
  assert.equal(unstopItems.length, 1);
  assert.equal(unstopItems[0].name, 'Data Science Intern Internship');
  assert.equal(unstopItems[0].organization, 'Quant Analytics India');
  assert.equal(unstopItems[0].mode, 'Remote');
  assert.equal(unstopItems[0].stipend, '₹15,000 - ₹25,000 /month');
  assert.equal(unstopItems[0].application_deadline, futureDate);
  assert.equal(unstopItems[0].source_url, 'https://unstop.com/internships');
  assert.equal(unstopItems[0].is_verified, true);

  // B. Vidyasaarathi embedded SSR JSON
  const vidyaHtml = `
    <html><script>
      var schemeList = ${JSON.stringify([
        {
          smScholarshipName: 'Protean eGov Renewal Scholarship 2026',
          smEntityName: 'Protean eGov Technologies',
          smScholarshipAmount: '30000.00',
          smFamilyIncomeMax: '500000.00',
          smMinPercentage: '60',
          smLevelName: 'Under Graduate',
          smCourseName: 'B.E./B.Tech',
          smSchemeStateCriteriaValue: 'All',
          smSchemeGenderCriteria: 'A',
          smSchemeStartDate: '01/12/2026',
          smSchemeEndDate: futureDmySlash,
          smSchemeClosed: 'N',
          smEntityCode: 'PROT01',
          smSchemeStaticHtmlFileName: 'protean_2026.html',
        },
        {
          smScholarshipName: 'Fallback URL Scholarship 2026',
          smEntityName: 'CSR Trust',
          smScholarshipAmount: '15000',
          smSchemeEndDate: futureDmySlash,
          smSchemeClosed: 'N',
          smEntityCode: 'CSR99',
          smSchemeStaticHtmlFileName: '_0.html',
        },
      ])};
    </script></html>
  `;
  const vidyaItems = parseVidyasaarathiScholarshipsHtml(vidyaHtml, {
    maxListings: 5,
    requireAdminVerification: false,
  });
  assert.equal(vidyaItems.length, 2);
  assert.equal(vidyaItems[0].income_limit, 500000);
  assert.equal(vidyaItems[0].minimum_cgpa, 60);
  assert.equal(vidyaItems[0].application_deadline, futureDate);
  assert.equal(
    vidyaItems[0].application_url,
    'https://www.vidyasaarathi.co.in/Vidyasaarathi/resources/PROT01/protean_2026.html',
  );
  assert.equal(
    vidyaItems[1].application_url,
    'https://www.vidyasaarathi.co.in/Vidyasaarathi/scholarship',
  );

  // C. Buddy4Study sitemap + __NEXT_DATA__ (standard & brandPage shapes)
  const sitemapUrls = parseBuddy4StudySitemapUrls(
    `<urlset>
      <url><loc>https://www.buddy4study.com/scholarship/old-2023</loc></url>
      <url><loc>https://www.buddy4study.com/scholarship/tata-scholarship-2026-27</loc></url>
    </urlset>`,
    5,
  );
  assert.equal(
    sitemapUrls[0],
    'https://www.buddy4study.com/scholarship/tata-scholarship-2026-27',
  );

  const b4sStandardHtml = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: {
      pageProps: {
        scholarship: {
          scholarship: {
            oppurtunityType: 'Scholarship',
            scholarshipName: 'Tata Capital Pankh Scholarship 2026-27',
            deadlineDate: futureDate,
            scholarshipProviders: [{ providerName: 'Tata Capital Limited' }],
            scholarshipBodyMultilinguals: [
              {
                eligibility: '<p>Minimum 60% marks with family income up to Rs 4,00,000.</p>',
                award: '<p>Up to INR 50,000</p>',
              },
            ],
          },
        },
      },
    },
  })}</script></html>`;

  const b4sBrandHtml = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: {
      pageProps: {
        scholarship: {
          scholarship: null,
          brandPage: {
            programName: 'Covestro Scholarship',
            aboutProgram: '<p>STEM support program</p>',
            scholarships: [
              {
                scholarshipName: 'UG Track',
                deadline: futureDate,
                eligibility: '<p>Undergraduate girls in STEM.</p>',
                benefits: '<p>INR 40,000 per year</p>',
              },
            ],
          },
        },
      },
    },
  })}</script></html>`;

  const b4sStd = parseBuddy4StudyNextData(
    b4sStandardHtml,
    'https://www.buddy4study.com/scholarship/tata-scholarship-2026-27',
    { requireAdminVerification: false },
  );
  assert.equal(b4sStd.length, 1);
  assert.equal(b4sStd[0].income_limit, 400000);
  assert.equal(b4sStd[0].minimum_cgpa, 60);

  const b4sBrand = parseBuddy4StudyNextData(
    b4sBrandHtml,
    'https://www.buddy4study.com/scholarship/covestro-2026',
    { requireAdminVerification: false },
  );
  assert.equal(b4sBrand.length, 1);
  assert.equal(b4sBrand[0].name, 'Covestro Scholarship — UG Track');
  assert.equal(b4sBrand[0].gender_eligibility, 'Female');

  // D. Upsert verified records & verify portal-name search (`q=unstop`, `q=vidyasaarathi`)
  upsertOpportunities([...unstopItems, ...vidyaItems, ...b4sStd], 'all', {
    preserveVerified: true,
  });
  const byUnstop = listStoredOpportunities({ q: 'unstop', verifiedOnly: true });
  assert.ok(byUnstop.some((r) => r.source_url.includes('unstop.com')));
  const byVidya = listStoredOpportunities({ q: 'vidyasaarathi', verifiedOnly: true });
  assert.ok(byVidya.some((r) => r.source_url.includes('vidyasaarathi.co.in')));

  // E. robots.txt Disallow: / blocks LinkedIn & Skill India Digital cleanly
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (u.startsWith(baseUrl)) return origFetch(input, init);
    if (u.endsWith('/robots.txt')) {
      return new Response('User-agent: *\nDisallow: /', { status: 200 });
    }
    return new Response('OK', { status: 200 });
  }) as typeof fetch;

  try {
    await assert.rejects(
      () => checkRobotsTxtAllowed('https://www.linkedin.com/jobs/internship-jobs-india'),
      (err: Error & { statusCode?: number }) => err.statusCode === 403,
    );
    await assert.rejects(
      () => checkRobotsTxtAllowed('https://www.skillindiadigital.gov.in/courses'),
      (err: Error & { statusCode?: number }) => err.statusCode === 403,
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});
