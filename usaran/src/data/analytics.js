import { WEEKDAYS_SHORT } from '../lib/format';

/* ---------- Demo student activity ---------- */

/**
 * Minutes the demo student studied this week (Mon–Sun), per course. A teacher
 * only sees the minutes spent in their own courses.
 */
export const studentCourseMinutes = {
  react: [25, 40, 15, 50, 30, 10, 0],
  ux: [10, 25, 0, 30, 15, 15, 0],
  ml: [10, 15, 15, 15, 15, 0, 0],
};

/** All courses together: 45, 80, 30, 95, 60, 25, 0. */
export const studentWeeklyMinutes = WEEKDAYS_SHORT.map((label, i) => ({
  label,
  value: Object.values(studentCourseMinutes).reduce((n, days) => n + days[i], 0),
}));

export const studentWeeklyTrend = [
  ['Jul 28', 180], ['Aug 4', 240], ['Aug 11', 210], ['Aug 18', 300], ['Aug 25', 150], ['Sep 1', 120],
  ['Sep 8', 260], ['Sep 15', 310], ['Sep 22', 280], ['Sep 29', 345], ['Oct 6', 290], ['Oct 13', 335],
].map(([label, value]) => ({ label: String(label), value: Number(value) }));

/**
 * Activity counted in actions instead of time: lessons finished, quizzes taken and
 * tasks handed in. Illustrative: one action for roughly every 15 study minutes.
 */
export const minutesToActions = (min) => Math.round(min / 15);

/** Actions per day this week (Mon..Sun). */
export const studentWeeklyActions = studentWeeklyMinutes.map((p) => ({ label: p.label, value: minutesToActions(p.value) }));

/** Actions per week over the last 12 weeks. */
export const studentActionTrend = studentWeeklyTrend.map((p) => ({ label: p.label, value: minutesToActions(p.value) }));

export const studentScoreTrend = [
  ['Jul', 84], ['Aug', 90], ['Sep', 86], ['Oct', 88],
].map(([label, value]) => ({ label: String(label), value: Number(value) }));

/* ---------- Teacher analytics (illustrative) ---------- */

export const coursePerformance = [
  { courseId: 'react', enrolled: 1284, completionRate: 46, avgAssignment: 84, avgQuiz: 79, activeLast7: 412 },
  { courseId: 'js', enrolled: 3410, completionRate: 71, avgAssignment: 88, avgQuiz: 85, activeLast7: 690 },
  { courseId: 'python-data', enrolled: 1976, completionRate: 58, avgAssignment: 81, avgQuiz: 77, activeLast7: 388 },
  { courseId: 'sql', enrolled: 842, completionRate: 34, avgAssignment: 76, avgQuiz: 72, activeLast7: 205 },
];

export const enrollmentTrend = {
  react: [62, 78, 91, 104, 118, 133, 150, 171, 160, 182, 196, 214],
  js: [210, 228, 240, 236, 262, 280, 301, 318, 296, 330, 352, 371],
  'python-data': [120, 131, 140, 152, 149, 163, 177, 180, 192, 201, 210, 224],
  sql: [30, 38, 41, 55, 60, 64, 71, 80, 86, 92, 101, 118],
};

