import type {
  ChecklistDocumentItem,
  OpportunityRecord,
  OpportunityType,
  UserProfileData,
} from '../types/portal';

export type TrackKey = Exclude<OpportunityType, 'all'>;
export type PortalOwnership = 'Government' | 'Private';

export interface CuratedPortalItem {
  id: string;
  category: TrackKey;
  name: string;
  name_hi?: string;
  domain: string;
  url: string;
  officialUrl?: string;
  ownership: PortalOwnership;
  description: string;
  description_hi?: string;
  translations?: Record<
    string,
    { name?: string; description?: string; scopeLabel?: string; whoItIsFor?: string }
  >;
  scopeLabel: string;
  stateTag?: string;
  states?: string[];
  qualificationHints?: string[];
  featured?: boolean;
  whoItIsFor?: string;
  benefit?: string;
  incomeLimit?: string;
  deadline?: string;
  lastVerified?: string;
  documents?: ChecklistDocumentItem[];
}

export const RECOMMENDED_PORTALS: CuratedPortalItem[] = [
  // Government Schemes
  {
    id: 'myscheme',
    category: 'schemes',
    name: 'MyScheme',
    name_hi: 'माईस्कीम (MyScheme)',
    domain: 'myscheme.gov.in',
    url: 'https://www.myscheme.gov.in/',
    officialUrl: 'https://www.myscheme.gov.in/',
    ownership: 'Government',
    description:
      'National discovery portal to search central and state government welfare schemes and verify eligibility criteria.',
    description_hi:
      'केंद्र और राज्य सरकार की जनकल्याण योजनाओं को खोजने और पात्रता जांचने का राष्ट्रीय पोर्टल।',
    scopeLabel: 'Central & State Schemes',
    states: ['All India'],
    qualificationHints: ['10th', '12th', 'Undergraduate', 'Postgraduate', 'ITI', 'Diploma'],
    whoItIsFor: 'Indian citizens across all age groups, students, farmers, women, and youth',
    benefit: 'Direct subsidy, pension, healthcare, and livelihood benefits',
    incomeLimit: 'Varies by individual scheme',
    deadline: 'Open year-round',
    lastVerified: '2026-12-01',
    documents: [
      { name: 'Aadhaar Card', tip: 'Keep mobile linked for OTP verification.' },
      { name: 'Family Income Certificate', tip: 'Obtain from Tehsil / Jan Seva Kendra.' },
      { name: 'Domicile Certificate', tip: 'Issued via your State e-District portal.' },
      { name: 'Bank Passbook (DBT)', tip: 'Ensure Aadhaar seeding is active.' },
    ],
  },
  {
    id: 'skill-india-digital',
    category: 'schemes',
    name: 'Skill India Digital',
    name_hi: 'स्किल इंडिया डिजिटल',
    domain: 'skillindiadigital.gov.in',
    url: 'https://www.skillindiadigital.gov.in/',
    officialUrl: 'https://www.skillindiadigital.gov.in/',
    ownership: 'Government',
    description:
      'Official skilling hub featuring PMKVY programmes, industry certifications, and vocational career tracks.',
    description_hi:
      'PMKVY कार्यक्रम, उद्योग प्रमाणपत्र और व्यावसायिक प्रशिक्षण प्रदान करने वाला आधिकारिक कौशल केंद्र।',
    scopeLabel: 'Skilling & Certifications',
    states: ['All India'],
    qualificationHints: ['10th', '12th', 'ITI', 'Diploma', 'Undergraduate'],
    whoItIsFor: 'Youth aged 15–45 seeking free govt-certified vocational training',
    benefit: 'Free training + NSQF certificate & placement assistance',
    incomeLimit: 'No strict income cap for PMKVY',
    deadline: 'Rolling batches',
    lastVerified: '2026-11-28',
    documents: [
      { name: 'Aadhaar Card', tip: 'Mandatory for e-KYC registration.' },
      { name: 'Academic Marksheet', tip: '10th/12th/ITI DigiLocker copy.' },
      { name: 'Bank Passbook', tip: 'Needed for select stipend batches.' },
    ],
  },
  {
    id: 'india-gov',
    category: 'schemes',
    name: 'India.gov.in',
    name_hi: 'इंडिया.जीओवी.इन (India.gov.in)',
    domain: 'india.gov.in',
    url: 'https://www.india.gov.in/',
    officialUrl: 'https://www.india.gov.in/',
    ownership: 'Government',
    description:
      'National portal of India connecting citizens to ministry-wise schemes, subsidies, and public welfare services.',
    description_hi:
      'भारत का राष्ट्रीय पोर्टल जो नागरिकों को मंत्रालय-वार योजनाओं और जनकल्याण सेवाओं से जोड़ता है।',
    scopeLabel: 'All Ministries Directory',
    states: ['All India'],
    qualificationHints: ['10th', '12th', 'Undergraduate', 'Postgraduate', 'Doctorate'],
    whoItIsFor: 'All citizens seeking official ministry directories and circulars',
    benefit: 'Official circulars, services & subsidy links',
    incomeLimit: 'As per ministry rules',
    deadline: 'Ongoing',
    lastVerified: '2026-12-01',
  },

  // Scholarships
  {
    id: 'nsp',
    category: 'scholarships',
    name: 'National Scholarship Portal',
    name_hi: 'राष्ट्रीय छात्रवृत्ति पोर्टल (NSP)',
    domain: 'scholarships.gov.in',
    url: 'https://scholarships.gov.in/',
    officialUrl: 'https://scholarships.gov.in/',
    ownership: 'Government',
    description:
      'Unified Government of India portal for central, UGC/AICTE, and state-level pre-matric and post-matric scholarships.',
    description_hi:
      'केंद्रीय, UGC/AICTE और राज्य स्तर की प्री-मैट्रिक व पोस्ट-मैट्रिक छात्रवृत्तियों के लिए एकीकृत सरकारी पोर्टल।',
    scopeLabel: 'Central & State Aid',
    states: ['All India'],
    qualificationHints: ['10th', '12th', 'Diploma', 'Undergraduate', 'Postgraduate', 'Doctorate'],
    whoItIsFor: 'School, diploma, UG, PG & PhD students from eligible income/category slabs',
    benefit: '₹5,000 – ₹50,000+/year tuition & maintenance allowance',
    incomeLimit: 'Typically ₹2.5L – ₹8L/year depending on scheme',
    deadline: 'Refer official NSP academic cycle',
    lastVerified: '2026-12-03',
    documents: [
      { name: 'NSP OTR + Aadhaar Card', tip: 'Complete One-Time Registration (OTR) first.' },
      { name: 'Family Income Certificate', tip: 'Get issued from Tehsil / SDM office.' },
      { name: 'Bonafide Student Certificate', tip: 'Signed & stamped by school/college principal.' },
      { name: 'Previous Year Marksheet', tip: 'Minimum 50%+ marks required for most schemes.' },
      { name: 'Caste / Domicile Certificate', tip: 'Upload valid state-issued PDF.' },
    ],
  },
  {
    id: 'mp-scholarship',
    category: 'scholarships',
    name: 'MP Scholarship Portal',
    name_hi: 'मध्य प्रदेश छात्रवृत्ति पोर्टल',
    domain: 'scholarshipportal.mp.nic.in',
    url: 'https://scholarshipportal.mp.nic.in/',
    officialUrl: 'https://scholarshipportal.mp.nic.in/',
    ownership: 'Government',
    description:
      'Official Madhya Pradesh portal managing state post-matric, Gaon Ki Beti, Pratibha Kiran, and Medhavi Vidyarthi grants.',
    description_hi:
      'मध्य प्रदेश का आधिकारिक पोर्टल — पोस्ट-मैट्रिक, गाँव की बेटी, प्रतिभा किरण और मेधावी विद्यार्थी छात्रवृत्तियों के लिए।',
    scopeLabel: 'Madhya Pradesh State',
    stateTag: 'Madhya Pradesh',
    states: ['Madhya Pradesh'],
    qualificationHints: ['12th', 'Diploma', 'Undergraduate', 'Postgraduate'],
    whoItIsFor: 'Madhya Pradesh domicile students in Class 12+, Diploma, UG, and PG',
    benefit: 'Full tuition reimbursement + ₹500–₹750/month grants',
    incomeLimit: 'Up to ₹6 Lakh/year (Medhavi / Post-Matric varies)',
    deadline: 'Check active academic window on MP portal',
    lastVerified: '2026-12-01',
    documents: [
      { name: 'Samagra ID & Aadhaar Card', tip: 'Ensure Samagra e-KYC is verified.' },
      { name: 'MP Domicile Certificate', tip: 'Issued by MP Lok Seva Kendra.' },
      { name: 'Income Certificate', tip: 'From Tehsildar / Lok Seva Kendra.' },
    ],
  },
  {
    id: 'buddy4study',
    category: 'scholarships',
    name: 'Buddy4Study',
    name_hi: 'बडी4स्टडी (Buddy4Study)',
    domain: 'buddy4study.com',
    url: 'https://www.buddy4study.com/',
    officialUrl: 'https://www.buddy4study.com/',
    ownership: 'Private',
    description:
      'Verified aggregator tracking corporate CSR, foundation, private, and government scholarships for Indian students.',
    description_hi:
      'भारतीय छात्रों के लिए कॉर्पोरेट CSR, फाउंडेशन और निजी छात्रवृत्तियों की जानकारी देने वाला विश्वसनीय प्लेटफॉर्म।',
    scopeLabel: 'CSR & Private Grants',
    states: ['All India'],
    qualificationHints: ['10th', '12th', 'Undergraduate', 'Postgraduate'],
    whoItIsFor: 'Meritorious school & college students needing financial aid',
    benefit: 'Up to ₹1,00,000+ CSR educational grants',
    incomeLimit: 'Typically ₹3L – ₹6L/year',
    deadline: 'Multiple deadlines monthly',
    lastVerified: '2026-12-02',
  },
  {
    id: 'vidyasaarathi',
    category: 'scholarships',
    name: 'Vidyasaarathi',
    name_hi: 'विद्यासारथी (Vidyasaarathi)',
    domain: 'vidyasaarathi.co.in',
    url: 'https://www.vidyasaarathi.co.in/',
    officialUrl: 'https://www.vidyasaarathi.co.in/',
    ownership: 'Private',
    description:
      'NSDL-backed corporate scholarship portal connecting meritorious students with educational funding trusts.',
    description_hi:
      'NSDL समर्थित कॉर्पोरेट छात्रवृत्ति पोर्टल जो मेधावी छात्रों को शैक्षिक ट्रस्ट फंडिंग से जोड़ता है।',
    scopeLabel: 'Corporate & Trust Aid',
    states: ['All India'],
    qualificationHints: ['12th', 'ITI', 'Diploma', 'Undergraduate', 'Postgraduate'],
    whoItIsFor: 'ITI, Diploma, B.E./B.Tech, and UG/PG students',
    benefit: '₹10,000 – ₹40,000/year per trust programme',
    incomeLimit: 'Usually up to ₹5 Lakh/year',
    deadline: 'Check active corporate openings',
    lastVerified: '2026-11-30',
  },

  // Internships
  {
    id: 'pm-internship',
    category: 'internships',
    name: 'PM Internship Scheme',
    name_hi: 'पीएम इंटर्नशिप योजना (PM Internship Scheme)',
    domain: 'pminternship.mca.gov.in',
    url: 'https://pminternship.mca.gov.in/',
    officialUrl: 'https://pminternship.mca.gov.in/',
    ownership: 'Government',
    featured: true,
    description:
      'Ministry of Corporate Affairs portal offering 12-month paid internships across India’s top companies with monthly stipend.',
    description_hi:
      'कॉर्पोरेट कार्य मंत्रालय की योजना — देश की शीर्ष कंपनियों में मासिक वजीफे के साथ 12 महीने की सवैतनिक इंटर्नशिप।',
    scopeLabel: 'Govt Stipend Program',
    states: ['All India'],
    qualificationHints: ['10th', '12th', 'ITI', 'Diploma', 'Undergraduate'],
    whoItIsFor: 'Youth aged 21–24 with 10th, 12th, ITI, Diploma, or Bachelor degree (not in full-time job)',
    benefit: '₹5,000/month stipend + ₹6,000 one-time grant',
    incomeLimit: 'Family income up to ₹8 Lakh/year',
    deadline: 'Check active MCA cycle',
    lastVerified: '2026-12-05',
    documents: [
      { name: 'Aadhaar Card', tip: 'Used for DBT and age verification (21–24 yrs).' },
      { name: 'Educational Certificate (10th/12th/ITI/Diploma/Degree)', tip: 'Keep DigiLocker PDF ready.' },
      { name: 'Aadhaar-linked Bank Account', tip: 'Stipend of ₹4,500 DBT + ₹500 CSR is credited here.' },
      { name: 'Self-Declaration of Family Income', tip: 'Confirm annual household income is <= ₹8L and no govt employee.' },
    ],
  },
  {
    id: 'internshala',
    category: 'internships',
    name: 'Internshala',
    name_hi: 'इंटर्नशाला (Internshala)',
    domain: 'internshala.com',
    url: 'https://internshala.com/',
    officialUrl: 'https://internshala.com/',
    ownership: 'Private',
    description:
      'India’s largest internship platform covering remote, hybrid, and in-office student roles across tech, design, and management.',
    description_hi:
      'टेक, डिज़ाइन और प्रबंधन में रिमोट और इन-ऑफिस इंटर्नशिप के लिए भारत का सबसे बड़ा प्लेटफॉर्म।',
    scopeLabel: 'Pan-India Private Roles',
    states: ['All India'],
    qualificationHints: ['Undergraduate', 'Postgraduate', 'Diploma'],
    whoItIsFor: 'College students & freshers across all streams',
    benefit: '₹5,000 – ₹35,000/month stipend',
    incomeLimit: 'No income limit',
    deadline: 'Rolling applications daily',
    lastVerified: '2026-12-04',
  },
  {
    id: 'unstop',
    category: 'internships',
    name: 'Unstop',
    name_hi: 'अनस्टॉप (Unstop)',
    domain: 'unstop.com',
    url: 'https://unstop.com/',
    officialUrl: 'https://unstop.com/',
    ownership: 'Private',
    description:
      'Early-talent platform for corporate internship challenges, hackathons, and pre-placement student tracks.',
    description_hi:
      'कॉर्पोरेट इंटर्नशिप चुनौतियों, हैकाथॉन और प्री-प्लेसमेंट अवसरों के लिए टैलेंट प्लेटफॉर्म।',
    scopeLabel: 'Competitions & Internships',
    states: ['All India'],
    qualificationHints: ['Undergraduate', 'Postgraduate'],
    whoItIsFor: 'Engineering, B-school & UG students',
    benefit: 'Stipend + PPO & prize pools',
    incomeLimit: 'No income limit',
    deadline: 'Event-specific deadlines',
    lastVerified: '2026-12-02',
  },
  {
    id: 'linkedin',
    category: 'internships',
    name: 'LinkedIn Internships',
    name_hi: 'लिंक्डइन इंटर्नशिप',
    domain: 'linkedin.com',
    url: 'https://www.linkedin.com/jobs/internship-jobs/',
    officialUrl: 'https://www.linkedin.com/jobs/internship-jobs/',
    ownership: 'Private',
    description:
      'Professional job board listing verified startup, MNC, and research internships across Indian tech hubs.',
    description_hi:
      'भारतीय टेक हब में स्टार्टअप, MNC और रिसर्च इंटर्नशिप खोजने का पेशेवर पोर्टल।',
    scopeLabel: 'Industry & MNC Roles',
    states: ['All India'],
    qualificationHints: ['Undergraduate', 'Postgraduate'],
    whoItIsFor: 'University students & recent graduates',
    benefit: 'Paid industry experience',
    incomeLimit: 'No income limit',
    deadline: 'Ongoing listings',
    lastVerified: '2026-12-01',
  },
  {
    id: 'indeed',
    category: 'internships',
    name: 'Indeed India',
    name_hi: 'इंडीड इंडिया (Indeed India)',
    domain: 'in.indeed.com',
    url: 'https://in.indeed.com/jobs?q=internship',
    officialUrl: 'https://in.indeed.com/jobs?q=internship',
    ownership: 'Private',
    description:
      'Broad search engine aggregating city-wise company internships, stipend roles, and fresher openings across India.',
    description_hi:
      'पूरे भारत में शहर-वार कंपनी इंटर्नशिप और फ्रेशर अवसरों को खोजने का जॉब सर्च इंजन।',
    scopeLabel: 'City-wise Listings',
    states: ['All India'],
    qualificationHints: ['12th', 'Diploma', 'Undergraduate', 'Postgraduate'],
    whoItIsFor: 'Students & freshers seeking local city roles',
    benefit: 'Monthly stipend by role',
    incomeLimit: 'No income limit',
    deadline: 'Ongoing listings',
    lastVerified: '2026-12-01',
  },

  // Apprenticeships
  {
    id: 'apprenticeship-india',
    category: 'apprenticeships',
    name: 'Apprenticeship India',
    name_hi: 'अप्रेंटिसशिप इंडिया (NAPS)',
    domain: 'apprenticeshipindia.gov.in',
    url: 'https://www.apprenticeshipindia.gov.in/',
    officialUrl: 'https://www.apprenticeshipindia.gov.in/',
    ownership: 'Government',
    description:
      'Official National Apprenticeship Promotion Scheme (NAPS) portal under the Apprentices Act for industrial & trade training.',
    description_hi:
      'अप्रेंटिस अधिनियम के तहत औद्योगिक और ट्रेड प्रशिक्षण के लिए आधिकारिक NAPS पोर्टल।',
    scopeLabel: 'NAPS Official Portal',
    states: ['All India'],
    qualificationHints: ['10th', '12th', 'ITI', 'Diploma'],
    whoItIsFor: '10th, 12th, ITI & Vocational trainees aged 14–21+',
    benefit: '₹5,000 – ₹9,000+/month minimum stipend + govt subsidy',
    incomeLimit: 'No income restriction',
    deadline: 'Rolling placements',
    lastVerified: '2026-12-04',
    documents: [
      { name: 'Aadhaar Card', tip: 'Required for NAPS portal e-KYC.' },
      { name: 'ITI / 10th / 12th Marksheet', tip: 'Upload clear certificate scan.' },
      { name: 'Bank Account (DBT)', tip: 'Govt stipend share is credited directly.' },
    ],
  },
  {
    id: 'nats',
    category: 'apprenticeships',
    name: 'NATS Portal',
    name_hi: 'NATS पोर्टल (शिक्षा मंत्रालय)',
    domain: 'nats.education.gov.in',
    url: 'https://nats.education.gov.in/',
    officialUrl: 'https://nats.education.gov.in/',
    ownership: 'Government',
    description:
      'National Apprenticeship Training Scheme (Ministry of Education) for engineering graduates, diploma holders, and technicians.',
    description_hi:
      'इंजीनियरिंग स्नातकों, डिप्लोमा धारकों और तकनीशियनों के लिए शिक्षा मंत्रालय की राष्ट्रीय अप्रेंटिसशिप प्रशिक्षण योजना।',
    scopeLabel: 'Graduate & Diploma Training',
    states: ['All India'],
    qualificationHints: ['Diploma', 'Undergraduate', 'Postgraduate'],
    whoItIsFor: 'Engineering Graduates & Diploma Holders within 5 years of passing',
    benefit: '₹8,000 – ₹9,000+/month minimum statutory stipend',
    incomeLimit: 'No income restriction',
    deadline: 'Open throughout the year',
    lastVerified: '2026-12-04',
    documents: [
      { name: 'Provisional / Final Degree or Diploma', tip: 'Must be AICTE / UGC recognized.' },
      { name: 'Aadhaar Card', tip: 'Needed for NATS 2.0 student enrollment.' },
      { name: 'Bank Passbook', tip: 'Active savings account in applicant name.' },
    ],
  },
];

