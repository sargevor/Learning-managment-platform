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
import { TODAY, formatNumber } from '../../lib/format';

function greeting(): string {
  const h = TODAY.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

const TODAY_LABEL = TODAY.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export function AdminDashboard() {
  const toast = useToast();
  const { pendingCourses, pendingApplications, events, categories, reviews } = useAdminData();
  const [range, setRange] = useState<'weeks' | 'year'>('weeks');
  const [announcing, setAnnouncing] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const queue = [
    ...pendingCourses.map((r) => ({
      id: r.id,
      icon: BookOpen,
      title: r.title,
      sub: `${r.kind === 'new' ? 'New course' : 'Course update'} · ${r.teacher}`,
      time: r.submittedAt,
      to: `/admin/courses?review=${r.id}`,
    })),
    ...pendingApplications.map((u) => ({
      id: u.id,
      icon: UserPlus,
      title: u.name,
      sub: `Teacher application · ${u.application?.subject ?? ''}`,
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
        title={`${greeting()}, ${ADMIN_USER.firstName}`}
        description={<AdminMeta>Administrator · {TODAY_LABEL}</AdminMeta>}
      />

      <div className="quick-links" style={{ marginBottom: 20 }}>
        <Link to="/admin/users?new=1" className="quick-link t-sky">
          <span className="list-row__icon"><UserPlus /></span>
          <span>New user<span className="quick-link__sub">Add a student, teacher or admin</span></span>
        </Link>
        <Link to="/admin/settings?category=new" className="quick-link t-mint">
          <span className="list-row__icon"><Tag /></span>
          <span>New category<span className="quick-link__sub">Group courses in the catalog</span></span>
        </Link>
        <button type="button" className="quick-link t-peach" onClick={() => setAnnouncing(true)}>
          <span className="list-row__icon"><Megaphone /></span>
          <span>Announcement<span className="quick-link__sub">Message students and teachers</span></span>
        </button>
        <button type="button" className="quick-link t-lilac" onClick={() => toast.info('Export started', 'This is a demo, so no file is created.')}>
          <span className="list-row__icon"><Download /></span>
          <span>Export data<span className="quick-link__sub">Users, courses and grades</span></span>
        </button>
      </div>

      <div className="adm-top">
        <section className="adm-queue" aria-labelledby="queue-title">
          <div className="adm-queue__head">
            <div>
              <span className="adm-queue__kicker" id="queue-title"><ShieldCheck aria-hidden="true" />Approval queue</span>
              <div className="adm-queue__count">
                <strong>{queue.length}</strong>
                <span>{queue.length === 1 ? 'item waiting' : 'items waiting'}</span>
              </div>
              <div className="adm-queue__sub">
                {pendingCourses.length} {pendingCourses.length === 1 ? 'course' : 'courses'} · {pendingApplications.length} teacher {pendingApplications.length === 1 ? 'application' : 'applications'}
              </div>
            </div>
            <ButtonLink to="/admin/courses" variant="secondary" iconRight={<ArrowRight />}>Open queue</ButtonLink>
          </div>
          {queue.length === 0 ? (
            <div className="adm-queue__empty">Nothing is waiting for review. New courses and teacher applications will appear here.</div>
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

        <div className="grid grid-2" style={{ ['--gap' as string]: '16px' }}>
          <StatCard label="Users" value={formatNumber(PLATFORM.users)} icon={<Users />} tone="navy" meta={<><span className="up">+{PLATFORM.usersThisMonth}</span> this month</>} />
          <StatCard label="Courses" value={totalCourses} icon={<BookOpen />} meta={<><span className="up">+{PLATFORM.coursesThisMonth + publishedNow}</span> this month</>} />
          <StatCard label="Active today" value={formatNumber(PLATFORM.activeToday)} icon={<Activity />} tone="success" meta={`${Math.round((PLATFORM.activeToday / PLATFORM.users) * 100)}% of all users`} />
          <StatCard label="Average rating" value={PLATFORM.avgRating} icon={<Star />} tone="warning" meta={`${formatNumber(PLATFORM.ratings)} ratings`} />
        </div>
      </div>

      <div className="grid grid-main-aside mb-20">
        <ChartCard
          title="New sign-ups"
          subtitle={`${range === 'weeks' ? 'Last 12 weeks' : 'Last 12 months'} · ${formatNumber(signupTotal)} sign-ups`}
          actions={<Segmented label="Period" value={range} onChange={setRange} items={[{ key: 'weeks', label: '12 weeks' }, { key: 'year', label: 'Year' }]} />}
        >
          <BarChart labels={signups.map((p) => p.label)} series={[{ name: 'Sign-ups', values: signups.map((p) => p.value) }]} highlightLast height={250} ariaLabel={`New sign-ups per ${range === 'weeks' ? 'week' : 'month'}`} />
        </ChartCard>

        <Card title="Recent activity" actions={<Button variant="ghost" size="sm" onClick={() => setShowLog(true)}>View all</Button>} padded={false}>
          <div className="list">
            {events.slice(0, 5).map((e) => <EventRow key={e.id} event={e} />)}
          </div>
        </Card>
      </div>

      <div className="grid grid-3">
        <Card title="Accounts by role" subtitle={`${formatNumber(PLATFORM.users)} accounts`}>
          <ShareBars
            max={100}
            items={[
              { label: 'Students', value: (PLATFORM.students / PLATFORM.users) * 100, sub: `${((PLATFORM.students / PLATFORM.users) * 100).toFixed(1)}%`, display: formatNumber(PLATFORM.students) },
              { label: 'Teachers', value: (PLATFORM.teachers / PLATFORM.users) * 100, sub: `${((PLATFORM.teachers / PLATFORM.users) * 100).toFixed(1)}%`, display: formatNumber(PLATFORM.teachers), color: 'var(--accent-600)' },
              { label: 'Admins', value: (PLATFORM.admins / PLATFORM.users) * 100, sub: `${((PLATFORM.admins / PLATFORM.users) * 100).toFixed(1)}%`, display: String(PLATFORM.admins), color: 'var(--periwinkle)' },
            ]}
          />
        </Card>

        <Card title="Categories" subtitle={`${totalCourses} courses`} actions={<ButtonLink to="/admin/settings?section=categories" variant="ghost" size="sm">Manage</ButtonLink>}>
          <ShareBars
            max={topCategories[0]?.courseCount ?? 1}
            items={topCategories.map((c, i) => ({ label: c.name, value: c.courseCount, color: ['var(--navy-900)', 'var(--accent-600)', 'var(--periwinkle)', '#b7bfee', '#cdd3f4'][i] }))}
          />
        </Card>

        <Card title="Top courses" subtitle="By number of students" actions={<ButtonLink to="/admin/reports" variant="ghost" size="sm">Report</ButtonLink>} padded={false}>
          <div className="list">
            {topCourses.map(({ course, completion }, i) => (
              <Link key={course.id} to={`/courses/${course.id}`} className="list-row">
                <span className={i === 0 ? 'adm-rank adm-rank--top' : 'adm-rank'}>{i + 1}</span>
                <div className="grow">
                  <div className="list-row__title">{course.title}</div>
                  <div className="list-row__sub">{formatNumber(course.enrolled)} students · {TEACHER_NAMES[course.teacherId]}</div>
                </div>
                <span className="badge badge--accent" title="Completion rate">{completion}%</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <Announcement open={announcing} onClose={() => setAnnouncing(false)} />

      <Modal open={showLog} onClose={() => setShowLog(false)} title="Activity log" description="Everything admins, teachers and the system did recently." size="lg">
        <div className="list" style={{ margin: '0 -12px' }}>
          {events.map((e) => <EventRow key={e.id} event={e} />)}
        </div>
      </Modal>
    </>
  );
}

const AUDIENCE: Record<string, string> = { everyone: 'all users', students: 'students', teachers: 'teachers' };

function Announcement({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const { log } = useAdminData();
  const [audience, setAudience] = useState('everyone');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ title?: string; message?: string }>({});

  const send = () => {
    const next: typeof errors = {};
    if (!title.trim()) next.title = 'Add a title';
    if (message.trim().length < 10) next.message = 'Write at least 10 characters';
    setErrors(next);
    if (Object.keys(next).length) return;
    log(`sent the announcement "${title.trim()}" to ${AUDIENCE[audience]}`);
    toast.success('Announcement sent', 'In this demo it is only added to the activity log.');
    setTitle('');
    setMessage('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New announcement"
      description="Shown on the dashboard of everyone in the audience."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon={<Megaphone />} onClick={send}>Send</Button>
        </>
      }
    >
      <div className="stack" style={{ ['--gap' as string]: '16px' }}>
        <Select label="Audience" value={audience} onChange={(e) => setAudience(e.target.value)} options={[{ value: 'everyone', label: 'Everyone' }, { value: 'students', label: 'Students only' }, { value: 'teachers', label: 'Teachers only' }]} />
        <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder="e.g. Planned maintenance on Saturday" required />
        <Textarea label="Message" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} error={errors.message} required />
      </div>
    </Modal>
  );
}