export const trendLabels = ['Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];

export const teacherWeeklyActivity = [312, 405, 388, 451, 397, 210, 164].map((value, i) => ({ label: WEEKDAYS_SHORT[i], value }));

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const teacherCourseIds = ['react', 'js', 'python-data', 'sql'];

/** Published courses of the other teachers (Lilit, Davit, Narine, Gor). */
const otherCourseIds = ['ux', 'figma', 'ml', 'deep-learning', 'ai-tools', 'linear-algebra', 'calculus', 'statistics', 'physics', 'academic-english', 'project-management'];

function buildRecords() {
  const rand = seeded(42);
  const fixed = {
    userId: 's1',
    courseIds: ['react', 'js', 'python-data'],
    progress: 82,
    avgScore: 90,
    assignmentsDone: 6,
    assignmentsTotal: 7,
    quizAvg: 87,
    lastActive: '2026-10-15T09:40',
    status: 'active',
    weeklyMinutes: [45, 80, 30, 95, 60, 25, 0],
  };
  const list = [fixed];
  for (let i = 2; i <= 14; i++) {
    const nCourses = 1 + Math.floor(rand() * 3);
    const courseIds = [...teacherCourseIds].sort(() => rand() - 0.5).slice(0, nCourses);
    const progress = Math.round(8 + rand() * 90);
    const avgScore = Math.round(58 + rand() * 40);
    const total = 2 + nCourses * 2;
    const done = Math.min(total, Math.round(total * (progress / 100) + rand()));
    const daysAgo = Math.floor(rand() * 20);
    const status = daysAgo > 12 ? 'inactive' : avgScore < 68 || progress < 20 ? 'at-risk' : 'active';
    const last = new Date('2026-10-15T12:00');
    last.setDate(last.getDate() - daysAgo);
    last.setHours(8 + Math.floor(rand() * 13));
    list.push({
      userId: `s${i}`,
      courseIds,
      progress,
      avgScore,
      assignmentsDone: done,
      assignmentsTotal: total,
      quizAvg: Math.round(55 + rand() * 42),
      lastActive: last.toISOString().slice(0, 16),
      status,
      weeklyMinutes: Array.from({ length: 7 }, () => (status === 'inactive' ? Math.round(rand() * 10) : Math.round(rand() * 110))),
    });
  }
  // Most class students also take courses with other teachers. A separate
  // random stream keeps the figures above unchanged.
  const rand2 = seeded(7);
  for (const rec of list.slice(1)) {
    const n = Math.floor(rand2() * 3);
    const extra = [...otherCourseIds].sort(() => rand2() - 0.5).slice(0, n);
    rec.courseIds = [...rec.courseIds, ...extra];
  }
  return list;
}

export const studentRecords = buildRecords();

export function getStudentRecord(id) {
  return studentRecords.find((r) => r.userId === id);
}

export const recentActivity = [
  { id: 'e1', studentId: 's4', kind: 'submission', text: 'submitted “Component Library”', courseId: 'react', time: '2026-10-15T10:42' },
  { id: 'e2', studentId: 's1', kind: 'lesson', text: 'finished “Lists and the key Attribute”', courseId: 'react', time: '2026-10-15T09:40' },
  { id: 'e3', studentId: 's11', kind: 'quiz', text: 'took “pandas Fundamentals”: 92%', courseId: 'python-data', time: '2026-10-15T08:15' },
  { id: 'e4', studentId: 's7', kind: 'enroll', text: 'enrolled', courseId: 'sql', time: '2026-10-14T21:03' },
  { id: 'e5', studentId: 's2', kind: 'submission', text: 'submitted “Query Collection”', courseId: 'sql', time: '2026-10-14T18:27' },
  { id: 'e6', studentId: 's12', kind: 'quiz', text: 'took “React Core Concepts”: 75%', courseId: 'react', time: '2026-10-14T16:50' },
];

/* ---------- Notifications ---------- */

export const notifications = [
  { id: 'n1', role: 'student', title: 'Deadline soon', text: '“Linear Regression Model” is due in 2 days.', time: '2026-10-15T08:00', unread: true, to: '/student/assignments/a-ml-regression' },
  { id: 'n2', role: 'student', title: 'New grade', text: 'Lilit Grigoryan graded “Interview Analysis”.', time: '2026-10-03T11:00', unread: true, to: '/student/grades' },
  { id: 'n3', role: 'student', title: 'New quiz', text: '“React Core Concepts” is open in React.', time: '2026-10-12T10:00', unread: false, to: '/student/quizzes/q-react-basics' },
  { id: 'n4', role: 'teacher', teacherId: 't1', title: '5 new submissions', text: '“Component Library” is waiting for grading.', time: '2026-10-15T10:42', unread: true, to: '/teacher/grading' },
  { id: 'n5', role: 'teacher', teacherId: 't1', title: 'Activity drop', text: '3 students inactive for 12+ days.', time: '2026-10-14T09:00', unread: true, to: '/teacher/students' },
  { id: 'n6', role: 'teacher', teacherId: 't1', title: 'Draft course', text: '“Algorithms and Data Structures” is not published yet.', time: '2026-10-11T15:20', unread: false, to: '/teacher/courses/algorithms' },
];
