/**
 * Mock data for the admin workspace. Platform-wide totals are illustrative;
 * the user directory and review queue are small samples the pages can act on.
 */
import type { ActivityPoint, AdminEvent, CategoryId, CourseReview, Notification, PlatformCategory, PlatformUser, ReviewCheck, User } from '../types';
import { categories, courses } from './courses';
import { coursePerformance } from './analytics';
import { TODAY, formatShortDate } from '../lib/format';

export const ADMIN_USER: User = {
  id: 'a1',
  firstName: 'Mariam',
  lastName: 'Avetisyan',
  email: 'mariam.avetisyan@learnspace.example',
  role: 'admin',
  title: 'Platform administrator',
  joinedAt: '2025-01-10',
};

export const ADMIN_NAME = `${ADMIN_USER.firstName} ${ADMIN_USER.lastName}`;

/* ---------- Platform totals (illustrative) ---------- */

export const PLATFORM = {
  users: 7694,
  usersThisMonth: 214,
  students: 7512,
  teachers: 176,
  admins: 6,
  activeToday: 1284,
  avgRating: 4.7,
  ratings: 2310,
  coursesThisMonth: 6,
  reviewDays: 1.4,
  approvedThisMonth: 14,
  rejectedThisMonth: 2,
};

/* ---------- User directory (sample) ---------- */

const studentMetrics = (courses: number, avg: number, lessons: number) => [
  { label: 'Courses', value: String(courses) },
  { label: 'Average', value: `${avg}%` },
  { label: 'Lessons', value: String(lessons) },
];

const teacherMetrics = (courses: number, students: string, rating: string) => [
  { label: 'Courses', value: String(courses) },
  { label: 'Students', value: students },
  { label: 'Rating', value: rating },
];

