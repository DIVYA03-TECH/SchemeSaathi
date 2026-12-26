export type OpportunityType =
  | 'internships'
  | 'schemes'
  | 'scholarships'
  | 'apprenticeships'
  | 'all';

export type InternshipMode = 'Remote' | 'Hybrid' | 'On-site' | 'Any';

export type SocialCategory = '' | 'General' | 'OBC' | 'SC' | 'ST' | 'EWS';

export type GenderOption =
  | ''
  | 'Female'
  | 'Male'
  | 'Non-binary'
  | 'Prefer not to say';

export type DisabilityStatus =
  | ''
  | 'None'
  | 'PwBD (40% or more)'
  | 'Other / Temporary';

export const OCCUPATION_OPTIONS = [
  'Student',
  'Farmer',
  'Unemployed / Job Seeker',
  'Self-Employed / Business',
  'Artisan / Worker',
  'Salaried',
  'Homemaker',
  'Senior Citizen',
] as const;

export type OccupationOption = '' | (typeof OCCUPATION_OPTIONS)[number];

export type FarmerStatusOption = '' | 'Yes' | 'No';

export type SourceTrustStatus =
  | 'Verified Official'
  | 'Historical'
  | 'Discontinued'
  | 'Unverified';

export type WelfareCategoryIconKey =
  | 'Sprout'
  | 'HeartPulse'
  | 'Users'
  | 'ShieldCheck'
  | 'Briefcase'
  | 'Home'
  | 'Rocket'
  | 'Trees'
  | 'Accessibility'
  | 'Umbrella';

export interface WelfareSchemeCategoryMeta {
  title: string;
  shortTitle: string;
  description: string;
  icon: WelfareCategoryIconKey;
  pastelBg: string;
  borderTint: string;
  examples: string[];
}

export const WELFARE_SCHEME_CATEGORIES: readonly WelfareSchemeCategoryMeta[] = [
  {
    title: 'Farmers & Agriculture',
    shortTitle: 'Farmers & Agri',
    description:
      'Income support, crop insurance, Kisan Credit Card, micro-irrigation, and soil health programmes.',
    icon: 'Sprout',
    pastelBg: 'bg-[#E8F5EE]',
    borderTint: 'border-[#198754]/25',
    examples: ['PM-KISAN', 'PM Fasal Bima Yojana', 'Kisan Credit Card'],
  },
  {
    title: 'Healthcare & Medical Benefits',
    shortTitle: 'Healthcare',
    description:
      'Cashless hospitalization cover, maternal health incentives, and affordable generic medicines.',
    icon: 'HeartPulse',
    pastelBg: 'bg-[#FDEAE7]',
    borderTint: 'border-[#F3A69A]/55',
    examples: ['Ayushman Bharat PM-JAY', 'Janani Suraksha', 'PMBJP'],
  },
  {
    title: 'Women & Child Welfare',
    shortTitle: 'Women & Child',
    description:
      'Girl-child savings, safety & empowerment missions, Lakhpati Didi SHGs, and state women aid.',
    icon: 'Users',
    pastelBg: 'bg-[#FEF0D1]',
    borderTint: 'border-[#F5A623]/40',
    examples: ['Sukanya Samriddhi', 'Mission Shakti', 'Ladli Behna (MP)'],
  },
  {
    title: 'Senior Citizens',
    shortTitle: 'Senior Citizens',
    description:
      'Guaranteed pension schemes, old-age social assistance, and senior citizen savings security.',
    icon: 'ShieldCheck',
    pastelBg: 'bg-[#E6F4F2]',
    borderTint: 'border-[#75B9B3]/45',
    examples: ['Atal Pension Yojana', 'IGNOAPS / NSAP', 'Senior Savings'],
  },
  {
    title: 'Employment & Skill Development',
    shortTitle: 'Employment & Skills',
    description:
      'Wage employment guarantees, PMKVY skill training, placement support, and youth work readiness.',
    icon: 'Briefcase',
    pastelBg: 'bg-[#E8F5EE]',
    borderTint: 'border-[#198754]/25',
    examples: ['MGNREGA', 'PMKVY 4.0', 'Seekho Kamao (MP)'],
  },
  {
    title: 'Housing & Basic Needs',
    shortTitle: 'Housing & Needs',
    description:
      'Pucca rural & urban housing subsidies, clean LPG connections, drinking water, and rooftop solar.',
    icon: 'Home',
    pastelBg: 'bg-[#FDEAE7]',
    borderTint: 'border-[#F3A69A]/55',
    examples: ['PM Awas Yojana', 'PM Ujjwala 2.0', 'Jal Jeevan Mission'],
  },
  {
    title: 'Business & Entrepreneurship',
    shortTitle: 'Business & MSME',
    description:
      'Collateral-free Mudra loans, SC/ST & women enterprise credit, street vendor support, and artisan aid.',
    icon: 'Rocket',
    pastelBg: 'bg-[#FEF0D1]',
    borderTint: 'border-[#F5A623]/40',
    examples: ['PM Mudra Yojana', 'Stand-Up India', 'PM Vishwakarma'],
  },
  {
    title: 'Rural Development',
    shortTitle: 'Rural Development',
    description:
      'Women SHG livelihoods, rural property cards (SVAMITVA), village roads, and gram panchayat infra.',
    icon: 'Trees',
    pastelBg: 'bg-[#E6F4F2]',
    borderTint: 'border-[#75B9B3]/45',
    examples: ['DAY-NRLM', 'SVAMITVA Yojana', 'PM Gram Sadak'],
  },
  {
    title: 'Disability Support',
    shortTitle: 'Disability Support',
    description:
      'Universal Disability ID (UDID), assistive devices under ADIP, and monthly disability pensions.',
    icon: 'Accessibility',
    pastelBg: 'bg-[#E8F5EE]',
    borderTint: 'border-[#198754]/25',
    examples: ['UDID Card', 'ADIP Assistive Aids', 'IGNDPS Pension'],
  },
  {
    title: 'Social Security & Financial Assistance',
    shortTitle: 'Social Security',
    description:
      'Micro life & accident insurance, unorganised worker e-Shram benefits, and labour pensions.',
    icon: 'Umbrella',
    pastelBg: 'bg-[#FDEAE7]',
    borderTint: 'border-[#F3A69A]/55',
    examples: ['PMJJBY & PMSBY', 'PM-SYM Pension', 'e-Shram Portal'],
  },
] as const;

