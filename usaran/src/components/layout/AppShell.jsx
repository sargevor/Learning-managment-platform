import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, BookOpen, ClipboardList, FileQuestion, GraduationCap, House, LibraryBig, LogOut, Presentation, Repeat,
  Search, Settings, SquareCheckBig, TrendingUp, User, Users, X, ShieldCheck, BookCheck,
} from 'lucide-react';

import { BrandMark } from './Brand';
import { Dropdown } from '../ui/Overlay';
import { Avatar } from '../ui/Misc';
import { DemoNote } from '../ui/Visual';
import { notifications } from '../../data/analytics';
import { assignments, assignmentStatusFor, pendingTeacherSubmissions, studentSubmission } from '../../data/assignments';
import { getEnrolledCourses } from '../../data/enrollments';
import { useDemoSession } from '../../context/DemoSession';
import { useAdminData } from '../../context/AdminData';
import { ADMIN_USER, adminNotifications } from '../../data/admin';
import { useToast } from '../../context/ToastContext';
import { cx, relativeTime } from '../../lib/format';

/* ---------- Page title in the top bar ---------- */

const TitleSlot = createContext(null);

/** True inside the app shell, so page headers can hand their title to the top bar. */
export const InShell = createContext(false);

/**
 * Puts the page title (and a short icon meta line) into the shell's top bar,
 * on the same row as search, role switch, notifications and avatar.
 * Use once per app page: <ShellTitle title="My courses" meta={<>…</>} />
 */
export function ShellTitle({ title, meta }) {
  const slot = useContext(TitleSlot);
  if (!slot) return null;
  return createPortal(
    <>
      <h1>{title}</h1>
      {meta && <div className="topbar2__meta">{meta}</div>}
    </>,
    slot,
  );
}

/* ---------- Navigation ---------- */

