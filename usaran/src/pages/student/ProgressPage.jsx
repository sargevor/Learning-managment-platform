import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calendar, ChartColumn, CircleCheck, Flame, Play, Sparkles, Trophy } from 'lucide-react';
import { enrolledCourses, useLms } from '../../lib/lms';
import { minutesToActions, studentActionTrend, studentWeeklyMinutes, studentWeeklyTrend } from '../../data/analytics';
import { ShellTitle } from '../../components/layout/AppShell';
import { Ring } from '../../components/ui/Visual';
import { average, cx, WEEKDAYS_SHORT } from '../../lib/format';

/* Heat-grid shades: grey track, then the blues, then navy. */
const SHADES = ['var(--track)', 'var(--blue-200)', 'var(--blue-300)', 'var(--periwinkle)', 'var(--accent-600)', 'var(--navy-900)'];
/* Shade for a day's number of actions. */
const level = (a) => (a === 0 ? 0 : a <= 1 ? 1 : a <= 2 ? 2 : a <= 4 ? 3 : a <= 5 ? 4 : 5);

/**
 * Daily actions for the heat grid: daily minutes turned into actions with `minutesToActions`.
 * The weekly totals are the real `studentWeeklyTrend` values and the current week is the real `studentWeeklyMinutes`; how earlier weeks split into days is ILLUSTRATIVE
 * (deterministic pseudo-random split of each real weekly total, same method as the approved design).
 */
function dailyGrid() {
  let seed = 42;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const totals = studentWeeklyTrend.map((p) => p.value);
  return totals.map((t, w) => {
    if (w === totals.length - 1) return studentWeeklyMinutes.map((p) => p.value);
    const wts = [0, 1, 2, 3, 4, 5, 6].map((d) => {
      const r = rand();
      return r < 0.2 ? 0 : r + (d < 5 ? 0.4 : 0);
    });
    const sum = wts.reduce((a, b) => a + b, 0) || 1;
    return wts.map((x) => Math.round((t * x) / sum));
  }).map((week) => week.map(minutesToActions));
}

/** Month label shown above the first week that starts in that month. */
function monthLabels() {
  let last = '';
  return studentWeeklyTrend.map((p) => {
    const m = p.label.split(' ')[0];
    if (m === last) return '';
    last = m;
    return m;
  });
}

