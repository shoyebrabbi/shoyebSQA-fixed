import type { TabKey } from '../types/sqa';

export interface StlcPhase {
  step: number;
  id: string;
  titleBn: string;
  titleEn: string;
  objectiveBn: string;
  objectiveEn: string;
  entryBn: string;
  entryEn: string;
  deliverablesBn: string;
  deliverablesEn: string;
  exitBn: string;
  exitEn: string;
  labTab?: TabKey;
  labLabelBn?: string;
  labLabelEn?: string;
}

export interface TestingComparisonRow {
  typeBn: string;
  typeEn: string;
  goalBn: string;
  goalEn: string;
  whenBn: string;
  whenEn: string;
  scopeBn: string;
  scopeEn: string;
}

export interface SeverityPriorityCell {
  id: string;
  severity: 'High' | 'Low';
  priority: 'High' | 'Low';
  titleBn: string;
  titleEn: string;
  meaningBn: string;
  meaningEn: string;
  exampleBn: string;
  exampleEn: string;
  tone: 'critical' | 'amber' | 'sky' | 'neutral';
}

export interface DefectStateItem {
  state: string;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
}

export interface GlossaryEntry {
  letter: string;
  termEn: string;
  termBn: string;
  categoryBn: string;
  categoryEn: string;
  defBn: string;
  defEn: string;
  labTab?: TabKey;
}

export interface InterviewQaItem {
  id: string;
  category: 'manual' | 'api-sql' | 'security-auto';
  questionBn: string;
  questionEn: string;
  answerBn: string;
  answerEn: string;
  labTab?: TabKey;
}

export interface QuizQuestion {
  id: string;
  questionBn: string;
  questionEn: string;
  optionsBn: string[];
  optionsEn: string[];
  correctIndex: number;
  explanationBn: string;
  explanationEn: string;
}

export const STLC_PHASES: StlcPhase[] = [
  {
    step: 1,
    id: 'req-analysis',
    titleBn: '১. চাহিদা বিশ্লেষণ (Requirement Analysis)',
    titleEn: '1. Requirement Analysis',
    objectiveBn: 'ব্যবসায়িক ও কার্যকরী চাহিদা (SRS/PRD) পড়ে কোনগুলো পরীক্ষাযোগ্য (Testable) তা চিহ্নিত করা।',
    objectiveEn: 'Review SRS/PRD documents to identify testable requirements and resolve ambiguities early.',
    entryBn: 'SRS ডকুমেন্ট, ইউজার স্টোরি ও অ্যাকসেপ্ট্যান্স ক্রাইটেরিয়া।',
    entryEn: 'SRS document, user stories, and acceptance criteria.',
    deliverablesBn: 'Requirement Traceability Matrix (RTM)-এর খসড়া ও প্রশ্ন তালিকা।',
    deliverablesEn: 'Initial Requirement Traceability Matrix (RTM) & clarification log.',
    exitBn: 'সব অস্পষ্টতা দূর হয়ে টেস্টযোগ্য তালিকা চূড়ান্ত হওয়া।',
    exitEn: 'Signed-off testable requirements and initial RTM.',
    labTab: 'suite',
    labLabelBn: 'RTM ম্যাট্রিক্স দেখুন',
    labLabelEn: 'Open RTM Matrix',
  },
  {
    step: 2,
    id: 'test-planning',
    titleBn: '২. টেস্ট পরিকল্পনা (Test Planning)',
    titleEn: '2. Test Planning',
    objectiveBn: 'টেস্টিংয়ের পরিধি (In/Out of Scope), কৌশল, ঝুঁকি, সময়সূচি ও Exit Criteria নির্ধারণ।',
    objectiveEn: 'Define scope, test strategy, resources, schedule, risks, and Go/No-Go exit criteria.',
    entryBn: 'বিশ্লেষিত চাহিদা ও প্রজেক্ট টাইমলাইন।',
    entryEn: 'Analyzed requirements and release schedule.',
    deliverablesBn: 'Test Plan ডকুমেন্ট ও রিসোর্স/টাইমলাইন পরিকল্পনা।',
    deliverablesEn: 'Test Plan document and effort estimation.',
    exitBn: 'স্টেকহোল্ডারদের অনুমোদিত Test Plan।',
    exitEn: 'Approved Test Plan and risk mitigation matrix.',
    labTab: 'suite',
    labLabelBn: 'Test Plan ও Exit Gate',
    labLabelEn: 'Open Test Plan',
  },
  {
    step: 3,
    id: 'test-design',
    titleBn: '৩. টেস্ট কেস ডিজাইন (Test Case Development)',
    titleEn: '3. Test Case Development',
    objectiveBn: 'BVA, Equivalence Partitioning, Positive ও Negative পদ্ধতিতে বিস্তারিত টেস্ট কেস ও টেস্ট ডেটা তৈরি।',
    objectiveEn: 'Author detailed test cases using BVA, Equivalence Partitioning, and negative vectors plus test data.',
    entryBn: 'অনুমোদিত Test Plan ও অ্যাকসেপ্ট্যান্স ক্রাইটেরিয়া।',
    entryEn: 'Approved Test Plan and acceptance criteria.',
    deliverablesBn: 'টেস্ট কেস, টেস্ট ডেটা সেট ও অটোমেশন স্ক্রিপ্ট।',
    deliverablesEn: 'Test cases, test data sets, and automated scripts.',
    exitBn: 'পিয়ার-রিভিউড টেস্ট স্যুট ও ১০০% RTM ম্যাপিং।',
    exitEn: 'Peer-reviewed test suite mapped to requirements.',
    labTab: 'registration',
    labLabelBn: 'BVA ও Test Case ল্যাব',
    labLabelEn: 'Try BVA & Design',
  },
  {
    step: 4,
    id: 'env-setup',
    titleBn: '৪. পরিবেশ প্রস্তুতি (Environment Setup)',
    titleEn: '4. Test Environment Setup',
    objectiveBn: 'QA সার্ভার, ডেটাবেস, টেস্ট অ্যাকাউন্ট ও API টোকেন প্রস্তুত করে Smoke Test চালানো।',
    objectiveEn: 'Provision staging servers, database schema, seed data, and run Smoke tests for readiness.',
    entryBn: 'আর্কিটেকচার ডকুমেন্ট ও এনভায়রনমেন্ট চেকলিস্ট।',
    entryEn: 'System architecture and environment checklist.',
    deliverablesBn: 'প্রস্তুত QA এনভায়রনমেন্ট ও Smoke Test ফলাফল।',
    deliverablesEn: 'Ready staging environment and Smoke test pass report.',
    exitBn: 'পরিবেশ স্থিতিশীল ও বিল্ড গ্রহণযোগ্য প্রমাণিত হওয়া।',
    exitEn: 'Environment verified via Smoke test.',
    labTab: 'database',
    labLabelBn: 'DB স্কিমা ও সীড চেক',
    labLabelEn: 'Check DB Schema',
  },
  {
    step: 5,
    id: 'test-execution',
    titleBn: '৫. টেস্ট চালনা ও বাগ লগিং (Test Execution)',
    titleEn: '5. Test Execution & Defect Logging',
    objectiveBn: 'ম্যানুয়াল, API, SQL, সিকিউরিটি ও অটোমেটেড টেস্ট চালিয়ে ফলাফল নথিভুক্ত করা এবং বাগ রিপোর্ট করা।',
    objectiveEn: 'Execute manual, API, SQL, security, and automated tests; log defects and verify fixes (Retest/Regression).',
    entryBn: 'প্রস্তুত টেস্ট স্যুট, ডেটা ও স্থিতিশীল বিল্ড।',
    entryEn: 'Reviewed test cases and verified Smoke build.',
    deliverablesBn: 'Test Execution Report ও আপডেটেড বাগ ট্র্যাকার।',
    deliverablesEn: 'Execution logs, updated bug tracker, and regression results.',
    exitBn: 'পরিকল্পিত সব টেস্ট সম্পন্ন ও ক্রিটিক্যাল বাগ শূন্যে নামা।',
    exitEn: 'All planned cases executed and critical defects resolved.',
    labTab: 'bugs',
    labLabelBn: 'বাগ ট্র্যাকার ও API/Auto',
    labLabelEn: 'Open Bug Tracker',
  },
  {
    step: 6,
    id: 'test-closure',
    titleBn: '৬. টেস্ট সমাপ্তি (Test Closure & Sign-Off)',
    titleEn: '6. Test Closure & Sign-Off',
    objectiveBn: 'Exit Criteria যাচাই করে Test Summary / Sign-Off রিপোর্ট তৈরি এবং রিলিজের জন্য Go/Hold সিদ্ধান্ত দেওয়া।',
    objectiveEn: 'Evaluate exit metrics, produce QA Sign-Off summary, archive artifacts, and issue Go/No-Go recommendation.',
    entryBn: 'সম্পন্ন টেস্ট ফলাফল ও চূড়ান্ত বাগ তালিকা।',
    entryEn: 'Completed execution logs and resolved defect metrics.',
    deliverablesBn: 'Test Closure / QA Sign-Off রিপোর্ট ও শেখা অভিজ্ঞতা।',
    deliverablesEn: 'QA Sign-Off report and lessons-learned retrospective.',
    exitBn: 'চূড়ান্ত Go/No-Go অনুমোদন ও রিলিজ।',
    exitEn: 'Formal QA Sign-Off issued.',
    labTab: 'bugs',
    labLabelBn: 'PDF Sign-Off রিপোর্ট',
    labLabelEn: 'View QA Sign-Off',
  },
];

