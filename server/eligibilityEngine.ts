import type {
  EligibilityLabel,
  MatchScoreBreakdown,
  NormalizedUserProfile,
  StoredOpportunity,
  UserProfileInput,
} from './types.ts';

const INCOME_UPPER_BOUNDS_INR: Record<string, number> = {
  'Below ₹1 Lakh': 100_000,
  '₹1 Lakh – ₹2.5 Lakh': 250_000,
  '₹2.5 Lakh – ₹5 Lakh': 500_000,
  '₹5 Lakh – ₹8 Lakh': 800_000,
  'Above ₹8 Lakh': 1_500_000,
};

const QUALIFICATION_RANKS: Array<[string, number]> = [
  ['10th', 1],
  ['secondary', 1],
  ['matric', 1],
  ['12th', 2],
  ['higher secondary', 2],
  ['intermediate', 2],
  ['iti', 3],
  ['vocational', 3],
  ['diploma', 3],
  ['undergraduate', 4],
  ['bachelor', 4],
  ['b.tech', 4],
  ['b.e', 4],
  ['b.sc', 4],
  ['b.com', 4],
  ['b.a', 4],
  ['graduate', 4],
  ['postgraduate', 5],
  ['master', 5],
  ['m.tech', 5],
  ['m.sc', 5],
  ['mba', 5],
  ['doctorate', 6],
  ['phd', 6],
];

const EXPERIENCE_MONTHS: Record<string, number> = {
  'Fresher / No prior experience': 0,
  'Less than 6 months': 3,
  '6 – 12 months': 9,
  '1 – 2 years': 18,
  'More than 2 years': 30,
};

export function normalizeProfileInput(
  raw: UserProfileInput,
): NormalizedUserProfile {
  const rawAge = raw.age;
  let parsedAge: number | null = null;
  if (typeof rawAge === 'number' && Number.isFinite(rawAge)) {
    parsedAge = rawAge;
  } else if (typeof rawAge === 'string' && rawAge.trim()) {
    const n = Number(rawAge.trim());
    if (Number.isFinite(n)) parsedAge = n;
  }

  const rawCgpa = raw.cgpa ?? raw.cgpaOrPercentage;
  let parsedCgpa: number | null = null;
  if (typeof rawCgpa === 'number' && Number.isFinite(rawCgpa)) {
    parsedCgpa = rawCgpa;
  } else if (typeof rawCgpa === 'string' && rawCgpa.trim()) {
    const cleaned = rawCgpa.trim().replace(/%$/, '').trim();
    const n = Number(cleaned);
    if (Number.isFinite(n)) parsedCgpa = n;
  }

  return {
    age: parsedAge,
    state: (raw.state ?? '').trim(),
    district: (raw.district ?? '').trim(),
    gender: (raw.gender ?? '').trim(),
    occupation: (raw.occupation ?? '').trim(),
    farmer_status: (raw.farmer_status ?? raw.farmerStatus ?? '').trim(),
    qualification: (raw.qualification ?? raw.highestQualification ?? '').trim(),
    academic_year: (raw.academic_year ?? raw.academicYear ?? '').trim(),
    branch: (raw.branch ?? raw.branchOrStream ?? '').trim(),
    cgpa: parsedCgpa,
    category: (raw.category ?? raw.socialCategory ?? '').trim(),
    family_income: (raw.family_income ?? raw.annualFamilyIncome ?? '').trim(),
    disability_status: (
      raw.disability_status ??
      raw.disabilityStatus ??
      ''
    ).trim(),
    interests: Array.isArray(raw.interests) ? raw.interests : [],
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    experience: (raw.experience ?? '').trim(),
    preferred_location: (
      raw.preferred_location ??
      raw.preferredLocation ??
      ''
    ).trim(),
    preferred_mode: (raw.preferred_mode ?? raw.preferredMode ?? '').trim(),
  };
}

function inferQualificationRank(text?: string | null): number | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  const matched = QUALIFICATION_RANKS.filter(([token]) =>
    lower.includes(token),
  ).map(([, rank]) => rank);
  return matched.length > 0 ? Math.max(...matched) : null;
}

