import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChartColumn, Check, ClipboardCheck, Ellipsis, Eye, FilePlus, FileQuestionMark, FileText, Layers, List, ListChecks, Pencil, RotateCcw, Timer, Users } from 'lucide-react';
import { quizResultSummary, getTeacherCourses } from '../../data/teacherView';
import { teacherQuizList, useLms } from '../../lib/lms';
import { getCourse } from '../../data/courses';
import { CourseIcon, courseShort, todayLabel } from '../../components/course/GradingPanel';
import { ShellTitle } from '../../components/layout/AppShell';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/Misc';
import { Dropdown } from '../../components/ui/Overlay';

export function TeacherQuizzesPage() {
  const { t: translate } = useLanguage();
  useLms();
  const [course, setCourse] = useState('all');
  const teacherQuizzes = teacherQuizList();
  const rows = teacherQuizzes.filter((q) => course === 'all' || q.courseId === course);
  const chipCourses = getTeacherCourses().filter((c) => c.id === course || teacherQuizzes.some((q) => q.courseId === c.id));
  const questionCount = teacherQuizzes.reduce((n, q) => n + q.questions.length, 0);

  return (
    <div className="tw-page">
      <ShellTitle
        title={translate("Quizzes")}
        meta={
          <>
            <ListChecks aria-hidden="true" />
            <b>{questionCount} {translate("questions")}</b>
            <span className="tw-dot" aria-hidden="true" />
            {todayLabel()}
          </>
        }
      />

      <section className="tw-toolbar" aria-label={translate("Filters")}>
        <div className="tw-chipbar" role="group" aria-label={translate("Course")}>
          <button type="button" className="tw-fchip" aria-pressed={course === 'all'} onClick={() => setCourse('all')}>
            <Layers aria-hidden="true" />{translate("All")}<span className="tw-fchip__n">{teacherQuizzes.length}</span>
          </button>
          {chipCourses.map((c) => (
            <button key={c.id} type="button" className="tw-fchip" aria-pressed={course === c.id} title={c.title} onClick={() => setCourse(c.id)}>
              <CourseIcon id={c.id} size={17} />
              {courseShort(c.id)}
              <span className="tw-fchip__n">{teacherQuizzes.filter((q) => q.courseId === c.id).length}</span>
            </button>
          ))}
        </div>
        <Link to="/teacher/quizzes/new/edit" className="tw-btn tw-btn--primary">
          <FilePlus aria-hidden="true" />{translate("New quiz")}
        </Link>
      </section>

      {rows.length === 0 ? (
        <div className="tw-card">
          <EmptyState icon={<FileQuestionMark size={24} />} title={translate("No quizzes yet")} action={<ButtonLink to="/teacher/quizzes/new/edit" variant="secondary" icon={<FilePlus />}>{translate("New quiz")}</ButtonLink>} />
        </div>
      ) : (
        <section className="tw-qgrid" aria-label={translate("Quizzes")}>
          {rows.map((q) => {
            const live = q.status === 'published';
            const res = quizResultSummary(q);
            const scored = res.students > 0;
            return (
              <article key={q.id} className="tw-card tw-quiz v-lift">
                <div className="tw-quiz__top">
                  <span className="tw-ibox tw-ibox--lg"><FileQuestionMark aria-hidden="true" /></span>
                  {live ? (
                    <span className="tw-pill tw-pill--soft"><Check aria-hidden="true" />{translate("Published")}</span>
                  ) : (
                    <span className="tw-pill tw-pill--grey"><FileText aria-hidden="true" />{translate("Draft")}</span>
                  )}
                </div>
                <div className="tw-quiz__head">
                  <h2><Link to={`/teacher/quizzes/${q.id}/edit`} className="tw-plainlink">{q.title}</Link></h2>
                  <span className="tw-quiz__course"><CourseIcon id={q.courseId} size={15} /><span className="tw-ell">{getCourse(q.courseId)?.title}</span></span>
                </div>
                <div className="tw-chips">
                  <span className="tw-chip tw-chip--soft"><List aria-hidden="true" />{q.questions.length} {translate("questions")}</span>
                  <span className="tw-chip tw-chip--soft"><Timer aria-hidden="true" />{q.timeLimitMin} {translate("min")}</span>
                  <span className="tw-chip tw-chip--soft"><RotateCcw aria-hidden="true" />{translate("Attempt limit: {count}", { count: q.attemptsAllowed })}</span>
                </div>
                <div className="tw-quiz__foot">
                  <span className="tw-ring tw-ring--sm" role="img" aria-label={scored ? `Average ${res.avg}%` : translate("No results yet")} style={{ background: scored ? `conic-gradient(var(--accent-600) 0 ${res.avg}%, var(--accent-100) 0)` : 'var(--track)' }}>
                    <span>{scored ? `${res.avg}%` : '–'}</span>
                  </span>
                  <span className="tw-quiz__stat">
                    <span className="tw-quiz__stat-label">{translate("Average")}</span>
                    <span className="tw-quiz__stat-val"><Users aria-hidden="true" />{res.attempts ? translate("Attempts: {count}", { count: res.attempts }) : translate("No attempts")}</span>
                    {res.pending > 0 && (
                      <Link to={`/teacher/quizzes/${q.id}/edit?tab=results`} className="tw-chip tw-chip--blue tw-chip--xs fz-tograde"><ClipboardCheck aria-hidden="true" />{res.pending} {translate("to grade")}</Link>
                    )}
                  </span>
                  <Link to={`/teacher/quizzes/${q.id}/edit`} className="tw-btn tw-btn--secondary" aria-label={`Edit ${q.title}`}>
                    <Pencil aria-hidden="true" />{translate("Edit")}
                  </Link>
                  <Dropdown trigger={({ toggle, open }) => <button type="button" className="tw-iconbtn" onClick={toggle} aria-expanded={open} aria-label={`More: ${q.title}`}><Ellipsis aria-hidden="true" /></button>}>
                    {(close) => (
                      <>
                        <Link className="dropdown__item" to={`/teacher/quizzes/${q.id}/edit?tab=preview`} onClick={close}><Eye />{translate("Preview")}</Link>
                        <Link className="dropdown__item" to={`/teacher/quizzes/${q.id}/edit?tab=results`} onClick={close}><ChartColumn />{translate("Results")}</Link>
                      </>
                    )}
                  </Dropdown>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
