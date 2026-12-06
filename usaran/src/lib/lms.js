/*
  One source of truth for the teacher and student views.

  Mock data in src/data is the seed; everything the user does in the browser
  lives in the shared store (src/lib/store.js). Every number shown on a teacher
  page and the matching student page comes from the functions in this file, so
  the two can never disagree. See TEACHER_CHANGE_DECISIONS_EN.md.

  In a component, call `useLms()` once at the top so the page re-renders when
  the store changes, then call any function below during render.
*/

import { getState, newId, update, useStoreVersion } from './store';
import { TODAY, percent } from './format';
import { allLessons, courses, findLesson, getCourse } from '../data/courses';
import { assignments as seedAssignments, submissions as seedSubmissions } from '../data/assignments';
import { quizzes as seedQuizzes, quizAttempts as seedAttempts } from '../data/quizzes';
import { studentEnrollments } from '../data/enrollments';
import { studentCourseMinutes, studentRecords as seedRecords } from '../data/analytics';
import { DEMO_STUDENT_ID, DEMO_TEACHER_ID, fullName, getUser, teachers } from '../data/users';

export { DEMO_STUDENT_ID, DEMO_TEACHER_ID };

/** Subscribe the calling component to every shared change. */
export function useLms() {
  return useStoreVersion();
}

const S = () => getState();

/* ======================================================================
   The signed-in teacher. Every teacher page shows only this teacher's
   courses and, for each student, only what happens in those courses.
   ====================================================================== */

export function currentTeacherId() {
  const id = S().teacherId;
  return teachers.some((t) => t.id === id) ? id : DEMO_TEACHER_ID;
}

export function setCurrentTeacher(id) {
  update('teacherId', () => id);
}

/** All courses the teacher owns (drafts included). */
export function teacherCourseIds(teacherId = currentTeacherId()) {
  return courses.filter((c) => c.teacherId === teacherId).map((c) => c.id);
}

/** The course an assignment or quiz conversation belongs to. */
function threadCourseId(t) {
  return t.kind === 'assignment' ? getAssignment(t.itemId)?.courseId : getQuiz(t.itemId)?.courseId;
}

/* ======================================================================
   Time. The demo runs on a fixed "today" (lib/format TODAY); new events are
   stamped with that date plus the time elapsed since the page loaded, so
   they sort after the seed data and in the order they happened.
   ====================================================================== */

const LOADED_AT = Date.now();
const pad = (n) => String(n).padStart(2, '0');

