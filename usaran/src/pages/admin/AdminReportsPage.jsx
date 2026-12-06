import { useLanguage } from '../../i18n/LanguageProvider';
import { Fragment, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Download, FilePlus2, FileSpreadsheet, FileText, Printer, Star, Target, UserPlus } from 'lucide-react';

import { useToast } from '../../context/ToastContext';
import { ACTIVITY_HEAT, ACTIVITY_HOURS, REPORTS, TEACHER_NAMES, completionByCategory, rankedCourses, savedReports } from '../../data/admin';
import { categories } from '../../data/courses';
import { ChartCard, LineChart } from '../../components/charts/Charts';
import { AdminMeta, ShareBars } from '../../components/admin/AdminBits';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Card, Notice, PageHeader, Tabs } from '../../components/ui/Misc';
import { Select } from '../../components/ui/Field';
import { ProgressBar } from '../../components/ui/Progress';
import { StatCard } from '../../components/ui/StatCard';
import { WEEKDAYS_SHORT, dateText, formatDate, formatNumber, weekdayLong } from '../../lib/format';

const HEAT_COLORS = ['#f0f1f6', '#dce0f7', '#b7bfee', '#8c99ec', '#0f1e3d'];
const HEAT_LABELS = ['very quiet', 'quiet', 'average', 'busy', 'busiest'];

function busiestSlot() {
  let best = { day: 0, hour: 0, level: -1 };
  ACTIVITY_HEAT.forEach((row, day) => row.forEach((level, hour) => level > best.level && (best = { day, hour, level })));
  const run = ACTIVITY_HEAT[best.day].slice(best.hour).findIndex((l) => l < best.level);
  const end = ACTIVITY_HOURS[best.hour] + 2 * (run === -1 ? ACTIVITY_HEAT[best.day].length - best.hour : run);
  return `${weekdayLong(best.day)}, ${ACTIVITY_HOURS[best.hour]}:00–${end}:00`;
}

const up = (n, translate) => <><span className={n >= 0 ? 'up' : 'down'}>{n >= 0 ? '+' : ''}{n}%</span> {translate("vs previous period")}</>;

/** "9 Oct – 15 Oct" in the active language (with years for the yearly report). */
const rangeText = (r) => {
  const opts = r.withYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' };
  return `${dateText(r.from, opts)} – ${dateText(r.to, opts)}`;
};

