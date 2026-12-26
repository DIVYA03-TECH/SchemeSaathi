import {
  listStoredOpportunities,
  upsertOpportunities,
  type UpsertOpportunityInput,
} from './store.ts';
import type { SchemeStatusLabel } from './types.ts';
import type { CatalogSeedInput } from './data/welfareCatalogTypes.ts';
import { BUSINESS_AND_RURAL_SCHEMES } from './data/welfareCatBusinessRural.ts';
import { DISABILITY_AND_SOCIAL_SCHEMES } from './data/welfareCatDisabilitySocial.ts';
import { EMP_AND_HOUSING_SCHEMES } from './data/welfareCatEmpHousing.ts';
import { FARMERS_AND_HEALTH_SCHEMES } from './data/welfareCatFarmersHealth.ts';
import { WOMEN_AND_SENIOR_SCHEMES } from './data/welfareCatWomenSenior.ts';

export const CITIZEN_WELFARE_CATEGORIES = [
  'Farmers & Agriculture',
  'Healthcare & Medical Benefits',
  'Women & Child Welfare',
  'Senior Citizens',
  'Employment & Skill Development',
  'Housing & Basic Needs',
  'Business & Entrepreneurship',
  'Rural Development',
  'Disability Support',
  'Social Security & Financial Assistance',
] as const;

const VERIFIED_DATE = '2026-12-16T00:00:00.000Z';

interface SchemeEnrichment {
  scheme_categories?: string[];
  scheme_status_label?: SchemeStatusLabel;
  objectives?: string[];
  target_beneficiaries?: string;
  important_dates?: string;
}

const EXISTING_SCHEME_ENRICHMENT: Record<string, SchemeEnrichment> = {
  'Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)': {
    scheme_categories: ['Farmers & Agriculture', 'Social Security & Financial Assistance'],
    objectives: [
      'Supplement financial needs of landholding farmer families in procuring agricultural inputs and domestic expenses.',
      'Transfer ₹6,000/year directly into Aadhaar-linked bank accounts in three equal ₹2,000 instalments.',
    ],
    target_beneficiaries: 'All cultivable landholding farmer families across India (subject to exclusion criteria)',
    important_dates: 'Open all year (3 instalments/year · e-KYC mandatory)',
  },
  'Pradhan Mantri Fasal Bima Yojana (PMFBY)': {
    scheme_categories: ['Farmers & Agriculture'],
    objectives: [
      'Provide comprehensive insurance cover against crop failure due to non-preventable natural calamities, pests, and diseases.',
      'Stabilize farmer income and ensure continuous credit flow into agriculture.',
    ],
    target_beneficiaries: 'Loanee & non-loanee farmers cultivating notified crops in Kharif/Rabi seasons',
    important_dates: 'Seasonal Cutoff: Kharif (July 31) · Rabi (December 31)',
  },
  'Agriculture Infrastructure Fund (AIF)': {
    scheme_categories: ['Farmers & Agriculture', 'Rural Development', 'Business & Entrepreneurship'],
    objectives: [
      'Finance post-harvest management infrastructure, cold storages, warehouses, and primary processing units.',
      'Provide 3% interest subvention and CGTMSE credit guarantee up to ₹2 Crore.',
    ],
    target_beneficiaries: 'Farmers, FPOs, PACS, agri-entrepreneurs, startups, and state agencies',
    important_dates: 'Active Financing Cycle through FY 2025–26 (subvention up to 2032–33)',
  },
  'Mukhyamantri Kisan Kalyan Yojana (Madhya Pradesh)': {
    scheme_categories: ['Farmers & Agriculture', 'Social Security & Financial Assistance'],
    target_beneficiaries: 'PM-KISAN beneficiary farmers domiciled in Madhya Pradesh',
    important_dates: 'Open all year (Synced with PM-KISAN portal & MP Kisan App)',
  },
  'Ayushman Bharat Pradhan Mantri Jan Arogya Yojana (AB PM-JAY)': {
    scheme_categories: ['Healthcare & Medical Benefits', 'Social Security & Financial Assistance'],
    objectives: [
      'Provide ₹5 Lakh per family per year cashless secondary and tertiary hospitalisation cover across India.',
      'Eliminate catastrophic out-of-pocket medical expenditure for vulnerable households and all seniors 70+.',
    ],
    target_beneficiaries: 'SECC-deprived families, occupational categories, Ration Card cohorts, and all citizens aged 70+',
    important_dates: 'Open all year (24x7 Ayushman Card e-KYC on beneficiary.nha.gov.in)',
  },
  'Janani Suraksha Yojana (JSY)': {
    scheme_categories: ['Healthcare & Medical Benefits', 'Women & Child Welfare'],
    target_beneficiaries: 'Pregnant women delivering in government or accredited private health facilities (esp. BPL / SC / ST / LPS states)',
    important_dates: 'Open all year via ANM / ASHA registration',
  },
  'Pradhan Mantri Matru Vandana Yojana (PMMVY)': {
    scheme_categories: ['Healthcare & Medical Benefits', 'Women & Child Welfare'],
    target_beneficiaries: 'Pregnant & lactating women for 1st live birth (₹5,000) and 2nd girl child (₹6,000)',
    important_dates: 'Open all year (Register via Anganwadi / PMMVY portal)',
  },
  'Sukanya Samriddhi Yojana (SSY)': {
    scheme_categories: ['Women & Child Welfare', 'Social Security & Financial Assistance'],
    target_beneficiaries: 'Parents/legal guardians opening long-term education & marriage savings accounts for girl children below age 10',
    important_dates: 'Open all year at Post Offices & authorized banks (21-year maturity)',
  },
  'Lakhpati Didi (SHG Women Entrepreneurship Initiative)': {
    scheme_categories: ['Women & Child Welfare', 'Rural Development', 'Business & Entrepreneurship'],
    target_beneficiaries: 'Women Self-Help Group (SHG) members under DAY-NRLM aspiring to earn ₹1 Lakh+/year',
    important_dates: 'Open all year via NRLM State Rural Livelihood Missions',
  },
  'Atal Pension Yojana (APY)': {
    scheme_categories: ['Senior Citizens', 'Social Security & Financial Assistance'],
    target_beneficiaries: 'Indian citizens aged 18–40 (non-income-tax payers) building guaranteed ₹1,000–₹5,000/month post-60 pension',
    important_dates: 'Open all year at banks & India Post',
  },
  'National Social Assistance Programme (NSAP)': {
    scheme_categories: ['Senior Citizens', 'Social Security & Financial Assistance', 'Rural Development'],
    target_beneficiaries: 'BPL elderly citizens, widows, and persons with severe disabilities across India',
    important_dates: 'Open all year via Gram Panchayat / Urban Local Body',
  },
  'Indira Gandhi National Old Age Pension Scheme (IGNOAPS)': {
    scheme_categories: ['Senior Citizens', 'Social Security & Financial Assistance'],
    target_beneficiaries: 'BPL senior citizens aged 60 years and above',
    important_dates: 'Open all year via NSAP / State Social Welfare Portals',
  },
  'Senior Citizens Savings Scheme (SCSS)': {
    scheme_categories: ['Senior Citizens', 'Social Security & Financial Assistance'],
    target_beneficiaries: 'Resident senior citizens aged 60+ (or 55+ retired employees / 50+ defence retirees)',
    important_dates: 'Open all year (Interest rates notified quarterly)',
  },
  'Mahatma Gandhi National Rural Employment Guarantee Act (MGNREGA)': {
    scheme_categories: ['Employment & Skill Development', 'Rural Development'],
    target_beneficiaries: 'Adult members of rural households willing to do unskilled manual labour',
    important_dates: 'Open all year (Job card & demand-driven 100-day guarantee)',
  },
  'Deen Dayal Upadhyaya Grameen Kaushalya Yojana (DDU-GKY)': {
    scheme_categories: ['Employment & Skill Development', 'Rural Development'],
    target_beneficiaries: 'Rural youth aged 15–35 from BPL / MGNREGA / SHG households seeking placement-linked training',
    important_dates: 'Continuous Batch Admissions via Kaushal Panjee',
  },
  'Mukhyamantri Seekho Kamao Yojana (Madhya Pradesh)': {
    scheme_categories: ['Employment & Skill Development'],
    target_beneficiaries: 'Madhya Pradesh youth aged 18–29 (12th pass, ITI, Diploma, Graduate) receiving on-the-job stipend',
    important_dates: 'Rolling Cohort Registration on mmsky.mp.gov.in',
  },
  'Pradhan Mantri Awas Yojana — Gramin (PMAY-G)': {
    scheme_categories: ['Housing & Basic Needs', 'Rural Development'],
    target_beneficiaries: 'Houseless and kutcha-house rural families verified under SECC / Awaas+ survey',
    important_dates: 'Extended Phase-II (2024–2029) Active Survey & Sanctions',
  },
  'Pradhan Mantri Awas Yojana — Urban 2.0 (PMAY-U 2.0)': {
    scheme_categories: ['Housing & Basic Needs'],
    target_beneficiaries: 'Urban EWS, LIG, and MIG families without a pucca house anywhere in India',
    important_dates: 'Active Phase 2.0 (2024–2029) via pmaymis.gov.in',
  },
  'Pradhan Mantri Ujjwala Yojana 2.0 (PMUY 2.0)': {
    scheme_categories: ['Housing & Basic Needs', 'Women & Child Welfare'],
    target_beneficiaries: 'Adult women from BPL / SC / ST / PMAY / AAY / forest-dweller households lacking LPG access',
    important_dates: 'Open all year via pmuy.gov.in & LPG distributors',
  },
  'Jal Jeevan Mission (Har Ghar Jal)': {
    scheme_categories: ['Housing & Basic Needs', 'Rural Development'],
    target_beneficiaries: 'Every rural household across India via Functional Household Tap Connections (FHTC)',
    important_dates: 'Ongoing Village Action Plans (Open via Gram Panchayat / PHED)',
  },
  'Pradhan Mantri Mudra Yojana (PMMY)': {
    scheme_categories: ['Business & Entrepreneurship'],
    target_beneficiaries: 'Non-corporate, non-farm micro & small entrepreneurs (Shishu, Kishore, Tarun, Tarun Plus up to ₹20 Lakh)',
    important_dates: 'Open all year on JanSamarth / Udyami Mitra / Banks',
  },
  'Stand-Up India Scheme': {
    scheme_categories: ['Business & Entrepreneurship', 'Women & Child Welfare'],
    target_beneficiaries: 'SC/ST and Woman entrepreneurs aged 18+ setting up greenfield manufacturing, services, or agri-allied enterprises',
    important_dates: 'Open all year via standupmitra.in / Scheduled Commercial Banks',
  },
  'PM Vishwakarma Yojana': {
    scheme_categories: ['Business & Entrepreneurship', 'Employment & Skill Development', 'Rural Development'],
    target_beneficiaries: 'Traditional artisans and craftspeople across 18 recognized trades',
    important_dates: 'Open all year via CSC / pmvishwakarma.gov.in',
  },
  'Deendayal Antyodaya Yojana — National Rural Livelihoods Mission (DAY-NRLM)': {
    scheme_categories: ['Rural Development', 'Women & Child Welfare'],
    target_beneficiaries: 'Rural poor households mobilized into Women Self-Help Groups (SHGs)',
    important_dates: 'Open all year via State Rural Livelihood Missions',
  },
  'Indira Gandhi National Disability Pension Scheme (IGNDPS)': {
    scheme_categories: ['Disability Support', 'Social Security & Financial Assistance'],
    target_beneficiaries: 'BPL adults aged 18–79 years with >=80% severe or multiple disabilities',
    important_dates: 'Open all year via NSAP & State Social Welfare portals',
  },
  'Pradhan Mantri Jeevan Jyoti Bima Yojana (PMJJBY)': {
    scheme_categories: ['Social Security & Financial Assistance'],
    target_beneficiaries: 'Savings bank / post office account holders aged 18–50 opting for ₹2 Lakh life cover at ₹436/year',
    important_dates: 'Annual Policy Cycle: June 1 to May 31 (Auto-debit renewal)',
  },
  'Pradhan Mantri Suraksha Bima Yojana (PMSBY)': {
    scheme_categories: ['Social Security & Financial Assistance'],
    target_beneficiaries: 'Bank account holders aged 18–70 opting for ₹2 Lakh accidental insurance at ₹20/year',
    important_dates: 'Annual Policy Cycle: June 1 to May 31 (Auto-debit renewal)',
  },
  'Pradhan Mantri Shram Yogi Maan-Dhan (PM-SYM)': {
    scheme_categories: ['Social Security & Financial Assistance', 'Senior Citizens'],
    target_beneficiaries: 'Unorganised workers aged 18–40 with monthly income <= ₹15,000 seeking ₹3,000/month post-60 pension',
    important_dates: 'Open all year via maandhan.in & CSCs',
  },
  'e-Shram National Database for Unorganised Workers': {
    scheme_categories: ['Social Security & Financial Assistance', 'Employment & Skill Development'],
    target_beneficiaries: 'Unorganised workers aged 16–59 (migrants, gig, domestic, construction, agri-workers)',
    important_dates: 'Open all year on eshram.gov.in (One-stop welfare linkage)',
  },
};

function deriveStatusLabel(seed: CatalogSeedInput): SchemeStatusLabel {
  if (seed.scheme_status_label) return seed.scheme_status_label;
  if (seed.source_trust_status === 'Historical') return 'Historical';
  if (seed.source_trust_status === 'Discontinued' || seed.status === 'closed') {
    if (/\bmerged\b/i.test(seed.name)) return 'Merged';
    return 'Closed';
  }
  return 'Active';
}