export const TESTING_TYPES_COMPARISON: TestingComparisonRow[] = [
  {
    typeBn: 'স্মোক টেস্টিং (Smoke)',
    typeEn: 'Smoke Testing',
    goalBn: 'নতুন বিল্ডের মূল ফ্লোগুলো কাজ করছে কি না দ্রুত যাচাই (Build Verification)।',
    goalEn: 'Verify critical end-to-end paths work before deeper testing begins.',
    whenBn: 'প্রতিটি নতুন ডেপ্লয়মেন্টের শুরুতেই।',
    whenEn: 'Immediately on every new build.',
    scopeBn: 'বিস্তৃত কিন্তু অগভীর (Wide & Shallow)।',
    scopeEn: 'Wide & shallow coverage.',
  },
  {
    typeBn: 'স্যানিটি টেস্টিং (Sanity)',
    typeEn: 'Sanity Testing',
    goalBn: 'নির্দিষ্ট বাগ ফিক্স বা ছোট পরিবর্তনের পর ঐ অংশটুকু ঠিক আছে কি না তা দেখা।',
    goalEn: 'Confirm specific bug fixes or localized changes work without writing full scripts.',
    whenBn: 'ছোট বাগ ফিক্সের পর স্থিতিশীল বিল্ডে।',
    whenEn: 'After targeted bug fixes.',
    scopeBn: 'সংকীর্ণ কিন্তু গভীর (Narrow & Deep)।',
    scopeEn: 'Narrow & deep coverage.',
  },
  {
    typeBn: 'রিগ্রেশন টেস্টিং (Regression)',
    typeEn: 'Regression Testing',
    goalBn: 'নতুন কোড যোগ করায় পুরনো কোনো কার্যকরী ফিচার ভেঙে গেছে কি না তা নিশ্চিত করা।',
    goalEn: 'Ensure new changes did not break existing unaffected features.',
    whenBn: 'নতুন ফিচার, রিফ্যাক্টর বা রিলিজের আগে।',
    whenEn: 'Before releases and after feature merges.',
    scopeBn: 'পুরো সিস্টেমের গুরুত্বপূর্ণ ও প্রভাবিত অংশ।',
    scopeEn: 'Impacted modules and core suite.',
  },
  {
    typeBn: 'রিটেস্টিং (Retesting)',
    typeEn: 'Retesting (Confirmation)',
    goalBn: 'পূর্বে ব্যর্থ হওয়া নির্দিষ্ট বাগটি ডেভেলপার ফিক্স করার পর পুনরায় যাচাই করা।',
    goalEn: 'Re-execute the exact failed test case to confirm a reported defect is fixed.',
    whenBn: 'বাগের অবস্থা "Fixed" হলেই।',
    whenEn: 'Once a defect moves to Fixed.',
    scopeBn: 'শুধুমাত্র নির্দিষ্ট ব্যর্থ টেস্ট কেস।',
    scopeEn: 'Only the failed test case.',
  },
];

export const SEVERITY_PRIORITY_MATRIX: SeverityPriorityCell[] = [
  {
    id: 'hs-hp',
    severity: 'High',
    priority: 'High',
    titleBn: 'উচ্চ সেভিয়ারিটি + উচ্চ প্রায়োরিটি',
    titleEn: 'High Severity + High Priority',
    meaningBn: 'সিস্টেমের বড় অংশ অচল এবং অবিলম্বে ফিক্স করা জরুরি (Release Blocker)।',
    meaningEn: 'Major system impact requiring immediate resolution before release.',
    exampleBn: 'অর্ডার চেকআউট বা লগইন বাটনে ক্লিক করলে অ্যাপ ক্র্যাশ হওয়া।',
    exampleEn: 'Checkout crashes or login button fails for all users.',
    tone: 'critical',
  },
  {
    id: 'hs-lp',
    severity: 'High',
    priority: 'Low',
    titleBn: 'উচ্চ সেভিয়ারিটি + নিম্ন প্রায়োরিটি',
    titleEn: 'High Severity + Low Priority',
    meaningBn: 'বাগটি গুরুতর, তবে খুব বিরল বা কম ব্যবহৃত অংশে হওয়ায় পরের স্প্রিন্টে ফিক্স করা যায়।',
    meaningEn: 'Severe technical defect in a rarely used or legacy screen; can wait briefly.',
    exampleBn: 'অ্যাডমিন প্যানেলের পুরোনো আর্কাইভ এক্সপোর্টে ব্রাউজার ক্র্যাশ (সাধারণ ইউজার দেখে না)।',
    exampleEn: 'Crash on a rarely used legacy archive page hidden from customers.',
    tone: 'amber',
  },
  {
    id: 'ls-hp',
    severity: 'Low',
    priority: 'High',
    titleBn: 'নিম্ন সেভিয়ারিটি + উচ্চ প্রায়োরিটি',
    titleEn: 'Low Severity + High Priority',
    meaningBn: 'কার্যকারিতা নষ্ট হয়নি, কিন্তু ব্র্যান্ডিং বা ব্যবসায়িক কারণে দ্রুত ঠিক করা দরকার।',
    meaningEn: 'Minimal functional damage, yet highly visible for brand or business trust.',
    exampleBn: 'হোমপেজের মূল লোগো বা কোম্পানির নামের বানান ভুল থাকা।',
    exampleEn: 'Misspelled company name or broken brand logo on the main landing header.',
    tone: 'sky',
  },
  {
    id: 'ls-lp',
    severity: 'Low',
    priority: 'Low',
    titleBn: 'নিম্ন সেভিয়ারিটি + নিম্ন প্রায়োরিটি',
    titleEn: 'Low Severity + Low Priority',
    meaningBn: 'সামান্য UI বা কসমেটিক ত্রুটি যা ইউজারের কাজে তেমন বাধা দেয় না।',
    meaningEn: 'Minor cosmetic flaw with negligible user impact; scheduled for backlog cleanup.',
    exampleBn: 'ফুটারের নিচে ২ পিক্সেল অতিরিক্ত ফাঁকা জায়গা বা সামান্য অ্যালাইনমেন্ট তারতম্য।',
    exampleEn: '2px alignment offset in a secondary footer link.',
    tone: 'neutral',
  },
];