export function ProgressPage() {
  const { t: translate } = useLanguage();
  useLms();
  const enrolled = enrolledCourses();
  const [range, setRange] = useState('12');

  const totalLessons = enrolled.reduce((n, e) => n + e.total, 0);
  const doneLessons = enrolled.reduce((n, e) => n + e.done, 0);

  /* Heat grid */
  const daily = dailyGrid();
  const months = monthLabels();
  const flat = daily.flat();
  const activeDays = flat.filter((m) => m > 0).length;
  const bestDay = Math.max(...flat);
  const totalActions = flat.reduce((n, a) => n + a, 0);

  /* Weekly bars */
  const weeks = range === '12' ? studentActionTrend : studentActionTrend.slice(-6);
  const weekMonths = range === '12' ? months : months.slice(-6);
  const maxWeek = Math.max(...weeks.map((w) => w.value));
  const thisWeek = studentActionTrend[studentActionTrend.length - 1].value;
  const avgWeek = average(weeks.map((w) => w.value));

  const completedCourses = enrolled.filter((e) => e.state === 'completed').length;

  return (
    <>
      <ShellTitle
        title={translate("My progress")}
        meta={
          <>
            <BookOpen aria-hidden="true" />
            <b>{translate("Lessons completed: {done}/{total}", { done: doneLessons, total: totalLessons })}</b>
            <span className="sr-dot" aria-hidden="true" />
            {completedCourses} {translate("courses done")}
          </>
        }
      />

      <section className="sr-grid-3">
        <div className="sr-card sr-span2 sr-col">
          <div className="sr-card__head sr-card__head--flush">
            <h2 className="sr-h2">{translate("Study activity")}</h2>
            <div className="sr-legend" aria-hidden="true">
              {translate("Less")}
              {SHADES.map((c) => <span key={c} style={{ background: c }} />)}
              {translate("More")}
            </div>
          </div>
          <div className="sr-heat-wrap">
            <div className="sr-heat" role="img" aria-label={`Actions per day over the last ${daily.length} weeks`}>
              <span />
              {months.map((m, i) => <span key={`m${i}`} className="sr-heat__label">{translate(m)}</span>)}
              {WEEKDAYS_SHORT.map((d, di) => (
                <HeatRow key={d} day={d} showLabel={di % 2 === 0 && di < 6} values={daily.map((w) => w[di])} weeks={studentWeeklyTrend.map((p) => p.label)} />
              ))}
            </div>
            <div className="sr-heat-stats">
              <div className="sr-mini">
                <span className="sr-mini__icon"><Calendar aria-hidden="true" /></span>
                <span className="sr-minw"><b>{activeDays}<small>/{flat.length}</small></b><span>{translate("Active days")}</span></span>
              </div>
              <div className="sr-mini">
                <span className="sr-mini__icon"><Flame aria-hidden="true" /></span>
                <span className="sr-minw"><b>{bestDay}<small> {translate("actions")}</small></b><span>{translate("Best day")}</span></span>
              </div>
              <div className="sr-mini">
                <span className="sr-mini__icon"><CircleCheck aria-hidden="true" /></span>
                <span className="sr-minw"><b>{totalActions}</b><span>{translate("Total actions")}</span></span>
              </div>
            </div>
          </div>
        </div>

        <div className="sr-card sr-col">
          <div className="sr-card__head sr-card__head--flush">
            <h2 className="sr-h2">{translate("Weekly activity")}</h2>
            <div className="sr-seg sr-seg--sm" role="group" aria-label={translate("Period")}>
              <button type="button" aria-pressed={range === '6'} onClick={() => setRange('6')}>{translate("6 w")}</button>
              <button type="button" aria-pressed={range === '12'} onClick={() => setRange('12')}>{translate("12 w")}</button>
            </div>
          </div>
          <div className="sr-week-top">
            <div className="sr-week-big"><b>{thisWeek}</b><span>{translate("actions this week")}</span></div>
            <span className="sr-week-avg"><ChartColumn aria-hidden="true" />{translate("Avg")} {avgWeek}</span>
          </div>
          <div className="sr-weekbars" role="img" aria-label={`Actions per week, last ${weeks.length} weeks: ${weeks.map((w) => w.value).join(', ')}`} style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
            {weeks.map((w, i) => (
              <div key={w.label} className="sr-weekbars__col" title={`${w.label}: ${w.value} ${translate("actions")}`}>
                <div className={cx('sr-weekbars__bar', i === weeks.length - 1 && 'is-last')} style={{ height: `${Math.round((w.value / maxWeek) * 100)}%` }} />
                <span>{weekMonths[i]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="sr-card">
          <h2 className="sr-h2 sr-mb14">{translate("By course")}</h2>
          <div className="sr-pcourses">
            {enrolled.map((e) => {
                            const st = e.state === 'completed' ? { label: 'Done', icon: Trophy } : e.state === 'not-started' ? { label: 'New', icon: Sparkles } : { label: 'Active', icon: Play };
              const StIcon = st.icon;
              return (
                <Link key={e.course.id} to={`/student/courses/${e.course.id}/learn`} className="sr-pcourse v-lift">
                  <img src={e.course.image} alt="" className={cx(e.progress === 0 && 'is-new')} />
                  <span className="sr-pcourse__main">
                    <span className="sr-ellipsis sr-strong">{e.course.title}</span>
                    <span className="sr-pcourse__meta">
                      <span><BookOpen aria-hidden="true" />{e.done}/{e.total}</span>
                      <span><StIcon aria-hidden="true" />{translate(st.label)}</span>
                    </span>
                  </span>
                  <Ring value={e.progress} size={56} thickness={7} color={e.progress >= 100 ? 'var(--navy-900)' : 'var(--accent-600)'} track="var(--border)" inner="var(--bg)" label={e.course.title} />
                </Link>
              );
            })}
          </div>
        </div>

      </section>
    </>
  );
}

function HeatRow({ day, showLabel, values, weeks }) {
  const { t: translate } = useLanguage();
  return (
    <>
      <span className="sr-heat__label">{showLabel ? translate(day) : ""}</span>
      {values.map((m, w) => (
        <span key={w} className="sr-heat__cell" title={`${day}, week of ${weeks[w]}: ${m} ${translate("actions")}`} style={{ background: SHADES[level(m)] }} />
      ))}
    </>
  );
}
