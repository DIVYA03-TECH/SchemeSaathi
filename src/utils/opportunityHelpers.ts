import type {
  ChecklistDocumentItem,
  EligibilityStatus,
  OpportunityFiltersState,
  OpportunityRecord,
} from '../types/portal';

/**
 * Never claim a user is "Eligible" unless validated conditions exist.
 */
export function resolveEligibilityStatus(
  opportunity: OpportunityRecord,
): EligibilityStatus {
  if (opportunity.eligibilityStatus === 'Not Eligible') {
    return 'Not Eligible';
  }
  if (
    opportunity.eligibilityStatus === 'Eligible' &&
    opportunity.eligibilityValidated &&
    opportunity.validatedConditions.length > 0
  ) {
    return 'Eligible';
  }
  return 'Possibly Eligible';
}

export function isValidOfficialUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getLocalizedOpportunityText(
  opportunity: OpportunityRecord,
  lang: string,
): { title: string; shortDescription: string; fullDescription: string } {
  const tr = opportunity.translations?.[lang];
  const fallbackHiName = lang === 'hi' ? opportunity.name_hi : undefined;
  const fallbackHiDesc = lang === 'hi' ? opportunity.description_hi : undefined;

  return {
    title: tr?.name || fallbackHiName || opportunity.title,
    shortDescription:
      tr?.shortDescription ||
      tr?.description ||
      fallbackHiDesc ||
      opportunity.shortDescription,
    fullDescription:
      tr?.description || fallbackHiDesc || opportunity.fullDescription,
  };
}

const DOCUMENT_TIP_RULES: Array<{ pattern: RegExp; tip: string }> = [
  {
    pattern: /aadhaar|aadhar|identity/i,
    tip: 'Keep mobile number linked for OTP / DigiLocker e-KYC.',
  },
  {
    pattern: /income/i,
    tip: 'Get this issued from your Tehsil / SDM / Jan Seva Kendra office.',
  },
  {
    pattern: /caste|category|sc|st|obc|ews/i,
    tip: 'Issued by Tehsildar / District Magistrate; ensure latest FY validity for OBC-NCL / EWS.',
  },
  {
    pattern: /domicile|residence/i,
    tip: 'Available via state e-District portal or local Tehsil office.',
  },
  {
    pattern: /bank|passbook|ifsc/i,
    tip: 'Use an Aadhaar-seeded savings account for Direct Benefit Transfer (DBT).',
  },
  {
    pattern: /marksheet|certificate|bonafide|degree|academic/i,
    tip: 'Download verified copy from DigiLocker or keep self-attested scan ready.',
  },
  {
    pattern: /photo|passport/i,
    tip: 'Recent passport-size colour photo (JPG/PNG under 200 KB).',
  },
  {
    pattern: /resume|cv/i,
    tip: 'Export a crisp 1-page PDF highlighting projects, skills, and education.',
  },
];

export function inferDocumentTip(docName: string): string {
  for (const rule of DOCUMENT_TIP_RULES) {
    if (rule.pattern.test(docName)) {
      return rule.tip;
    }
  }
  return 'Keep original and clear PDF/JPEG scan ready before applying on the official portal.';
}