export const DEFECT_LIFECYCLE_STATES: DefectStateItem[] = [
  { state: 'New', labelBn: 'নতুন (New)', labelEn: 'New', descBn: 'টেস্টার প্রথমবার বাগটি শনাক্ত করে নথিভুক্ত করেছেন।', descEn: 'Defect freshly logged by QA tester.' },
  { state: 'Assigned', labelBn: 'নির্ধারিত (Assigned)', labelEn: 'Assigned', descBn: 'ট্রায়াজ শেষে উপযুক্ত ডেভেলপারের কাছে পাঠানো হয়েছে।', descEn: 'Triaged and assigned to a developer.' },
  { state: 'Open', labelBn: 'চলমান (Open)', labelEn: 'Open', descBn: 'ডেভেলপার বাগটি বিশ্লেষণ করে সমাধানের কাজ শুরু করেছেন।', descEn: 'Developer confirmed and started fixing.' },
  { state: 'Fixed', labelBn: 'সমাধানকৃত (Fixed)', labelEn: 'Fixed', descBn: 'কোড পরিবর্তন করে নতুন বিল্ডে QA-এর কাছে যাচাইয়ের জন্য পাঠানো হয়েছে।', descEn: 'Code fixed and deployed to QA for retesting.' },
  { state: 'Retest', labelBn: 'পুনঃপরীক্ষা (Retest)', labelEn: 'Retest', descBn: 'টেস্টার পুনরায় মূল ধাপ চালিয়ে ফিক্সটি সঠিক কি না দেখছেন।', descEn: 'QA re-executes failed steps to verify the fix.' },
  { state: 'Closed', labelBn: 'বন্ধ (Closed)', labelEn: 'Closed', descBn: 'বাগটি আর নেই প্রমাণিত হওয়ায় বন্ধ করা হয়েছে (ব্যর্থ হলে Reopened)।', descEn: 'Fix verified; issue closed (or Reopened if still failing).' },
];

