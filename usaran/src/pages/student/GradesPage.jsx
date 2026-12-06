import { useLanguage } from '../../i18n/LanguageProvider';
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Award, Check, CircleCheck, CircleX, ClipboardList, Clock, Layers, ListChecks, MessageSquare, MessageSquareText, RotateCcw, Search } from 'lucide-react';
import { courseGrade, overallGrade, studentCourseIds, useLms, DEMO_STUDENT_ID } from '../../lib/lms';
import { getCourse } from '../../data/courses';
import { ShellTitle } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Overlay';
import { Conversation } from '../../components/course/Conversation';
import { cx, formatShortDate, letterGrade } from '../../lib/format';

const STATUS = {
  graded: { label: 'Graded', icon: Check, tone: 'blue' },
  passed: { label: 'Passed', icon: CircleCheck, tone: 'blue' },
  failed: { label: 'Not passed', icon: CircleX, tone: 'grey' },
  pending: { label: 'In review', icon: Clock, tone: 'grey' },
  returned: { label: 'Needs revision', icon: RotateCcw, tone: 'red' },
};

/** Row status key for an item from courseGrade(). */
function rowStatus(i) {
  if (i.state === 'graded') return i.kind === 'quiz' ? (i.passed ? 'passed' : 'failed') : 'graded';
  return i.state;
}

const SHOWN = ['graded', 'pending', 'returned'];

