import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, BarChart3, Calendar, Check, CircleAlert, Clock, CloudUpload, Database, Eye, FileText, Layers, Link2, ListChecks, MessageSquare,
  Paperclip, Presentation, RotateCcw, Save, Send, ShieldCheck, SlidersHorizontal, Sparkles, Trash2, Trophy, Undo2, History,
} from 'lucide-react';

import {
  assignmentStatus, dueFor, extensionFor, getAssignment, getSubmission, nowDate, saveDraft as lmsSaveDraft, studentCourseIds,
  submitWork, threadFor, useLms, withdrawWork, DEMO_STUDENT_ID,
} from '../../lib/lms';
import { Conversation } from '../../components/course/Conversation';
import { getCourse } from '../../data/courses';
import { fullName, getUser } from '../../data/users';
import { useToast } from '../../context/ToastContext';
import { ShellTitle } from '../../components/layout/AppShell';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Avatar, EmptyState } from '../../components/ui/Misc';
import { ConfirmDialog } from '../../components/ui/Overlay';
import { Chip, Ring } from '../../components/ui/Visual';
import { cx, daysUntil, formatDateTime, formatFileSize, formatShortDate } from '../../lib/format';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
const dueLabel = (v) => {
  const d = new Date(v);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const STATUS = {
  'not-started': { label: 'New', icon: Sparkles, tone: 'blue' },
  draft: { label: 'Draft', icon: FileText, tone: 'blue' },
  submitted: { label: 'Submitted', icon: Send, tone: 'blue' },
  graded: { label: 'Graded', icon: Check, tone: 'blue' },
  overdue: { label: 'Overdue', icon: CircleAlert, tone: 'red' },
  returned: { label: 'Needs revision', icon: RotateCcw, tone: 'red' },
};

/** Picks an icon for an instruction step from its words. */
function stepIcon(text) {
  const t = text.toLowerCase();
  if (/link|repo|explain|decision/.test(t)) return Link2;
  if (/readme|write|document|report|describe/.test(t)) return FileText;
  if (/prop|variant|size|option|parameter/.test(t)) return SlidersHorizontal;
  if (/test|valid|error|check/.test(t)) return ShieldCheck;
  if (/chart|visual|plot|graph/.test(t)) return BarChart3;
  if (/data|csv|table|query|sql|clean/.test(t)) return Database;
  if (/create|build|component|page|form/.test(t)) return Layers;
  return ListChecks;
}

const TYPES = ['PDF', 'ZIP', 'IPYNB', 'Image', 'Up to 20 MB'];

export function AssignmentDetailPage() {
  const { language, t: translate } = useLanguage();
  useLms();
  const { id } = useParams();
  const assignment = getAssignment(id);
  const sub = assignment ? getSubmission(assignment.id) : undefined;
  const toast = useToast();
  const fileInput = useRef(null);
  const askRef = useRef(null);

  /* Editing buffers; the saved state lives in lib/lms. */
  const [answer, setAnswer] = useState(sub?.answer ?? '');
  const [files, setFiles] = useState(sub?.attachments ?? []);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const hasThread = (aid) => Boolean(aid && threadFor('assignment', aid, DEMO_STUDENT_ID)?.messages?.length);
  const [askOpen, setAskOpen] = useState(() => hasThread(id));

  /* Start from the stored work again when another assignment is opened. */
  useEffect(() => {
    const cur = id ? getSubmission(id) : undefined;
    setAnswer(cur?.answer ?? '');
    setFiles(cur?.attachments ?? []);
    setError('');
    setSavedAt(null);
    setAskOpen(hasThread(id));
  }, [id]);

  const [askScroll, setAskScroll] = useState(0);
  useEffect(() => {
    if (askScroll) askRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [askScroll]);

  const back = (
    <Link to="/student/assignments" className="sl-back">
      <ArrowLeft aria-hidden="true" />
      {translate("Assignments")}
    </Link>
  );

  if (!assignment || !studentCourseIds().includes(assignment.courseId)) {
    return (
      <>
        <ShellTitle title={translate("Assignment")} />
        {back}
        <div className="sl-card">
          <EmptyState title={translate("Assignment not found")} action={<ButtonLink to="/student/assignments" icon={<ArrowLeft />}>{translate("Assignments")}</ButtonLink>} />
        </div>
      </>
    );
  }

  const status = assignmentStatus(assignment);
  const course = getCourse(assignment.courseId);
  const teacher = getUser(course.teacherId);
  const teacherName = fullName(teacher);
  const due = dueFor(assignment);
  const extension = extensionFor(assignment.id, DEMO_STUDENT_ID);
  const pastDue = new Date(due).getTime() < nowDate().getTime();
  const returned = status === 'returned';
  const editable = status === 'not-started' || status === 'draft' || status === 'overdue' || returned;
  const graded = status === 'graded' && sub?.score !== undefined;
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  const days = daysUntil(due);
  const s = STATUS[status];
  const versions = sub?.versions ?? [];
  const hasDraft = Boolean(savedAt || sub?.status === 'draft' || (returned && versions.length));
  const latest = versions[versions.length - 1];

  const addFiles = (list) => {
    if (!list) return;
    const next = Array.from(list).map((f) => ({ name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)) }));
    const tooBig = next.filter((f) => f.sizeKb > 20 * 1024);
    if (tooBig.length) toast.error('File too large', 'Max 20 MB per file.');
    setFiles((cur) => [...cur, ...next.filter((f) => f.sizeKb <= 20 * 1024)]);
    setError('');
  };

  const validate = () => {
    if (answer.trim().length < 20 && files.length === 0) {
      setError('Add a file or at least 20 characters.');
      return false;
    }
    return true;
  };

  const saveDraft = () => {
    lmsSaveDraft(assignment.id, { answer, attachments: files });
    const now = nowDate();
    setSavedAt(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
    toast.success('Draft saved', 'Kept until you reload the page.');
  };

  const submit = () => {
    submitWork(assignment.id, { answer, attachments: files });
    setSavedAt(null);
    toast.success(returned ? 'New version submitted' : 'Submitted', 'Your teacher will review it.');
  };

  const withdraw = () => {
    withdrawWork(assignment.id);
    toast.info('Withdrawn', 'Edit and submit again.');
  };

  const openAsk = () => {
    setAskOpen(true);
    setAskScroll((n) => n + 1);
  };

  /* Progress timeline, driven by the stored submission. */
  const submittedAt = sub?.submittedAt;
  const draftWhen = savedAt ? `Saved ${savedAt}` : hasDraft ? 'In progress' : 'Not yet';
  const timeline = [
    { label: 'Opened', icon: Eye, when: formatShortDate(assignment.createdAt, language), state: editable && !hasDraft ? 'current' : 'done' },
    { label: returned ? 'Revising' : 'Draft saved', icon: returned ? RotateCcw : Save, when: editable ? (returned ? 'Needs changes' : draftWhen) : 'Done', state: editable ? (hasDraft ? 'current' : 'todo') : 'done' },
    {
      label: versions.length > 1 || returned ? `Submitted v${versions.length + (returned ? 1 : 0)}` : 'Submitted',
      icon: Send,
      when: submittedAt && !editable ? formatShortDate(submittedAt, language) : 'Next step',
      state: status === 'submitted' ? 'current' : status === 'graded' ? 'done' : 'todo',
    },
    { label: 'Graded', icon: Trophy, when: graded && sub.gradedAt ? formatShortDate(sub.gradedAt, language) : 'After review', state: graded ? 'done' : 'todo' },
  ];

  return (
    <>
      <ShellTitle
        title={assignment.title}
        meta={
          <span className="sl-ameta">
            <Link to={`/student/courses/${course.id}/learn`} className="sl-ameta__course">
              <img src={course.image} alt="" />
              {course.title}
            </Link>
            <Chip icon={<Calendar />} tone={extension ? 'blue' : 'grey'}>
              {translate("Due")} <time dateTime={due}>{dueLabel(due)}</time>
              {extension && (
                <>
                  <span className="fw-ext">{translate("Extended for you")}</span>
                  <del className="fw-old-due">
                    <span className="sr-only">{translate("Was")} </span>
                    <time dateTime={assignment.dueDate}>{dueLabel(assignment.dueDate)}</time>
                  </del>
                </>
              )}
            </Chip>
            {editable && <Chip tone={pastDue || days <= 2 ? 'red' : 'grey'} icon={<Clock />}>{pastDue ? (days < 0 ? `${-days} d late` : translate("Past due")) : days === 0 ? translate("Today") : `${days} d left`}</Chip>}
            <Chip icon={<Trophy />}>{assignment.maxScore} {translate("pts")}</Chip>
            <Chip tone={s.tone} icon={<s.icon />}>{translate(s.label)}</Chip>
          </span>
        }
      />
      {back}

      <section className="sl-detail">
        <div className="sl-detail__main">
          {returned && (
            <div className="sl-card fw-returned" role="note">
              <div className="fw-returned__head">
                <span className="fw-returned__icon" aria-hidden="true"><RotateCcw /></span>
                <div>
                  <h2>{translate("Your teacher asked for changes")}</h2>
                  <span className="fw-muted">
                    {teacherName}
                    {sub?.returnedAt && <> · <time dateTime={sub.returnedAt}>{formatDateTime(sub.returnedAt, language)}</time></>}
                  </span>
                </div>
              </div>
              <p className="fw-returned__note">{sub?.returnNote || translate("Please revise your work and submit a new version.")}</p>
              {latest?.feedback && (
                <p className="fw-returned__fb">
                  <b>{translate("Feedback on v")}{latest.n}{latest.score !== undefined ? ` (${latest.score}/${assignment.maxScore})` : ''}:</b> {latest.feedback}
                </p>
              )}
            </div>
          )}

          {graded && (
            <div className="sl-card sl-grade">
              <Ring value={(sub.score / assignment.maxScore) * 100} size={104} thickness={12} label={translate("Score")}>
                <span className="sl-grade__ring">
                  <b>{sub.score}</b>
                  <span>/ {assignment.maxScore}</span>
                </span>
              </Ring>
              <div className="sl-grade__feedback">
                <div className="sl-grade__who">
                  <Avatar name={teacherName} size={28} />
                  <b>{teacherName}</b>
                  {sub.gradedAt && <span>{formatShortDate(sub.gradedAt, language)}</span>}
                  {sub.late && <Chip tone="red" icon={<Clock />}>{translate("Late")}</Chip>}
                </div>
                <p>{sub.feedback}</p>
                <Button variant="secondary" size="sm" icon={<MessageSquare />} onClick={openAsk}>{translate("Ask about this grade")}</Button>
              </div>
            </div>
          )}

          {/* Brief */}
          <div className="sl-card sl-brief">
            <h2>{translate("Brief")}</h2>
            <ol className="sl-steps">
              {assignment.instructions.map((text, i) => {
                const Icon = stepIcon(text);
                return (
                  <li key={text}>
                    <span className="sl-steps__icon" aria-hidden="true">
                      <Icon />
                      <b>{i + 1}</b>
                    </span>
                    <span>{text}</span>
                  </li>
                );
              })}
            </ol>
            <div className="sl-musts">
              <span className="sl-musts__label">{translate("Must have")}</span>
              {assignment.requirements.map((r) => (
                <Chip key={r} tone="blue" icon={<Check />}>{r}</Chip>
              ))}
            </div>
          </div>

          {/* Submission */}
          <form
            className="sl-card sl-work"
            onSubmit={(e) => {
              e.preventDefault();
              if (editable && validate()) setConfirm(true);
            }}
          >
            <div className="sl-work__head">
              <h2>{returned ? `Your work · version ${versions.length + 1}` : translate("Your work")}</h2>
              {editable && savedAt && <Chip icon={<Save />}>{translate("Saved")} {savedAt}</Chip>}
              {!editable && submittedAt && <Chip icon={<Send />}>{formatDateTime(submittedAt, language)}</Chip>}
              {!editable && sub?.late && <Chip tone="red" icon={<Clock />}>{translate("Late")}</Chip>}
            </div>

            {editable && pastDue && (
              <p className="sl-alert" role="note">
                <CircleAlert aria-hidden="true" />
                {translate("Past due: late work may lose points")}
              </p>
            )}

            {editable && assignment.allowFiles && (
              <>
                <input ref={fileInput} id="upload" type="file" multiple className="sr-only" tabIndex={-1} onChange={(e) => addFiles(e.target.files)} />
                <div
                  className={cx('sl-drop', dragOver && 'is-over')}
                  role="button"
                  tabIndex={0}
                  aria-label={translate("Upload files")}
                  onClick={() => fileInput.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInput.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    addFiles(e.dataTransfer.files);
                  }}
                >
                  <span className="sl-drop__icon" aria-hidden="true"><CloudUpload /></span>
                  <span className="sl-drop__title">{translate("Drop files or")} <span>{translate("browse")}</span></span>
                  <span className="sl-drop__types">
                    {TYPES.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </span>
                </div>
              </>
            )}

            {files.length > 0 && (
              <div className="sl-files">
                {files.map((f, i) => (
                  <div key={f.name + i} className="sl-file">
                    <span className="sl-file__icon sl-file__icon--blue" aria-hidden="true"><Paperclip /></span>
                    <span className="sl-file__name">{f.name}</span>
                    <Chip>{formatFileSize(f.sizeKb)}</Chip>
                    {editable && (
                      <button type="button" className="sl-icon-btn" aria-label={`Remove ${f.name}`} onClick={() => setFiles((l) => l.filter((_, j) => j !== i))}>
                        <Trash2 />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {editable ? (
              <div className="sl-answer">
                <label htmlFor="answer">
                  <MessageSquare aria-hidden="true" />
                  {translate("Comment")}
                </label>
                <textarea
                  id="answer"
                  className="textarea"
                  rows={4}
                  value={answer}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'answer-error' : undefined}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    setError('');
                  }}
                  placeholder={translate("Your solution, choices and repo link")}
                />
                <div className="sl-answer__foot">
                  {error ? (
                    <span id="answer-error" className="sl-answer__error" role="alert"><CircleAlert aria-hidden="true" />{error}</span>
                  ) : (
                    <span />
                  )}
                  <Chip>{words} {translate("words")}</Chip>
                </div>
              </div>
            ) : (
              <div className="sl-answer-view">{sub?.answer || <span>{translate("No comment")}</span>}</div>
            )}

            <div className="sl-work__actions">
              {editable ? (
                <>
                  <Button variant="secondary" icon={<Save />} onClick={saveDraft}>{translate("Save draft")}</Button>
                  <Button type="submit" variant="primary" icon={<Send />}>{returned ? translate("Submit new version") : translate("Submit")}</Button>
                </>
              ) : status === 'submitted' ? (
                <Button variant="secondary" icon={<Undo2 />} onClick={withdraw}>{translate("Withdraw")}</Button>
              ) : null}
            </div>
          </form>

          {versions.length > 0 && (
            <div className="sl-card fw-versions">
              <h2><History aria-hidden="true" />{translate("Versions")}</h2>
              <ol className="fw-versions__list" reversed>
                {[...versions].reverse().map((v) => {
                  const late = v.submittedAt && v.submittedAt > due;
                  return (
                    <li key={v.n} className="fw-version">
                      <div className="fw-version__head">
                        <b>{translate("Version")} {v.n}</b>
                        <time dateTime={v.submittedAt}>{formatDateTime(v.submittedAt, language)}</time>
                        {late && <Chip tone="red" icon={<Clock />}>{translate("Late")}</Chip>}
                        {v.score !== undefined && v.score !== null ? (
                          <Chip tone="blue" icon={<Trophy />}>{v.score}/{assignment.maxScore}</Chip>
                        ) : v.returnNote ? null : (
                          <Chip icon={<Clock />}>{translate("Waiting for grade")}</Chip>
                        )}
                        {v.returnNote && <Chip tone="red" icon={<RotateCcw />}>{translate("Returned")}</Chip>}
                      </div>
                      {(v.answer || v.attachments?.length > 0) && (
                        <p className="fw-version__meta">
                          {v.attachments?.length ? `${v.attachments.length} file(s)` : translate("No files")}
                          {v.answer ? ` · ${v.answer.trim().split(/\s+/).length} words` : ''}
                        </p>
                      )}
                      {v.feedback && <p className="fw-version__fb"><b>{translate("Feedback:")}</b> {v.feedback}</p>}
                      {v.returnNote && <p className="fw-version__note"><b>{translate("Changes asked:")}</b> {v.returnNote}</p>}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>

        {/* Side column */}
        <aside aria-label={translate("Status")} className="sl-detail__side">
          <div className="sl-card sl-timeline">
            <h2>{translate("Progress")}</h2>
            <ol>
              {timeline.map((t, i) => (
                <li key={t.label} className={cx('sl-tl', `is-${t.state}`)} aria-current={t.state === 'current' ? 'step' : undefined}>
                  <span className="sl-tl__rail">
                    <span className="sl-tl__dot"><t.icon aria-hidden="true" /></span>
                    {i < timeline.length - 1 && <span className="sl-tl__line" />}
                  </span>
                  <span className="sl-tl__text">
                    <span className="sl-tl__label">{translate(t.label)}</span>
                    <span className="sl-tl__when">{t.when}</span>
                  </span>
                  {t.state === 'current' && <span className="sl-tl__now">{translate("Now")}</span>}
                </li>
              ))}
            </ol>
          </div>

          <div className="sl-card sl-teacher">
            <Avatar name={teacherName} size={52} />
            <span className="sl-teacher__text">
              <b>{teacherName}</b>
              <span><Presentation aria-hidden="true" />{translate("Teacher")}</span>
            </span>
            <Button variant="secondary" icon={<MessageSquare />} aria-expanded={askOpen} aria-controls="fw-ask" onClick={() => (askOpen ? setAskOpen(false) : openAsk())}>{translate("Ask")}</Button>
          </div>

          <div id="fw-ask" ref={askRef} className="sl-card fw-ask" hidden={!askOpen}>
            {askOpen && (
              <Conversation
                kind="assignment"
                itemId={assignment.id}
                studentId={DEMO_STUDENT_ID}
                role="student"
                about={graded ? { label: `Grade: ${sub.score}/${assignment.maxScore}` } : undefined}
                title={`Ask ${teacherName}`}
                compact
              />
            )}
          </div>
        </aside>
      </section>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={submit}
        tone="warning"
        title={returned ? translate("Submit a new version?") : translate("Submit your work?")}
        text={`${files.length} file(s), ${words} words.${pastDue ? ' It will be marked late.' : ''}`}
        confirmLabel={translate("Submit")}
      />
    </>
  );
}