export const SQA_GLOSSARY_A_TO_Z: GlossaryEntry[] = [
  {
    letter: 'A',
    termEn: 'Acceptance Testing (UAT)',
    termBn: 'অ্যাকসেপ্ট্যান্স টেস্টিং (UAT)',
    categoryBn: 'টেস্টিং স্তর',
    categoryEn: 'Testing Level',
    defBn: 'প্রজেক্ট লাইভ হওয়ার আগে আসল ব্যবহারকারী বা ক্লায়েন্ট কর্তৃক ব্যবসায়িক চাহিদা পূরণ যাচাইয়ের চূড়ান্ত পরীক্ষা।',
    defEn: 'Final validation performed by end users or stakeholders to confirm business requirements before release.',
    labTab: 'suite',
  },
  {
    letter: 'A',
    termEn: 'Accessibility Testing (WCAG)',
    termBn: 'অ্যাক্সেসিবিলিটি টেস্টিং (WCAG)',
    categoryBn: 'UI/UX',
    categoryEn: 'UI/UX',
    defBn: 'দৃষ্টি, শ্রবণ বা কিবোর্ড-নির্ভর সব ব্যবহারকারী যেন অ্যাপ ব্যবহার করতে পারেন (Alt text, Contrast, ARIA) তা নিশ্চিত করা।',
    defEn: 'Ensuring software is usable by people with disabilities via keyboard navigation, alt attributes, and AA/AAA contrast.',
    labTab: 'ui',
  },
  {
    letter: 'B',
    termEn: 'Boundary Value Analysis (BVA)',
    termBn: 'বাউন্ডারি ভ্যালু অ্যানালাইসিস (BVA)',
    categoryBn: 'টেস্ট ডিজাইন',
    categoryEn: 'Test Design',
    defBn: 'ইনপুট সীমার প্রান্তিক মানগুলোতে (যেমন: ১৮–৬০ সীমায় ১৭, ১৮, ৬০, ৬১) পরীক্ষা করা, কারণ প্রান্তে বাগ সবচেয়ে বেশি হয়।',
    defEn: 'Black-box technique testing values at and just beyond input boundaries (e.g., 17, 18, 60, 61 for 18–60).',
    labTab: 'registration',
  },
  {
    letter: 'B',
    termEn: 'Black-Box vs White-Box',
    termBn: 'ব্ল্যাক-বক্স বনাম হোয়াইট-বক্স',
    categoryBn: 'পদ্ধতি',
    categoryEn: 'Methodology',
    defBn: 'ব্ল্যাক-বক্সে ভেতরের কোড না জেনে ইনপুট-আউটপুট পরীক্ষা হয়; হোয়াইট-বক্সে কোডের লজিক, কন্ডিশন ও পাথ পরীক্ষা হয়।',
    defEn: 'Black-box tests behavior without knowing internal code; White-box tests internal code paths, branches, and logic.',
    labTab: 'registration',
  },
  {
    letter: 'C',
    termEn: 'Concurrency & Race Condition',
    termBn: 'কনকারেন্সি ও রেস-কন্ডিশন',
    categoryBn: 'এজ-কেস',
    categoryEn: 'Edge Case',
    defBn: 'একই সাথে একাধিক অনুরোধ (যেমন ডাবল ক্লিকে পেমেন্ট/সাবমিট) পাঠালে ডুপ্লিকেট বা ডেটা নষ্ট হয় কি না তা পরীক্ষা।',
    defEn: 'Testing simultaneous requests (e.g., rapid double submit) to prevent duplicate writes or corrupted state.',
    labTab: 'edge-cases',
  },
  {
    letter: 'C',
    termEn: 'CI/CD Quality Gate',
    termBn: 'CI/CD কোয়ালিটি গেট',
    categoryBn: 'অটোমেশন',
    categoryEn: 'Automation',
    defBn: 'কোড মার্জ বা ডেপ্লয়ের আগে স্বয়ংক্রিয়ভাবে অটোমেশন টেস্ট চালিয়ে পাস না করলে বিল্ড থামিয়ে দেওয়ার প্রক্রিয়া।',
    defEn: 'Automated pipeline checks that block deployment if unit, API, or E2E assertions fail.',
    labTab: 'automation',
  },
  {
    letter: 'D',
    termEn: 'Data Integrity (PK / FK / UNIQUE)',
    termBn: 'ডেটা ইন্টিগ্রিটি (PK / FK / UNIQUE)',
    categoryBn: 'ডেটাবেস',
    categoryEn: 'Database',
    defBn: 'ডেটাবেসে প্রাইমারি কি, ফরেন কি সম্পর্ক, ইউনিক ইমেইল এবং CHECK নিয়ম অটুট আছে কি না তা যাচাই।',
    defEn: 'Ensuring database records obey Primary Key, Foreign Key, UNIQUE, and CHECK constraints with no orphan rows.',
    labTab: 'database',
  },
  {
    letter: 'E',
    termEn: 'Equivalence Partitioning (EP)',
    termBn: 'ইকুইভ্যালেন্স পার্টিশনিং (EP)',
    categoryBn: 'টেস্ট ডিজাইন',
    categoryEn: 'Test Design',
    defBn: 'ইনপুট ডেটাকে সমান আচরণকারী বৈধ ও অবৈধ দলে ভাগ করে প্রতিটি দল থেকে একটি করে প্রতিনিধি মান নিয়ে টেস্ট করা।',
    defEn: 'Dividing input space into valid and invalid equivalence classes and picking one representative value per class.',
    labTab: 'registration',
  },
  {
    letter: 'E',
    termEn: 'Exploratory Testing (SBTM)',
    termBn: 'এক্সপ্লোরেটরি টেস্টিং (SBTM)',
    categoryBn: 'ম্যানুয়াল QA',
    categoryEn: 'Manual QA',
    defBn: 'লিখিত স্ক্রিপ্টের বাইরে নির্দিষ্ট সময় (Session Timer) ও উদ্দেশ্য (Charter) ধরে একই সাথে শেখা, টেস্ট ডিজাইন ও চালানো।',
    defEn: 'Time-boxed simultaneous learning, test design, and execution guided by a charter under Session-Based Test Management.',
    labTab: 'suite',
  },
  {
    letter: 'F',
    termEn: 'Functional Testing',
    termBn: 'ফাংশনাল টেস্টিং',
    categoryBn: 'টেস্টিং ধরন',
    categoryEn: 'Testing Type',
    defBn: 'সফটওয়্যারের প্রতিটি ফিচার (নিবন্ধন, অর্ডার, ছাড়, CRUD) নির্দিষ্ট স্পেসিফিকেশন অনুযায়ী কাজ করে কি না তা পরীক্ষা।',
    defEn: 'Verifying every software feature behaves strictly according to functional specifications and business rules.',
    labTab: 'orders',
  },
  {
    letter: 'G',
    termEn: 'Grey-Box Testing',
    termBn: 'গ্রে-বক্স টেস্টিং',
    categoryBn: 'পদ্ধতি',
    categoryEn: 'Methodology',
    defBn: 'UI-এর পাশাপাশি ডেটাবেস স্কিমা, API পেলোড ও লগ সম্পর্কে আংশিক জ্ঞান ব্যবহার করে গভীরভাবে টেস্ট করা।',
    defEn: 'Combining black-box UI checks with partial internal knowledge such as DB schemas, API contracts, and logs.',
    labTab: 'api',
  },
  {
    letter: 'H',
    termEn: 'HTTP Status Codes',
    termBn: 'HTTP স্ট্যাটাস কোড',
    categoryBn: 'API',
    categoryEn: 'API',
    defBn: '200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 429 Rate Limit, 500 Server Error।',
    defEn: 'Standard API response codes: 2xx success, 400 validation, 401/403 auth, 404 missing, 429 rate-limit, 5xx server error.',
    labTab: 'api',
  },
  {
    letter: 'I',
    termEn: 'Idempotency Key',
    termBn: 'আইডেমপোটেন্সি কি (Idempotency)',
    categoryBn: 'API ও কনকারেন্সি',
    categoryEn: 'API & Concurrency',
    defBn: 'একই POST অনুরোধ নেটওয়ার্ক ত্রুটি বা ডাবল ক্লিকে একাধিকবার গেলে যেন নতুন ডুপ্লিকেট রেকর্ড তৈরি না হয়ে আগের ফলাফলই ফিরে আসে।',
    defEn: 'Ensuring repeated identical POST requests with the same Idempotency-Key safely replay once instead of creating duplicates.',
    labTab: 'edge-cases',
  },
  {
    letter: 'J',
    termEn: 'JWT & JSON Schema',
    termBn: 'JWT এবং JSON স্কিমা',
    categoryBn: 'API ও Auth',
    categoryEn: 'API & Auth',
    defBn: 'JWT দিয়ে অথেনটিকেশন টোকেনের Header/Payload/Expiry যাচাই এবং JSON Schema দিয়ে API রেসপন্সের ফিল্ড ও টাইপ পরীক্ষা।',
    defEn: 'Inspecting JSON Web Token claims/expiry and validating API response shapes & data types against a JSON Schema.',
    labTab: 'api',
  },
  {
    letter: 'K',
    termEn: 'Keyboard Navigation & Focus Trap',
    termBn: 'কিবোর্ড নেভিগেশন ও ফোকাস ট্র্যাপ',
    categoryBn: 'অ্যাক্সেসিবিলিটি',
    categoryEn: 'Accessibility',
    defBn: 'মাউস ছাড়াই Tab, Enter ও Escape কি দিয়ে পুরো অ্যাপ চালানো এবং মোডালে ফোকাস আটকে না যাওয়া পরীক্ষা।',
    defEn: 'Verifying every control is reachable via Tab/Enter/Escape with visible focus rings and proper modal dismissal.',
    labTab: 'ui',
  },
  {
    letter: 'L',
    termEn: 'Load Testing & TTFB',
    termBn: 'লোড টেস্টিং ও TTFB',
    categoryBn: 'পারফরম্যান্স',
    categoryEn: 'Performance',
    defBn: 'স্বাভাবিক ও বাড়তি ব্যবহারকারীর চাপে সার্ভারের রেসপন্স সময়, Time To First Byte (TTFB) ও স্থিতিশীলতা মাপা।',
    defEn: 'Measuring latency, Time To First Byte (TTFB), and error rate under expected concurrent user volume.',
    labTab: 'security',
  },
  {
    letter: 'M',
    termEn: 'Mocking & Stubbing',
    termBn: 'মকিং ও স্টাবিং (Mock / Stub)',
    categoryBn: 'টেস্ট পরিবেশ',
    categoryEn: 'Test Isolation',
    defBn: 'বাস্তব পেমেন্ট গেটওয়ে বা থার্ড-পার্টি API ছাড়াই নির্ধারিত নকল রেসপন্স দিয়ে নির্ভরযোগ্যভাবে টেস্ট চালানো।',
    defEn: 'Replacing external or slow dependencies with controlled simulated responses during isolated testing.',
    labTab: 'api',
  },
  {
    letter: 'N',
    termEn: 'Negative Testing',
    termBn: 'নেগেটিভ টেস্টিং',
    categoryBn: 'টেস্ট ডিজাইন',
    categoryEn: 'Test Design',
    defBn: 'অবৈধ ইনপুট (যেমন খালি ঘর, ঋণাত্মক সংখ্যা, ভুল ফাইল ফরম্যাট) দিয়ে দেখা যে সিস্টেম সঠিকভাবে তা আটকায় ও পরিষ্কার বার্তা দেয়।',
    defEn: 'Supplying invalid, missing, or out-of-range inputs to confirm graceful rejection and clear validation errors.',
    labTab: 'orders',
  },
  {
    letter: 'O',
    termEn: 'OWASP & Security Headers',
    termBn: 'OWASP ও সিকিউরিটি হেডার',
    categoryBn: 'নিরাপত্তা',
    categoryEn: 'Security',
    defBn: 'SQL Injection, XSS, Broken Access Control এবং nosniff, Referrer-Policy, HSTS-এর মতো নিরাপত্তা হেডার যাচাই।',
    defEn: 'Testing against top web threats (Injection, XSS, Access Control) and auditing protective HTTP response headers.',
    labTab: 'security',
  },
  {
    letter: 'P',
    termEn: 'Parameterized Query ($1)',
    termBn: 'প্যারামিটারাইজড কুয়েরি ($1)',
    categoryBn: 'SQL নিরাপত্তা',
    categoryEn: 'SQL Security',
    defBn: 'SQL কুয়েরিতে ইউজারের ইনপুট সরাসরি স্ট্রিং যোগ না করে প্লেসহোল্ডার ($1) ব্যবহার করে SQL Injection প্রতিরোধ করা।',
    defEn: 'Binding user values as typed parameters ($1, $2) instead of string concatenation to neutralize SQL Injection.',
    labTab: 'security',
  },
  {
    letter: 'Q',
    termEn: 'QA vs QC',
    termBn: 'QA (Assurance) বনাম QC (Control)',
    categoryBn: 'মৌলিক ধারণা',
    categoryEn: 'Fundamentals',
    defBn: 'QA হলো বাগ যাতে না হয় সেজন্য পুরো প্রক্রিয়া (Process-oriented) উন্নত করা; QC হলো তৈরি সফটওয়্যার পরীক্ষা করে বাগ ধরা (Product-oriented)।',
    defEn: 'QA prevents defects by improving the development process; QC detects defects by testing the built product.',
  },
  {
    letter: 'R',
    termEn: 'RTM & Row-Level Security (RLS)',
    termBn: 'RTM এবং Row-Level Security',
    categoryBn: 'ম্যানেজমেন্ট ও DB',
    categoryEn: 'Management & DB',
    defBn: 'RTM দিয়ে প্রতিটি Requirement-এর বিপরীতে টেস্ট কেস ও বাগ ট্রেস করা হয়; RLS দিয়ে ডেটাবেসের সারি-ভিত্তিক অনুমতি নিয়ন্ত্রণ করা হয়।',
    defEn: 'RTM maps requirements to test cases & defects; RLS enforces row-level database access per user role.',
    labTab: 'suite',
  },
  {
    letter: 'S',
    termEn: 'Shift-Left Testing',
    termBn: 'শিফট-লেফট টেস্টিং',
    categoryBn: 'কৌশল',
    categoryEn: 'Strategy',
    defBn: 'ডেভেলপমেন্ট শেষ হওয়ার অপেক্ষা না করে Requirement ও ডিজাইন পর্যায় থেকেই QA শুরু করা—এতে খরচ ও বাগ দুটোই কমে।',
    defEn: 'Involving QA early during requirements and design phases to catch defects cheaply before coding completes.',
  },
  {
    letter: 'T',
    termEn: 'Test Plan, Scenario & Case',
    termBn: 'Test Plan, Scenario ও Case',
    categoryBn: 'ডকুমেন্টেশন',
    categoryEn: 'Documentation',
    defBn: 'Test Plan হলো পুরো রিলিজের কৌশল; Scenario হলো কী পরীক্ষা হবে ("One-liner"); Test Case হলো ধাপে ধাপে কী ডেটায় কী ফলাফল আসবে।',
    defEn: 'Plan defines strategy/scope; Scenario states what to test; Test Case specifies exact preconditions, steps, data, and expected output.',
    labTab: 'suite',
  },
  {
    letter: 'U',
    termEn: 'Upload Validation & Path Traversal',
    termBn: 'আপলোড ভ্যালিডেশন ও Path Traversal',
    categoryBn: 'এজ-কেস ও সিকিউরিটি',
    categoryEn: 'Edge & Security',
    defBn: '০-বাইট ফাইল, সীমার বেশি সাইজ, ভুয়া এক্সটেনশন (.exe) এবং ../../etc/passwd ধরনের ফাইলের নাম সার্ভার-সাইডে ব্লক করা।',
    defEn: 'Rejecting 0-byte files, oversized uploads, disallowed MIME types, and ../ path traversal filenames server-side.',
    labTab: 'edge-cases',
  },
  {
    letter: 'V',
    termEn: 'Verification vs Validation',
    termBn: 'ভেরিফিকেশন বনাম ভ্যালিডেশন',
    categoryBn: 'মৌলিক ধারণা',
    categoryEn: 'Fundamentals',
    defBn: 'Verification: "আমরা কি প্রোডাক্টটা সঠিকভাবে বানাচ্ছি?" (রিভিউ/স্ট্যাটিক); Validation: "আমরা কি সঠিক প্রোডাক্ট বানাচ্ছি?" (লাইভ রান/ডাইনামিক)।',
    defEn: 'Verification checks conformance to specs ("building right"); Validation checks user needs in execution ("building the right thing").',
  },
  {
    letter: 'W',
    termEn: 'White-Box & Code Coverage',
    termBn: 'হোয়াইট-বক্স ও কোড কভারেজ',
    categoryBn: 'পদ্ধতি',
    categoryEn: 'Methodology',
    defBn: 'সোর্স কোডের কত শতাংশ লাইন, শাখা (if/else) ও শর্ত টেস্টে চলেছে তা পরিমাপ করা।',
    defEn: 'Measuring statement, branch, and condition coverage of internal source code during unit/integration testing.',
  },
  {
    letter: 'X',
    termEn: 'XSS (Cross-Site Scripting)',
    termBn: 'XSS (ক্রস-সাইট স্ক্রিপ্টিং)',
    categoryBn: 'নিরাপত্তা',
    categoryEn: 'Security',
    defBn: 'ইনপুট ফিল্ডে <script> বা অন-ইভেন্ট পেলোড ঢুকিয়ে তা স্যানিটাইজ/এস্কেপ হয় কি না তা যাচাই করা।',
    defEn: 'Testing that HTML/script payloads injected into forms or URLs are escaped rather than executed by the browser.',
    labTab: 'security',
  },
  {
    letter: 'Y',
    termEn: 'YAML Pipelines & Yield (DDE)',
    termBn: 'YAML পাইপলাইন ও Defect Yield',
    categoryBn: 'CI/CD ও মেট্রিক্স',
    categoryEn: 'CI/CD & Metrics',
    defBn: 'GitHub Actions-এর YAML ফাইলে অটোমেশন রান সেটআপ এবং Defect Detection Efficiency (DDE) দিয়ে QA-এর কার্যকারিতা মাপা।',
    defEn: 'Defining CI test jobs in YAML and tracking Defect Detection Efficiency (bugs caught before vs after release).',
    labTab: 'automation',
  },
  {
    letter: 'Z',
    termEn: 'Zero-Byte & Zero-Bug Bounce',
    termBn: 'Zero-Byte ও Zero-Bug Bounce',
    categoryBn: 'এজ-কেস ও রিলিজ',
    categoryEn: 'Edge & Release',
    defBn: 'শূন্য-বাইট ফাইল আপলোড এজ-কেস পরীক্ষা এবং রিলিজের আগে সব অগ্রাধিকারপ্রাপ্ত বাগ শূন্যে নেমে আসা (Zero-Bug Bounce)।',
    defEn: 'Testing empty 0-byte payload boundaries and reaching the milestone where all active release-blocking bugs hit zero.',
    labTab: 'edge-cases',
  },
];