export function GradesPage() {
  const { language, t: translate } = useLanguage();
  useLms();
  const [kind, setKind] = useState('assignment');
  const [course, setCourse] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [ask, setAsk] = useState(null);
  const closeAsk = useCallback(() => setAsk(null), []);

  /* Everything below comes from the same calculation as the teacher gradebook. */
  const perCourse = studentCourseIds()
    .map((cid) => ({ course: getCourse(cid), grade: courseGrade(cid) }))
    .filter((c) => c.course);
  const overall = overallGrade();
  const rows = perCourse.flatMap(({ course: c, grade }) =>
    grade.items
      .filter((i) => SHOWN.includes(i.state))
      .map((i) => ({ ...i, course: c, status: rowStatus(i), date: i.date ?? i.due })),
  );
  const gradedCount = rows.filter((r) => r.state === 'graded').length;
  const pendingCount = rows.filter((r) => r.state === 'pending').length;
  const returnedCount = rows.filter((r) => r.state === 'returned').length;

  const filtered = rows
    .filter((r) => (kind === 'all' || r.kind === kind) && (course === 'all' || r.course.id === course) && (!q.trim() || r.title.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => {
      const val = (r) => (sort.key === 'date' ? r.date ?? '' : r.percent ?? -1);
      const x = val(a);
      const y = val(b);
      const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
      return sort.dir === 'asc' ? c : -c;
    });

  const byCourse = perCourse.filter((c) => c.grade.percent !== null || c.grade.items.some((i) => SHOWN.includes(i.state)));
  const filterCourses = perCourse.filter((c) => rows.some((r) => r.course.id === c.course.id));
  const pct = overall.percent;

  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }));
  const sortIcon = (key) => (sort.key === key ? sort.dir === 'asc' ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" /> : null);
  const ariaSort = (key) => (sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');

  return (
    <>
      <ShellTitle
        title={translate("Grades")}
        meta={
          <>
            <Check aria-hidden="true" />
            <b>{gradedCount} {translate("graded")}</b>
            <span className="sr-dot" aria-hidden="true" />
            {pendingCount} {translate("in review")}
          </>
        }
      />

      <section className="sr-grades-hero">
        <div className="sr-overall">
          <div className="sr-overall__top">
            <div
              className="sr-overall__ring"
              role="img"
              aria-label={pct === null ? translate("No grades yet") : `Overall ${pct}%, grade ${letterGrade(pct)}${overall.provisional ? ', provisional' : ''}`}
              style={{ background: `conic-gradient(var(--surface) 0 ${pct ?? 0}%, rgba(255,255,255,.16) 0)` }}
            >
              <div className="sr-overall__ring-inner">
                <Award aria-hidden="true" />
                <b>{pct === null ? '–' : letterGrade(pct)}</b>
              </div>
            </div>
            <div className="sr-minw">
              <div className="sr-overall__value"><b>{pct ?? '–'}</b>{pct !== null && <span>%</span>}</div>
              <div className="sr-overall__label">
                {translate("Weighted average")}
                {overall.provisional && <span className="fw-prov fw-prov--dark" title={translate("Some scores are still missing")}>{translate("Provisional")}</span>}
              </div>
            </div>
          </div>
          <div className="sr-overall__split">
            <div><Check aria-hidden="true" /><b>{gradedCount}</b><span>{translate("Graded")}</span></div>
            <div><Clock aria-hidden="true" /><b>{pendingCount}</b><span>{translate("In review")}</span></div>
            <div><RotateCcw aria-hidden="true" /><b>{returnedCount}</b><span>{translate("To revise")}</span></div>
          </div>
        </div>

        <div className="sr-card sr-span2">
          <h2 className="sr-h2 sr-mb6">{translate("By course")}</h2>
          <div className="sr-bycourse">
            {byCourse.map(({ course: c, grade }) => (
              <button key={c.id} type="button" className={cx('sr-bycourse__row', 'fw-bycourse', course === c.id && 'is-on')} aria-pressed={course === c.id} onClick={() => setCourse(course === c.id ? 'all' : c.id)}>
                <img src={c.image} alt="" />
                <span className="sr-bycourse__main">
                  <span className="sr-bycourse__top">
                    <span className="sr-ellipsis sr-strong">{c.title}</span>
                    {grade.provisional && <span className="fw-prov" title={translate("Some scores are still missing")}>{translate("Provisional")}</span>}
                  </span>
                  <span className="sr-bar"><span style={{ width: `${grade.percent ?? 0}%` }} /></span>
                  <span className="fw-comps">
                    {grade.components.map((k) => (
                      <span key={k.key} className="fw-comp">
                        <b>{translate(k.label)}</b> {k.weight}%
                        {k.percent === null ? (
                          <span className="fw-muted"> {translate("· no scores yet")}</span>
                        ) : (
                          <>
                            {' '}· {k.percent}% → <b>{k.contribution} {translate("pts")}</b>
                          </>
                        )}
                        <span className="fw-muted"> ({k.graded}/{k.total})</span>
                      </span>
                    ))}
                  </span>
                </span>
                <b className="sr-bycourse__avg">{grade.percent ?? '–'}{grade.percent !== null && <span>%</span>}</b>
              </button>
            ))}
            {byCourse.length === 0 && <EmptyState compact title={translate("No grades yet")} />}
          </div>
        </div>
      </section>

      <section className="sr-card fw-grades" aria-labelledby="all-title">
        <div className="sr-card__head">
          <h2 id="all-title" className="sr-h2">{translate("All grades")}</h2>
          <div className="sr-filters" role="group" aria-label={translate("Filter by course")}>
            <button type="button" className="sr-fchip" aria-pressed={course === 'all'} onClick={() => setCourse('all')}>
              <Layers aria-hidden="true" className="sr-fchip__icon" />{translate("All")}<span className="sr-fchip__n">{rows.length}</span>
            </button>
            {filterCourses.map(({ course: c }) => (
              <button key={c.id} type="button" className="sr-fchip" aria-pressed={course === c.id} onClick={() => setCourse(c.id)} title={c.title}>
                <img src={c.image} alt="" />
                <span className="sr-fchip__label">{c.title}</span>
                <span className="sr-fchip__n">{rows.filter((r) => r.course.id === c.id).length}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sr-toolbar">
          <label className="sr-search">
            <Search aria-hidden="true" />
            <span className="sr-only">{translate("Search")}</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={translate("Search")} />
          </label>
          <div className="sr-seg" role="group" aria-label={translate("Type")}>
            <button type="button" aria-pressed={kind === 'assignment'} onClick={() => setKind('assignment')}><ClipboardList aria-hidden="true" />{translate("Tasks")}</button>
            <button type="button" aria-pressed={kind === 'quiz'} onClick={() => setKind('quiz')}><ListChecks aria-hidden="true" />{translate("Quizzes")}</button>
            <button type="button" aria-pressed={kind === 'all'} onClick={() => setKind('all')}><Layers aria-hidden="true" />{translate("All")}</button>
          </div>
        </div>

        <div className="sr-table-wrap">
          <div role="table" aria-label={translate("Grades")} className="sr-table">
            <div role="row" className="sr-trow sr-trow--head">
              <span role="columnheader">{translate("Item")}</span>
              <span role="columnheader">{translate("Course")}</span>
              <span role="columnheader" aria-sort={ariaSort('date')}>
                <button type="button" className="sr-sort" onClick={() => toggleSort('date')}>{translate("Date")}{sortIcon('date')}</button>
              </span>
              <span role="columnheader" aria-sort={ariaSort('score')}>
                <button type="button" className="sr-sort" onClick={() => toggleSort('score')}>{translate("Score")}{sortIcon('score')}</button>
              </span>
              <span role="columnheader">{translate("Status")}</span>
              <span role="columnheader"><span className="sr-only">{translate("Actions")}</span></span>
            </div>
            {filtered.length === 0 ? (
              <EmptyState compact icon={<Search size={22} />} title={translate("Nothing found")} />
            ) : (
              filtered.map((r) => {
                const st = STATUS[r.status] ?? STATUS.graded;
                const StIcon = st.icon;
                return (
                  <div key={r.kind + r.id} role="row" className="sr-trow fw-trow">
                    <span role="cell" className="sr-tcell-item">
                      <span className="sr-ibox" aria-hidden="true">{r.kind === 'quiz' ? <ListChecks /> : <ClipboardList />}</span>
                      <Link to={r.to} className="sr-ellipsis sr-strong fw-trow__link">{r.title}</Link>
                      {r.feedback && (
                        <span className="sr-fb" title={r.feedback}>
                          <MessageSquareText aria-hidden="true" />
                          <span className="sr-only">{translate("Feedback:")} {r.feedback}</span>
                        </span>
                      )}
                    </span>
                    <span role="cell" className="sr-tcell-course">
                      <img src={r.course.image} alt="" />
                      <span className="sr-ellipsis">{r.course.title}</span>
                    </span>
                    <span role="cell" className="sr-tcell-date">{r.date ? <time dateTime={r.date}>{formatShortDate(r.date, language)}</time> : '–'}</span>
                    <span role="cell" className="sr-tcell-score">
                      {r.state !== 'graded' ? (
                        <span className="sr-dash">–</span>
                      ) : (
                        <>
                          <b>{r.score}<span>/{r.max}</span></b>
                          <span className="sr-bar sr-bar--thin"><span style={{ width: `${r.percent}%` }} /></span>
                        </>
                      )}
                    </span>
                    <span role="cell">
                      <span className={cx('sr-chip', 'sr-chip--lg', st.tone === 'blue' && 'sr-chip--blue', st.tone === 'red' && 'sr-chip--red')}><StIcon aria-hidden="true" />{translate(st.label)}</span>
                    </span>
                    <span role="cell" className="fw-trow__act">
                      {r.state === 'graded' && (
                        <button type="button" className="fw-ask-btn" onClick={() => setAsk(r)} aria-label={translate("Ask about the grade for {title}", { title: r.title })}>
                          <MessageSquare aria-hidden="true" />
                          {translate("Ask")}
                        </button>
                      )}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      <Modal
        open={Boolean(ask)}
        onClose={closeAsk}
        title={translate("Ask about this grade")}
        description={ask ? `${ask.title} · ${ask.course.title} · ${ask.score}/${ask.max}` : undefined}
      >
        {ask && (
          <Conversation
            kind={ask.kind}
            itemId={ask.id}
            studentId={DEMO_STUDENT_ID}
            role="student"
            about={{ label: `Grade: ${ask.score}/${ask.max}` }}
          />
        )}
      </Modal>
    </>
  );
}