export const platformUsers: PlatformUser[] = [
  {
    id: 's1', name: 'Ani Hakobyan', email: 'ani.hakobyan@learnspace.example', role: 'student', status: 'active', courses: 4,
    joinedAt: '2025-09-01', lastSeen: '2026-10-15T10:24', twoFactor: true, language: 'English',
    metrics: studentMetrics(4, 88, 42),
    activity: [
      { text: 'Submitted "Component Library"', time: '2026-10-15T10:24' },
      { text: 'Scored 92% on "React Core Concepts"', time: '2026-10-14T18:10' },
      { text: 'Enrolled in "SQL and Database Design"', time: '2026-10-12T09:00' },
    ],
  },
  {
    id: 't1', name: 'Armen Sargsyan', email: 'armen.sargsyan@learnspace.example', role: 'teacher', status: 'active', courses: 5,
    joinedAt: '2023-02-10', lastSeen: '2026-10-15T09:58', twoFactor: true, language: 'English',
    metrics: teacherMetrics(5, '7 512', '4.8'),
    activity: [
      { text: 'Sent "Docker and Containers" for review', time: '2026-10-15T10:00' },
      { text: 'Graded 12 submissions', time: '2026-10-14T17:30' },
      { text: 'Updated "React: Building Modern Interfaces"', time: '2026-10-13T11:20' },
    ],
  },
  {
    id: 's7', name: 'Sona Mikayelyan', email: 'sona.mikayelyan@learnspace.example', role: 'student', status: 'active', courses: 3,
    joinedAt: '2025-09-12', lastSeen: '2026-10-14T20:15', twoFactor: false, language: 'Armenian',
    metrics: studentMetrics(3, 81, 27),
    activity: [{ text: 'Enrolled in "SQL and Database Design"', time: '2026-10-14T21:03' }],
  },
  {
    id: 'p1', name: 'Anush Harutyunyan', email: 'anush.harutyunyan@learnspace.example', role: 'teacher', status: 'pending', courses: null,
    joinedAt: '2026-10-15', twoFactor: false, language: 'English',
    metrics: [{ label: 'Experience', value: '6 yrs' }, { label: 'Sample', value: '1 lesson' }, { label: 'Courses', value: '—' }],
    activity: [{ text: 'Applied for the teacher role', time: '2026-10-15T07:00' }],
    application: { subject: 'Mobile development with Flutter', appliedAt: '2026-10-15T07:00' },
  },
  {
    id: 's2', name: 'Tigran Melkonyan', email: 'tigran.melkonyan@learnspace.example', role: 'student', status: 'active', courses: 6,
    joinedAt: '2025-09-10', lastSeen: '2026-10-12T16:40', twoFactor: false, language: 'English',
    metrics: studentMetrics(6, 79, 58),
    activity: [{ text: 'Submitted "Query Collection"', time: '2026-10-14T18:27' }],
  },
  {
    id: 'x1', name: 'Davit Sargsyan', email: 'davit.sargsyan@learnspace.example', role: 'student', status: 'blocked', courses: 2,
    joinedAt: '2025-06-19', lastSeen: '2026-08-11T13:05', twoFactor: false, language: 'Armenian',
    metrics: studentMetrics(2, 54, 9),
    activity: [{ text: 'Account blocked for breaking the community rules', time: '2026-10-14T11:00' }],
  },
  {
    id: 'a1', name: ADMIN_NAME, email: ADMIN_USER.email, role: 'admin', status: 'active', courses: null,
    joinedAt: '2025-01-10', lastSeen: '2026-10-15T08:15', twoFactor: true, language: 'English',
    metrics: [{ label: 'Approvals', value: '14' }, { label: 'Actions', value: '63' }, { label: 'Reports', value: '3' }],
    activity: [{ text: 'Approved an update to "React: Building Modern Interfaces"', time: '2026-10-15T06:00' }],
  },
  {
    id: 'x2', name: 'Hovhannes Karapetyan', email: 'hovhannes.karapetyan@learnspace.example', role: 'student', status: 'active', courses: 1,
    joinedAt: '2026-10-13', lastSeen: '2026-10-15T11:02', twoFactor: false, language: 'Armenian',
    metrics: studentMetrics(1, 0, 3),
    activity: [{ text: 'Enrolled in "JavaScript Fundamentals"', time: '2026-10-13T19:20' }],
  },
  {
    id: 't6', name: 'Gayane Manukyan', email: 'gayane.manukyan@learnspace.example', role: 'teacher', status: 'active', courses: 3,
    joinedAt: '2025-04-27', lastSeen: '2026-10-14T15:00', twoFactor: true, language: 'English',
    metrics: teacherMetrics(3, '1 120', '4.4'),
    activity: [{ text: 'Sent "Advanced SQL Queries" for review', time: '2026-10-13T15:00' }],
  },
  {
    id: 't7', name: 'Naira Vardanyan', email: 'naira.vardanyan@learnspace.example', role: 'teacher', status: 'active', courses: 2,
    joinedAt: '2025-09-05', lastSeen: '2026-10-11T10:30', twoFactor: false, language: 'English',
    metrics: teacherMetrics(2, '960', '4.5'),
    activity: [{ text: 'Sent "English for Developers" for review', time: '2026-10-12T11:00' }],
  },
  {
    id: 't2', name: 'Lilit Grigoryan', email: 'lilit.grigoryan@learnspace.example', role: 'teacher', status: 'active', courses: 2,
    joinedAt: '2023-05-04', lastSeen: '2026-10-15T07:40', twoFactor: true, language: 'English',
    metrics: teacherMetrics(2, '3 737', '4.8'),
    activity: [{ text: 'Sent "UX Research Methods" for review', time: '2026-10-14T09:30' }],
  },
  {
    id: 't4', name: 'Narine Martirosyan', email: 'narine.martirosyan@learnspace.example', role: 'teacher', status: 'active', courses: 3,
    joinedAt: '2024-03-01', lastSeen: '2026-10-13T12:10', twoFactor: true, language: 'English',
    metrics: teacherMetrics(3, '8 134', '4.8'),
    activity: [{ text: 'Sent "Python: Data Visualization" for review', time: '2026-10-11T10:00' }],
  },
  {
    id: 's4', name: 'Hayk Vardanyan', email: 'hayk.vardanyan@learnspace.example', role: 'student', status: 'active', courses: 2,
    joinedAt: '2025-09-03', lastSeen: '2026-10-15T10:42', twoFactor: false, language: 'English',
    metrics: studentMetrics(2, 86, 31),
    activity: [{ text: 'Submitted "Component Library"', time: '2026-10-15T10:42' }],
  },
  {
    id: 's11', name: 'Anna Poghosyan', email: 'anna.poghosyan@learnspace.example', role: 'student', status: 'active', courses: 3,
    joinedAt: '2025-09-14', lastSeen: '2026-10-15T08:15', twoFactor: true, language: 'English',
    metrics: studentMetrics(3, 92, 36),
    activity: [{ text: 'Scored 92% on "pandas Basics"', time: '2026-10-15T08:15' }],
  },
  {
    id: 'p2', name: 'Vardan Babayan', email: 'vardan.babayan@learnspace.example', role: 'teacher', status: 'pending', courses: null,
    joinedAt: '2026-10-13', twoFactor: false, language: 'Armenian',
    metrics: [{ label: 'Experience', value: '9 yrs' }, { label: 'Sample', value: '2 lessons' }, { label: 'Courses', value: '—' }],
    activity: [{ text: 'Applied for the teacher role', time: '2026-10-13T16:00' }],
    application: { subject: 'Cybersecurity fundamentals', appliedAt: '2026-10-13T16:00' },
  },
  {
    id: 'a2', name: 'Aram Davtyan', email: 'aram.davtyan@learnspace.example', role: 'admin', status: 'active', courses: null,
    joinedAt: '2025-03-02', lastSeen: '2026-10-14T18:45', twoFactor: true, language: 'English',
    metrics: [{ label: 'Approvals', value: '9' }, { label: 'Actions', value: '41' }, { label: 'Reports', value: '1' }],
    activity: [{ text: 'Published "Introduction to Machine Learning" update', time: '2026-10-12T14:00' }],
  },
  {
    id: 's8', name: 'Narek Hovhannisyan', email: 'narek.hovhannisyan@learnspace.example', role: 'student', status: 'active', courses: 2,
    joinedAt: '2025-08-30', lastSeen: '2026-10-10T09:00', twoFactor: false, language: 'Armenian',
    metrics: studentMetrics(2, 74, 19),
    activity: [],
  },
  {
    id: 's14', name: 'Ruben Baghdasaryan', email: 'ruben.baghdasaryan@learnspace.example', role: 'student', status: 'blocked', courses: 1,
    joinedAt: '2025-08-18', lastSeen: '2026-09-20T22:10', twoFactor: false, language: 'English',
    metrics: studentMetrics(1, 61, 6),
    activity: [{ text: 'Account blocked: several accounts with the same payment card', time: '2026-09-21T10:00' }],
  },
];

