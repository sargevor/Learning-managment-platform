import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { ArrowRight, Atom, ChartLine, Check, ClipboardList, Clock, CodeXml, Database, Download, FileText, History, Layers, MessageSquare, Network, RotateCcw, Save, Sigma, Target, Undo2, X } from 'lucide-react';

import { getCourse } from '../../data/courses';
import { fullName } from '../../data/users';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../ui/Badge';
import { Avatar } from '../ui/Misc';
import { cx, formatFileSize, percent, TODAY } from '../../lib/format';
import { dueFor, getSubmissionById, publishGrade, returnForRevision, saveGradeDraft, threadFor, useLms } from '../../lib/lms';
import { Conversation } from './Conversation';

/* ---------- Small helpers shared by the teacher-work pages (tw- prefix) ---------- */

const COURSE_ICON = { react: Atom, js: CodeXml, 'python-data': ChartLine, sql: Database, algorithms: Network };
const COURSE_SHORT = { react: 'React', js: 'JavaScript', 'python-data': 'Python', sql: 'SQL', algorithms: 'Algorithms' };

/** Icon for a teacher course (falls back to a generic list icon). */
export function CourseIcon({ id, size = 16 }) {
  const Icon = COURSE_ICON[id] ?? ClipboardList;
  return <Icon size={size} aria-hidden="true" />;
}

/** Compact English course label: "React", "SQL". */
export function courseShort(id) {
  return COURSE_SHORT[id] ?? getCourse(id)?.title ?? id;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n) => String(n).padStart(2, '0');