export function getWelfareCategorySlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function findWelfareCategoryBySlug(
  slugOrTitle?: string | null,
): WelfareSchemeCategoryMeta | undefined {
  if (!slugOrTitle) return undefined;
  const decoded = decodeURIComponent(slugOrTitle).trim().toLowerCase();
  return WELFARE_SCHEME_CATEGORIES.find(
    (cat) =>
      getWelfareCategorySlug(cat.title) === decoded ||
      cat.title.toLowerCase() === decoded,
  );
}

export type AcademicYear =
  | ''
  | '1st Year'
  | '2nd Year'
  | '3rd Year'
  | '4th Year'
  | '5th Year / Integrated'
  | 'Final Year'
  | 'Graduated / Not Enrolled';

export type HighestQualification =
  | ''
  | '10th Pass (Secondary)'
  | '12th Pass (Higher Secondary)'
  | 'ITI / Vocational Certificate'
  | 'Diploma'
  | 'Undergraduate (Pursuing)'
  | 'Undergraduate (Completed)'
  | 'Postgraduate (Pursuing)'
  | 'Postgraduate (Completed)'
  | 'Doctorate / PhD';

export type AnnualIncomeRange =
  | ''
  | 'Below ₹1 Lakh'
  | '₹1 Lakh – ₹2.5 Lakh'
  | '₹2.5 Lakh – ₹5 Lakh'
  | '₹5 Lakh – ₹8 Lakh'
  | 'Above ₹8 Lakh';

export type ExperienceLevel =
  | ''
  | 'Fresher / No prior experience'
  | 'Less than 6 months'
  | '6 – 12 months'
  | '1 – 2 years'
  | 'More than 2 years';

export const INTEREST_OPTIONS = [
  'AI/ML',
  'Data Analytics',
  'Software Development',
  'Cybersecurity',
  'Finance',
  'Research',
  'Business / Management',
  'Entrepreneurship',
  'Government Jobs',
] as const;

export type InterestArea = (typeof INTEREST_OPTIONS)[number];

export const INTERNSHIP_MODES: InternshipMode[] = [
  'Remote',
  'Hybrid',
  'On-site',
  'Any',
];

export const INDIA_STATES: readonly string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const INDIA_UNION_TERRITORIES: readonly string[] = [
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT of Delhi)',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export interface UserProfileData {
  // Basic Information
  age: string;
  state: string;
  district: string;
  gender: GenderOption;
  occupation: OccupationOption;
  farmerStatus: FarmerStatusOption;
  highestQualification: HighestQualification;
  academicYear: AcademicYear;
  branchOrStream: string;
  cgpaOrPercentage: string;
  skills: string[];
  experience: ExperienceLevel;

  // Eligibility Information
  socialCategory: SocialCategory;
  annualFamilyIncome: AnnualIncomeRange;
  disabilityStatus: DisabilityStatus;

  // Preferences
  interests: InterestArea[];
  preferredLocation: string;
  preferredMode: InternshipMode | '';
}