function toUpsertItem(seed: CatalogSeedInput): UpsertOpportunityInput {
  const enrichment = EXISTING_SCHEME_ENRICHMENT[seed.name];
  const primaryCat = seed.scheme_category ?? null;
  const mergedCats = Array.from(
    new Set(
      [
        primaryCat,
        ...(seed.scheme_categories ?? []),
        ...(enrichment?.scheme_categories ?? []),
      ].filter((cat): cat is string => Boolean(cat && cat.trim())),
    ),
  );

  const statusLabel =
    enrichment?.scheme_status_label ?? deriveStatusLabel(seed);

  const resolvedObjectives =
    seed.objectives && seed.objectives.length > 0
      ? seed.objectives
      : enrichment?.objectives && enrichment.objectives.length > 0
        ? enrichment.objectives
        : [
            seed.description,
            `Deliver ${seed.benefits} through ${seed.organization}.`,
          ];

  const resolvedTargetBeneficiaries =
    seed.target_beneficiaries ??
    enrichment?.target_beneficiaries ??
    seed.eligibility;

  const resolvedImportantDates =
    seed.important_dates ??
    enrichment?.important_dates ??
    (seed.application_deadline
      ? `Apply before ${seed.application_deadline}`
      : statusLabel === 'Active'
        ? 'Open all year on official portal'
        : `${statusLabel} (Refer official portal for successor schemes)`);

  return {
    name: seed.name,
    description: seed.description,
    opportunity_type: seed.opportunity_type,
    scheme_category: primaryCat,
    scheme_categories: mergedCats.length > 0 ? mergedCats : null,
    scheme_status_label: statusLabel,
    objectives: resolvedObjectives,
    target_beneficiaries: resolvedTargetBeneficiaries,
    important_dates: resolvedImportantDates,
    government_level: seed.government_level,
    state: seed.state,
    district_eligibility: seed.district_eligibility ?? 'All Districts',
    organization: seed.organization,
    department: seed.department,
    eligibility: seed.eligibility,
    age_min: seed.age_min ?? null,
    age_max: seed.age_max ?? null,
    qualification: seed.qualification ?? null,
    academic_year: seed.academic_year ?? null,
    branch: seed.branch ?? null,
    minimum_cgpa: seed.minimum_cgpa ?? null,
    income_limit: seed.income_limit ?? null,
    category_eligibility: seed.category_eligibility ?? ['All'],
    gender_eligibility: seed.gender_eligibility ?? null,
    disability_eligibility: seed.disability_eligibility ?? null,
    occupation_eligibility: seed.occupation_eligibility ?? null,
    farmer_status_required: seed.farmer_status_required ?? null,
    source_trust_status: seed.source_trust_status ?? 'Verified Official',
    benefits: seed.benefits,
    stipend: seed.stipend ?? seed.benefits,
    location: seed.location ?? seed.state,
    mode: seed.mode ?? 'Online / Portal',
    application_start_date: null,
    application_deadline: seed.application_deadline ?? null,
    source_published_at: '2026-12-01T00:00:00.000Z',
    application_process: seed.application_process,
    required_documents: seed.required_documents,
    application_url: seed.application_url,
    source_url: seed.source_url,
    status: seed.status ?? 'open',
    verification_status: 'Verified',
    is_verified: true,
    needs_manual_review: false,
    confidence_score: 0.98,
    last_verified_at: VERIFIED_DATE,
  };
}