/* ---------- Course review queue ---------- */

function checklist(o: { lessons: number; modules: number; quizzes: number; questions?: number; preview?: string; cover: boolean }): ReviewCheck[] {
  return [
    { label: 'Description and objectives', detail: 'Complete', ok: true },
    { label: 'Course outline', detail: `${o.lessons} lessons, ${o.modules} modules`, ok: o.lessons >= 3 },
    { label: 'Preview lesson', detail: o.preview ? `"${o.preview}"` : 'Not selected', ok: Boolean(o.preview) },
    { label: 'Quizzes', detail: o.quizzes ? `${o.quizzes} ${o.quizzes === 1 ? 'quiz' : 'quizzes'}, ${o.questions} questions` : 'No quizzes yet', ok: o.quizzes > 0 },
    { label: 'Cover image', detail: o.cover ? 'Uploaded' : 'Missing', ok: o.cover },
  ];
}

export const courseReviews: CourseReview[] = [
  {
    id: 'r1', title: 'Docker and Containers', teacher: 'Armen Sargsyan', category: 'programming', kind: 'new', lessons: 12, quizzes: 3,
    modules: ['Why containers', 'Images and Dockerfiles', 'Networking and volumes', 'Compose and deployment'],
    submittedAt: '2026-10-15T10:00', status: 'pending',
    description: 'Package, run and ship applications with Docker: images, containers, volumes, networks and Docker Compose.',
    checklist: checklist({ lessons: 12, modules: 4, quizzes: 3, questions: 36, preview: 'What is a container?', cover: false }),
  },
  {
    id: 'r2', title: 'UX Research Methods', teacher: 'Lilit Grigoryan', category: 'design', kind: 'new', lessons: 8, quizzes: 1,
    modules: ['Planning research', 'Interviews and usability tests', 'Synthesis and reporting'],
    submittedAt: '2026-10-14T09:30', status: 'pending',
    description: 'Plan studies, run interviews and usability tests, and turn findings into product decisions.',
    checklist: checklist({ lessons: 8, modules: 3, quizzes: 1, questions: 12, preview: 'Choosing the right method', cover: true }),
  },
  {
    id: 'r3', title: 'Advanced SQL Queries', teacher: 'Gayane Manukyan', category: 'data', kind: 'new', lessons: 10, quizzes: 2,
    modules: ['Window functions', 'Recursive queries', 'Query plans and indexes'],
    submittedAt: '2026-10-13T15:00', status: 'pending',
    description: 'Window functions, CTEs, recursive queries and reading query plans to make slow queries fast.',
    checklist: checklist({ lessons: 10, modules: 3, quizzes: 2, questions: 24, preview: 'Ranking with window functions', cover: true }),
  },
  {
    id: 'r4', title: 'English for Developers', teacher: 'Naira Vardanyan', category: 'languages', kind: 'new', lessons: 15, quizzes: 0,
    modules: ['Reading documentation', 'Writing issues and pull requests', 'Meetings and stand-ups', 'Technical interviews'],
    submittedAt: '2026-10-12T11:00', status: 'pending',
    description: 'The English developers use every day: documentation, code review comments, meetings and interviews.',
    checklist: checklist({ lessons: 15, modules: 4, quizzes: 0, preview: 'Reading an API reference', cover: true }),
  },
  {
    id: 'r5', title: 'Python: Data Visualization', teacher: 'Narine Martirosyan', category: 'data', kind: 'new', lessons: 9, quizzes: 2,
    modules: ['Matplotlib basics', 'Seaborn for statistics', 'Interactive charts with Plotly'],
    submittedAt: '2026-10-11T10:00', status: 'pending',
    description: 'Turn data into clear charts with Matplotlib, Seaborn and Plotly, and choose the right chart for each question.',
    checklist: checklist({ lessons: 9, modules: 3, quizzes: 2, questions: 20, preview: 'Anatomy of a chart', cover: true }),
  },
  {
    id: 'r6', title: 'React: Building Modern Interfaces', teacher: 'Armen Sargsyan', category: 'programming', kind: 'update', lessons: 18, quizzes: 3,
    modules: ['Components and JSX', 'State and effects', 'Routing', 'Forms'],
    submittedAt: '2026-10-14T16:00', status: 'published', decidedAt: '2026-10-15T06:00',
    description: 'A new module on forms and updated examples for React 18.',
    checklist: checklist({ lessons: 18, modules: 4, quizzes: 3, questions: 40, preview: 'Thinking in components', cover: true }),
  },
  {
    id: 'r7', title: 'Introduction to Machine Learning', teacher: 'Narine Martirosyan', category: 'ai', kind: 'update', lessons: 16, quizzes: 4,
    modules: ['Supervised learning', 'Model evaluation', 'Unsupervised learning'],
    submittedAt: '2026-10-11T12:00', status: 'published', decidedAt: '2026-10-12T14:00',
    description: 'Refreshed datasets and a new lesson on model evaluation.',
    checklist: checklist({ lessons: 16, modules: 3, quizzes: 4, questions: 48, preview: 'What is a model?', cover: true }),
  },
  {
    id: 'r8', title: 'JavaScript Fundamentals', teacher: 'Armen Sargsyan', category: 'programming', kind: 'update', lessons: 22, quizzes: 4,
    modules: ['Syntax and types', 'Functions', 'The DOM', 'Async JavaScript'],
    submittedAt: '2026-10-09T10:00', status: 'published', decidedAt: '2026-10-10T09:30',
    description: 'New exercises for the async module.',
    checklist: checklist({ lessons: 22, modules: 4, quizzes: 4, questions: 52, preview: 'Your first script', cover: true }),
  },
  {
    id: 'r9', title: 'Interface Design in Figma', teacher: 'Lilit Grigoryan', category: 'design', kind: 'update', lessons: 11, quizzes: 1,
    modules: ['Frames and layout', 'Components and variants', 'Prototyping'],
    submittedAt: '2026-10-08T12:00', status: 'returned', decidedAt: '2026-10-09T10:00',
    description: 'Updated for the latest Figma interface.',
    comment: 'Please add captions to the three new video lessons.',
    checklist: checklist({ lessons: 11, modules: 3, quizzes: 1, questions: 10, preview: 'A tour of Figma', cover: true }),
  },
  {
    id: 'r10', title: 'Statistics with R', teacher: 'Davit Petrosyan', category: 'math', kind: 'new', lessons: 9, quizzes: 2,
    modules: ['R basics', 'Describing data', 'Hypothesis tests'],
    submittedAt: '2026-10-06T09:00', status: 'returned', decidedAt: '2026-10-07T15:00',
    description: 'Descriptive statistics and hypothesis testing with R.',
    comment: 'Two lessons in "Hypothesis tests" are still empty.',
    checklist: checklist({ lessons: 9, modules: 3, quizzes: 2, questions: 18, preview: 'Installing R', cover: true }),
  },
  {
    id: 'r11', title: 'Business English', teacher: 'Gor Avetisyan', category: 'languages', kind: 'new', lessons: 12, quizzes: 2,
    modules: ['Emails', 'Presentations', 'Negotiation'],
    submittedAt: '2026-10-03T14:00', status: 'returned', decidedAt: '2026-10-05T11:00',
    description: 'Write clear emails, present with confidence and negotiate in English.',
    comment: 'Quiz 2 has no correct answers marked.',
    checklist: checklist({ lessons: 12, modules: 3, quizzes: 2, questions: 16, preview: 'Subject lines that work', cover: false }),
  },
  {
    id: 'r12', title: 'Day Trading Basics', teacher: 'Gor Avetisyan', category: 'business', kind: 'new', lessons: 6, quizzes: 0,
    modules: ['Markets', 'Strategies'],
    submittedAt: '2026-10-02T10:00', status: 'rejected', decidedAt: '2026-10-03T09:00',
    description: 'Short-term trading strategies.',
    comment: 'Gives personal financial advice, which the course guidelines do not allow.',
    checklist: checklist({ lessons: 6, modules: 2, quizzes: 0, cover: true }),
  },
  {
    id: 'r13', title: 'Photoshop Shortcuts', teacher: 'Lilit Grigoryan', category: 'design', kind: 'new', lessons: 2, quizzes: 0,
    modules: ['Shortcuts'],
    submittedAt: '2026-09-29T10:00', status: 'rejected', decidedAt: '2026-09-30T12:00',
    description: 'Keyboard shortcuts for faster editing.',
    comment: 'Too short for a course. Consider adding it as a lesson to "Interface Design in Figma".',
    checklist: checklist({ lessons: 2, modules: 1, quizzes: 0, cover: true }),
  },
];

