import { useLanguage } from '../../i18n/LanguageProvider';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Calendar, Check, CircleAlert, ClipboardList, Clock, FileQuestionMark, GraduationCap, LibraryBig, Mail, MessageSquare, Minus, Play, Send, Sparkles, Trophy, ChevronRight } from 'lucide-react';
import { categoryName, getCourse } from '../../data/courses';
import { bestAttempt, courseGrade, courseProgress, studentRecord, submissionRows, teacherQuizList, useLms } from '../../lib/lms';
import { fullName, getUser } from '../../data/users';
import { useToast } from '../../context/ToastContext';
import { ShellTitle } from '../../components/layout/AppShell';
import { ButtonLink } from '../../components/ui/Button';
import { Avatar, EmptyState, Notice } from '../../components/ui/Misc';
import { StatusBadge } from '../../components/ui/Badge';
import { Meter, Ring } from '../../components/ui/Visual';
import { CATEGORY_ICONS } from '../../lib/visual';
import { cx, letterGrade, percent, TODAY } from '../../lib/format';
import { shortAgo, teacherReason } from './TeacherStudentsPage';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function TeacherStudentDetailPage() {
  const { t: translate } = useLanguage();
  useLms();
  const { id } = useParams();
  const toast = useToast();
  const record = studentRecord(id);
  const user = getUser(id);

  if (!record || !user) {
    return (
      <>
        <ShellTitle title={translate("Student profile")} />
        <div className="tp-card"><EmptyState title={translate("Student not found")} text={translate("Not enrolled in your courses.")} action={<ButtonLink to="/teacher/students" icon={<ArrowLeft />}>{translate("Students")}</ButtonLink>} /></div>
      </>
    );
  }

  const name = fullName(user);
  const subs = submissionRows().filter((r) => r.student.id === user.id);
  const quizzes = teacherQuizList().filter((q) => q.status === 'published' && record.courseIds.includes(q.courseId));
  const totalMin = record.weeklyMinutes.reduce((a, b) => a + b, 0);
  const maxMin = Math.max(1, ...record.weeklyMinutes);
  const peak = record.weeklyMinutes.indexOf(maxMin);
  const joined = new Date(user.joinedAt);
  const StatusMark = record.status === 'active' ? Check : record.status === 'at-risk' ? CircleAlert : Minus;
  const statusLabel = record.status === 'active' ? 'Active' : record.status === 'at-risk' ? 'At risk' : 'Inactive';

  // Progress = completed lessons / all lessons; grade = the same weighted grade as the gradebook.
  const courseRows = record.courseIds.map((cid) => {
    const course = getCourse(cid);
    const prog = courseProgress(cid, id);
    const g = courseGrade(cid, id);
    return { cid, course, prog, p: prog.percent, score: g.percent ?? undefined, provisional: g.provisional };
  });

  // Best recorded attempt per quiz (or pending / not attempted).
  const quizScores = quizzes.map((q) => {
    const best = bestAttempt(q.id, id);
    return { q, best, score: best && !best.pending ? best.percent : undefined };
  });
  const meta = user.program ? `${user.program}${user.year && user.year !== '—' ? `, ${user.year}` : ''}` : user.year;

  return (
    <>
      <ShellTitle
        title={translate("Student profile")}
        meta={
          <>
            <BookOpen aria-hidden="true" />
            <b>{record.courseIds.length} {translate("of your courses")}</b>
            <span className="tp-dot" aria-hidden="true" />
            {TODAY.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </>
        }
      />

      <Link to="/teacher/students" className="tp-back">
        <span className="tp-back__icon"><ArrowLeft aria-hidden="true" /></span>
        {translate("Students")}
      </Link>

      <section aria-label={name} className="tp-card tp-hero">
        <span className="tp-hero__photo">
          <Avatar name={name} size={140} />
          <span role="img" aria-label={statusLabel} className={cx('tp-hero__mark', record.status === 'at-risk' && 'tp-hero__mark--red', record.status === 'inactive' && 'tp-hero__mark--grey')}>
            <StatusMark aria-hidden="true" />
          </span>
        </span>
        <div className="tp-hero__body">
          <div>
            <h2 className="tp-hero__name">{name}</h2>
            {meta && <div className="tp-hero__sub"><GraduationCap aria-hidden="true" />{meta}</div>}
          </div>
          <div className="tp-chips">
            <span className="tp-chip tp-chip--lg tp-chip--plain"><Mail aria-hidden="true" />{user.email}</span>
            <span className="tp-chip tp-chip--lg tp-chip--plain"><Calendar aria-hidden="true" />{translate("Joined")} {MONTHS[joined.getMonth()]} {joined.getFullYear()}</span>
            {user.institution && <span className="tp-chip tp-chip--lg tp-chip--plain"><LibraryBig aria-hidden="true" />{user.institution}</span>}
            <span className="tp-chip tp-chip--lg tp-chip--plain"><Clock aria-hidden="true" />{translate("Active")} {shortAgo(record.lastActive)} {translate("ago")}</span>
          </div>
          <div className="tp-actions">
            <button type="button" className="tp-btn tp-btn--primary" onClick={() => toast.info('Message', 'Messages are not sent in the demo.')}>
              <MessageSquare aria-hidden="true" />{translate("Message")}
            </button>
            <button type="button" className="tp-btn tp-btn--secondary" onClick={() => toast.info('Email', 'Emails are not sent in the demo.')}>
              <Mail aria-hidden="true" />{translate("Email")}
            </button>
          </div>
        </div>
        <div className="tp-week">
          <div className="tp-week__head">
            <span>{translate("This week")}</span>
            <b>{Math.round((totalMin / 60) * 10) / 10}<small> {translate("h")}</small></b>
          </div>
          <div className="tp-week__bars" role="img" aria-label={`Minutes per day: ${record.weeklyMinutes.join(', ')}`}>
            {record.weeklyMinutes.map((m, i) => (
              <div key={i} className="tp-week__day">
                <div
                  className={cx('tp-week__bar', i === peak && m > 0 && 'tp-week__bar--peak', m === 0 && 'tp-week__bar--zero')}
                  style={{ height: `${Math.max(6, Math.round((m / maxMin) * 100))}%` }}
                />
                <span>{DAY_LETTERS[i]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {record.status === 'at-risk' && record.reasons.length > 0 && (
        <Notice tone="warning" className="fc-reasons">
          <b>{translate("Why at risk")}</b>
          <ul>
            {record.reasons.map((r) => <li key={r.key}>{teacherReason(r.text)}</li>)}
          </ul>
        </Notice>
      )}

      <section aria-label={translate("Summary")} className="tp-tiles">
        <div className="stat">
          <span className="stat__icon" aria-hidden="true"><Trophy /></span>
          <span className="stat__main">
            <span className="stat__value">{record.avgScore}<small>%</small></span>
            <span className="stat__label">{translate("Average score")}</span>
          </span>
          <span className="tp-tag">{letterGrade(record.avgScore)}</span>
        </div>
        <div className="stat">
          <span className="stat__icon" aria-hidden="true"><BookOpen /></span>
          <span className="stat__main">
            <span className="stat__value">{record.progress}<small>%</small></span>
            <span className="stat__label">{translate("Progress")}</span>
          </span>
        </div>
        <div className="stat">
          <span className="stat__icon" aria-hidden="true"><Send /></span>
          <span className="stat__main">
            <span className="stat__value">{record.assignmentsDone}<small>/{record.assignmentsTotal}</small></span>
            <span className="stat__label">{translate("Tasks handed in")}</span>
          </span>
        </div>
        <div className="stat">
          <span className="stat__icon" aria-hidden="true"><FileQuestionMark /></span>
          <span className="stat__main">
            <span className="stat__value">{record.quizAvg}<small>%</small></span>
            <span className="stat__label">{translate("Quiz average")}</span>
          </span>
        </div>
      </section>

      <section className="tp-split">
        <div className="tp-card tp-span2">
          <h2 className="tp-h2">{translate("Courses")}</h2>
          <div className="tp-rows">
            {courseRows.map(({ cid, course, prog, p, score, provisional }) => {
              const CatIcon = course ? CATEGORY_ICONS[course.category] : BookOpen;
              const state = p >= 100 ? 'Done' : p > 0 ? 'In progress' : 'Not started';
              return (
                <Link key={cid} to={`/teacher/courses/${cid}`} className="tp-course">
                  {course && <img src={course.image} alt="" className="tp-course__img" loading="lazy" />}
                  <span className="tp-course__main">
                    <span className="tp-course__title">{course?.title ?? cid}</span>
                    <span className="tp-chips">
                      {course && <span className="tp-chip"><CatIcon aria-hidden="true" />{translate(categoryName(course.category))}</span>}
                      <span className="tp-chip tp-chip--soft">{p >= 100 ? <Check aria-hidden="true" /> : <Play aria-hidden="true" />}{state}</span>
                      <span className="tp-chip"><BookOpen aria-hidden="true" />{prog.done}/{prog.total} {translate("lessons")}</span>
                    </span>
                  </span>
                  <Ring value={p} size={58} thickness={7} label={`${course?.title ?? cid} progress`} />
                  <span className="tp-grade" title={score === undefined ? translate("No grades yet") : provisional ? translate("Provisional: some scores are missing") : undefined}>
                    <b>{score === undefined ? '—' : letterGrade(score)}</b>
                    <span>{score === undefined ? translate("No grade") : `${score}%${provisional ? '*' : ''}`}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="tp-card">
          <div className="tp-head">
            <h2 className="tp-h2">{translate("Recent grades")}</h2>
            <Link to="/teacher/grading" className="tp-more">{translate("All")}<ChevronRight aria-hidden="true" /></Link>
          </div>
          {subs.length === 0 && quizScores.length === 0 ? (
            <EmptyState compact icon={<Sparkles size={22} />} title={translate("No grades yet")} />
          ) : (
            <div className="tp-grades">
              {subs.map((r) => {
                const pct = r.submission.score !== undefined ? percent(r.submission.score, r.assignment.maxScore) : undefined;
                return (
                  <div key={r.submission.id} className="tp-gradeRow">
                    <span className="tp-box tp-box--sm" aria-hidden="true"><ClipboardList /></span>
                    <span className="tp-gradeRow__main">
                      <span className="tp-ellipsis">{r.assignment.title}</span>
                      {pct !== undefined && <Meter value={pct} height={6} label={`${r.assignment.title} score`} />}
                    </span>
                    {pct !== undefined ? (
                      <b className="tp-gradeRow__score">{pct}</b>
                    ) : r.submission.status === 'returned' ? (
                      <StatusBadge status="returned" />
                    ) : (
                      <ButtonLink to={`/teacher/grading?submission=${r.submission.id}`} variant="secondary" size="sm">{translate("Grade")}</ButtonLink>
                    )}
                  </div>
                );
              })}
              {quizScores.map(({ q, best, score }) => {
                const low = score !== undefined && score < q.passPercent;
                return (
                  <div key={q.id} className="tp-gradeRow">
                    <span className={cx('tp-box tp-box--sm', low && 'tp-box--red')} aria-hidden="true"><FileQuestionMark /></span>
                    <span className="tp-gradeRow__main">
                      <span className="tp-ellipsis">{q.title}</span>
                      {score !== undefined ? (
                        <>
                          <span className="fc-note">{translate("Best attempt")} {score}%</span>
                          <Meter value={score} height={6} color={low ? 'var(--danger-700)' : undefined} label={`${q.title}: best attempt ${score}%`} />
                        </>
                      ) : (
                        <span className="fc-note">{best?.pending ? translate("Pending grading") : translate("Not attempted yet")}</span>
                      )}
                    </span>
                    <b className="tp-gradeRow__score">{score ?? '—'}</b>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
