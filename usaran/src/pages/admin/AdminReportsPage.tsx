import { Fragment, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Download, FilePlus2, FileSpreadsheet, FileText, Printer, Star, Target, UserPlus } from 'lucide-react';
import type { CategoryId, Course } from '../../types';
import { useToast } from '../../context/ToastContext';
import { ACTIVITY_HEAT, ACTIVITY_HOURS, REPORTS, TEACHER_NAMES, completionByCategory, rankedCourses, savedReports, type ReportPeriod } from '../../data/admin';
import { categories } from '../../data/courses';
import { ChartCard, LineChart } from '../../components/charts/Charts';
import { AdminMeta, ShareBars } from '../../components/admin/AdminBits';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Card, Notice, PageHeader, Tabs } from '../../components/ui/Misc';
import { Select } from '../../components/ui/Field';
import { ProgressBar } from '../../components/ui/Progress';
import { StatCard } from '../../components/ui/StatCard';
import { WEEKDAYS_SHORT, formatDate, formatNumber } from '../../lib/format';

const HEAT_COLORS = ['#f0f1f6', '#dce0f7', '#b7bfee', '#8c99ec', '#0f1e3d'];
const HEAT_LABELS = ['very quiet', 'quiet', 'average', 'busy', 'busiest'];
const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function busiestSlot(): string {
  let best = { day: 0, hour: 0, level: -1 };
  ACTIVITY_HEAT.forEach((row, day) => row.forEach((level, hour) => level > best.level && (best = { day, hour, level })));
  const run = ACTIVITY_HEAT[best.day].slice(best.hour).findIndex((l) => l < best.level);
  const end = ACTIVITY_HOURS[best.hour] + 2 * (run === -1 ? ACTIVITY_HEAT[best.day].length - best.hour : run);
  return `${WEEKDAYS_LONG[best.day]}, ${ACTIVITY_HOURS[best.hour]}:00–${end}:00`;
}

const up = (n: number) => <><span className={n >= 0 ? 'up' : 'down'}>{n >= 0 ? '+' : ''}{n}%</span> vs previous period</>;