export interface SuccessStoryTemplate {
  id: string;
  initials: string;
  namePlaceholder: string;
  state: string;
  received: string;
  quote: string;
  isPlaceholder: true;
}

export const SUCCESS_STORY_TEMPLATES: SuccessStoryTemplate[] = [
  {
    id: 'story-template-1',
    initials: 'A.K.',
    namePlaceholder: '[Sample Applicant A · B.Tech Student]',
    state: 'Madhya Pradesh',
    received: 'Post-Matric & Medhavi Vidyarthi Guidance',
    quote:
      'Checking mandatory state domicile and income limits in advance saved me weeks before applying on the official portal.',
    isPlaceholder: true,
  },
  {
    id: 'story-template-2',
    initials: 'P.S.',
    namePlaceholder: '[Sample Applicant B · Diploma Holder]',
    state: 'Maharashtra',
    received: 'NATS Apprenticeship Checklist & Official Link',
    quote:
      'Having the document checklist ready with Aadhaar-seeded DBT guidance helped me complete NATS enrollment without delays.',
    isPlaceholder: true,
  },
  {
    id: 'story-template-3',
    initials: 'R.M.',
    namePlaceholder: '[Sample Applicant C · Undergraduate]',
    state: 'Tamil Nadu',
    received: 'PM Internship Scheme Match & Document Prep',
    quote:
      'Using the language switcher and side-by-side comparison made it easy to pick between central internships and state grants.',
    isPlaceholder: true,
  },
  {
    id: 'story-template-4',
    initials: 'S.D.',
    namePlaceholder: '[Sample Applicant D · ITI Graduate]',
    state: 'Uttar Pradesh',
    received: 'NAPS Apprenticeship & Skill India Portal',
    quote:
      'The step-by-step eligibility check pointed straight to official NAPS trade listings with zero confusing middlemen.',
    isPlaceholder: true,
  },
];

