import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Check, CircleCheck, Clock, Flame, Layers, Play, RotateCcw, SlidersHorizontal, Trophy } from 'lucide-react';

import { enrolledCourses, isLessonComplete, useLms } from '../../lib/lms';
import { allLessons, categoryName } from '../../data/courses';
import { fullName, getUser } from '../../data/users';
import { studentWeeklyPoints } from '../../data/analytics';
import { ShellTitle } from '../../components/layout/AppShell';
import { ButtonLink } from '../../components/ui/Button';
import { Avatar, EmptyState, Tabs } from '../../components/ui/Misc';
import { SearchBar } from '../../components/ui/SearchBar';
import { Chip, Ring } from '../../components/ui/Visual';
import { LESSON_ICONS } from '../../components/course/CourseBits';
import { daysUntil, formatShortDate, TODAY, longDayLabel } from '../../lib/format';
import { CATEGORY_ICONS } from '../../lib/visual';

const bare = (title) => title.replace(/^(Quiz|Assignment):\s*/, '');

function lastVisit(e, translate, language) {
  if (e.state === 'not-started') return translate("Not yet");
  const d = -daysUntil(e.enrollment.lastAccessed);
  if (d <= 0) return translate("Today");
  if (d < 7) return translate("{count} days ago", { count: d });
  return formatShortDate(e.enrollment.lastAccessed, language);
}

export function MyCoursesPage() {
  const { language, t: translate } = useLanguage();
  const version = useLms();
  const [params] = useSearchParams();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => enrolledCourses(), [version]);
  // A search from the top bar looks through every course; otherwise start on the active ones.
  const [tab, setTab] = useState(params.get('q') ? 'all' : 'in-progress');
  const [q, setQ] = useState(params.get('q') ?? '');
  const [sort, setSort] = useState('recent');

  // The top-bar search navigates here with ?q=, also while the page is already open.
  const paramQ = params.get('q');
  useEffect(() => {
    if (paramQ !== null) setQ(paramQ);
  }, [paramQ]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return all
      .filter((e) => tab === 'all' || e.state === tab)
      .filter((e) => !term || e.course.title.toLowerCase().includes(term) || categoryName(e.course.category).toLowerCase().includes(term) || translate(categoryName(e.course.category)).toLowerCase().includes(term))
      .sort((a, b) => (sort === 'progress' ? b.progress - a.progress : sort === 'title' ? a.course.title.localeCompare(b.course.title) : b.enrollment.lastAccessed.localeCompare(a.enrollment.lastAccessed)));
  }, [all, tab, q, sort, translate]);

  const count = (s) => all.filter((e) => e.state === s).length;

  const todayIndex = (TODAY.getDay() + 6) % 7;
  let streak = 0;
  for (let i = todayIndex; i >= 0 && studentWeeklyPoints[i]?.value > 0; i--) streak++;

  return (
    <>
      <ShellTitle
        title={translate("My courses")}
        meta={
          <>
            <Flame aria-hidden="true" />
            <b>{translate("Streak: {count} days", { count: streak })}</b>
            <span className="sl-dot" aria-hidden="true" />
            {longDayLabel(TODAY)}
          </>
        }
      />

      <section aria-label={translate("Filter courses")} className="sl-filters">
        <Tabs
          value={tab}
          onChange={setTab}
          label={translate("Course status")}
          items={[
            { key: 'in-progress', label: translate("Active"), count: count('in-progress'), icon: <Play /> },
            { key: 'not-started', label: translate("New"), count: count('not-started'), icon: <BookOpen /> },
            { key: 'completed', label: translate("Done"), count: count('completed'), icon: <Trophy /> },
            { key: 'all', label: translate("All"), count: all.length, icon: <Layers /> },
          ]}
        />
        <div className="sl-filters__right">
          <SearchBar value={q} onChange={setQ} placeholder={translate("Search my courses")} label={translate("Search my courses")} className="sl-filters__search" />
          <label className="sl-sort">
            <span className="sr-only">{translate("Sort")}</span>
            <SlidersHorizontal aria-hidden="true" />
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="recent">{translate("Recent")}</option>
              <option value="progress">{translate("Progress")}</option>
              <option value="title">{translate("Title")}</option>
            </select>
          </label>
        </div>
      </section>

      {list.length === 0 ? (
        <div className="sl-card">
          <EmptyState
            title={q ? translate("Nothing found") : translate("No courses here")}
            action={
              q ? (
                <button type="button" className="btn btn--secondary" onClick={() => setQ('')}>
                  <RotateCcw />
                  {translate("Clear")}
                </button>
              ) : (
                <ButtonLink to="/student/catalog" icon={<BookOpen />}>{translate("Catalog")}</ButtonLink>
              )
            }
          />
        </div>
      ) : (
        <section aria-label={translate("Courses")} className="sl-mc-grid">
          {list.map((e) => {
            const { course, enrollment, progress, state } = e;
            const lessons = allLessons(course);
            const next = lessons.find((l) => !isLessonComplete(l.id));
            const done = state === 'completed';
            const CatIcon = CATEGORY_ICONS[course.category];
            const NextIcon = next ? LESSON_ICONS[next.type] : CircleCheck;
            const teacher = fullName(getUser(course.teacherId));
            const to = `/student/courses/${course.id}/learn`;
            const ctaTo = next ? `${to}?lesson=${next.id}` : to;
            return (
              <article key={course.id} className="sl-mc v-lift">
                <Link to={ctaTo} className="sl-mc__media" tabIndex={-1} aria-hidden="true">
                  <img src={course.image} alt="" loading="lazy" />
                  <span className="sl-mc__shade" />
                  <Chip tone="white" className="sl-mc__cat" icon={<CatIcon />}>{translate(categoryName(course.category))}</Chip>
                  <span className="sl-mc__badge">
                    {done ? (
                      <span className="sl-mc__done" role="img" aria-label={translate("Completed")}><Check /></span>
                    ) : (
                      <Ring value={progress} size={54} thickness={6} label={translate("Progress")} />
                    )}
                  </span>
                </Link>
                <div className="sl-mc__body">
                  <h2 className="sl-mc__title">
                    <Link to={to}>{course.title}</Link>
                  </h2>
                  <div className="sl-mc__teacher">
                    <Avatar name={teacher} size={30} />
                    <span>{teacher}</span>
                    <Chip icon={<Clock />} title={translate("Last visit")}>{lastVisit(e, translate, language)}</Chip>
                  </div>
                  <div className="sl-mc__foot">
                    <span className="sl-next">
                      <NextIcon aria-hidden="true" className="sl-next__icon" />
                      <span className="sl-next__text">{next ? bare(next.title) : `All ${lessons.length} lessons`}</span>
                    </span>
                    {done ? (
                      <ButtonLink to={to} variant="secondary" icon={<RotateCcw />}>{translate("Review")}</ButtonLink>
                    ) : (
                      <ButtonLink to={ctaTo} icon={<Play />}>{state === 'not-started' ? translate("Start") : translate("Continue")}</ButtonLink>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}