function useNav(role) {
  const { pendingCourses, pendingApplications } = useAdminData();
  const courseQueue = pendingCourses.length;
  const applicationQueue = pendingApplications.length;
  return useMemo(() => {
    if (role === 'admin') {
      return [
        { to: '/admin/dashboard', label: 'Home', icon: House, end: true },
        { to: '/admin/users', label: 'Users', icon: Users, badge: applicationQueue },
        { to: '/admin/courses', label: 'Approval', icon: BookCheck, badge: courseQueue },
        { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
        { to: '/courses', label: 'Catalog', icon: LibraryBig },
      ];
    }
    if (role === 'student') {
      const enrolledIds = getEnrolledCourses().map((e) => e.course.id);
      const open = assignments
        .filter((a) => enrolledIds.includes(a.courseId))
        .filter((a) => ['not-started', 'draft'].includes(assignmentStatusFor(a, studentSubmission(a.id)))).length;
      return [
        { to: '/student/dashboard', label: 'Home', icon: House, end: true },
        { to: '/student/courses', label: 'Courses', icon: BookOpen },
        { to: '/student/assignments', label: 'Tasks', icon: ClipboardList, badge: open },
        { to: '/student/quizzes', label: 'Quizzes', icon: FileQuestion },
        { to: '/student/grades', label: 'Grades', icon: GraduationCap },
        { to: '/student/progress', label: 'Progress', icon: TrendingUp },
        { to: '/courses', label: 'Catalog', icon: LibraryBig },
      ];
    }
    const pending = pendingTeacherSubmissions().length;
    return [
      { to: '/teacher/dashboard', label: 'Home', icon: House, end: true },
      { to: '/teacher/courses', label: 'Courses', icon: BookOpen },
      { to: '/teacher/assignments', label: 'Tasks', icon: ClipboardList },
      { to: '/teacher/quizzes', label: 'Quizzes', icon: FileQuestion },
      { to: '/teacher/grading', label: 'Grading', icon: SquareCheckBig, badge: pending },
      { to: '/teacher/students', label: 'Students', icon: Users },
      { to: '/teacher/reports', label: 'Reports', icon: BarChart3 },
    ];
  }, [role, courseQueue, applicationQueue]);
}

export function AppShell({ role }) {
  const [slot, setSlot] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [readIds, setReadIds] = useState(new Set());
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { student, teacher } = useDemoSession();
  const user = role === 'admin' ? ADMIN_USER : role === 'student' ? student : teacher;
  const name = `${user.firstName} ${user.lastName}`;
  const nav = useNav(role);
  const notes = [...notifications, ...adminNotifications].filter((n) => n.role === role);
  const unread = notes.filter((n) => n.unread && !readIds.has(n.id)).length;

  useEffect(() => {
    window.scrollTo(0, 0);
    setSearchOpen(false);
  }, [pathname]);

  const runSearch = () => {
    const q = query.trim();
    const target = role === 'admin' ? '/admin/users' : `/${role}/courses`;
    navigate(`${target}?q=${encodeURIComponent(q)}`);
  };

  return (
    <TitleSlot.Provider value={slot}>
      <InShell.Provider value>
      <div className="app">
        <nav className="rail" aria-label="Main">
          <Link to={`/${role}/dashboard`} className="rail__logo" aria-label="LearnSpace home">
            <BrandMark light />
          </Link>
          <div className="rail__items">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className="rail__link">
                <item.icon aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge ? <b className="rail__badge" aria-label={`${item.badge} new`}>{item.badge}</b> : null}
              </NavLink>
            ))}
          </div>
          <NavLink to={`/${role}/settings`} className="rail__link rail__settings" aria-label="Settings">
            <Settings aria-hidden="true" />
            <span>Settings</span>
          </NavLink>
        </nav>

        <div className="app__main">
          <header className="topbar2">
            <div className="topbar2__title" ref={setSlot} />

            {searchOpen ? (
              <form
                className="topbar2__search"
                role="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  runSearch();
                }}
              >
                <Search aria-hidden="true" />
                <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={role === 'admin' ? 'Search users' : role === 'student' ? 'Search my courses' : 'Search courses'} aria-label={role === 'admin' ? 'Search users' : 'Search courses'} />
                <button type="button" className="round-btn round-btn--plain" aria-label="Close search" onClick={() => setSearchOpen(false)}>
                  <X />
                </button>
              </form>
            ) : (
              <button type="button" className="round-btn" aria-label="Search" onClick={() => setSearchOpen(true)}>
                <Search />
              </button>
            )}

            <div className="role-switch2" role="group" aria-label="Role">
              <Link to="/student/dashboard" className={cx(role === 'student' && 'active')}>
                <GraduationCap aria-hidden="true" />
                <span>Student</span>
              </Link>
              <Link to="/teacher/dashboard" className={cx(role === 'teacher' && 'active')}>
                <Presentation aria-hidden="true" />
                <span>Teacher</span>
              </Link>
              <Link to="/admin/dashboard" className={cx(role === 'admin' && 'active')}>
                <ShieldCheck aria-hidden="true" />
                <span>Admin</span>
              </Link>
            </div>

            <Dropdown
              width={340}
              trigger={({ toggle, open }) => (
                <button type="button" className="round-btn" onClick={toggle} aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
                  <Bell />
                  {unread > 0 && <span className="round-btn__dot" />}
                </button>
              )}
            >
              {(close) => (
                <>
                  <div className="dropdown__head row row--between">
                    <strong className="small">Notifications</strong>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setReadIds(new Set(notes.map((n) => n.id)))}>
                      Mark all read
                    </button>
                  </div>
                  {notes.map((n) => {
                    const isUnread = n.unread && !readIds.has(n.id);
                    return (
                      <Link
                        key={n.id}
                        to={n.to}
                        className="dropdown__item"
                        style={{ alignItems: 'flex-start' }}
                        onClick={() => {
                          setReadIds((s) => new Set(s).add(n.id));
                          close();
                        }}
                      >
                        <span className={cx('note-dot', isUnread && 'is-unread')} aria-hidden="true" />
                        <span style={{ minWidth: 0 }}>
                          <span className="strong" style={{ display: 'block', color: 'var(--navy-900)' }}>{n.title}</span>
                          <span className="xs muted">{relativeTime(n.time)}</span>
                        </span>
                      </Link>
                    );
                  })}
                </>
              )}
            </Dropdown>

            <Dropdown
              trigger={({ toggle, open }) => (
                <button type="button" className="avatar-btn" onClick={toggle} aria-expanded={open} aria-label="User menu">
                  <Avatar name={name} size={44} />
                </button>
              )}
            >
              {(close) => (
                <>
                  <div className="dropdown__head row">
                    <Avatar name={name} size={40} />
                    <div style={{ minWidth: 0 }}>
                      <div className="strong small">{name}</div>
                      <div className="xs muted">{user.email}</div>
                    </div>
                  </div>
                  <div className="dropdown__sep" />
                  {role !== 'admin' && (
                    <Link className="dropdown__item" to={`/${role}/profile`} onClick={close}>
                      <User />
                      My profile
                    </Link>
                  )}
                  <Link className="dropdown__item" to={`/${role}/settings`} onClick={close}>
                    <Settings />
                    {role === 'admin' ? 'Platform settings' : 'Settings'}
                  </Link>
                  <Link className="dropdown__item" to={role === 'teacher' ? '/student/dashboard' : '/teacher/dashboard'} onClick={close}>
                    <Repeat />
                    Switch to {role === 'teacher' ? 'student' : 'teacher'}
                  </Link>
                  <div className="dropdown__sep" />
                  <button
                    type="button"
                    className="dropdown__item dropdown__item--danger"
                    onClick={() => {
                      close();
                      toast.info('You left the demo', 'Nothing was saved.');
                      navigate('/login');
                    }}
                  >
                    <LogOut />
                    Sign out
                  </button>
                </>
              )}
            </Dropdown>
          </header>

          <main className="app__content" id="main">
            <Outlet />
            <DemoNote />
          </main>
        </div>
      </div>
      </InShell.Provider>
    </TitleSlot.Provider>
  );
}
