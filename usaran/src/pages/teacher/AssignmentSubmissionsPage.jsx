import { useLanguage } from '../../i18n/LanguageProvider';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CalendarClock, CalendarPlus, Check, CircleX, Clock, FileText, MessageSquare, Paperclip, Pencil, Search, SquareCheckBig, Trash2, Trophy, Undo2 } from 'lucide-react';
import { getCourse } from '../../data/courses';
import { fullName, getUser } from '../../data/users';
import { ageShort, CourseIcon, courseShort, GradingPanel, hasUnreadQuestion, nextUngraded, shortDateTime } from '../../components/course/GradingPanel';
import { ShellTitle } from '../../components/layout/AppShell';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { Avatar, EmptyState } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Overlay';
import { useToast } from '../../context/ToastContext';
import { average, formatFileSize } from '../../lib/format';
import { assignmentStatus, dueFor, enrolledStudentIds, extensionFor, getAssignment, setExtension, submissionRows, teacherCourseIds, toStamp, useLms } from '../../lib/lms';

const MISSING_LABEL = { overdue: 'Overdue', draft: 'Draft', 'not-started': 'Not started' };

/** Due date + 2 days, as a datetime-local value. */
function plusTwoDays(stamp) {
  const d = new Date(stamp);
  d.setDate(d.getDate() + 2);
  return toStamp(d);
}

