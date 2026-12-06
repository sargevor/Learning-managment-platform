/** Demo student views. Thin wrappers over the shared records in lib/lms.js. */
import { assignments, assignmentStatus, courseGrade, getSubmission, studentCourseIds, studentQuizzes } from '../lib/lms';
import { getCourse } from './courses';

export function getStudentAssignments() {
  const ids = studentCourseIds();
  return assignments
    .filter((a) => ids.includes(a.courseId))
    .map((a) => ({ assignment: a, course: getCourse(a.courseId), submission: getSubmission(a.id), status: assignmentStatus(a) }))
    .sort((a, b) => a.assignment.dueDate.localeCompare(b.assignment.dueDate));
}

export function getStudentQuizzes() {
  return studentQuizzes();
}

/** Graded and pending items in every course, newest first (percent -1 = no score yet). */
export function getGradeRows() {
  const rows = [];
  for (const cid of studentCourseIds()) {
    const course = getCourse(cid);
    for (const i of courseGrade(cid).items) {
      if (i.state === 'graded') {
        rows.push({ id: i.id, kind: i.kind, title: i.title, course, score: i.score, max: i.max, percent: i.percent, date: i.date ?? i.due, feedback: i.feedback, status: i.kind === 'quiz' ? (i.passed ? 'passed' : 'failed') : 'graded', to: i.to });
      } else if (i.state === 'pending') {
        rows.push({ id: i.id, kind: i.kind, title: i.title, course, score: 0, max: i.max, percent: -1, date: i.date ?? i.due, status: 'submitted', to: i.to });
      }
    }
  }
  return rows.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export function scoreTone(p) {
  return p >= 85 ? 'good' : p >= 65 ? 'mid' : 'low';
}