/* ---------- Activity log ---------- */

export const adminEvents: AdminEvent[] = [
  { id: 'ev1', actor: 'Armen Sargsyan', text: 'sent "Docker and Containers" for review', time: '2026-10-15T10:00' },
  { id: 'ev2', actor: 'Anush Harutyunyan', text: 'applied for the teacher role', time: '2026-10-15T07:00' },
  { id: 'ev3', actor: ADMIN_NAME, text: 'approved an update to "React: Building Modern Interfaces"', time: '2026-10-15T06:00' },
  { id: 'ev4', actor: 'System', text: '48 new sign-ups today', time: '2026-10-15T04:00', system: true },
  { id: 'ev5', actor: 'Davit Sargsyan', text: 'was blocked for breaking the community rules', time: '2026-10-14T11:00' },
  { id: 'ev6', actor: 'Lilit Grigoryan', text: 'sent "UX Research Methods" for review', time: '2026-10-14T09:30' },
  { id: 'ev7', actor: 'Gayane Manukyan', text: 'sent "Advanced SQL Queries" for review', time: '2026-10-13T15:00' },
  { id: 'ev8', actor: 'Aram Davtyan', text: 'published an update to "Introduction to Machine Learning"', time: '2026-10-12T14:00' },
];

export const adminNotifications: Notification[] = [
  { id: 'an1', role: 'admin', title: 'New course for review', text: 'Armen Sargsyan sent "Docker and Containers" for review.', time: '2026-10-15T10:00', unread: true, to: '/admin/courses?review=r1' },
  { id: 'an2', role: 'admin', title: 'Teacher application', text: 'Anush Harutyunyan applied to teach Flutter.', time: '2026-10-15T07:00', unread: true, to: '/admin/users?user=p1' },
  { id: 'an3', role: 'admin', title: 'Weekly report ready', text: 'The semester summary for Oct 13 is ready to download.', time: '2026-10-13T08:00', unread: false, to: '/admin/reports' },
];