export function AdminReportsPage() {
  const { language, t: translate } = useLanguage();
  const toast = useToast();
  const [period, setPeriod] = useState('30d');
  const [category, setCategory] = useState('all');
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
        title={translate("Reports")}
        description={<AdminMeta>{translate("Administrator · Whole platform ·")} {rangeText(report)}</AdminMeta>}
        actions={
          <>
            <Button variant="secondary" icon={<Download />} onClick={() => toast.info(translate("Export started"), translate("This is a demo, so no CSV file is created."))}>CSV</Button>
            <Button variant="primary" icon={<Printer />} onClick={() => window.print()}>{translate("Print or save as PDF")}</Button>
          </>
        }
      />

      <div className="adm-toolbar no-print">
        <Tabs
          label={translate("Period")}
          value={period}
          onChange={setPeriod}
          items={[
            { key: '7d', label: translate("7 days") },
            { key: '30d', label: translate("30 days") },
            { key: 'semester', label: translate("Semester") },
            { key: 'year', label: translate("Year") },
          ]}
        />
        <Select
          aria-label={translate("Category")}
          value={category}
          onChange={(e) => setCategory(e.target.value )}
          options={[{ value: 'all', label: translate("All categories") }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
        />
      </div>

      <div className="report-print-only small muted mb-20">{translate("LearnSpace platform report ·")} {rangeText(report)} · {translate(categoryLabel)}</div>

      <div className="grid grid-4 mb-20">
        <StatCard label={translate("New sign-ups")} value={formatNumber(report.signups)} icon={<UserPlus />} tone="navy" meta={up(report.signupsDelta, translate)} />
        <StatCard label={translate("Course completion")} value={report.completion} unit="%" icon={<CheckCircle2 />} tone="success" meta={up(report.completionDelta, translate)} />
        <StatCard label={translate("On-time submissions")} value={report.onTime} unit="%" icon={<ClipboardCheck />} tone="warning" meta={up(report.onTimeDelta, translate)} />
        <StatCard label={translate("Average quiz score")} value={report.quizAvg} unit="%" icon={<Target />} meta={translate("{count} attempts", { count: formatNumber(report.attempts) })} />
      </div>

      <div className="grid grid-main-aside mb-20">
        <ChartCard title={translate("Active users")} subtitle={`${translate(report.activeCaption)} · ${translate("{count} on average", { count: formatNumber(activeAvg) })}`}>
          <LineChart labels={report.active.map((p) => (p.date ? dateText(p.date, { day: 'numeric', month: 'short' }) : translate(p.label)))} series={[{ name: translate('Active users'), values: report.active.map((p) => p.value) }]} min={600} max={1400} height={260} ariaLabel={`${translate('Active users')}, ${translate(report.activeCaption)}`} />
        </ChartCard>
        <Card title={translate("Activity by hour")} subtitle={translate("Busiest: {time}", { time: busiest })}>
          <div className="adm-heat" role="img" aria-label={`${translate("Activity by hour")}. ${translate("Busiest: {time}", { time: busiest })}.`}>
            {WEEKDAYS_SHORT.map((d, di) => (
              <Fragment key={d}>
                <span className="adm-heat__day">{translate(d)}</span>
                {ACTIVITY_HEAT[di].map((level, hi) => (
                  <span key={hi} className="adm-heat__cell" style={{ background: HEAT_COLORS[level] }} title={`${weekdayLong(di)} ${ACTIVITY_HOURS[hi]}:00: ${translate(HEAT_LABELS[level])}`} />
                ))}
              </Fragment>
            ))}
            <span />
            {ACTIVITY_HOURS.map((h) => <span key={h} className="adm-heat__hour">{h}</span>)}
          </div>
          <div className="adm-heat-legend" aria-hidden="true">
            {translate("Less")}
            {HEAT_COLORS.map((c) => <i key={c} style={{ background: c }} />)}
            {translate("More")}
          </div>
        </Card>
      </div>

      <div className="grid grid-main-aside mb-20">
        <Card title={translate("Courses by results")} subtitle={category === 'all' ? translate("The six courses with the most students") : translate("{category}: courses with the most students", { category: categoryLabel })} padded={false}>
          <DataTable
            caption={translate("Courses by results")}
            rows={courseRows}
            rowKey={(r) => r.course.id}
            columns={[
              { key: 'c', header: 'Course', sortValue: (r) => r.course.title, render: (r) => <><div className="cell-title">{r.course.title}</div><div className="cell-sub">{TEACHER_NAMES[r.course.teacherId]}</div></> },
              { key: 's', header: 'Students', align: 'right', sortValue: (r) => r.course.enrolled, render: (r) => formatNumber(r.course.enrolled) },
              { key: 'p', header: 'Completion', sortValue: (r) => r.completion, render: (r) => <div style={{ minWidth: 130 }}><ProgressBar value={r.completion} autoTone={false} label={`${r.course.title} completion`} /></div> },
              { key: 'r', header: 'Rating', align: 'right', sortValue: (r) => r.course.rating, render: (r) => <span className="row" style={{ ['--gap' ]: '4px', justifyContent: 'flex-end' }}><Star size={14} fill="var(--star)" color="var(--star)" aria-hidden="true" />{r.course.rating.toFixed(1)}</span> },
            ]}
          />
        </Card>
        <Card title={translate("Completion by category")} subtitle={translate("Share of students who finished")}>
          <div className="stack" style={{ ['--gap' ]: '18px' }}>
            <ShareBars
              dense
              max={100}
              items={shown.map((c, i) => ({
                label: c.name,
                sub: translate("{count} students", { count: formatNumber(c.students) }),
                value: c.completion,
                display: `${c.completion}%`,
                color: c.id === lowest.id ? 'var(--periwinkle)' : i === 0 ? 'var(--navy-900)' : 'var(--accent-600)',
              }))}
            />
            {category !== 'all' && <span className="xs muted">{translate("Platform average:")} {average}%</span>}
            {category === 'all' && lowest && average - lowest.completion > 0 && (
              <Notice tone="warning">
                {translate("{category} completion is {points} points below the platform average of {average}%.", { category: translate(lowest.name), points: average - lowest.completion, average })}
              </Notice>
            )}
          </div>
        </Card>
      </div>

      <Card
        title={translate("Saved reports")}
        className="no-print"
        actions={<Button variant="secondary" size="sm" icon={<FilePlus2 />} onClick={() => toast.info(translate("Report builder"), translate("Building custom reports is not part of this demo."))}>{translate("New report")}</Button>}
        padded={false}
      >
        <div className="list">
          {savedReports.map((r) => {
            const Icon = r.format === 'PDF' ? FileText : FileSpreadsheet;
            return (
              <div key={r.id} className="list-row">
                <span className={`list-row__icon ${r.format === 'PDF' ? 't-rose' : 't-mint'}`}><Icon /></span>
                <div className="grow">
                  <div className="list-row__title">{translate(r.title)}</div>
                  <div className="list-row__sub">{r.format} · {translate(r.unit === 'pages' ? "{count} pages" : "{count} rows", { count: formatNumber(r.count) })} · {formatDate(r.created, true, language)}</div>
                </div>
                <Button variant="ghost" iconOnly icon={<Download />} aria-label={translate("Download {title}", { title: translate(r.title) })} onClick={() => toast.info(translate("Download"), translate("This is a demo, so no file is downloaded."))} />
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