const RAW_CATALOG_SEEDS: CatalogSeedInput[] = [
  // =========================================================================
  // 1. FARMERS & AGRICULTURE
  // =========================================================================
  {
    name: 'Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)',
    description:
      'Central Sector scheme providing direct annual income support to eligible landholding farmer families across India to supplement agricultural input and household needs.',
    opportunity_type: 'scheme',
    scheme_category: 'Farmers & Agriculture',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Agriculture & Farmers Welfare',
    department: 'Department of Agriculture & Farmers Welfare',
    eligibility:
      'Landholding farmer families having cultivable land in their names as per land records; excludes institutional landholders and income-tax payers.',
    farmer_status_required: true,
    occupation_eligibility: ['Farmer'],
    benefits: '₹6,000 per year in three equal four-monthly installments of ₹2,000 via DBT',
    stipend: '₹6,000 / year (3 installments)',
    application_process: [
      'Visit pmkisan.gov.in and select "New Farmer Registration" under Farmers Corner.',
      'Enter Aadhaar number, mobile number, and select your State and District.',
      'Provide landholding survey/khata details and complete e-KYC with OTP or biometric CSC.',
      'Track installment status via "Know Your Status" after State/District nodal verification.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Landholding / Khata-Khatauni Records',
      'Aadhaar-seeded Bank Account Passbook',
      'Mobile Number linked to Aadhaar for e-KYC',
    ],
    application_url: 'https://pmkisan.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pm-kisan',
  },
  {
    name: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)',
    description:
      'Comprehensive crop insurance scheme protecting farmers against non-preventable natural risks from pre-sowing to post-harvest losses at heavily subsidized farmer premiums.',
    opportunity_type: 'scheme',
    scheme_category: 'Farmers & Agriculture',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Agriculture & Farmers Welfare',
    department: 'Department of Agriculture & Farmers Welfare',
    eligibility:
      'All farmers including sharecroppers and tenant farmers growing notified crops in notified areas during Kharif and Rabi seasons.',
    farmer_status_required: true,
    occupation_eligibility: ['Farmer'],
    benefits:
      'Actuarial crop loss coverage with farmer premium capped at 2% (Kharif), 1.5% (Rabi), and 5% (commercial/horticultural crops)',
    stipend: 'Insured Sum Payout on Crop Loss',
    application_process: [
      'Open pmfby.gov.in and click "Farmer Corner" to register or log in.',
      'Enter state, district, village, bank account, and notified crop details.',
      'Upload sowing certificate / land record (or apply via bank/CSC/PACS).',
      'Download policy receipt and track claim settlement online.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Land Records / Tenancy Agreement',
      'Bank Passbook',
      'Crop Sowing Certificate',
    ],
    application_url: 'https://pmfby.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pmfby',
  },
  {
    name: 'Kisan Credit Card (KCC) Scheme',
    description:
      'Timely short-term agricultural and allied credit support for farmers, dairy farmers, and fishers with interest subvention for prompt repayment.',
    opportunity_type: 'scheme',
    scheme_category: 'Farmers & Agriculture',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Agriculture & Farmers Welfare / NABARD',
    department: 'Department of Financial Services',
    eligibility:
      'Owner cultivators, tenant farmers, oral lessees, SHGs, and animal husbandry/fisheries farmers eligible for bank agricultural credit.',
    farmer_status_required: true,
    occupation_eligibility: ['Farmer'],
    benefits:
      'Revolving credit limit with 2% interest subvention plus 3% prompt repayment incentive (effective 4% p.a. interest up to ₹3 lakh)',
    stipend: 'Subsidized Crop Loan up to ₹3 Lakh @ 4% p.a.',
    application_process: [
      'Apply through your nearest public sector/cooperative/regional rural bank or CSC using the PM-KISAN KCC form.',
      'Submit identity, address, and cultivable land or allied activity records.',
      'Bank assesses scale of finance and issues the RuPay Kisan Credit Card.',
    ],
    required_documents: [
      'Aadhaar Card & PAN / Voter ID',
      'Land Ownership / Lease Document',
      'Passport-size Photographs',
      'Filled KCC Application Form',
    ],
    application_url: 'https://www.myscheme.gov.in/schemes/kcc',
    source_url: 'https://www.india.gov.in/spotlight/kisan-credit-card-scheme',
  },
  {
    name: 'Pradhan Mantri Krishi Sinchai Yojana (PMKSY — Per Drop More Crop)',
    description:
      'Micro-irrigation subsidy scheme supporting drip and sprinkler irrigation installations to enhance farm water-use efficiency across India.',
    opportunity_type: 'scheme',
    scheme_category: 'Farmers & Agriculture',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Agriculture & Farmers Welfare',
    department: 'Department of Agriculture & Farmers Welfare',
    eligibility:
      'Small, marginal, and other farmers owning or leasing agricultural land with a water source for micro-irrigation systems.',
    farmer_status_required: true,
    occupation_eligibility: ['Farmer'],
    benefits:
      'Subsidy up to 55% for small & marginal farmers and 45% for other farmers on drip/sprinkler micro-irrigation units',
    stipend: '45%–55% Micro-Irrigation Subsidy',
    application_process: [
      'Register on your State Agriculture/Horticulture portal or PMKSY state DBT link.',
      'Select approved micro-irrigation vendor and submit land & water source details.',
      'Receive work order, complete physical verification, and get subsidy credited.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Land Records (7/12 / Khasra)',
      'Bank Passbook',
      'Quotation from Approved System Supplier',
    ],
    application_url: 'https://pmksy.gov.in/',
    source_url: 'https://www.india.gov.in/my-government/schemes',
  },
  {
    name: 'Soil Health Card Scheme',
    description:
      'Provides farmers with soil nutrient status cards every cycle along with crop-wise fertilizer dosage recommendations to improve soil fertility and reduce input cost.',
    opportunity_type: 'scheme',
    scheme_category: 'Farmers & Agriculture',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Agriculture & Farmers Welfare',
    department: 'Integrated Nutrient Management Division',
    eligibility:
      'All Indian farmers seeking laboratory soil testing and balanced nutrient recommendations for their plots.',
    farmer_status_required: true,
    occupation_eligibility: ['Farmer'],
    benefits:
      'Free soil sample testing across 12 parameters and tailored fertilizer/micronutrient recommendations',
    stipend: 'Free Soil Testing & Advisory Card',
    application_process: [
      'Submit a soil sample request at your nearest Krishi Vigyan Kendra (KVK), Village Level Worker, or soilhealth.dac.gov.in.',
      'Register farm plot location and mobile number for sample tracking.',
      'Download your digital Soil Health Card directly from the portal after lab analysis.',
    ],
    required_documents: [
      'Aadhaar / Farmer ID',
      'Farm Plot / Khasra Details',
      'Mobile Number',
    ],
    application_url: 'https://soilhealth.dac.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/shc',
  },
  {
    name: 'Agriculture Infrastructure Fund (AIF)',
    description:
      'Medium-to-long-term debt financing facility for post-harvest management infrastructure such as cold storage, warehouses, sorting/grading units, and primary processing.',
    opportunity_type: 'scheme',
    scheme_category: 'Farmers & Agriculture',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Agriculture & Farmers Welfare',
    department: 'Department of Agriculture & Farmers Welfare',
    eligibility:
      'Farmers, FPOs, PACS, agri-entrepreneurs, startups, and state agencies setting up viable post-harvest or community farming assets.',
    occupation_eligibility: ['Farmer', 'Self-Employed / Business'],
    benefits:
      '3% annual interest subvention on loans up to ₹2 crore (for up to 7 years) plus CGTMSE credit guarantee coverage',
    stipend: '3% Interest Subvention up to ₹2 Crore',
    application_process: [
      'Register on agriinfra.dac.gov.in as a beneficiary.',
      'Prepare and upload Detailed Project Report (DPR) for eligible post-harvest infrastructure.',
      'Select preferred lending bank and track bank appraisal and sanction online.',
    ],
    required_documents: [
      'Aadhaar / PAN / Entity Registration',
      'Detailed Project Report (DPR)',
      'Project Land / Lease Agreement',
      'Bank Statements',
    ],
    application_url: 'https://agriinfra.dac.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/aif',
  },
  {
    name: 'Mukhyamantri Kisan Kalyan Yojana (Madhya Pradesh)',
    description:
      'Madhya Pradesh state income-support top-up complementing PM-KISAN, transferring additional annual financial assistance directly into MP farmers’ bank accounts.',
    opportunity_type: 'scheme',
    scheme_category: 'Farmers & Agriculture',
    government_level: 'state',
    state: 'Madhya Pradesh',
    organization: 'Government of Madhya Pradesh',
    department: 'Revenue & Farmer Welfare Department, MP',
    eligibility:
      'Permanent resident farmers of Madhya Pradesh who are verified active beneficiaries under PM-KISAN.',
    farmer_status_required: true,
    occupation_eligibility: ['Farmer'],
    benefits: '₹6,000 per year from MP State Government in addition to PM-KISAN ₹6,000',
    stipend: '₹6,000 / year MP State Top-Up',
    application_process: [
      'Ensure active PM-KISAN registration and e-KYC in Madhya Pradesh.',
      'Verification is processed via the MP SAARA portal and local Patwari records.',
      'Installments are credited via DBT into Aadhaar-linked bank accounts.',
    ],
    required_documents: [
      'PM-KISAN Registration ID',
      'Aadhaar Card & Samagra ID',
      'MP Land Record (Bhu-Abhilekh / Khasra)',
      'Bank Account Passbook',
    ],
    application_url: 'https://saara.mp.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },

  // =========================================================================
  // 2. HEALTHCARE & MEDICAL BENEFITS
  // =========================================================================
  {
    name: 'Ayushman Bharat Pradhan Mantri Jan Arogya Yojana (AB PM-JAY)',
    description:
      'World’s largest government-funded health assurance scheme providing cashless secondary and tertiary hospitalization coverage at empanelled public and private hospitals across India.',
    opportunity_type: 'scheme',
    scheme_category: 'Healthcare & Medical Benefits',
    government_level: 'central',
    state: 'All India',
    organization: 'National Health Authority (NHA)',
    department: 'Ministry of Health & Family Welfare',
    eligibility:
      'Economically vulnerable families identified in SECC 2011 / state ration card databases, plus all Indian senior citizens aged 70+ under the Vaya Vandana expansion regardless of income.',
    occupation_eligibility: ['All'],
    benefits:
      '₹5 lakh per family per year cashless hospitalization coverage across 1,900+ medical & surgical packages',
    stipend: '₹5,00,000 / year Cashless Health Cover',
    application_process: [
      'Visit beneficiary.nha.gov.in or open the Ayushman App.',
      'Verify eligibility using mobile OTP + Aadhaar/Ration Card/Senior Citizen 70+ e-KYC.',
      'Complete e-KYC to download your Ayushman Card for cashless admission.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Ration Card / NFSA / PM Letter (where applicable)',
      'Mobile Number for OTP e-KYC',
    ],
    application_url: 'https://beneficiary.nha.gov.in/',
    source_url: 'https://pmjay.gov.in/',
  },
  {
    name: 'Janani Suraksha Yojana (JSY)',
    description:
      'Safe motherhood cash incentive intervention under the National Health Mission promoting institutional deliveries among pregnant women to reduce maternal and neonatal mortality.',
    opportunity_type: 'scheme',
    scheme_category: 'Healthcare & Medical Benefits',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Health & Family Welfare',
    department: 'National Health Mission (NHM)',
    eligibility:
      'Pregnant women delivering in government or accredited private health facilities (priority in Low Performing States; BPL/SC/ST in High Performing States).',
    gender_eligibility: 'Female',
    benefits:
      'Direct cash assistance of ₹1,400 (Rural LPS) / ₹1,000 (Urban LPS) or ₹700 / ₹600 (HPS) plus free institutional delivery',
    stipend: '₹600 – ₹1,400 Institutional Delivery Grant',
    application_process: [
      'Register pregnancy early at the nearest Anganwadi Centre, ASHA worker, or government health centre.',
      'Obtain the Mother & Child Protection (MCP) Card and undergo antenatal check-ups.',
      'Deliver at an accredited government/private facility to receive DBT cash assistance.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Mother & Child Protection (MCP) Card',
      'BPL / Caste Certificate (for High Performing States)',
      'Bank Account Passbook',
    ],
    application_url: 'https://nhm.gov.in/index1.php?lang=1&level=3&sublinkid=841&lid=309',
    source_url: 'https://www.myscheme.gov.in/schemes/jsy',
  },
  {
    name: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
    description:
      'Maternity benefit programme providing partial wage compensation and nutrition support in cash installments for first living child and second child (if a girl) to pregnant & lactating mothers.',
    opportunity_type: 'scheme',
    scheme_category: 'Healthcare & Medical Benefits',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Women and Child Development',
    department: 'Department of Women and Child Development',
    eligibility:
      'Pregnant women and lactating mothers aged 19+ from socially/economically disadvantaged categories (excluding regular central/state govt employees).',
    age_min: 19,
    gender_eligibility: 'Female',
    income_limit: 800000,
    benefits:
      '₹5,000 in DBT installments for first child and ₹6,000 in one installment if second child is a girl',
    stipend: '₹5,000 – ₹6,000 Maternity Benefit',
    application_process: [
      'Apply online on pmmvy.wcd.gov.in or via your nearest Anganwadi / ASHA centre.',
      'Register early pregnancy, complete at least one antenatal check-up, and upload MCP card.',
      'Submit child birth registration and first immunization cycle for final installment.',
    ],
    required_documents: [
      'Aadhaar Card (Mother)',
      'MCP (Mother & Child Protection) Card',
      'Bank Account / Post Office Passbook (Aadhaar-seeded)',
      'Eligible Category / Income / e-Shram Proof',
    ],
    application_url: 'https://pmmvy.wcd.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pmmvy',
  },
  {
    name: 'Pradhan Mantri Bhartiya Janaushadhi Pariyojana (PMBJP)',
    description:
      'Nationwide public healthcare initiative making WHO-GMP certified generic medicines and surgical essentials available at 50%–80% lower prices through Jan Aushadhi Kendras.',
    opportunity_type: 'scheme',
    scheme_category: 'Healthcare & Medical Benefits',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Pharmaceuticals',
    department: 'Pharmaceuticals & Medical Devices Bureau of India (PMBI)',
    eligibility:
      'All Indian citizens with valid doctor prescriptions can purchase medicines at any Kendra; registered D.Pharma/B.Pharma pharmacists or NGOs/hospitals can apply to open a Kendra.',
    occupation_eligibility: ['All'],
    benefits:
      '50% to 80% savings on branded medicine market prices; up to ₹5–₹7 lakh incentive for new Jan Aushadhi Kendra operators',
    stipend: '50%–80% Affordable Generic Medicines',
    application_process: [
      'Citizens can locate nearest Jan Aushadhi stores at janaushadhi.gov.in or the Jan Aushadhi Sugam app.',
      'Carry a valid medical prescription to purchase affordable generic equivalents.',
      'Pharmacists wishing to open a Kendra can apply online under "Apply for Kendra".',
    ],
    required_documents: [
      'Doctor Prescription (for regulated medicines)',
      'D.Pharma / B.Pharma Registration (for new Kendra applicants)',
    ],
    application_url: 'https://janaushadhi.gov.in/',
    source_url: 'https://www.india.gov.in/spotlight/pradhan-mantri-bhartiya-janaushadhi-pariyojana',
  },
  {
    name: 'Mahatma Jyotirao Phule Jan Arogya Yojana (Maharashtra)',
    description:
      'Maharashtra state flagship cashless health assurance scheme unified with PM-JAY covering critical surgeries and tertiary treatments for Maharashtra resident families.',
    opportunity_type: 'scheme',
    scheme_category: 'Healthcare & Medical Benefits',
    government_level: 'state',
    state: 'Maharashtra',
    organization: 'State Health Assurance Society, Maharashtra',
    department: 'Public Health Department, Govt of Maharashtra',
    eligibility:
      'Families resident in Maharashtra holding Yellow, Orange, Antyodaya, or White Ration Cards (or Maharashtra domicile).',
    occupation_eligibility: ['All'],
    benefits: 'Cashless medical cover up to ₹5,00,000 per family per year across network hospitals',
    stipend: '₹5,00,000 / year Cashless Coverage',
    application_process: [
      'Verify family Ration Card & Aadhaar with the Arogya Mitra desk at an empanelled hospital.',
      'Receive pre-authorization online via the Maharashtra State Health Assurance portal.',
      'Avail cashless treatment including diagnostics, surgery, medicines, and follow-up.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Maharashtra Ration Card / Domicile Certificate',
      'Clinical Referral Note (if applicable)',
    ],
    application_url: 'https://www.jeevandayee.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },

  // =========================================================================
  // 3. WOMEN & CHILD WELFARE
  // =========================================================================
  {
    name: 'Sukanya Samriddhi Yojana (SSY)',
    description:
      'Government small-savings scheme backed by sovereign guarantee encouraging parents to build an education and future security corpus for girl children.',
    opportunity_type: 'scheme',
    scheme_category: 'Women & Child Welfare',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Finance',
    department: 'Department of Economic Affairs / India Post',
    eligibility:
      'Parents or legal guardians of a girl child below 10 years of age residing in India (max 2 girl children per family; 3 in case of twins/triplets).',
    age_max: 25,
    gender_eligibility: 'Female',
    occupation_eligibility: ['All'],
    benefits:
      '8.2% p.a. compounded tax-free interest with Section 80C tax deduction up to ₹1.5 lakh/year; partial 50% withdrawal at age 18 for higher education',
    stipend: '8.2% Tax-Free Sovereign Interest',
    application_process: [
      'Visit any India Post office or authorized public/private sector bank branch.',
      'Submit the SSY Account Opening Form with the girl child’s birth certificate and parent KYC.',
      'Deposit initial amount (minimum ₹250; up to ₹1.5 lakh per financial year).',
    ],
    required_documents: [
      'Girl Child Birth Certificate',
      'Parent / Guardian Aadhaar & PAN',
      'Address Proof',
      'Passport-size Photographs',
    ],
    application_url: 'https://www.nsiindia.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/ssy',
  },
  {
    name: 'Beti Bachao Beti Padhao (BBBP)',
    description:
      'National campaign and multi-sectoral welfare programme promoting survival, protection, and secondary/higher education retention of the girl child across all Indian districts.',
    opportunity_type: 'scheme',
    scheme_category: 'Women & Child Welfare',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Women and Child Development',
    department: 'Mission Shakti — Sambal Vertical',
    eligibility:
      'Girl children and women across Indian districts supported via district action plans, school retention drives, and skilling linkages.',
    gender_eligibility: 'Female',
    occupation_eligibility: ['Student', 'All'],
    benefits:
      'District-level education advocacy, career counseling for girls, STEM enrolment support, and linkage to Sukanya Samriddhi & scholarships',
    stipend: 'Education & Protection Support',
    application_process: [
      'Access BBBP initiatives through local District Collectorate, One Stop Centres, or Anganwadi / government schools.',
      'Check district-specific girls’ education & skilling camps via state WCD portals or myScheme.',
    ],
    required_documents: [
      'Birth Certificate / School ID',
      'Aadhaar Card',
      'Residence Proof',
    ],
    application_url: 'https://wcd.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/bbbp',
  },
  {
    name: 'Mission Shakti (Sambal & Samarthya)',
    description:
      'Umbrella central mission for safety, protection, and economic empowerment of women — integrating One Stop Centres (Sakhi), Women Helpline (181), Shakti Sadan, and Palna creche services.',
    opportunity_type: 'scheme',
    scheme_category: 'Women & Child Welfare',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Women and Child Development',
    department: 'Mission Shakti Division',
    eligibility:
      'All women and girls in distress, working mothers needing childcare, and women seeking shelter, legal/medical aid, or skill-to-livelihood empowerment.',
    gender_eligibility: 'Female',
    occupation_eligibility: ['All'],
    benefits:
      'Integrated 24x7 emergency shelter, legal/medical aid, creche support for working mothers, and women empowerment hubs (HEW)',
    stipend: 'Free Protection, Shelter & Creche Aid',
    application_process: [
      'Call Women Helpline 181 or visit your district One Stop Centre (Sakhi) / Hub for Empowerment of Women.',
      'For institutional grants or Palna centres, state agencies submit proposals via the Mission Shakti portal.',
    ],
    required_documents: [
      'Aadhaar / Identity Proof (not mandatory in emergency distress cases)',
      'Bank Details (for rehabilitative support where applicable)',
    ],
    application_url: 'https://missionshakti.wcd.gov.in/',
    source_url: 'https://wcd.gov.in/',
  },
  {
    name: 'Lakhpati Didi (SHG Women Entrepreneurship Initiative)',
    description:
      'National rural livelihood empowerment initiative training Self-Help Group women to launch sustainable micro-enterprises earning at least ₹1 lakh annual household income.',
    opportunity_type: 'scheme',
    scheme_category: 'Women & Child Welfare',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'Deendayal Antyodaya Yojana — NRLM',
    eligibility:
      'Women members of rural Self-Help Groups (SHGs) registered under DAY-NRLM State Rural Livelihood Missions.',
    gender_eligibility: 'Female',
    occupation_eligibility: ['Self-Employed / Business', 'Farmer', 'Homemaker'],
    benefits:
      'Business planning, skill training, Community Investment Fund (CIF), and collateral-free SHG bank credit linkages',
    stipend: 'Skill Training + Collateral-Free SHG Credit',
    application_process: [
      'Join a recognized village-level Self-Help Group (SHG) under your State Rural Livelihood Mission (SRLM).',
      'Register interest for livelihood & micro-enterprise training through the Block Mission Management Unit.',
      'Submit your enterprise plan for SHG/CIF working capital credit.',
    ],
    required_documents: [
      'Aadhaar Card',
      'SHG Membership Proof & LokOS Registration',
      'Bank Account Passbook',
      'Business / Livelihood Plan',
    ],
    application_url: 'https://lakhpatididi.gov.in/',
    source_url: 'https://aajeevika.gov.in/',
  },
  {
    name: 'Mukhyamantri Ladli Behna Yojana (Madhya Pradesh)',
    description:
      'Madhya Pradesh state direct-benefit scheme strengthening women’s financial independence, health, and family decision-making through monthly DBT transfers.',
    opportunity_type: 'scheme',
    scheme_category: 'Women & Child Welfare',
    government_level: 'state',
    state: 'Madhya Pradesh',
    organization: 'Government of Madhya Pradesh',
    department: 'Women and Child Development Department, MP',
    eligibility:
      'Resident women of Madhya Pradesh aged 21–60 years (married/widowed/divorced/abandoned) with family annual income below ₹2.5 lakh and no income-tax payer in family.',
    age_min: 21,
    age_max: 60,
    gender_eligibility: 'Female',
    income_limit: 250000,
    occupation_eligibility: ['All'],
    benefits: '₹1,250 per month (₹15,000/year) direct bank transfer via DBT',
    stipend: '₹1,250 / month DBT',
    application_process: [
      'Verify Samagra ID e-KYC and Aadhaar-DBT seeding on the bank account.',
      'Check beneficiary status or local camp enrollment schedule at cmladlibahna.mp.gov.in.',
      'Monthly DBT transfer is credited automatically after Gram Panchayat / Ward verification.',
    ],
    required_documents: [
      'Samagra ID (Family & Member)',
      'Aadhaar Card',
      'Aadhaar-DBT Linked Bank Account',
    ],
    application_url: 'https://cmladlibahna.mp.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },
  {
    name: 'Ladli Laxmi Yojana 2.0 (Madhya Pradesh)',
    description:
      'Madhya Pradesh flagship girl-child education and financial empowerment scheme offering phased educational scholarships and higher education / maturity financial assurance.',
    opportunity_type: 'scheme',
    scheme_category: 'Women & Child Welfare',
    government_level: 'state',
    state: 'Madhya Pradesh',
    organization: 'Government of Madhya Pradesh',
    department: 'Women and Child Development Department, MP',
    eligibility:
      'Girl children born in Madhya Pradesh to non-income-tax paying MP resident parents (up to two daughters, registered at Anganwadi).',
    age_max: 21,
    gender_eligibility: 'Female',
    occupation_eligibility: ['Student', 'All'],
    benefits:
      'Phased school scholarships (Class 6, 9, 11, 12), ₹25,000 incentive on college/professional admission, and ₹1,00,000 maturity certificate at age 21',
    stipend: 'Up to ₹1,43,000 Assurance Certificate',
    application_process: [
      'Apply via ladlilaxmi.mp.gov.in or your nearest Anganwadi Centre / Lok Seva Kendra.',
      'Complete e-KYC using Samagra ID and upload birth & vaccination proof.',
      'Download official Ladli Laxmi e-Certificate after District Project Officer approval.',
    ],
    required_documents: [
      'Girl Child Birth Certificate',
      'Samagra ID & MP Domicile Proof',
      'Parents’ Aadhaar & Income Self-Declaration',
    ],
    application_url: 'https://ladlilaxmi.mp.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },

  // =========================================================================
  // 4. SENIOR CITIZENS
  // =========================================================================
  {
    name: 'Atal Pension Yojana (APY)',
    description:
      'Government-guaranteed social security pension scheme focused on unorganised sector citizens providing assured monthly pension after turning 60.',
    opportunity_type: 'scheme',
    scheme_category: 'Senior Citizens',
    government_level: 'central',
    state: 'All India',
    organization: 'Pension Fund Regulatory and Development Authority (PFRDA)',
    department: 'Department of Financial Services',
    eligibility:
      'Indian citizens aged 18–40 years holding a savings bank or post office account and NOT an income-tax payer.',
    age_min: 18,
    age_max: 40,
    occupation_eligibility: ['All'],
    benefits:
      'Guaranteed monthly pension of ₹1,000 to ₹5,000 from age 60 for subscriber and spouse, plus corpus return to nominee',
    stipend: '₹1,000 – ₹5,000 / month Assured Pension @ 60',
    application_process: [
      'Visit your savings bank branch, netbanking portal, or e-NPS platform (npscra.nsdl.co.in).',
      'Submit the APY registration form choosing pension slab (₹1k–₹5k) and auto-debit frequency.',
      'Receive Permanent Retirement Account Number (PRAN) SMS confirmation.',
    ],
    required_documents: [
      'Savings Bank / Post Office Account',
      'Aadhaar Card',
      'Active Mobile Number',
      'Nominee Details',
    ],
    application_url: 'https://www.npscra.nsdl.co.in/scheme-details.php',
    source_url: 'https://www.myscheme.gov.in/schemes/apy',
  },
  {
    name: 'National Social Assistance Programme (NSAP)',
    description:
      'Umbrella central welfare programme providing social pensions and family assistance to elderly, widowed, and disabled citizens belonging to Below Poverty Line (BPL) households.',
    opportunity_type: 'scheme',
    scheme_category: 'Senior Citizens',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'NSAP Division',
    eligibility:
      'BPL household members who are elderly (60+), widows (40–79), or persons with severe/multiple disabilities (80%+).',
    age_min: 40,
    occupation_eligibility: ['All'],
    benefits:
      'Monthly central pension top-up (combined with state share) under IGNOAPS, IGNWPS, IGNDPS, and NFBS',
    stipend: 'Monthly BPL Pension + State Top-Up',
    application_process: [
      'Submit application at your Gram Panchayat, Municipal Office, or state social welfare portal (or UMANG app).',
      'Provide BPL/SECC identification, age proof, and bank passbook.',
      'Track sanction order and DBT payouts on nsap.nic.in.',
    ],
    required_documents: [
      'Aadhaar Card',
      'BPL Ration Card / Income Certificate',
      'Age Proof',
      'Bank / Post Office Passbook',
    ],
    application_url: 'https://nsap.nic.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },
  {
    name: 'Indira Gandhi National Old Age Pension Scheme (IGNOAPS)',
    description:
      'Dedicated monthly pension scheme under NSAP supporting senior citizens from Below Poverty Line households with assured monthly DBT.',
    opportunity_type: 'scheme',
    scheme_category: 'Senior Citizens',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'National Social Assistance Programme (NSAP)',
    eligibility:
      'Indian citizens aged 60 years or above belonging to a family living Below Poverty Line (BPL) as per Govt of India criteria.',
    age_min: 60,
    occupation_eligibility: ['Senior Citizen', 'All'],
    benefits:
      'Central assistance of ₹200/month (ages 60–79) and ₹500/month (age 80+), supplemented by State Government top-up (often ₹600–₹2,500+/month)',
    stipend: '₹200–₹500 Central + State Top-Up / month',
    application_process: [
      'Apply through your Block Development Office, Gram Panchayat, Urban Local Body, or state Social Justice e-portal.',
      'Verify BPL household status and age (60+) with District Welfare Officer.',
      'Pension is credited monthly directly to your bank/post office account.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Age Proof (Voter ID / Birth / School Certificate)',
      'BPL Card / Income Proof',
      'Bank Passbook',
    ],
    application_url: 'https://nsap.nic.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/ignoaps',
  },
  {
    name: 'Senior Citizens Savings Scheme (SCSS)',
    description:
      'Sovereign-backed retirement savings deposit scheme for Indian senior citizens offering the highest guaranteed quarterly interest payout among small-savings instruments.',
    opportunity_type: 'scheme',
    scheme_category: 'Senior Citizens',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Finance',
    department: 'Department of Economic Affairs / India Post',
    eligibility:
      'Resident Indian citizens aged 60 years and above (or 55–60 for retired civilian employees / 50+ for retired defence personnel).',
    age_min: 60,
    occupation_eligibility: ['Senior Citizen', 'All'],
    benefits:
      '8.2% p.a. quarterly interest payout on deposits up to ₹30,00,000 for a 5-year tenure (extendable by 3 years) with Section 80C benefit',
    stipend: '8.2% p.a. Quarterly Interest up to ₹30 Lakh',
    application_process: [
      'Visit any India Post office or authorized public/private bank branch.',
      'Submit SCSS Form-1 with age proof, Aadhaar, PAN, and deposit cheque.',
      'Receive passbook with quarterly interest credited directly to your linked savings account.',
    ],
    required_documents: [
      'Aadhaar Card & PAN Card',
      'Age Proof / Retirement Order (if 55–60)',
      'Passport Photographs',
      'Savings Account Details',
    ],
    application_url: 'https://www.indiapost.gov.in/',
    source_url: 'https://www.nsiindia.gov.in/',
  },

  // =========================================================================
  // 5. EMPLOYMENT & SKILL DEVELOPMENT
  // =========================================================================
  {
    name: 'Mahatma Gandhi National Rural Employment Guarantee Act (MGNREGA)',
    description:
      'Statutory right-to-work programme guaranteeing at least 100 days of wage employment in a financial year to every rural household whose adult members volunteer for unskilled manual work.',
    opportunity_type: 'scheme',
    scheme_category: 'Employment & Skill Development',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'Department of Rural Development',
    eligibility:
      'Adult members (18+) of rural households willing to perform unskilled manual public works and holding a Job Card.',
    age_min: 18,
    occupation_eligibility: ['Unemployed / Job Seeker', 'Artisan / Worker', 'Farmer'],
    benefits:
      'Guaranteed 100 days/year notified state daily wages paid within 15 days via DBT (or unemployment allowance if work is not provided)',
    stipend: '100 Days Guaranteed Rural Wage Employment',
    application_process: [
      'Apply at your Gram Panchayat (or UMANG app) for registration and Job Card issuance.',
      'Receive verified Job Card within 15 days and submit a written/digital work demand.',
      'Wages are transferred to Aadhaar-linked bank account based on e-muster roll attendance.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Rural Residence / Ration Card Proof',
      'Bank / Post Office Passbook',
      'Passport Photograph',
    ],
    application_url: 'https://nrega.nic.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/mgnrega',
  },
  {
    name: 'Pradhan Mantri Kaushal Vikas Yojana 4.0 (PMKVY 4.0)',
    description:
      'Flagship outcome-driven skill training, upskilling, and Recognition of Prior Learning (RPL) scheme equipping Indian youth with NSQF-aligned industry skills.',
    opportunity_type: 'scheme',
    scheme_category: 'Employment & Skill Development',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Skill Development and Entrepreneurship (MSDE)',
    department: 'National Skill Development Corporation (NSDC)',
    eligibility:
      'Indian youth aged 15–45 years (including school/college dropouts or unemployed youth) with Aadhaar and bank account.',
    age_min: 15,
    age_max: 45,
    occupation_eligibility: ['Student', 'Unemployed / Job Seeker', 'Artisan / Worker'],
    benefits:
      '100% free NSQF-certified Short-Term Training / RPL, assessment & placement assistance via Skill India Digital Hub',
    stipend: 'Free NSQF Training & Certification',
    application_process: [
      'Register on skillindiadigital.gov.in using mobile OTP and complete Aadhaar e-KYC.',
      'Browse nearby accredited PMKVY training centres by district and sector.',
      'Enrol in your chosen job role, complete training & assessment, and download NSDC certificate.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Educational Marksheet (as required by job role)',
      'Bank Account Details',
    ],
    application_url: 'https://www.skillindiadigital.gov.in/',
    source_url: 'https://www.msde.gov.in/',
  },
  {
    name: 'Deen Dayal Upadhyaya Grameen Kaushalya Yojana (DDU-GKY)',
    description:
      'Placement-linked residential and non-residential skill training scheme transforming rural poor youth aged 15–35 into an economically independent workforce.',
    opportunity_type: 'scheme',
    scheme_category: 'Employment & Skill Development',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'Rural Skills Division',
    eligibility:
      'Rural youth aged 15–35 years (up to 45 for women, PwDs, and PVTG) from BPL / MGNREGA / SHG / Antyodaya families.',
    age_min: 15,
    age_max: 35,
    occupation_eligibility: ['Unemployed / Job Seeker', 'Student'],
    benefits:
      'Free residential/non-residential training, uniform, study kit, food/lodging, post-placement support, and assured minimum-wage job placement',
    stipend: 'Free Training + Guaranteed Job Placement Support',
    application_process: [
      'Register through Kaushal Panjee (kaushalpanjee.rural.gov.in) or your Gram Panchayat.',
      'Attend mobilization camp conducted by DDU-GKY Project Implementing Agencies (PIAs).',
      'Complete 3–12 month trade training and attend placement drives.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Rural BPL / SECC / SHG / MGNREGA Card Proof',
      'Age & Educational Certificates',
      'Bank Passbook',
    ],
    application_url: 'https://kaushalpanjee.rural.gov.in/',
    source_url: 'https://ddugky.gov.in/',
  },
  {
    name: 'Mukhyamantri Seekho Kamao Yojana (Madhya Pradesh)',
    description:
      'Madhya Pradesh Youth Learn-and-Earn on-the-job training scheme placing qualified MP youth in registered industries and establishments with monthly DBT stipend.',
    opportunity_type: 'scheme',
    scheme_category: 'Employment & Skill Development',
    government_level: 'state',
    state: 'Madhya Pradesh',
    organization: 'Government of Madhya Pradesh',
    department: 'Department of Technical Education & Skill Development, MP',
    eligibility:
      'Permanent residents of Madhya Pradesh aged 18–29 years who have passed 12th, ITI, Diploma, or Graduate/higher qualification.',
    age_min: 18,
    age_max: 29,
    qualification: '12th Pass (Higher Secondary)',
    occupation_eligibility: ['Unemployed / Job Seeker', 'Student'],
    benefits:
      'Monthly stipend ₹8,000 (12th pass), ₹8,500 (ITI), ₹9,000 (Diploma), and ₹10,000 (Graduate+) plus MP State Skill Certification',
    stipend: '₹8,000 – ₹10,000 / month Stipend',
    application_process: [
      'Visit mmsky.mp.gov.in and log in via Samagra ID and Aadhaar e-KYC.',
      'Select up to preferred sectors, job roles, and Madhya Pradesh districts.',
      'Apply to approved partner establishments and sign the digital training contract.',
    ],
    required_documents: [
      'Samagra ID (e-KYC Verified)',
      'Aadhaar Card & Aadhaar-seeded Bank Account',
      '12th / ITI / Diploma / Degree Marksheet',
      'MP Domicile Proof',
    ],
    application_url: 'https://mmsky.mp.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },

  // =========================================================================
  // 6. HOUSING & BASIC NEEDS
  // =========================================================================
  {
    name: 'Pradhan Mantri Awas Yojana — Gramin (PMAY-G)',
    description:
      'Flagship rural housing mission providing financial assistance to houseless and kutcha-house rural households to construct pucca houses with basic amenities.',
    opportunity_type: 'scheme',
    scheme_category: 'Housing & Basic Needs',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'Department of Rural Development',
    eligibility:
      'Rural houseless families or households living in zero/one/two-room kutcha houses prioritized via SECC 2011 / Awaas+ survey and Gram Sabha verification.',
    occupation_eligibility: ['All'],
    benefits:
      '₹1.20 lakh (plain areas) or ₹1.30 lakh (hilly/difficult areas) + 90/95 days MGNREGA wage convergence + Swachh Bharat toilet grant',
    stipend: '₹1.20 – ₹1.30 Lakh Housing Grant + Amenities',
    application_process: [
      'Verify family inclusion in the Awaas+ / SECC beneficiary list via pmayg.nic.in or Gram Panchayat.',
      'Submit Aadhaar, bank account, and geo-tagged house site details through Panchayat Secretary / AwaasSoft.',
      'Installments are released via DBT across construction stages.',
    ],
    required_documents: [
      'Aadhaar Card',
      'MGNREGA Job Card',
      'Bank Passbook',
      'Swachh Bharat Mission (SBM) / Land Site Proof',
    ],
    application_url: 'https://pmayg.nic.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pmayg',
  },
  {
    name: 'Pradhan Mantri Awas Yojana — Urban 2.0 (PMAY-U 2.0)',
    description:
      'Central urban housing mission assisting EWS, LIG, and MIG urban families to build, purchase, or rent affordable pucca homes in Indian cities and towns.',
    opportunity_type: 'scheme',
    scheme_category: 'Housing & Basic Needs',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Housing and Urban Affairs (MoHUA)',
    department: 'Housing for All Division',
    eligibility:
      'Urban families without a pucca house anywhere in India belonging to EWS (income up to ₹3 lakh), LIG (up to ₹6 lakh), or MIG (up to ₹9 lakh).',
    income_limit: 900000,
    occupation_eligibility: ['All'],
    benefits:
      'Up to ₹2.50 lakh central assistance under BLC/AHP or up to ₹1.80 lakh interest subsidy under ISS on home loans',
    stipend: 'Up to ₹2.50 Lakh Housing / Interest Subsidy',
    application_process: [
      'Apply online via pmay-urban.gov.in -> PMAY-U 2.0 Citizen Assessment portal.',
      'Verify Aadhaar, urban residence, and family income details.',
      'Urban Local Body / Lending Institution verifies eligibility before sanction.',
    ],
    required_documents: [
      'Aadhaar Card (All Adult Family Members)',
      'Income Certificate',
      'Urban Land Title (for BLC) or Home Loan Application',
      'Bank Account Passbook',
    ],
    application_url: 'https://pmaymis.gov.in/',
    source_url: 'https://pmay-urban.gov.in/',
  },
  {
    name: 'Pradhan Mantri Ujjwala Yojana 2.0 (PMUY 2.0)',
    description:
      'Clean cooking fuel welfare scheme providing deposit-free LPG connections along with first refill and stove support to adult women from economically weaker households.',
    opportunity_type: 'scheme',
    scheme_category: 'Housing & Basic Needs',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Petroleum and Natural Gas',
    department: 'Public Sector Oil Marketing Companies (IOCL/BPCL/HPCL)',
    eligibility:
      'Adult women aged 18+ belonging to BPL / SECC / SC / ST / Antyodaya / PMAY / forest dweller / migrant households without an existing LPG connection.',
    age_min: 18,
    gender_eligibility: 'Female',
    occupation_eligibility: ['All'],
    benefits:
      '₹1,600 cash assistance for deposit-free 14.2 kg/5 kg LPG cylinder, free first refill, hotplate/stove, plus ₹300 targeted refill subsidy',
    stipend: 'Deposit-Free LPG Connection + Stove + Refill',
    application_process: [
      'Visit pmuy.gov.in and select "Apply for New Ujjwala 2.0 Connection".',
      'Choose IndianOil (Indane), Bharatgas, or HP Gas and complete online e-KYC.',
      'Submit self-declaration (for migrants) or BPL/ration card at nearest distributor.',
    ],
    required_documents: [
      'Aadhaar Card (Applicant)',
      'Ration Card / State Residence Proof (or Family Self-Declaration for Migrants)',
      'Bank Account Passbook',
    ],
    application_url: 'https://www.pmuy.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pmuy',
  },
  {
    name: 'Jal Jeevan Mission (Har Ghar Jal)',
    description:
      'National rural drinking water mission ensuring functional household tap connections (FHTC) delivering safe, adequate potable water (55 LPCD) to every rural household.',
    opportunity_type: 'scheme',
    scheme_category: 'Housing & Basic Needs',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Jal Shakti',
    department: 'Department of Drinking Water and Sanitation',
    eligibility:
      'All rural households across Indian villages (and rural schools, Anganwadis, and Gram Panchayat buildings) awaiting functional tap water.',
    occupation_eligibility: ['All'],
    benefits:
      'Functional Household Tap Water Connection (55 litres per capita per day) with community water quality testing support',
    stipend: 'Functional Household Tap Water Supply',
    application_process: [
      'Contact your Village Water and Sanitation Committee (VWSC / Pani Samiti) or Gram Panchayat.',
      'Verify village saturation and FHTC rollout status on ejalshakti.gov.in.',
      'Household tap connection is installed under the Gram Panchayat Village Action Plan.',
    ],
    required_documents: [
      'Aadhaar Card / Household Ration Card',
      'Gram Panchayat Household Confirmation',
    ],
    application_url: 'https://jaljeevanmission.gov.in/',
    source_url: 'https://ejalshakti.gov.in/',
  },
  {
    name: 'PM Surya Ghar: Muft Bijli Yojana',
    description:
      'Central rooftop solar subsidy programme helping residential households generate clean electricity and access up to 300 units of free monthly electricity.',
    opportunity_type: 'scheme',
    scheme_category: 'Housing & Basic Needs',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of New and Renewable Energy (MNRE)',
    department: 'National Portal for Rooftop Solar',
    eligibility:
      'Indian residential homeowners with a valid grid electricity connection and suitable roof space who have not availed prior central rooftop solar subsidy.',
    occupation_eligibility: ['All'],
    benefits:
      'Central DBT subsidy of ₹30,000 (1 kW), ₹60,000 (2 kW), up to ₹78,000 (3 kW & above) + low-interest collateral-free loans',
    stipend: 'Up to ₹78,000 Rooftop Solar Subsidy',
    application_process: [
      'Register on pmsuryaghar.gov.in using your State, Electricity Distribution Company (DISCOM), and Consumer Number.',
      'Submit application, wait for DISCOM technical feasibility approval, and install via a registered vendor.',
      'Submit plant details for net-metering and receive subsidy directly in bank account within 30 days.',
    ],
    required_documents: [
      'Latest Electricity Bill',
      'Aadhaar Card',
      'Bank Account Details / Cancelled Cheque',
      'Roof Ownership Proof',
    ],
    application_url: 'https://pmsuryaghar.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },

  // =========================================================================
  // 7. BUSINESS & ENTREPRENEURSHIP
  // =========================================================================
  {
    name: 'Pradhan Mantri Mudra Yojana (PMMY)',
    description:
      'Flagship micro-enterprise credit scheme providing collateral-free institutional loans to non-corporate, non-farm small & micro enterprises across manufacturing, trading, and services.',
    opportunity_type: 'scheme',
    scheme_category: 'Business & Entrepreneurship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Finance',
    department: 'Department of Financial Services / MUDRA',
    eligibility:
      'Indian citizens aged 18+ with a viable non-farm income-generating micro/small business plan (manufacturing, trading, service, or allied agri activity).',
    age_min: 18,
    occupation_eligibility: ['Self-Employed / Business', 'Artisan / Worker', 'Unemployed / Job Seeker'],
    benefits:
      'Collateral-free business loans under Shishu (up to ₹50,000), Kishor (₹50,001–₹5 lakh), Tarun (₹5–₹10 lakh), and Tarun Plus (up to ₹20 lakh)',
    stipend: 'Collateral-Free Loan up to ₹20 Lakh',
    application_process: [
      'Apply online through JanSamarth (jansamarth.in) / Udyami Mitra (udyamimitra.in) or visit a scheduled bank / NBFC / MFI.',
      'Submit business plan, KYC, and Udyam Registration (if applicable).',
      'Bank appraises cashflows and sanctions loan without third-party collateral.',
    ],
    required_documents: [
      'Aadhaar Card & PAN Card',
      'Business Address & Quotation / Business Plan',
      'Last 6 Months Bank Statement',
      'Udyam Registration Certificate (recommended)',
    ],
    application_url: 'https://www.mudra.org.in/',
    source_url: 'https://www.jansamarth.in/',
  },
  {
    name: 'Stand-Up India Scheme',
    description:
      'Greenfield entrepreneurship credit scheme facilitating bank loans between ₹10 lakh and ₹1 crore specifically for SC, ST, and Women entrepreneurs.',
    opportunity_type: 'scheme',
    scheme_category: 'Business & Entrepreneurship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Finance / SIDBI',
    department: 'Department of Financial Services',
    eligibility:
      'SC/ST and/or Women entrepreneurs aged 18+ launching a NEW (greenfield) enterprise in manufacturing, services, agri-allied, or trading sectors (51%+ shareholding if non-individual).',
    age_min: 18,
    category_eligibility: ['SC', 'ST', 'General', 'OBC', 'EWS'],
    occupation_eligibility: ['Self-Employed / Business', 'Unemployed / Job Seeker'],
    benefits:
      'Composite bank loan of ₹10 lakh to ₹1 crore with CGTMSE credit guarantee and handholding support',
    stipend: '₹10 Lakh – ₹1 Crore Greenfield Business Loan',
    application_process: [
      'Register on standupmitra.in or jansamarth.in and complete the entrepreneur readiness questionnaire.',
      'Upload project report for your new greenfield venture.',
      'Connect with the nearest scheduled commercial bank branch for appraisal and sanction.',
    ],
    required_documents: [
      'Aadhaar, PAN & Address Proof',
      'SC / ST Caste Certificate (where applicable)',
      'Detailed Greenfield Project Report (DPR)',
      'Business Premises & Machinery Quotations',
    ],
    application_url: 'https://www.standupmitra.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/sui',
  },
  {
    name: 'Startup India Seed Fund Scheme (SISFS)',
    description:
      'Early-stage funding scheme by DPIIT providing capital assistance to startups for proof of concept, prototype development, product trials, market entry, and commercialization.',
    opportunity_type: 'scheme',
    scheme_category: 'Business & Entrepreneurship',
    government_level: 'central',
    state: 'All India',
    organization: 'Department for Promotion of Industry and Internal Trade (DPIIT)',
    department: 'Ministry of Commerce & Industry',
    eligibility:
      'DPIIT-recognized startups incorporated less than 2 years ago with at least 51% Indian promoter shareholding and not having received over ₹10 lakh in central/state monetary support.',
    occupation_eligibility: ['Self-Employed / Business', 'Student'],
    benefits:
      'Up to ₹20 lakh grant for prototype validation/trials and up to ₹50 lakh convertible/debt investment for commercialization via incubators',
    stipend: 'Up to ₹20L Grant + ₹50L Seed Investment',
    application_process: [
      'Obtain DPIIT Startup Recognition on startupindia.gov.in.',
      'Select up to three eligible SISFS-approved incubators on seedfund.startupindia.gov.in.',
      'Submit pitch deck, incorporation certificate, and utilization plan for incubator jury review.',
    ],
    required_documents: [
      'DPIIT Recognition Certificate',
      'Certificate of Incorporation',
      'Startup Pitch Deck & Financial Projections',
      'PAN & Bank Account of Entity',
    ],
    application_url: 'https://seedfund.startupindia.gov.in/',
    source_url: 'https://www.startupindia.gov.in/',
  },
  {
    name: 'PM SVANidhi (PM Street Vendor’s AtmaNirbhar Nidhi)',
    description:
      'Micro-credit facility empowering urban street vendors, hawkers, and rehri-patri vendors with collateral-free working capital loans and digital cashback incentives.',
    opportunity_type: 'scheme',
    scheme_category: 'Business & Entrepreneurship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Housing and Urban Affairs (MoHUA)',
    department: 'Deendayal Antyodaya Yojana — NULM',
    eligibility:
      'Urban street vendors operating in towns/cities with Certificate of Vending / ID Card or ULB Letter of Recommendation.',
    age_min: 18,
    occupation_eligibility: ['Self-Employed / Business', 'Artisan / Worker'],
    benefits:
      'Progressive working capital loans of ₹10,000, ₹20,000, and ₹50,000 with 7% interest subsidy and up to ₹1,200/year digital cashback',
    stipend: '₹10k -> ₹20k -> ₹50k Loan + 7% Subsidy',
    application_process: [
      'Visit pmsvanidhi.mohua.gov.in or your nearest Common Service Centre (CSC) / Urban Local Body.',
      'Verify vendor certificate / Letter of Recommendation and mobile OTP.',
      'Select lender bank/MFI and receive collateral-free loan directly into your bank account.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Certificate of Vending / Voter ID / ULB Recommendation Letter',
      'Bank Account Passbook',
    ],
    application_url: 'https://pmsvanidhi.mohua.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pmsvanidhi',
  },
  {
    name: 'PM Vishwakarma Yojana',
    description:
      'End-to-end artisan and craftsperson support scheme covering 18 traditional trades (carpenter, blacksmith, potter, tailor, mason, barber, cobbler, goldsmith, etc.).',
    opportunity_type: 'scheme',
    scheme_category: 'Business & Entrepreneurship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Micro, Small & Medium Enterprises (MSME)',
    department: 'Office of Development Commissioner (MSME)',
    eligibility:
      'Traditional self-employed artisans & craftspersons aged 18+ working with hands and tools in 18 notified trades; one member per family.',
    age_min: 18,
    occupation_eligibility: ['Artisan / Worker', 'Self-Employed / Business'],
    benefits:
      'PM Vishwakarma ID, ₹15,000 toolkit e-voucher, ₹500/day skill training stipend, and collateral-free ₹1 lakh + ₹2 lakh loans @ 5% interest',
    stipend: '₹15k Toolkit + ₹500/day + ₹3L Loan @ 5%',
    application_process: [
      'Register at your nearest CSC via biometric Aadhaar authentication on pmvishwakarma.gov.in.',
      'Verification is completed across Gram Panchayat/ULB, District Committee, and Screening Committee.',
      'Complete 5–7 day Basic Training to unlock toolkit voucher and concessional enterprise credit.',
    ],
    required_documents: [
      'Aadhaar Card (Biometric KYC)',
      'Ration Card / Family Members Details',
      'Bank Account Passbook',
      'Self-Declaration of Traditional Artisan Trade',
    ],
    application_url: 'https://pmvishwakarma.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pm-vishwakarma',
  },

  // =========================================================================
  // 8. RURAL DEVELOPMENT
  // =========================================================================
  {
    name: 'Deendayal Antyodaya Yojana — National Rural Livelihoods Mission (DAY-NRLM)',
    description:
      'Centrally sponsored rural poverty alleviation mission organizing poor rural women into Self-Help Groups (SHGs) for financial inclusion, revolving funds, and diversified livelihoods.',
    opportunity_type: 'scheme',
    scheme_category: 'Rural Development',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'Rural Livelihoods Division (Aajeevika)',
    eligibility:
      'Rural poor households (at least one woman member per household) mobilized through village-level Self-Help Groups.',
    occupation_eligibility: ['Farmer', 'Homemaker', 'Self-Employed / Business', 'Artisan / Worker'],
    benefits:
      'Revolving Fund (₹20,000–₹30,000/SHG), Community Investment Fund (up to ₹2.5 lakh/SHG), interest subvention, and farm/non-farm enterprise training',
    stipend: 'SHG Revolving Fund & Subsidized Livelihood Credit',
    application_process: [
      'Contact your village-level Aajeevika Sakhi or Block Mission Management Unit (BMMU).',
      'Join or form an SHG of 10–15 rural women and open a group savings bank account.',
      'Track SHG grading and livelihood grants through aajeevika.gov.in.',
    ],
    required_documents: [
      'Aadhaar Card of Group Members',
      'Rural Household / SECC Proof',
      'SHG Bank Account & Resolution Copy',
    ],
    application_url: 'https://aajeevika.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/day-nrlm',
  },
  {
    name: 'SVAMITVA Scheme (Survey of Villages and Mapping with Improvised Technology)',
    description:
      'Property rights reform empowering rural residential property owners with drone-surveyed official Property Cards (Record of Rights) enabling bank credit access and dispute reduction.',
    opportunity_type: 'scheme',
    scheme_category: 'Rural Development',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Panchayati Raj',
    department: 'Survey of India & State Revenue Departments',
    eligibility:
      'Residents owning residential abadi land in notified villages covered under State SVAMITVA drone survey.',
    occupation_eligibility: ['All'],
    benefits:
      'Free legal Property Card / Sanad usable as collateral for bank loans and property boundary verification',
    stipend: 'Official Rural Property Card (Sanad)',
    application_process: [
      'Participate during Gram Sabha demarcation (Chuna-marking) and drone survey notification in your village.',
      'Verify draft map and ownership claim during the inquiry window.',
      'Download digital SVAMITVA Property Card via DigiLocker or svamitva.nic.in.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Existing Village Possession / Tax Receipt (if available)',
    ],
    application_url: 'https://svamitva.nic.in/',
    source_url: 'https://www.panchayat.gov.in/',
  },
  {
    name: 'Pradhan Mantri Gram Sadak Yojana (PMGSY)',
    description:
      'All-weather rural road connectivity mission connecting eligible unconnected rural habitations and upgrading rural agricultural market corridors.',
    opportunity_type: 'scheme',
    scheme_category: 'Rural Development',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'National Rural Infrastructure Development Agency (NRIDA)',
    eligibility:
      'Unconnected rural habitations and rural market/school/hospital link corridors proposed by Panchayats and State Rural Roads Development Agencies.',
    occupation_eligibility: ['All'],
    benefits:
      'All-weather paved road connectivity to rural villages, schools, health centres, and mandis',
    stipend: 'All-Weather Rural Road Infrastructure',
    application_process: [
      'Gram Panchayats and elected representatives propose eligible habitations in the District Rural Roads Plan.',
      'Citizens can track road sanction, progress, and quality feedback via the Meri Sadak mobile app or omms.nic.in.',
    ],
    required_documents: [
      'Panchayat Resolution & Habitation Census Mapping (Institutional Proposal)',
    ],
    application_url: 'https://omms.nic.in/',
    source_url: 'https://www.india.gov.in/',
  },
  {
    name: 'Shyama Prasad Mukherji Rurban Mission (SPMRM)',
    description:
      'Archived central cluster development mission (2016–2022 implementation phase) that developed 300 rural-urban growth clusters with economic, civic, and digital infrastructure.',
    opportunity_type: 'scheme',
    scheme_category: 'Rural Development',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'Rurban Division',
    eligibility:
      'Historical mission (2016–2022): No longer accepting new cluster proposals; existing sanctioned cluster works transitioned to convergence/state completion.',
    occupation_eligibility: ['All'],
    source_trust_status: 'Historical',
    benefits: 'Historical cluster convergence infrastructure for 300 rural clusters (active new intake closed)',
    stipend: 'Historical Programme (Archived)',
    application_process: [
      'New applications are closed as the central SPMRM cluster approval phase concluded.',
      'Refer to ongoing DAY-NRLM or PMAY-G programmes for active rural development support.',
    ],
    required_documents: ['Not accepting new citizen applications'],
    application_url: 'https://rurban.gov.in/',
    source_url: 'https://rural.gov.in/',
    status: 'closed',
  },

  // =========================================================================
  // 9. DISABILITY SUPPORT
  // =========================================================================
  {
    name: 'Unique Disability ID (UDID) Project — Swavlamban',
    description:
      'Single-window national identity database and disability card enabling seamless access to all central & state disability welfare benefits, travel concessions, and scholarships.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Social Justice & Empowerment',
    department: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    eligibility:
      'Indian citizens with any of the 21 recognized benchmark disabilities under the RPwD Act, 2016.',
    disability_eligibility: 'PwBD (40% or more)',
    occupation_eligibility: ['All'],
    benefits:
      'Nationwide valid UDID Card + digital Disability Certificate for pensions, assistive devices, reservations, and scholarships',
    stipend: 'National Digital Disability ID & Benefits Access',
    application_process: [
      'Apply online at swavlambancard.gov.in under "Apply for Disability Certificate & UDID Card".',
      'Upload Aadhaar, photo, address proof, and existing medical certificate (if any).',
      'Complete Chief Medical Officer (CMO) / Medical Board assessment at your district hospital.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Passport-size Photograph & Signature/Thumb Impression',
      'Address Proof',
      'Previous Medical Records / Disability Certificate (if renewing)',
    ],
    application_url: 'https://www.swavlambancard.gov.in/',
    source_url: 'https://depwd.gov.in/',
  },
  {
    name: 'ADIP Scheme (Assistance to Disabled Persons for Aids & Appliances)',
    description:
      'Provides free or subsidized durable, modern scientific assistive aids and devices (hearing aids, tricycles, wheelchairs, prosthetics, smart canes) to Persons with Disabilities.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Social Justice & Empowerment',
    department: 'DEPwD / ALIMCO',
    eligibility:
      'Indian citizens with minimum 40% benchmark disability (UDID/Certificate) and monthly family income up to ₹30,000 (100% free up to ₹22,500/month; 50% subsidy ₹22,501–₹30,000/month).',
    income_limit: 360000,
    disability_eligibility: 'PwBD (40% or more)',
    occupation_eligibility: ['All'],
    benefits:
      'Free motorized tricycles, prosthetics, BTE hearing aids, Braille kits, or wheelchairs up to scheme cost ceilings',
    stipend: '100% Free Assistive Aids (Income ≤ ₹22.5k/mo)',
    application_process: [
      'Locate nearest ALIMCO Assessment Camp, Composite Regional Centre (CRC), or apply through depwd.gov.in.',
      'Submit UDID Card, Aadhaar, and income certificate for clinical assessment.',
      'Collect fitted assistive device at distribution camp.',
    ],
    required_documents: [
      'UDID Card / 40%+ Disability Certificate',
      'Aadhaar Card',
      'Monthly Family Income Certificate',
      'Passport-size Photographs',
    ],
    application_url: 'https://adip.depwd.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/adip',
  },
  {
    name: 'Indira Gandhi National Disability Pension Scheme (IGNDPS)',
    description:
      'Monthly social security pension under NSAP supporting BPL household citizens living with severe or multiple disabilities.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'NSAP Division',
    eligibility:
      'Indian citizens aged 18–79 years belonging to Below Poverty Line (BPL) families with 80% or more severe/multiple disability.',
    age_min: 18,
    age_max: 79,
    disability_eligibility: 'PwBD (40% or more)',
    occupation_eligibility: ['All'],
    benefits:
      'Central pension assistance of ₹300/month (₹500 at 80+) plus matching State Government disability pension top-up',
    stipend: 'Monthly Disability Pension + State Top-Up',
    application_process: [
      'Apply at your Block Office, Gram Panchayat, Municipal Corporation, or State Social Welfare portal.',
      'Submit UDID / 80% disability certificate and BPL card.',
      'Monthly pension is credited via DBT to your Aadhaar-linked bank account.',
    ],
    required_documents: [
      'UDID Card / Disability Certificate (80%+)',
      'BPL Ration Card / Income Proof',
      'Aadhaar Card & Bank Passbook',
    ],
    application_url: 'https://nsap.nic.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/igndps',
  },

  // =========================================================================
  // 10. SOCIAL SECURITY & FINANCIAL ASSISTANCE
  // =========================================================================
  {
    name: 'Pradhan Mantri Jeevan Jyoti Bima Yojana (PMJJBY)',
    description:
      'Affordable government-backed renewable term life insurance cover providing financial protection to subscriber families in case of death due to any cause.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Finance',
    department: 'Department of Financial Services / Jansuraksha',
    eligibility:
      'Indian residents aged 18–50 years holding a savings bank or post office account with consent for annual auto-debit.',
    age_min: 18,
    age_max: 50,
    occupation_eligibility: ['All'],
    benefits: '₹2,00,000 term life insurance cover to nominee at ₹436/year premium',
    stipend: '₹2,00,000 Life Cover @ ₹436 / year',
    application_process: [
      'Enrol through netbanking/mobile app or visit your bank / post office branch.',
      'Submit PMJJBY consent-cum-declaration form with nominee name.',
      'Annual premium of ₹436 is auto-debited each May for uninterrupted renewal up to age 55.',
    ],
    required_documents: [
      'Savings Bank / Post Office Account',
      'Aadhaar Card',
      'Nominee Identity Details',
    ],
    application_url: 'https://jansuraksha.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pmjjby',
  },
  {
    name: 'Pradhan Mantri Suraksha Bima Yojana (PMSBY)',
    description:
      'Ultra-low-cost accidental death and disability insurance scheme safeguarding earning citizens and families across India.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Finance',
    department: 'Department of Financial Services / Jansuraksha',
    eligibility:
      'Indian citizens aged 18–70 years having a savings bank or post office account with auto-debit consent.',
    age_min: 18,
    age_max: 70,
    occupation_eligibility: ['All'],
    benefits:
      '₹2,00,000 accidental death / total permanent disability cover (₹1 lakh partial permanent disability) at just ₹20/year',
    stipend: '₹2,00,000 Accident Cover @ ₹20 / year',
    application_process: [
      'Apply online in your bank app/portal or submit the 1-page PMSBY form at your bank branch or BC outlet.',
      'Authorize ₹20 annual auto-debit with nominee details.',
    ],
    required_documents: [
      'Savings Bank / Post Office Account',
      'Aadhaar Card',
      'Nominee Details',
    ],
    application_url: 'https://jansuraksha.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pmsby',
  },
  {
    name: 'Pradhan Mantri Shram Yogi Maan-Dhan (PM-SYM)',
    description:
      'Voluntary, contributory old-age pension scheme with matching central government contribution tailored for unorganised sector workers.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Labour & Employment',
    department: 'Directorate General of Labour Welfare / LIC',
    eligibility:
      'Unorganised workers (street vendors, rickshaw pullers, construction workers, domestic helpers, agricultural labourers) aged 18–40 with monthly income ≤ ₹15,000 and non-EPFO/ESIC/NPS members.',
    age_min: 18,
    age_max: 40,
    income_limit: 180000,
    occupation_eligibility: ['Artisan / Worker', 'Self-Employed / Business', 'Farmer'],
    benefits:
      'Assured minimum monthly pension of ₹3,000 after age 60 with equal 50:50 contribution matched by Central Government',
    stipend: '₹3,000 / month Guaranteed Pension @ 60',
    application_process: [
      'Apply via maandhan.in (self-enrolment) or visit your nearest CSC with Aadhaar and savings bank passbook.',
      'Pay first monthly contribution (₹55–₹200 based on entry age) and download your PM-SYM Shram Yogi Pension Card.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Savings Bank / Jan Dhan Account + IFSC',
      'Active Mobile Number',
    ],
    application_url: 'https://maandhan.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/pm-sym',
  },
  {
    name: 'e-Shram National Database for Unorganised Workers',
    description:
      'Universal 12-digit UAN registration platform integrating unorganised, gig, construction, and migrant workers into government social security, skilling, and accident cover.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Labour & Employment',
    department: 'Unorganised Workers Social Security Division',
    eligibility:
      'Unorganised, gig, platform, construction, domestic, and agricultural workers aged 16–59 who are NOT EPFO or ESIC members.',
    age_min: 16,
    age_max: 59,
    occupation_eligibility: ['Artisan / Worker', 'Self-Employed / Business', 'Farmer', 'Unemployed / Job Seeker'],
    benefits:
      'Universal e-Shram UAN card, ₹2 lakh PMSBY accidental cover linkage, and single-window access to state/central welfare & ration portability',
    stipend: 'e-Shram Card + Social Welfare Linkage',
    application_process: [
      'Open register.eshram.gov.in or visit a CSC / State Seva Kendra.',
      'Verify Aadhaar-linked mobile via OTP and update occupation, skill, and bank details.',
      'Download your instant 12-digit e-Shram Card.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Active Mobile Number linked to Aadhaar',
      'Bank Account Number with IFSC',
    ],
    application_url: 'https://eshram.gov.in/',
    source_url: 'https://www.myscheme.gov.in/schemes/eshram',
  },

  // =========================================================================
  // EXPANDED SCHOLARSHIPS TRACK (INDEPENDENT — NEVER MERGED WITH SCHEMES)
  // =========================================================================
  {
    name: 'Central Sector Scheme of Scholarships for College and University Students (CSSS)',
    description:
      'National merit-cum-means scholarship administered on NSP supporting meritorious Class 12 top-20th-percentile students pursuing regular undergraduate and postgraduate degrees.',
    opportunity_type: 'scholarship',
    scheme_category: 'Merit-Based Scholarship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Education',
    department: 'Department of Higher Education (NSP)',
    eligibility:
      'Students above 80th percentile in Class 12 board exams pursuing regular UG/PG degree courses with annual parental income up to ₹4.5 lakh.',
    qualification: '12th Pass (Higher Secondary)',
    minimum_cgpa: 80,
    income_limit: 450000,
    occupation_eligibility: ['Student'],
    benefits:
      '₹12,000 per year for first 3 years of graduation and ₹20,000 per year for 4th/5th year & postgraduate studies',
    stipend: '₹12,000 – ₹20,000 / year',
    application_process: [
      'Generate One-Time Registration (OTR) ID on scholarships.gov.in.',
      'Select Central Sector Scholarship (Department of Higher Education) and enter Class 12 Roll No. & income details.',
      'Complete Aadhaar face-auth / e-KYC and await institutional & state verification.',
    ],
    required_documents: [
      'Class 12 Board Marksheet',
      'Family Income Certificate (≤ ₹4.5 Lakh)',
      'Aadhaar Card & OTR ID',
      'College Bonafide & Bank Passbook',
    ],
    application_url: 'https://scholarships.gov.in/',
    source_url: 'https://scholarships.gov.in/All-Scholarships',
  },
  {
    name: 'Pre-Matric Scholarship Scheme for SC / OBC / Minority Students (NSP)',
    description:
      'Need-based central pre-matric scholarship supporting school students in Classes 9 & 10 from SC, OBC, DNT, and economically weaker households to prevent school dropouts.',
    opportunity_type: 'scholarship',
    scheme_category: 'Pre-Matric Scholarship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Social Justice & Empowerment / NSP',
    department: 'National Scholarship Portal (NSP)',
    eligibility:
      'Regular full-time students in Classes 9 & 10 belonging to SC/OBC/EBC/DNT categories with annual parental income up to ₹2.5 lakh.',
    age_max: 20,
    income_limit: 250000,
    category_eligibility: ['SC', 'ST', 'OBC', 'EWS'],
    occupation_eligibility: ['Student'],
    benefits: '₹3,500 (Day Scholar) to ₹7,000 (Hosteller) annual academic allowance via DBT',
    stipend: '₹3,500 – ₹7,000 / year',
    application_process: [
      'Complete OTR registration on scholarships.gov.in (or State Scholarship Portal).',
      'Submit school bonafide, category certificate, and parent income proof.',
      'School Principal verifies attendance before DBT transfer.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Caste / Category Certificate',
      'Family Income Certificate (≤ ₹2.5 Lakh)',
      'Previous Class Marksheet & Bank Passbook',
    ],
    application_url: 'https://scholarships.gov.in/',
    source_url: 'https://socialjustice.gov.in/',
  },
  {
    name: 'Post-Matric Scholarship for SC / ST / OBC Students (Central & State)',
    description:
      'Comprehensive need-based financial assistance reimbursing non-refundable tuition fees and monthly maintenance allowance for post-Class 10 students up to PhD level.',
    opportunity_type: 'scholarship',
    scheme_category: 'Post-Matric Scholarship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Social Justice & Empowerment / Ministry of Tribal Affairs',
    department: 'National & State Scholarship Portals',
    eligibility:
      'Students from SC, ST, or OBC categories pursuing Class 11 to PhD recognized courses with parental income ≤ ₹2.5 lakh (SC/ST) or ₹1.5–₹2.5 lakh (OBC).',
    qualification: '10th Pass (Secondary)',
    income_limit: 250000,
    category_eligibility: ['SC', 'ST', 'OBC'],
    occupation_eligibility: ['Student'],
    benefits:
      '100% compulsory non-refundable tuition & exam fee reimbursement plus ₹2,500–₹13,500 annual maintenance allowance',
    stipend: 'Full Tuition Fees + Maintenance Allowance',
    application_process: [
      'Apply on scholarships.gov.in or your respective State Scholarship Portal (e.g., MP MPTAASC / UP Scholarship).',
      'Upload caste certificate, income certificate, fee receipt, and freeship card.',
      'Institution verifies admission and attendance digitally.',
    ],
    required_documents: [
      'Caste Certificate',
      'Income Certificate',
      'Previous Qualifying Marksheet & Fee Receipt',
      'Aadhaar-seeded Bank Account',
    ],
    application_url: 'https://scholarships.gov.in/',
    source_url: 'https://scholarships.gov.in/All-Scholarships',
  },
  {
    name: 'INSPIRE Scholarship for Higher Education (SHE — DST)',
    description:
      'Department of Science & Technology merit scholarship encouraging top 1% Class 12 science rankers to pursue B.Sc./B.S./Integrated M.Sc. in Basic & Natural Sciences.',
    opportunity_type: 'scholarship',
    scheme_category: 'Merit-Based Scholarship',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Science & Technology (DST)',
    department: 'Ministry of Science & Technology',
    eligibility:
      'Indian students aged 17–22 ranking in top 1% of Class 12 boards or top 10,000 in JEE/NEET pursuing Basic & Natural Science degrees.',
    age_min: 17,
    age_max: 22,
    qualification: '12th Pass (Higher Secondary)',
    branch: 'Science / Physics / Chemistry / Mathematics / Biology',
    minimum_cgpa: 85,
    occupation_eligibility: ['Student'],
    benefits: '₹80,000 per year (₹60,000 scholarship + ₹20,000 summer research mentorship grant)',
    stipend: '₹80,000 / year',
    application_process: [
      'Register on online-inspire.gov.in when annual SHE call opens.',
      'Upload Class 12 marksheet, board advisory note (if issued), and college endorsement form.',
      'Annual renewal requires ≥ 60% marks or 7.0 CGPA in science subjects.',
    ],
    required_documents: [
      'Class 12 Marksheet / Rank Certificate',
      'University Endorsement Form',
      'Aadhaar & SBI Bank Account',
    ],
    application_url: 'https://online-inspire.gov.in/',
    source_url: 'https://dst.gov.in/',
  },
  {
    name: 'Mukhyamantri Medhavi Vidyarthi Yojana (MMVY — Madhya Pradesh)',
    description:
      'Madhya Pradesh state merit scholarship paying 100% college tuition fees for meritorious MP students admitted to Engineering, Medical, Law, or Undergraduate institutions.',
    opportunity_type: 'scholarship',
    scheme_category: 'State Merit Scholarship',
    government_level: 'state',
    state: 'Madhya Pradesh',
    organization: 'Government of Madhya Pradesh',
    department: 'Department of Technical Education & Higher Education, MP',
    eligibility:
      'MP domicile students scoring ≥70% (MPBSE) or ≥85% (CBSE/ICSE) in Class 12 with family annual income ≤ ₹8 lakh admitted via JEE/NEET/CLAT/recognized degree colleges.',
    qualification: '12th Pass (Higher Secondary)',
    minimum_cgpa: 70,
    income_limit: 800000,
    occupation_eligibility: ['Student'],
    benefits:
      'Full annual tuition fee coverage (up to ₹1.5 lakh for private engineering colleges and 100% in govt/AIIMS/IIT/NIT colleges)',
    stipend: '100% Tuition Fee Sponsorship',
    application_process: [
      'Register on medhavikalyan.mp.gov.in / MP Scholarship Portal 2.0 using Samagra ID.',
      'Verify Class 12 board percentage, entrance rank (JEE/NEET/CLAT if applicable), and fee demand.',
      'College forwards claim for direct state reimbursement.',
    ],
    required_documents: [
      'MP Domicile & Samagra ID',
      'Class 12 Marksheet',
      'Family Income Certificate (≤ ₹8 Lakh)',
      'Admission Allotment Letter & Fee Receipt',
    ],
    application_url: 'https://medhavikalyan.mp.gov.in/',
    source_url: 'https://scholarshipportal.mp.nic.in/',
  },

  // =========================================================================
  // EXPANDED INTERNSHIPS TRACK (INDEPENDENT — GOVT & CORPORATE)
  // =========================================================================
  {
    name: 'Prime Minister’s Internship Scheme (PMIS — Ministry of Corporate Affairs)',
    description:
      'Central government-backed 12-month corporate internship programme placing Indian youth in Top 500 Indian companies across manufacturing, IT, banking, energy, and telecom.',
    opportunity_type: 'internship',
    scheme_category: 'Government-Supported Corporate Internship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Corporate Affairs (MCA)',
    department: 'PM Internship Portal',
    eligibility:
      'Indian youth aged 21–24 years who are not engaged in full-time employment/education and have passed 10th, 12th, ITI, Diploma, or Bachelor degree (family income ≤ ₹8 lakh).',
    age_min: 21,
    age_max: 24,
    qualification: '10th Pass (Secondary)',
    income_limit: 800000,
    occupation_eligibility: ['Student', 'Unemployed / Job Seeker'],
    benefits:
      '₹5,000/month stipend (₹4,500 DBT from Govt + ₹500 from company) + ₹6,000 one-time incidental grant + PMJJBY/PMSBY cover',
    stipend: '₹5,000 / month + ₹6,000 One-Time Grant',
    mode: 'On-site',
    application_process: [
      'Create candidate profile on pminternship.mca.gov.in with Aadhaar e-KYC and academic details.',
      'Select up to 5 preferred internship roles by district, state, and sector.',
      'Accept company offer on the portal and join for 12 months hands-on training.',
    ],
    required_documents: [
      'Aadhaar Card',
      '10th / 12th / ITI / Diploma / Degree Marksheet',
      'Aadhaar-seeded Bank Account',
    ],
    application_url: 'https://pminternship.mca.gov.in/',
    source_url: 'https://pminternship.mca.gov.in/',
  },
  {
    name: 'NITI Aayog Internship Scheme',
    description:
      'Official Government of India policy research internship allowing UG, PG, and PhD students to work directly alongside NITI Aayog verticals in public policy, governance, and data.',
    opportunity_type: 'internship',
    scheme_category: 'Central Government Internship',
    government_level: 'central',
    state: 'All India',
    organization: 'NITI Aayog (National Institution for Transforming India)',
    department: 'Government of India — New Delhi',
    eligibility:
      'Bonafide Indian students pursuing UG (completed/4th sem exams), PG, or PhD in recognized Indian or foreign universities.',
    qualification: 'Undergraduate (Pursuing)',
    occupation_eligibility: ['Student'],
    benefits:
      'Official NITI Aayog Experience Certificate upon 6-week to 6-month policy attachment (unpaid educational attachment)',
    stipend: 'Certificate of Experience (Ministry Attachment)',
    location: 'New Delhi / Hybrid',
    mode: 'On-site',
    application_process: [
      'Apply online at workforindia.niti.gov.in between the 1st and 10th of any month.',
      'Choose desired domain vertical (Agriculture, Economics, AI/Data, Health, Education, Clean Energy).',
      'Submit NOC from institution at onboarding.',
    ],
    required_documents: [
      'University Bonafide / No Objection Certificate (NOC)',
      'Academic Marksheets',
      'Updated Resume & Statement of Purpose',
    ],
    application_url: 'https://workforindia.niti.gov.in/',
    source_url: 'https://www.niti.gov.in/internship',
  },
  {
    name: 'AICTE National Internship Portal (Smart Cities, ULIP & PSU Internships)',
    description:
      'Official AICTE technical and non-technical internship marketplace connecting college students with Urban Local Bodies, Smart Cities, NHAI, and industry CSR placements.',
    opportunity_type: 'internship',
    scheme_category: 'Government & Industry Supported Internship',
    government_level: 'central',
    state: 'All India',
    organization: 'All India Council for Technical Education (AICTE)',
    department: 'Ministry of Education',
    eligibility:
      'Students currently enrolled in AICTE/UGC recognized Diploma, B.E./B.Tech, BBA, B.Com, MBA, or MCA programmes across India.',
    qualification: 'Diploma',
    occupation_eligibility: ['Student'],
    benefits:
      'Verified paid & credit-bearing internships (stipend varies ₹5,000–₹20,000/month by host organization) + AICTE completion certificate',
    stipend: '₹5,000 – ₹20,000 / month (Role Dependent)',
    mode: 'Hybrid',
    application_process: [
      'Register as a Student on internship.aicte-india.org using your institute AISHE/AICTE ID.',
      'Filter openings by city, engineering/management domain, and stipend.',
      'Apply directly to Urban Local Bodies, PSUs, or partner tech companies.',
    ],
    required_documents: [
      'College ID & AICTE Student Registration',
      'Updated Resume (PDF)',
      'Academic Transcripts',
    ],
    application_url: 'https://internship.aicte-india.org/',
    source_url: 'https://internship.aicte-india.org/internships',
  },

  // =========================================================================
  // EXPANDED APPRENTICESHIPS TRACK (INDEPENDENT — NAPS & NATS)
  // =========================================================================
  {
    name: 'National Apprenticeship Promotion Scheme (NAPS — MSDE)',
    description:
      'Official Ministry of Skill Development & Entrepreneurship programme pairing youth with paid industry shop-floor & office apprenticeships with Partial Govt Stipend Support.',
    opportunity_type: 'apprenticeship',
    scheme_category: 'NAPS Apprenticeship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Skill Development and Entrepreneurship (MSDE)',
    department: 'Directorate General of Training / NSDC',
    eligibility:
      'Indian youth aged 14–35 years (18+ for hazardous industries) with minimum 5th/8th/10th/12th/ITI/Diploma or B.Voc qualification seeking practical industry apprenticeship.',
    age_min: 14,
    age_max: 35,
    qualification: '10th Pass (Secondary)',
    occupation_eligibility: ['Student', 'Unemployed / Job Seeker', 'Artisan / Worker'],
    benefits:
      'Guaranteed monthly stipend (₹5,000–₹9,000+ minimum prescribed by trade + up to ₹1,500 DBT govt share) and NCVET National Apprenticeship Certificate',
    stipend: '₹6,000 – ₹12,000 / month + NAC Certificate',
    mode: 'On-site',
    application_process: [
      'Register on apprenticeshipindia.gov.in as a Candidate and complete 100% Aadhaar e-KYC.',
      'Search approved designated & optional trade vacancies across manufacturing, automotive, IT, and retail.',
      'Accept digital apprenticeship contract issued by employer for DBT stipend activation.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Bank Account Passbook (Aadhaar-seeded for DBT)',
      '10th / ITI / Diploma Qualification Certificate',
      'Passport-size Photograph',
    ],
    application_url: 'https://www.apprenticeshipindia.gov.in/',
    source_url: 'https://www.apprenticeshipindia.gov.in/',
  },
  {
    name: 'National Apprenticeship Training Scheme (NATS 2.0 — Graduate & Diploma)',
    description:
      'Ministry of Education flagship 1-year technical apprenticeship training programme placing fresh Engineering/Non-Engineering Graduates and Polytechnic Diploma holders in PSUs & top private firms.',
    opportunity_type: 'apprenticeship',
    scheme_category: 'NATS Graduate & Diploma Apprenticeship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Education (BOAT / BOPT)',
    department: 'Department of Higher Education — NATS 2.0 Portal',
    eligibility:
      'Fresh Degree (B.E./B.Tech/B.A./B.Sc./B.Com) or 3-year Polytechnic Diploma holders who graduated within the last 3–5 years without prior 1-year work experience.',
    age_min: 18,
    age_max: 30,
    qualification: 'Diploma',
    occupation_eligibility: ['Unemployed / Job Seeker', 'Student'],
    benefits:
      'Minimum monthly stipend ₹8,000 (Diploma) and ₹9,000+ (Graduate, up to ₹15k–₹25k in PSUs like ISRO/DRDO/HAL/IOCL) with 50% Govt DBT contribution',
    stipend: '₹8,000 – ₹15,000+ / month (1-Year Paid)',
    mode: 'On-site',
    application_process: [
      'Enrol on nats.education.gov.in -> Student Registration and verify college/degree details.',
      'Obtain verified NATS Student Enrolment ID from Regional Board (BOAT/BOPT).',
      'Apply to PSU, Ministry, and corporate Graduate/Technician Apprentice openings on NATS 2.0.',
    ],
    required_documents: [
      'Degree / Provisional Diploma Certificate',
      'Consolidated Marksheets',
      'Aadhaar Card & Bank Account Passbook',
      'Passport Photograph',
    ],
    application_url: 'https://nats.education.gov.in/',
    source_url: 'https://nats.education.gov.in/',
  },
  {
    name: 'Indian Railways Act Apprentice Recruitment (RRC / NAPS)',
    description:
      'Annual nationwide paid trade apprenticeship training across Zonal Railway Workshops and Production Units for ITI-qualified technicians.',
    opportunity_type: 'apprenticeship',
    scheme_category: 'PSU / Railways Trade Apprenticeship',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Railways (Railway Recruitment Cells)',
    department: 'Indian Railways',
    eligibility:
      'Indian citizens aged 15–24 years (relaxation for SC/ST/OBC/PwBD) with 10th pass (≥50% marks) and National Trade Certificate (ITI) in notified trades.',
    age_min: 15,
    age_max: 24,
    qualification: 'ITI / Vocational Certificate',
    branch: 'ITI (Fitter / Electrician / Welder / Machinist / Mechanic)',
    minimum_cgpa: 50,
    occupation_eligibility: ['Unemployed / Job Seeker', 'Artisan / Worker'],
    benefits:
      'Monthly railway apprenticeship stipend (₹7,700–₹8,050+) + 20% Course Completed Act Apprentice (CCAA) quota in Railways Level-1 recruitment',
    stipend: '₹7,700 – ₹8,050+ / month + Level-1 Quota',
    mode: 'On-site',
    application_process: [
      'Check active Zonal RRC notifications (e.g., Western, Central, Northern, West Central Railway).',
      'Submit online application along with 10th + ITI marksheets and NAPS registration ID.',
      'Merit list is prepared directly on average 10th + ITI marks followed by document verification.',
    ],
    required_documents: [
      '10th & ITI (NCVT/SCVT) Marksheets & Certificate',
      'NAPS Candidate Profile ID',
      'Aadhaar Card & Category Certificate',
    ],
    application_url: 'https://www.apprenticeshipindia.gov.in/',
    source_url: 'https://indianrailways.gov.in/',
  },
  {
    name: 'DRDO Graduate & Diploma Apprenticeship Training (NATS)',
    description:
      'Prestigious 1-year technical apprenticeship across Defence Research & Development Organisation laboratories (Bengaluru, Delhi, Hyderabad, Pune, Gwalior) for B.Tech and Diploma holders.',
    opportunity_type: 'apprenticeship',
    scheme_category: 'NATS Graduate & Diploma Apprenticeship',
    government_level: 'central',
    state: 'All India',
    organization: 'Defence Research and Development Organisation (DRDO)',
    department: 'Ministry of Defence',
    eligibility:
      'Recent B.E./B.Tech or Diploma engineering graduates registered on the NATS portal (typically 2024–2026 passouts) across CS, ECE, Mechanical, and Aerospace branches.',
    age_min: 18,
    age_max: 28,
    qualification: 'Diploma',
    branch: 'Engineering / Computer Science / Electronics / Mechanical',
    occupation_eligibility: ['Unemployed / Job Seeker', 'Student'],
    benefits:
      '₹8,000/month (Diploma Technician) and ₹9,000–₹12,000/month (Graduate Apprentice) + DRDO R&D lab experience certificate',
    stipend: '₹8,000 – ₹12,000 / month',
    mode: 'On-site',
    application_process: [
      'Complete NATS 2.0 enrolment at nats.education.gov.in first.',
      'Watch drdo.gov.in -> Careers / What’s New for lab-wise Apprentice advertisements.',
      'Apply via RAC/NATS portal before lab closing date.',
    ],
    required_documents: [
      'NATS Enrolment Number',
      'B.E./B.Tech or Diploma Marksheets & Degree',
      'Aadhaar Card & Police Verification Certificate',
    ],
    application_url: 'https://www.drdo.gov.in/drdo/careers',
    source_url: 'https://nats.education.gov.in/',
  },
  // =========================================================================
  // ADDITIONAL STATE SCHEMES (RAJASTHAN, KARNATAKA, TAMIL NADU, UTTAR PRADESH) & SCHOLARSHIPS
  // =========================================================================
  {
    name: 'Mukhyamantri Ayushman Arogya Yojana (Rajasthan)',
    description:
      'Rajasthan state universal health insurance scheme providing cashless secondary & tertiary hospitalization coverage for Rajasthan resident families at empanelled public and private hospitals.',
    opportunity_type: 'scheme',
    scheme_category: 'Healthcare & Medical Benefits',
    government_level: 'state',
    state: 'Rajasthan',
    organization: 'Government of Rajasthan',
    department: 'Rajasthan State Health Assurance Agency',
    eligibility:
      'Resident families of Rajasthan covered under NFSA/SECC/small-marginal farmer categories (free) or registered non-NFSA families paying ₹850 annual contribution.',
    occupation_eligibility: ['All'],
    benefits: 'Up to ₹25 lakh annual cashless health insurance + ₹10 lakh accident insurance per family',
    stipend: '₹25 Lakh Cashless Medical Cover',
    application_process: [
      'Register using Jan Aadhaar ID at maay.rajasthan.gov.in or your nearest e-Mitra kiosk.',
      'Download e-Health policy card for cashless admission across empanelled Rajasthan hospitals.',
    ],
    required_documents: [
      'Jan Aadhaar Card',
      'Aadhaar Card',
      'Ration / NFSA Category Proof (if applicable)',
    ],
    application_url: 'https://chiranjeevi.rajasthan.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },
  {
    name: 'Gruha Lakshmi Scheme (Karnataka)',
    description:
      'Karnataka state women empowerment guarantee transferring monthly financial assistance directly to women heads of households to support family nutrition and expenses.',
    opportunity_type: 'scheme',
    scheme_category: 'Women & Child Welfare',
    government_level: 'state',
    state: 'Karnataka',
    organization: 'Government of Karnataka',
    department: 'Department of Women and Child Development, Karnataka',
    eligibility:
      'Woman head of a Karnataka Antyodaya, BPL, or APL Ration Card household (excluding income-tax or GST payers).',
    gender_eligibility: 'Female',
    occupation_eligibility: ['All'],
    benefits: '₹2,000 per month direct bank transfer to woman household head',
    stipend: '₹2,000 / month DBT',
    application_process: [
      'Apply via Seva Sindhu (sevasindhugs.karnataka.gov.in) or Grama One / Bangalore One / Karnataka One centres.',
      'Link Ration Card, Aadhaar, and bank account for automated monthly DBT.',
    ],
    required_documents: [
      'Karnataka Ration Card (APL/BPL/Antyodaya)',
      'Applicant Aadhaar Card',
      'Aadhaar-linked Bank Account Details',
    ],
    application_url: 'https://sevasindhugs.karnataka.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },
  {
    name: 'Pudhumai Penn — Moovalur Ramamirtham Higher Education Assurance (Tamil Nadu)',
    description:
      'Tamil Nadu state girl-student higher education scheme giving monthly DBT support to young women who studied Classes 6–12 in Tamil Nadu government schools upon enrolling in college.',
    opportunity_type: 'scholarship',
    scheme_category: 'State Girl Higher Education Scholarship',
    government_level: 'state',
    state: 'Tamil Nadu',
    organization: 'Government of Tamil Nadu',
    department: 'Department of Social Welfare & Women Empowerment, TN',
    eligibility:
      'Girl students residing in Tamil Nadu who completed Classes 6 to 12 in TN Government Schools and enrolled in recognized UG, Diploma, or ITI courses.',
    gender_eligibility: 'Female',
    qualification: '12th Pass (Higher Secondary)',
    occupation_eligibility: ['Student'],
    benefits: '₹1,000 per month transferred directly until completion of UG/Diploma/ITI degree',
    stipend: '₹1,000 / month College Allowance',
    application_process: [
      'Apply through your college nodal officer on the Tamil Nadu Pudhumai Penn portal (penkalvi.tn.gov.in).',
      'EMIS school records (Class 6–12 Govt school) and college enrolment are verified digitally.',
    ],
    required_documents: [
      'EMIS Number & Class 6–12 TN Govt School Proof',
      'Aadhaar Card & Bank Passbook',
      'College Bonafide Admission Proof',
    ],
    application_url: 'https://penkalvi.tn.gov.in/',
    source_url: 'https://www.tn.gov.in/',
  },
  {
    name: 'Mukhyamantri Kanya Sumangala Yojana (Uttar Pradesh)',
    description:
      'Uttar Pradesh state conditional cash transfer programme supporting a girl child across six life and educational milestones from birth through college graduation admission.',
    opportunity_type: 'scheme',
    scheme_category: 'Women & Child Welfare',
    government_level: 'state',
    state: 'Uttar Pradesh',
    organization: 'Government of Uttar Pradesh',
    department: 'Department of Women & Child Development, UP',
    eligibility:
      'UP permanent resident families with annual family income up to ₹3,00,000 (maximum 2 girl children per family).',
    gender_eligibility: 'Female',
    income_limit: 300000,
    occupation_eligibility: ['Student', 'All'],
    benefits: '₹25,000 total phased DBT grants across 6 stages from birth & vaccination up to degree/diploma entry',
    stipend: '₹25,000 Phased DBT Grant',
    application_process: [
      'Register online at mksy.up.gov.in and submit stage-wise school/birth certificates.',
      'District Probation Officer / SDM verifies UP domicile and income eligibility.',
    ],
    required_documents: [
      'UP Residence Proof & Family Income Certificate (≤ ₹3 Lakh)',
      'Girl Child Birth / School Admission Certificate',
      'Aadhaar & Bank Passbook',
    ],
    application_url: 'https://mksy.up.gov.in/',
    source_url: 'https://www.myscheme.gov.in/',
  },
  {
    name: 'AICTE Pragati Scholarship Scheme for Girl Students',
    description:
      'Dedicated AICTE technical education scholarship empowering girl students admitted to first-year AICTE-approved Degree or Diploma engineering and technology programmes.',
    opportunity_type: 'scholarship',
    scheme_category: 'Women STEM Merit Scholarship',
    government_level: 'central',
    state: 'All India',
    organization: 'All India Council for Technical Education (AICTE)',
    department: 'National Scholarship Portal (NSP)',
    eligibility:
      'Up to 2 girl students per family admitted to 1st year (or lateral 2nd year) of an AICTE-approved Diploma or Degree technical course with family income ≤ ₹8 lakh.',
    gender_eligibility: 'Female',
    qualification: '12th Pass (Higher Secondary)',
    branch: 'Engineering / Technical / Diploma / B.Tech / B.E',
    income_limit: 800000,
    occupation_eligibility: ['Student'],
    benefits: '₹50,000 per year tuition/incidentals support throughout course duration (up to 4 years)',
    stipend: '₹50,000 / year',
    application_process: [
      'Register with OTR on scholarships.gov.in and select "Pragati Scholarship Scheme for Girl Students".',
      'Upload Class 10/12 marksheets, college admission letter, and income certificate.',
    ],
    required_documents: [
      'Class 10 & 12 Marksheets',
      'Family Income Certificate (≤ ₹8 Lakh)',
      'AICTE College Admission & Bonafide Certificate',
      'Aadhaar-seeded Bank Passbook',
    ],
    application_url: 'https://scholarships.gov.in/',
    source_url: 'https://www.aicte-india.org/schemes/students-development-schemes',
  },
];

const ALL_CATALOG_SEEDS: CatalogSeedInput[] = [
  ...RAW_CATALOG_SEEDS,
  ...FARMERS_AND_HEALTH_SCHEMES,
  ...WOMEN_AND_SENIOR_SCHEMES,
  ...EMP_AND_HOUSING_SCHEMES,
  ...BUSINESS_AND_RURAL_SCHEMES,
  ...DISABILITY_AND_SOCIAL_SCHEMES,
];

export const CURATED_OFFICIAL_CATALOG: UpsertOpportunityInput[] =
  ALL_CATALOG_SEEDS.map(toUpsertItem);

export function ensureOfficialCatalogSeeded(): {
  seeded: boolean;
  created: number;
  updated: number;
  totalVerified: number;
} {
  const existing = listStoredOpportunities({ verifiedOnly: false });
  const existingByName = new Map(
    existing.map((item) => [item.name.trim().toLowerCase(), item]),
  );

  const missingOrUpgrade = CURATED_OFFICIAL_CATALOG.filter((entry) => {
    const found = existingByName.get(entry.name.trim().toLowerCase());
    if (!found) return true;
    if (!found.scheme_category && entry.scheme_category) return true;
    if (!found.scheme_status_label || !found.target_beneficiaries || !found.objectives?.length) {
      return true;
    }
    const existingCats = new Set(found.scheme_categories ?? []);
    return (entry.scheme_categories ?? []).some((cat) => !existingCats.has(cat));
  });

  if (missingOrUpgrade.length === 0) {
    return {
      seeded: false,
      created: 0,
      updated: 0,
      totalVerified: listStoredOpportunities({ verifiedOnly: true }).length,
    };
  }

  const res = upsertOpportunities(missingOrUpgrade, 'all', {
    preserveVerified: true,
    actor: 'catalog-seed',
    exactNameMatchOnly: true,
  });

  return {
    seeded: true,
    created: res.created,
    updated: res.updated,
    totalVerified: listStoredOpportunities({ verifiedOnly: true }).length,
  };
}