/* ---------- Categories ---------- */

export const platformCategories: PlatformCategory[] = categories.map((c) => ({
  id: c.id,
  name: c.name,
  description: c.description,
  courseCount: c.courseCount,
  students: courses.filter((x) => x.category === c.id).reduce((n, x) => n + x.enrolled, 0),
}));

/* ---------- Charts ---------- */

/** Weekly sign-ups for the last 12 weeks; the last bar is the current week. */
const WEEKLY_SIGNUPS = [180, 210, 195, 240, 262, 230, 281, 310, 296, 341, 322, 312];

export const weeklySignups: ActivityPoint[] = WEEKLY_SIGNUPS.map((value, i) => {
  const monday = new Date('2026-10-12T12:00');
  monday.setDate(monday.getDate() - 7 * (WEEKLY_SIGNUPS.length - 1 - i));
  return { label: formatShortDate(monday), value };
});

export const monthlySignups: ActivityPoint[] = [
  ['Nov', 640], ['Dec', 520], ['Jan', 1180], ['Feb', 940], ['Mar', 780], ['Apr', 700],
  ['May', 690], ['Jun', 610], ['Jul', 820], ['Aug', 1090], ['Sep', 1320], ['Oct', 650],
].map(([label, value]) => ({ label: String(label), value: Number(value) }));