export const INITIAL_USER_PROFILE: UserProfileData = {
  age: '',
  state: '',
  district: '',
  gender: '',
  occupation: '',
  farmerStatus: '',
  highestQualification: '',
  academicYear: '',
  branchOrStream: '',
  cgpaOrPercentage: '',
  skills: [],
  experience: '',
  socialCategory: '',
  annualFamilyIncome: '',
  disabilityStatus: '',
  interests: [],
  preferredLocation: '',
  preferredMode: '',
};

export type ProfileFieldKey = keyof UserProfileData;
export type ProfileErrors = Partial<Record<ProfileFieldKey, string>>;

export type OpportunityCategory =
  | 'Internships'
  | 'Government Schemes'
  | 'Scholarships'
  | 'Apprenticeships';

export type EligibilityStatus =
  | 'Eligible'
  | 'Possibly Eligible'
  | 'Not Eligible';

export type ApplicationStatus = 'Open' | 'Closing Soon' | 'Closed';

export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';

export type SortOption = 'relevance' | 'deadline';

export interface ChecklistDocumentItem {
  name: string;
  title?: string;
  tip?: string;
}

export interface OpportunityStepItem {
  title: string;
  description?: string;
}

export interface OpportunityTranslationFields {
  name?: string;
  description?: string;
  shortDescription?: string;
}

export type SchemeStatusLabel = 'Active' | 'Closed' | 'Merged' | 'Historical';

export interface OpportunityRecord {
  id: string;
  title: string;
  name?: string;
  name_hi?: string;
  organization: string;
  sourceName?: string;
  type?: 'Government' | 'Private';
  governmentLevel?: string;
  category: OpportunityCategory;
  schemeCategory?: string;
  schemeCategories?: string[];
  schemeStatusLabel?: SchemeStatusLabel;
  objectives?: string[];
  targetBeneficiaries?: string;
  importantDates?: string;
  updatedAtRaw?: string | null;
  sourceTrustStatus?: SourceTrustStatus | string;
  districtEligibility?: string;
  occupationEligibility?: string[];
  farmerStatusRequired?: boolean;
  state: string;
  states?: string[];
  location: string;
  workMode: WorkMode;
  eligibilityStatus: EligibilityStatus;
  eligibilityValidated: boolean;
  validatedConditions: string[];
  applicationStatus: ApplicationStatus;
  shortDescription: string;
  description_hi?: string;
  fullDescription: string;
  translations?: Record<string, OpportunityTranslationFields>;
  featured?: boolean;
  eligibilityCriteria: string[];
  requiredQualification: string;
  ageCriteria: string;
  cgpaRequirement: string;
  incomeCriteria: string;
  incomeLimit?: string;
  categoryRestrictions: string;
  stipendOrBenefit: string;
  benefit?: string;
  requiredDocuments: string[];
  documents?: ChecklistDocumentItem[];
  applicationProcess: string[];
  steps?: OpportunityStepItem[];
  applicationDeadline: string;
  deadline?: string | null;
  rawDeadline?: string | null;
  deadlineTimestamp?: number | null;
  officialSource: string;
  officialSourceUrl?: string;
  officialApplicationUrl: string;
  officialUrl?: string;
  lastVerifiedDate: string;
  lastVerified?: string;
  lastVerifiedRaw?: string | null;
  relevanceScore: number;
  matchScore?: number;
  matchingExplanation?: string;
  eligibilitySummary?: string;
  missingRequirements?: string[];
  disqualifications?: string[];
}

export interface OpportunityFiltersState {
  searchQuery: string;
  state: string;
  category: 'all' | OpportunityCategory;
  schemeCategory: string;
  eligibilityStatus: 'all' | EligibilityStatus;
  applicationStatus: 'all' | ApplicationStatus;
  workMode: 'all' | WorkMode;
  sortBy: SortOption;
}

export const INITIAL_OPPORTUNITY_FILTERS: OpportunityFiltersState = {
  searchQuery: '',
  state: 'all',
  category: 'all',
  schemeCategory: 'all',
  eligibilityStatus: 'all',
  applicationStatus: 'all',
  workMode: 'all',
  sortBy: 'relevance',
};

