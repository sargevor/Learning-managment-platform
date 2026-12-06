/** Teacher views. Thin wrappers over the shared records in lib/lms.js. */
import { courses, getCourse } from './courses';
import { assignments } from './assignments';
import { allQuizzes, attemptScore, allAttempts, currentTeacherId, enrolledStudentIds, studentRecord, submissionRows, teacherCourseIds } from '../lib/lms';

/** Courses of the signed-in teacher (drafts included). */
export function getTeacherCourses() {
  const id = currentTeacherId();
  return courses.filter((c) => c.teacherId === id);
}

/** Assignments in the signed-in teacher's courses. */
export function getTeacherAssignments() {
  const mine = teacherCourseIds();
  return assignments.filter((a) => mine.includes(a.courseId));
}

/** Live list (includes quizzes created or edited in the browser). */
export function getTeacherQuizzes() {
  const mine = teacherCourseIds();
  return allQuizzes().filter((q) => mine.includes(q.courseId));
}

export function teacherSubmissionRows() {
  return submissionRows();
}

export function studentsInCourse(courseId) {
  return enrolledStudentIds(courseId).map((id) => studentRecord(id)).filter(Boolean);
}

const SHORT_TITLES = { react: 'React', js: 'JavaScript', 'python-data': 'Python', sql: 'SQL', algorithms: 'Algorithms' };

/** Compact course label for chart axes and legends. */
export function shortTitle(courseId) {
  return SHORT_TITLES[courseId] ?? getCourse(courseId)?.title ?? courseId;
}

/** Attempt summary from recorded attempts (best attempt per student). */
export function quizResultSummary(q) {
  const list = allAttempts().filter((a) => a.quizId === q.id).map((a) => ({ a, ...attemptScore(a) }));
  const graded = list.filter((x) => !x.pending);
  const byStudent = new Map();
  for (const x of graded) if (!byStudent.has(x.a.studentId) || byStudent.get(x.a.studentId).percent < x.percent) byStudent.set(x.a.studentId, x);
  const best = [...byStudent.values()];
  const avg = best.length ? Math.round(best.reduce((n, x) => n + x.percent, 0) / best.length) : 0;
  const passRate = best.length ? Math.round((best.filter((x) => x.percent >= q.passPercent).length / best.length) * 100) : 0;
  return { attempts: list.length, students: byStudent.size, avg, passRate, pending: list.filter((x) => x.pending).length };
}