export const INTERVIEW_QA_LIST: InterviewQaItem[] = [
  {
    id: 'iq-1',
    category: 'manual',
    questionBn: 'QA এবং QC-এর মধ্যে মূল পার্থক্য কী?',
    questionEn: 'What is the core difference between QA and QC?',
    answerBn: 'QA (Quality Assurance) হলো প্রক্রিয়া-কেন্দ্রিক (Process-oriented) ও প্রতিরোধমূলক—যাতে বাগ তৈরি না হয় (যেমন: চেকলিস্ট, স্ট্যান্ডার্ড, Shift-left রিভিউ)। QC (Quality Control) হলো পণ্য-কেন্দ্রিক (Product-oriented)—তৈরি সফটওয়্যার চালিয়ে বাগ খুঁজে বের করা।',
    answerEn: 'QA is process-oriented and preventive (improving workflows, reviews, and standards to prevent defects), whereas QC is product-oriented and corrective (executing tests on the built software to detect defects).',
  },
  {
    id: 'iq-2',
    category: 'manual',
    questionBn: 'Smoke, Sanity এবং Regression টেস্টিং কখন কোনটি চালাবেন?',
    questionEn: 'When do you run Smoke vs Sanity vs Regression testing?',
    answerBn: 'নতুন বিল্ড এলেই প্রথমে মূল ফ্লো কাজ করছে কি না দেখতে Smoke চালানো হয়। নির্দিষ্ট একটি বাগ ফিক্সের পর শুধু ঐ অংশ দ্রুত দেখতে Sanity চালানো হয়। আর কোনো পরিবর্তনের কারণে পুরনো অন্য ফিচার ভেঙেছে কি না নিশ্চিত হতে রিলিজের আগে Regression চালানো হয়।',
    answerEn: 'Run Smoke on every fresh build to confirm critical paths work. Run Sanity after localized bug fixes to check that specific area. Run Regression before releases to ensure new changes did not break existing functionality.',
    labTab: 'suite',
  },
  {
    id: 'iq-3',
    category: 'manual',
    questionBn: 'High Severity কিন্তু Low Priority বাগের একটি বাস্তব উদাহরণ দিন।',
    questionEn: 'Give a real-world example of a High Severity, Low Priority bug.',
    answerBn: 'ধরুন অ্যাডমিন ড্যাশবোর্ডের বছর-পুরোনো আর্কাইভ রিপোর্ট এক্সপোর্ট বাটনে ক্লিক করলে পেজ ক্র্যাশ হয়। যেহেতু সিস্টেম ক্র্যাশ হচ্ছে তাই Severity High; কিন্তু সাধারণ কোনো গ্রাহক এটি ব্যবহার করে না এবং বর্তমান রিলিজে জরুরি নয় তাই Priority Low।',
    answerEn: 'A legacy admin-only archive export button crashes the browser when clicked. It is High Severity because it crashes, yet Low Priority because customers never touch it and it can wait for the next sprint.',
    labTab: 'bugs',
  },
  {
    id: 'iq-4',
    category: 'manual',
    questionBn: 'Boundary Value Analysis (BVA) ও Equivalence Partitioning (EP) কীভাবে একসাথে ব্যবহার করবেন?',
    questionEn: 'How do you combine Boundary Value Analysis (BVA) and Equivalence Partitioning?',
    answerBn: '১৮ থেকে ৬০ বছর বয়সের ফিল্ডের জন্য প্রথমে EP দিয়ে তিনটি পার্টিশন করি: অবৈধ (<১৮), বৈধ (১৮–৬০), অবৈধ (>৬০)। এরপর BVA দিয়ে প্রান্তিক মানগুলো ধরি: ১৭, ১৮, ১৯, ৫৯, ৬০, ৬১—এতে সবচেয়ে কম টেস্ট কেসে সর্বোচ্চ বাগ ধরা পড়ে।',
    answerEn: 'For an Age 18–60 field, EP splits inputs into invalid (<18), valid (18–60), and invalid (>60), while BVA targets exact edges (17, 18, 19, 59, 60, 61) where off-by-one bugs usually hide.',
    labTab: 'registration',
  },
  {
    id: 'iq-5',
    category: 'manual',
    questionBn: 'একজন ডেভেলপার বললে "It works on my machine"—QA হিসেবে আপনার পদক্ষেপ কী হবে?',
    questionEn: 'What do you do if a developer says "It works on my machine"?',
    answerBn: 'প্রথমে স্পষ্ট প্রমাণ সংগ্রহ করি: ব্রাউজার/OS সংস্করণ, কনসোল ও নেটওয়ার্ক HAR/লগ, স্ক্রিনশট/ভিডিও, সুনির্দিষ্ট টেস্ট ডেটা এবং এনভায়রনমেন্ট কনফিগ (যেমন env বা DB সিড)। এরপর ডেভেলপারের সাথে স্টেজিংয়ে একসাথে ধাপগুলো পুনরায় তৈরি করি।',
    answerEn: 'Attach deterministic evidence: environment/browser versions, exact input payload, network status/response body, console errors, and video/screenshots, then pair with the developer in the staging environment to reproduce the gap.',
    labTab: 'bugs',
  },
  {
    id: 'iq-6',
    category: 'manual',
    questionBn: 'RTM (Requirement Traceability Matrix) কেন তৈরি করা হয়?',
    questionEn: 'Why is a Requirement Traceability Matrix (RTM) essential?',
    answerBn: 'RTM প্রতিটি ব্যবসায়িক চাহিদার (REQ) সাথে সংশ্লিষ্ট টেস্ট কেস (TC) এবং শনাক্তকৃত বাগ সংযুক্ত করে। এতে কোনো রিকোয়ারমেন্ট পরীক্ষার বাইরে রয়ে গেল কি না (Coverage gap) এবং রিলিজের ঝুঁকি কতটুকু তা ১ নজরে বোঝা যায়।',
    answerEn: 'An RTM links every Requirement ID to its Test Cases and open Defects, proving 100% requirement test coverage and highlighting release risks before Sign-Off.',
    labTab: 'suite',
  },
  {
    id: 'iq-7',
    category: 'api-sql',
    questionBn: 'HTTP 401 Unauthorized এবং 403 Forbidden-এর মধ্যে পার্থক্য কী?',
    questionEn: 'What is the difference between HTTP 401 and HTTP 403?',
    answerBn: '401 মানে ব্যবহারকারী লগইন করেননি বা তার টোকেন/পরিচয় অবৈধ (Authentication failure)। 403 মানে ব্যবহারকারী লগইন করেছেন ঠিকই, কিন্তু ঐ নির্দিষ্ট কাজ বা রিসোর্স দেখার অনুমতি (Role/Permission) তার নেই (Authorization failure)।',
    answerEn: '401 Unauthorized means missing or invalid authentication credentials; 403 Forbidden means the user is authenticated, but their role lacks permission for that resource.',
    labTab: 'api',
  },
  {
    id: 'iq-8',
    category: 'api-sql',
    questionBn: 'PUT এবং PATCH মেথডের পার্থক্য কী এবং API-তে Idempotency কীভাবে টেস্ট করবেন?',
    questionEn: 'Explain PUT vs PATCH and how to test API Idempotency.',
    answerBn: 'PUT সম্পূর্ণ রিসোর্স প্রতিস্থাপন করে (সব প্রয়োজনীয় ফিল্ড লাগে), আর PATCH শুধু আংশিক ফিল্ড আপডেট করে। Idempotency টেস্টে একই `Idempotency-Key` হেডার দিয়ে পরপর দুবার POST পাঠিয়ে দেখি—দ্বিতীয়বার যেন ডুপ্লিকেট রেকর্ড তৈরি না হয়ে আগের রেসপন্সই আসে।',
    answerEn: 'PUT replaces an entire resource (requiring full payload), while PATCH updates partial fields. To test idempotency, send the same POST request twice with an identical Idempotency-Key header and verify no duplicate record is created.',
    labTab: 'api',
  },
  {
    id: 'iq-9',
    category: 'api-sql',
    questionBn: 'SQL-এ INNER JOIN এবং LEFT JOIN-এর পার্থক্য QA-তে কীভাবে কাজে লাগে?',
    questionEn: 'How do INNER JOIN and LEFT JOIN differ in SQL QA checks?',
    answerBn: 'INNER JOIN শুধু দুই টেবিলে মিল থাকা সারি দেখায়। LEFT JOIN বাম টেবিলের সব সারি রাখে এবং ডান টেবিলে মিল না থাকলে NULL দেখায়—যা ব্যবহার করে "কোন ব্যবহারকারীর কোনো অর্ডার নেই" বা "অর্ফান (Orphan) অর্ডার আছে কি না" তা সহজে ধরা যায়।',
    answerEn: 'INNER JOIN returns only matching rows across tables; LEFT JOIN keeps all left rows with NULL where unmatched, making it ideal in QA to find users with zero orders or orphan foreign-key anomalies.',
    labTab: 'database',
  },
  {
    id: 'iq-10',
    category: 'api-sql',
    questionBn: 'ডেটাবেস QA করার সময় কী কী ইন্টিগ্রিটি চেক করা উচিত?',
    questionEn: 'What database integrity checks should QA perform?',
    answerBn: 'Primary Key ইউনিক কি না, Foreign Key সম্পর্ক সঠিক কি না (Orphan রেকর্ড নেই তো), UNIQUE ইমেইল ডুপ্লিকেট হয়নি তো, CHECK/সীমা মান (যেমন বয়স ১৮–৬০, অর্ডার পরিমাণ > ০) লঙ্ঘিত হয়েছে কি না এবং ট্রানজেকশন রোলব্যাক কাজ করে কি না।',
    answerEn: 'Verify Primary Key uniqueness, Foreign Key integrity (no orphan child records), UNIQUE constraints, domain CHECK rules (e.g., age >= 18, qty > 0), and rollback behavior on failed writes.',
    labTab: 'database',
  },
  {
    id: 'iq-11',
    category: 'security-auto',
    questionBn: 'SQL Injection কীভাবে ঘটে এবং কীভাবে নিশ্চিত করবেন অ্যাপটি সুরক্ষিত?',
    questionEn: 'How does SQL Injection happen and how do you verify protection?',
    answerBn: 'ইউজারের ইনপুট সরাসরি SQL স্ট্রিংয়ে জোড়া দিলে (`"SELECT * FROM users WHERE email = \'" + input + "\'"`) হামলাকারী `\' OR \'1\'=\'1` দিয়ে সব ডেটা বা লগইন বাইপাস করতে পারে। এর সমাধান হলো Parameterized Query (`$1`) ও ইনপুট ভ্যালিডেশন ব্যবহার করা।',
    answerEn: 'Concatenating raw input into SQL strings lets payloads like \' OR \'1\'=\'1 alter query logic. Protection is verified by ensuring parameterized queries ($1) bind input safely as literal data and RLS limits row access.',
    labTab: 'security',
  },
  {
    id: 'iq-12',
    category: 'security-auto',
    questionBn: 'ফাইল আপলোড ফিচার পরীক্ষা করার জন্য শীর্ষ ৫টি নেগেটিভ টেস্ট কেস কী কী?',
    questionEn: 'What are the top 5 negative test cases for File Upload?',
    answerBn: '১) ০-বাইট খালি ফাইল, ২) সর্বোচ্চ সাইজ সীমার বেশি ফাইল (>2MB), ৩) নিষিদ্ধ MIME/এক্সটেনশন (.exe, .sh), ৪) ফাইলের নামে Path Traversal (`../../etc/passwd`), এবং ৫) সার্ভার-সাইডেও একই ভ্যালিডেশন কার্যকর আছে কি না (শুধু UI নয়)।',
    answerEn: '1) 0-byte empty file, 2) Oversized file (> max limit), 3) Disallowed MIME/extension (.exe/.js), 4) Path traversal characters (../../) in filename, and 5) Verifying server-side rejection bypassing client HTML accept attributes.',
    labTab: 'edge-cases',
  },
  {
    id: 'iq-13',
    category: 'security-auto',
    questionBn: 'কখন কোনো টেস্ট কেস অটোমেট করা উচিত আর কখন ম্যানুয়াল রাখা ভালো?',
    questionEn: 'Which test cases should be automated vs kept manual?',
    answerBn: 'স্থিতিশীল, বারবার চালানো হয় এমন Regression, Smoke, ডাটা-ড্রিভেন BVA ও API চুক্তি টেস্ট অটোমেট করা উচিত। আর নতুন পরিবর্তনশীল UI, Usability, Exploratory (SBTM) এবং অ্যাড-হক ভিজ্যুয়াল চেক ম্যানুয়াল রাখা কার্যকর।',
    answerEn: 'Automate repetitive, stable regression, smoke, data-driven boundary, and API contract tests. Keep exploratory (SBTM), usability, visual aesthetics, and rapidly changing prototypes manual.',
    labTab: 'automation',
  },
  {
    id: 'iq-14',
    category: 'security-auto',
    questionBn: 'অটোমেশনে Flaky Test কী এবং এটি কীভাবে কমানো যায়?',
    questionEn: 'What makes an automated test flaky and how do you fix it?',
    answerBn: 'কোড না বদলালেও যে টেস্ট কখনো পাস কখনো ফেইল করে তাকে Flaky Test বলে। এর কারণ হার্ডকোডেড `sleep()`, অস্থির CSS সিলেক্টর, এবং শেয়ারড টেস্ট ডেটা। সমাধান: অটো-ওয়েট লোকেটর (Playwright `getByRole`), টেস্ট-আইসোলেশন ও স্বাধীন ডেটা সিড।',
    answerEn: 'Flaky tests pass and fail unpredictably without code changes, usually caused by fixed sleep timers, brittle selectors, or shared mutable state. Fix them using semantic locators (getByRole), auto-waiting assertions, and isolated test data.',
    labTab: 'automation',
  },
];

