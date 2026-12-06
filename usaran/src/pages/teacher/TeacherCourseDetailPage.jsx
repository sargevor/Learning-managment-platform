import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Award, BookOpen, ChartColumn, Check, ChevronRight, CircleCheck, ClipboardList, Clock, Download, Ellipsis, Eye, EyeOff,
  FileQuestionMark, FileText, Languages, Layers, LayoutDashboard, LibraryBig, Megaphone, MessageSquare, MessagesSquare, Pencil, Plus, Save, Send,
  Settings, Sheet, Star, Target, Trash2, TrendingUp, Undo2, UserPlus, Users,
} from 'lucide-react';
import { categoryName, difficultyLabel, getCourse, lessonCount } from '../../data/courses';
import { assignments } from '../../data/assignments';
import { enrollmentTrend } from '../../data/analytics';
import { studentsInCourse } from '../../data/teacherView';
import { fullName, getUser } from '../../data/users';
import {
  addReply, announcements, currentTeacherId, courseGrade, courseProgress, coursePerformance, coursePosts, courseSettings, deleteAnnouncement, downloadText,
  gradebook, gradebookCsv, postAnnouncement, setCourseSettings, setWeights, getWeights, submissionRows, teacherQuizList, useLms,
} from '../../lib/lms';
import { reasonSummary } from './TeacherStudentsPage';
import { useToast } from '../../context/ToastContext';
import { ShellTitle } from '../../components/layout/AppShell';
import { ButtonLink } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { EmptyState, Notice, Person, Tabs } from '../../components/ui/Misc';
import { ConfirmDialog, Dropdown } from '../../components/ui/Overlay';
import { StatusBadge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { DateBlock, IconBox, Meter } from '../../components/ui/Visual';
import { CATEGORY_ICONS, photoFor } from '../../lib/visual';
import { cx, daysUntil, formatDateTime, formatNumber, relativeTime, TODAY } from '../../lib/format';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Labels for the 12 months of `enrollmentTrend`, ending with the current month. */
const TREND_LABELS = Array.from({ length: 12 }, (_, i) => MONTHS[(TODAY.getMonth() - 11 + i + 12) % 12].slice(0, 3));

function ago(v) {
  const min = Math.max(1, Math.round((TODAY.getTime() - new Date(v).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `${h} h` : `${Math.round(h / 24)} d`;
}

function Face({ name, size = 40 }) {
  const photo = photoFor(name);
  const p = name.trim().split(/\s+/);
  return (
    <span className="tc-face tc-face--soft" style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }} aria-hidden="true">
      {photo ? <img src={photo} alt="" loading="lazy" /> : ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? '')).toUpperCase()}
    </span>
  );
}

function Switch({ id, checked, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} className="tc-switch" onClick={() => onChange(!checked)}>
      <span className="tc-switch__track"><span className="tc-switch__knob" /></span>
    </button>
  );
}

/** Area + line chart of monthly new students. */
function TrendChart({ values }) {
  const peak = Math.max(...values, 1);
  const step = Math.max(20, Math.ceil(peak / 3 / 20) * 20);
  const max = step * 3;
  const pts = values.map((v, i) => ({ x: (i / (values.length - 1)) * 100, y: (1 - v / max) * 100 }));
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <div className="tc-chart">
      <div className="tc-chart__y" aria-hidden="true">
        {[3, 2, 1, 0].map((k) => <span key={k}>{step * k}</span>)}
      </div>
      <div className="tc-grow">
        <div className="tc-chart__plot" role="img" aria-label={`New students per month, from ${values[0]} in ${TREND_LABELS[0]} to ${values[values.length - 1]} in ${TREND_LABELS[11]}`}>
          <div className="tc-chart__grid" aria-hidden="true"><span /><span /><span /><span /></div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={`${line} L100,100 L0,100 Z`} className="tc-chart__area" />
            <path d={line} className="tc-chart__line" vectorEffect="non-scaling-stroke" />
          </svg>
          {pts.map((p, i) => (
            <span key={i} className={cx('tc-chart__dot', i === pts.length - 1 && 'tc-chart__dot--last')} style={{ left: `${p.x}%`, top: `${p.y}%` }} />
          ))}
          <span className="tc-chart__tip" style={{ top: `${last.y}%` }}><TrendingUp aria-hidden="true" />{values[values.length - 1]}</span>
        </div>
        <div className="tc-chart__x" aria-hidden="true">
          {TREND_LABELS.map((m) => <span key={m}>{m}</span>)}
        </div>
      </div>
    </div>
  );
}