export function toStamp(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function nowDate() {
  return new Date(TODAY.getTime() + (Date.now() - LOADED_AT));
}

/** 'YYYY-MM-DDTHH:mm' in local time for the demo clock. */
export function nowStamp() {
  return toStamp(nowDate());
}

const isPast = (stamp) => new Date(stamp).getTime() < nowDate().getTime();

/* ======================================================================
   Seeded randomness for the class sample (stable between reloads).
   ====================================================================== */

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function hash(str) {
  let h = 7;
  for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 100000;
  return h;
}

/* ======================================================================
   Lesson ↔ assignment / quiz links (S2). The teacher's content editor writes
   to the store; this seed matches the lessons that already exist.
   ====================================================================== */

const LESSON_LINKS = {
  'react-m1-l5': 'q-react-basics',
  'react-m2-l5': 'a-react-components',
  'react-m3-l5': 'a-react-forms',
  'react-m4-l4': 'a-react-router',
  'js-m2-l3': 'q-js-types',
  'js-m3-l3': 'a-js-dom',
  'js-m4-l3': 'q-js-async',
  'js-m4-l4': 'a-js-async',
  'python-data-m2-l3': 'q-pandas',
  'python-data-m2-l4': 'a-py-cleaning',
  'python-data-m3-l3': 'a-py-viz',
  'sql-m2-l3': 'a-sql-queries',
  'ux-m2-l3': 'a-ux-interviews',
  'ux-m3-l2': 'a-ux-journey',
  'ux-m3-l3': 'q-ux-usability',
  'ml-m1-l3': 'q-ml-terms',
  'ml-m2-l3': 'a-ml-prep',
  'ml-m3-l3': 'a-ml-regression',
  'linear-algebra-m1-l3': 'q-linalg-vectors',
};

/** Raw link id for a lesson ('' or undefined when none). */
export function lessonLinkId(lessonId) {
  const edits = S().lessonLinks;
  return lessonId in edits ? edits[lessonId] : LESSON_LINKS[lessonId];
}

/**
 * The assignment or quiz a lesson opens, or undefined when the link is
 * missing or points at something that no longer exists in the lesson's course.
 */
export function lessonTarget(lesson) {
  const id = lessonLinkId(lesson.id);
  if (!id) return undefined;
  const found = findLesson(lesson.id);
  const courseId = found?.course.id;
  if (lesson.type === 'assignment') {
    const a = getAssignment(id);
    return a && (!courseId || a.courseId === courseId) ? { kind: 'assignment', item: a } : undefined;
  }
  if (lesson.type === 'quiz') {
    const q = getQuiz(id);
    return q && (!courseId || q.courseId === courseId) ? { kind: 'quiz', item: q } : undefined;
  }
  return undefined;
}

/** Called by the teacher's content editor when a lesson's linked item changes. */
export function setLessonLink(lessonId, refId) {
  update('lessonLinks', (m) => ({ ...m, [lessonId]: refId ?? '' }));
}

/* ======================================================================
   Assignments, deadlines and extensions (T8)
   ====================================================================== */

export const assignments = seedAssignments;

export function getAssignment(id) {
  return seedAssignments.find((a) => a.id === id);
}

export function extensionFor(assignmentId, studentId) {
  return S().extensions[assignmentId]?.[studentId];
}

/** Give one student a new deadline; pass null to remove the extension. */
export function setExtension(assignmentId, studentId, stamp) {
  update('extensions', (m) => {
    const forA = { ...(m[assignmentId] ?? {}) };
    if (stamp) forA[studentId] = stamp;
    else delete forA[studentId];
    return { ...m, [assignmentId]: forA };
  });
}

/** The deadline that applies to this student (extension or the class deadline). */
export function dueFor(assignment, studentId = DEMO_STUDENT_ID) {
  return extensionFor(assignment.id, studentId) ?? assignment.dueDate;
}

/* ======================================================================
   Submissions, grades, returns and versions (T4, S8)

   The effective submission = mock submission + this run's changes
   (student submits, teacher returns) + the published grade in localStorage.
   ====================================================================== */

const subId = (assignmentId, studentId) => `sub-${studentId}-${assignmentId}`;

function seedVersions(b) {
  if (!b?.submittedAt) return [];
  return [{ n: 1, answer: b.answer, attachments: b.attachments, submittedAt: b.submittedAt, score: b.score, feedback: b.feedback, gradedAt: b.gradedAt }];
}

function effective(base, override) {
  const b = base ?? {};
  const o = override ?? {};
  const assignmentId = b.assignmentId ?? o.assignmentId;
  const studentId = b.studentId ?? o.studentId;
  const id = b.id ?? o.id;
  const versions = o.versions ?? seedVersions(base);
  const sub = {
    id,
    assignmentId,
    studentId,
    status: o.status ?? b.status ?? 'draft',
    answer: o.answer ?? b.answer ?? '',
    attachments: o.attachments ?? b.attachments ?? [],
    submittedAt: o.submittedAt ?? b.submittedAt,
    score: o.status ? o.score : b.score,
    feedback: o.status ? o.feedback : b.feedback,
    gradedAt: o.status ? o.gradedAt : b.gradedAt,
    returnNote: o.returnNote,
    returnedAt: o.returnedAt,
    versions,
  };
  const g = S().grades[id];
  if (g && sub.status !== 'returned' && (g.version ?? 1) >= versions.length) {
    /* A published grade means the work was handed in. After a reload this
       run's copy of the submission is gone, so restore it from the grade's snapshot. */
    if (!sub.submittedAt || sub.status === 'draft') {
      sub.answer = g.answer ?? sub.answer;
      sub.attachments = g.attachments ?? sub.attachments;
      sub.submittedAt = g.submittedAt;
      if (!sub.versions.length && g.submittedAt) sub.versions = [{ n: 1, answer: sub.answer, attachments: sub.attachments, submittedAt: g.submittedAt }];
    }
    if (sub.versions.length) sub.versions = sub.versions.map((v, i) => (i === sub.versions.length - 1 ? { ...v, score: g.score, feedback: g.feedback, gradedAt: g.gradedAt } : v));
    sub.status = 'graded';
    sub.score = g.score;
    sub.feedback = g.feedback;
    sub.gradedAt = g.gradedAt;
  }
  const a = getAssignment(assignmentId);
  sub.late = Boolean(a && sub.submittedAt && sub.submittedAt > dueFor(a, studentId));
  sub.draftGrade = S().gradeDrafts[id];
  return sub;
}

/** Every submission (seed + created in this run), with changes applied. */
export function allSubmissions() {
  const overrides = S().submissions;
  const list = seedSubmissions.map((b) => effective(b, overrides[b.id]));
  for (const [id, o] of Object.entries(overrides)) {
    if (!seedSubmissions.some((b) => b.id === id)) list.push(effective(undefined, { ...o, id }));
  }
  /* Graded work created in an earlier run: only the saved grade is left. */
  for (const [id, g] of Object.entries(S().grades)) {
    if (g.assignmentId && !seedSubmissions.some((b) => b.id === id) && !(id in overrides)) list.push(effective(undefined, { id, assignmentId: g.assignmentId, studentId: g.studentId }));
  }
  return list;
}

export function getSubmission(assignmentId, studentId = DEMO_STUDENT_ID) {
  const id = subId(assignmentId, studentId);
  const base = seedSubmissions.find((s) => s.assignmentId === assignmentId && s.studentId === studentId);
  const o = S().submissions[base?.id ?? id];
  if (!base && !o) {
    const g = S().grades[id];
    return g?.assignmentId ? effective(undefined, { id, assignmentId, studentId }) : undefined;
  }
  return effective(base, o ? { ...o, id: base?.id ?? id } : undefined);
}

export function getSubmissionById(id) {
  return allSubmissions().find((s) => s.id === id);
}

/**
 * Student-facing status of an assignment:
 * 'not-started' | 'draft' | 'submitted' | 'graded' | 'returned' | 'overdue'.
 */
export function assignmentStatus(assignment, studentId = DEMO_STUDENT_ID) {
  const sub = getSubmission(assignment.id, studentId);
  if (sub?.status === 'graded') return 'graded';
  if (sub?.status === 'submitted') return 'submitted';
  if (sub?.status === 'returned') return 'returned';
  if (isPast(dueFor(assignment, studentId))) return 'overdue';
  if (sub?.status === 'draft') return 'draft';
  return 'not-started';
}

function patchSubmission(assignmentId, studentId, fn) {
  const base = seedSubmissions.find((s) => s.assignmentId === assignmentId && s.studentId === studentId);
  const id = base?.id ?? subId(assignmentId, studentId);
  update('submissions', (m) => {
    const cur = getSubmission(assignmentId, studentId);
    const o = m[id] ?? { id, assignmentId, studentId };
    return { ...m, [id]: { ...o, ...fn(cur, o) } };
  });
  return id;
}

export function saveDraft(assignmentId, { answer, attachments }) {
  return patchSubmission(assignmentId, DEMO_STUDENT_ID, (cur) => ({
    status: cur?.status === 'returned' ? 'returned' : 'draft',
    answer,
    attachments,
    versions: cur?.versions ?? [],
  }));
}

/** Hand in work: adds a new version and puts it in the teacher's queue. */
export function submitWork(assignmentId, { answer, attachments }) {
  const at = nowStamp();
  return patchSubmission(assignmentId, DEMO_STUDENT_ID, (cur) => {
    const versions = cur?.versions ?? [];
    return {
      status: 'submitted',
      answer,
      attachments,
      submittedAt: at,
      score: undefined,
      feedback: undefined,
      gradedAt: undefined,
      returnNote: undefined,
      versions: [...versions, { n: versions.length + 1, answer, attachments, submittedAt: at }],
    };
  });
}

/** Take back a submission that is not graded yet. */
export function withdrawWork(assignmentId) {
  return patchSubmission(assignmentId, DEMO_STUDENT_ID, (cur) => ({
    status: 'draft',
    versions: (cur?.versions ?? []).slice(0, -1),
    submittedAt: cur?.versions?.length > 1 ? cur.versions[cur.versions.length - 2].submittedAt : undefined,
  }));
}

/** Teacher: keep a grade without publishing it (this run only). */
export function saveGradeDraft(submissionId, { score, feedback }) {
  update('gradeDrafts', (m) => ({ ...m, [submissionId]: { score, feedback } }));
}

/** Teacher: publish a grade. Saved to localStorage under the submission id (T4). */
export function publishGrade(submissionId, { score, feedback }) {
  const sub = getSubmissionById(submissionId);
  const version = Math.max(1, sub?.versions.length ?? 1);
  const gradedAt = nowStamp();
  const snapshot = sub ? { assignmentId: sub.assignmentId, studentId: sub.studentId, submittedAt: sub.submittedAt, answer: sub.answer, attachments: sub.attachments } : {};
  update('grades', (m) => ({ ...m, [submissionId]: { score, feedback, gradedAt, version, ...snapshot } }));
  update('gradeDrafts', (m) => {
    if (!(submissionId in m)) return m;
    const n = { ...m };
    delete n[submissionId];
    return n;
  });
  if (sub) {
    update('submissions', (m) => {
      const o = m[submissionId] ?? { id: submissionId, assignmentId: sub.assignmentId, studentId: sub.studentId };
      const versions = sub.versions.map((v, i) => (i === sub.versions.length - 1 ? { ...v, score, feedback, gradedAt } : v));
      return { ...m, [submissionId]: { ...o, versions } };
    });
  }
}

/** Teacher: send work back with an explanation of what to change (S8). */
export function returnForRevision(submissionId, note, { score, feedback } = {}) {
  const sub = getSubmissionById(submissionId);
  if (!sub) return;
  const at = nowStamp();
  update('grades', (m) => {
    if (!(submissionId in m)) return m;
    const n = { ...m };
    delete n[submissionId];
    return n;
  });
  update('gradeDrafts', (m) => {
    if (!(submissionId in m)) return m;
    const n = { ...m };
    delete n[submissionId];
    return n;
  });
  update('submissions', (m) => {
    const o = m[submissionId] ?? { id: submissionId, assignmentId: sub.assignmentId, studentId: sub.studentId };
    const versions = sub.versions.map((v, i) => (i === sub.versions.length - 1 ? { ...v, returnNote: note, returnedAt: at, score: score ?? v.score, feedback: feedback ?? v.feedback } : v));
    return {
      ...m,
      [submissionId]: { ...o, status: 'returned', returnNote: note, returnedAt: at, score: undefined, feedback: undefined, gradedAt: undefined, versions, answer: sub.answer, attachments: sub.attachments, submittedAt: sub.submittedAt },
    };
  });
}

/**
 * Rows for the teacher's grading pages: handed-in work (not drafts) in the
 * teacher's courses. `pending` = waiting for a grade.
 */
export function submissionRows({ courseId, assignmentId } = {}) {
  return allSubmissions()
    .filter((s) => s.status === 'submitted' || s.status === 'graded' || s.status === 'returned')
    .map((submission) => {
      const assignment = getAssignment(submission.assignmentId);
      return { submission, assignment, course: getCourse(assignment?.courseId), student: getUser(submission.studentId) };
    })
    .filter((r) => r.assignment && r.student && teacherCourseIds().includes(r.assignment.courseId))
    .filter((r) => (!courseId || r.course.id === courseId) && (!assignmentId || r.assignment.id === assignmentId))
    .sort((a, b) => (b.submission.submittedAt ?? '').localeCompare(a.submission.submittedAt ?? ''));
}

export function pendingSubmissionCount() {
  return submissionRows().filter((r) => r.submission.status === 'submitted').length;
}

/* ======================================================================
   Quizzes: definitions, question types, bank (T7)
   ====================================================================== */

export const QUESTION_KINDS = [
  { key: 'single', label: 'Single choice' },
  { key: 'multiple', label: 'Multiple choice' },
  { key: 'truefalse', label: 'True / false' },
  { key: 'short', label: 'Short text' },
  { key: 'long', label: 'Long text' },
  { key: 'numeric', label: 'Number' },
];

export const isChoiceKind = (k) => k === 'single' || k === 'multiple' || k === 'truefalse';

/** Questions graded by the teacher: long text, and short text without accepted answers. */
export function isManualQuestion(q) {
  return q.kind === 'long' || (q.kind === 'short' && !(q.accepted ?? []).some((a) => a.trim()));
}

export function getQuiz(id) {
  return S().quizEdits[id] ?? seedQuizzes.find((q) => q.id === id);
}

/** All quizzes: seed quizzes (with the teacher's edits) and quizzes created in the browser. */
export function allQuizzes() {
  const edits = S().quizEdits;
  const list = seedQuizzes.map((q) => edits[q.id] ?? q);
  for (const [id, q] of Object.entries(edits)) if (!seedQuizzes.some((s) => s.id === id)) list.push(q);
  return list;
}

export function teacherQuizList() {
  const mine = teacherCourseIds();
  return allQuizzes().filter((q) => mine.includes(q.courseId));
}

export function quizMaxScore(q) {
  return q.questions.reduce((n, x) => n + (Number(x.points) || 0), 0);
}

/** Save a quiz to localStorage. A quiz with id 'new' gets a real id, which is returned. */
export function saveQuiz(quiz) {
  const id = !quiz.id || quiz.id === 'new' ? newId('q-local') : quiz.id;
  const stored = { reveal: 'deadline', shuffle: false, ...quiz, id };
  update('quizEdits', (m) => ({ ...m, [id]: stored }));
  return id;
}

export function deleteQuiz(id) {
  update('quizEdits', (m) => {
    const n = { ...m };
    delete n[id];
    return n;
  });
}

export function questionBank(courseId) {
  return S().questionBank.filter((q) => !courseId || q.courseId === courseId);
}

export function addToBank(question, courseId) {
  const bankId = newId('bank');
  update('questionBank', (list) => [...list, { ...structuredClone(question), bankId, courseId }]);
  return bankId;
}

export function removeFromBank(bankId) {
  update('questionBank', (list) => list.filter((q) => q.bankId !== bankId));
}

/* ---------- Grading one answer ---------- */

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Result for one question of an attempt:
 * { state: 'correct' | 'wrong' | 'pending' | 'graded' | 'blank', points, max }.
 * 'graded' = a manual question the teacher has scored.
 */
export function questionResult(q, attempt) {
  const max = Number(q.points) || 0;
  const given = attempt.answers?.[q.id] ?? [];
  const text = given[0] ?? '';
  if (isManualQuestion(q)) {
    const manual = S().manualGrades[attempt.id]?.[q.id];
    if (manual !== undefined) return { state: 'graded', points: manual, max };
    if (!String(text).trim()) return { state: 'blank', points: 0, max };
    return { state: 'pending', points: 0, max };
  }
  if (isChoiceKind(q.kind)) {
    if (!given.length) return { state: 'blank', points: 0, max };
    const ok = [...given].sort().join('|') === [...(q.correct ?? [])].sort().join('|');
    return { state: ok ? 'correct' : 'wrong', points: ok ? max : 0, max };
  }
  if (!String(text).trim()) return { state: 'blank', points: 0, max };
  if (q.kind === 'short') {
    const ok = (q.accepted ?? []).some((a) => norm(a) === norm(text));
    return { state: ok ? 'correct' : 'wrong', points: ok ? max : 0, max };
  }
  if (q.kind === 'numeric') {
    const n = Number(String(text).replace(',', '.'));
    const ok = Number.isFinite(n) && Math.abs(n - Number(q.answer)) <= (Number(q.tolerance) || 0);
    return { state: ok ? 'correct' : 'wrong', points: ok ? max : 0, max };
  }
  return { state: 'wrong', points: 0, max };
}

/**
 * Totals for an attempt, including the teacher's manual grades.
 * pending = some long/short answer still waits for the teacher.
 */
export function attemptScore(attempt) {
  const quiz = getQuiz(attempt.quizId);
  if (!quiz) return { score: attempt.score ?? 0, maxScore: attempt.maxScore ?? 0, percent: 0, pending: false, pendingCount: 0 };
  const results = quiz.questions.map((q) => questionResult(q, attempt));
  const score = results.reduce((n, r) => n + r.points, 0);
  const maxScore = quizMaxScore(quiz);
  const pendingCount = results.filter((r) => r.state === 'pending').length;
  return { score, maxScore, percent: percent(score, maxScore), pending: pendingCount > 0, pendingCount };
}

export function setManualGrade(attemptId, questionId, points) {
  update('manualGrades', (m) => ({ ...m, [attemptId]: { ...(m[attemptId] ?? {}), [questionId]: points } }));
}

/* ---------- Attempts (S3) ---------- */

/** Sample attempts by the rest of the class, so teacher pages show real records. */
const classAttempts = (() => {
  const list = [];
  const rand1 = seeded(91);
  const rand2 = seeded(19); // courses of the other teachers, so the first stream stays as it was
  for (const rec of seedRecords) {
    if (rec.userId === DEMO_STUDENT_ID) continue;
    for (const q of seedQuizzes) {
      if (q.status !== 'published' || !classCourseIds(rec.userId).includes(q.courseId)) continue;
      if (!q.questions.every((x) => isChoiceKind(x.kind))) continue;
      const rand = getCourse(q.courseId)?.teacherId === DEMO_TEACHER_ID ? rand1 : rand2;
      if (rand() > Math.min(0.95, 0.25 + rec.progress / 100)) continue;
      const answers = {};
      for (const question of q.questions) {
        const right = rand() < rec.quizAvg / 100 + 0.05;
        answers[question.id] = right ? [...question.correct] : [question.options.find((o) => !question.correct.includes(o.id)).id];
      }
      const day = 1 + Math.floor(rand() * 9);
      const when = new Date(Math.min(new Date(q.dueDate).getTime(), TODAY.getTime()) - day * 86400000 + Math.floor(rand() * 10) * 3600000);
      list.push({ id: `att-${rec.userId}-${q.id}`, quizId: q.id, studentId: rec.userId, answers, completedAt: toStamp(when), durationMin: 5 + Math.floor(rand() * 9) });
    }
  }
  return list;
})();

export function allAttempts() {
  return [...seedAttempts, ...classAttempts, ...S().attempts];
}

export function attemptsFor(quizId, studentId = DEMO_STUDENT_ID) {
  return allAttempts()
    .filter((a) => a.quizId === quizId && a.studentId === studentId)
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
}

export function getAttempt(id) {
  return allAttempts().find((a) => a.id === id);
}

/** Save a finished attempt (on submit or when time runs out) and return it. */
export function recordAttempt({ quizId, answers, order, durationMin, studentId = DEMO_STUDENT_ID, timedOut = false }) {
  const attempt = { id: newId('att'), quizId, studentId, answers, order, durationMin, timedOut, completedAt: nowStamp() };
  update('attempts', (list) => [...list, attempt]);
  return attempt;
}

export function attemptsLeft(quiz, studentId = DEMO_STUDENT_ID) {
  return Math.max(0, quiz.attemptsAllowed - attemptsFor(quiz.id, studentId).length);
}

/** Best fully graded attempt, or the pending one when nothing is graded yet. */
export function bestAttempt(quizId, studentId = DEMO_STUDENT_ID) {
  const list = attemptsFor(quizId, studentId).map((a) => ({ attempt: a, ...attemptScore(a) }));
  const graded = list.filter((x) => !x.pending);
  if (graded.length) return graded.reduce((m, x) => (x.percent > m.percent ? x : m));
  return list[list.length - 1];
}

/** 'available' | 'passed' | 'failed' | 'pending' | 'locked' | 'closed' */
export function quizState(quiz, studentId = DEMO_STUDENT_ID) {
  const best = bestAttempt(quiz.id, studentId);
  if (best && !best.pending) return best.percent >= quiz.passPercent ? 'passed' : 'failed';
  if (best?.pending) return 'pending';
  if (isPast(quiz.dueDate)) return 'closed';
  const e = enrolledCourse(quiz.courseId, studentId);
  if (e && e.done === 0) return 'locked';
  return 'available';
}

/**
 * T2: correct answers and explanations are shown after the deadline by
 * default, or after the last allowed attempt when the teacher chose that.
 */
export function answersRevealed(quiz, studentId = DEMO_STUDENT_ID) {
  if (isPast(quiz.dueDate)) return { revealed: true };
  if (quiz.reveal === 'last-attempt' && attemptsLeft(quiz, studentId) === 0) return { revealed: true };
  return {
    revealed: false,
    message: quiz.reveal === 'last-attempt' ? 'Correct answers appear after your last attempt or the deadline.' : 'Correct answers appear after the deadline.',
  };
}

/** Published quizzes in the student's courses. */
export function studentQuizzes(studentId = DEMO_STUDENT_ID) {
  const ids = studentCourseIds(studentId);
  return allQuizzes()
    .filter((q) => q.status === 'published' && ids.includes(q.courseId))
    .map((quiz) => {
      const attempts = attemptsFor(quiz.id, studentId);
      const best = bestAttempt(quiz.id, studentId);
      return { quiz, course: getCourse(quiz.courseId), attempts, best, bestPercent: best && !best.pending ? best.percent : undefined, state: quizState(quiz, studentId) };
    })
    .sort((a, b) => a.quiz.dueDate.localeCompare(b.quiz.dueDate));
}

/* ======================================================================
   Enrolment and lesson completion (T1, T3)
   ====================================================================== */

/** Class students (not the demo student) take courses from the seed record and from the work they handed in. */
function classCourseIds(studentId) {
  const rec = seedRecords.find((r) => r.userId === studentId);
  const ids = new Set(rec?.courseIds ?? []);
  for (const s of seedSubmissions) {
    if (s.studentId !== studentId) continue;
    const a = getAssignment(s.assignmentId);
    if (a) ids.add(a.courseId);
  }
  return [...ids];
}

/** Courses a student is enrolled in. */
export function studentCourseIds(studentId = DEMO_STUDENT_ID) {
  if (studentId === DEMO_STUDENT_ID) return studentEnrollments.map((e) => e.courseId);
  return classCourseIds(studentId);
}

/** Students enrolled in a course (the demo class, including the demo student). */
export function enrolledStudentIds(courseId) {
  const ids = new Set();
  if (studentEnrollments.some((e) => e.courseId === courseId)) ids.add(DEMO_STUDENT_ID);
  for (const r of seedRecords) if (r.userId !== DEMO_STUDENT_ID && classCourseIds(r.userId).includes(courseId)) ids.add(r.userId);
  return [...ids];
}

/** 'video' | 'manual' | 'quiz' | 'assignment': how a lesson gets completed (T3). */
export function lessonRule(lesson) {
  if (lesson.type === 'video') return 'video';
  if (lesson.type === 'quiz') return 'quiz';
  if (lesson.type === 'assignment') return 'assignment';
  return 'manual';
}

/** Seed completion records for the demo student: dated back from the last visit. */
const demoSeedRecords = (() => {
  const out = {};
  for (const e of studentEnrollments) {
    const course = getCourse(e.courseId);
    const done = allLessons(course).filter((l) => e.completedLessonIds.includes(l.id) && (l.type === 'video' || l.type === 'text' || l.type === 'resource'));
    const last = new Date(e.lastAccessed).getTime();
    done.forEach((l, i) => {
      out[l.id] = { at: toStamp(new Date(last - (done.length - 1 - i) * 26 * 3600000)), via: 'seed' };
    });
  }
  return out;
})();

/** Sample lesson completion for the rest of the class (first N lessons of each course). */
function classCompletedIds(studentId, courseId) {
  const rec = seedRecords.find((r) => r.userId === studentId);
  const course = getCourse(courseId);
  if (!rec || !course) return [];
  const lessons = allLessons(course);
  const shift = (hash(studentId + courseId) % 31) - 15;
  const p = Math.max(0, Math.min(100, rec.progress + shift));
  return lessons.slice(0, Math.round((lessons.length * p) / 100)).map((l) => l.id);
}

/**
 * When the demo student completed a lesson, or undefined.
 * Videos: watched ≥ 90 %. Readings and resources: marked by hand.
 * Quizzes: a passing score on the linked quiz. Assignments: the linked work handed in.
 */
function demoCompletion(lesson) {
  const rule = lessonRule(lesson);
  if (rule === 'quiz') {
    const t = lessonTarget(lesson);
    if (!t) return undefined;
    const pass = attemptsFor(t.item.id).find((a) => {
      const s = attemptScore(a);
      return !s.pending && s.percent >= t.item.passPercent;
    });
    return pass ? { at: pass.completedAt, via: 'quiz' } : undefined;
  }
  if (rule === 'assignment') {
    const t = lessonTarget(lesson);
    if (!t) return undefined;
    const sub = getSubmission(t.item.id);
    const first = sub?.versions?.[0]?.submittedAt;
    return sub && sub.status !== 'draft' && first ? { at: first, via: 'assignment' } : undefined;
  }
  const own = S().completions[lesson.id];
  if (own?.undone) return undefined;
  return own ?? demoSeedRecords[lesson.id];
}

export function lessonCompletion(lessonId, studentId = DEMO_STUDENT_ID) {
  const found = findLesson(lessonId);
  if (!found) return undefined;
  if (studentId === DEMO_STUDENT_ID) return demoCompletion(found.lesson);
  return classCompletedIds(studentId, found.course.id).includes(lessonId) ? { at: undefined, via: 'seed' } : undefined;
}

export function isLessonComplete(lessonId, studentId = DEMO_STUDENT_ID) {
  return Boolean(lessonCompletion(lessonId, studentId));
}

/** Mark a reading or resource done (videos complete themselves; see recordVideoProgress). */
export function markLessonComplete(lessonId, done = true) {
  update('completions', (m) => {
    const n = { ...m };
    if (done) n[lessonId] = { at: nowStamp(), via: 'manual' };
    else if (demoSeedRecords[lessonId]) n[lessonId] = { undone: true }; // hides the seed record
    else delete n[lessonId];
    return n;
  });
}

export function videoProgress(lessonId) {
  return S().videoProgress[lessonId] ?? { watched: [], duration: 0 };
}

/**
 * Store the seconds of a video the student has actually played (seeking
 * does not count). Completes the lesson once 90 % of it was watched.
 */
export function recordVideoProgress(lessonId, seconds, duration) {
  const cur = videoProgress(lessonId);
  const set = new Set(cur.watched);
  seconds.forEach((s) => set.add(s));
  const watched = [...set].sort((a, b) => a - b);
  update('videoProgress', (m) => ({ ...m, [lessonId]: { watched, duration } }));
  const total = Math.max(1, Math.ceil(duration));
  if (watched.length / total >= 0.9 && !isLessonComplete(lessonId)) {
    update('completions', (m) => ({ ...m, [lessonId]: { at: nowStamp(), via: 'video' } }));
  }
}

/** Share of a video watched, 0–100. */
export function videoWatchedPercent(lessonId) {
  const v = videoProgress(lessonId);
  if (!v.duration) return 0;
  return Math.min(100, Math.round((v.watched.length / Math.max(1, Math.ceil(v.duration))) * 100));
}

/** { done, total, percent, completedIds } for a student in a course. */
export function courseProgress(courseId, studentId = DEMO_STUDENT_ID) {
  const course = getCourse(courseId);
  if (!course) return { done: 0, total: 0, percent: 0, completedIds: [] };
  const lessons = allLessons(course);
  const completedIds = lessons.filter((l) => isLessonComplete(l.id, studentId)).map((l) => l.id);
  return { done: completedIds.length, total: lessons.length, percent: percent(completedIds.length, lessons.length), completedIds };
}

function enrolledCourse(courseId, studentId) {
  return studentCourseIds(studentId).includes(courseId) ? courseProgress(courseId, studentId) : undefined;
}

/** Demo student's courses with live progress: [{ course, enrollment, progress, done, total, state }]. */
export function enrolledCourses() {
  return studentEnrollments
    .map((enrollment) => {
      const course = getCourse(enrollment.courseId);
      if (!course) return undefined;
      const p = courseProgress(course.id);
      const state = p.percent >= 100 ? 'completed' : p.done === 0 ? 'not-started' : 'in-progress';
      return { course, enrollment, progress: p.percent, done: p.done, total: p.total, state };
    })
    .filter(Boolean);
}

/** Completion records with a date: [{ lessonId, courseId, at, via }]. */
export function completionRecords(studentId = DEMO_STUDENT_ID) {
  const out = [];
  for (const courseId of studentCourseIds(studentId)) {
    for (const l of allLessons(getCourse(courseId))) {
      const c = lessonCompletion(l.id, studentId);
      if (c) out.push({ lessonId: l.id, courseId, at: c.at, via: c.via });
    }
  }
  return out;
}

export function lessonsCompletedSince(days, studentId = DEMO_STUDENT_ID) {
  const from = nowDate().getTime() - days * 86400000;
  return completionRecords(studentId).filter((r) => r.at && new Date(r.at).getTime() >= from).length;
}

/**
 * S10: what is left to finish a course, in lesson order:
 * [{ lesson, action, message, values, to }]. action: 'watch' | 'read' | 'quiz' | 'assignment' | 'unlinked'.
 */
export function remainingSteps(courseId) {
  const course = getCourse(courseId);
  if (!course) return [];
  const learn = (l) => `/student/courses/${courseId}/learn?lesson=${l.id}`;
  return allLessons(course)
    .filter((l) => !isLessonComplete(l.id))
    .map((lesson) => {
      const rule = lessonRule(lesson);
      if (rule === 'video') return { lesson, action: 'watch', message: "Watch at least 90% of “{title}”", values: { title: lesson.title }, to: learn(lesson) };
      if (rule === 'manual') return { lesson, action: 'read', message: "Read “{title}” and mark it complete", values: { title: lesson.title }, to: learn(lesson) };
      const t = lessonTarget(lesson);
      if (!t) return { lesson, action: 'unlinked', message: "“{title}” is missing a link. Ask your teacher.", values: { title: lesson.title }, to: learn(lesson) };
      if (t.kind === 'quiz') return { lesson, action: 'quiz', message: "Pass “{title}” ({percent}%)", values: { title: t.item.title, percent: t.item.passPercent }, to: `/student/quizzes/${t.item.id}` };
      return { lesson, action: 'assignment', message: "Hand in “{title}”", values: { title: t.item.title }, to: `/student/assignments/${t.item.id}` };
    });
}

/* ======================================================================
   Course settings, announcements, discussions (T5, T6, S9)
   ====================================================================== */

const DEFAULT_SETTINGS = { discussions: true, certificate: true, enroll: true };

export function courseSettings(courseId) {
  return { ...DEFAULT_SETTINGS, ...(S().courseSettings[courseId] ?? {}) };
}

export function setCourseSettings(courseId, patch) {
  update('courseSettings', (m) => ({ ...m, [courseId]: { ...courseSettings(courseId), ...patch } }));
}

export function announcements(courseId) {
  return [...(S().announcements[courseId] ?? [])].sort((a, b) => b.time.localeCompare(a.time));
}

/** Announcements from all the given courses, newest first, each with its courseId. */
export function announcementsFor(courseIds) {
  return courseIds.flatMap((cid) => announcements(cid).map((a) => ({ ...a, courseId: cid }))).sort((a, b) => b.time.localeCompare(a.time));
}

export function postAnnouncement(courseId, { title, text }) {
  const a = { id: newId('ann'), title: title.trim(), text: text.trim(), time: nowStamp(), authorId: getCourse(courseId)?.teacherId ?? currentTeacherId() };
  update('announcements', (m) => ({ ...m, [courseId]: [...(m[courseId] ?? []), a] }));
  return a;
}

export function deleteAnnouncement(courseId, id) {
  update('announcements', (m) => ({ ...m, [courseId]: (m[courseId] ?? []).filter((a) => a.id !== id) }));
}

export function lessonPosts(lessonId) {
  return S().posts.filter((p) => p.lessonId === lessonId).sort((a, b) => b.time.localeCompare(a.time));
}

export function coursePosts(courseId) {
  return S().posts.filter((p) => p.courseId === courseId).sort((a, b) => b.time.localeCompare(a.time));
}

export function addPost({ lessonId, courseId, authorId = DEMO_STUDENT_ID, text }) {
  const p = { id: newId('post'), lessonId, courseId, authorId, text: text.trim(), time: nowStamp(), replies: [] };
  update('posts', (list) => [...list, p]);
  return p;
}

export function addReply(postId, { authorId = currentTeacherId(), text }) {
  const r = { id: newId('reply'), authorId, text: text.trim(), time: nowStamp() };
  update('posts', (list) => list.map((p) => (p.id === postId ? { ...p, replies: [...p.replies, r] } : p)));
  return r;
}

/* ======================================================================
   Questions to the teacher (S5)
   One conversation per student and item (an assignment or a quiz).
   ====================================================================== */

export function threadFor(kind, itemId, studentId = DEMO_STUDENT_ID) {
  return S().threads.find((t) => t.kind === kind && t.itemId === itemId && t.studentId === studentId);
}

/** All conversations, newest activity first. */
export function allThreads() {
  const last = (t) => t.messages[t.messages.length - 1]?.time ?? '';
  return [...S().threads].sort((a, b) => last(b).localeCompare(last(a)));
}

/** The signed-in teacher's conversations whose last message is from the student. */
export function unansweredThreads() {
  const mine = teacherCourseIds();
  return allThreads().filter((t) => mine.includes(threadCourseId(t)) && t.messages[t.messages.length - 1]?.from === 'student');
}

/**
 * Add a message. `about` marks what the message is about, e.g.
 * { label: 'Grade: 88/100' } when asked from the grades page.
 */
export function sendMessage({ kind, itemId, studentId = DEMO_STUDENT_ID, from, text, about }) {
  const msg = { id: newId('msg'), from, text: text.trim(), time: nowStamp(), about };
  update('threads', (list) => {
    const t = list.find((x) => x.kind === kind && x.itemId === itemId && x.studentId === studentId);
    if (t) return list.map((x) => (x === t ? { ...x, messages: [...x.messages, msg] } : x));
    return [...list, { id: newId('thread'), kind, itemId, studentId, messages: [msg] }];
  });
}

/* ======================================================================
   Notes (S1)
   ====================================================================== */

export function getNote(lessonId, studentId = DEMO_STUDENT_ID) {
  return S().notes[`${studentId}:${lessonId}`] ?? '';
}

export function setNote(lessonId, text, studentId = DEMO_STUDENT_ID) {
  update('notes', (m) => ({ ...m, [`${studentId}:${lessonId}`]: text }));
}

/* ======================================================================
   Grades and weights (T9, S4)
   ====================================================================== */

export const DEFAULT_WEIGHTS = { assignments: 60, quizzes: 40 };

export function getWeights(courseId) {
  return { ...DEFAULT_WEIGHTS, ...(S().weights[courseId] ?? {}) };
}

/** Returns an error message, or null when saved. Weights must be whole numbers adding up to 100. */
export function setWeights(courseId, w) {
  const a = Number(w.assignments);
  const q = Number(w.quizzes);
  if (![a, q].every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) return 'Use whole numbers from 0 to 100.';
  if (a + q !== 100) return `The weights add up to ${a + q}%. They must add up to 100%.`;
  update('weights', (m) => ({ ...m, [courseId]: { assignments: a, quizzes: q } }));
  return null;
}

/**
 * One student's items in a course. state:
 *  assignment: 'graded' | 'pending' (handed in, waiting) | 'returned' | 'not-submitted'
 *  quiz:       'graded' | 'pending' (long answers waiting) | 'not-attempted'
 */
export function gradeItems(courseId, studentId = DEMO_STUDENT_ID) {
  const items = [];
  for (const a of seedAssignments.filter((x) => x.courseId === courseId)) {
    const sub = getSubmission(a.id, studentId);
    const base = { kind: 'assignment', id: a.id, title: a.title, max: a.maxScore, due: dueFor(a, studentId), to: `/student/assignments/${a.id}`, submission: sub };
    if (sub?.status === 'graded' && sub.score !== undefined) items.push({ ...base, state: 'graded', score: sub.score, percent: percent(sub.score, a.maxScore), date: sub.gradedAt, feedback: sub.feedback });
    else if (sub?.status === 'submitted') items.push({ ...base, state: 'pending', score: null, percent: null, date: sub.submittedAt });
    else if (sub?.status === 'returned') items.push({ ...base, state: 'returned', score: null, percent: null, date: sub.returnedAt });
    else items.push({ ...base, state: 'not-submitted', score: null, percent: null });
  }
  for (const q of allQuizzes().filter((x) => x.courseId === courseId && x.status === 'published')) {
    const best = bestAttempt(q.id, studentId);
    const base = { kind: 'quiz', id: q.id, title: q.title, max: quizMaxScore(q), due: q.dueDate, to: `/student/quizzes/${q.id}/results` };
    if (!best) items.push({ ...base, state: 'not-attempted', score: null, percent: null, to: `/student/quizzes/${q.id}` });
    else if (best.pending) items.push({ ...base, state: 'pending', score: null, percent: null, date: best.attempt.completedAt, attempt: best.attempt });
    else items.push({ ...base, state: 'graded', score: best.score, percent: best.percent, date: best.attempt.completedAt, attempt: best.attempt, passed: best.percent >= q.passPercent });
  }
  return items;
}

/**
 * Weighted course grade (same calculation for the teacher gradebook and the
 * student grades page).
 * { percent | null, provisional, components: [{ key, label, weight, percent, contribution, graded, total }], items }
 * Components without any score are left out and the others are scaled up;
 * `provisional` is true whenever any item has no score yet.
 */
export function courseGrade(courseId, studentId = DEMO_STUDENT_ID, { until } = {}) {
  let items = gradeItems(courseId, studentId);
  if (until) items = items.map((i) => (i.state === 'graded' && i.date && i.date > until ? { ...i, state: 'pending', score: null, percent: null } : i));
  const w = getWeights(courseId);
  const defs = [
    { key: 'assignments', label: 'Assignments', weight: w.assignments, list: items.filter((i) => i.kind === 'assignment') },
    { key: 'quizzes', label: 'Quizzes', weight: w.quizzes, list: items.filter((i) => i.kind === 'quiz') },
  ];
  const components = defs.map((d) => {
    const graded = d.list.filter((i) => i.state === 'graded');
    let pct = null;
    if (graded.length && d.key === 'assignments') pct = percent(graded.reduce((n, i) => n + i.score, 0), graded.reduce((n, i) => n + i.max, 0));
    if (graded.length && d.key === 'quizzes') pct = Math.round(graded.reduce((n, i) => n + i.percent, 0) / graded.length);
    return { key: d.key, label: d.label, weight: d.weight, percent: pct, graded: graded.length, total: d.list.length };
  });
  const present = components.filter((c) => c.percent !== null && c.weight > 0);
  const wsum = present.reduce((n, c) => n + c.weight, 0);
  components.forEach((c) => {
    c.contribution = c.percent !== null && wsum ? Math.round(((c.percent * c.weight) / wsum) * 10) / 10 : null;
  });
  const pct = wsum ? Math.round(present.reduce((n, c) => n + c.contribution, 0)) : null;
  const provisional = items.some((i) => i.state !== 'graded');
  return { percent: pct, provisional, components, items };
}

/** Average of the student's course grades (courses with at least one score). */
export function overallGrade(studentId = DEMO_STUDENT_ID, courseIds = studentCourseIds(studentId), opts) {
  const grades = courseIds.map((cid) => ({ courseId: cid, ...courseGrade(cid, studentId, opts) }));
  const scored = grades.filter((g) => g.percent !== null);
  return {
    percent: scored.length ? Math.round(scored.reduce((n, g) => n + g.percent, 0) / scored.length) : null,
    provisional: grades.some((g) => g.provisional && g.percent !== null) || grades.some((g) => g.percent === null),
    courses: grades,
  };
}

/**
 * S6: change of the overall grade since the end of last month.
 * Returns null when there is not enough data (fewer than 2 scores either side).
 */
export function gradeTrend(studentId = DEMO_STUDENT_ID) {
  const now = nowDate();
  const endPrev = toStamp(new Date(now.getFullYear(), now.getMonth(), 1));
  const ids = studentCourseIds(studentId);
  const countGraded = (opts) => ids.reduce((n, cid) => n + courseGrade(cid, studentId, opts).items.filter((i) => i.state === 'graded').length, 0);
  const before = countGraded({ until: endPrev });
  const after = countGraded();
  if (before < 2 || after - before < 1) return null;
  const prev = overallGrade(studentId, ids, { until: endPrev }).percent;
  const cur = overallGrade(studentId, ids).percent;
  if (prev === null || cur === null) return null;
  return { previous: prev, current: cur, delta: cur - prev };
}

/** Teacher gradebook for a course: columns, one row per enrolled student, CSV. */
export function gradebook(courseId) {
  const columns = [
    ...seedAssignments.filter((a) => a.courseId === courseId).map((a) => ({ kind: 'assignment', id: a.id, title: a.title, max: a.maxScore })),
    ...allQuizzes().filter((q) => q.courseId === courseId && q.status === 'published').map((q) => ({ kind: 'quiz', id: q.id, title: q.title, max: quizMaxScore(q) })),
  ];
  const rows = enrolledStudentIds(courseId)
    .map((sid) => {
      const g = courseGrade(courseId, sid);
      return { studentId: sid, name: fullName(getUser(sid)), cells: columns.map((c) => g.items.find((i) => i.kind === c.kind && i.id === c.id)), grade: g };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return { columns, rows, weights: getWeights(courseId) };
}

const CELL_TEXT = { pending: 'Pending grading', 'not-submitted': 'Not submitted', 'not-attempted': 'Not attempted', returned: 'Returned for revision' };

export function gradebookCsv(courseId) {
  const { columns, rows, weights } = gradebook(courseId);
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ['Student', ...columns.map((c) => `${c.title} (/${c.max})`), `Assignments ${weights.assignments}%`, `Quizzes ${weights.quizzes}%`, 'Overall %', 'Provisional'];
  const lines = rows.map((r) => [
    r.name,
    ...r.cells.map((cell) => (cell?.state === 'graded' ? cell.score : CELL_TEXT[cell?.state] ?? '')),
    r.grade.components[0].percent ?? '',
    r.grade.components[1].percent ?? '',
    r.grade.percent ?? '',
    r.grade.provisional ? 'yes' : 'no',
  ]);
  return [head, ...lines].map((l) => l.map(esc).join(',')).join('\n');
}

export function downloadText(filename, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ======================================================================
   Student records, risk and course performance (T1, T3, T10)
   ====================================================================== */

/**
 * Why a student is at risk, in the given courses. Same rules for the teacher
 * list and the student's notifications.
 * [{ key, text, courseId, to }]
 */
export function riskReasons(studentId = DEMO_STUDENT_ID, courseIds = studentCourseIds(studentId)) {
  const out = [];
  for (const cid of courseIds) {
    const course = getCourse(cid);
    if (!course) continue;
    for (const a of seedAssignments.filter((x) => x.courseId === cid)) {
      const st = assignmentStatus(a, studentId);
      if (st === 'overdue') out.push({ key: `overdue:${a.id}`, courseId: cid, text: `“${a.title}” is past its deadline and has not been handed in.`, to: `/student/assignments/${a.id}` });
    }
    for (const q of allQuizzes().filter((x) => x.courseId === cid && x.status === 'published')) {
      if (quizState(q, studentId) === 'failed' && attemptsLeft(q, studentId) === 0) {
        out.push({ key: `quiz:${q.id}`, courseId: cid, text: `You did not reach the pass mark in “${q.title}” and have no attempts left.`, to: `/student/quizzes/${q.id}/results` });
      }
    }
    const g = courseGrade(cid, studentId);
    if (g.percent !== null && g.percent < 65) out.push({ key: `grade:${cid}`, courseId: cid, text: `Your grade in ${course.title} is ${g.percent}%, below 65%.`, to: '/student/grades' });
  }
  return out;
}

/** Day offset (0–5) between a class student's courses, so each course has its own last visit. */
function courseLag(studentId, courseId, index) {
  return index === 0 ? 0 : 1 + (hash(studentId + courseId) % 5);
}

/** When the student was last active in any of the given courses (undefined if none). */
export function lastActiveIn(studentId, courseIds) {
  if (studentId === DEMO_STUDENT_ID) {
    return studentEnrollments.filter((e) => courseIds.includes(e.courseId)).map((e) => e.lastAccessed).sort().pop();
  }
  const seed = seedRecords.find((r) => r.userId === studentId);
  if (!seed) return undefined;
  const all = classCourseIds(studentId);
  return courseIds
    .filter((cid) => all.includes(cid))
    .map((cid) => {
      const d = new Date(seed.lastActive);
      d.setDate(d.getDate() - courseLag(studentId, cid, all.indexOf(cid)));
      return toStamp(d);
    })
    .sort()
    .pop();
}

/** Minutes per day this week (Mon–Sun) spent in the given courses only. */
export function weeklyMinutesIn(studentId, courseIds) {
  if (studentId === DEMO_STUDENT_ID) {
    return [0, 1, 2, 3, 4, 5, 6].map((i) => courseIds.reduce((n, cid) => n + (studentCourseMinutes[cid]?.[i] ?? 0), 0));
  }
  const seed = seedRecords.find((r) => r.userId === studentId);
  if (!seed) return [0, 0, 0, 0, 0, 0, 0];
  // The class sample has one weekly total per student: split it between
  // their courses with fixed per-course weights.
  const all = classCourseIds(studentId);
  const weight = (cid) => 1 + (hash(studentId + ':' + cid) % 3);
  const total = all.reduce((n, cid) => n + weight(cid), 0) || 1;
  const share = courseIds.filter((cid) => all.includes(cid)).reduce((n, cid) => n + weight(cid), 0) / total;
  return seed.weeklyMinutes.map((m) => Math.round(m * share));
}

/**
 * Teacher-side summary of one student, limited to the signed-in teacher's
 * published courses: progress, grades, activity and study time come from those
 * courses only. Undefined when the student takes none of them.
 */
export function studentRecord(studentId, teacherId = currentTeacherId()) {
  const seed = seedRecords.find((r) => r.userId === studentId);
  const user = getUser(studentId);
  if (!seed || !user) return undefined;
  const mine = teacherCourseIds(teacherId);
  const courseIds = studentCourseIds(studentId).filter((c) => mine.includes(c) && getCourse(c)?.status === 'published');
  if (!courseIds.length) return undefined;
  const prog = courseIds.map((cid) => courseProgress(cid, studentId));
  const done = prog.reduce((n, p) => n + p.done, 0);
  const total = prog.reduce((n, p) => n + p.total, 0);
  const items = courseIds.flatMap((cid) => gradeItems(cid, studentId));
  const tasks = items.filter((i) => i.kind === 'assignment');
  const quizzesTaken = items.filter((i) => i.kind === 'quiz' && i.state === 'graded');
  const grades = courseIds.map((cid) => courseGrade(cid, studentId).percent).filter((p) => p !== null);
  const reasons = riskReasons(studentId, courseIds);
  const lastActive = lastActiveIn(studentId, courseIds);
  const idleDays = Math.floor((nowDate().getTime() - new Date(lastActive).getTime()) / 86400000);
  const progress = percent(done, total);
  const status = idleDays > 12 ? 'inactive' : reasons.length || progress < 20 ? 'at-risk' : 'active';
  return {
    userId: studentId,
    courseIds,
    progress,
    avgScore: grades.length ? Math.round(grades.reduce((a, b) => a + b, 0) / grades.length) : 0,
    assignmentsDone: tasks.filter((i) => i.state === 'graded' || i.state === 'pending').length,
    assignmentsTotal: tasks.length,
    quizAvg: quizzesTaken.length ? Math.round(quizzesTaken.reduce((n, i) => n + i.percent, 0) / quizzesTaken.length) : 0,
    lastActive,
    weeklyMinutes: weeklyMinutesIn(studentId, courseIds),
    status,
    reasons: progress < 20 && !reasons.length ? [{ key: 'progress', text: `Only ${progress}% of lessons completed.` }] : reasons,
  };
}

/** The signed-in teacher's students, each computed by studentRecord. */
export function studentRecords(teacherId = currentTeacherId()) {
  return seedRecords.map((r) => studentRecord(r.userId, teacherId)).filter(Boolean);
}

/**
 * Per-course figures for teacher reports, all computed from the records:
 * completionRate = average share of lessons completed by the course's students.
 */
export function coursePerformance() {
  return courses
    .filter((c) => c.teacherId === currentTeacherId() && c.status === 'published')
    .map((c) => {
      const ids = enrolledStudentIds(c.id);
      const grades = ids.map((sid) => courseGrade(c.id, sid));
      const comp = (key) => {
        const vals = grades.map((g) => g.components.find((x) => x.key === key).percent).filter((v) => v !== null);
        return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
      };
      const weekAgo = nowDate().getTime() - 7 * 86400000;
      const active = ids.filter((sid) => {
        const last = lastActiveIn(sid, [c.id]);
        return last && new Date(last).getTime() >= weekAgo;
      }).length;
      return {
        courseId: c.id,
        enrolled: c.enrolled,
        students: ids.length,
        completionRate: ids.length ? Math.round(ids.reduce((n, sid) => n + courseProgress(c.id, sid).percent, 0) / ids.length) : 0,
        fullyCompleted: ids.filter((sid) => courseProgress(c.id, sid).percent === 100).length,
        avgAssignment: comp('assignments'),
        avgQuiz: comp('quizzes'),
        activeLast7: active,
      };
    });
}

/* ======================================================================
   Deadlines, certificates, search (S7, S10, S12)
   ====================================================================== */

/**
 * All dated work in the student's courses, with individual extensions applied.
 * [{ kind, id, title, course, due, status, extended, to }]
 */
export function studentDeadlines(studentId = DEMO_STUDENT_ID) {
  const ids = studentCourseIds(studentId);
  const list = [];
  for (const a of seedAssignments.filter((x) => ids.includes(x.courseId))) {
    list.push({ kind: 'assignment', id: a.id, title: a.title, course: getCourse(a.courseId), due: dueFor(a, studentId), originalDue: a.dueDate, extended: Boolean(extensionFor(a.id, studentId)), status: assignmentStatus(a, studentId), to: `/student/assignments/${a.id}` });
  }
  for (const { quiz, course, state } of studentQuizzes(studentId)) {
    list.push({ kind: 'quiz', id: quiz.id, title: quiz.title, course, due: quiz.dueDate, extended: false, status: state, to: `/student/quizzes/${quiz.id}` });
  }
  return list.sort((a, b) => a.due.localeCompare(b.due));
}

/** { complete, enabled, completedAt } for the course certificate. */
export function certificateFor(courseId, studentId = DEMO_STUDENT_ID) {
  const p = courseProgress(courseId, studentId);
  const dates = p.completedIds.map((id) => lessonCompletion(id, studentId)?.at).filter(Boolean).sort();
  return { complete: p.total > 0 && p.done === p.total, enabled: courseSettings(courseId).certificate, completedAt: dates[dates.length - 1] };
}

/** Lessons in the student's courses whose title matches the query. */
export function searchLessons(query, studentId = DEMO_STUDENT_ID, limit = 8) {
  const q = norm(query);
  if (q.length < 2) return [];
  const out = [];
  for (const cid of studentCourseIds(studentId)) {
    const course = getCourse(cid);
    for (const l of allLessons(course)) {
      if (norm(l.title).includes(q)) out.push({ lesson: l, course, to: `/student/courses/${cid}/learn?lesson=${l.id}` });
    }
  }
  return out.slice(0, limit);
}

/* ======================================================================
   Weekly goal (S6) and notifications (T10)
   ====================================================================== */

export function weeklyGoalMin() {
  return S().weeklyGoalMin;
}

export function setWeeklyGoalMin(min) {
  update('weeklyGoalMin', () => Math.max(30, Math.min(40 * 60, Math.round(min))));
}

/* ======================================================================
   Course categories added by teachers
   ====================================================================== */

/** Built-in categories followed by the ones teachers added. */
export function courseCategories(builtIn) {
  return [...builtIn, ...S().customCategories];
}

/**
 * Add a category from the course form. Returns the new category, or an error
 * message when the name is empty or already used.
 */
export function addCourseCategory(name, builtIn) {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean.length < 2) return { error: 'At least 2 characters' };
  if (clean.length > 40) return { error: 'At most 40 characters' };
  if (courseCategories(builtIn).some((c) => c.name.toLowerCase() === clean.toLowerCase())) return { error: 'A category with this name already exists' };
  const category = { id: newId('category'), name: clean };
  update('customCategories', (list) => [...list, category]);
  return { category };
}

/** Weekly goal counted in finished tasks (lessons, quizzes, assignments). */
export function weeklyGoalTasks() {
  return S().weeklyGoalTasks;
}

export function setWeeklyGoalTasks(count) {
  update('weeklyGoalTasks', () => Math.max(1, Math.min(100, Math.round(count))));
}

/**
 * T10: turn risk reasons into notifications, once per reason per run.
 * Call from an effect; returns nothing.
 */
export function notifyRisks(studentId = DEMO_STUDENT_ID) {
  const seen = S().riskNotified;
  const fresh = riskReasons(studentId).filter((r) => !seen[r.key]);
  if (!fresh.length) return;
  const time = nowStamp();
  update('riskNotified', (m) => {
    const n = { ...m };
    for (const r of fresh) n[r.key] = { title: 'You may be falling behind', text: r.text, to: r.to, time };
    return n;
  });
}

/**
 * Notifications created by activity in this run, for the bell menu:
 * [{ id, title, text, time, to }] newest first.
 */
export function dynamicNotifications(role) {
  const out = [];
  if (role === 'student') {
    for (const [key, n] of Object.entries(S().riskNotified)) out.push({ id: `risk:${key}`, ...n });
    for (const a of announcementsFor(studentCourseIds())) {
      out.push({ id: `ann:${a.id}`, title: "Announcement: {title}", values: { title: a.title }, text: a.text, time: a.time, to: `/student/courses/${a.courseId}/learn` });
    }
    for (const t of S().threads.filter((x) => x.studentId === DEMO_STUDENT_ID)) {
      const last = t.messages[t.messages.length - 1];
      if (last?.from === 'teacher') out.push({ id: `reply:${last.id}`, title: 'Your teacher replied', text: last.text, time: last.time, to: t.kind === 'assignment' ? `/student/assignments/${t.itemId}` : `/student/quizzes/${t.itemId}/results` });
    }
    for (const p of S().posts) {
      for (const r of p.replies) if (p.authorId === DEMO_STUDENT_ID && r.authorId !== DEMO_STUDENT_ID) out.push({ id: `post:${r.id}`, title: 'New answer to your question', text: r.text, time: r.time, to: `/student/courses/${p.courseId}/learn?lesson=${p.lessonId}&tab=qa` });
    }
  }
  if (role === 'teacher') {
    for (const t of unansweredThreads()) {
      const last = t.messages[t.messages.length - 1];
      out.push({ id: `q:${last.id}`, title: "Question from {name}", values: { name: fullName(getUser(t.studentId)) }, text: last.text, time: last.time, to: t.kind === 'assignment' ? `/teacher/assignments/${t.itemId}/submissions?student=${t.studentId}` : `/teacher/quizzes/${t.itemId}/edit?tab=results` });
    }
    for (const p of S().posts.filter((x) => !x.replies.length && teacherCourseIds().includes(x.courseId))) {
      out.push({ id: `post:${p.id}`, title: 'New lesson question', text: p.text, time: p.time, to: `/teacher/courses/${p.courseId}?tab=discussions` });
    }
  }
  const read = S().readNotifications;
  return out.map((n) => ({ ...n, unread: !read[n.id] })).sort((a, b) => b.time.localeCompare(a.time));
}

export function markNotificationsRead(ids) {
  update('readNotifications', (m) => {
    const n = { ...m };
    ids.forEach((id) => (n[id] = true));
    return n;
  });
}
