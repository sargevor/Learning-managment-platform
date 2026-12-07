import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, CalendarDays, CircleCheck, ClipboardList, Clock, Flame, GraduationCap, ListChecks, Minus, Play, Plus, Sparkles, Target, TrendingDown, Trophy } from 'lucide-react';
import {
  courseProgress, enrolledCourses, gradeTrend, nowDate, overallGrade, setWeeklyGoalTasks, studentDeadlines, useLms, weeklyGoalTasks,
} from '../../lib/lms';
import { allLessons, categoryName } from '../../data/courses';
import { getStudentAssignments, getStudentQuizzes } from '../../data/studentView';
import { studentWeeklyPoints } from '../../data/analytics';
import { useDemoSession } from '../../context/DemoSession';
import { ShellTitle } from '../../components/layout/AppShell';
import { StatCard } from '../../components/ui/StatCard';
import { Tabs } from '../../components/ui/Misc';
import { EmptyState } from '../../components/ui/EmptyState';
import { ButtonLink } from '../../components/ui/Button';
import { Chip, DateBlock, Ring, SectionHead } from '../../components/ui/Visual';
import { LESSON_ICONS } from '../../components/course/CourseBits';
import { cx, daysUntil, TODAY, longDayLabel } from '../../lib/format';
import { CATEGORY_ICONS } from '../../lib/visual';

/** Goal step for the weekly goal editor: one activity point. */
const GOAL_STEP = 1;

/** "Quiz: Core Concepts" -> "Core Concepts" (the type is shown as an icon). */
const bare = (title) => title.replace(/^(Quiz|Assignment):\s*/, '');

/** First lesson the student hasn't completed yet, with its module position. */
function upNext(e) {
  const lessons = allLessons(e.course);
  const done = courseProgress(e.course.id).completedIds;
  const next = lessons.find((l) => !done.includes(l.id));
  const moduleIndex = next ? e.course.modules.findIndex((m) => m.id === next.moduleId) : e.course.modules.length - 1;
  return { next, moduleIndex, total: lessons.length };
}

const learnUrl = (e, lessonId) => `/student/courses/${e.course.id}/learn${lessonId ? `?lesson=${lessonId}` : ''}`;

