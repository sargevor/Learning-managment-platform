import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, FileQuestion, Layers } from 'lucide-react';

import { enrolledCourses, nowDate, studentDeadlines, useLms } from '../../lib/lms';
import { ShellTitle } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState, Segmented } from '../../components/ui/Misc';
import { cx, formatDateTime } from '../../lib/format';

/*
  S7: one calendar for every assignment and quiz in the student's courses.
  Items come from studentDeadlines(), which already applies individual
  deadline extensions. Month view (Mon-first grid) and week view.
*/

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Monday of the week that holds d. */
const startOfWeek = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
const timeOf = (stamp) => stamp.slice(11, 16) || '00:00';

function Item({ item, full }) {
  const { t: translate, language } = useLanguage();
  const Icon = item.kind === 'quiz' ? FileQuestion : ClipboardList;
  const kindLabel = item.kind === 'quiz' ? 'Quiz' : 'Task';
  return (
    <Link
      to={item.to}
      className={cx('fw-cal-item', full && 'fw-cal-item--full', item.status === 'overdue' && 'is-red', item.status === 'returned' && 'is-red')}
      title={`${item.title} · ${item.course.title} · ${formatDateTime(item.due, language)}`}
    >
      <span className="fw-cal-item__top">
        <Icon aria-hidden="true" />
        <span className="sr-only">{translate(kindLabel)}: </span>
        <time dateTime={item.due}>{timeOf(item.due)}</time>
        <span className="fw-cal-item__title">{item.title}</span>
      </span>
      {full && (
        <>
          <span className="fw-cal-item__course">
            <img src={item.course.image} alt="" />
            {item.course.title}
          </span>
          <span className="fw-cal-item__tags">
            <StatusBadge status={item.status} />
            {item.extended && (
              <span className="fw-ext-mini"><CalendarClock aria-hidden="true" />{translate("Extended")}</span>
            )}
          </span>
        </>
      )}
      {!full && item.extended && (
        <span className="fw-ext-mini"><CalendarClock aria-hidden="true" />{translate("Extended")}</span>
      )}
    </Link>
  );
}

