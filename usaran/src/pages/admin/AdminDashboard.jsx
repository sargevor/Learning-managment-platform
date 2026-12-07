import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, BookOpen, Download, Megaphone, ShieldCheck, Star, Tag, UserPlus, Users } from 'lucide-react';
import { useAdminData, NOW } from '../../context/AdminData';
import { useToast } from '../../context/ToastContext';
import { ADMIN_USER, PLATFORM, TEACHER_NAMES, monthlySignups, rankedCourses, weeklySignups } from '../../data/admin';
import { BarChart, ChartCard } from '../../components/charts/Charts';
import { AdminMeta, EventRow, ShareBars, shortAgo } from '../../components/admin/AdminBits';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Card, PageHeader, Segmented } from '../../components/ui/Misc';
import { Input, Select, Textarea } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Overlay';
import { StatCard } from '../../components/ui/StatCard';
import { TODAY, dateText, formatNumber, longDayLabel } from '../../lib/format';

function greeting() {
  const h = TODAY.getHours();
  return h < 12 ? 'Good morning, {name}' : h < 18 ? 'Good afternoon, {name}' : 'Good evening, {name}';
}

export function AdminDashboard() {
  const { t: translate, language } = useLanguage();
  const todayLabel = longDayLabel(TODAY);
  const toast = useToast();
  const { pendingCourses, pendingApplications, events, categories, reviews } = useAdminData();
  const [range, setRange] = useState('weeks');
  const [announcing, setAnnouncing] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const queue = [
    ...pendingCourses.map((r) => ({
      id: r.id,
      icon: BookOpen,
      title: r.title,
      sub: `${translate(r.kind === "new" ? "New course" : "Course update")} · ${r.teacher}`,
      time: r.submittedAt,
      to: `/admin/courses?review=${r.id}`,
    })),
    ...pendingApplications.map((u) => ({
      id: u.id,
      icon: UserPlus,
      title: u.name,
      sub: `${translate("Teacher application")} · ${u.application?.subject ?? ""}`,
      time: u.application?.appliedAt ?? u.joinedAt,
      to: `/admin/users?user=${u.id}`,
    })),
  ].sort((a, b) => b.time.localeCompare(a.time));

  const publishedNow = reviews.filter((r) => r.kind === 'new' && r.status === 'published' && r.decidedAt === NOW).length;
  const totalCourses = categories.reduce((n, c) => n + c.courseCount, 0) + publishedNow;
  const topCategories = [...categories].sort((a, b) => b.courseCount - a.courseCount).slice(0, 5);
  const topCourses = rankedCourses().slice(0, 4);
  const signups = range === 'weeks' ? weeklySignups : monthlySignups;
  const signupTotal = signups.reduce((n, p) => n + p.value, 0);

  return (
    <>
      <PageHeader
        title={translate(greeting(), { name: ADMIN_USER.firstName })}
        description={<AdminMeta>{translate("Administrator ·")} {todayLabel}</AdminMeta>}
      />

      <div className="quick-links" style={{ marginBottom: 20 }}>
        <Link to="/admin/users?new=1" className="quick-link t-sky">
          <span className="list-row__icon"><UserPlus /></span>
          <span>{translate("New user")}<span className="quick-link__sub">{translate("Add a student, teacher or admin")}</span></span>
        </Link>
        <Link to="/admin/settings?category=new" className="quick-link t-mint">
          <span className="list-row__icon"><Tag /></span>
          <span>{translate("New category")}<span className="quick-link__sub">{translate("Group courses in the catalog")}</span></span>
        </Link>
        <button type="button" className="quick-link t-peach" onClick={() => setAnnouncing(true)}>
          <span className="list-row__icon"><Megaphone /></span>
          <span>{translate("Announcement")}<span className="quick-link__sub">{translate("Message students and teachers")}</span></span>
        </button>
        <button type="button" className="quick-link t-lilac" onClick={() => toast.info('Export started', 'This is a demo, so no file is created.')}>
          <span className="list-row__icon"><Download /></span>
          <span>{translate("Export data")}<span className="quick-link__sub">{translate("Users, courses and grades")}</span></span>
        </button>
      </div>

      <div className="adm-top">
        <section className="adm-queue" aria-labelledby="queue-title">
          <div className="adm-queue__head">
            <div>
              <span className="adm-queue__kicker" id="queue-title"><ShieldCheck aria-hidden="true" />{translate("Approval queue")}</span>
              <div className="adm-queue__count">
                <strong>{queue.length}</strong>
                <span>{queue.length === 1 ? translate("item waiting") : translate("items waiting")}</span>
              </div>
              <div className="adm-queue__sub">
                {translate("Courses: {courses} · Teacher applications: {applications}", { courses: pendingCourses.length, applications: pendingApplications.length })}
              </div>
            </div>
            <ButtonLink to="/admin/courses" variant="secondary" iconRight={<ArrowRight />}>{translate("Open queue")}</ButtonLink>
          </div>
          {queue.length === 0 ? (
            <div className="adm-queue__empty">{translate("Nothing is waiting for review. New courses and teacher applications will appear here.")}</div>
          ) : (
            <div className="adm-queue__list">
              {queue.slice(0, 3).map((item) => (
                <Link key={item.id} to={item.to} className="adm-queue__item">
                  <span className="adm-queue__icon" aria-hidden="true"><item.icon /></span>
                  <span className="grow">
                    <strong>{item.title}</strong>
                    <small>{item.sub}</small>
                  </span>
                  <span className="adm-queue__time">{shortAgo(item.time)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="grid grid-2" style={{ ['--gap' ]: '16px' }}>
          <StatCard label={translate("Users")} value={formatNumber(PLATFORM.users)} icon={<Users />} tone="navy" meta={<><span className="up">+{PLATFORM.usersThisMonth}</span> {translate("this month")}</>} />
          <StatCard label={translate("Courses")} value={totalCourses} icon={<BookOpen />} meta={<><span className="up">+{PLATFORM.coursesThisMonth + publishedNow}</span> {translate("this month")}</>} />
          <StatCard label={translate("Active today")} value={formatNumber(PLATFORM.activeToday)} icon={<Activity />} tone="success" meta={translate("{pct}% of all users", { pct: Math.round((PLATFORM.activeToday / PLATFORM.users) * 100) })} />
          <StatCard label={translate("Average rating")} value={PLATFORM.avgRating} icon={<Star />} tone="warning" meta={translate("{count} ratings", { count: formatNumber(PLATFORM.ratings) })} />
        </div>
      </div>

      <div className="grid grid-main-aside mb-20">
        <ChartCard
          title={translate("New sign-ups")}
          subtitle={`${translate(range === 'weeks' ? 'Last 12 weeks' : 'Last 12 months')} · ${translate("{count} sign-ups", { count: formatNumber(signupTotal) })}`}
          actions={<Segmented label={translate("Period")} value={range} onChange={setRange} items={[{ key: 'weeks', label: translate("12 weeks") }, { key: 'year', label: translate("Year") }]} />}
        >
          <BarChart labels={signups.map((p) => (p.date ? dateText(p.date, { day: 'numeric', month: 'short' }) : translate(p.label)))} series={[{ name: translate('Sign-ups'), values: signups.map((p) => p.value) }]} highlightLast height={250} ariaLabel={translate(range === 'weeks' ? 'New sign-ups per week' : 'New sign-ups per month')} />
        </ChartCard>

        <Card title={translate("Recent activity")} actions={<Button variant="ghost" size="sm" onClick={() => setShowLog(true)}>{translate("View all")}</Button>} padded={false}>
          <div className="list">
            {events.slice(0, 5).map((e) => <EventRow key={e.id} event={e} />)}
          </div>
        </Card>
      </div>

      <div className="grid grid-3">
        <Card title={translate("Accounts by role")} subtitle={translate("{count} accounts", { count: formatNumber(PLATFORM.users) })}>
          <ShareBars
            max={100}
            items={[
              { label: translate("Students"), value: (PLATFORM.students / PLATFORM.users) * 100, sub: `${((PLATFORM.students / PLATFORM.users) * 100).toFixed(1)}%`, display: formatNumber(PLATFORM.students) },
              { label: translate("Teachers"), value: (PLATFORM.teachers / PLATFORM.users) * 100, sub: `${((PLATFORM.teachers / PLATFORM.users) * 100).toFixed(1)}%`, display: formatNumber(PLATFORM.teachers), color: 'var(--accent-600)' },
              { label: translate("Admins"), value: (PLATFORM.admins / PLATFORM.users) * 100, sub: `${((PLATFORM.admins / PLATFORM.users) * 100).toFixed(1)}%`, display: String(PLATFORM.admins), color: 'var(--periwinkle)' },
            ]}
          />
        </Card>

        <Card title={translate("Categories")} subtitle={translate("{count} courses", { count: totalCourses })} actions={<ButtonLink to="/admin/settings?section=categories" variant="ghost" size="sm">{translate("Manage")}</ButtonLink>}>
          <ShareBars
            max={topCategories[0]?.courseCount ?? 1}
            items={topCategories.map((c, i) => ({ label: c.name, value: c.courseCount, color: ['var(--navy-900)', 'var(--accent-600)', 'var(--periwinkle)', '#b7bfee', '#cdd3f4'][i] }))}
          />
        </Card>

        <Card title={translate("Top courses")} subtitle={translate("By number of students")} actions={<ButtonLink to="/admin/reports" variant="ghost" size="sm">{translate("Report")}</ButtonLink>} padded={false}>
          <div className="list">
            {topCourses.map(({ course, completion }, i) => (
              <Link key={course.id} to={`/admin/catalog/${course.id}`} className="list-row">
                <span className={i === 0 ? 'adm-rank adm-rank--top' : 'adm-rank'}>{i + 1}</span>
                <div className="grow">
                  <div className="list-row__title">{course.title}</div>
                  <div className="list-row__sub">{formatNumber(course.enrolled)} {translate("students ·")} {TEACHER_NAMES[course.teacherId]}</div>
                </div>
                <span className="badge badge--accent" title={translate("Completion rate")}>{completion}%</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <Announcement open={announcing} onClose={() => setAnnouncing(false)} />

      <Modal open={showLog} onClose={() => setShowLog(false)} title={translate("Activity log")} description={translate("Everything admins, teachers and the system did recently.")} size="lg">
        <div className="list" style={{ margin: '0 -12px' }}>
          {events.map((e) => <EventRow key={e.id} event={e} />)}
        </div>
      </Modal>
    </>
  );
}

const AUDIENCE = { everyone: 'all users', students: 'students', teachers: 'teachers' };

function Announcement({ open, onClose }) {
  const { t: translate } = useLanguage();
  const toast = useToast();
  const { log } = useAdminData();
  const [audience, setAudience] = useState('everyone');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});

  const send = () => {
    const next = {};
    if (!title.trim()) next.title = 'Add a title';
    if (message.trim().length < 10) next.message = 'Write at least 10 characters';
    setErrors(next);
    if (Object.keys(next).length) return;
    log(`sent the announcement "${title.trim()}" to ${AUDIENCE[audience]}`);
    toast.success(translate("Announcement sent"), translate("In this demo it is only added to the activity log."));
    setTitle('');
    setMessage('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={translate("New announcement")}
      description={translate("Shown on the dashboard of everyone in the audience.")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{translate("Cancel")}</Button>
          <Button variant="primary" icon={<Megaphone />} onClick={send}>{translate("Send")}</Button>
        </>
      }
    >
      <div className="stack" style={{ ['--gap' ]: '16px' }}>
        <Select label={translate("Audience")} value={audience} onChange={(e) => setAudience(e.target.value)} options={[{ value: 'everyone', label: translate("Everyone") }, { value: 'students', label: translate("Students only") }, { value: 'teachers', label: translate("Teachers only") }]} />
        <Input label={translate("Title")} value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder={translate("e.g. Planned maintenance on Saturday")} required />
        <Textarea label={translate("Message")} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} error={errors.message} required />
      </div>
    </Modal>
  );
}
