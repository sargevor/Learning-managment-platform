import { useSyncExternalStore } from 'react';

/*
  Shared demo store for the teacher and student views.

  One in-memory state object, read with `useLms()` (src/lib/lms.js) so every
  page re-renders when anything changes. Some slices are also written to
  localStorage, as agreed in TEACHER_CHANGE_DECISIONS_EN.md; the rest last for
  the current run only (the "React state" items, deferred to the backend phase).

  This module imports no data files, so the data layer can depend on it freely.
*/

const LS_PREFIX = 'usaran:v1:';

/** Slices saved to localStorage, with their empty value. */
const PERSISTENT = {
  grades: {}, // T4: { [submissionId]: { score, feedback, gradedAt, version } }
  courseSettings: {}, // T5: { [courseId]: { discussions, certificate, enroll } }
  announcements: {}, // T6: { [courseId]: [{ id, title, text, time }] }
  quizEdits: {}, // T7: { [quizId]: quiz } (edited seed quizzes and new ones)
  questionBank: [], // T7: [{ ...question, bankId, courseId }]
  manualGrades: {}, // T7: { [attemptId]: { [questionId]: points } }
  extensions: {}, // T8: { [assignmentId]: { [studentId]: 'YYYY-MM-DDTHH:mm' } }
  weights: {}, // T9: { [courseId]: { assignments, quizzes } }
  customCategories: [], // course categories teachers added: [{ id, name }]
  chatMessages: [], // Messages tab: [{ id, from, to, text, time }] sent in the browser (seed chats are in data/chats.js)
  chatRead: {}, // Messages tab: { [`${readerId}:${peerId}`]: time the reader last opened that chat }
  teacherId: 't1', // the teacher signed in on the teacher pages
};

/** Slices kept for this run only. */
const SESSION = {
  completions: {}, // T3: { [lessonId]: { at, via } } for the demo student
  videoProgress: {}, // T3: { [lessonId]: { watched: number[], duration } }
  notes: {}, // S1: { [`${studentId}:${lessonId}`]: text }
  lessonLinks: {}, // S2: { [lessonId]: assignmentId | quizId | '' } edits from the teacher's editor
  attempts: [], // S3: quiz attempts made in this run
  submissions: {}, // S8: { [submissionId]: overrides of the mock submission, incl. versions }
  gradeDrafts: {}, // teacher drafts not yet published: { [submissionId]: { score, feedback } }
  threads: [], // S5: [{ id, kind, itemId, studentId, about, messages: [{ id, from, text, time }] }]
  posts: [], // S9: [{ id, lessonId, courseId, authorId, text, time, replies: [...] }]
  weeklyGoalMin: 360, // S6
  weeklyGoalTasks: 25, // weekly goal counted in finished tasks
  riskNotified: {}, // T10: { [reasonKey]: { title, text, to, time } }
  readNotifications: {}, // ids of dynamic notifications the user has opened
};

function load(key, fallback) {
  try {
    const raw = window.localStorage.getItem(LS_PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    window.localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the change still applies for this run */
  }
}

function initialState() {
  const s = {};
  for (const [k, v] of Object.entries(PERSISTENT)) s[k] = typeof window === 'undefined' ? structuredClone(v) : load(k, structuredClone(v));
  for (const [k, v] of Object.entries(SESSION)) s[k] = structuredClone(v);
  return s;
}

let state = initialState();
let version = 0;
const listeners = new Set();

export function getState() {
  return state;
}

/**
 * Replace one slice. `fn` receives the current slice and returns the next one
 * (never mutate it). Persistent slices are written through to localStorage.
 */
export function update(key, fn) {
  const next = fn(state[key]);
  if (next === state[key]) return;
  state = { ...state, [key]: next };
  if (key in PERSISTENT) save(key, next);
  version++;
  listeners.forEach((l) => l());
}

function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Subscribe a component to the store. Returns a number that changes on every update. */
export function useStoreVersion() {
  return useSyncExternalStore(subscribe, () => version, () => version);
}

/** Another tab changed a saved slice: pick it up (same browser and site address). */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (!e.key?.startsWith(LS_PREFIX)) return;
    const key = e.key.slice(LS_PREFIX.length);
    if (!(key in PERSISTENT)) return;
    state = { ...state, [key]: load(key, structuredClone(PERSISTENT[key])) };
    version++;
    listeners.forEach((l) => l());
  });
}

/* ---------- Session storage (S3 quiz drafts) ---------- */

export function sessionGet(key) {
  try {
    const raw = window.sessionStorage.getItem(LS_PREFIX + key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

export function sessionSet(key, value) {
  try {
    if (value === undefined) window.sessionStorage.removeItem(LS_PREFIX + key);
    else window.sessionStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

let seq = 0;
/** Unique id for records created in the browser. */
export function newId(prefix) {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}