export function AdminReportsPage() {
  const toast = useToast();
  const [period, setPeriod] = useState<ReportPeriod>('30d');
  const [category, setCategory] = useState<'all' | CategoryId>('all');
  const report = REPORTS[period];

  const byCategory = completionByCategory();
  const totalStudents = byCategory.reduce((n, c) => n + c.students, 0);
  const average = Math.round(byCategory.reduce((n, c) => n + c.completion * c.students, 0) / totalStudents);
  const lowest = byCategory[byCategory.length - 1];
  const shown = category === 'all' ? byCategory : byCategory.filter((c) => c.id === category);
  const courseRows = rankedCourses(category).slice(0, 6);
  const activeAvg = Math.round(report.active.reduce((n, p) => n + p.value, 0) / report.active.length);
  const busiest = busiestSlot();
  const categoryLabel = category === 'all' ? 'All categories' : categories.find((c) => c.id === category)?.name;

  return (
    <>
      <PageHeader
        title="Reports"
        description={<AdminMeta>Administrator · Whole platform · {report.range}</AdminMeta>}
        actions={
          <>
            <Button variant="secondary" icon={<Download />} onClick={() => toast.info('Export started', 'This is a demo, so no CSV file is created.')}>CSV</Button>
            <Button variant="primary" icon={<Printer />} onClick={() => window.print()}>Print or save as PDF</Button>
          </>
        }
      />

      <div className="adm-toolbar no-print">
        <Tabs<ReportPeriod>
          label="Period"
          value={period}
          onChange={setPeriod}
          items={[
            { key: '7d', label: '7 days' },
            { key: '30d', label: '30 days' },
            { key: 'semester', label: 'Semester' },
            { key: 'year', label: 'Year' },
          ]}
        />
        <Select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as 'all' | CategoryId)}
          options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
        />
      </div>

      <div className="report-print-only small muted mb-20">LearnSpace platform report · {report.range} · {categoryLabel}</div>

      <div className="grid grid-4 mb-20">
        <StatCard label="New sign-ups" value={formatNumber(report.signups)} icon={<UserPlus />} tone="navy" meta={up(report.signupsDelta)} />
        <StatCard label="Course completion" value={report.completion} unit="%" icon={<CheckCircle2 />} tone="success" meta={up(report.completionDelta)} />
        <StatCard label="On-time submissions" value={report.onTime} unit="%" icon={<ClipboardCheck />} tone="warning" meta={up(report.onTimeDelta)} />
        <StatCard label="Average quiz score" value={report.quizAvg} unit="%" icon={<Target />} meta={`${formatNumber(report.attempts)} attempts`} />
      </div>

      <div className="grid grid-main-aside mb-20">
        <ChartCard title="Active users" subtitle={`${report.activeCaption} · ${formatNumber(activeAvg)} on average`}>
          <LineChart labels={report.active.map((p) => p.label)} series={[{ name: 'Active users', values: report.active.map((p) => p.value) }]} min={600} max={1400} height={260} ariaLabel={`Active users, ${report.activeCaption.toLowerCase()}`} />
        </ChartCard>
        <Card title="Activity by hour" subtitle={`Busiest: ${busiest}`}>
          <div className="adm-heat" role="img" aria-label={`Activity by weekday and time of day. Busiest: ${busiest}.`}>
            {WEEKDAYS_SHORT.map((d, di) => (
              <Fragment key={d}>
                <span className="adm-heat__day">{d}</span>
                {ACTIVITY_HEAT[di].map((level, hi) => (
                  <span key={hi} className="adm-heat__cell" style={{ background: HEAT_COLORS[level] }} title={`${WEEKDAYS_LONG[di]} ${ACTIVITY_HOURS[hi]}:00: ${HEAT_LABELS[level]}`} />
                ))}
              </Fragment>
            ))}
            <span />
            {ACTIVITY_HOURS.map((h) => <span key={h} className="adm-heat__hour">{h}</span>)}
          </div>
          <div className="adm-heat-legend" aria-hidden="true">
            Less
            {HEAT_COLORS.map((c) => <i key={c} style={{ background: c }} />)}
            More
          </div>
        </Card>
      </div>

      <div className="grid grid-main-aside mb-20">
        <Card title="Courses by results" subtitle={category === 'all' ? 'The six courses with the most students' : `${categoryLabel}: courses with the most students`} padded={false}>
          <DataTable<{ course: Course; completion: number }>
            caption="Courses by results"
            rows={courseRows}
            rowKey={(r) => r.course.id}
            columns={[
              { key: 'c', header: 'Course', sortValue: (r) => r.course.title, render: (r) => <><div className="cell-title">{r.course.title}</div><div className="cell-sub">{TEACHER_NAMES[r.course.teacherId]}</div></> },
              { key: 's', header: 'Students', align: 'right', sortValue: (r) => r.course.enrolled, render: (r) => formatNumber(r.course.enrolled) },
              { key: 'p', header: 'Completion', sortValue: (r) => r.completion, render: (r) => <div style={{ minWidth: 130 }}><ProgressBar value={r.completion} autoTone={false} label={`${r.course.title} completion`} /></div> },
              { key: 'r', header: 'Rating', align: 'right', sortValue: (r) => r.course.rating, render: (r) => <span className="row" style={{ ['--gap' as string]: '4px', justifyContent: 'flex-end' }}><Star size={14} fill="var(--star)" color="var(--star)" aria-hidden="true" />{r.course.rating.toFixed(1)}</span> },
            ]}
          />
        </Card>
        <Card title="Completion by category" subtitle="Share of students who finished">
          <div className="stack" style={{ ['--gap' as string]: '18px' }}>
            <ShareBars
              dense
              max={100}
              items={shown.map((c, i) => ({
                label: c.name,
                sub: `${formatNumber(c.students)} students`,
                value: c.completion,
                display: `${c.completion}%`,
                color: c.id === lowest.id ? 'var(--periwinkle)' : i === 0 ? 'var(--navy-900)' : 'var(--accent-600)',
              }))}
            />
            {category !== 'all' && <span className="xs muted">Platform average: {average}%</span>}
            {category === 'all' && lowest && average - lowest.completion > 0 && (
              <Notice tone="warning">
                {lowest.name} completion is {average - lowest.completion} points below the platform average of {average}%.
              </Notice>
            )}
          </div>
        </Card>
      </div>

      <Card
        title="Saved reports"
        className="no-print"
        actions={<Button variant="secondary" size="sm" icon={<FilePlus2 />} onClick={() => toast.info('Report builder', 'Building custom reports is not part of this demo.')}>New report</Button>}
        padded={false}
      >
        <div className="list">
          {savedReports.map((r) => {
            const Icon = r.format === 'PDF' ? FileText : FileSpreadsheet;
            return (
              <div key={r.id} className="list-row">
                <span className={`list-row__icon ${r.format === 'PDF' ? 't-rose' : 't-mint'}`}><Icon /></span>
                <div className="grow">
                  <div className="list-row__title">{r.title}</div>
                  <div className="list-row__sub">{r.format} · {r.size} · {formatDate(r.created)}</div>
                </div>
                <Button variant="ghost" iconOnly icon={<Download />} aria-label={`Download ${r.title}`} onClick={() => toast.info('Download', 'This is a demo, so no file is downloaded.')} />
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
