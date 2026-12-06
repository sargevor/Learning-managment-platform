import { useLanguage } from '../../i18n/LanguageProvider';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calendar, CalendarClock, Check, ChevronRight, CircleAlert, ClipboardCheck, ClipboardList, Clock, FileText, Layers, RotateCcw, Send, Sparkles } from 'lucide-react';

import { getStudentAssignments } from '../../data/studentView';
import { dueFor, enrolledCourses, extensionFor, useLms, DEMO_STUDENT_ID } from '../../lib/lms';
import { ShellTitle } from '../../components/layout/AppShell';
import { EmptyState, Tabs } from '../../components/ui/Misc';
import { SearchBar } from '../../components/ui/SearchBar';
import { Chip, DateBlock, Ring } from '../../components/ui/Visual';
import { daysUntil, percent, TODAY } from '../../lib/format';
import { CATEGORY_ICONS } from '../../lib/visual';

const MATCH = {
  all: ['not-started', 'draft', 'returned', 'submitted', 'graded', 'overdue'],
  todo: ['not-started', 'draft', 'returned'],
  submitted: ['submitted'],
  graded: ['graded'],
  overdue: ['overdue'],
};

const STATUS = {
  'not-started': { label: 'New', icon: Sparkles, tone: 'grey' },
  draft: { label: 'Draft', icon: FileText, tone: 'grey' },
  submitted: { label: 'Submitted', icon: Send, tone: 'grey' },
  graded: { label: 'Graded', icon: Check, tone: 'blue' },
  overdue: { label: 'Overdue', icon: CircleAlert, tone: 'red' },
  returned: { label: 'Needs revision', icon: RotateCcw, tone: 'red' },
};

const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function Row({ a }) {
  const { t: translate } = useLanguage();
  const s = STATUS[a.status];
  const open = a.status === 'not-started' || a.status === 'draft' || a.status === 'returned';
  const due = dueFor(a.assignment);
  const extended = Boolean(extensionFor(a.assignment.id, DEMO_STUDENT_ID));
  const left = daysUntil(due);
  const urgent = open && left <= 2;
  const CatIcon = CATEGORY_ICONS[a.course.category];
  const graded = a.status === 'graded' && a.submission?.score !== undefined;
  return (
    <Link to={`/student/assignments/${a.assignment.id}`} className="sl-arow">
      <DateBlock date={due} urgent={urgent || a.status === 'overdue'} />
      <img src={a.course.image} alt="" className="sl-arow__img" loading="lazy" />
      <span className="sl-arow__text">
        <span className="sl-arow__title">{a.assignment.title}</span>
        <span className="sl-arow__course">
          <CatIcon aria-hidden="true" />
          <span>{a.course.title}</span>
        </span>
      </span>
      {extended && <Chip tone="blue" className="fw-arow-ext" icon={<CalendarClock aria-hidden="true" />} title={translate("Deadline extended for you")}>{translate("Extended")}</Chip>}
      <Chip tone={s.tone} className="sl-arow__status" icon={<s.icon aria-hidden="true" />}>{translate(s.label)}</Chip>
      {open && (
        <Chip tone={urgent ? 'red' : 'grey'} className="sl-arow__left" icon={<Clock aria-hidden="true" />}>
          {left < 0 ? `${-left} d late` : left === 0 ? translate("Today") : `${left} d`}
        </Chip>
      )}
      {graded && (
        <Ring value={percent(a.submission.score, a.assignment.maxScore)} size={52} thickness={6} label={`Score ${a.submission.score} of ${a.assignment.maxScore}`}>
          {a.submission.score}
        </Ring>
      )}
      <ChevronRight aria-hidden="true" className="sl-arow__chev" />
    </Link>
  );
}

export function StudentAssignmentsPage() {
  const { t: translate } = useLanguage();
  useLms();
  const all = getStudentAssignments();
  const [filter, setFilter] = useState('all');
  const [course, setCourse] = useState('all');
  const [q, setQ] = useState('');

  const list = useMemo(
    () =>
      all.filter(
        (a) =>
          MATCH[filter].includes(a.status) &&
          (course === 'all' || a.course.id === course) &&
          (!q.trim() || a.assignment.title.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [all, filter, course, q],
  );

  const count = (f) => all.filter((a) => MATCH[f].includes(a.status)).length;

  const open = list.filter((a) => a.status === 'not-started' || a.status === 'draft');
  const dueIn = (a) => daysUntil(dueFor(a.assignment));
  const left = [
    { key: 'returned', title: 'Needs revision', icon: RotateCcw, red: true, items: list.filter((a) => a.status === 'returned') },
    { key: 'overdue', title: 'Overdue', icon: CircleAlert, red: true, items: list.filter((a) => a.status === 'overdue') },
    { key: 'week', title: 'This week', icon: Calendar, items: open.filter((a) => dueIn(a) <= 7) },
    { key: 'later', title: 'Later', icon: Clock, items: open.filter((a) => dueIn(a) > 7) },
  ].filter((g) => g.items.length > 0);
  const right = [
    {
      key: 'done',
      title: 'Handed in',
      icon: Send,
      items: list.filter((a) => a.status === 'submitted' || a.status === 'graded').sort((x, y) => y.assignment.dueDate.localeCompare(x.assignment.dueDate)),
    },
  ].filter((g) => g.items.length > 0);
  const columns = [left, right].filter((c) => c.length > 0);

  return (
    <>
      <ShellTitle
        title={translate("Assignments")}
        meta={
          <>
            <Calendar aria-hidden="true" />
            <b>{translate("Today")}</b>
            <span className="sl-dot" aria-hidden="true" />
            {WEEKDAYS_LONG[TODAY.getDay()]}, {TODAY.getDate()} {MONTHS_LONG[TODAY.getMonth()]}
          </>
        }
      />

      <section aria-label={translate("Filter assignments")} className="sl-filters">
        <Tabs
          value={filter}
          onChange={setFilter}
          label={translate("Assignment status")}
          items={[
            { key: 'all', label: translate("All"), count: all.length, icon: <Layers /> },
            { key: 'todo', label: translate("To do"), count: count('todo'), icon: <ClipboardList /> },
            { key: 'submitted', label: translate("Submitted"), count: count('submitted'), icon: <Send /> },
            { key: 'graded', label: translate("Graded"), count: count('graded'), icon: <Check /> },
            { key: 'overdue', label: translate("Overdue"), count: count('overdue'), icon: <CircleAlert /> },
          ]}
        />
        <div className="sl-filters__right">
          <SearchBar value={q} onChange={setQ} placeholder={translate("Search by title")} label={translate("Search by title")} className="sl-filters__search" />
          <label className="sl-sort">
            <span className="sr-only">{translate("Course")}</span>
            <BookOpen aria-hidden="true" />
            <select value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="all">{translate("All courses")}</option>
              {enrolledCourses().map((e) => (
                <option key={e.course.id} value={e.course.id}>{e.course.title}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {list.length === 0 ? (
        <div className="sl-card">
          <EmptyState icon={<ClipboardCheck size={24} />} title={filter === 'todo' ? translate("All handed in") : translate("No assignments")} />
        </div>
      ) : (
        <section className="sl-agroups">
          {columns.map((col, ci) => (
            <div key={ci} className="sl-agroups__col">
              {col.map((g) => (
                <div key={g.key} className="sl-card sl-agroup">
                  <h2>
                    <g.icon aria-hidden="true" className={g.red ? 'is-red' : undefined} />
                    {translate(g.title)}
                  </h2>
                  <div className="sl-agroup__list">
                    {g.items.map((a) => (
                      <Row key={a.assignment.id} a={a} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
