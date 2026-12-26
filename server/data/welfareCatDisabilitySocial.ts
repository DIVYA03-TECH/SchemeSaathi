import type { CatalogSeedInput } from './welfareCatalogTypes.ts';

export const DISABILITY_AND_SOCIAL_SCHEMES: CatalogSeedInput[] = [
  // =========================================================================
  // 9. DISABILITY SUPPORT (17 new -> 20+ total with UDID, ADIP, IGNDPS, RVY, Niramaya, MP Samagra)
  // =========================================================================
  {
    name: 'Deendayal Divyangjan Rehabilitation Scheme (DDRS)',
    description:
      'Central Sector grant-in-aid scheme supporting voluntary organizations to run special schools, vocational training, early intervention, and rehabilitation centres for persons with disabilities.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Enable equal opportunities, equity, social justice, and empowerment of persons with disabilities.',
      'Support NGOs operating special schools, CBR centres, and vocational rehabilitation workshops.',
    ],
    target_beneficiaries:
      'Persons with >=40% benchmark disability accessing certified special education, therapy, or vocational centres',
    important_dates: 'Open all year via e-Anudaan portal',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Persons with benchmark disability (>=40%) holding a valid UDID or disability certificate.',
    disability_eligibility: '40%+ Benchmark Disability',
    benefits:
      'Free special education, physiotherapy, speech therapy, vocational skill training, and rehabilitation support',
    application_process: [
      'Locate an accredited DDRS special school or rehabilitation centre in your district.',
      'Submit UDID card and disability certificate at the centre to enrol for free services.',
    ],
    required_documents: [
      'UDID Card / Disability Certificate (>=40%)',
      'Aadhaar Card',
      'Passport-size Photographs',
    ],
    application_url: 'https://grants-msje.gov.in/',
    source_url: 'https://depwd.gov.in/deendayal-divyangjan-rehabilitation-scheme/',
  },
  {
    name: 'Sugamya Bharat Abhiyan (Accessible India Campaign)',
    description:
      'Nationwide flagship campaign creating barrier-free built environments, accessible public transport, and accessible ICT websites and sign-language services for Divyangjan.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Ensure universal physical, transportation, and digital accessibility in public infrastructure.',
      'Enable citizen reporting of inaccessible public spaces via Sugamya Bharat App.',
    ],
    target_beneficiaries:
      'Persons with locomotor, visual, hearing, or cognitive disabilities across India',
    important_dates: 'Open all year (Ongoing Accessibility Audits)',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'All Divyangjan citizens accessing government buildings, railways, airports, and digital portals.',
    disability_eligibility: 'All Benchmark Disabilities',
    benefits:
      'Ramps, tactile paving, accessible lifts/toilets, screen-reader-friendly websites, and grievance escalation via app',
    application_process: [
      'Download the Sugamya Bharat App or visit depwd.gov.in.',
      'Upload geo-tagged feedback or request accessibility retrofits for public facilities.',
    ],
    required_documents: ['Mobile Number / Email Registration', 'UDID Card (optional)'],
    application_url: 'https://depwd.gov.in/accessible-india-campaign/',
    source_url: 'https://depwd.gov.in/accessible-india-campaign/',
  },
  {
    name: 'Pre-Matric Scholarship for Students with Disabilities (DEPwD)',
    description:
      'Annual financial assistance for Class 9 and 10 students with >=40% disability to support schooling expenses, books, and assistive allowances.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Prevent school dropouts among children with disabilities at the secondary level.',
      'Cover tuition, books, and disability-specific maintenance allowances.',
    ],
    target_beneficiaries:
      'Students with >=40% disability studying in Classes 9 & 10 with family income <= Rs. 2.50 Lakh/year',
    important_dates: 'Annual NSP Cycle: July to October',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Regular students in Class 9 or 10 with >=40% disability and annual parental income up to Rs. 2.50 Lakh.',
    qualification: 'Class 9-10',
    income_limit: 250000,
    disability_eligibility: '40%+ Benchmark Disability',
    benefits:
      'Rs. 500/month (day scholar) or Rs. 800/month (hosteller) for 10 months + Rs. 1,000 book grant + disability allowance',
    application_process: [
      'Register with One-Time Registration (OTR) on scholarships.gov.in.',
      'Select DEPwD Pre-Matric Scholarship and upload UDID card and income certificate.',
    ],
    required_documents: [
      'UDID Card / Disability Certificate (>=40%)',
      'Family Income Certificate',
      'Previous Class Marksheet',
      'Aadhaar-seeded Bank Account',
    ],
    application_url: 'https://scholarships.gov.in/',
    source_url: 'https://depwd.gov.in/scholarship/',
  },
  {
    name: 'Post-Matric Scholarship for Students with Disabilities (DEPwD)',
    description:
      'Central scholarship covering tuition, maintenance allowance, reader/escort charges, and book grants from Class 11 up to postgraduate degree/diploma.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Encourage students with disabilities to pursue senior secondary, technical, and higher education.',
      'Reimburse non-refundable compulsory tuition fees plus monthly maintenance support.',
    ],
    target_beneficiaries:
      'Students with >=40% disability in Class 11 to PG courses with family income <= Rs. 2.50 Lakh/year',
    important_dates: 'Annual NSP Cycle: July to October',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Students with >=40% disability enrolled in Class 11, 12, diploma, graduation, or PG with family income <= Rs. 2.50 Lakh.',
    qualification: 'Class 11 / 12 / Diploma / UG / PG',
    income_limit: 250000,
    disability_eligibility: '40%+ Benchmark Disability',
    benefits:
      'Compulsory tuition reimbursement up to Rs. 1.50 Lakh/yr + monthly maintenance Rs. 550–Rs. 1,600 + book grant',
    application_process: [
      'Apply via National Scholarship Portal (scholarships.gov.in) using OTR.',
      'Verify UDID number and institution bonafide status online.',
    ],
    required_documents: [
      'UDID Card / Disability Certificate',
      'Institution Fee Receipt & Bonafide',
      'Income Certificate',
      'Aadhaar-seeded Bank Account',
    ],
    application_url: 'https://scholarships.gov.in/',
    source_url: 'https://depwd.gov.in/scholarship/',
  },
  {
    name: 'Top Class Education Scholarship for Students with Disabilities',
    description:
      'High-value Central scholarship supporting Divyangjan students admitted to notified premier institutes (IITs, IIMs, AIIMS, NITs, NLUs, central universities).',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Remove cost barriers for talented Divyangjan youth in India’s top-ranked colleges.',
      'Fund tuition fees, laptop/assistive software, and living expenses.',
    ],
    target_beneficiaries:
      'Divyangjan students (>=40% disability) studying in notified Top Class institutions with income <= Rs. 8 Lakh/year',
    important_dates: 'Annual NSP Cycle: July to October',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Students with >=40% disability admitted to DEPwD-notified Top Class UG/PG/Diploma institutions with family income <= Rs. 8 Lakh.',
    qualification: 'UG / PG in Top Class Institutes',
    income_limit: 800000,
    disability_eligibility: '40%+ Benchmark Disability',
    benefits:
      'Tuition reimbursement up to Rs. 2 Lakh/yr + Rs. 3,000/month maintenance + Rs. 45,000 one-time laptop & assistive software',
    application_process: [
      'Log in on scholarships.gov.in and choose Top Class Education for Students with Disabilities.',
      'Upload institute fee receipt, admission letter, and UDID details.',
    ],
    required_documents: [
      'UDID Card (>=40%)',
      'Admission Proof in Notified Institute',
      'Family Income Certificate (<= Rs. 8 Lakh)',
    ],
    application_url: 'https://scholarships.gov.in/',
    source_url: 'https://depwd.gov.in/scholarship/',
  },
  {
    name: 'National Fellowship for Persons with Disabilities (NFPwD)',
    description:
      'UGC-administered research fellowship offering monthly JRF/SRF stipends to students with disabilities pursuing full-time M.Phil. or Ph.D. degrees.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Increase representation of persons with disabilities in doctoral research and academia.',
      'Provide 200 new annual fellowships at UGC JRF/SRF stipend rates.',
    ],
    target_beneficiaries:
      'Postgraduate students with >=40% disability pursuing regular M.Phil./Ph.D. in recognized Indian universities',
    important_dates: 'Annual Cycle via UGC / NTA NET Merit',
    government_level: 'central',
    state: 'All India',
    organization: 'DEPwD / University Grants Commission (UGC)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Candidates with >=40% disability admitted to regular full-time M.Phil./Ph.D. programmes who appeared in UGC-NET/CSIR-NET.',
    qualification: 'Postgraduate / Ph.D.',
    disability_eligibility: '40%+ Benchmark Disability',
    benefits:
      'Rs. 37,000/month (JRF) and Rs. 42,000/month (SRF) + HRA + Rs. 2,000/month escort/reader allowance',
    application_process: [
      'Qualify/apply through UGC-NET / CSIR-NET and verify fellowship award on ugc.ac.in / fellowship.nta.ac.in.',
      'Submit joining report through the university nodal officer for DBT.',
    ],
    required_documents: [
      'UDID Card (>=40%)',
      'PG Degree & Ph.D. Registration',
      'UGC-NET Admit/Scorecard',
    ],
    application_url: 'https://ugc.gov.in/',
    source_url: 'https://depwd.gov.in/scholarship/',
  },
  {
    name: 'National Overseas Scholarship for Students with Disabilities',
    description:
      'Funds Master’s and Ph.D. studies abroad at accredited foreign universities for students with benchmark disabilities.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Support global higher education opportunities for talented students with disabilities.',
      'Cover full foreign tuition, living allowance, visa fees, and economy airfare.',
    ],
    target_beneficiaries:
      'Indian students below 35 years with >=40% disability and family income <= Rs. 8 Lakh/year',
    important_dates: 'Annual Portal Window (Usually February–April)',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Below 35 years age, >=40% disability, >=55% marks in qualifying degree, family income <= Rs. 8 Lakh/yr, 20 slots/year.',
    age_max: 35,
    qualification: 'Graduate / Postgraduate',
    income_limit: 800000,
    disability_eligibility: '40%+ Benchmark Disability',
    benefits:
      'Annual maintenance USD 15,400 (or GBP 9,900) + full tuition fees + equipment/contingency + economy airfare',
    application_process: [
      'Apply online on nos.depwd.gov.in when the annual cycle opens.',
      'Upload unconditional offer letter from top-ranked foreign university and UDID.',
    ],
    required_documents: [
      'UDID Card (>=40%)',
      'Foreign University Offer Letter',
      'Passport & Degree Certificates',
      'Family Income Certificate',
    ],
    application_url: 'https://depwd.gov.in/scholarship/',
    source_url: 'https://depwd.gov.in/scholarship/',
  },
  {
    name: 'Divyangjan Swavalamban Yojana (NDFDC Concessional Loan)',
    description:
      'Low-interest term loans up to Rs. 50 Lakh provided through NDFDC to help persons with disabilities start businesses, pursue higher education, or purchase assistive vehicles.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support', 'Business & Entrepreneurship'],
    scheme_status_label: 'Active',
    objectives: [
      'Promote financial self-reliance among Divyangjan through affordable entrepreneurship and education loans.',
      'Offer interest rebates for timely repayment and women beneficiaries.',
    ],
    target_beneficiaries:
      'Indian citizens aged 18+ with >=40% disability starting enterprises, farming, or higher studies',
    important_dates: 'Open all year',
    government_level: 'central',
    state: 'All India',
    organization: 'National Divyangjan Finance & Development Corporation (NDFDC)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Indian citizen aged 18+ years with >=40% benchmark disability; no prior loan default.',
    age_min: 18,
    disability_eligibility: '40%+ Benchmark Disability',
    benefits:
      'Concessional loans up to Rs. 50 Lakh at 4%–8% p.a. with 1% additional interest rebate for women Divyangjan',
    application_process: [
      'Apply via State Channelizing Agencies (SCAs), Regional Rural Banks, or Public Sector Banks partnered with NDFDC.',
      'Submit project report, UDID card, and KYC documents.',
    ],
    required_documents: [
      'UDID Card (>=40%)',
      'Aadhaar & Age Proof',
      'Business Project Report / Admission Proof',
    ],
    application_url: 'https://ndfdc.nic.in/',
    source_url: 'https://ndfdc.nic.in/',
  },
  {
    name: 'Vishesh Microfinance Yojana (VMY — NDFDC)',
    description:
      'Collateral-free microcredit up to Rs. 60,000 per Divyangjan member through Self-Help Groups and microfinance partners at concessional interest.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support', 'Social Security & Financial Assistance'],
    scheme_status_label: 'Active',
    objectives: [
      'Provide quick small-ticket working capital to Divyangjan micro-entrepreneurs.',
      'Build collective creditworthiness through SHGs and parent associations.',
    ],
    target_beneficiaries:
      'Persons with >=40% disability engaged in small trades, crafts, or local services',
    important_dates: 'Open all year',
    government_level: 'central',
    state: 'All India',
    organization: 'National Divyangjan Finance & Development Corporation (NDFDC)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Persons with >=40% disability aged 18–60 years forming or joining an accredited SHG/SCA microfinance channel.',
    age_min: 18,
    age_max: 60,
    disability_eligibility: '40%+ Benchmark Disability',
    benefits: 'Collateral-free micro-loan up to Rs. 60,000 at 5% p.a. maximum interest rate',
    application_process: [
      'Apply through State Channelizing Agency or NDFDC-partnered NGO/SHG.',
      'Complete quick KYC and micro-enterprise activity verification.',
    ],
    required_documents: [
      'UDID Card',
      'Aadhaar Card',
      'Bank Account Details',
    ],
    application_url: 'https://ndfdc.nic.in/',
    source_url: 'https://ndfdc.nic.in/',
  },
  {
    name: 'Gharaunda (Group Home for Adults — The National Trust)',
    description:
      'Establishes affordable lifelong group homes and vocational support for adults with autism, cerebral palsy, intellectual disability, or multiple disabilities.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Provide safe lifelong residential care and vocational engagement for adults with developmental disabilities.',
      'Reassure ageing parents about long-term dignity and care for their adult wards.',
    ],
    target_beneficiaries:
      'Adults aged 18+ with Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities',
    important_dates: 'Open all year via Registered Organisations',
    government_level: 'central',
    state: 'All India',
    organization: 'The National Trust (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Adults aged 18+ covered under the National Trust Act with BPL/LIG fee waiver eligibility.',
    age_min: 18,
    disability_eligibility: 'Autism / CP / ID / Multiple Disabilities',
    benefits:
      'Lifelong residential care, meals, medical supervision, and vocational activities (free for BPL families)',
    application_process: [
      'Locate an approved Gharaunda Registered Organisation on thenationaltrust.gov.in.',
      'Submit disability certificate, BPL card (if applicable), and guardianship forms.',
    ],
    required_documents: [
      'Disability Certificate / UDID',
      'Legal Guardianship Certificate',
      'BPL / Income Certificate',
    ],
    application_url: 'https://thenationaltrust.gov.in/',
    source_url: 'https://thenationaltrust.gov.in/content/scheme/gharaunda.php',
  },
  {
    name: 'Samarth (Respite Care Residential Scheme — The National Trust)',
    description:
      'Provides temporary and emergency respite residential care for persons with developmental disabilities when families face crisis, illness, or travel.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Give family caregivers vital short-term respite and emergency residential care.',
      'Offer shelter to destitute or abandoned individuals with developmental disabilities.',
    ],
    target_beneficiaries:
      'Persons with Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities',
    important_dates: 'Open all year',
    government_level: 'central',
    state: 'All India',
    organization: 'The National Trust (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Individuals certified under the National Trust Act (BPL/LIG supported at zero or subsidized fee).',
    disability_eligibility: 'Autism / CP / ID / Multiple Disabilities',
    benefits:
      'Short-term and long-term respite boarding, therapeutic care, food, and rehabilitation support',
    application_process: [
      'Find a Samarth Respite Care Centre via thenationaltrust.gov.in.',
      'Apply at the centre with disability certificate and caregiver details.',
    ],
    required_documents: [
      'Disability Certificate / UDID',
      'Aadhaar Card',
      'Income / BPL Certificate',
    ],
    application_url: 'https://thenationaltrust.gov.in/',
    source_url: 'https://thenationaltrust.gov.in/content/scheme/samarth.php',
  },
  {
    name: 'Vikas (Day Care Scheme — The National Trust)',
    description:
      'Day-care centres offering daily interpersonal, vocational, and independent-living skills training to persons with developmental disabilities.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Enable persons aged 10+ with developmental disabilities to learn life skills while parents work.',
      'Offer structured speech, physiotherapy, and pre-vocational activities.',
    ],
    target_beneficiaries:
      'Persons aged 10+ with Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities',
    important_dates: 'Open all year',
    government_level: 'central',
    state: 'All India',
    organization: 'The National Trust (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Age 10+ years with a disability covered under the National Trust Act.',
    age_min: 10,
    disability_eligibility: 'Autism / CP / ID / Multiple Disabilities',
    benefits:
      'Structured 6-hour/day care, occupational therapy, skill training, and midday meal support (subsidized for BPL/LIG)',
    application_process: [
      'Search nearest Vikas Day Care Centre on thenationaltrust.gov.in.',
      'Register beneficiary with UDID/disability proof and BPL card.',
    ],
    required_documents: [
      'UDID / Disability Certificate',
      'BPL / Income Certificate',
      'Aadhaar Card',
    ],
    application_url: 'https://thenationaltrust.gov.in/',
    source_url: 'https://thenationaltrust.gov.in/content/scheme/vikas.php',
  },
  {
    name: 'Disha (Early Intervention & School Readiness — The National Trust)',
    description:
      'Early intervention centres preparing children aged 0–10 with developmental disabilities for mainstream or special schooling through therapies.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support', 'Women & Child Welfare'],
    scheme_status_label: 'Active',
    objectives: [
      'Provide early screening, occupational/speech therapy, and parental counselling during critical childhood years.',
      'Build school readiness in children up to age 10.',
    ],
    target_beneficiaries:
      'Children aged 0–10 years with Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities',
    important_dates: 'Open all year',
    government_level: 'central',
    state: 'All India',
    organization: 'The National Trust (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Children aged 0–10 years diagnosed with or at risk of developmental disabilities under the National Trust Act.',
    age_max: 10,
    disability_eligibility: 'Autism / CP / ID / Multiple Disabilities',
    benefits:
      'Free/subsidized early intervention therapy, special educator sessions, and parent training',
    application_process: [
      'Locate an accredited Disha Centre via thenationaltrust.gov.in.',
      'Enrol child with birth certificate and medical evaluation/disability certificate.',
    ],
    required_documents: [
      'Child Birth Certificate / Aadhaar',
      'Medical Evaluation / Disability Certificate',
      'Parent BPL / Income Proof',
    ],
    application_url: 'https://thenationaltrust.gov.in/',
    source_url: 'https://thenationaltrust.gov.in/content/scheme/disha.php',
  },
  {
    name: 'Sahyogi (Caregiver Training Scheme — The National Trust)',
    description:
      'National Trust scheme establishing Caregiver Cells to train family and professional caregivers for persons with autism, cerebral palsy, intellectual disability, or multiple disabilities.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support', 'Employment & Skill Development'],
    scheme_status_label: 'Active',
    objectives: [
      'Create a skilled workforce of trained caregivers to support Divyangjan and their families at home or in institutions.',
      'Offer primary (4-week) and advanced (4.5-month) caregiver certification with placement linkage.',
    ],
    target_beneficiaries:
      'Family members and trained caregivers supporting persons with Autism, Cerebral Palsy, ID, or Multiple Disabilities',
    important_dates: 'Open all year via Caregiver Cells (CGCs)',
    government_level: 'central',
    state: 'All India',
    organization: 'The National Trust (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Family caregivers and adult candidates (Class 8/10 pass for professional cadre) trained via accredited Caregiver Cells.',
    disability_eligibility: 'Autism / CP / ID / Multiple Disabilities',
    benefits:
      'Free certified caregiver training + stipends for trainees + home-based respite support directory for families',
    application_process: [
      'Locate an accredited Sahyogi Caregiver Cell (CGC) via thenationaltrust.gov.in.',
      'Enrol as a family caregiver or trainee with Aadhaar and educational documents.',
    ],
    required_documents: [
      'Aadhaar Card',
      'Ward’s Disability Certificate (for family caregivers)',
      'School Marksheet (for professional caregiver trainees)',
    ],
    application_url: 'https://thenationaltrust.gov.in/',
    source_url: 'https://thenationaltrust.gov.in/content/scheme/sahyogi.php',
  },
  {
    name: 'SIPDA (Implementation of Rights of Persons with Disabilities Act)',
    description:
      'Umbrella Central scheme funding UDID digitization, skill training for Divyangjan, creation of barrier-free environments, and Braille presses.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Operationalize the RPwD Act 2016 rights across all states through barrier-free access and skill training.',
      'Strengthen state disability commissions, UDID camps, and Braille publishing.',
    ],
    target_beneficiaries:
      'Persons with any of the 21 recognized benchmark disabilities under RPwD Act 2016',
    important_dates: 'Open all year via PM-DAKSH Divyangjan & State Nodal Agencies',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Indian citizens with any benchmark disability (>=40%) enrolling for free skill training or Braille/access support.',
    disability_eligibility: '40%+ Benchmark Disability (21 RPwD conditions)',
    benefits:
      'Free residential/non-residential skill training with stipend + placement support + Braille textbooks',
    application_process: [
      'Register on pmdaksh.depwd.gov.in or through State Commissioner for Persons with Disabilities.',
      'Select recognized Divyangjan skill training partner and trade.',
    ],
    required_documents: [
      'UDID Card (>=40%)',
      'Aadhaar Card',
      'Educational Certificate (if applicable)',
    ],
    application_url: 'https://depwd.gov.in/sipda/',
    source_url: 'https://depwd.gov.in/sipda/',
  },
  {
    name: 'Sugamya Pustakalaya (Accessible Online Library)',
    description:
      'India’s largest online library offering over 7 lakh DAISY/EPUB/Braille accessible books and newspapers free for persons with print and visual disabilities.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support'],
    scheme_status_label: 'Active',
    objectives: [
      'Guarantee equal access to school, college, competitive exam, and leisure reading materials.',
      'Connect publishers, universities, and NGOs into one single accessible digital repository.',
    ],
    target_beneficiaries:
      'Persons with blindness, low vision, dyslexia, or print disabilities',
    important_dates: 'Open all year (24x7 Online Access)',
    government_level: 'central',
    state: 'All India',
    organization: 'DEPwD / NIEPVD Dehradun',
    department: 'Ministry of Social Justice & Empowerment',
    eligibility:
      'Individuals with visual or print disability verified via UDID/certificate or member university.',
    disability_eligibility: 'Visual / Print / Learning Disability',
    benefits:
      'Free unlimited downloads of audio, DAISY, BRF Braille, and screen-reader books across languages',
    application_process: [
      'Register free on library.daisyindia.org/NALP or Sugamya Pustakalaya mobile app.',
      'Upload disability certificate/UDID for instant member activation.',
    ],
    required_documents: [
      'UDID / Visual or Print Disability Certificate',
      'Email / Mobile Verification',
    ],
    application_url: 'https://library.daisyindia.org/NALP/',
    source_url: 'https://depwd.gov.in/',
  },
  {
    name: 'Nishaktjan Vivah Protsahan Yojana (Madhya Pradesh)',
    description:
      'Madhya Pradesh State scheme providing a one-time Rs. 2 Lakh marriage encouragement grant when one or both spouses are >=40% Divyangjan.',
    opportunity_type: 'scheme',
    scheme_category: 'Disability Support',
    scheme_categories: ['Disability Support', 'Social Security & Financial Assistance'],
    scheme_status_label: 'Active',
    objectives: [
      'Promote social inclusion and family stability for persons with disabilities in Madhya Pradesh.',
      'Provide substantial financial seed support upon marriage registration.',
    ],
    target_beneficiaries:
      'Madhya Pradesh resident couples where bride, groom, or both have >=40% disability',
    important_dates: 'Apply within 1 year of marriage',
    government_level: 'state',
    state: 'Madhya Pradesh',
    organization: 'Department of Social Justice & Empowerment of Persons with Disabilities, MP',
    department: 'Government of Madhya Pradesh',
    eligibility:
      'MP domicile; minimum legal marriage age (21 groom / 18 bride); one spouse (Rs. 2 Lakh) or both spouses with >=40% disability (not an income-tax payer).',
    age_min: 18,
    disability_eligibility: '40%+ Benchmark Disability',
    benefits:
      'Rs. 2,00,000 direct financial grant deposited in joint bank account (within 1 year of marriage)',
    application_process: [
      'Apply on Madhya Pradesh SPARSH Portal (socialjustice.mp.gov.in) or Janpad Panchayat / Municipal body.',
      'Submit joint marriage certificate, Samagra ID, and UDID certificate within 1 year of wedding.',
    ],
    required_documents: [
      'MP Domicile & Samagra ID',
      'UDID Card (>=40% Disability)',
      'Marriage Certificate & Joint Photo',
      'Joint Bank Account Passbook',
    ],
    application_url: 'https://socialjustice.mp.gov.in/',
    source_url: 'https://socialjustice.mp.gov.in/',
  },

  // =========================================================================
  // 10. SOCIAL SECURITY & FINANCIAL ASSISTANCE (7 new -> 24+ total with PMJJBY, PMSBY, PM-SYM, e-Shram, APY, NSAP, IGNOAPS, PM-KMY, etc.)
  // =========================================================================
  {
    name: 'National Family Benefit Scheme (NFBS — NSAP)',
    description:
      'Central NSAP scheme providing a one-time Rs. 20,000 lump-sum financial grant to a BPL household upon the death of its primary breadwinner.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    scheme_categories: ['Social Security & Financial Assistance', 'Rural Development'],
    scheme_status_label: 'Active',
    objectives: [
      'Provide immediate emergency relief to below-poverty-line families losing their main earning member.',
      'Prevent acute destitution following sudden breadwinner mortality.',
    ],
    target_beneficiaries:
      'BPL families where the primary breadwinner (aged 18–59 years) passed away',
    important_dates: 'Open all year (Apply after death event)',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Rural Development',
    department: 'NSAP Division, Government of India',
    eligibility:
      'Household must belong to BPL list; deceased primary breadwinner (male or female) was aged 18–59 years.',
    age_min: 18,
    age_max: 59,
    income_limit: 120000,
    benefits: 'Rs. 20,000 one-time lump-sum grant transferred via DBT to surviving family head',
    application_process: [
      'Apply at Gram Panchayat, Block Office, Urban Local Body, or State Social Welfare Portal.',
      'Submit death certificate, BPL ration card, and Aadhaar-linked bank details.',
    ],
    required_documents: [
      'Death Certificate of Breadwinner',
      'BPL Card / Income Proof',
      'Aadhaar & Bank Passbook of Applicant',
    ],
    application_url: 'https://nsap.nic.in/',
    source_url: 'https://nsap.nic.in/',
  },
  {
    name: 'Pradhan Mantri Jan Dhan Yojana (PMJDY)',
    description:
      'National Mission for Financial Inclusion offering zero-balance bank accounts, RuPay debit cards with Rs. 2 Lakh accidental cover, and Rs. 10,000 overdraft.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    scheme_categories: ['Social Security & Financial Assistance'],
    scheme_status_label: 'Active',
    objectives: [
      'Ensure universal access to basic banking, DBT receipt, savings, and micro-insurance for every citizen.',
      'Eliminate minimum balance penalties for low-income households.',
    ],
    target_beneficiaries: 'All unbanked Indian citizens aged 10+ (full overdraft for 18–65 yrs)',
    important_dates: 'Open all year',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Financial Services',
    department: 'Ministry of Finance',
    eligibility: 'Any Indian resident aged 10 years or above without an existing basic savings account.',
    age_min: 10,
    benefits:
      'Zero minimum balance account + free RuPay card + Rs. 2 Lakh accidental insurance + Rs. 10,000 overdraft facility',
    application_process: [
      'Visit any public/private bank branch or Bank Mitra (BC) with Aadhaar.',
      'Complete e-KYC to open PMJDY BSBDA account immediately.',
    ],
    required_documents: ['Aadhaar Card / Officially Valid Document', 'Passport Photograph'],
    application_url: 'https://pmjdy.gov.in/',
    source_url: 'https://pmjdy.gov.in/',
  },
  {
    name: 'Public Provident Fund (PPF) Scheme',
    description:
      'Sovereign-backed 15-year tax-exempt long-term savings and retirement wealth scheme offering compound tax-free returns (EEE tax status).',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    scheme_categories: ['Social Security & Financial Assistance', 'Senior Citizens'],
    scheme_status_label: 'Active',
    objectives: [
      'Cultivate safe, government-guaranteed long-term retirement savings for salaried and self-employed citizens.',
      'Offer Section 80C deduction and tax-free maturity proceeds.',
    ],
    target_beneficiaries:
      'All Indian residents (adults and minors via guardian) seeking long-term sovereign savings',
    important_dates: 'Open all year (Deposits allowed anytime before March 31)',
    government_level: 'central',
    state: 'All India',
    organization: 'Ministry of Finance / India Post & Banks',
    department: 'Department of Economic Affairs',
    eligibility:
      'Resident Indian individuals; deposit from Rs. 500 to Rs. 1,50,000 per financial year.',
    benefits:
      '7.1% p.a. compound interest (quarterly reviewed) + Section 80C tax benefit + tax-free maturity',
    application_process: [
      'Open online via netbanking or visit any India Post Office / authorized bank.',
      'Deposit initial Rs. 500 and submit KYC.',
    ],
    required_documents: ['PAN Card', 'Aadhaar Card', 'Passport Photo'],
    application_url: 'https://www.nsiindia.gov.in/',
    source_url: 'https://www.indiapost.gov.in/Financial/pages/content/post-office-saving-schemes.aspx',
  },
  {
    name: 'Kisan Vikas Patra (KVP) Savings Certificate',
    description:
      'Government-guaranteed small savings certificate offered at Post Offices that doubles the invested lump sum over the notified maturity period.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    scheme_categories: ['Social Security & Financial Assistance'],
    scheme_status_label: 'Active',
    objectives: [
      'Provide zero-risk sovereign lump-sum wealth doubling for rural and urban savers.',
      'Offer easy liquidity and transferability after lock-in.',
    ],
    target_beneficiaries:
      'Resident Indian adults and guardians seeking guaranteed doubling of lump-sum savings',
    important_dates: 'Open all year',
    government_level: 'central',
    state: 'All India',
    organization: 'India Post / National Savings Institute',
    department: 'Ministry of Finance',
    eligibility:
      'Resident Indian adults (single or joint up to 3 adults) or guardian on behalf of minor; minimum Rs. 1,000.',
    age_min: 18,
    benefits:
      '7.5% p.a. compounded annually — doubles invested amount in 115 months (9 yrs 7 months) with no upper cap',
    application_process: [
      'Visit nearest India Post Office or use e-Banking/DOP portal.',
      'Submit Form-A with KYC and deposit amount (multiples of Rs. 100).',
    ],
    required_documents: ['Aadhaar Card', 'PAN Card (mandatory above Rs. 50,000)', 'Passport Photo'],
    application_url: 'https://www.indiapost.gov.in/',
    source_url: 'https://www.nsiindia.gov.in/',
  },
  {
    name: 'Mukhyamantri Jan Kalyan (Sambal 2.0) Yojana (Madhya Pradesh)',
    description:
      'Madhya Pradesh social security umbrella providing Rs. 4 Lakh accidental death, Rs. 2 Lakh normal death, Rs. 16,000 maternity, funeral, and education aid to unorganised workers.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    scheme_categories: [
      'Social Security & Financial Assistance',
      'Employment & Skill Development',
      'Women & Child Welfare',
    ],
    scheme_status_label: 'Active',
    objectives: [
      'Deliver cradle-to-old-age social security to unorganised labourers and gig workers in Madhya Pradesh.',
      'Protect families from sudden financial shock on worker death, disability, or childbirth.',
    ],
    target_beneficiaries:
      'Registered unorganised & tendu-patta workers aged 18–60 in Madhya Pradesh',
    important_dates: 'Open all year on sambal.mp.gov.in',
    government_level: 'state',
    state: 'Madhya Pradesh',
    organization: 'Labour Department, Government of Madhya Pradesh',
    department: 'Government of Madhya Pradesh',
    eligibility:
      'MP resident unorganised/gig worker aged 18–60 years registered on Samagra (not an income-tax payer or govt employee).',
    age_min: 18,
    age_max: 60,
    occupation_eligibility: ['Unorganised Worker', 'Gig Worker', 'Labourer'],
    benefits:
      'Rs. 4 Lakh accidental / Rs. 2 Lakh normal death cover + Rs. 16,000 maternity aid + Rs. 5,000 funeral aid + free child college fees',
    application_process: [
      'Apply online on sambal.mp.gov.in with Samagra ID and e-KYC Aadhaar.',
      'Claim benefits online or at Janpad Panchayat / Municipal Office after verification.',
    ],
    required_documents: [
      'MP Samagra ID',
      'Aadhaar Card & Bank Account',
      'MP Domicile / Labour Verification',
    ],
    application_url: 'https://sambal.mp.gov.in/',
    source_url: 'https://sambal.mp.gov.in/',
  },
  {
    name: 'Aam Aadmi Bima Yojana (AABY — Merged into PMJJBY/PMSBY)',
    description:
      'Former Central social security life and disability insurance scheme for rural landless households, now converged into unified PMJJBY and PMSBY coverage.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    scheme_categories: ['Social Security & Financial Assistance'],
    scheme_status_label: 'Merged',
    objectives: [
      'Historically provided Rs. 30,000 natural death and Rs. 75,000 accidental death insurance to landless rural heads.',
      'Converged into higher-benefit PMJJBY (Rs. 2 Lakh) and PMSBY (Rs. 2 Lakh) schemes.',
    ],
    target_beneficiaries:
      'Rural landless household heads (existing AABY cohorts transitioned to converged PMJJBY/PMSBY)',
    important_dates: 'Converged into PMJJBY & PMSBY',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Financial Services / LIC',
    department: 'Ministry of Finance',
    eligibility:
      'New enrollments merged into PMJJBY (Rs. 436/yr) and PMSBY (Rs. 20/yr) for enhanced Rs. 2 Lakh cover each.',
    age_min: 18,
    age_max: 59,
    source_trust_status: 'Discontinued',
    status: 'closed',
    benefits:
      'Legacy Rs. 30,000–Rs. 75,000 cover (Merged — apply via PMJJBY & PMSBY for Rs. 2 Lakh cover)',
    application_process: [
      'New applicants should enrol in PMJJBY and PMSBY at their bank branch or via Jansuraksha.',
    ],
    required_documents: ['Aadhaar Card', 'Bank Account Passbook'],
    application_url: 'https://jansuraksha.gov.in/',
    source_url: 'https://financialservices.gov.in/',
  },
  {
    name: 'Sukanya & Child Post Office TD / MIS Senior-Family Support (POMIS)',
    description:
      'Post Office Monthly Income Scheme (POMIS) providing guaranteed monthly interest payouts on lump-sum deposits for families, retirees, and dependents.',
    opportunity_type: 'scheme',
    scheme_category: 'Social Security & Financial Assistance',
    scheme_categories: ['Social Security & Financial Assistance', 'Senior Citizens'],
    scheme_status_label: 'Active',
    objectives: [
      'Generate steady monthly passive income for families and retirees with zero market risk.',
      'Support up to Rs. 9 Lakh (single) or Rs. 15 Lakh (joint) principal safety.',
    ],
    target_beneficiaries:
      'Resident Indian citizens seeking assured monthly household cashflow',
    important_dates: 'Open all year (5-year maturity tenure)',
    government_level: 'central',
    state: 'All India',
    organization: 'Department of Posts (India Post)',
    department: 'Ministry of Communications',
    eligibility:
      'Resident Indian adult (single/joint up to 3 adults) or minor aged 10+; deposit Rs. 1,000 to Rs. 9 Lakh (single) / Rs. 15 Lakh (joint).',
    age_min: 10,
    benefits:
      '7.4% p.a. guaranteed monthly interest income credited directly to Post Office Savings Account',
    application_process: [
      'Visit nearest Post Office or use India Post online banking to open MIS account.',
      'Deposit lump sum (minimum Rs. 1,000) with KYC documents.',
    ],
    required_documents: [
      'Aadhaar Card & PAN Card',
      'Post Office Savings Account',
      'Passport Photos',
    ],
    application_url: 'https://www.indiapost.gov.in/',
    source_url: 'https://www.nsiindia.gov.in/',
  },
];
