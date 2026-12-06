import { useLanguage } from '../../i18n/LanguageProvider';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Calendar, CalendarRange, ChartColumn, ChevronRight, CircleAlert, CircleCheck, ClipboardList, Clock, Download, FileSpreadsheet, FileText, Layers, ListChecks, Printer, Target, TrendingDown, TrendingUp, User, UserPlus, Users, X } from 'lucide-react';

import { enrollmentTrend, trendLabels } from '../../data/analytics';
import { assignments, coursePerformance as computePerformance, downloadText, enrolledStudentIds, studentRecords as computeRecords, submissionRows, teacherQuizList, useLms } from '../../lib/lms';
import { getCourse } from '../../data/courses';
import { quizResultSummary, shortTitle, getTeacherCourses } from '../../data/teacherView';
import { fullName, getUser } from '../../data/users';
import { useToast } from '../../context/ToastContext';
import { ShellTitle } from '../../components/layout/AppShell';
import { BarChart, CHART_COLORS } from '../../components/charts/Charts';
import { DataTable } from '../../components/ui/DataTable';
import { Avatar, DemoFlag, EmptyState } from '../../components/ui/Misc';
import { Dropdown } from '../../components/ui/Overlay';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { StatusBadge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { Meter } from '../../components/ui/Visual';
import { average, cx, formatDate, formatNumber, formatShortDate, shortAge } from '../../lib/format';
import { CourseIcon, reasonSummary } from './TeacherStudentsPage';

const RANGE_MONTHS = { '30': 2, '90': 3, '365': 12, custom: 6 };
const RANGES = [
  { key: '30', label: 'Month', icon: Clock, report: 'Monthly report', when: 'in 30 days' },
  { key: '90', label: 'Term', icon: Layers, report: 'Term report', when: 'this term' },
  { key: '365', label: 'Year', icon: Calendar, report: 'Year report', when: 'this year' },
  { key: 'custom', label: 'Custom', icon: CalendarRange, report: 'Custom report', when: 'this period' },
];

const SAVED = [
  { id: 'r1', kind: 'monthly', title: 'September summary', icon: FileText, created: '2026-10-01' },
  { id: 'r2', kind: 'risk', title: 'At-risk students', icon: CircleAlert, created: '2026-10-14' },
  { id: 'r3', kind: 'assignments', title: 'Task results', icon: ClipboardList, created: '2026-10-10' },
  { id: 'r4', kind: 'quizzes', title: 'Quiz results', icon: ListChecks, created: '2026-10-08' },
];

const sum = (v) => v.reduce((a, b) => a + b, 0);

/** "Nice" tick step for an axis. */
function niceStep(raw) {
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  return ([1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow);
}

export function ReportsPage() {
  const { language, t: translate } = useLanguage();
  const version = useLms();
  const toast = useToast();
  // Completion and scores are computed from the shared records (T3).
  const coursePerformance = useMemo(() => computePerformance(), [version]);
  const studentRecords = useMemo(() => computeRecords(), [version]);
  const [range, setRange] = useState('90');
  const [from, setFrom] = useState('2026-07-01');
  const [to, setTo] = useState('2026-10-15');
  const [course, setCourse] = useState('all');
  const [student, setStudent] = useState('all');
  const [report, setReport] = useState(null);

  const perf = coursePerformance.filter((p) => course === 'all' || p.courseId === course);
  const months = RANGE_MONTHS[range];
  const rangeInfo = RANGES.find((r) => r.key === range);
  const records = useMemo(
    () => studentRecords.filter((r) => (course === 'all' || r.courseIds.includes(course)) && (student === 'all' || r.userId === student)),
    [studentRecords, course, student],
  );

  // Monthly new enrolments over the selected courses (12 months, Nov to Oct).
  // Sample data: there are no enrolment records in the demo.
  const monthly = trendLabels.map((_, i) => sum(perf.map((p) => enrollmentTrend[p.courseId]?.[i] ?? 0)));
  const win = monthly.slice(-months);
  const prev = months * 2 <= monthly.length ? monthly.slice(-2 * months, -months) : null;
  const growth = prev ? Math.round((sum(win) / sum(prev) - 1) * 100) : Math.round((win[win.length - 1] / win[0] - 1) * 100);
  const newEnrollments = sum(win);
  const title = translate(growth >= 0 ? "Enrolments up {pct}% {when}" : "Enrolments down {pct}% {when}", { pct: Math.abs(growth), when: translate(rangeInfo.when) });
  const period = range === 'custom' ? `${formatShortDate(from, language)} – ${formatShortDate(to, language)} ${to.slice(0, 4)}` : `${translate(trendLabels[12 - months])} – ${translate(trendLabels[11])} 2026`;

  const exportAs = (fmt) => {
    if (fmt === 'CSV') {
      const lines = [
        ['Course', 'Students', 'Completion %', 'Fully completed', 'Tasks %', 'Quizzes %', 'Active last 7 days'],
        ...coursePerformance.map((p) => [getCourse(p.courseId)?.title ?? p.courseId, p.students, p.completionRate, p.fullyCompleted, p.avgAssignment, p.avgQuiz, p.activeLast7]),
      ];
      downloadText('course-report.csv', lines.map((l) => l.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(',')).join('\n'));
      return;
    }
    if (fmt === 'PDF') {
      window.print();
      return;
    }
    toast.info(translate("Export as {format}", { format: fmt }), translate("Demo only: use CSV."));
  };
  const actions = (
    <>
      <Dropdown
        trigger={({ toggle, open }) => (
          <button type="button" className="tp-iconbtn tp-iconbtn--navy" aria-label={translate("Export")} aria-expanded={open} onClick={toggle}>
            <Download aria-hidden="true" />
          </button>
        )}
      >
        {(close) => (
          <>
            <button type="button" className="dropdown__item" onClick={() => { exportAs('PDF'); close(); }}><FileText />PDF</button>
            <button type="button" className="dropdown__item" onClick={() => { exportAs('Excel'); close(); }}><FileSpreadsheet />Excel</button>
            <button type="button" className="dropdown__item" onClick={() => { exportAs('CSV'); close(); }}><FileText />CSV</button>
          </>
        )}
      </Dropdown>
      <button type="button" className="tp-iconbtn" aria-label={translate("Print")} onClick={() => window.print()}>
        <Printer aria-hidden="true" />
      </button>
    </>
  );

  if (report) {
    return <ReportDetail report={report} onBack={() => setReport(null)} actions={actions} coursePerformance={coursePerformance} studentRecords={studentRecords} />;
  }

  /* Lead chart geometry */
  const W = 1200;
  const H = 260;
  const step = niceStep((Math.max(...monthly) - Math.min(...monthly)) / 3 || 1);
  const lo = Math.max(0, Math.floor(Math.min(...monthly) / step) * step - step);
  const hi = Math.ceil(Math.max(...monthly) / step) * step;
  const yOf = (v) => 250 - ((v - lo) / Math.max(1, hi - lo)) * 240;
  const pts = monthly.map((v, i) => [(i * W) / (monthly.length - 1), yOf(v)] );
  const line = 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L');
  const ticks = [];
  for (let v = hi; v > lo; v -= step) ticks.push(v);
  const shadeLeft = ((12 - months) / 11) * 100;
  const marks = [0, monthly.length - 1];

  /* Course comparison */
  const perfRows = perf.map((p) => ({ ...p, avg: Math.round((p.avgAssignment + p.avgQuiz) / 2) }));
  const lagging = [...perfRows].sort((a, b) => a.completionRate - b.completionRate)[0];
  const compTitle = perfRows.length > 1 && lagging ? translate("{course}: completion lags", { course: shortTitle(lagging.courseId) }) : lagging ? translate("{course}: {pct}% complete", { course: shortTitle(lagging.courseId), pct: lagging.completionRate }) : translate("Courses");

  /* Score distribution */
  const buckets = [
    { label: '<60', title: 'under 60', test: (s) => s < 60 },
    { label: '60s', title: '60–69', test: (s) => s >= 60 && s < 70 },
    { label: '70s', title: '70–79', test: (s) => s >= 70 && s < 80 },
    { label: '80s', title: '80–89', test: (s) => s >= 80 && s < 90 },
    { label: '90+', title: '90+', test: (s) => s >= 90 },
  ].map((b) => ({ ...b, n: records.filter((r) => b.test(r.avgScore)).length }));
  const maxN = Math.max(1, ...buckets.map((b) => b.n));
  const topBucket = buckets.reduce((a, b) => (b.n > a.n ? b : a), buckets[0]);

  /* Course breakdown: one row per course in the filter. */
  const breakdown = perfRows.map((p) => {
    const ids = enrolledStudentIds(p.courseId);
    const subs = submissionRows({ courseId: p.courseId });
    const expected = assignments.filter((a) => a.courseId === p.courseId).length * ids.length;
    return {
      ...p,
      toGrade: subs.filter((r) => r.submission.status === 'submitted').length,
      handedIn: expected ? Math.round((subs.length / expected) * 100) : 0,
      atRisk: studentRecords.filter((r) => r.status === 'at-risk' && r.courseIds.includes(p.courseId)).length,
    };
  });
  const courseIdsShown = perf.map((p) => p.courseId);

  /* Task results: handed in and average score per task. */
  const taskRows = assignments
    .filter((a) => courseIdsShown.includes(a.courseId))
    .map((a) => {
      const subs = submissionRows({ assignmentId: a.id });
      const graded = subs.filter((r) => r.submission.status === 'graded');
      const students = enrolledStudentIds(a.courseId).length;
      return {
        id: a.id,
        title: a.title,
        courseId: a.courseId,
        handed: subs.length,
        students,
        avg: graded.length ? average(graded.map((r) => Math.round(((r.submission.score ?? 0) / a.maxScore) * 100))) : null,
        toGrade: subs.filter((r) => r.submission.status === 'submitted').length,
      };
    });

  /* Quiz results: attempts, average and pass rate per quiz. */
  const quizRows = teacherQuizList()
    .filter((q) => courseIdsShown.includes(q.courseId) && q.status === 'published')
    .map((q) => ({ id: q.id, title: q.title, courseId: q.courseId, pass: q.passPercent, ...quizResultSummary(q) }));

  /* Top students */
  const top = [...records].sort((a, b) => b.avgScore - a.avgScore).slice(0, 5);
  const filtered = course !== 'all' || student !== 'all' || range !== '90';

  return (
    <>
      <ShellTitle
        title={title}
        meta={
          <>
            <ChartColumn aria-hidden="true" />
            <b>{translate(rangeInfo.report)}</b>
            <span className="tp-dot" aria-hidden="true" />
            {period}
          </>
        }
      />
      <div className="report-print-only small muted">{translate("Usaran report:")} {period}, {translate("created")} {formatDate('2026-10-15', true, language)}</div>

      <div className="tp-controls no-print">
        <div role="group" aria-label={translate("Period")} className="tp-seg">
          {RANGES.map((r) => (
            <button key={r.key} type="button" aria-pressed={range === r.key} className={cx('tp-seg__btn', range === r.key && 'tp-seg__btn--on')} onClick={() => setRange(r.key)}>
              <r.icon aria-hidden="true" />
              {translate(r.label)}
            </button>
          ))}
        </div>
        {range === 'custom' && (
          <>
            <label className="tp-pick">
              <span className="sr-only">{translate("From")}</span>
              <Calendar aria-hidden="true" />
              <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="tp-pick">
              <span className="sr-only">{translate("To")}</span>
              <Calendar aria-hidden="true" />
              <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            </label>
          </>
        )}
        <SelectMenu
          className="tp-selmenu"
          label={translate("Course")}
          icon={<Layers />}
          value={course}
          onChange={setCourse}
          options={[
            { value: 'all', label: `${coursePerformance.length} ${translate("courses")}`, icon: <Layers /> },
            ...getTeacherCourses().filter((c) => c.status === 'published').map((c) => ({ value: c.id, label: shortTitle(c.id), hint: c.title, icon: <CourseIcon id={c.id} /> })),
          ]}
        />
        <SelectMenu
          className="tp-selmenu tp-selmenu--wide"
          label={translate("Student")}
          icon={<User />}
          value={student}
          onChange={setStudent}
          searchable
          searchPlaceholder={translate("Search students")}
          width={320}
          options={[
            { value: 'all', label: translate("All students"), icon: <Users />, hint: `${studentRecords.length} ${translate("students")}` },
            ...studentRecords
              .map((r) => ({ value: r.userId, label: fullName(getUser(r.userId)), hint: r.courseIds.map(shortTitle).join(', ') }))
              .sort((a, b) => a.label.localeCompare(b.label)),
          ]}
        />
        {filtered && (
          <button type="button" className="tp-clear" onClick={() => { setCourse('all'); setStudent('all'); setRange('90'); }}>
            <X aria-hidden="true" />{translate("Clear")}
          </button>
        )}
        <div className="tp-grow" />
        {actions}
      </div>

      <section aria-label={translate("Key figures")} className="tp-tiles">
        <StatCard label={translate("New enrolments")} value={formatNumber(newEnrollments)} icon={growth >= 0 ? <UserPlus /> : <TrendingDown />} trend={growth > 0 ? `+${growth}%` : undefined} />
        <StatCard label={translate("At risk")} value={records.filter((r) => r.status === 'at-risk').length} unit={`/${records.length}`} icon={<CircleAlert />} to="/teacher/students" />
        <StatCard label={translate("Completion")} value={average(perf.map((p) => p.completionRate))} unit="%" icon={<CircleCheck />} />
        <StatCard label={translate("Average score")} value={average(perfRows.map((p) => p.avg))} unit="%" icon={<Target />} />
      </section>

      <section className="tp-card tp-lead">
        <div className="tp-head">
          <h2 className="tp-h2">{translate("New enrolments by month")}</h2>
          <DemoFlag />
          <div className="tp-legend">
            <span><i className="tp-legend__line" />{perf.length === 1 ? shortTitle(perf[0].courseId) : translate("All courses")}</span>
            <span><i className="tp-legend__zone" />{translate(rangeInfo.label)}</span>
          </div>
        </div>
        <div className="tp-chart">
          <div className="tp-chart__y" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} style={{ top: `${(yOf(t) / H) * 100}%` }}>{t >= 1000 ? `${t / 1000}k` : t}</span>
            ))}
          </div>
          <div className="tp-chart__main">
            <div className="tp-chart__plot" role="img" aria-label={`New enrolments per month, from ${monthly[0]} in ${trendLabels[0]} to ${monthly[monthly.length - 1]} in ${trendLabels[trendLabels.length - 1]}`}>
              <div className="tp-chart__zone" style={{ left: `${shadeLeft}%` }} />
              {ticks.map((t) => <div key={t} className="tp-chart__grid" style={{ top: `${(yOf(t) / H) * 100}%` }} />)}
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
                <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="var(--blue-200)" fillOpacity="0.55" />
                <path d={line} fill="none" stroke="var(--navy-900)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
              {marks.map((i) => {
                const x = (i / (monthly.length - 1)) * 100;
                const y = (pts[i][1] / H) * 100;
                return (
                  <span key={i}>
                    <span className="tp-chart__dot" style={{ left: `${x}%`, top: `${y}%` }} />
                    <span className={cx('tp-chart__label', i === 0 && 'tp-chart__label--start', i > 0 && 'tp-chart__label--end')} style={{ left: `${x}%`, top: `${y}%` }}>{formatNumber(monthly[i])}</span>
                  </span>
                );
              })}
            </div>
            <div className="tp-chart__x" aria-hidden="true">
              {trendLabels.map((m, i) => (
                <span key={m} style={{ left: `${(i / (trendLabels.length - 1)) * 100}%` }}>{translate(m)}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="tp-split tp-split--stretch">
        <div className="tp-card tp-span2">
          <div className="tp-head">
            <h2 className="tp-h2">{compTitle}</h2>
            <div className="tp-legend">
              <span><i className="tp-legend__sq" />{translate("Completion")}</span>
              <span><i className="tp-legend__sq tp-legend__sq--light" />{translate("Average score")}</span>
            </div>
          </div>
          <div className="tp-rows">
            {perfRows.map((p) => (
              <div key={p.courseId} className="tp-perf">
                <div className="tp-perf__name">
                  <span className="tp-box" aria-hidden="true"><CourseIcon id={p.courseId} /></span>
                  <span className="tp-perf__text">
                    <b className="tp-ellipsis" title={getCourse(p.courseId)?.title}>{shortTitle(p.courseId)}</b>
                    <span><Users aria-hidden="true" />{formatNumber(p.enrolled)}</span>
                  </span>
                </div>
                <div className="tp-perf__bars">
                  <div className="tp-perf__bar">
                    <Meter value={p.completionRate} height={12} color="var(--navy-900)" label={`${shortTitle(p.courseId)} completion`} />
                    <b>{p.completionRate}%</b>
                  </div>
                  <div className="tp-perf__bar">
                    <Meter value={p.avg} height={12} color="var(--periwinkle)" label={`${shortTitle(p.courseId)} average score`} />
                    <b>{p.avg}%</b>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="tp-card tp-dist">
          <div className="tp-head">
            <h2 className="tp-h2">{records.length ? translate("Most score {range}", { range: translate(topBucket.title) }) : translate("Scores")}</h2>
            <span className="tp-count"><Users aria-hidden="true" />{records.length}</span>
          </div>
          {records.length === 0 ? (
            <EmptyState compact title={translate("No students")} />
          ) : (
            <>
              <div className="tp-dist__plot" role="img" aria-label={`Average score distribution: ${buckets.map((b) => `${translate(b.label)} ${b.n}`).join(', ')}`}>
                {buckets.map((b) => (
                  <div key={b.label} className="tp-dist__col">
                    <span>{b.n}</span>
                    <div className={cx('tp-dist__bar', b === topBucket && 'tp-dist__bar--top')} style={{ height: `${Math.max(2, Math.round((b.n / maxN) * 78))}%` }} />
                  </div>
                ))}
              </div>
              <div className="tp-dist__labels" aria-hidden="true">
                {buckets.map((b) => <span key={b.label}>{translate(b.label)}</span>)}
              </div>
            </>
          )}
        </div>
      </section>


      <section className="tp-card tp-card--flush" aria-label={translate("Course breakdown")}>
        <div className="tp-head tp-head--pad">
          <h2 className="tp-h2">{translate("Course breakdown")}</h2>
          <span className="tp-count"><Layers aria-hidden="true" />{breakdown.length}</span>
        </div>
        <div className="tp-tablefit">
          <DataTable
            caption={translate("Course breakdown")}
            rows={breakdown}
            rowKey={(p) => p.courseId}
            columns={[
              { key: 'c', header: 'Course', sortValue: (p) => shortTitle(p.courseId), render: (p) => <span className="tp-person" style={{ fontSize: 14 }}><span className="tp-box tp-box--sm"><CourseIcon id={p.courseId} /></span>{shortTitle(p.courseId)}</span> },
              { key: 's', header: 'Students', align: 'right', sortValue: (p) => p.students, render: (p) => formatNumber(p.students) },
              { key: 'f', header: 'Finished', align: 'right', sortValue: (p) => p.fullyCompleted, render: (p) => formatNumber(p.fullyCompleted) },
              { key: 'r', header: 'Completion', align: 'right', sortValue: (p) => p.completionRate, render: (p) => `${p.completionRate}%` },
              { key: 'h', header: 'Handed in', align: 'right', sortValue: (p) => p.handedIn, render: (p) => `${p.handedIn}%` },
              { key: 'a', header: 'Tasks', align: 'right', sortValue: (p) => p.avgAssignment, render: (p) => `${p.avgAssignment}%` },
              { key: 'q', header: 'Quizzes', align: 'right', sortValue: (p) => p.avgQuiz, render: (p) => `${p.avgQuiz}%` },
              { key: 'g', header: 'To grade', align: 'right', sortValue: (p) => p.toGrade, render: (p) => (p.toGrade ? <Link to="/teacher/grading" className="tp-chip tp-chip--blue">{p.toGrade}</Link> : '0') },
              { key: 'k', header: 'At risk', align: 'right', sortValue: (p) => p.atRisk, render: (p) => (p.atRisk ? <span className="tp-chip tp-chip--red">{p.atRisk}</span> : '0') },
            ]}
          />
        </div>
      </section>

      <section className="tp-split tp-split--even">
        <div className="tp-card">
          <div className="tp-head">
            <h2 className="tp-h2">{translate("Task results")}</h2>
            <span className="tp-count"><ClipboardList aria-hidden="true" />{taskRows.length}</span>
          </div>
          {taskRows.length === 0 ? (
            <EmptyState compact title={translate("No tasks")} />
          ) : (
            <div className="tp-results">
              {taskRows.map((t) => (
                <Link key={t.id} to={`/teacher/assignments/${t.id}/submissions`} className="tp-result">
                  <span className="tp-box tp-box--sm" aria-hidden="true"><CourseIcon id={t.courseId} /></span>
                  <span className="tp-result__main">
                    <b className="tp-ellipsis">{t.title}</b>
                    <span className="tp-result__meter">
                      <Meter value={t.students ? Math.round((t.handed / t.students) * 100) : 0} height={8} label={`${t.title}: handed in`} />
                      <small>{t.handed}/{t.students} {translate("handed in")}</small>
                    </span>
                  </span>
                  <span className="tp-result__side">
                    <span className="tp-chip tp-chip--blue">{t.avg === null ? '–' : `${t.avg}%`}</span>
                    {t.toGrade > 0 && <small className="tp-result__note">{t.toGrade} {translate("to grade")}</small>}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="tp-card">
          <div className="tp-head">
            <h2 className="tp-h2">{translate("Quiz results")}</h2>
            <span className="tp-count"><ListChecks aria-hidden="true" />{quizRows.length}</span>
          </div>
          {quizRows.length === 0 ? (
            <EmptyState compact title={translate("No quizzes")} />
          ) : (
            <div className="tp-results">
              {quizRows.map((q) => (
                <Link key={q.id} to={`/teacher/quizzes/${q.id}/edit`} className="tp-result">
                  <span className="tp-box tp-box--sm" aria-hidden="true"><CourseIcon id={q.courseId} /></span>
                  <span className="tp-result__main">
                    <b className="tp-ellipsis">{q.title}</b>
                    <span className="tp-result__meter">
                      <Meter value={q.passRate} height={8} color="var(--navy-900)" label={`${q.title}: pass rate`} />
                      <small>{q.passRate}% {translate("passed")} · {q.students} {translate("students")}</small>
                    </span>
                  </span>
                  <span className="tp-result__side">
                    <span className="tp-chip tp-chip--blue">{q.students ? `${q.avg}%` : '–'}</span>
                    {q.pending > 0 && <small className="tp-result__note">{q.pending} {translate("to grade")}</small>}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="tp-split">
        <div className="tp-card">
          <div className="tp-head">
            <h2 className="tp-h2">{translate("Top students")}</h2>
            <Link to="/teacher/students" className="tp-more">{translate("All")}<ChevronRight aria-hidden="true" /></Link>
          </div>
          {top.length === 0 ? (
            <EmptyState compact title={translate("No students")} />
          ) : (
            <div className="tp-top">
              {top.map((r, i) => {
                const name = fullName(getUser(r.userId));
                return (
                  <Link key={r.userId} to={`/teacher/students/${r.userId}`} className="tp-top__row">
                    <span className={cx('tp-top__rank', i === 0 && 'tp-top__rank--first')}>{i + 1}</span>
                    <Avatar name={name} size={42} />
                    <span className="tp-top__main">
                      <span className="tp-ellipsis tp-top__name">{name}</span>
                      <span className="tp-top__sub">
                        {r.courseIds.length === 1 ? <><CourseIcon id={r.courseIds[0]} />{shortTitle(r.courseIds[0])}</> : <><BookOpen aria-hidden="true" />{r.courseIds.length} {translate("courses")}</>}
                      </span>
                    </span>
                    <span className="tp-chip tp-chip--lg tp-chip--blue">{r.avgScore}%</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="tp-card tp-span2">
          <h2 className="tp-h2" style={{ marginBottom: 14 }}>{translate("Saved reports")}</h2>
          <div className="tp-saved">
            {SAVED.map((r) => (
              <button key={r.id} type="button" className="tp-saved__tile v-lift" onClick={() => setReport(r)}>
                <span className="tp-saved__top">
                  <span className="tp-box tp-box--lg" aria-hidden="true"><r.icon /></span>
                  <ChevronRight aria-hidden="true" className="tp-chev" />
                </span>
                <span className="tp-saved__title">{translate(r.title)}</span>
                <span className="tp-chip tp-chip--soft"><Calendar aria-hidden="true" />{formatShortDate(r.created, language)}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

const KIND_LABEL = { monthly: 'Monthly', risk: 'Students', assignments: 'Tasks', quizzes: 'Quizzes' };

function ReportDetail({ report, onBack, actions, coursePerformance, studentRecords }) {
  const { language, t: translate } = useLanguage();
  const atRisk = studentRecords.filter((r) => r.status !== 'active');
  const best = [...coursePerformance].sort((a, b) => b.completionRate - a.completionRate)[0];
  const quiet = [...coursePerformance].sort((a, b) => a.activeLast7 / Math.max(1, a.students) - b.activeLast7 / Math.max(1, b.students))[0];
  const gap = average(coursePerformance.map((p) => p.avgAssignment)) - average(coursePerformance.map((p) => p.avgQuiz));
  const values =
    report.kind === 'monthly'
      ? [{ name: translate('Completion'), values: coursePerformance.map((p) => p.completionRate) }, { name: translate('Average'), values: coursePerformance.map((p) => Math.round((p.avgAssignment + p.avgQuiz) / 2)) }]
      : [{ name: translate('Average'), values: coursePerformance.map((p) => (report.kind === 'quizzes' ? p.avgQuiz : p.avgAssignment)) }];

  return (
    <>
      <ShellTitle
        title={translate(report.title)}
        meta={
          <>
            <report.icon aria-hidden="true" />
            <b>{translate("Saved report")}</b>
            <span className="tp-dot" aria-hidden="true" />
            {formatDate(report.created, true, language)}
          </>
        }
      />
      <div className="tp-controls tp-controls--plain no-print">
        <button type="button" className="tp-back" onClick={onBack}>
          <span className="tp-back__icon"><ArrowLeft aria-hidden="true" /></span>
          {translate("Reports")}
        </button>
        <div className="tp-grow" />
        {actions}
      </div>

      <section className="tp-split">
        <div className="tp-span2 tp-stack">
          {report.kind === 'risk' ? (
            <div className="tp-card">
              <div className="tp-head">
                <h2 className="tp-h2">{translate("Need attention")}</h2>
                <span className="tp-count"><Users aria-hidden="true" />{atRisk.length}</span>
              </div>
              <div className="tp-top">
                {atRisk.map((r) => {
                  const name = fullName(getUser(r.userId));
                  const why = r.status === 'at-risk' ? reasonSummary(r) : null;
                  return (
                    <Link key={r.userId} to={`/teacher/students/${r.userId}`} className="tp-top__row">
                      <Avatar name={name} size={42} />
                      <span className="tp-top__main">
                        <span className="tp-ellipsis tp-top__name">{name}</span>
                        <span className="tp-top__sub"><Clock aria-hidden="true" />{shortAge(r.lastActive)} · {r.progress}% · {r.avgScore}%</span>
                        {why && <span className="fc-reason" title={why.all}>{why.first}{why.more > 0 && ` +${why.more}`}</span>}
                      </span>
                      <StatusBadge status={r.status} />
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div className="tp-card">
                <div className="tp-head">
                  <h2 className="tp-h2">{report.kind === 'quizzes' ? translate("Quiz average") : report.kind === 'assignments' ? translate("Task average") : translate("Completion and scores")}</h2>
                  {values.length > 1 && (
                    <div className="tp-legend">
                      {values.map((s, i) => <span key={s.name}><i className="tp-legend__sq" style={{ background: CHART_COLORS[i] }} />{s.name}</span>)}
                    </div>
                  )}
                </div>
                <BarChart labels={coursePerformance.map((p) => shortTitle(p.courseId))} series={values} max={100} suffix="%" ariaLabel={translate("Report chart by course")} />
              </div>
              <div className="tp-card tp-card--flush">
                <DataTable
                  caption={translate("Report table")}
                  rows={coursePerformance}
                  rowKey={(p) => p.courseId}
                  columns={[
                    { key: 'c', header: 'Course', render: (p) => <span className="tp-person" style={{ fontSize: 14 }}><span className="tp-box tp-box--sm"><CourseIcon id={p.courseId} /></span>{shortTitle(p.courseId)}</span> },
                    { key: 'e', header: 'Students', align: 'right', sortValue: (p) => p.enrolled, render: (p) => formatNumber(p.enrolled) },
                    { key: 'r', header: 'Completion', align: 'right', sortValue: (p) => p.completionRate, render: (p) => `${p.completionRate}%` },
                    { key: 'a', header: 'Tasks', align: 'right', sortValue: (p) => p.avgAssignment, render: (p) => `${p.avgAssignment}%` },
                    { key: 'q', header: 'Quizzes', align: 'right', sortValue: (p) => p.avgQuiz, render: (p) => `${p.avgQuiz}%` },
                  ]}
                />
              </div>
            </>
          )}
        </div>

        <div className="tp-card">
          <h2 className="tp-h2">{translate("Details")}</h2>
          <div className="tp-facts">
            <span><span className="tp-box tp-box--sm"><report.icon /></span>{translate(KIND_LABEL[report.kind])}</span>
            <span><span className="tp-box tp-box--sm"><Calendar /></span>{formatDate(report.created, true, language)}</span>
            <span><span className="tp-box tp-box--sm"><Layers /></span>{coursePerformance.length} {translate("courses")}</span>
            <span><span className="tp-box tp-box--sm"><Users /></span>{studentRecords.length} {translate("students")}</span>
          </div>
          <h3 className="tp-h3">{translate("Key points")}</h3>
          <div className="tp-facts">
            <span><span className="tp-box tp-box--sm"><TrendingUp /></span>{shortTitle(best.courseId)}{translate(": best completion")}</span>
            <span><span className="tp-box tp-box--sm tp-box--red"><CircleAlert /></span>{shortTitle(quiet.courseId)}{translate(": low activity")}</span>
            <span><span className="tp-box tp-box--sm"><ListChecks /></span>{translate("Quizzes")} {Math.abs(gap)} {translate("pts")} {gap >= 0 ? translate("below") : translate("above")} {translate("tasks")}</span>
          </div>
        </div>
      </section>
    </>
  );
}
