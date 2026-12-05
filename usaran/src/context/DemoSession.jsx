import { createContext, useContext, useMemo, useState } from 'react';
import { students, teachers, DEMO_STUDENT_ID, DEMO_TEACHER_ID } from '../data/users';

/**
 * In-memory demo session. Nothing here is persisted or verified —
 * a page reload restores the original mock data.
 */

const Ctx = createContext  (null);

export function DemoSessionProvider({ children }) {
  const [student, setStudent] = useState(() => students.find((s) => s.id === DEMO_STUDENT_ID));
  const [teacher, setTeacher] = useState(() => teachers.find((t) => t.id === DEMO_TEACHER_ID));
  const [lastAttempt, setLastAttempt] = useState();
  const [completedLessons, setCompleted] = useState(new Set());

  const api = useMemo(
    () => ({
      student,
      teacher,
      updateUser: (role, patch) => (role === 'student' ? setStudent((u) => ({ ...u, ...patch })) : setTeacher((u) => ({ ...u, ...patch }))),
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
    [student, teacher, lastAttempt, completedLessons],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useDemoSession()  {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDemoSession must be used inside DemoSessionProvider');
  return ctx;
}