export function getChecklistDocumentsForOpportunity(
  opportunity: OpportunityRecord,
): ChecklistDocumentItem[] {
  if (opportunity.documents && opportunity.documents.length > 0) {
    return opportunity.documents.map((doc) => ({
      name: doc.name,
      tip: doc.tip || inferDocumentTip(doc.name),
    }));
  }

  if (opportunity.requiredDocuments && opportunity.requiredDocuments.length > 0) {
    return opportunity.requiredDocuments.map((docName) => ({
      name: docName,
      tip: inferDocumentTip(docName),
    }));
  }

  if (opportunity.category === 'Internships') {
    return [
      {
        name: 'Aadhaar Card / Government Photo ID',
        tip: inferDocumentTip('Aadhaar'),
      },
      {
        name: 'Updated Resume / CV (PDF)',
        tip: inferDocumentTip('Resume'),
      },
      {
        name: 'Latest Academic Marksheets / Bonafide Certificate',
        tip: inferDocumentTip('Marksheet'),
      },
      {
        name: 'Active Bank Account & IFSC Details',
        tip: inferDocumentTip('Bank'),
      },
    ];
  }

  if (opportunity.category === 'Apprenticeships') {
    return [
      {
        name: 'Aadhaar Card (Linked Mobile Number)',
        tip: inferDocumentTip('Aadhaar'),
      },
      {
        name: '10th / ITI / Diploma / Degree Marksheet',
        tip: inferDocumentTip('Marksheet'),
      },
      {
        name: 'Bank Passbook (DBT Enabled)',
        tip: inferDocumentTip('Bank'),
      },
      {
        name: 'Passport-size Photograph',
        tip: inferDocumentTip('Photo'),
      },
    ];
  }

  return [
    {
      name: 'Aadhaar Card',
      tip: inferDocumentTip('Aadhaar'),
    },
    {
      name: 'Family Income Certificate',
      tip: inferDocumentTip('Income Certificate'),
    },
    {
      name: 'Domicile / Residence Certificate',
      tip: inferDocumentTip('Domicile'),
    },
    {
      name: 'Academic Marksheets / Fee Receipt',
      tip: inferDocumentTip('Marksheet'),
    },
    {
      name: 'Aadhaar-seeded Bank Passbook',
      tip: inferDocumentTip('Bank'),
    },
    {
      name: 'Caste / Category Certificate (if applicable)',
      tip: inferDocumentTip('Caste'),
    },
  ];
}

export function filterAndSortOpportunities(
  opportunities: OpportunityRecord[],
  filters: OpportunityFiltersState,
): OpportunityRecord[] {
  const needle = filters.searchQuery.trim().toLowerCase();

  const filtered = opportunities.filter((item) => {
    if (needle) {
      const haystack = [
        item.title,
        item.name_hi ?? '',
        item.organization,
        item.category,
        item.schemeCategory ?? '',
        item.sourceTrustStatus ?? '',
        item.districtEligibility ?? '',
        (item.occupationEligibility ?? []).join(' '),
        item.state,
        item.location,
        item.shortDescription,
        item.description_hi ?? '',
        item.requiredQualification,
        item.stipendOrBenefit,
        item.officialSource,
        item.officialSourceUrl,
        item.officialApplicationUrl,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(needle)) {
        return false;
      }
    }

    if (
      filters.state !== 'all' &&
      item.state !== 'All India' &&
      item.state.toLowerCase() !== filters.state.toLowerCase()
    ) {
      return false;
    }

    if (filters.category !== 'all' && item.category !== filters.category) {
      return false;
    }

    if (
      filters.schemeCategory &&
      filters.schemeCategory !== 'all' &&
      (item.schemeCategory || '').toLowerCase() !==
        filters.schemeCategory.toLowerCase()
    ) {
      return false;
    }

    if (filters.eligibilityStatus !== 'all') {
      const resolved = resolveEligibilityStatus(item);
      if (resolved !== filters.eligibilityStatus) {
        return false;
      }
    }

    if (
      filters.applicationStatus !== 'all' &&
      item.applicationStatus !== filters.applicationStatus
    ) {
      return false;
    }

    if (filters.workMode !== 'all' && item.workMode !== filters.workMode) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered];
  if (filters.sortBy === 'deadline') {
    sorted.sort((a, b) => {
      const timeA = a.deadlineTimestamp ?? Number.MAX_SAFE_INTEGER;
      const timeB = b.deadlineTimestamp ?? Number.MAX_SAFE_INTEGER;
      return timeA - timeB;
    });
  } else {
    sorted.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  return sorted;
}