export function getLocalizedPortal(portal: CuratedPortalItem, lang: string) {
  const tr = portal.translations?.[lang];
  return {
    name: tr?.name || (lang === 'hi' && portal.name_hi ? portal.name_hi : portal.name),
    description:
      tr?.description ||
      (lang === 'hi' && portal.description_hi
        ? portal.description_hi
        : portal.description),
    scopeLabel: tr?.scopeLabel || portal.scopeLabel,
    whoItIsFor: tr?.whoItIsFor || portal.whoItIsFor || 'Refer official portal eligibility guidelines',
  };
}

export function portalToOpportunityRecord(portal: CuratedPortalItem): OpportunityRecord {
  const categoryMap: Record<TrackKey, OpportunityRecord['category']> = {
    schemes: 'Government Schemes',
    scholarships: 'Scholarships',
    internships: 'Internships',
    apprenticeships: 'Apprenticeships',
  };

  return {
    id: `portal-${portal.id}`,
    title: portal.name,
    name: portal.name,
    name_hi: portal.name_hi,
    organization: `${portal.ownership} Portal (${portal.domain})`,
    sourceName: portal.domain,
    type: portal.ownership,
    governmentLevel: portal.ownership === 'Government' ? 'Central / State Government' : 'Private Organization',
    category: categoryMap[portal.category],
    state: portal.stateTag || 'All India',
    states: portal.states ?? ['All India'],
    location: portal.stateTag || 'Pan-India',
    workMode: 'On-site',
    eligibilityStatus: 'Possibly Eligible',
    eligibilityValidated: false,
    validatedConditions: [],
    applicationStatus: 'Open',
    shortDescription: portal.description,
    description_hi: portal.description_hi,
    fullDescription: portal.description,
    translations: portal.translations,
    featured: portal.featured,
    eligibilityCriteria: portal.whoItIsFor ? [portal.whoItIsFor] : [],
    eligibilitySummary: portal.whoItIsFor || portal.description,
    requiredQualification: portal.qualificationHints?.join(', ') || 'Refer official notification',
    ageCriteria: 'Refer official portal rules',
    cgpaRequirement: 'Refer official portal rules',
    incomeCriteria: portal.incomeLimit || 'Refer official portal',
    incomeLimit: portal.incomeLimit,
    categoryRestrictions: 'All eligible categories',
    stipendOrBenefit: portal.benefit || 'Refer official portal',
    benefit: portal.benefit,
    requiredDocuments: portal.documents?.map((d) => d.name) ?? [],
    documents: portal.documents,
    applicationProcess: [
      `Visit ${portal.domain} directly via the official link below.`,
      'Complete registration / OTR and verify your Aadhaar & academic details.',
      'Upload required documents and submit before the active deadline.',
    ],
    steps: [
      {
        title: `Open ${portal.name} official portal`,
        description: `Visit ${portal.domain} directly using the Apply button and select Sign Up / One-Time Registration (OTR).`,
      },
      {
        title: 'Complete KYC & profile verification',
        description: 'Verify your Aadhaar, academic marksheets, and bank details cleanly.',
      },
      {
        title: 'Submit application before deadline',
        description: 'Upload scanned documents, review all details carefully, and save your acknowledgement slip.',
      },
    ],
    applicationDeadline: portal.deadline || 'Refer official portal',
    deadline: portal.deadline ?? null,
    rawDeadline: null,
    officialSource: portal.name,
    officialSourceUrl: portal.officialUrl || portal.url,
    officialApplicationUrl: portal.url,
    officialUrl: portal.officialUrl || portal.url,
    lastVerifiedDate: portal.lastVerified || '2026-12-01',
    lastVerified: portal.lastVerified || '2026-12-01',
    lastVerifiedRaw: portal.lastVerified || '2026-12-01',
    relevanceScore: 95,
  };
}