export function CalendarPage() {
  const { t: translate, language } = useLanguage();
  useLms();
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(() => startOfDay(nowDate()));
  const [course, setCourse] = useState('all');

  const today = startOfDay(nowDate());
  const todayKey = dayKey(today);
  const courses = enrolledCourses();
  const all = studentDeadlines();
  const items = all.filter((d) => course === 'all' || d.course.id === course);
  const byDay = new Map();
  for (const it of items) {
    const k = it.due.slice(0, 10);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(it);
  }

  /* Days shown in the current view. */
  const monthFormatter = new Intl.DateTimeFormat(language, { month: "long", year: "numeric" });
  const rangeFormatter = new Intl.DateTimeFormat(language, { day: "numeric", month: "short", year: "numeric" });
  const weekdayFormatter = new Intl.DateTimeFormat(language, { weekday: "short" });
  const shortMonth = new Intl.DateTimeFormat(language, { month: "short" });
  const dayFormatter = new Intl.DateTimeFormat(language, { day: "numeric", month: "long" });
  let days;
  let label;
  if (view === 'month') {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const start = startOfWeek(first);
    const count = Math.ceil(((first.getDay() + 6) % 7 + last.getDate()) / 7) * 7;
    days = Array.from({ length: count }, (_, i) => addDays(start, i));
    label = monthFormatter.format(cursor);
  } else {
    const start = startOfWeek(cursor);
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    label = rangeFormatter.formatRange(start, days[6]);
  }
  const shownCount = days.reduce((n, d) => n + (byDay.get(dayKey(d))?.length ?? 0), 0);

  const move = (dir) =>
    setCursor((c) => (view === 'month' ? new Date(c.getFullYear(), c.getMonth() + dir, 1) : addDays(c, 7 * dir)));

  const now = nowDate().getTime();
  const upcoming = items.filter((d) => new Date(d.due).getTime() >= now).slice(0, 6);

  return (
    <>
      <ShellTitle
        title={translate("Calendar")}
        meta={
          <>
            <CalendarDays aria-hidden="true" />
            <b>{translate("Upcoming: {count}", { count: items.filter((d) => new Date(d.due).getTime() >= now).length })}</b>
            <span className="sl-dot" aria-hidden="true" />
            {translate("Deadlines: {count} across {courses} courses", { count: all.length, courses: courses.length })}
          </>
        }
      />

      <section className="sl-card fw-cal" aria-labelledby="fw-cal-label">
        <div className="fw-cal__bar">
          <div className="fw-cal__nav">
            <Button variant="secondary" size="sm" iconOnly icon={<ChevronLeft />} aria-label={translate(view === "month" ? "Previous month" : "Previous week")} onClick={() => move(-1)} />
            <Button variant="secondary" size="sm" onClick={() => setCursor(today)}>{translate("Today")}</Button>
            <Button variant="secondary" size="sm" iconOnly icon={<ChevronRight />} aria-label={translate(view === "month" ? "Next month" : "Next week")} onClick={() => move(1)} />
            <h2 id="fw-cal-label" aria-live="polite">{label}</h2>
          </div>
          <div className="fw-cal__tools">
            <label className="sl-sort">
              <span className="sr-only">{translate("Course")}</span>
              <BookOpen aria-hidden="true" />
              <select value={course} onChange={(e) => setCourse(e.target.value)}>
                <option value="all">{translate("All courses")}</option>
                {courses.map((e) => (
                  <option key={e.course.id} value={e.course.id}>{e.course.title}</option>
                ))}
              </select>
            </label>
            <Segmented
              label={translate("Calendar view")}
              value={view}
              onChange={setView}
              items={[
                { key: 'month', label: translate("Month") },
                { key: 'week', label: translate("Week") },
              ]}
            />
          </div>
        </div>

        <div className="fw-cal__scroll">
          <div className={cx('fw-cal__grid', view === 'week' && 'fw-cal__grid--week')} role="grid" aria-label={label}>
            <div role="row" className="fw-cal__row fw-cal__row--head">
              {days.slice(0, 7).map((day) => (
                <span key={dayKey(day)} role="columnheader" className="fw-cal__wd">{weekdayFormatter.format(day)}</span>
              ))}
            </div>
            {Array.from({ length: days.length / 7 }, (_, r) => (
              <div key={r} role="row" className="fw-cal__row">
                {days.slice(r * 7, r * 7 + 7).map((d) => {
                  const k = dayKey(d);
                  const list = byDay.get(k) ?? [];
                  const outside = view === 'month' && d.getMonth() !== cursor.getMonth();
                  return (
                    <div
                      key={k}
                      role="gridcell"
                      className={cx('fw-cal__cell', outside && 'is-outside', k === todayKey && 'is-today', list.length > 0 && 'has-items')}
                      aria-label={list.length ? translate("{date}, deadlines: {count}", { date: dayFormatter.format(d), count: list.length }) : dayFormatter.format(d)}
                    >
                      <time dateTime={k} className="fw-cal__day">
                        {view === 'week' && <span className="fw-cal__wdm">{weekdayFormatter.format(d)} </span>}
                        {d.getDate()}
                        {(d.getDate() === 1 || view === 'week') && ` ${shortMonth.format(d)}`}
                      </time>
                      {list.length > 0 && (
                        <div className="fw-cal__items">
                          {list.map((it) => (
                            <Item key={it.kind + it.id} item={it} full={view === 'week'} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        {shownCount === 0 && <p className="fw-muted fw-cal__none">{translate(view === "month" ? "Nothing due this month." : "Nothing due this week.")}</p>}
        <p className="fw-cal__legend">
          <span><ClipboardList aria-hidden="true" />{translate("Task")}</span>
          <span><FileQuestion aria-hidden="true" />{translate("Quiz")}</span>
          <span><CalendarClock aria-hidden="true" />{translate("Deadline extended for you")}</span>
        </p>
      </section>

      <section className="sl-card fw-agenda" aria-labelledby="fw-agenda-title">
        <h2 id="fw-agenda-title"><Layers aria-hidden="true" />{translate("Upcoming")}</h2>
        {upcoming.length === 0 ? (
          <EmptyState compact title={translate("Nothing due")} />
        ) : (
          <ol className="fw-agenda__list">
            {upcoming.map((it) => (
              <li key={it.kind + it.id}>
                <span className="fw-agenda__date">
                  <time dateTime={it.due}>{formatDateTime(it.due, language)}</time>
                </span>
                <Item item={it} full />
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