export const SQA_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    questionBn: 'বয়স ১৮ থেকে ৬০ সীমার জন্য Boundary Value Analysis (BVA) অনুযায়ী সঠিক টেস্ট সেট কোনটি?',
    questionEn: 'For an Age field accepting 18–60, which set best applies Boundary Value Analysis (BVA)?',
    optionsBn: ['২৫, ৩৫, ৪৫', '১৭, ১৮, ৬০, ৬১', '০, ১০০, ৫০০', '১৮, ৩০, ৪৫'],
    optionsEn: ['25, 35, 45', '17, 18, 60, 61', '0, 100, 500', '18, 30, 45'],
    correctIndex: 1,
    explanationBn: 'BVA সবসময় ঠিক সীমার ভেতরের ও বাইরের প্রান্তিক মানগুলো (১৭, ১৮ এবং ৬০, ৬১) পরীক্ষা করে।',
    explanationEn: 'BVA targets exact boundary edges and immediate neighbors just outside the valid range (17, 18, 60, 61).',
  },
  {
    id: 'q2',
    questionBn: 'লগইন করা অবস্থায় সাধারণ ইউজার অ্যাডমিন পেজে ঢুকতে চাইলে সার্ভারের কোন HTTP কোড দেওয়া উচিত?',
    questionEn: 'When a logged-in standard user requests an Admin-only API, which HTTP status code is accurate?',
    optionsBn: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'],
    optionsEn: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'],
    correctIndex: 2,
    explanationBn: 'পরিচয় জানা আছে কিন্তু অনুমতি নেই—এক্ষেত্রে 403 Forbidden; আর পরিচয়/টোকেন না থাকলে 401 Unauthorized।',
    explanationEn: '403 Forbidden signals authenticated identity lacking required role permissions; 401 is for missing/invalid credentials.',
  },
  {
    id: 'q3',
    questionBn: 'ডেভেলপার একটি নির্দিষ্ট বাগ ফিক্স করার পর পুরো সিস্টেম না চালিয়ে শুধু ঐ অংশ যাচাই করাকে কী বলে?',
    questionEn: 'After a localized bug fix, checking just that specific area quickly is called:',
    optionsBn: ['Load Testing', 'Sanity Testing', 'Stress Testing', 'Soak Testing'],
    optionsEn: ['Load Testing', 'Sanity Testing', 'Stress Testing', 'Soak Testing'],
    correctIndex: 1,
    explanationBn: 'Sanity Testing হলো সংকীর্ণ কিন্তু গভীর পরীক্ষা যা নির্দিষ্ট বাগ ফিক্সের পর চালানো হয়।',
    explanationEn: 'Sanity Testing is narrow and deep testing focused on confirming a recent fix or localized change.',
  },
  {
    id: 'q4',
    questionBn: 'কোম্পানির হোমপেজে লোগোর নামের বানান ভুল থাকা কী ধরনের বাগ?',
    questionEn: 'A misspelled company name in the homepage header logo is typically classified as:',
    optionsBn: [
      'High Severity, High Priority',
      'High Severity, Low Priority',
      'Low Severity, High Priority',
      'Low Severity, Low Priority',
    ],
    optionsEn: [
      'High Severity, High Priority',
      'High Severity, Low Priority',
      'Low Severity, High Priority',
      'Low Severity, Low Priority',
    ],
    correctIndex: 2,
    explanationBn: 'সফটওয়্যারের কোনো কাজ থেমে নেই (Low Severity), কিন্তু ব্র্যান্ডের সুনামের জন্য অবিলম্বে ঠিক করা দরকার (High Priority)।',
    explanationEn: 'Functionality still works (Low Severity), yet brand reputation requires fixing it immediately (High Priority).',
  },
  {
    id: 'q5',
    questionBn: 'সব ইউজার এবং তাদের অর্ডার থাকুক বা না থাকুক সবাইকে দেখতে কোন SQL JOIN ব্যবহার করবেন?',
    questionEn: 'Which SQL JOIN lists all users regardless of whether they have placed any orders?',
    optionsBn: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'SELF JOIN'],
    optionsEn: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'SELF JOIN'],
    correctIndex: 1,
    explanationBn: 'LEFT JOIN বাম টেবিলের (sqa_users) সব সারি ধরে রাখে, এমনকি ডান টেবিলে (sqa_orders) কোনো মিল না থাকলেও।',
    explanationEn: 'LEFT JOIN preserves every row from the left table (sqa_users) and returns NULL for unmatched order columns.',
  },
  {
    id: 'q6',
    questionBn: 'ডাবল-ক্লিক বা নেটওয়ার্ক রিট্রাইয়ে একই POST অর্ডার দুবার তৈরি হওয়া আটকাতে কোন হেডার ব্যবহৃত হয়?',
    questionEn: 'Which header prevents duplicate resource creation during rapid double-submit retries?',
    optionsBn: ['Cache-Control', 'Idempotency-Key', 'X-Powered-By', 'Content-Disposition'],
    optionsEn: ['Cache-Control', 'Idempotency-Key', 'X-Powered-By', 'Content-Disposition'],
    correctIndex: 1,
    explanationBn: 'Idempotency-Key দিয়ে সার্ভার শনাক্ত করে অনুরোধটি আগে থেকেই সম্পন্ন হয়েছে কি না এবং ডুপ্লিকেট রোধ করে।',
    explanationEn: 'Idempotency-Key lets the server replay the original response instead of inserting duplicate rows.',
  },
  {
    id: 'q7',
    questionBn: 'SQL Injection সম্পূর্ণভাবে প্রতিরোধ করার সবচেয়ে নির্ভরযোগ্য উপায় কোনটি?',
    questionEn: 'What is the primary defense against SQL Injection vulnerabilities?',
    optionsBn: [
      'শুধু HTML input maxlength ব্যবহার',
      'Parameterized Queries / Prepared Statements ($1)',
      'ফর্মের রঙ পরিবর্তন',
      'ক্লায়েন্ট-সাইডে alert দেখানো',
    ],
    optionsEn: [
      'Client-side maxlength only',
      'Parameterized Queries / Prepared Statements ($1)',
      'Hiding the SQL error message only',
      'Disabling browser back button',
    ],
    correctIndex: 1,
    explanationBn: 'Parameterized Query ইউজারের ইনপুটকে কমান্ড নয়, বরং কেবল ডেটা হিসেবে বাইন্ড করে।',
    explanationEn: 'Parameterized queries bind user input strictly as typed data parameters rather than executable SQL syntax.',
  },
  {
    id: 'q8',
    questionBn: 'WCAG AA মানদণ্ড অনুযায়ী সাধারণ টেক্সটের ন্যূনতম কালার কনট্রাস্ট অনুপাত কত?',
    questionEn: 'What is the minimum WCAG AA contrast ratio required for normal body text?',
    optionsBn: ['২.০ : ১', '৩.০ : ১', '৪.৫ : ১', '১০.০ : ১'],
    optionsEn: ['2.0 : 1', '3.0 : 1', '4.5 : 1', '10.0 : 1'],
    correctIndex: 2,
    explanationBn: 'সাধারণ লেখার পাঠযোগ্যতার জন্য WCAG AA অনুযায়ী ন্যূনতম ৪.৫:১ অনুপাত প্রয়োজন।',
    explanationEn: 'WCAG Level AA mandates at least a 4.5:1 luminance contrast ratio for normal text.',
  },
];