const TAB_KEYS = ['overview', 'students', 'work', 'gradebook', 'discussions', 'announcements', 'settings'];

export function TeacherCourseDetailPage() {
  const { language, t: translate } = useLanguage();
  useLms();
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const course = getCourse(id);
  const [params, setParams] = useSearchParams();
  const tab = TAB_KEYS.includes(params.get('tab')) ? params.get('tab') : 'overview';
  const setTab = (t) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });
  const [status, setStatus] = useState(course?.status ?? 'draft');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);

  if (!course || course.teacherId !== currentTeacherId()) {
    return <div className="tc-card"><EmptyState title={translate("Course not found")} action={<ButtonLink to="/teacher/courses">{translate("My courses")}</ButtonLink>} /></div>;
  }

  const settings = courseSettings(course.id);
  const changeSetting = (key, label) => (v) => {
    setCourseSettings(course.id, { [key]: v });
    toast.success(`${label} ${v ? 'on' : 'off'}`);
  };
  const perf = coursePerformance().find((p) => p.courseId === course.id);
  // Progress and score in this course, from lesson-completion records and saved grades.
  const students = studentsInCourse(course.id).map((r) => ({
    ...r,
    progress: courseProgress(course.id, r.userId).percent,
    avgScore: courseGrade(course.id, r.userId).percent ?? 0,
  }));
  const courseAssignments = assignments.filter((a) => a.courseId === course.id);
  const courseQuizzes = teacherQuizList().filter((q) => q.courseId === course.id);
  const trend = enrollmentTrend[course.id];
  const subs = submissionRows({ courseId: course.id }).slice(0, 4);
  const posts = coursePosts(course.id);
  const unanswered = posts.filter((p) => !p.replies.length).length;
  const annCount = announcements(course.id).length;
  const top = [...students].sort((a, b) => b.avgScore - a.avgScore).slice(0, 5);
  const upcoming = courseAssignments.filter((a) => daysUntil(a.dueDate) >= 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);
  const CatIcon = CATEGORY_ICONS[course.category];
  const live = status === 'published';
  const updated = new Date(course.updatedAt);

  return (
    <div className="tc-page">
      <ShellTitle
        title={translate("Course overview")}
        meta={<><Clock aria-hidden="true" /><b>{translate("Updated")} {updated.getDate()} {MONTHS[updated.getMonth()]}</b><span className="tc-dot" aria-hidden="true" />{`${WEEKDAYS[TODAY.getDay()]}, ${TODAY.getDate()} ${MONTHS[TODAY.getMonth()]}`}</>}
      />

      <Link to="/teacher/courses" className="tc-back tc-back--tight"><ArrowLeft aria-hidden="true" />{translate("Courses")}</Link>

      <section aria-label={translate("Course")} className="tc-photohero">
        <img src={course.image} alt="" className="tc-photohero__img" />
        <span className="tc-photohero__scrim" />
        <div className="tc-photohero__body">
          <div className="tc-chips">
            <span className="tc-hchip tc-hchip--solid">{live ? <Eye aria-hidden="true" /> : <FileText aria-hidden="true" />}{live ? translate("Published") : translate("Draft")}</span>
            <span className="tc-hchip"><CatIcon aria-hidden="true" />{translate(categoryName(course.category))}</span>
            <span className="tc-hchip"><ChartColumn aria-hidden="true" />{translate(difficultyLabel[course.difficulty])}</span>
          </div>
          <div className="tc-photohero__text">
            <h2>{course.title}</h2>
            <div className="tc-photohero__facts">
              <span><Layers aria-hidden="true" />{course.modules.length} {translate("modules")}</span>
              <span><BookOpen aria-hidden="true" />{lessonCount(course)} {translate("lessons")}</span>
              <span><Clock aria-hidden="true" />{course.durationHours} {translate("h")}</span>
              <span><Languages aria-hidden="true" />{translate(course.language)}</span>
            </div>
          </div>
          <div className="tc-photohero__actions">
            <Link to={`/teacher/courses/${course.id}/edit`} className="tc-pill tc-pill--white"><Pencil aria-hidden="true" />{translate("Edit")}</Link>
            <Link to={`/teacher/courses/${course.id}/content`} className="tc-pill tc-pill--glass"><Layers aria-hidden="true" />{translate("Content")}</Link>
            <Dropdown
              align="left"
              trigger={({ toggle, open }) => (
                <button type="button" className="tc-pill tc-pill--glass tc-pill--round" onClick={toggle} aria-expanded={open} aria-label={translate("More actions")}><Ellipsis /></button>
              )}
            >
              {(close) => (
                <>
                  {live && <Link className="dropdown__item" to={`/courses/${course.id}`} onClick={close}><Eye />{translate("Preview")}</Link>}
                  <button type="button" className="dropdown__item" onClick={() => { setConfirmPublish(true); close(); }}>
                    {live ? <EyeOff /> : <Send />}
                    {live ? translate("Unpublish") : translate("Publish")}
                  </button>
                  <button type="button" className="dropdown__item" onClick={() => { setTab('settings'); close(); }}><Settings />{translate("Settings")}</button>
                  <div className="dropdown__sep" />
                  <button type="button" className="dropdown__item dropdown__item--danger" onClick={() => { setConfirmDelete(true); close(); }}><Trash2 />{translate("Delete")}</button>
                </>
              )}
            </Dropdown>
          </div>
        </div>
      </section>

      <section aria-label={translate("Summary")} className="tc-stats">
        <StatCard label={translate("Students")} value={formatNumber(course.enrolled)} icon={<Users />} trend={trend ? `+${trend[trend.length - 1]}` : undefined} />
        <StatCard label={translate("Average score")} value={perf?.students ? perf.avgAssignment : '—'} unit={perf?.students ? '%' : undefined} icon={<Target />} />
        <StatCard label={translate("Completion")} value={perf?.students ? perf.completionRate : '—'} unit={perf?.students ? '%' : undefined} icon={<CircleCheck />} />
        <StatCard label={translate("Rating")} value={course.rating > 0 ? course.rating : '—'} icon={<Star />} />
      </section>

      <div className="tc-tabs-wrap">
        <Tabs
          label={translate("Course sections")}
          value={tab}
          onChange={setTab}
          items={[
            { key: 'overview', label: translate("Overview"), icon: <LayoutDashboard /> },
            { key: 'students', label: translate("Students"), count: students.length, icon: <Users /> },
            { key: 'work', label: translate("Tasks"), count: courseAssignments.length + courseQuizzes.length, icon: <ClipboardList /> },
            { key: 'gradebook', label: translate("Gradebook"), icon: <Sheet /> },
            { key: 'discussions', label: translate("Discussions"), count: unanswered || undefined, icon: <MessagesSquare /> },
            { key: 'announcements', label: translate("Announcements"), count: annCount || undefined, icon: <Megaphone /> },
            { key: 'settings', label: translate("Settings"), icon: <Settings /> },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <section className="tc-split">
          <div className="tc-split__main">
            <div className="tc-card">
              <div className="tc-card__head">
                <h3>{translate("New students")}</h3>
                <span className="tc-fact"><Clock aria-hidden="true" />{translate("12 months")}</span>
              </div>
              {trend ? <TrendChart values={trend} /> : <EmptyState compact icon={<Users size={22} />} title={translate("No students yet")} />}
            </div>

            <div className="tc-card">
              <div className="tc-card__head">
                <h3>{translate("Recent submissions")}</h3>
                <Link to="/teacher/grading" className="v-more">{translate("Grade")}<ChevronRight aria-hidden="true" /></Link>
              </div>
              {subs.length === 0 ? (
                <EmptyState compact icon={<Send size={22} />} title={translate("No submissions")} />
              ) : (
                <div className="tc-rows">
                  {subs.map((r) => {
                    const graded = r.submission.status === 'graded';
                    const returned = r.submission.status === 'returned';
                    return (
                      <Link key={r.submission.id} to={`/teacher/grading?submission=${r.submission.id}`} className="tc-subrow">
                        <Face name={fullName(r.student)} size={44} />
                        <b className="tc-subrow__name tc-ellipsis">{fullName(r.student)}</b>
                        <span className="tc-subrow__task"><ClipboardList aria-hidden="true" /><span className="tc-ellipsis">{r.assignment.title}</span></span>
                        <span className="tc-tag"><Clock aria-hidden="true" />{ago(r.submission.submittedAt ?? '')}</span>
                        <span className={cx('tc-tag', graded ? 'tc-tag--blue' : returned ? 'tc-tag--red' : 'tc-tag--grey')}>
                          {graded ? <Check aria-hidden="true" /> : returned ? <Undo2 aria-hidden="true" /> : <Send aria-hidden="true" />}
                          {graded ? `${r.submission.score ?? 0}/${r.assignment.maxScore}` : returned ? translate("Needs revision") : translate("New")}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="tc-split__side">
            <div className="tc-card">
              <div className="tc-card__head">
                <h3>{translate("Top students")}</h3>
                <button type="button" className="v-more tc-linkbtn" onClick={() => setTab('students')}>{translate("All")}<ChevronRight aria-hidden="true" /></button>
              </div>
              {top.length === 0 ? (
                <EmptyState compact title={translate("No students yet")} />
              ) : (
                <div className="tc-rows">
                  {top.map((t, i) => {
                    const name = fullName(getUser(t.userId));
                    return (
                      <Link key={t.userId} to={`/teacher/students/${t.userId}`} className="tc-toprow">
                        <span className="tc-toprow__rank">{i + 1}</span>
                        <Face name={name} size={40} />
                        <span className="tc-grow">
                          <b className="tc-ellipsis">{name}</b>
                          <Meter value={t.avgScore} height={6} color={i === 0 ? 'var(--navy-900)' : 'var(--accent-600)'} label={`${name}: ${t.avgScore}%`} />
                        </span>
                        <b className="tc-toprow__score">{t.avgScore}%</b>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="tc-card">
              <div className="tc-card__head">
                <h3>{translate("Tasks")}</h3>
                <Link to="/teacher/assignments?new=1" className="tc-iconbtn tc-iconbtn--grey" aria-label={translate("Add task")}><Plus /></Link>
              </div>
              {upcoming.length === 0 ? (
                <EmptyState compact icon={<ClipboardList size={22} />} title={translate("No upcoming tasks")} />
              ) : (
                <div className="tc-rows">
                  {upcoming.map((a) => {
                    const left = daysUntil(a.dueDate);
                    return (
                      <Link key={a.id} to={`/teacher/assignments/${a.id}/submissions`} className="tc-taskrow">
                        <DateBlock date={a.dueDate} urgent={left <= 2} />
                        <b className="tc-grow">{a.title}</b>
                        <span className={cx('tc-tag', left <= 2 ? 'tc-tag--red' : 'tc-tag--grey')}><Clock aria-hidden="true" />{left} {translate("d")}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {tab === 'students' && (
        <div className="tc-card tc-card--flush">
          <div className="tc-scroll">
            <DataTable
              caption={translate("Course students")}
              rows={students}
              rowKey={(r) => r.userId}
              onRowClick={(r) => navigate(`/teacher/students/${r.userId}`)}
              empty={<EmptyState compact icon={<Users size={22} />} title={translate("No students yet")} />}
              columns={[
                { key: 'n', header: 'Student', sortValue: (r) => fullName(getUser(r.userId)), render: (r) => <Person name={fullName(getUser(r.userId))} size={36} /> },
                { key: 'p', header: 'Progress', sortValue: (r) => r.progress, render: (r) => <span className="tc-meter-cell"><Meter value={r.progress} label={`Progress ${r.progress}%`} /><b>{r.progress}%</b></span> },
                { key: 'a', header: 'Score', align: 'right', sortValue: (r) => r.avgScore, render: (r) => <b>{r.avgScore}%</b> },
                {
                  key: 's',
                  header: 'Status',
                  render: (r) => {
                    const why = r.status === 'at-risk' ? reasonSummary(r) : null;
                    return (
                      <span className="fc-statuscell" title={why?.all}>
                        <StatusBadge status={r.status} />
                        {why && <span className="fc-reason">{why.first}{why.more > 0 && ` +${why.more}`}</span>}
                      </span>
                    );
                  },
                },
                { key: 'l', header: 'Active', sortValue: (r) => r.lastActive, render: (r) => <span className="tc-mini nowrap"><Clock aria-hidden="true" />{relativeTime(r.lastActive, language)}</span> },
              ]}
            />
          </div>
        </div>
      )}

      {tab === 'work' && (
        <section className="tc-two">
          <div className="tc-card">
            <div className="tc-card__head">
              <h3>{translate("Assignments")}</h3>
              <Link to="/teacher/assignments?new=1" className="tc-iconbtn tc-iconbtn--grey" aria-label={translate("Add assignment")}><Plus /></Link>
            </div>
            {courseAssignments.length === 0 ? (
              <EmptyState compact icon={<ClipboardList size={22} />} title={translate("No assignments")} />
            ) : (
              <div className="tc-rows">
                {courseAssignments.map((a) => {
                  const list = submissionRows({ assignmentId: a.id });
                  const fresh = list.filter((r) => r.submission.status === 'submitted').length;
                  return (
                    <Link key={a.id} to={`/teacher/assignments/${a.id}/submissions`} className="tc-taskrow">
                      <DateBlock date={a.dueDate} size="sm" urgent={daysUntil(a.dueDate) >= 0 && daysUntil(a.dueDate) <= 2} />
                      <span className="tc-grow">
                        <b className="tc-ellipsis">{a.title}</b>
                        <span className="tc-mini"><Send aria-hidden="true" />{list.length}</span>
                      </span>
                      {fresh > 0 && <span className="tc-tag tc-tag--blue">{fresh} {translate("new")}</span>}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
          <div className="tc-card">
            <div className="tc-card__head">
              <h3>{translate("Quizzes")}</h3>
              <Link to="/teacher/quizzes/new/edit" className="tc-iconbtn tc-iconbtn--grey" aria-label={translate("Add quiz")}><Plus /></Link>
            </div>
            {courseQuizzes.length === 0 ? (
              <EmptyState compact icon={<FileQuestionMark size={22} />} title={translate("No quizzes")} />
            ) : (
              <div className="tc-rows">
                {courseQuizzes.map((q) => (
                  <Link key={q.id} to={`/teacher/quizzes/${q.id}/edit`} className="tc-taskrow">
                    <IconBox icon={<FileQuestionMark />} size="sm" />
                    <span className="tc-grow">
                      <b className="tc-ellipsis">{q.title}</b>
                      <span className="tc-mini"><FileQuestionMark aria-hidden="true" />{q.questions.length}<Clock aria-hidden="true" />{q.timeLimitMin} {translate("min")}</span>
                    </span>
                    <StatusBadge status={q.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {tab === 'gradebook' && <GradebookTab course={course} />}
      {tab === 'discussions' && <DiscussionsTab course={course} enabled={settings.discussions} onOpenSettings={() => setTab('settings')} />}
      {tab === 'announcements' && <AnnouncementsTab course={course} />}

      {tab === 'settings' && (
        <section className="tc-settings">
          <div className="tc-card">
            <div className="tc-switches">
              {([
                ['st-catalog', LibraryBig, 'In catalog', 'Listed in the course catalog', live, (v) => setStatus(v ? 'published' : 'draft')],
                ['st-enroll', UserPlus, 'Open enrolment', 'New students can join', settings.enroll, changeSetting('enroll', 'Open enrolment')],
                ['st-comments', MessageSquare, 'Discussions', 'Q&A under each lesson', settings.discussions, changeSetting('discussions', 'Discussions')],
                ['st-cert', Award, 'Certificate', 'Students who finish every lesson can open a certificate', settings.certificate, changeSetting('certificate', 'Certificate')],
              ] ).map(([sid, Icon, label, desc, on, change]) => (
                <div key={sid} className="tc-switchrow">
                  <IconBox icon={<Icon />} size="sm" />
                  <span className="tc-grow fc-switchtext">
                    <span id={sid}>{label}</span>
                    <span className="fc-note">{desc}</span>
                  </span>
                  <Switch id={sid} checked={on} onChange={change} />
                </div>
              ))}
            </div>
            <p className="fc-note fc-note--foot"><Save aria-hidden="true" />{translate("Changes are saved in this browser right away.")}</p>
          </div>
          <div className="tc-card tc-alert">
            <IconBox icon={<Trash2 />} size="lg" tone="red" />
            <div className="tc-alert__text">
              <b>{translate("Delete course")}</b>
              <span>{translate("Removes modules, lessons and results")}</span>
            </div>
            <button type="button" className="btn btn--danger" onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden="true" />{translate("Delete")}</button>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmPublish}
        onClose={() => setConfirmPublish(false)}
        onConfirm={() => {
          const next = live ? 'draft' : 'published';
          setStatus(next);
          toast.success(next === 'published' ? 'Course published' : 'Course unpublished', 'Demo: local change only.');
        }}
        tone="warning"
        title={live ? translate("Unpublish this course?") : translate("Publish this course?")}
        text={live ? translate("It leaves the catalog. Enrolled students keep access.") : translate("It appears in the catalog and opens for enrolment.")}
        confirmLabel={live ? translate("Unpublish") : translate("Publish")}
      />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          toast.success('Course deleted', 'Demo: nothing was actually deleted.');
          navigate('/teacher/courses');
        }}
        title={translate("Delete this course?")}
        text={`${course.title} will be permanently deleted.`}
        confirmLabel={translate("Delete")}
      />
    </div>
  );
}

/* ---------- Gradebook (T9) ---------- */

const CELL = {
  pending: { label: 'Pending grading', cls: 'fc-cell--pending' },
  'not-submitted': { label: 'Not submitted', cls: 'fc-cell--missing' },
  'not-attempted': { label: 'Not attempted', cls: 'fc-cell--missing' },
  returned: { label: 'Needs revision', cls: 'fc-cell--returned' },
};

function GradeCell({ item }) {
  if (!item) return <span className="fc-cell fc-cell--missing">—</span>;
  if (item.state === 'graded') {
    return (
      <span className="fc-cell fc-cell--graded">
        <b>{item.score}</b>/{item.max}
      </span>
    );
  }
  const c = CELL[item.state] ?? { label: item.state, cls: '' };
  return <span className={cx('fc-cell', c.cls)}>{c.label}</span>;
}

function GradebookTab({ course }) {
  const { t: translate } = useLanguage();
  useLms();
  const toast = useToast();
  const [weights, setWeightsForm] = useState(() => getWeights(course.id));
  const [error, setError] = useState(null);
  const book = gradebook(course.id);
  const total = (Number(weights.assignments) || 0) + (Number(weights.quizzes) || 0);
  const saved = getWeights(course.id);
  const changed = String(saved.assignments) !== String(weights.assignments) || String(saved.quizzes) !== String(weights.quizzes);
  const comp = (row, key) => row.grade.components.find((c) => c.key === key)?.percent;

  const saveWeights = (e) => {
    e.preventDefault();
    const err = setWeights(course.id, weights);
    setError(err);
    if (!err) toast.success('Weights saved', `Assignments ${weights.assignments}%, quizzes ${weights.quizzes}%`);
  };

  return (
    <section className="fc-stack" aria-label={translate("Gradebook")}>
      <form className="tc-card fc-weights" onSubmit={saveWeights} noValidate>
        <div className="fc-weights__text">
          <h3>{translate("Grade weights")}</h3>
          <span className="fc-note">{translate("Used for the overall grade here and on the student grades page. Must add up to 100%.")}</span>
        </div>
        <label className="fc-weight">
          <span>{translate("Assignments")}</span>
          <span className="fc-weight__box">
            <input className="input" type="number" min={0} max={100} step={1} value={weights.assignments} onChange={(e) => { setWeightsForm((w) => ({ ...w, assignments: e.target.value })); setError(null); }} aria-invalid={!!error} />
            %
          </span>
        </label>
        <label className="fc-weight">
          <span>{translate("Quizzes")}</span>
          <span className="fc-weight__box">
            <input className="input" type="number" min={0} max={100} step={1} value={weights.quizzes} onChange={(e) => { setWeightsForm((w) => ({ ...w, quizzes: e.target.value })); setError(null); }} aria-invalid={!!error} />
            %
          </span>
        </label>
        <span className={cx('tc-tag', total === 100 ? 'tc-tag--blue' : 'tc-tag--red')} aria-live="polite">{translate("Total")} {total}%</span>
        <button type="submit" className="btn btn--primary" disabled={!changed}><Save aria-hidden="true" />{translate("Save")}</button>
        {error && <span className="field__error fc-weights__error" role="alert">{error}</span>}
      </form>

      <div className="tc-card tc-card--flush">
        <div className="fc-gbhead">
          <h3>{translate("Gradebook")}</h3>
          <span className="fc-note">{book.rows.length} {translate("students ·")} {book.columns.length} {translate("items")}</span>
          <span className="tc-grow" />
          <button type="button" className="btn btn--secondary" onClick={() => downloadText(`${course.id}-gradebook.csv`, gradebookCsv(course.id))}>
            <Download aria-hidden="true" />{translate("Download CSV")}
          </button>
        </div>
        {book.rows.length === 0 ? (
          <EmptyState compact icon={<Users size={22} />} title={translate("No students yet")} />
        ) : (
          <div className="fc-gbscroll" tabIndex={0} role="region" aria-label={translate("Gradebook table, scrolls sideways")}>
            <table className="fc-gb">
              <caption className="sr-only">{translate("Gradebook for")} {course.title}</caption>
              <thead>
                <tr>
                  <th scope="col" className="fc-gb__name">{translate("Student")}</th>
                  {book.columns.map((c) => (
                    <th key={`${c.kind}-${c.id}`} scope="col">
                      <span className="fc-gb__col" title={c.title}>
                        {c.kind === 'quiz' ? <FileQuestionMark aria-hidden="true" /> : <ClipboardList aria-hidden="true" />}
                        <span className="fc-gb__title">{c.title}</span>
                      </span>
                      <span className="fc-gb__max">{c.kind === 'quiz' ? translate("Quiz") : translate("Task")} · /{c.max}</span>
                    </th>
                  ))}
                  <th scope="col" className="fc-gb__sum">{translate("Assignments")}<span className="fc-gb__max">{book.weights.assignments}%</span></th>
                  <th scope="col" className="fc-gb__sum">{translate("Quizzes")}<span className="fc-gb__max">{book.weights.quizzes}%</span></th>
                  <th scope="col" className="fc-gb__sum">{translate("Overall")}</th>
                </tr>
              </thead>
              <tbody>
                {book.rows.map((r) => {
                  const a = comp(r, 'assignments');
                  const q = comp(r, 'quizzes');
                  return (
                    <tr key={r.studentId}>
                      <th scope="row" className="fc-gb__name"><Link to={`/teacher/students/${r.studentId}`}>{r.name}</Link></th>
                      {r.cells.map((cell, i) => (
                        <td key={`${book.columns[i].kind}-${book.columns[i].id}`}><GradeCell item={cell} /></td>
                      ))}
                      <td className="fc-gb__sum">{a == null ? '—' : `${a}%`}</td>
                      <td className="fc-gb__sum">{q == null ? '—' : `${q}%`}</td>
                      <td className="fc-gb__sum">
                        <b>{r.grade.percent == null ? '—' : `${r.grade.percent}%`}</b>
                        {r.grade.provisional && <span className="fc-prov" title={translate("Some scores are missing or pending")}>{translate("Provisional")}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="fc-note fc-gbfoot">{translate("Overall = weighted average of the graded parts. Marked Provisional while any score is missing or pending.")}</p>
      </div>
    </section>
  );
}

/* ---------- Lesson discussions, teacher side (S9) ---------- */

function DiscussionsTab({ course, enabled, onOpenSettings }) {
  const { language, t: translate } = useLanguage();
  useLms();
  const toast = useToast();
  const [drafts, setDrafts] = useState({});
  const [filter, setFilter] = useState('all');
  const posts = coursePosts(course.id);
  const shown = filter === 'open' ? posts.filter((p) => !p.replies.length) : posts;
  const lessonInfo = (lessonId) => {
    for (const m of course.modules) {
      const l = m.lessons.find((x) => x.id === lessonId);
      if (l) return { lesson: l, module: m };
    }
    return undefined;
  };
  const authorName = (uid) => (uid === currentTeacherId() ? 'You' : fullName(getUser(uid)));

  const reply = (postId) => {
    const text = (drafts[postId] ?? '').trim();
    if (text.length < 2) return;
    addReply(postId, { text });
    setDrafts((d) => ({ ...d, [postId]: '' }));
    toast.success('Reply posted');
  };

  return (
    <section className="fc-stack" aria-label={translate("Discussions")}>
      {!enabled && (
        <Notice tone="warning">
          <b>{translate("Discussions are off.")}</b> {translate("Students don't see the Q&A under lessons.")}{' '}
          <button type="button" className="fc-linkbtn" onClick={onOpenSettings}>{translate("Turn on in Settings")}</button>
        </Notice>
      )}
      <div className="tc-card">
        <div className="tc-card__head">
          <h3>{translate("Lesson questions")}</h3>
          <div className="segmented" role="group" aria-label={translate("Show")}>
            <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{translate("All")} {posts.length}</button>
            <button type="button" aria-pressed={filter === 'open'} onClick={() => setFilter('open')}>{translate("Unanswered")} {posts.filter((p) => !p.replies.length).length}</button>
          </div>
        </div>
        {shown.length === 0 ? (
          <EmptyState compact icon={<MessagesSquare size={22} />} title={filter === 'open' ? translate("All questions answered") : translate("No questions yet")} text={filter === 'open' ? undefined : translate("Questions students ask under lessons appear here.")} />
        ) : (
          <ul className="fc-posts">
            {shown.map((p) => {
              const info = lessonInfo(p.lessonId);
              const name = authorName(p.authorId);
              const fieldId = `reply-${p.id}`;
              return (
                <li key={p.id} className="fc-post">
                  <div className="fc-post__meta">
                    <Person name={name} size={32} />
                    <span className="tc-mini"><BookOpen aria-hidden="true" />{info ? info.lesson.title : translate("Lesson removed")}</span>
                    <span className="tc-mini"><Clock aria-hidden="true" />{formatDateTime(p.time, language)}</span>
                    {!p.replies.length && <span className="tc-tag tc-tag--red tc-tag--sm">{translate("Unanswered")}</span>}
                  </div>
                  <p className="fc-post__text">{p.text}</p>
                  {p.replies.length > 0 && (
                    <ul className="fc-replies">
                      {p.replies.map((r) => (
                        <li key={r.id} className="fc-reply">
                          <b>{authorName(r.authorId)}</b>
                          <span className="tc-mini">{formatDateTime(r.time, language)}</span>
                          <p>{r.text}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form className="fc-replyform" onSubmit={(e) => { e.preventDefault(); reply(p.id); }}>
                    <label htmlFor={fieldId} className="sr-only">{translate("Reply to")} {name}</label>
                    <textarea id={fieldId} className="textarea" rows={2} placeholder={translate("Write a reply")} value={drafts[p.id] ?? ''} onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))} />
                    <button type="submit" className="btn btn--primary" disabled={(drafts[p.id] ?? '').trim().length < 2}><Send aria-hidden="true" />{translate("Reply")}</button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

/* ---------- Announcements (T6) ---------- */

function AnnouncementsTab({ course }) {
  const { language, t: translate } = useLanguage();
  useLms();
  const toast = useToast();
  const [form, setForm] = useState({ title: '', text: '' });
  const [errors, setErrors] = useState({});
  const [confirmId, setConfirmId] = useState(null);
  const list = announcements(course.id);

  const submit = (e) => {
    e.preventDefault();
    const n = {};
    if (form.title.trim().length < 3) n.title = 'At least 3 characters';
    if (form.text.trim().length < 10) n.text = 'At least 10 characters';
    setErrors(n);
    if (Object.keys(n).length) return;
    postAnnouncement(course.id, form);
    setForm({ title: '', text: '' });
    toast.success('Announcement posted');
  };

  return (
    <section className="tc-two fc-ann" aria-label={translate("Announcements")}>
      <form className="tc-card fc-stack fc-stack--tight" onSubmit={submit} noValidate>
        <div className="tc-card__head"><h3>{translate("New announcement")}</h3></div>
        <label className="tc-field">
          <span className="tc-field__label">{translate("Title")}<span className="tc-count">{form.title.length}/90</span></span>
          <input className="input tc-input" maxLength={90} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} aria-invalid={!!errors.title} placeholder={translate("e.g. Office hours moved")} />
          {errors.title && <span className="field__error">{errors.title}</span>}
        </label>
        <label className="tc-field">
          <span className="tc-field__label">{translate("Message")}</span>
          <textarea className="textarea tc-textarea" rows={5} value={form.text} onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))} aria-invalid={!!errors.text} />
          {errors.text && <span className="field__error">{errors.text}</span>}
        </label>
        <span className="fc-note"><Users aria-hidden="true" />{translate("Enrolled students see this on their course page.")}</span>
        <div className="tc-card__foot">
          <button type="submit" className="btn btn--primary"><Megaphone aria-hidden="true" />{translate("Publish")}</button>
        </div>
      </form>

      <div className="tc-card">
        <div className="tc-card__head">
          <h3>{translate("Posted")}</h3>
          <span className="tc-fact"><Megaphone aria-hidden="true" />{list.length}</span>
        </div>
        {list.length === 0 ? (
          <EmptyState compact icon={<Megaphone size={22} />} title={translate("No announcements yet")} />
        ) : (
          <ul className="fc-annlist">
            {list.map((a) => (
              <li key={a.id} className="fc-annitem">
                <div className="fc-annitem__head">
                  <b className="tc-grow">{a.title}</b>
                  <button type="button" className="tc-iconbtn" aria-label={`Delete ${a.title}`} onClick={() => setConfirmId(a.id)}><Trash2 /></button>
                </div>
                <span className="tc-mini"><Clock aria-hidden="true" />{formatDateTime(a.time, language)}</span>
                <p>{a.text}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmId}
        onClose={() => setConfirmId(null)}
        onConfirm={() => {
          deleteAnnouncement(course.id, confirmId);
          toast.success('Announcement deleted');
        }}
        title={translate("Delete this announcement?")}
        text={translate("Students will no longer see it.")}
        confirmLabel={translate("Delete")}
      />
    </section>
  );
}
