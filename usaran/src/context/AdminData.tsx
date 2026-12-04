import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AdminEvent, CourseReview, PlatformCategory, PlatformUser, ReviewStatus } from '../types';
import { ADMIN_NAME, adminEvents, courseReviews, platformCategories, platformUsers } from '../data/admin';
import { TODAY } from '../lib/format';

/**
 * In-memory admin state: user directory, course review queue, categories and
 * the activity log. Like the rest of the demo it resets on page reload.
 */
interface AdminDataApi {
  users: PlatformUser[];
  reviews: CourseReview[];
  categories: PlatformCategory[];
  events: AdminEvent[];
  pendingCourses: CourseReview[];
  pendingApplications: PlatformUser[];
  /** Published / rejected during this visit, added to the illustrative monthly totals. */
  session: { approved: number; rejected: number };
  addUser: (user: PlatformUser) => void;
  updateUser: (id: string, patch: Partial<PlatformUser>, log?: string) => void;
  decideReview: (id: string, status: Exclude<ReviewStatus, 'pending'>, comment?: string) => void;
  saveCategory: (category: PlatformCategory, isNew: boolean) => void;
  log: (text: string) => void;
}

const Ctx = createContext<AdminDataApi | null>(null);

export const NOW = TODAY.toISOString();

const VERB: Record<Exclude<ReviewStatus, 'pending'>, string> = {
  published: 'approved and published',
  returned: 'returned for changes',
  rejected: 'rejected',
};

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState(platformUsers);
  const [reviews, setReviews] = useState(courseReviews);
  const [categories, setCategories] = useState(platformCategories);
  const [events, setEvents] = useState(adminEvents);
  const [session, setSession] = useState({ approved: 0, rejected: 0 });
  const nextId = useRef(1);

  const api = useMemo<AdminDataApi>(() => {
    const log = (text: string) => setEvents((list) => [{ id: `new-${nextId.current++}`, actor: ADMIN_NAME, text, time: NOW }, ...list]);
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

export function useAdminData(): AdminDataApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAdminData must be used inside AdminDataProvider');
  return ctx;
}
