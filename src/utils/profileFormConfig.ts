import type {
  OpportunityType,
  ProfileErrors,
  ProfileFieldKey,
  UserProfileData,
} from '../types/portal';

export type FormSectionKey = 'basic' | 'eligibility' | 'preferences';

export interface OpportunityFormConfig {
  label: string;
  headline: string;
  subtitle: string;
  focusSummary: string;
  sectionOrder: FormSectionKey[];
  prioritizedFields: ProfileFieldKey[];
  requiredFields: ProfileFieldKey[];
  showSkillsField: boolean;
  showExperienceField: boolean;
  showInternshipModeField: boolean;
  expandSecondaryByDefault: boolean;
}

const ALL_FIELDS: ProfileFieldKey[] = [
  'age',
  'state',
  'district',
  'gender',
  'occupation',
  'farmerStatus',
  'highestQualification',
  'academicYear',
  'branchOrStream',
  'cgpaOrPercentage',
  'skills',
  'experience',
  'socialCategory',
  'annualFamilyIncome',
  'disabilityStatus',
  'interests',
  'preferredLocation',
  'preferredMode',
];

export const FORM_CONFIG_BY_TYPE: Record<
  OpportunityType,
  OpportunityFormConfig
> = {
  internships: {
    label: 'Internships',
    headline: 'Tell us about your academic & skill profile',
    subtitle:
      'We prioritized education, branch, CGPA, skills, interests, location, and work mode to match relevant internships.',
    focusSummary:
      'Education, branch, academic year, CGPA, skills, interests, location & mode',
    sectionOrder: ['basic', 'preferences', 'eligibility'],
    prioritizedFields: [
      'highestQualification',
      'branchOrStream',
      'academicYear',
      'cgpaOrPercentage',
      'skills',
      'interests',
      'preferredLocation',
      'preferredMode',
      'state',
    ],
    requiredFields: [
      'highestQualification',
      'branchOrStream',
      'academicYear',
      'cgpaOrPercentage',
      'skills',
      'interests',
      'preferredLocation',
      'preferredMode',
    ],
    showSkillsField: true,
    showExperienceField: false,
    showInternshipModeField: true,
    expandSecondaryByDefault: false,
  },
  schemes: {
    label: 'Government Schemes',
    headline: 'Tell us about your demographic & eligibility details',
    subtitle:
      'We prioritized age, state/district, occupation, farmer status, gender, social category, income, and disability status for welfare schemes.',
    focusSummary:
      'Age, State/District, occupation, farmer status, gender, social category & annual income',
    sectionOrder: ['basic', 'eligibility', 'preferences'],
    prioritizedFields: [
      'age',
      'state',
      'district',
      'gender',
      'occupation',
      'farmerStatus',
      'socialCategory',
      'annualFamilyIncome',
      'disabilityStatus',
    ],
    requiredFields: ['age', 'state'],
    showSkillsField: false,
    showExperienceField: false,
    showInternshipModeField: false,
    expandSecondaryByDefault: false,
  },
  scholarships: {
    label: 'Scholarships',
    headline: 'Tell us about your academic & financial profile',
    subtitle:
      'We prioritized education, academic year, CGPA, state/UT, family income, social category, and course/stream.',
    focusSummary:
      'Education, academic year, CGPA, State/UT, family income, category & course',
    sectionOrder: ['basic', 'eligibility', 'preferences'],
    prioritizedFields: [
      'highestQualification',
      'academicYear',
      'cgpaOrPercentage',
      'branchOrStream',
      'state',
      'annualFamilyIncome',
      'socialCategory',
    ],
    requiredFields: [
      'state',
      'highestQualification',
      'academicYear',
      'branchOrStream',
      'cgpaOrPercentage',
    ],
    showSkillsField: false,
    showExperienceField: false,
    showInternshipModeField: false,
    expandSecondaryByDefault: false,
  },
  apprenticeships: {
    label: 'Apprenticeships',
    headline: 'Tell us about your qualification & training readiness',
    subtitle:
      'We prioritized age, qualification, trade/branch, preferred location, and prior experience for apprenticeship matching.',
    focusSummary:
      'Age, qualification, branch/trade, preferred location & prior experience',
    sectionOrder: ['basic', 'preferences', 'eligibility'],
    prioritizedFields: [
      'age',
      'highestQualification',
      'branchOrStream',
      'experience',
      'preferredLocation',
      'state',
    ],
    requiredFields: [
      'age',
      'highestQualification',
      'branchOrStream',
      'experience',
      'preferredLocation',
    ],
    showSkillsField: false,
    showExperienceField: true,
    showInternshipModeField: false,
    expandSecondaryByDefault: false,
  },
  all: {
    label: 'All Opportunities',
    headline: 'Complete your unified opportunity profile',
    subtitle:
      'Fill in your academic, eligibility, and preference details to surface internships, schemes, scholarships, and apprenticeships together.',
    focusSummary:
      'All academic, demographic, eligibility, and preference fields',
    sectionOrder: ['basic', 'eligibility', 'preferences'],
    prioritizedFields: ALL_FIELDS,
    requiredFields: [
      'age',
      'state',
      'highestQualification',
      'academicYear',
      'branchOrStream',
      'cgpaOrPercentage',
      'interests',
      'preferredLocation',
      'preferredMode',
    ],
    showSkillsField: true,
    showExperienceField: true,
    showInternshipModeField: true,
    expandSecondaryByDefault: true,
  },
};