export function AssignmentSubmissionsPage() {
  const { t: translate } = useLanguage();
  useLms();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const assignment = getAssignment(id);
  // Start on the work that still needs a grade; "All" is the last tab.
  const [tab, setTab] = useState('submitted');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [ext, setExt] = useState(null); // { studentId, value, error }

  const rows = assignment ? submissionRows({ assignmentId: assignment.id }) : [];
  const wantedStudent = params.get('student');

  // ?student=<id> (from notifications) opens that student's submission.
  useEffect(() => {
    if (!wantedStudent || !assignment) return;
    const r = submissionRows({ assignmentId: assignment.id }).find((x) => x.student.id === wantedStudent);
    if (r) setOpenId(r.submission.id);
  }, [wantedStudent, assignment]);

  const closeModal = useCallback(() => {
    setOpenId(null);
    if (params.get('student')) setParams({}, { replace: true });
  }, [params, setParams]);
  const closeExt = useCallback(() => setExt(null), []);

  if (!assignment || !teacherCourseIds().includes(assignment.courseId)) {
    return <div className="tw-card"><EmptyState title={translate("Task not found")} action={<ButtonLink to="/teacher/assignments" icon={<ArrowLeft />}>{translate("Tasks")}</ButtonLink>} /></div>;
  }

  const course = getCourse(assignment.courseId);
  const submittedIds = new Set(rows.map((r) => r.student.id));
  const missing = enrolledStudentIds(course.id)
    .filter((sid) => !submittedIds.has(sid))
    .map((sid) => ({ id: sid, user: getUser(sid), state: assignmentStatus(assignment, sid) }))
    .filter((m) => m.user)
    .sort((a, b) => fullName(a.user).localeCompare(fullName(b.user)));
  const graded = rows.filter((r) => r.submission.status === 'graded');
  const returned = rows.filter((r) => r.submission.status === 'returned');
  const toGrade = rows.filter((r) => r.submission.status === 'submitted').length;
  const total = rows.length + missing.length;
  const avg = graded.length ? average(graded.map((r) => Math.round(((r.submission.score ?? 0) / assignment.maxScore) * 100))) : 0;
  const tabStatus = { submitted: 'submitted', returned: 'returned', graded: 'graded' };
  const term = q.trim().toLowerCase();
  const matches = (user) => !term || fullName(user).toLowerCase().includes(term);
  const shown = rows.filter((r) => (tab === 'all' || r.submission.status === tabStatus[tab]) && matches(r.student));
  /* Students who have not handed in are always listed first, whatever the tab. */
  const missingShown = missing.filter((m) => matches(m.user));
  const firstPending = rows.find((r) => r.submission.status === 'submitted');
  const openRow = rows.find((r) => r.submission.id === openId);

  const segs = [
    { label: 'Graded', n: graded.length, icon: <Check aria-hidden="true" />, cls: 'is-navy' },
    { label: 'To grade', n: toGrade, icon: <SquareCheckBig aria-hidden="true" />, cls: 'is-blue' },
    { label: 'Returned', n: returned.length, icon: <Undo2 aria-hidden="true" />, cls: 'fg-is-returned' },
    { label: 'Missing', n: missing.length, icon: <CircleX aria-hidden="true" />, cls: 'is-grey' },
  ];

  /** T4: after publishing, open the next ungraded submission for this task, or close. */
  const onPublished = (subId) => {
    const n = nextUngraded(rows, subId);
    if (n) setOpenId(n.submission.id);
    else closeModal();
  };

  /* ---------- T8: individual deadline extension ---------- */
  const openExt = (sid) => setExt({ studentId: sid, value: plusTwoDays(dueFor(assignment, sid)), error: '' });
  const saveExt = () => {
    if (!ext.value) return setExt({ ...ext, error: 'Pick a date and time' });
    if (new Date(ext.value).getTime() <= new Date(assignment.dueDate).getTime()) {
      return setExt({ ...ext, error: `Must be after the class deadline (${shortDateTime(assignment.dueDate)})` });
    }
    setExtension(assignment.id, ext.studentId, ext.value);
    toast.success('Deadline extended', `${fullName(getUser(ext.studentId))}: ${shortDateTime(ext.value)}. Other students keep the class deadline.`);
    setExt(null);
  };
  const removeExt = () => {
    setExtension(assignment.id, ext.studentId, null);
    toast.success('Extension removed', `${fullName(getUser(ext.studentId))} is back on the class deadline.`);
    setExt(null);
  };

  const extChip = (sid) => {
    const e = extensionFor(assignment.id, sid);
    return e ? <span className="tw-chip tw-chip--xs fg-extchip"><CalendarClock aria-hidden="true" />{translate("Extended to")} {shortDateTime(e)}</span> : null;
  };
  const extButton = (sid, name) => (
    <button type="button" className="tw-iconbtn fg-extbtn" onClick={() => openExt(sid)} aria-label={`Extend deadline for ${name}`} title={translate("Extend deadline")}>
      <CalendarPlus aria-hidden="true" />
    </button>
  );
  const extUser = ext ? getUser(ext.studentId) : undefined;
  const extCurrent = ext ? extensionFor(assignment.id, ext.studentId) : undefined;

  return (
    <div className="tw-page">
      <ShellTitle
        title={assignment.title}
        meta={
          <>
            <span className="tw-metachip"><CourseIcon id={course.id} size={15} />{courseShort(course.id)}</span>
            <Calendar aria-hidden="true" />
            <b>{shortDateTime(assignment.dueDate)}</b>
            <span className="tw-dot" aria-hidden="true" />
            {assignment.maxScore} {translate("pts")}
          </>
        }
      />

      <Link to="/teacher/assignments" className="tw-back"><ArrowLeft aria-hidden="true" />{translate("Tasks")}</Link>

      <section className="tw-card tw-status" aria-label={translate("Status")}>
        <div className="tw-status__main">
          <div className="tw-status__big">
            <b>{rows.length}<span>/{total}</span></b>
            <span>{translate("handed in")}</span>
          </div>
          <div className="tw-segbar" role="img" aria-label={segs.map((s) => `${s.n} ${s.label.toLowerCase()}`).join(', ')}>
            {segs.filter((s) => s.n > 0).map((s) => (
              <span key={s.label} className={s.cls} style={{ flexGrow: s.n }} />
            ))}
          </div>
          <div className="tw-legend">
            {segs.map((s) => (
              <span key={s.label} className="tw-legend__item">
                <span className={`tw-legend__dot ${s.cls}`} />
                <b>{s.n}</b>
                <span className="tw-legend__label">{s.icon}{s.label}</span>
              </span>
            ))}
          </div>
        </div>
        <div className="tw-status__side">
          <span className="tw-avg">
            <span className="tw-ring" role="img" aria-label={graded.length ? `Average ${avg}%` : translate("No grades yet")} style={{ background: graded.length ? `conic-gradient(var(--accent-600) 0 ${avg}%, var(--accent-100) 0)` : 'var(--track)' }}>
              <span>{graded.length ? `${avg}%` : '–'}</span>
            </span>
            <span className="tw-avg__label"><Trophy aria-hidden="true" />{translate("Average")}</span>
          </span>
          <Link to={firstPending ? `/teacher/grading?submission=${firstPending.submission.id}` : '/teacher/grading'} className="tw-btn tw-btn--primary tw-btn--lg">
            <SquareCheckBig aria-hidden="true" />{translate("Start grading")}
          </Link>
        </div>
      </section>

      <section className="tw-card tw-students" aria-label={translate("Students")}>
        <div className="tw-students__head">
          <h2 className="tw-h2">{translate("Students")}</h2>
          <label className="tw-search fg-student-search">
            <Search aria-hidden="true" />
            <input type="search" aria-label={translate("Search students")} placeholder={translate("Search students")} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="tw-seg" role="tablist" aria-label={translate("Filter")}>
            {[['submitted', 'To grade', toGrade], ['returned', 'Returned', returned.length], ['graded', 'Graded', graded.length], ['all', 'All', rows.length]].map(([k, label, n]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {translate(label)}<span className="tw-seg__n">{n}</span>
              </button>
            ))}
          </div>
        </div>

        {missingShown.length > 0 && (
          <div className="fg-missing fg-missing--top">
            <span className="tw-missing__title"><CircleX aria-hidden="true" />{translate("Missing")}<span className="tw-h2__n">{missingShown.length}</span></span>
            <div role="list" className="tw-srows">
              {missingShown.map((m) => {
                const name = fullName(m.user);
                return (
                  <div key={m.id} role="listitem" className="tw-srow fg-srow--missing">
                    <span className="tw-srow__who">
                      <Avatar name={name} size={44} />
                      <span className="tw-ell tw-strong">{name}</span>
                    </span>
                    <span className="tw-srow__time">
                      {m.state === 'overdue' ? (
                        <span className="tw-chip tw-chip--red">{translate("Overdue")}</span>
                      ) : (
                        <span className="tw-chip tw-chip--soft">{translate(MISSING_LABEL[m.state] ?? "Not handed in")}</span>
                      )}
                      {extChip(m.id)}
                    </span>
                    <span className="tw-srow__file" />
                    <span className="tw-srow__act fg-act">
                      {extButton(m.id, name)}
                      <span className="tw-score tw-score--red" aria-label={`0 of ${assignment.maxScore}, missing`}>
                        <CircleX aria-hidden="true" />0<small>/{assignment.maxScore}</small> {translate("Missing")}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {shown.length === 0 ? (
          <EmptyState compact title={translate("No submissions here")} />
        ) : (
          <div role="list" className="tw-srows">
            {shown.map((r) => {
              const name = fullName(r.student);
              const file = r.submission.attachments[0];
              const st = r.submission.status;
              const nv = r.submission.versions?.length ?? 0;
              const unread = hasUnreadQuestion(assignment.id, r.student.id);
              return (
                <div key={r.submission.id} role="listitem" className="tw-srow">
                  <span className="tw-srow__who">
                    <span className="fg-avatar">
                      <Avatar name={name} size={44} />
                      {unread && <span className="fg-unread" title={translate("New question from the student")}><MessageSquare aria-hidden="true" /><span className="tw-sr">{translate("New question")}</span></span>}
                    </span>
                    <span className="tw-ell tw-strong">{name}</span>
                  </span>
                  <span className="tw-srow__time">
                    <span className="tw-chip tw-chip--soft" title={r.submission.submittedAt ? ageShort(r.submission.submittedAt) + ' ago' : undefined}>
                      <Clock aria-hidden="true" />{r.submission.submittedAt ? shortDateTime(r.submission.submittedAt) : '—'}
                    </span>
                    {nv > 1 && <span className="tw-chip tw-chip--xs fg-vchip">v{nv}</span>}
                    {r.submission.late && <span className="tw-chip tw-chip--red">{translate("Late")}</span>}
                    {extChip(r.student.id)}
                  </span>
                  <span className="tw-srow__file">
                    <span className="tw-filechip">
                      <span className="tw-filechip__icon">{file ? <Paperclip aria-hidden="true" /> : <FileText aria-hidden="true" />}</span>
                      <span className="tw-ell">{file ? file.name : translate("Text answer")}</span>
                      {file && <span className="tw-filechip__size">{formatFileSize(file.sizeKb)}</span>}
                      {r.submission.attachments.length > 1 && <span className="tw-filechip__size">+{r.submission.attachments.length - 1}</span>}
                    </span>
                  </span>
                  <span className="tw-srow__act fg-act">
                    {extButton(r.student.id, name)}
                    {st === 'graded' && (
                      <button type="button" className="tw-score" onClick={() => setOpenId(r.submission.id)} aria-label={`Score ${r.submission.score} of ${assignment.maxScore}, ${name}. Open`}>
                        <Check aria-hidden="true" />{r.submission.score}<small>/{assignment.maxScore}</small>
                      </button>
                    )}
                    {st === 'returned' && (
                      <button type="button" className="tw-btn tw-btn--secondary" onClick={() => setOpenId(r.submission.id)} aria-label={`Returned for revision, ${name}. Open`}>
                        <Undo2 aria-hidden="true" />{translate("Returned")}
                      </button>
                    )}
                    {st === 'submitted' && (
                      <button type="button" className="tw-btn tw-btn--primary" onClick={() => setOpenId(r.submission.id)} aria-label={`Grade ${name}`}>
                        <Pencil aria-hidden="true" />{translate("Grade")}
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}

      </section>

      <Modal open={!!openRow} onClose={closeModal} size="lg" title={translate("Submission")}>
        {openRow && (
          <div className="tw-modal-body">
            <GradingPanel key={openRow.submission.id} row={openRow} onPublished={onPublished} />
          </div>
        )}
      </Modal>

      <Modal
        open={!!ext}
        onClose={closeExt}
        title={translate("Extend deadline")}
        description={extUser ? `${fullName(extUser)} only. Class deadline: ${shortDateTime(assignment.dueDate)}.` : undefined}
        footer={
          <>
            {extCurrent && <Button variant="secondary" icon={<Trash2 />} onClick={removeExt}>{translate("Remove extension")}</Button>}
            <Button variant="secondary" onClick={closeExt}>{translate("Cancel")}</Button>
            <Button icon={<Check />} onClick={saveExt}>{translate("Save")}</Button>
          </>
        }
      >
        {ext && (
          <div className="fg-extform">
            {extCurrent && <p className="fg-muted">{translate("Currently extended to")} {shortDateTime(extCurrent)}.</p>}
            <Input label={translate("New deadline")} type="datetime-local" required value={ext.value} min={assignment.dueDate} onChange={(e) => setExt({ ...ext, value: e.target.value, error: '' })} error={ext.error} />
          </div>
        )}
      </Modal>
    </div>
  );
}