/** Illustrative completion rates; the four teacher courses reuse the teacher analytics. */
const COMPLETION: Record<string, number> = {
  ...Object.fromEntries(coursePerformance.map((p) => [p.courseId, p.completionRate])),
  ux: 70, figma: 63, ml: 41, 'deep-learning': 33, 'ai-tools': 64, 'linear-algebra': 44, calculus: 39,
  statistics: 42, 'academic-english': 38, physics: 36, 'project-management': 55,
};

export function courseCompletion(courseId: string): number {
  return COMPLETION[courseId] ?? 0;
}

/** Published catalog courses with their completion rate, most students first. */
export function rankedCourses(category: CategoryId | 'all' = 'all') {
  return courses
    .filter((c) => c.status === 'published' && (category === 'all' || c.category === category))
    .map((c) => ({ course: c, completion: courseCompletion(c.id) }))
    .sort((a, b) => b.course.enrolled - a.course.enrolled);
}

/** Student-weighted completion per category. */
export function completionByCategory() {
  return categories
    .map((cat) => {
      const list = rankedCourses(cat.id);
      const students = list.reduce((n, r) => n + r.course.enrolled, 0);
      const completion = students ? Math.round(list.reduce((n, r) => n + r.course.enrolled * r.completion, 0) / students) : 0;
      return { id: cat.id, name: cat.name, students, completion };
    })
    .filter((c) => c.students > 0)
    .sort((a, b) => b.completion - a.completion);
}