export interface SortedPortalResult {
  portal: CuratedPortalItem;
  matchTags: string[];
  score: number;
}

export function getSortedCategoryPortals(
  category: TrackKey,
  profile: UserProfileData,
  searchQuery = '',
  ownershipFilter: 'All' | PortalOwnership = 'All',
): SortedPortalResult[] {
  const query = searchQuery.trim().toLowerCase();

  const items = RECOMMENDED_PORTALS.filter((p) => p.category === category).filter(
    (p) => {
      if (ownershipFilter !== 'All' && p.ownership !== ownershipFilter) {
        return false;
      }
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        (p.name_hi && p.name_hi.toLowerCase().includes(query)) ||
        p.description.toLowerCase().includes(query) ||
        (p.description_hi && p.description_hi.toLowerCase().includes(query)) ||
        p.domain.toLowerCase().includes(query) ||
        p.scopeLabel.toLowerCase().includes(query) ||
        (p.stateTag && p.stateTag.toLowerCase().includes(query))
      );
    },
  );

  const scored: SortedPortalResult[] = items.map((portal) => {
    let score = portal.ownership === 'Government' ? 10 : 0;
    const matchTags: string[] = [];

    if (
      portal.stateTag &&
      profile.state &&
      portal.stateTag.toLowerCase() === profile.state.toLowerCase()
    ) {
      score += 40;
      matchTags.push(`Matches ${profile.state}`);
    }

    if (
      profile.highestQualification &&
      portal.qualificationHints?.some((hint) =>
        profile.highestQualification.toLowerCase().includes(hint.toLowerCase()),
      )
    ) {
      score += 15;
      matchTags.push('Fits your qualification');
    }

    return { portal, matchTags, score };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.portal.name.localeCompare(b.portal.name);
  });

  return scored;
}
