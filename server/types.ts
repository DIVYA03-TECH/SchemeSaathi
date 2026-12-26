export type OpportunityTypeFilter =
  | 'internships'
  | 'schemes'
  | 'scholarships'
  | 'apprenticeships'
  | 'all';

export type OpportunityKind =
  | 'internship'
  | 'scheme'
  | 'scholarship'
  | 'apprenticeship'
  | 'fellowship';

export type OpportunityStatus =
  | 'open'
  | 'closing_soon'
  | 'closed'
  | 'upcoming'
  | 'unknown';

export type VerificationStatus =
  | 'Discovered'
  | 'Pending Review'
  | 'Verified'
  | 'Rejected'
  | 'Expired';

export type SourceType = 'API' | 'webpage' | 'PDF' | 'feed' | 'website';
export type SourceCategory =
  | 'schemes'
  | 'scholarships'
  | 'internships'
  | 'apprenticeships'
  | 'all';
export type SourceAccessStatus =
  | 'accessible'
  | 'js_rendered'
  | 'access_restricted';

export type EligibilityLabel = 'Eligible' | 'Possibly Eligible' | 'Not Eligible';

export type SourceTrustStatus =
  | 'Verified Official'
  | 'Historical'
  | 'Discontinued'
  | 'Unverified';

export interface UserProfileInput {
  age?: number | string | null;
  state?: string;
  district?: string;
  gender?: string;
  occupation?: string;
  farmerStatus?: string;
  farmer_status?: string;
  qualification?: string;
  highestQualification?: string;
  academic_year?: string;
  academicYear?: string;
  branch?: string;
  branchOrStream?: string;
  cgpa?: number | string | null;
  cgpaOrPercentage?: number | string | null;
  category?: string;
  socialCategory?: string;
  family_income?: string;
  annualFamilyIncome?: string;
  disability_status?: string;
  disabilityStatus?: string;
  interests?: string[];
  skills?: string[];
  experience?: string;
  preferred_location?: string;
  preferredLocation?: string;
  preferred_mode?: string;
  preferredMode?: string;
}

export interface NormalizedUserProfile {
  age: number | null;
  state: string;
  district: string;
  gender: string;
  occupation: string;
  farmer_status: string;
  qualification: string;
  academic_year: string;
  branch: string;
  cgpa: number | null;
  category: string;
  family_income: string;
  disability_status: string;
  interests: string[];
  skills: string[];
  experience: string;
  preferred_location: string;
  preferred_mode: string;
}

export type SchemeStatusLabel = 'Active' | 'Closed' | 'Merged' | 'Historical';

export interface StoredOpportunity {
  id: number;
  source_id?: number | null;
  name: string;
  description: string;
  opportunity_type: OpportunityKind;
  scheme_category?: string | null;
  scheme_categories?: string[] | null;
  scheme_status_label?: SchemeStatusLabel | null;
  objectives?: string[] | null;
  target_beneficiaries?: string | null;
  important_dates?: string | null;
  government_level: 'central' | 'state' | 'UT' | 'private organization';
  state: string;
  district_eligibility?: string | null;
  organization: string;
  department: string | null;
  eligibility: string;
  age_min: number | null;
  age_max: number | null;
  qualification: string | null;
  academic_year: string | null;
  branch: string | null;
  minimum_cgpa: number | null;
  income_limit: number | null;
  category_eligibility: string[] | null;
  gender_eligibility: string | null;
  disability_eligibility: string | null;
  occupation_eligibility?: string[] | null;
  farmer_status_required?: boolean | null;
  source_trust_status?: SourceTrustStatus | null;
  benefits: string | null;
  stipend: string | null;
  location: string | null;
  mode: string | null;
  application_start_date: string | null;
  application_deadline: string | null;
  source_published_at?: string | null;
  application_process: string[] | null;
  required_documents: string[] | null;
  application_url: string;
  source_url: string;
  status: OpportunityStatus;
  verification_status: VerificationStatus;
  is_verified: boolean;
  needs_manual_review: boolean;
  confidence_score: number | null;
  review_notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  last_verified_at: string;
  created_at: string;
  updated_at: string;
}

export interface SourceRecord {
  id: number;
  name: string;
  source_url: string;
  category: SourceCategory;
  source_type: SourceType;
  government_level: 'central' | 'state' | 'UT' | 'private organization';
  state: string | null;
  last_fetched_at: string | null;
  last_sync_status: string;
  opportunities_discovered: number;
  records_updated: number;
  last_error_message: string | null;
  sync_interval_minutes: number;
  active: boolean;
  access_status: SourceAccessStatus;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExtractionJobRecord {
  id: number;
  source_id: number;
  source_name: string;
  status: 'running' | 'completed' | 'failed';
  trigger_type: 'manual' | 'scheduled';
  records_extracted: number;
  records_created: number;
  records_updated: number;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface AuditLogRecord {
  id: number;
  opportunity_id: number;
  action: string;
  actor: string;
  previous_status: string | null;
  new_status: string | null;
  changed_fields: Record<string, { old: unknown; new: unknown }> | null;
  notes: string | null;
  created_at: string;
}

export interface AdminAuthStatus {
  configured: boolean;
  requiresSetup: boolean;
  envManaged: boolean;
  authenticated: boolean;
}

export interface MatchScoreBreakdown {
  eligibility_compatibility: number;
  interest_relevance: number;
  qualification_relevance: number;
  location_preference: number;
  opportunity_freshness: number;
}

export interface RecommendationCitation {
  source_url: string;
  chunk_excerpt: string;
  similarity_score: number | null;
}

export interface RecommendedOpportunityResponseItem {
  opportunity: StoredOpportunity;
  eligibility_status: EligibilityLabel;
  eligibility_validated: boolean;
  validated_conditions: string[];
  missing_requirements: string[];
  match_score: number;
  score_breakdown: MatchScoreBreakdown;
  matching_explanation: string;
  eligibility_summary: string;
  official_source_url: string;
  application_url: string;
  last_verified_at: string;
  citations: RecommendationCitation[];
}

export interface RecommendationApiResponse {
  profile_id: number | null;
  opportunities: RecommendedOpportunityResponseItem[];
  total: number;
  opportunity_type: OpportunityTypeFilter;
  eligibility_status: string;
  match_score: number | null;
  matching_explanation: string;
  database_empty: boolean;
  total_verified_in_category: number;
}