function tokenize(text?: string | null): Set<string> {
  if (!text) return new Set();
  const matches = text.toLowerCase().match(/[a-z0-9+#]+/g) ?? [];
  return new Set(matches.filter((token) => token.length > 1));
}

function computeFreshnessScore(opp: StoredOpportunity): number {
  const ref = opp.last_verified_at || opp.updated_at || opp.created_at;
  if (!ref) return 1.0;
  const parsed = Date.parse(ref);
  if (Number.isNaN(parsed)) return 1.0;
  const daysOld = Math.max(0, (Date.now() - parsed) / (1000 * 60 * 60 * 24));
  if (daysOld <= 7) return 5.0;
  if (daysOld <= 30) return 4.0;
  if (daysOld <= 90) return 2.5;
  return 1.0;
}

export interface EligibilityEvaluationResult {
  eligibility_status: EligibilityLabel;
  eligibility_validated: boolean;
  validated_conditions: string[];
  missing_requirements: string[];
  disqualifications: string[];
  match_score: number;
  score_breakdown: MatchScoreBreakdown;
  matching_explanation: string;
  eligibility_summary: string;
}

export function evaluateOpportunityEligibility(
  opp: StoredOpportunity,
  profile: NormalizedUserProfile,
): EligibilityEvaluationResult {
  const validated_conditions: string[] = [];
  const missing_requirements: string[] = [];
  const disqualifications: string[] = [];

  // 1. Application deadline / closed / historical / discontinued status
  if (opp.source_trust_status === 'Discontinued') {
    disqualifications.push(
      'This scheme is marked Discontinued / Subsumed into a newer programme.',
    );
  } else if (opp.source_trust_status === 'Historical') {
    disqualifications.push(
      'This scheme is an archived Historical programme whose active phase has concluded.',
    );
  } else if (opp.status === 'closed') {
    disqualifications.push('Opportunity status is marked closed.');
  } else if (opp.application_deadline) {
    const deadlineMs = Date.parse(opp.application_deadline);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (!Number.isNaN(deadlineMs) && deadlineMs < todayStart.getTime()) {
      disqualifications.push(
        `Application deadline (${opp.application_deadline}) has passed.`,
      );
    }
  }

  // 2. Age requirements
  if (opp.age_min != null || opp.age_max != null) {
    if (profile.age == null) {
      missing_requirements.push(
        `Age (${opp.age_min ?? 'any'}–${opp.age_max ?? 'any'} years required)`,
      );
    } else {
      const minOk = opp.age_min == null || profile.age >= opp.age_min;
      const maxOk = opp.age_max == null || profile.age <= opp.age_max;
      if (minOk && maxOk) {
        validated_conditions.push(
          `Age ${profile.age} is within the allowed range.`,
        );
      } else {
        disqualifications.push(
          `Age ${profile.age} does not meet age requirement (${opp.age_min ?? 'any'}–${opp.age_max ?? 'any'}).`,
        );
      }
    }
  }

  // 3. State / UT eligibility
  if (opp.state.toLowerCase() === 'all india') {
    validated_conditions.push('Open to residents across All India.');
  } else if (!profile.state) {
    missing_requirements.push(`State / UT residency (${opp.state} required)`);
  } else if (opp.state.toLowerCase() === profile.state.toLowerCase()) {
    validated_conditions.push(`State / UT matches (${profile.state}).`);
  } else {
    disqualifications.push(
      `Restricted to ${opp.state} (your profile state is ${profile.state}).`,
    );
  }

  // 4. Educational qualification
  let qualMatchRatio = 0.5;
  if (opp.qualification) {
    if (!profile.qualification) {
      missing_requirements.push(
        `Educational qualification (${opp.qualification} required)`,
      );
      qualMatchRatio = 0.2;
    } else {
      const reqRank = inferQualificationRank(opp.qualification);
      const userRank = inferQualificationRank(profile.qualification);
      if (reqRank !== null && userRank !== null) {
        if (userRank >= reqRank) {
          validated_conditions.push(
            `Qualification (${profile.qualification}) meets minimum (${opp.qualification}).`,
          );
          qualMatchRatio = 1.0;
        } else {
          disqualifications.push(
            `Requires ${opp.qualification}; profile lists ${profile.qualification}.`,
          );
          qualMatchRatio = 0.0;
        }
      } else {
        const oppTokens = tokenize(opp.qualification);
        const userTokens = tokenize(profile.qualification);
        const hasOverlap = [...oppTokens].some((t) => userTokens.has(t));
        if (hasOverlap) {
          validated_conditions.push(
            `Qualification aligns with ${opp.qualification}.`,
          );
          qualMatchRatio = 1.0;
        } else {
          missing_requirements.push(
            `Confirm qualification equivalence for: ${opp.qualification}`,
          );
          qualMatchRatio = 0.5;
        }
      }
    }
  }

  // 5. Academic year
  if (opp.academic_year) {
    if (!profile.academic_year) {
      missing_requirements.push(
        `Academic year (${opp.academic_year} specified)`,
      );
    } else {
      const reqYr = opp.academic_year.toLowerCase();
      const userYr = profile.academic_year.toLowerCase();
      if (
        reqYr.includes(userYr) ||
        reqYr.includes('all') ||
        reqYr.includes('any') ||
        (reqYr.includes('pursuing') && !userYr.includes('graduated'))
      ) {
        validated_conditions.push(
          `Academic year (${profile.academic_year}) aligns.`,
        );
      } else {
        disqualifications.push(
          `Academic year (${profile.academic_year}) does not match ${opp.academic_year}.`,
        );
      }
    }
  }

  // 6. Degree / branch
  let branchBonus = 0.0;
  if (opp.branch) {
    if (!profile.branch) {
      missing_requirements.push(`Degree / branch / stream (${opp.branch})`);
    } else {
      const oppBranchTokens = tokenize(opp.branch);
      const userBranchTokens = tokenize(profile.branch);
      const isAll = oppBranchTokens.has('all') || oppBranchTokens.has('any');
      const technicalStreamAliases = new Set([
        'b.tech',
        'btech',
        'tech',
        'b.e',
        'be',
        'engineering',
        'technical',
        'computer',
        'cs',
        'cse',
        'it',
        'ece',
        'eee',
        'mechanical',
        'civil',
        'diploma',
        'polytechnic',
        'bca',
        'mca',
      ]);
      const academicStreamTokens = new Set([
        ...technicalStreamAliases,
        'science',
        'commerce',
        'arts',
        'humanities',
        'management',
        'business',
        'finance',
        'accounting',
        'law',
        'medical',
        'pharmacy',
        'agriculture',
        'architecture',
        'mathematics',
        'statistics',
        'economics',
        'mba',
        'bba',
        'bcom',
        'bsc',
        'msc',
      ]);
      const oppIsAcademicStream = [...oppBranchTokens].some((t) =>
        academicStreamTokens.has(t),
      );
      const oppIsTechnical = [...oppBranchTokens].some((t) =>
        technicalStreamAliases.has(t),
      );
      const userIsTechnical = [...userBranchTokens].some((t) =>
        technicalStreamAliases.has(t),
      );
      const hasOverlap =
        [...oppBranchTokens].some((t) => userBranchTokens.has(t)) ||
        (oppIsTechnical && userIsTechnical);
      if (isAll) {
        validated_conditions.push('Open to all academic branches.');
        branchBonus = 1.0;
      } else if (hasOverlap) {
        validated_conditions.push(
          `Branch (${profile.branch}) matches ${opp.branch}.`,
        );
        branchBonus = 1.0;
      } else if (opp.opportunity_type === 'internship' && !oppIsAcademicStream) {
        // Skill tags stored in branch should surface as preferred skills rather than hard degree disqualifications
        missing_requirements.push(
          `Preferred skills / domain (${opp.branch})`,
        );
        branchBonus = 0.25;
      } else {
        disqualifications.push(
          `Branch restriction (${opp.branch}) does not match ${profile.branch}.`,
        );
      }
    }
  }

  // 7. Minimum CGPA / percentage
  if (opp.minimum_cgpa != null) {
    if (profile.cgpa == null) {
      missing_requirements.push(
        `Minimum CGPA / percentage (${opp.minimum_cgpa} required)`,
      );
    } else {
      const normalizedUser =
        profile.cgpa > 10.0 ? profile.cgpa / 10.0 : profile.cgpa;
      const normalizedReq =
        opp.minimum_cgpa > 10.0 ? opp.minimum_cgpa / 10.0 : opp.minimum_cgpa;
      if (normalizedUser >= normalizedReq) {
        validated_conditions.push(
          `Academic score (${profile.cgpa}) meets minimum ${opp.minimum_cgpa}.`,
        );
      } else {
        disqualifications.push(
          `Academic score (${profile.cgpa}) is below minimum ${opp.minimum_cgpa}.`,
        );
      }
    }
  }

  // 8. Family income limit
  if (opp.income_limit != null) {
    if (!profile.family_income) {
      missing_requirements.push(
        `Annual family income (must be ≤ ₹${opp.income_limit.toLocaleString('en-IN')})`,
      );
    } else {
      const estimatedIncome = INCOME_UPPER_BOUNDS_INR[profile.family_income];
      if (estimatedIncome == null) {
        missing_requirements.push(
          `Verify family income against ceiling of ₹${opp.income_limit.toLocaleString('en-IN')}`,
        );
      } else if (estimatedIncome <= opp.income_limit) {
        validated_conditions.push(
          `Family income (${profile.family_income}) is within ₹${opp.income_limit.toLocaleString('en-IN')} ceiling.`,
        );
      } else {
        disqualifications.push(
          `Family income (${profile.family_income}) exceeds limit of ₹${opp.income_limit.toLocaleString('en-IN')}.`,
        );
      }
    }
  }

  // 9. Gender eligibility
  if (
    opp.gender_eligibility &&
    !['all', 'any'].includes(opp.gender_eligibility.toLowerCase())
  ) {
    if (!profile.gender || profile.gender === 'Prefer not to say') {
      missing_requirements.push(
        `Gender eligibility (${opp.gender_eligibility})`,
      );
    } else if (
      opp.gender_eligibility
        .toLowerCase()
        .includes(profile.gender.toLowerCase())
    ) {
      validated_conditions.push(
        `Gender criteria (${opp.gender_eligibility}) matched.`,
      );
    } else {
      disqualifications.push(
        `Opportunity is restricted to ${opp.gender_eligibility}.`,
      );
    }
  }

  // 10. Social category eligibility
  if (opp.category_eligibility && opp.category_eligibility.length > 0) {
    const allowedLower = opp.category_eligibility.map((c) => c.toLowerCase());
    if (allowedLower.includes('all')) {
      validated_conditions.push('Open to all social categories.');
    } else if (!profile.category) {
      missing_requirements.push(
        `Social category (${opp.category_eligibility.join(', ')} eligible)`,
      );
    } else if (allowedLower.includes(profile.category.toLowerCase())) {
      validated_conditions.push(
        `Social category (${profile.category}) is eligible.`,
      );
    } else {
      disqualifications.push(
        `Restricted to categories: ${opp.category_eligibility.join(', ')}.`,
      );
    }
  }

  // 11. Disability eligibility
  if (
    opp.disability_eligibility &&
    !['none', 'all', 'any'].includes(opp.disability_eligibility.toLowerCase())
  ) {
    if (!profile.disability_status) {
      missing_requirements.push(
        `Disability status (${opp.disability_eligibility})`,
      );
    } else if (
      opp.disability_eligibility.toLowerCase().includes('pwbd') &&
      profile.disability_status.toLowerCase() === 'none'
    ) {
      disqualifications.push(
        `Restricted to Persons with Benchmark Disabilities (${opp.disability_eligibility}).`,
      );
    } else {
      validated_conditions.push('Disability eligibility condition matched.');
    }
  }

  // 12. Skills & experience checks
  const combinedOppText = `${opp.eligibility} ${opp.description}`.toLowerCase();
  if (opp.opportunity_type === 'internship' && profile.skills.length > 0) {
    const matchedSkills = profile.skills.filter((s) =>
      combinedOppText.includes(s.toLowerCase()),
    );
    if (matchedSkills.length > 0) {
      validated_conditions.push(
        `Skills match source requirements: ${matchedSkills.join(', ')}.`,
      );
    }
  }

  const expMatch = combinedOppText.match(
    /(\d+)\s*\+?\s*(year|years|month|months)\s*(of\s*)?experience/,
  );
  if (expMatch) {
    const qty = Number.parseInt(expMatch[1], 10);
    const unit = expMatch[2];
    const requiredMonths = unit.includes('year') ? qty * 12 : qty;
    if (!profile.experience) {
      missing_requirements.push(
        `Prior experience (${expMatch[0]} mentioned in source)`,
      );
    } else {
      const userMonths = EXPERIENCE_MONTHS[profile.experience] ?? 0;
      if (userMonths >= requiredMonths) {
        validated_conditions.push(
          `Experience (${profile.experience}) meets requirement.`,
        );
      } else {
        disqualifications.push(
          `Requires ${expMatch[0]}; profile indicates ${profile.experience}.`,
        );
      }
    }
  }

  // 13. Farmer status check (for agriculture / Kisan welfare schemes)
  if (opp.farmer_status_required) {
    const farmerLower = (profile.farmer_status ?? '').toLowerCase();
    const occLower = (profile.occupation ?? '').toLowerCase();
    const isFarmerByOccupation = occLower.includes('farmer') || occLower.includes('agricult');
    if (farmerLower === 'yes' || isFarmerByOccupation) {
      validated_conditions.push(
        'Farmer / agricultural household criterion satisfied.',
      );
    } else if (farmerLower === 'no') {
      disqualifications.push(
        'Requires farmer / agricultural landholding household status.',
      );
    } else {
      missing_requirements.push('Farmer / agricultural household status');
    }
  }

  // 14. Occupation eligibility check
  if (opp.occupation_eligibility && opp.occupation_eligibility.length > 0) {
    const allowedOccs = opp.occupation_eligibility.map((o) => o.toLowerCase());
    if (allowedOccs.includes('all')) {
      validated_conditions.push('Open to all occupations / citizens.');
    } else if (!profile.occupation) {
      missing_requirements.push(
        `Occupation (${opp.occupation_eligibility.join(', ')})`,
      );
    } else {
      const userOccLower = profile.occupation.toLowerCase();
      const occMatched = allowedOccs.some(
        (allowed) =>
          userOccLower.includes(allowed) || allowed.includes(userOccLower),
      );
      if (occMatched) {
        validated_conditions.push(
          `Occupation (${profile.occupation}) aligns with scheme target group.`,
        );
      } else {
        disqualifications.push(
          `Targeted for ${opp.occupation_eligibility.join(', ')} (profile lists ${profile.occupation}).`,
        );
      }
    }
  }

  // 15. Optional district matching (supports state/district-level notes without penalizing blank district)
  if (
    opp.district_eligibility &&
    !/all/i.test(opp.district_eligibility) &&
    opp.district_eligibility.trim().length > 0
  ) {
    if (!profile.district) {
      missing_requirements.push(
        `District applicability (${opp.district_eligibility})`,
      );
    } else if (
      opp.district_eligibility
        .toLowerCase()
        .includes(profile.district.toLowerCase())
    ) {
      validated_conditions.push(
        `District (${profile.district}) is covered.`,
      );
    } else {
      disqualifications.push(
        `Restricted to district(s): ${opp.district_eligibility}.`,
      );
    }
  } else if (profile.district) {
    validated_conditions.push(
      `Covers all districts in ${opp.state} (including ${profile.district}).`,
    );
  }

  // Classification
  let eligibility_status: EligibilityLabel;
  let eligibility_validated: boolean;
  if (disqualifications.length > 0) {
    eligibility_status = 'Not Eligible';
    eligibility_validated = true;
  } else if (
    missing_requirements.length > 0 ||
    validated_conditions.length === 0
  ) {
    eligibility_status = 'Possibly Eligible';
    eligibility_validated = false;
  } else {
    eligibility_status = 'Eligible';
    eligibility_validated = true;
  }

  // Weighted Match Score: 50% Eligibility + 20% Interest + 15% Qualification + 10% Location + 5% Freshness
  let eligibilityPts = 0;
  if (eligibility_status === 'Not Eligible') {
    eligibilityPts = 0;
  } else if (eligibility_status === 'Eligible') {
    eligibilityPts = 50;
  } else {
    const totalChecks = Math.max(
      1,
      validated_conditions.length + missing_requirements.length,
    );
    eligibilityPts = Number(
      (25 + 20 * (validated_conditions.length / totalChecks)).toFixed(1),
    );
  }

  const interestTokens = tokenize(
    [...profile.interests, ...profile.skills].join(' '),
  );
  const oppTokens = tokenize(
    `${opp.name} ${opp.description} ${opp.eligibility} ${opp.branch ?? ''}`,
  );
  let keywordRatio = 0.5;
  if (interestTokens.size > 0) {
    const overlapCount = [...interestTokens].filter((t) =>
      oppTokens.has(t),
    ).length;
    keywordRatio = Math.min(
      1.0,
      overlapCount / Math.max(1, Math.min(4, interestTokens.size)),
    );
  }
  const interestPts = Number((20 * keywordRatio).toFixed(1));
  const qualPts = Number(
    Math.min(15, qualMatchRatio * 10 + branchBonus * 5).toFixed(1),
  );

  let locationPts = 5.0;
  if (
    opp.state.toLowerCase() === 'all india' ||
    (profile.state && opp.state.toLowerCase() === profile.state.toLowerCase())
  ) {
    locationPts += 2.5;
  }
  if (
    profile.district &&
    (!opp.district_eligibility ||
      /all/i.test(opp.district_eligibility) ||
      opp.district_eligibility
        .toLowerCase()
        .includes(profile.district.toLowerCase()))
  ) {
    locationPts += 0.5;
  }
  if (profile.preferred_location && opp.location) {
    const prefLoc = profile.preferred_location.toLowerCase();
    if (
      opp.location.toLowerCase().includes(prefLoc) ||
      prefLoc.includes('anywhere')
    ) {
      locationPts += 1.5;
    }
  }
  if (
    profile.preferred_mode &&
    profile.preferred_mode.toLowerCase() !== 'any' &&
    opp.mode &&
    opp.mode.toLowerCase() === profile.preferred_mode.toLowerCase()
  ) {
    locationPts += 1.0;
  }
  locationPts = Number(Math.min(10, locationPts).toFixed(1));

  const freshnessPts = computeFreshnessScore(opp);

  let totalScore = Number(
    (
      eligibilityPts +
      interestPts +
      qualPts +
      locationPts +
      freshnessPts
    ).toFixed(1),
  );
  if (eligibility_status === 'Not Eligible') {
    totalScore = Math.min(totalScore, 25);
  }

  let matching_explanation: string;
  if (disqualifications.length > 0) {
    matching_explanation = `Not eligible: ${disqualifications.join(' ')}`;
  } else if (missing_requirements.length > 0) {
    const baseFacts =
      validated_conditions.length > 0
        ? validated_conditions.join(' ')
        : 'Potential match based on category and scope.';
    matching_explanation = `${baseFacts} Verification needed for: ${missing_requirements.join('; ')}.`;
  } else {
    matching_explanation = validated_conditions.join(' ');
  }

  return {
    eligibility_status,
    eligibility_validated,
    validated_conditions,
    missing_requirements,
    disqualifications,
    match_score: totalScore,
    score_breakdown: {
      eligibility_compatibility: eligibilityPts,
      interest_relevance: interestPts,
      qualification_relevance: qualPts,
      location_preference: locationPts,
      opportunity_freshness: freshnessPts,
    },
    matching_explanation,
    eligibility_summary: opp.eligibility,
  };
}
