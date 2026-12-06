/*
  Messages tab: one-to-one chats between any two people on the platform.

  Contacts come from courses: a student's contacts are the teachers of their
  courses, a teacher's contacts are the students in theirs. Anyone else can be
  found by name and written to. Messages and "last opened" times are saved in
  localStorage (store slices chatMessages and chatRead), so a chat sent as the
  student shows up when switching to the teacher in the same browser.
*/

import { getState, newId, update } from './store';
import { DEMO_STUDENT_ID, currentTeacherId, enrolledStudentIds, nowStamp, studentCourseIds, teacherCourseIds } from './lms';
import { allUsers, fullName } from '../data/users';
import { ADMIN_USER, platformUsers } from '../data/admin';
import { courses } from '../data/courses';
import { seedChatMessages, seedChatRead } from '../data/chats';

const S = () => getState();

/** The person using the given role's pages. */
export function chatSelfId(role) {
  if (role === 'student') return DEMO_STUDENT_ID;
  if (role === 'teacher') return currentTeacherId();
  return ADMIN_USER.id;
}

let directory;
/** Everyone who can be found by name: id → { id, name, role }. Blocked accounts are left out. */
export function chatDirectory() {
  if (directory) return directory;
  directory = new Map();
  for (const u of allUsers) directory.set(u.id, { id: u.id, name: fullName(u), role: u.role });
  directory.set(ADMIN_USER.id, { id: ADMIN_USER.id, name: `${ADMIN_USER.firstName} ${ADMIN_USER.lastName}`, role: 'admin' });
  for (const u of platformUsers) {
    if (u.status === 'blocked') directory.delete(u.id);
    else if (!directory.has(u.id)) directory.set(u.id, { id: u.id, name: u.name, role: u.role });
  }
  return directory;
}

export function chatPerson(id) {
  return chatDirectory().get(id);
}

/** Contacts from shared courses: peerId → [courseId]. */
function contactCourses(role, me) {
  const map = new Map();
  const add = (peer, courseId) => {
    if (!peer || peer === me || !chatDirectory().has(peer)) return;
    if (!map.has(peer)) map.set(peer, []);
    if (!map.get(peer).includes(courseId)) map.get(peer).push(courseId);
  };
  if (role === 'student') {
    for (const id of studentCourseIds(me)) add(courses.find((c) => c.id === id)?.teacherId, id);
  } else if (role === 'teacher') {
    for (const id of teacherCourseIds(me)) for (const s of enrolledStudentIds(id)) add(s, id);
  }
  return map;
}

const allMessages = () => [...seedChatMessages, ...S().chatMessages];
const readAt = (me, peer) => S().chatRead[`${me}:${peer}`] ?? seedChatRead[`${me}:${peer}`] ?? '';

/** Messages between two people, oldest first. */
export function chatThread(me, peer) {
  return allMessages()
    .filter((m) => (m.from === me && m.to === peer) || (m.from === peer && m.to === me))
    .sort((a, b) => a.time.localeCompare(b.time));
}

function unreadIn(thread, me, peer) {
  const seen = readAt(me, peer);
  return thread.filter((m) => m.from === peer && m.time > seen).length;
}

/**
 * The chat list for a role: every contact (even before the first message) and
 * everyone the person has already written with. Newest conversation first,
 * then contacts not written to yet, by name.
 * Each item: { id, name, role, courseIds, contact, last, unread }.
 */
export function chatList(role) {
  const me = chatSelfId(role);
  const contacts = contactCourses(role, me);
  const ids = new Set(contacts.keys());
  for (const m of allMessages()) {
    if (m.from === me && chatDirectory().has(m.to)) ids.add(m.to);
    if (m.to === me && chatDirectory().has(m.from)) ids.add(m.from);
  }
  return [...ids]
    .map((id) => {
      const thread = chatThread(me, id);
      return {
        ...chatPerson(id),
        courseIds: contacts.get(id) ?? [],
        contact: contacts.has(id),
        last: thread[thread.length - 1] ?? null,
        unread: unreadIn(thread, me, id),
      };
    })
    .sort((a, b) => {
      if (a.last && b.last) return b.last.time.localeCompare(a.last.time);
      if (a.last || b.last) return a.last ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

/** Unread messages across all chats (the sidebar badge). */
export function chatUnreadTotal(role) {
  const me = chatSelfId(role);
  const peers = new Set(allMessages().filter((m) => m.to === me).map((m) => m.from));
  let n = 0;
  for (const p of peers) if (chatDirectory().has(p)) n += unreadIn(chatThread(me, p), me, p);
  return n;
}

/**
 * True when the query starts the first or last name ("ar" finds Armen and Arsen,
 * not Vardanyan), or the whole name ("armen s").
 */
export function nameMatches(name, query) {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return true;
  const n = name.toLowerCase();
  return n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q));
}

/** People outside the chat list whose name matches the query. */
export function searchPeople(role, query, listed) {
  if (!query.trim()) return [];
  const me = chatSelfId(role);
  const skip = new Set(listed.map((x) => x.id));
  return [...chatDirectory().values()]
    .filter((p) => p.id !== me && !skip.has(p.id) && nameMatches(p.name, query))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Mark a chat as read up to now. Does nothing when it has no unread messages. */
export function markChatRead(role, peer) {
  const me = chatSelfId(role);
  if (unreadIn(chatThread(me, peer), me, peer) === 0) return;
  update('chatRead', (r) => ({ ...r, [`${me}:${peer}`]: nowStamp() }));
}

export function sendChatMessage(role, peer, text) {
  const me = chatSelfId(role);
  const body = text.trim();
  if (!body || !peer) return;
  update('chatMessages', (list) => [...list, { id: newId('cm'), from: me, to: peer, text: body, time: nowStamp() }]);
}
