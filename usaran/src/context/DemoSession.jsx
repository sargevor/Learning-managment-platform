import { createContext, useContext, useMemo, useState } from 'react';

import { students, teachers, DEMO_STUDENT_ID } from '../data/users';
import { currentTeacherId, useLms } from '../lib/lms';

/**
 * In-memory demo session. Nothing here is persisted or verified —
 * a page reload restores the original mock data.
 */

const Ctx = createContext(null);

export function DemoSessionProvider({ children }) {
  const [student, setStudent] = useState(() => students.find((s) => s.id === DEMO_STUDENT_ID));
  // The teacher follows the one signed in (lib/lms); profile edits are kept per teacher.
  useLms();
  const teacherId = currentTeacherId();
  const [teacherEdits, setTeacherEdits] = useState({});
  const teacher = useMemo(() => ({ ...teachers.find((t) => t.id === teacherId), ...teacherEdits[teacherId] }), [teacherId, teacherEdits]);
  const [lastAttempt, setLastAttempt] = useState();
  const [completedLessons, setCompleted] = useState(new Set());

  const api = useMemo(
    () => ({
      student,
      teacher,
      updateUser: (role, patch) => (role === 'student' ? setStudent((u) => ({ ...u, ...patch })) : setTeacherEdits((m) => ({ ...m, [teacherId]: { ...m[teacherId], ...patch } }))),
      lastAttempt,
      setLastAttempt,
      completedLessons,
      toggleLesson: (id, done) =>
        setCompleted((prev) => {
          const next = new Set(prev);
          const shouldAdd = done ?? !next.has(id);
          if (shouldAdd) next.add(id);
          else next.delete(id);
          return next;
        }),
    }),
    [student, teacher, teacherId, lastAttempt, completedLessons],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useDemoSession() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDemoSession must be used inside DemoSessionProvider');
  return ctx;
}