/** "18 Oct, 23:59" */
export function shortDateTime(v) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MON[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Thursday, 15 October" for the demo's fixed today. */
export function todayLabel() {
  return `${DAY[TODAY.getDay()]}, ${TODAY.getDate()} ${MONTH[TODAY.getMonth()]}`;
}

/** Age chip text: "40 min", "4 h", "47 d". */
export function ageShort(v) {
  const min = Math.max(0, Math.round((TODAY.getTime() - new Date(v).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} d`;
}

/** True when the student's last message in the assignment conversation has no reply yet (S5). */
export function hasUnreadQuestion(assignmentId, studentId) {
  const t = threadFor('assignment', assignmentId, studentId);
  return t?.messages[t.messages.length - 1]?.from === 'student';
}

/**
 * The next submission waiting for a grade in `rows` after `currentId`
 * (wrapping round), or undefined when none is left.
 */
export function nextUngraded(rows, currentId) {
  const at = rows.findIndex((r) => r.submission.id === currentId);
  for (let k = 1; k <= rows.length; k++) {
    const r = rows[(Math.max(at, 0) + k) % rows.length];
    if (r.submission.id !== currentId && r.submission.status === 'submitted') return r;
  }
  return undefined;
}

const toText = (v) => (v === undefined || v === null ? '' : String(v));

/**
 * Student work + grading form. Reads and writes the shared store (lib/lms):
 * "Publish and go to next" publishes the grade (T4), "Return for revision"
 * sends the work back with a note (S8). After either, `onPublished(id)` lets
 * the page open the next submission. Give the panel `key={submission.id}`.
 */
export function GradingPanel({ row, onPublished, onNext }) {
  const { t: translate } = useLanguage();
  useLms();
  const toast = useToast();
  const { assignment, student, course } = row;
  const submission = getSubmissionById(row.submission.id) ?? row.submission;
  const status = submission.status;
  const draft = submission.draftGrade;
  const [score, setScore] = useState(() => toText(draft?.score ?? submission.score));
  const [feedback, setFeedback] = useState(() => draft?.feedback ?? submission.feedback ?? '');
  const [error, setError] = useState('');
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState('');
  const [keep, setKeep] = useState(true);
  const [noteError, setNoteError] = useState('');

  const num = Number(score);
  const valid = score !== '' && !Number.isNaN(num) && num >= 0 && num <= assignment.maxScore;

  const scoreError = () => {
    if (score === '' || Number.isNaN(num)) return 'Enter a score';
    if (num < 0 || num > assignment.maxScore) return `Score must be 0–${assignment.maxScore}`;
    return '';
  };

  const publish = () => {
    const e = scoreError() || (feedback.trim().length < 10 ? 'Feedback needs at least 10 characters' : '');
    setError(e);
    if (e) return;
    publishGrade(submission.id, { score: num, feedback: feedback.trim() });
    toast.success(status === 'graded' ? 'Grade updated' : 'Grade published', `${fullName(student)} can see it now.`);
    onPublished?.(submission.id);
  };

  const saveDraft = () => {
    const e = score === '' ? '' : scoreError();
    setError(e);
    if (e) return;
    saveGradeDraft(submission.id, { score: score === '' ? undefined : num, feedback });
    toast.success('Draft saved', 'Not visible to the student.');
  };

  const sendBack = () => {
    if (note.trim().length < 10) {
      setNoteError('Explain what to change (at least 10 characters)');
      return;
    }
    const kept = keep ? { score: valid ? num : undefined, feedback: feedback.trim() || undefined } : {};
    returnForRevision(submission.id, note.trim(), kept);
    toast.success('Returned for revision', `${fullName(student)} can hand in a new version.`);
    setReturning(false);
    setNote('');
    onPublished?.(submission.id);
  };

  const quick = [1, 0.9, 0.8, 0.7, 0.6].map((k) => Math.round(assignment.maxScore * k));
  const pct = valid ? percent(num, assignment.maxScore) : 0;
  const name = fullName(student);
  const versions = submission.versions ?? [];
  const showVersions = versions.length > 1 || versions.some((v) => v.returnNote);
  const due = dueFor(assignment, student.id);
  const isReturned = status === 'returned';

  return (
    <section className="tw-gp" aria-label={`Submission by ${name}`}>
      <div className="tw-gp__head">
        <Avatar name={name} size={60} />
        <div className="tw-gp__who">
          <h2>{name}</h2>
          <div className="tw-chips">
            <span className="tw-chip"><ClipboardList aria-hidden="true" />{assignment.title}</span>
            <span className="tw-chip"><CourseIcon id={course.id} size={14} />{courseShort(course.id)}</span>
            <span className="tw-chip tw-chip--soft"><Clock aria-hidden="true" />{submission.submittedAt ? shortDateTime(submission.submittedAt) : '—'}</span>
            {versions.length > 0 && <span className="tw-chip tw-chip--soft"><Layers aria-hidden="true" />{translate("Version")} {versions.length}</span>}
            {submission.late && <span className="tw-chip tw-chip--red">{translate("Late")}</span>}
            <StatusBadge status={status} />
          </div>
        </div>
        {onNext && (
          <button type="button" className="tw-next" onClick={onNext} aria-label={translate("Next submission")}>
            {translate("Next")}
            <span className="tw-next__dot"><ArrowRight aria-hidden="true" /></span>
          </button>
        )}
      </div>

      <div className="tw-gp__work">
        {submission.attachments.length === 0 ? (
          <div className="tw-tile">
            <span className="tw-tile__icon"><FileText aria-hidden="true" /></span>
            <span className="tw-tile__text tw-muted">{translate("No files")}</span>
          </div>
        ) : (
          submission.attachments.map((f) => (
            <div key={f.name} className="tw-tile">
              <span className="tw-file">
                <FileText aria-hidden="true" />
                <span className="tw-file__ext">{(f.name.split('.').pop() ?? 'file').toUpperCase().slice(0, 4)}</span>
              </span>
              <span className="tw-tile__text">
                <b>{f.name}</b>
                <span>{formatFileSize(f.sizeKb)}</span>
              </span>
              <button type="button" className="tw-btn tw-btn--secondary" onClick={() => toast.info('File unavailable', 'Files are not stored in this demo.')}>
                <Download aria-hidden="true" />{translate("Open")}
              </button>
            </div>
          ))
        )}
        <div className="tw-tile tw-tile--top">
          <span className="tw-tile__icon tw-tile__icon--white"><MessageSquare aria-hidden="true" /></span>
          <p className="tw-gp__answer">{submission.answer || <span className="tw-muted">{translate("No written answer")}</span>}</p>
        </div>
      </div>

      {showVersions && (
        <div className="fg-versions">
          <h3 className="fg-h3"><History aria-hidden="true" />{translate("Versions")}</h3>
          <ol className="fg-versions__list">
            {[...versions].reverse().map((v) => (
              <li key={v.n} className="fg-version">
                <div className="fg-version__top">
                  <b>{translate("Version")} {v.n}</b>
                  <span className="fg-muted">{v.submittedAt ? shortDateTime(v.submittedAt) : '—'}</span>
                  {v.submittedAt && v.submittedAt > due && <span className="tw-chip tw-chip--red tw-chip--xs">{translate("Late")}</span>}
                  {v.score !== undefined && v.score !== null && <span className="tw-chip tw-chip--blue tw-chip--xs"><Check aria-hidden="true" />{v.score}/{assignment.maxScore}</span>}
                  {v.n === versions.length && !v.returnNote && <span className="tw-chip tw-chip--soft tw-chip--xs">{translate("Current")}</span>}
                </div>
                {v.feedback && <p className="fg-version__text"><span>{translate("Feedback:")}</span> {v.feedback}</p>}
                {v.returnNote && (
                  <p className="fg-version__text fg-version__text--return">
                    <span><Undo2 aria-hidden="true" />{translate("Returned")}{v.returnedAt ? ` ${shortDateTime(v.returnedAt)}` : ''}:</span> {v.returnNote}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {isReturned ? (
        <div className="fg-returned" role="status">
          <Undo2 aria-hidden="true" />
          <div>
            <b>{translate("Needs revision")}</b>
            <p>{translate("Waiting for {name} to hand in a new version. It comes back to the “To grade” queue then.", { name })}</p>
            {submission.returnNote && <p className="fg-returned__note">“{submission.returnNote}”</p>}
          </div>
        </div>
      ) : (
        <>
          <div className="tw-gp__score">
            <h3><Target aria-hidden="true" />{translate("Score")}</h3>
            <div className="tw-gp__scorerow">
              <div className="tw-seg tw-seg--grey" role="group" aria-label={translate("Quick score")}>
                {quick.map((v) => (
                  <button key={v} type="button" aria-pressed={valid && num === v} onClick={() => { setScore(String(v)); setError(''); }}>{v}</button>
                ))}
              </div>
              <label className="tw-numbox" htmlFor={`score-${submission.id}`}>
                <span className="tw-sr">{translate("Score")}</span>
                <input id={`score-${submission.id}`} type="number" min={0} max={assignment.maxScore} value={score} onChange={(e) => { setScore(e.target.value); setError(''); }} aria-invalid={error ? true : undefined} />
                <span>/ {assignment.maxScore}</span>
              </label>
            </div>
          </div>

          <div className="tw-gp__total">
            <div className="tw-total">
              <span className="tw-total__ring" role="img" aria-label={`Total ${valid ? num : 0} of ${assignment.maxScore}`} style={{ background: `conic-gradient(var(--periwinkle) 0 ${pct}%, var(--navy-700) 0)` }}>
                <span className="tw-total__inner">
                  <b>{valid ? num : '–'}</b>
                  <span>/{assignment.maxScore}</span>
                </span>
              </span>
              <span className="tw-total__label"><Sigma aria-hidden="true" />{translate("Total")}</span>
            </div>
            <div className="tw-gp__fb">
              <label htmlFor={`fb-${submission.id}`}><MessageSquare aria-hidden="true" />{translate("Feedback")}</label>
              <textarea id={`fb-${submission.id}`} rows={5} value={feedback} onChange={(e) => { setFeedback(e.target.value); setError(''); }} placeholder={translate("What went well? What to improve?")} />
            </div>
          </div>

          {error && <p className="tw-error" role="alert">{error}</p>}
          {draft && <p className="fg-muted fg-draftnote">{translate("Draft saved. Not visible to the student yet.")}</p>}

          {returning && (
            <div className="fg-return">
              <label htmlFor={`ret-${submission.id}`} className="fg-h3"><Undo2 aria-hidden="true" />{translate("What should the student change?")}</label>
              <textarea
                id={`ret-${submission.id}`}
                className="textarea"
                rows={3}
                value={note}
                onChange={(e) => { setNote(e.target.value); setNoteError(''); }}
                placeholder={translate("E.g. Add form validation and handle the empty state.")}
                aria-invalid={noteError ? true : undefined}
              />
              <label className="fg-check">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
                {translate("Keep the current score and feedback in the version history")}
              </label>
              {noteError && <p className="tw-error" role="alert">{noteError}</p>}
              <div className="fg-return__actions">
                <button type="button" className="tw-btn tw-btn--secondary" onClick={() => { setReturning(false); setNoteError(''); }}>
                  <X aria-hidden="true" />{translate("Cancel")}
                </button>
                <button type="button" className="tw-btn tw-btn--primary" onClick={sendBack}>
                  <Undo2 aria-hidden="true" />{translate("Return to student")}
                </button>
              </div>
            </div>
          )}

          <div className="tw-gp__actions">
            {!returning && (
              <button type="button" className="tw-btn tw-btn--secondary tw-btn--lg fg-mr-auto" onClick={() => setReturning(true)}>
                <Undo2 aria-hidden="true" />{translate("Return for revision")}
              </button>
            )}
            <button type="button" className="tw-btn tw-btn--secondary tw-btn--lg" onClick={saveDraft}>
              <Save aria-hidden="true" />{translate("Save draft")}
            </button>
            <button type="button" className={cx('tw-btn', 'tw-btn--primary', 'tw-btn--lg')} onClick={publish}>
              {status === 'graded' ? <RotateCcw aria-hidden="true" /> : <Check aria-hidden="true" />}
              {status === 'graded' ? translate("Update and go to next") : translate("Publish and go to next")}
            </button>
          </div>
        </>
      )}

      <div className="fg-convo">
        <Conversation kind="assignment" itemId={assignment.id} studentId={student.id} role="teacher" compact title={translate("Questions from the student")} />
      </div>
    </section>
  );
}
