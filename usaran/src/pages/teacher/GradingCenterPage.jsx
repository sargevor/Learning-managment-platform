import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, Clock, Inbox, Layers, MessageSquare, PartyPopper, Search, SquareCheckBig, Undo2 } from 'lucide-react';
import { getTeacherCourses } from '../../data/teacherView';
import { fullName } from '../../data/users';
import { ageShort, CourseIcon, courseShort, GradingPanel, hasUnreadQuestion, nextUngraded, todayLabel } from '../../components/course/GradingPanel';
import { ShellTitle } from '../../components/layout/AppShell';
import { Avatar, EmptyState } from '../../components/ui/Misc';
import { cx } from '../../lib/format';
import { assignments, submissionRows, teacherCourseIds, useLms } from '../../lib/lms';

const PAGE = 9;

/** Tab key → submission status in that tab. */
const TAB_STATUS = { pending: 'submitted', returned: 'returned', graded: 'graded' };
const tabOf = (status) => (status === 'graded' ? 'graded' : status === 'returned' ? 'returned' : 'pending');

export function GradingCenterPage() {
  const { t: translate } = useLanguage();
  useLms();
  const [params, setParams] = useSearchParams();
  const all = submissionRows();
  const [course, setCourse] = useState('all');
  const [assignment, setAssignment] = useState('all');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(() => tabOf(all.find((r) => r.submission.id === params.get('submission'))?.submission.status));
  const [selectedId, setSelectedId] = useState(() => params.get('submission') ?? undefined);
  const [limit, setLimit] = useState(PAGE);

  const filtered = all.filter(
    (r) =>
      (course === 'all' || r.course.id === course) &&
      (assignment === 'all' || r.assignment.id === assignment) &&
      (!q.trim() || fullName(r.student).toLowerCase().includes(q.trim().toLowerCase())),
  );
  const count = (t) => filtered.filter((r) => r.submission.status === TAB_STATUS[t]).length;
  const queue = filtered.filter((r) => r.submission.status === TAB_STATUS[tab]);
  const selected = queue.find((r) => r.submission.id === selectedId) ?? queue[0];
  const selectedIndex = selected ? queue.indexOf(selected) : -1;
  // Keep the open submission visible even when it sits past the "more" cut-off.
  const visible = queue.slice(0, Math.max(limit, selectedIndex + 1));
  const assignmentOptions = assignments.filter((a) => teacherCourseIds().includes(a.courseId) && (course === 'all' || a.courseId === course));
  const chipCourses = getTeacherCourses().filter((c) => c.status === 'published');
  const pendingAll = all.filter((r) => r.submission.status === 'submitted' && r.submission.submittedAt);
  const oldest = pendingAll.reduce((m, r) => (!m || r.submission.submittedAt < m ? r.submission.submittedAt : m), undefined);

  const select = (id) => {
    setSelectedId(id);
    setParams({ submission: id }, { replace: true });
  };
  const next = () => {
    if (queue.length < 2 || selectedIndex < 0) return;
    select(queue[(selectedIndex + 1) % queue.length].submission.id);
  };
  const resetQueue = () => {
    setSelectedId(undefined);
    setLimit(PAGE);
  };
  const switchTab = (t) => {
    setTab(t);
    resetQueue();
  };

  /** T4: after publishing (or returning), open the next ungraded submission in the current filters. */
  const onPublished = (id) => {
    const n = nextUngraded(filtered, id);
    setTab('pending');
    setLimit(PAGE);
    if (n) select(n.submission.id);
    else {
      setSelectedId(undefined);
      setParams({}, { replace: true });
    }
  };

  const tabs = [
    { key: 'pending', label: 'To grade', icon: null, cls: 'tw-seg__n tw-seg__n--blue' },
    { key: 'returned', label: 'Returned', icon: <Undo2 aria-hidden="true" />, cls: 'tw-seg__n' },
    { key: 'graded', label: 'Graded', icon: <Check aria-hidden="true" />, cls: 'tw-seg__n' },
  ];
  const emptyTitle = { pending: 'All graded', returned: 'Nothing returned', graded: 'Nothing graded' }[tab];

  return (
    <div className="tw-page">
      <ShellTitle
        title={translate("Grading")}
        meta={
          <>
            <Clock aria-hidden="true" />
            <b>{oldest ? `Oldest ${ageShort(oldest)}` : translate("All graded")}</b>
            <span className="tw-dot" aria-hidden="true" />
            {todayLabel()}
          </>
        }
      />

      <section className="tw-toolbar" aria-label={translate("Filters")}>
        <div className="tw-seg" role="tablist" aria-label={translate("Status")}>
          {tabs.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => switchTab(t.key)}>
              {t.icon}{translate(t.label)}<span className={t.cls}>{count(t.key)}</span>
            </button>
          ))}
        </div>
        <label className="tw-search">
          <Search aria-hidden="true" />
          <input type="search" aria-label={translate("Search students")} placeholder={translate("Student name")} value={q} onChange={(e) => { setQ(e.target.value); resetQueue(); }} />
        </label>
        <div className="tw-chipbar" role="group" aria-label={translate("Course")}>
          <button type="button" className="tw-fchip tw-fchip--plain" aria-pressed={course === 'all'} onClick={() => { setCourse('all'); setAssignment('all'); resetQueue(); }}>
            <Layers aria-hidden="true" />{translate("All")}
          </button>
          {chipCourses.map((c) => (
            <button key={c.id} type="button" className="tw-fchip tw-fchip--plain" aria-pressed={course === c.id} title={c.title} onClick={() => { setCourse(c.id); setAssignment('all'); resetQueue(); }}>
              <CourseIcon id={c.id} size={16} />{courseShort(c.id)}
            </button>
          ))}
        </div>
        <label className="tw-selectpill">
          <span className="tw-sr">{translate("Task")}</span>
          <select value={assignment} onChange={(e) => { setAssignment(e.target.value); resetQueue(); }}>
            <option value="all">{translate("All tasks")}</option>
            {assignmentOptions.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
          </select>
          <ChevronDown aria-hidden="true" />
        </label>
      </section>

      <div className="tw-split">
        <section className="tw-card tw-queue" aria-label={translate("Queue")}>
          {queue.length === 0 ? (
            <EmptyState compact icon={<SquareCheckBig size={22} />} title={tab === 'pending' ? translate("Queue is empty") : emptyTitle} />
          ) : (
            <>
              <div role="listbox" aria-label={translate("Submissions")} className="tw-queue__list">
                {visible.map((r) => {
                  const active = selected?.submission.id === r.submission.id;
                  const name = fullName(r.student);
                  const st = r.submission.status;
                  const nv = r.submission.versions?.length ?? 0;
                  const unread = hasUnreadQuestion(r.assignment.id, r.student.id);
                  return (
                    <button key={r.submission.id} type="button" role="option" aria-selected={active} className={cx('tw-qitem', active && 'is-active')} onClick={() => select(r.submission.id)}>
                      <span className="fg-avatar">
                        <Avatar name={name} size={42} />
                        {unread && <span className="fg-unread" title={translate("New question from the student")}><MessageSquare aria-hidden="true" /><span className="tw-sr">{translate("New question")}</span></span>}
                      </span>
                      <span className="tw-qitem__text">
                        <span className="tw-qitem__name">{name}</span>
                        <span className="tw-qitem__task"><CourseIcon id={r.course.id} size={13} /><span className="tw-ell">{r.assignment.title}</span></span>
                      </span>
                      <span className="tw-qitem__side">
                        {st === 'graded' && <span className="tw-chip tw-chip--blue"><Check aria-hidden="true" />{r.submission.score}/{r.assignment.maxScore}</span>}
                        {st === 'returned' && <span className="tw-chip tw-chip--soft"><Undo2 aria-hidden="true" />{translate("Needs revision")}</span>}
                        {st === 'submitted' && <span className="tw-chip tw-chip--soft"><Clock aria-hidden="true" />{r.submission.submittedAt ? ageShort(r.submission.submittedAt) : '—'}</span>}
                        <span className="fg-side-row">
                          {nv > 1 && <span className="tw-chip tw-chip--xs fg-vchip">v{nv}</span>}
                          {r.submission.late && <span className="tw-chip tw-chip--red tw-chip--xs">{translate("Late")}</span>}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {queue.length > visible.length && (
                <button type="button" className="tw-more" onClick={() => setLimit(visible.length + PAGE)}>
                  <ChevronDown aria-hidden="true" />{queue.length - visible.length} {translate("more")}
                </button>
              )}
            </>
          )}
        </section>

        <div className="tw-card tw-split__main">
          {selected ? (
            <GradingPanel key={selected.submission.id} row={selected} onPublished={onPublished} onNext={queue.length > 1 ? next : undefined} />
          ) : tab === 'pending' ? (
            <EmptyState icon={<PartyPopper size={24} />} title={translate("All graded")} text={translate("Nothing is waiting for a grade in these filters.")} />
          ) : (
            <EmptyState icon={<Inbox size={24} />} title={translate("Pick a submission")} />
          )}
        </div>
      </div>
    </div>
  );
}
