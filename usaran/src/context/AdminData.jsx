import { createContext, useContext, useMemo, useRef, useState } from 'react';
import { ADMIN_NAME, adminEvents, courseReviews, platformCategories, platformUsers } from '../data/admin';
import { TODAY } from '../lib/format';

/**
 * In-memory admin state: user directory, course review queue, categories and
 * the activity log. Like the rest of the demo it resets on page reload.
 */

const Ctx = createContext  (null);

export const NOW = TODAY.toISOString();

const VERB    = {
  published: 'approved and published',
  returned: 'returned for changes',
  rejected: 'rejected',
};

export function AdminDataProvider({ children }) {
  const [users, setUsers] = useState(platformUsers);
  const [reviews, setReviews] = useState(courseReviews);
  const [categories, setCategories] = useState(platformCategories);
  const [events, setEvents] = useState(adminEvents);
  const [session, setSession] = useState({ approved: 0, rejected: 0 });
  const nextId = useRef(1);

  const api = useMemo(() => {
    const log = (text) => setEvents((list) => [{ id: `new-${nextId.current++}`, actor: ADMIN_NAME, text, time: NOW }, ...list]);
    return {
      users,
      reviews,
      categories,
      events,
      pendingCourses: reviews.filter((r) => r.status === 'pending'),
      pendingApplications: users.filter((u) => u.status === 'pending'),
      session,
      log,
      addUser: (user) => {
        setUsers((list) => [user, ...list]);
        log(`added ${user.name} as ${user.role === 'admin' ? 'an admin' : `a ${user.role}`}`);
      },
      updateUser: (id, patch, text) => {
        setUsers((list) => list.map((u) => (u.id === id ? { ...u, ...patch } : u)));
        if (text) log(text);
      },
      decideReview: (id, status, comment) => {
        const review = reviews.find((r) => r.id === id);
        if (!review) return;
        setReviews((list) => list.map((r) => (r.id === id ? { ...r, status, comment: comment || undefined, decidedAt: NOW } : r)));
        if (status === 'published') setSession((s) => ({ ...s, approved: s.approved + 1 }));
        if (status === 'rejected') setSession((s) => ({ ...s, rejected: s.rejected + 1 }));
        log(`${VERB[status]} "${review.title}"`);
      },
      saveCategory: (category, isNew) => {
        setCategories((list) => (isNew ? [...list, category] : list.map((c) => (c.id === category.id ? category : c))));
        log(isNew ? `added the "${category.name}" category` : `edited the "${category.name}" category`);
      },
    };
  }, [users, reviews, categories, events, session]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAdminData()  {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAdminData must be used inside AdminDataProvider');
  return ctx;
}