export function validateProfileData(
  opportunityType: OpportunityType,
  data: UserProfileData,
): ProfileErrors {
  const config = FORM_CONFIG_BY_TYPE[opportunityType];
  const errors: ProfileErrors = {};
  const isRequired = (field: ProfileFieldKey) =>
    config.requiredFields.includes(field);

  // Age validation (required if in requiredFields, or validate format if entered)
  if (data.age.trim()) {
    const parsedAge = Number(data.age);
    if (!Number.isInteger(parsedAge) || parsedAge < 14 || parsedAge > 99) {
      errors.age = 'Enter a valid age between 14 and 99.';
    }
  } else if (isRequired('age')) {
    errors.age = 'Please enter your age.';
  }

  if (isRequired('state') && !data.state) {
    errors.state = 'Please select your State or Union Territory.';
  }

  if (isRequired('highestQualification') && !data.highestQualification) {
    errors.highestQualification = 'Please select your highest qualification.';
  }

  if (isRequired('academicYear') && !data.academicYear) {
    errors.academicYear = 'Please select your current academic year.';
  }

  if (isRequired('branchOrStream') && !data.branchOrStream.trim()) {
    errors.branchOrStream =
      opportunityType === 'scholarships'
        ? 'Please enter your course, degree, or stream.'
        : 'Please enter your degree, branch, or stream.';
  }

  // CGPA / Percentage validation (supports 0-10 CGPA or 0-100%)
  if (data.cgpaOrPercentage.trim()) {
    const raw = data.cgpaOrPercentage.trim().replace('%', '');
    const numeric = Number(raw);
    if (Number.isNaN(numeric) || numeric <= 0 || numeric > 100) {
      errors.cgpaOrPercentage =
        'Enter a valid CGPA (e.g. 8.4) or percentage (e.g. 82%).';
    }
  } else if (isRequired('cgpaOrPercentage')) {
    errors.cgpaOrPercentage = 'Please enter your CGPA or percentage.';
  }

  if (isRequired('skills') && data.skills.length === 0) {
    errors.skills = 'Add at least one relevant skill.';
  }

  if (isRequired('experience') && !data.experience) {
    errors.experience = 'Please select your experience level.';
  }

  if (isRequired('interests') && data.interests.length === 0) {
    errors.interests = 'Select at least one area of interest.';
  }

  if (isRequired('preferredLocation') && !data.preferredLocation.trim()) {
    errors.preferredLocation = 'Please enter your preferred location.';
  }

  if (isRequired('preferredMode') && !data.preferredMode) {
    errors.preferredMode = 'Please select a preferred mode.';
  }

  return errors;
}
