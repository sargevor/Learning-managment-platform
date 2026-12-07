import { useLanguage } from '../../i18n/LanguageProvider';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, BookCheck, BookOpen, CalendarDays, ClipboardList, GraduationCap, House, LibraryBig, ListChecks, LogOut,
  MessagesSquare, Presentation, Repeat, Search, Settings, ShieldCheck, SquareCheckBig, TrendingUp, User, Users, X,
} from 'lucide-react';

import { BrandMark } from './Brand';
import { Dropdown } from '../ui/Overlay';
import { Avatar } from '../ui/Misc';
import { DemoNote } from '../ui/Visual';
import { notifications } from '../../data/analytics';
import {
  assignments, assignmentStatus, dynamicNotifications, markNotificationsRead, notifyRisks, pendingSubmissionCount, searchLessons,
  currentTeacherId, setCurrentTeacher, studentCourseIds, teacherCourseIds, unansweredThreads, useLms,
} from '../../lib/lms';
import { fullName, teachers } from '../../data/users';
import { chatUnreadTotal } from '../../lib/chat';
import { LESSON_ICONS } from '../course/CourseBits';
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
  const version = useLms();
  const { pendingCourses, pendingApplications } = useAdminData();
  const courseQueue = pendingCourses.length;
  const applicationQueue = pendingApplications.length;
  return useMemo(() => {
    const messages = { to: `/${role}/messages`, label: 'Messages', icon: MessagesSquare, badge: chatUnreadTotal(role) };
    if (role === 'admin') {
      return [
        { to: '/admin/dashboard', label: 'Home', icon: House, end: true },
        { to: '/admin/users', label: 'Users', icon: Users, badge: applicationQueue },
        { to: '/admin/courses', label: 'Approval', icon: BookCheck, badge: courseQueue },
        { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
        messages,
        { to: '/admin/catalog', label: 'Catalog', icon: LibraryBig },
      ];
    }
    if (role === 'student') {
      const enrolledIds = studentCourseIds();
      const open = assignments
        .filter((a) => enrolledIds.includes(a.courseId))
        .filter((a) => ['not-started', 'draft', 'returned'].includes(assignmentStatus(a))).length;
      return [
        { to: '/student/dashboard', label: 'Home', icon: House, end: true },
        { to: '/student/courses', label: 'Courses', icon: BookOpen },
        { to: '/student/assignments', label: 'Tasks', icon: ClipboardList, badge: open },
        { to: '/student/quizzes', label: 'Quizzes', icon: ListChecks },
        { to: '/student/calendar', label: 'Calendar', icon: CalendarDays },
        messages,
        { to: '/student/grades', label: 'Grades', icon: GraduationCap },
        { to: '/student/progress', label: 'Progress', icon: TrendingUp },
        { to: '/student/catalog', label: 'Catalog', icon: LibraryBig },
      ];
    }
    const pending = pendingSubmissionCount() + unansweredThreads().length;
    return [
      { to: '/teacher/dashboard', label: 'Home', icon: House, end: true },
      { to: '/teacher/courses', label: 'Courses', icon: BookOpen },
      { to: '/teacher/assignments', label: 'Tasks', icon: ClipboardList },
      { to: '/teacher/quizzes', label: 'Quizzes', icon: ListChecks },
      { to: '/teacher/grading', label: 'Grading', icon: SquareCheckBig, badge: pending },
      { to: '/teacher/students', label: 'Students', icon: Users },
      messages,
      { to: '/teacher/reports', label: 'Reports', icon: BarChart3 },
    ];
    // `version` re-runs this when shared records change (badges stay live).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, courseQueue, applicationQueue, version]);
}

export function AppShell({ role }) {
  const { t: translate, language } = useLanguage();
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
  const version = useLms();
  /* Activity from this run (risk alerts, announcements, replies) first, then the sample notifications. */
  const notes = [
    ...dynamicNotifications(role),
    ...[...notifications, ...adminNotifications]
      .filter((n) => n.role === role && (!n.teacherId || n.teacherId === currentTeacherId()))
      .map((n) => ({ ...n, text: translate(n.text) })),
  ];
  const unread = notes.filter((n) => n.unread && !readIds.has(n.id)).length;
  const lessonHits = role === 'student' && searchOpen ? searchLessons(query) : [];

  useEffect(() => {
    window.scrollTo(0, 0);
    setSearchOpen(false);
  }, [pathname]);

  /* T10: tell the student when the shared rules flag a risk (each reason once per run). */
  useEffect(() => {
    if (role === 'student') notifyRisks();
  }, [role, version]);

  const readNote = (ids) => {
    setReadIds((s) => new Set([...s, ...ids]));
    markNotificationsRead(ids);
  };

  const runSearch = () => {
    const q = query.trim();
    const target = role === 'admin' ? '/admin/users' : `/${role}/courses`;
    navigate(`${target}?q=${encodeURIComponent(q)}`);
  };

  return (
    <TitleSlot.Provider value={slot}>
      <InShell.Provider value>
      <div className="app">
        <nav className="rail" aria-label={translate("Main")}>
          <Link to={`/${role}/dashboard`} className="rail__logo" aria-label={translate("LearnSpace home")}>
            <BrandMark light />
          </Link>
          <div className="rail__items">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className="rail__link">
                <item.icon aria-hidden="true" />
                <span>{translate(item.label)}</span>
                {item.badge ? <b className="rail__badge" aria-label={translate("New: {count}", { count: item.badge })}>{item.badge}</b> : null}
              </NavLink>
            ))}
          </div>
          <NavLink to={`/${role}/settings`} className="rail__link rail__settings" aria-label={translate("Settings")}>
            <Settings aria-hidden="true" />
            <span>{translate("Settings")}</span>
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
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={role === 'admin' ? translate("Search users") : role === 'student' ? translate("Search courses and lessons") : translate("Search courses")}
                  aria-label={role === 'admin' ? translate("Search users") : role === 'student' ? translate("Search courses and lessons") : translate("Search courses")}
                  aria-controls={role === 'student' ? 'lesson-results' : undefined}
                />
                {role === 'student' && query.trim().length >= 2 && (
                  <div id="lesson-results" className="ft-search" role="listbox" aria-label={translate("Lessons")}>
                    <div className="ft-search__head">{translate("Lessons")}</div>
                    {lessonHits.length === 0 ? (
                      <div className="ft-search__empty">{translate("No lessons match. Press Enter to search courses.")}</div>
                    ) : (
                      lessonHits.map((h) => {
                        const Icon = LESSON_ICONS[h.lesson.type] ?? BookOpen;
                        return (
                          <Link key={h.lesson.id} to={h.to} role="option" aria-selected="false" className="ft-search__item" onClick={() => setQuery('')}>
                            <Icon aria-hidden="true" />
                            <span>
                              <b>{h.lesson.title}</b>
                              <span>{h.course.title}</span>
                            </span>
                          </Link>
                        );
                      })
                    )}
                    <button type="submit" className="ft-search__all">{translate("Search courses for “{query}”", { query: query.trim() })}</button>
                  </div>
                )}
                <button type="button" className="round-btn round-btn--plain" aria-label={translate("Close search")} onClick={() => setSearchOpen(false)}>
                  <X />
                </button>
              </form>
            ) : (
              <button type="button" className="round-btn" aria-label={translate("Search")} onClick={() => setSearchOpen(true)}>
                <Search />
              </button>
            )}

            <div className="role-switch2" role="group" aria-label={translate("Role")}>
              <Link to="/student/dashboard" className={cx(role === 'student' && 'active')}>
                <GraduationCap aria-hidden="true" />
                <span>{translate("Student")}</span>
              </Link>
              <Link to="/teacher/dashboard" className={cx(role === 'teacher' && 'active')}>
                <Presentation aria-hidden="true" />
                <span>{translate("Teacher")}</span>
              </Link>
              <Link to="/admin/dashboard" className={cx(role === 'admin' && 'active')}>
                <ShieldCheck aria-hidden="true" />
                <span>{translate("Admin")}</span>
              </Link>
            </div>

            <Dropdown
              width={340}
              trigger={({ toggle, open }) => (
                <button type="button" className="round-btn" onClick={toggle} aria-expanded={open} aria-label={unread ? translate("Notifications, unread: {count}", { count: unread }) : translate("Notifications")}>
                  <Bell />
                  {unread > 0 && <span className="round-btn__dot" />}
                </button>
              )}
            >
              {(close) => (
                <>
                  <div className="dropdown__head row row--between">
                    <strong className="small">{translate("Notifications")}</strong>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => readNote(notes.map((n) => n.id))}>
                      {translate("Mark all read")}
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
                          readNote([n.id]);
                          close();
                        }}
                      >
                        <span className={cx('note-dot', isUnread && 'is-unread')} aria-hidden="true" />
                        <span style={{ minWidth: 0 }}>
                          <span className="strong" style={{ display: 'block', color: 'var(--navy-900)' }}>{translate(n.title, n.values)}</span>
                          {n.text && <span className="ft-note-text">{n.text}</span>}
                          <span className="xs muted">{relativeTime(n.time, language)}</span>
                        </span>
                      </Link>
                    );
                  })}
                </>
              )}
            </Dropdown>

            <Dropdown
              trigger={({ toggle, open }) => (
                <button type="button" className="avatar-btn" onClick={toggle} aria-expanded={open} aria-label={translate("User menu")}>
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
                      {translate("My profile")}
                    </Link>
                  )}
                  <Link className="dropdown__item" to={`/${role}/settings`} onClick={close}>
                    <Settings />
                    {role === 'admin' ? translate("Platform settings") : translate("Settings")}
                  </Link>
                  {role === 'teacher' && (
                    <>
                      <div className="dropdown__sep" />
                      <div className="ft-teacher-switch__label xs muted">{translate("Sign in as another teacher")}</div>
                      {teachers.filter((t) => t.id !== currentTeacherId()).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className="dropdown__item"
                          onClick={() => {
                            close();
                            setCurrentTeacher(t.id);
                            navigate('/teacher/dashboard');
                            toast.info(translate("Signed in as {name}", { name: fullName(t) }), translate("Showing courses and students for {name}.", { name: t.firstName }));
                          }}
                        >
                          <Avatar name={fullName(t)} size={24} />
                          <span>
                            {fullName(t)}
                            <span className="xs muted"> · {teacherCourseIds(t.id).length} {translate("courses")}</span>
                          </span>
                        </button>
                      ))}
                      <div className="dropdown__sep" />
                    </>
                  )}
                  <Link className="dropdown__item" to={role === 'teacher' ? '/student/dashboard' : '/teacher/dashboard'} onClick={close}>
                    <Repeat />
                    {translate(role === 'teacher' ? "Switch to student" : "Switch to teacher")}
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
                    {translate("Sign out")}
                  </button>
                </>
              )}
            </Dropdown>
          </header>

          <main className="app__content" id="main">
            {/* A different teacher signs in: rebuild the page from their own courses. */}
            <Outlet key={role === 'teacher' ? `teacher:${currentTeacherId()}` : role} />
            <DemoNote />
          </main>
        </div>
      </div>
      </InShell.Provider>
    </TitleSlot.Provider>
  );
}