export function StudentDashboard() {
  const { t: translate, language } = useLanguage();
  useLms();
  const { student } = useDemoSession();
  const enrolled = enrolledCourses();
  const [tab, setTab] = useState('in-progress');
  const assignments = getStudentAssignments();
  const quizzes = getStudentQuizzes();
  const goalTasks = weeklyGoalTasks();

  /* Week + streak from the activity points earned each day (Mon..Sun). */
  const todayIndex = (TODAY.getDay() + 6) % 7;
  const weekTasks = studentWeeklyPoints.reduce((n, p) => n + p.value, 0);
  const goalPct = Math.min(100, Math.round((weekTasks / goalTasks) * 100));
  const tasksLeft = Math.max(0, goalTasks - weekTasks);
  const maxTasks = Math.max(...studentWeeklyPoints.map((p) => p.value), 1);
  let streak = 0;
  for (let i = todayIndex; i >= 0 && studentWeeklyPoints[i]?.value > 0; i--) streak++;
  const dateLabel = longDayLabel(TODAY);

  /* Deadlines: open work from the shared list (extensions applied), due from now on. */
  const now = nowDate().getTime();
  const OPEN = ['not-started', 'draft', 'returned', 'available'];
  const deadlines = studentDeadlines()
    .filter((d) => OPEN.includes(d.status) && new Date(d.due).getTime() >= now)
    .slice(0, 5)
    .map((d) => ({ ...d, title: bare(d.title), kindLabel: d.kind === 'quiz' ? 'Quiz' : 'Task', Icon: d.kind === 'quiz' ? ListChecks : ClipboardList }));

  /* Stats */
  const completedCourses = enrolled.filter((e) => e.state === 'completed').length;
  const overall = overallGrade();
  const trend = gradeTrend();
  const trendText = trend ? translate("{change}% vs last month", { change: `${trend.delta > 0 ? "+" : trend.delta < 0 ? "−" : "±"}${Math.abs(trend.delta)}` }) : null;
  const submittedCount = assignments.filter((a) => a.status === 'submitted' || a.status === 'graded').length;
  const waitingQuizzes = quizzes.filter((q) => q.state === 'available').length;

  const counts = {
    'in-progress': enrolled.filter((e) => e.state === 'in-progress').length,
    'not-started': enrolled.filter((e) => e.state === 'not-started').length,
    completed: enrolled.filter((e) => e.state === 'completed').length,
  };
  const shown = enrolled.filter((e) => e.state === tab);
  const continueCourse = [...enrolled].filter((e) => e.state === 'in-progress').sort((a, b) => b.enrollment.lastAccessed.localeCompare(a.enrollment.lastAccessed))[0];
  const hero = continueCourse ? upNext(continueCourse) : undefined;

  return (
    <>
      <ShellTitle
        title={translate("Hi, {name}", { name: student.firstName })}
        meta={
          <>
            <Flame aria-hidden="true" />
            <b>{translate("Streak: {count} days", { count: streak })}</b>
            <span className="sl-dot" aria-hidden="true" />
            {dateLabel}
          </>
        }
      />

      {/* Hero row */}
      <section className="sl-hero-row">
        {continueCourse && hero ? (
          <Link to={learnUrl(continueCourse, hero.next?.id)} className="sl-hero v-lift">
            <img src={continueCourse.course.image} alt="" className="sl-hero__img" />
            <span className="sl-hero__scrim" aria-hidden="true" />
            <span className="sl-hero__body">
              <span className="sl-hero__chips">
                <Chip tone="glass" icon={(() => { const I = CATEGORY_ICONS[continueCourse.course.category]; return <I aria-hidden="true" />; })()}>
                  {translate(categoryName(continueCourse.course.category))}
                </Chip>
                {hero.next && (
                  <Chip tone="glass" icon={(() => { const I = LESSON_ICONS[hero.next.type]; return <I aria-hidden="true" />; })()}>
                    {translate("Next:")} {bare(hero.next.title)}
                  </Chip>
                )}
              </span>
              <span className="sl-hero__text">
                <span className="sl-hero__eyebrow">{translate("Continue learning")}</span>
                <span className="sl-hero__title">{continueCourse.course.title}</span>
              </span>
              <span className="sl-hero__foot">
                <span className="sl-hero__play" aria-hidden="true"><Play /></span>
                <span className="sl-hero__progress">
                  <span className="sl-hero__progress-head">
                    <span>{translate("Module {current} of {total}", { current: hero.moduleIndex + 1, total: continueCourse.course.modules.length })}</span>
                    <span>{continueCourse.progress}%</span>
                  </span>
                  <span className="sl-hero__bar"><span style={{ width: `${continueCourse.progress}%` }} /></span>
                </span>
              </span>
            </span>
          </Link>
        ) : (
          <div className="sl-card sl-hero-empty">
            <EmptyState compact title={translate("Nothing in progress")} action={<ButtonLink to="/student/catalog" icon={<BookOpen />}>{translate("Catalog")}</ButtonLink>} />
          </div>
        )}

        <div className="sl-card sl-week">
          <div className="sl-week__head">
            <h2>{translate("This week")}</h2>
            <span className="sl-week__goal fw-goal" role="group" aria-label={translate("Weekly goal")}>
              <button type="button" className="fw-goal__btn" aria-label={translate("Lower weekly goal by one point")} disabled={goalTasks <= GOAL_STEP} onClick={() => setWeeklyGoalTasks(goalTasks - GOAL_STEP)}>
                <Minus aria-hidden="true" />
              </button>
              <Target aria-hidden="true" />
              <span aria-live="polite" title={`${translate("Weekly goal")}: ${goalTasks} ${translate("pts")}`}>
                <span className="sr-only">{translate("Weekly goal")}: </span>{goalTasks}
              </span>
              <button type="button" className="fw-goal__btn" aria-label={translate("Raise weekly goal by one point")} disabled={goalTasks >= 100} onClick={() => setWeeklyGoalTasks(goalTasks + GOAL_STEP)}>
                <Plus aria-hidden="true" />
              </button>
            </span>
          </div>
          <div className="sl-week__body">
            <Ring value={goalPct} size={116} thickness={14} label={translate("Weekly goal")}>
              <span className="sl-week__ring">
                <b>{weekTasks}</b>
                <span className="sl-week__unit">/ {goalTasks}</span>
                <span className="sr-only">{translate("activity points")}</span>
              </span>
            </Ring>
            <div className="sl-week__bars" role="img" aria-label={translate("Activity points per day this week")}>
              {studentWeeklyPoints.map((p, i) => (
                <span key={p.label + i} className="sl-week__day" title={`${translate(p.label)}: ${p.value} ${translate("pts")}`}>
                  <span className="sl-week__track">
                    <span
                      className={cx('sl-week__bar', i === todayIndex && 'is-today', p.value === 0 && 'is-empty')}
                      style={{ height: `${Math.max(6, Math.round((p.value / maxTasks) * 100))}%` }}
                    />
                  </span>
                  <span className="sl-week__label">{translate(p.label).slice(0, 1)}</span>
                </span>
              ))}
            </div>
          </div>
          <div className="sl-week__note">
            <Sparkles aria-hidden="true" />
            {tasksLeft > 0 ? <span><b>{tasksLeft} {translate("pts")}</b> {translate("to goal")}</span> : <span><b>{translate("Goal reached")}</b></span>}
          </div>
        </div>
      </section>

      {/* Stat tiles */}
      <section aria-label={translate("Summary")} className="sl-stats">
        <StatCard label={translate("Courses done")} value={completedCourses} unit={`/${enrolled.length}`} icon={<GraduationCap />} to="/student/progress" />
        <StatCard label={translate("Tasks handed in")} value={submittedCount} unit={`/${assignments.length}`} icon={<ClipboardList />} to="/student/assignments" />
        <StatCard
          label={translate("Average grade")}
          value={overall.percent ?? '–'}
          unit={overall.percent !== null ? '%' : undefined}
          icon={<Trophy />}
          trend={trend && trend.delta >= 0 ? trendText : undefined}
          meta={trend && trend.delta < 0 ? <span className="fw-trend-down"><TrendingDown aria-hidden="true" />{trendText}</span> : undefined}
          to="/student/grades"
        />
        <StatCard label={translate("Quizzes waiting")} value={waitingQuizzes} icon={<ListChecks />} to="/student/quizzes" />
      </section>

      {/* Courses + side column */}
      <section className="sl-main-row">
        <div className="sl-courses">
          <div className="sl-courses__head">
            <h2>{translate("My courses")}</h2>
            <Tabs
              value={tab}
              onChange={setTab}
              label={translate("Course status")}
              items={[
                { key: 'in-progress', label: translate("Active"), count: counts['in-progress'], icon: <Play /> },
                { key: 'not-started', label: translate("New"), count: counts['not-started'], icon: <BookOpen /> },
                { key: 'completed', label: translate("Done"), count: counts.completed, icon: <Trophy /> },
              ]}
            />
          </div>
          {shown.length === 0 ? (
            <div className="sl-card">
              <EmptyState compact title={translate("No courses here")} action={<ButtonLink to="/student/catalog" variant="secondary" icon={<BookOpen />}>{translate("Catalog")}</ButtonLink>} />
            </div>
          ) : (
            <div className="sl-course-grid">
              {shown.map((e) => {
                const { next } = upNext(e);
                const CatIcon = CATEGORY_ICONS[e.course.category];
                const NextIcon = next ? LESSON_ICONS[next.type] : CircleCheck;
                return (
                  <Link key={e.course.id} to={learnUrl(e, next?.id)} className="sl-ccard v-lift">
                    <span className="sl-ccard__media">
                      <img src={e.course.image} alt="" loading="lazy" />
                      <Chip tone="white" className="sl-ccard__cat" icon={<CatIcon aria-hidden="true" />}>{translate(categoryName(e.course.category))}</Chip>
                      <span className="sl-ccard__ring">
                        <Ring value={e.progress} size={48} thickness={5} label={`${e.course.title} progress`} />
                      </span>
                    </span>
                    <span className="sl-ccard__body">
                      <span className="sl-ccard__title">{e.course.title}</span>
                      <span className="sl-next">
                        <NextIcon aria-hidden="true" className="sl-next__icon" />
                        <span className="sl-next__text">{next ? bare(next.title) : translate("All lessons done")}</span>
                        <ArrowRight aria-hidden="true" />
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="sl-side">
          <div className="sl-card sl-card--tight">
            <SectionHead
              title={translate("Up next")}
              action={
                <Link to="/student/calendar" className="v-more fw-cal-link">
                  <CalendarDays aria-hidden="true" />
                  {translate("Calendar")}
                </Link>
              }
              to="/student/assignments"
            />
            {deadlines.length === 0 ? (
              <EmptyState compact icon={<Target size={22} />} title={translate("All done")} />
            ) : (
              <div className="sl-deadlines">
                {deadlines.map((d) => {
                  const left = daysUntil(d.due);
                  const urgent = left <= 2;
                  return (
                    <Link key={d.kind + d.id} to={d.to} className="sl-deadline">
                      <DateBlock date={d.due} urgent={urgent} />
                      <span className="sl-deadline__text">
                        <span className="sl-deadline__title">{d.title}</span>
                        <span className="sl-deadline__kind">
                          <d.Icon aria-hidden="true" />
                          {translate(d.kindLabel)}
                          {d.extended && <span className="fw-ext-mini"><CalendarClock aria-hidden="true" />{translate("Extended")}</span>}
                        </span>
                      </span>
                      <Chip tone={urgent ? 'red' : 'grey'} icon={<Clock aria-hidden="true" />}>{left === 0 ? translate("Today") : `${left} ${translate("d")}`}</Chip>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      </section>
    </>
  );
}