export const TEACHER_NAMES: Record<string, string> = {
  t1: 'Armen Sargsyan',
  t2: 'Lilit Grigoryan',
  t3: 'Davit Petrosyan',
  t4: 'Narine Martirosyan',
  t5: 'Gor Avetisyan',
};

/* ---------- Reports ---------- */

export type ReportPeriod = '7d' | '30d' | 'semester' | 'year';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function daysBack(n: number): Date {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  return d;
}

function dailyActive(days: number, seed: number): ActivityPoint[] {
  const rand = seeded(seed);
  return Array.from({ length: days }, (_, i) => {
    const d = daysBack(days - 1 - i);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const trend = 1010 + (i / days) * 240;
    return { label: formatShortDate(d), value: Math.round(trend * (weekend ? 0.8 : 1) + (rand() - 0.5) * 130) };
  });
}

export const REPORTS: Record<ReportPeriod, {
  label: string;
  range: string;
  signups: number; signupsDelta: number;
  completion: number; completionDelta: number;
  onTime: number; onTimeDelta: number;
  quizAvg: number; attempts: number;
  active: ActivityPoint[];
  activeCaption: string;
}> = {
  '7d': {
    label: '7 days', range: 'Oct 9 – Oct 15', signups: 612, signupsDelta: 5, completion: 51, completionDelta: 1, onTime: 84, onTimeDelta: 2, quizAvg: 79, attempts: 4310,
    active: dailyActive(7, 3), activeCaption: 'Last 7 days, daily',
  },
  '30d': {
    label: '30 days', range: 'Sep 16 – Oct 15', signups: 1296, signupsDelta: 12, completion: 52, completionDelta: 4, onTime: 82, onTimeDelta: 3, quizAvg: 78, attempts: 18420,
    active: dailyActive(30, 11), activeCaption: 'Last 30 days, daily',
  },
  semester: {
    label: 'Semester', range: 'Sep 1 – Oct 15', signups: 2591, signupsDelta: 9, completion: 49, completionDelta: 2, onTime: 80, onTimeDelta: 1, quizAvg: 77, attempts: 41870,
    active: [962, 1018, 1074, 1101, 1093, 1150, 1188].map((value, i) => ({ label: formatShortDate(daysBack(42 - i * 7)), value })),
    activeCaption: 'Since Sep 1, weekly average',
  },
  year: {
    label: 'Year', range: 'Oct 16, 2025 – Oct 15, 2026', signups: 10940, signupsDelta: 18, completion: 47, completionDelta: 6, onTime: 79, onTimeDelta: 4, quizAvg: 76, attempts: 128400,
    active: [812, 780, 1015, 990, 941, 905, 860, 702, 735, 884, 1112, 1176].map((value, i) => ({ label: monthlySignups[i].label, value })),
    activeCaption: 'Last 12 months, monthly average',
  },
};

/** Activity by weekday (rows, Mon–Sun) and two-hour slot (columns, 9:00–23:00), 0 = quiet, 4 = busiest. */
export const ACTIVITY_HOURS = [9, 11, 13, 15, 17, 19, 21, 23];
export const ACTIVITY_HEAT: number[][] = [
  [1, 2, 2, 1, 2, 3, 3, 2],
  [1, 2, 2, 2, 2, 3, 3, 2],
  [1, 2, 3, 2, 3, 4, 4, 3],
  [1, 2, 2, 2, 2, 3, 3, 2],
  [1, 1, 2, 1, 1, 2, 2, 1],
  [0, 1, 1, 1, 1, 1, 2, 1],
  [0, 1, 1, 1, 1, 2, 3, 2],
];

export const savedReports = [
  { id: 'sr1', title: 'Semester summary', format: 'PDF', size: '12 pages', created: '2026-10-13' },
  { id: 'sr2', title: 'Teacher activity', format: 'CSV', size: '176 rows', created: '2026-10-08' },
  { id: 'sr3', title: 'Student progress', format: 'XLSX', size: '7 512 rows', created: '2026-10-01' },
];
