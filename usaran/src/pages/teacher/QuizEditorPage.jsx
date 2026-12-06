import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlignLeft, ArrowDown, ArrowLeft, ArrowUp, BookmarkPlus, BookOpen, Calendar, ChartColumn, Check, CircleAlert, CircleCheck, ClipboardCheck, Copy, Eye,
  FileText, GripVertical, Hash, Info, Library, ListChecks, Lock, Minus, Plus, RotateCcw, Save, Send, Shuffle, SlidersHorizontal, Target, TextCursorInput, Timer,
  ToggleLeft, Trash2, Type, Users, X,
} from 'lucide-react';

import {
  addToBank, allAttempts, attemptScore, deleteQuiz, getAttempt, getQuiz, isChoiceKind, isManualQuestion, questionBank, questionResult, quizMaxScore,
  QUESTION_KINDS, removeFromBank, saveQuiz, setManualGrade, useLms, teacherCourseIds,
} from '../../lib/lms';
import { quizResultSummary, getTeacherCourses } from '../../data/teacherView';
import { fullName, getUser } from '../../data/users';
import { useToast } from '../../context/ToastContext';
import { CourseIcon, courseShort, shortDateTime } from '../../components/course/GradingPanel';
import { Conversation } from '../../components/course/Conversation';
import { ShellTitle } from '../../components/layout/AppShell';
import { BarChart, ChartCard } from '../../components/charts/Charts';
import { ButtonLink } from '../../components/ui/Button';
import { Avatar, EmptyState } from '../../components/ui/Misc';
import { ConfirmDialog, Modal } from '../../components/ui/Overlay';
import { StatusBadge } from '../../components/ui/Badge';
import { StatCard } from '../../components/ui/StatCard';
import { cx } from '../../lib/format';
import { SelectMenu } from '../../components/ui/SelectMenu';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

let uid = 0;
const newId = (p) => `${p}-${Date.now().toString(36)}-${(uid++).toString(36)}`;

const KIND_ICON = { single: CircleCheck, multiple: ListChecks, truefalse: ToggleLeft, short: TextCursorInput, long: AlignLeft, numeric: Hash };
const kindLabel = (k) => QUESTION_KINDS.find((x) => x.key === k)?.label ?? k;

function KindIcon({ kind, ...rest }) {
  const I = KIND_ICON[kind] ?? CircleCheck;
  return <I aria-hidden="true" {...rest} />;
}

const blankOptions = (n = 3) => Array.from({ length: n }, () => ({ id: newId('o'), text: '' }));
const trueFalseOptions = () => [{ id: newId('o'), text: 'True' }, { id: newId('o'), text: 'False' }];

function blankQuestion(kind = 'single') {
  return convertKind({ id: newId('q'), kind: 'single', text: '', points: 1, options: blankOptions(), correct: [] }, kind);
}

/** Rebuild a question in the shape `kind` needs, keeping the common fields. */
function convertKind(q, kind) {
  const base = { id: q.id, kind, text: q.text ?? '', points: q.points ?? 1 };
  if (q.explanation) base.explanation = q.explanation;
  if (kind === 'single' || kind === 'multiple') {
    const options = isChoiceKind(q.kind) && q.kind !== 'truefalse' && q.options?.length ? q.options : blankOptions();
    const correct = (q.options === options ? q.correct ?? [] : []);
    return { ...base, options, correct: kind === 'single' ? correct.slice(0, 1) : correct };
  }
  if (kind === 'truefalse') {
    if (q.kind === 'truefalse' && q.options?.length === 2) return { ...base, options: q.options, correct: (q.correct ?? []).slice(0, 1) };
    return { ...base, options: trueFalseOptions(), correct: [] };
  }
  if (kind === 'short') return { ...base, accepted: q.accepted?.length ? q.accepted : [''] };
  if (kind === 'numeric') return { ...base, answer: q.answer ?? '', tolerance: q.tolerance ?? 0 };
  return { ...base, guidance: q.guidance ?? '' };
}

/** A copy with fresh question and option ids (duplicate, insert from bank). */
function cloneQuestion(q) {
  const { bankId, courseId, ...rest } = structuredClone(q);
  const copy = { ...rest, id: newId('q') };
  if (Array.isArray(q.options)) {
    copy.options = q.options.map((o) => ({ id: newId('o'), text: o.text }));
    copy.correct = (q.correct ?? []).map((c) => copy.options[q.options.findIndex((o) => o.id === c)]?.id).filter(Boolean);
  }
  return copy;
}

/** The shape stored by saveQuiz: no blank options or accepted answers, numbers as numbers. */
function cleanQuestion(q) {
  const out = { ...q, points: Number(q.points) || 1 };
  if (isChoiceKind(q.kind)) {
    out.options = q.options.filter((o) => o.text.trim());
    out.correct = (q.correct ?? []).filter((c) => out.options.some((o) => o.id === c));
  }
  if (q.kind === 'short') out.accepted = (q.accepted ?? []).map((a) => a.trim()).filter(Boolean);
  if (q.kind === 'numeric') {
    out.answer = Number(String(q.answer).replace(',', '.'));
    out.tolerance = Math.abs(Number(String(q.tolerance).replace(',', '.')) || 0);
  }
  if (q.kind === 'long' && !q.guidance?.trim()) delete out.guidance;
  if (!q.explanation?.trim()) delete out.explanation;
  return out;
}

function questionProblems(q) {
  const p = [];
  if (!q.text.trim()) p.push('question text is empty');
  if (isChoiceKind(q.kind)) {
    const filled = q.options.filter((o) => o.text.trim());
    if (filled.length < 2) p.push('fill in at least 2 options');
    if (!(q.correct ?? []).some((c) => filled.some((o) => o.id === c))) p.push('mark the correct answer');
  }
  if (q.kind === 'numeric') {
    if (String(q.answer).trim() === '' || !Number.isFinite(Number(String(q.answer).replace(',', '.')))) p.push('enter the correct number');
    if (!Number.isFinite(Number(String(q.tolerance).replace(',', '.')))) p.push('tolerance must be a number');
  }
  return p;
}

function normalizeQuiz(q) {
  return { reveal: 'deadline', shuffle: false, ...q, questions: q.questions.map((x) => convertKind(x, x.kind ?? 'single')).map((x, i) => ({ ...q.questions[i], ...x })) };
}

function blankQuiz() {
  return {
    id: 'new',
    courseId: getTeacherCourses()[0].id,
    title: '',
    description: '',
    instructions: ['The timer cannot be paused once you start the quiz.'],
    timeLimitMin: 15,
    attemptsAllowed: 2,
    passPercent: 70,
    dueDate: '2026-10-31T23:59',
    status: 'draft',
    reveal: 'deadline',
    shuffle: false,
    questions: [blankQuestion()],
  };
}

function initialTab(v) {
  return v === 'preview' || v === 'results' ? v : 'questions';
}

function Stepper({ label, value, min, max, unit, onChange }) {
  return (
    <span className="tw-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}><Minus aria-hidden="true" /></button>
      <span className="tw-stepper__val">{value}{unit && <small> {unit}</small>}</span>
      <button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}><Plus aria-hidden="true" /></button>
    </span>
  );
}

/* Remount per quiz id, so saving a new quiz (new → q-local-…) loads the stored copy. */
export function QuizEditorPage() {
  const { id } = useParams();
  return <QuizEditor key={id} id={id} />;
}

function QuizEditor({ id }) {
  const { t: translate } = useLanguage();
  useLms();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const source = id === 'new' ? undefined : getQuiz(id);
  const [quiz, setQuiz] = useState(() => (source ? normalizeQuiz(structuredClone(source)) : blankQuiz()));
  const [tab, setTabState] = useState(initialTab(params.get('tab')));
  const [active, setActive] = useState(quiz.questions[0]?.id);
  const [problems, setProblems] = useState([]);
  const [toDelete, setToDelete] = useState(null);
  const [confirmDeleteQuiz, setConfirmDeleteQuiz] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);

  if (id !== 'new' && (!source || !teacherCourseIds().includes(source.courseId))) {
    return <div className="tw-card"><EmptyState title={translate("Quiz not found")} action={<ButtonLink to="/teacher/quizzes" icon={<ArrowLeft />}>{translate("Quizzes")}</ButtonLink>} /></div>;
  }

  const setTab = (t) => {
    setTabState(t);
    setParams(t === 'questions' ? {} : { tab: t }, { replace: true });
  };
  const patch = (p) => setQuiz((q) => ({ ...q, ...p }));
  const patchQ = (qid, p) => setQuiz((q) => ({ ...q, questions: q.questions.map((x) => (x.id === qid ? { ...x, ...p } : x)) }));
  const setKind = (qid, kind) => setQuiz((q) => ({ ...q, questions: q.questions.map((x) => (x.id === qid ? convertKind(x, kind) : x)) }));
  const moveQ = (i, d) =>
    setQuiz((q) => {
      const list = [...q.questions];
      const j = i + d;
      if (j < 0 || j >= list.length) return q;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...q, questions: list };
    });
  const insertAfter = (copy, index) => {
    setQuiz((s) => ({ ...s, questions: [...s.questions.slice(0, index + 1), copy, ...s.questions.slice(index + 1)] }));
    setActive(copy.id);
  };
  const addQuestion = () => {
    const q = blankQuestion();
    setQuiz((s) => ({ ...s, questions: [...s.questions, q] }));
    setActive(q.id);
  };

  const validate = () => {
    const p = [];
    if (quiz.title.trim().length < 3) p.push('Add a quiz title (Settings)');
    if (quiz.questions.length === 0) p.push('Add at least one question');
    quiz.questions.forEach((x, i) => questionProblems(x).forEach((m) => p.push(`Q${i + 1}: ${m}`)));
    return p;
  };

  const save = (publish) => {
    const p = validate();
    setProblems(p);
    if (p.length) {
      toast.warning('Quiz is not ready', `${p.length} issues to fix.`);
      return;
    }
    const clean = { ...quiz, title: quiz.title.trim(), instructions: quiz.instructions.filter((r) => r.trim()), questions: quiz.questions.map(cleanQuestion) };
    if (clean.passEnabled) clean.attemptsAllowed = 1; // a passing score allows a single attempt
    if (publish) clean.status = 'published';
    const savedId = saveQuiz(clean);
    toast.success(publish ? 'Quiz published' : 'Quiz saved', 'Saved in this browser.');
    if (id === 'new') navigate(`/teacher/quizzes/${savedId}/edit`, { replace: true });
    else setQuiz(normalizeQuiz(structuredClone({ ...clean, id: savedId })));
  };

  const saveToBank = (q) => {
    if (questionProblems(q).length) {
      toast.warning('Question is not ready', 'Fix it before saving it to the bank.');
      return;
    }
    addToBank(cleanQuestion(q), quiz.courseId);
    toast.success('Saved to bank', courseShort(quiz.courseId));
  };

  const aIndex = Math.max(0, quiz.questions.findIndex((x) => x.id === active));
  const aq = quiz.questions[aIndex];
  const canDeleteQuiz = id.startsWith('q-local');

  return (
    <div className="tw-page">
      <ShellTitle
        title={quiz.title || (id === 'new' ? translate("New quiz") : translate("Untitled quiz"))}
        meta={
          <>
            <span className="tw-metachip"><CourseIcon id={quiz.courseId} size={15} />{courseShort(quiz.courseId)}</span>
            <ListChecks aria-hidden="true" />
            <b>{quiz.questions.length} {quiz.questions.length === 1 ? translate("question") : translate("questions")}</b>
            <span className="tw-dot" aria-hidden="true" />
            {quizMaxScore(quiz)} {translate("pts")}
            <StatusBadge status={quiz.status} />
          </>
        }
      />

      <Link to="/teacher/quizzes" className="tw-back"><ArrowLeft aria-hidden="true" />{translate("Quizzes")}</Link>

      {problems.length > 0 && (
        <div className="tw-problems" role="alert">
          <b><CircleAlert aria-hidden="true" />{translate("Fix before saving")}</b>
          <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}

      <section className="tw-card tw-edbar" aria-label={translate("Quiz actions")}>
        <div className="tw-edbar__tabs" role="tablist" aria-label={translate("View")}>
          <button type="button" role="tab" aria-selected={tab === 'questions'} onClick={() => setTab('questions')}><ListChecks aria-hidden="true" />{translate("Questions")}</button>
          <button type="button" role="tab" aria-selected={tab === 'results'} onClick={() => setTab('results')}><ChartColumn aria-hidden="true" />{translate("Results")}</button>
        </div>
        {canDeleteQuiz && (
          <button type="button" className="tw-iconbtn" aria-label={translate("Delete quiz")} title={translate("Delete quiz")} onClick={() => setConfirmDeleteQuiz(true)}><Trash2 aria-hidden="true" /></button>
        )}
        <button type="button" className="tw-btn tw-btn--secondary" aria-pressed={tab === 'preview'} onClick={() => setTab(tab === 'preview' ? 'questions' : 'preview')}>
          <Eye aria-hidden="true" />{translate("Preview")}
        </button>
        <button type="button" className="tw-btn tw-btn--secondary" onClick={() => save(false)}><Save aria-hidden="true" />{translate("Save")}</button>
        {quiz.status !== 'published' && (
          <button type="button" className="tw-btn tw-btn--primary" onClick={() => save(true)}><Send aria-hidden="true" />{translate("Publish")}</button>
        )}
      </section>

      {tab === 'questions' && (
        <div className="tw-editor">
          <section className="tw-editor__list" aria-label={translate("Questions")}>
            {quiz.questions.length > 0 && (
              <ol className="tw-qlist">
                {quiz.questions.map((q, i) => {
                  const on = aq?.id === q.id;
                  const bad = questionProblems(q).length > 0;
                  return (
                    <li key={q.id}>
                      <button type="button" className={cx('tw-qcard', on && 'is-active')} aria-current={on ? 'true' : undefined} aria-label={`Question ${i + 1}, ${kindLabel(q.kind)}${bad ? ', needs fixing' : ''}`} onClick={() => setActive(q.id)}>
                        <GripVertical className="tw-qcard__grip" aria-hidden="true" />
                        <span className="tw-qcard__n">{i + 1}</span>
                        <span className="tw-qcard__text">{q.text || <span className="tw-muted">{translate("Empty question")}</span>}</span>
                        {bad ? <CircleAlert className="tw-qcard__warn" aria-hidden="true" /> : <KindIcon kind={q.kind} className="tw-qcard__type" />}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
            <button type="button" className="tw-dashed" onClick={addQuestion}><Plus aria-hidden="true" />{translate("Add question")}</button>
            <button type="button" className="tw-dashed fz-bankbtn" onClick={() => setBankOpen(true)}><Library aria-hidden="true" />{translate("Add from bank")}<span className="tw-fchip__n">{questionBank(quiz.courseId).length}</span></button>
          </section>

          <section className="tw-card tw-editor__main" aria-label={aq ? `Question ${aIndex + 1}` : translate("Question")}>
            {!aq ? (
              <EmptyState title={translate("No questions yet")} action={<button type="button" className="tw-btn tw-btn--primary" onClick={addQuestion}><Plus aria-hidden="true" />{translate("Add question")}</button>} />
            ) : (
              <>
                <div className="tw-qhead">
                  <h2 className="tw-h2 tw-qhead__title"><span className="tw-numdot">{aIndex + 1}</span>{translate("Question")}</h2>
                  <SelectMenu
                    size="sm"
                    label={translate("Question type")}
                    value={aq.kind}
                    onChange={(v) => setKind(aq.id, v)}
                    icon={<KindIcon kind={aq.kind} />}
                    options={QUESTION_KINDS.map((k) => ({ value: k.key, label: translate(k.label), icon: <KindIcon kind={k.key} /> }))}
                  />
                  <Stepper label={translate("Points")} value={aq.points} min={1} max={20} unit={translate("pts")} onChange={(v) => patchQ(aq.id, { points: v })} />
                  <span className="tw-qhead__tools">
                    <button type="button" className="tw-iconbtn" aria-label={translate("Move up")} disabled={aIndex === 0} onClick={() => moveQ(aIndex, -1)}><ArrowUp aria-hidden="true" /></button>
                    <button type="button" className="tw-iconbtn" aria-label={translate("Move down")} disabled={aIndex === quiz.questions.length - 1} onClick={() => moveQ(aIndex, 1)}><ArrowDown aria-hidden="true" /></button>
                    <button type="button" className="tw-iconbtn" aria-label={translate("Duplicate")} title={translate("Duplicate")} onClick={() => insertAfter(cloneQuestion(aq), aIndex)}><Copy aria-hidden="true" /></button>
                    <button type="button" className="tw-iconbtn" aria-label={translate("Save to bank")} title={translate("Save to bank")} onClick={() => saveToBank(aq)}><BookmarkPlus aria-hidden="true" /></button>
                    <button type="button" className="tw-iconbtn" aria-label={translate("Delete question")} title={translate("Delete question")} onClick={() => setToDelete(aq.id)}><Trash2 aria-hidden="true" /></button>
                  </span>
                </div>

                <div className="tw-field">
                  <label htmlFor={`qt-${aq.id}`}>{translate("Question text")}</label>
                  <textarea id={`qt-${aq.id}`} className="tw-qtext" rows={2} value={aq.text} placeholder={translate("Type the question")} onChange={(e) => patchQ(aq.id, { text: e.target.value })} />
                </div>

                <AnswerEditor q={aq} patch={(p) => patchQ(aq.id, p)} />

                <div className="tw-field tw-field--sep">
                  <label htmlFor={`qx-${aq.id}`}><Info aria-hidden="true" />{translate("Explanation")}</label>
                  <input id={`qx-${aq.id}`} className="tw-input tw-input--soft" value={aq.explanation ?? ''} placeholder={translate("Shown to students when answers are revealed")} onChange={(e) => patchQ(aq.id, { explanation: e.target.value })} />
                </div>
              </>
            )}
          </section>

          <aside className="tw-card tw-settings" aria-label={translate("Quiz settings")}>
            <h2 className="tw-h2 tw-h2--sm"><SlidersHorizontal aria-hidden="true" className="tw-blue" />{translate("Settings")}</h2>

            <div className="tw-set tw-set--col">
              <label htmlFor="s-title"><span className="tw-ibox tw-ibox--sm"><Type aria-hidden="true" /></span>{translate("Title")}</label>
              <input id="s-title" className="tw-input" value={quiz.title} placeholder={translate("e.g. Module 2 quiz")} onChange={(e) => patch({ title: e.target.value })} />
            </div>
            <div className="tw-set tw-set--col">
              <span className="tw-set__label tw-set__label--col"><span className="tw-ibox tw-ibox--sm"><BookOpen aria-hidden="true" /></span>{translate("Course")}</span>
              <SelectMenu
                className="fz-select--block"
                label={translate("Course")}
                value={quiz.courseId}
                onChange={(v) => patch({ courseId: v })}
                options={getTeacherCourses().map((c) => ({ value: c.id, label: c.title }))}
              />
            </div>
            <div className="tw-set">
              <span className="tw-ibox tw-ibox--sm"><Timer aria-hidden="true" /></span>
              <label htmlFor="s-time" className="tw-set__label">{translate("Time limit")}</label>
              <span className="tw-unitbox">
                <input id="s-time" type="number" min={1} value={quiz.timeLimitMin} onChange={(e) => patch({ timeLimitMin: Number(e.target.value) })} />
                <span>{translate("min")}</span>
              </span>
            </div>
            <div className="tw-set">
              <span className="tw-ibox tw-ibox--sm"><RotateCcw aria-hidden="true" /></span>
              <span className="tw-set__label">{translate("Attempts")}</span>
              {quiz.passEnabled ? (
                <span className="fz-locked" title={translate("Only 1 attempt while a passing score is set")}><Lock aria-hidden="true" />1</span>
              ) : (
                <Stepper label={translate("Attempts")} value={quiz.attemptsAllowed} min={1} max={10} onChange={(v) => patch({ attemptsAllowed: v })} />
              )}
            </div>
            <div className="tw-set">
              <span className="tw-ibox tw-ibox--sm"><Target aria-hidden="true" /></span>
              <label htmlFor="s-pass-on" className="tw-set__label">{translate("Passing score")}</label>
              <input
                id="s-pass-on"
                type="checkbox"
                className="fz-switch"
                checked={!!quiz.passEnabled}
                onChange={(e) => patch(e.target.checked ? { passEnabled: true, attemptsAllowed: 1 } : { passEnabled: false })}
              />
            </div>
            {quiz.passEnabled && (
              <div className="tw-set fz-pass">
                <label htmlFor="s-pass" className="tw-set__label">{translate("Pass mark")}</label>
                <span className="tw-unitbox">
                  <input id="s-pass" type="number" min={1} max={100} value={quiz.passPercent} onChange={(e) => patch({ passPercent: Number(e.target.value) })} />
                  <span>%</span>
                </span>
                <small className="tw-muted fz-pass__note">{translate("With a passing score, students get only 1 attempt.")}</small>
              </div>
            )}
            <div className="tw-set tw-set--col">
              <label htmlFor="s-due"><span className="tw-ibox tw-ibox--sm"><Calendar aria-hidden="true" /></span>{translate("Open until")}</label>
              <input id="s-due" className="tw-input" type="datetime-local" value={quiz.dueDate} onChange={(e) => patch({ dueDate: e.target.value })} />
            </div>
            <div className="tw-set">
              <span className="tw-ibox tw-ibox--sm"><Shuffle aria-hidden="true" /></span>
              <label htmlFor="s-shuffle" className="tw-set__label">{translate("Shuffle questions for each attempt")}</label>
              <input id="s-shuffle" type="checkbox" className="fz-switch" checked={!!quiz.shuffle} onChange={(e) => patch({ shuffle: e.target.checked })} />
            </div>
            <fieldset className="tw-set tw-set--col fz-reveal">
              <legend><span className="tw-ibox tw-ibox--sm"><Eye aria-hidden="true" /></span>{translate("Show correct answers")}</legend>
              {[
                ['deadline', 'After the deadline'],
                ['last-attempt', "After the student's last attempt"],
              ].map(([v, label]) => (
                <label key={v} className="fz-radio">
                  <input type="radio" name="s-reveal" value={v} checked={(quiz.reveal ?? 'deadline') === v} onChange={() => patch({ reveal: v })} />
                  {translate(label)}
                </label>
              ))}
              <small className="tw-muted">{translate("Scores and attempts left are shown right away.")}</small>
            </fieldset>
            <div className="tw-set tw-set--col">
              <label htmlFor="s-desc"><span className="tw-ibox tw-ibox--sm"><FileText aria-hidden="true" /></span>{translate("Description")}</label>
              <textarea id="s-desc" className="tw-input tw-input--area" rows={2} value={quiz.description} onChange={(e) => patch({ description: e.target.value })} />
            </div>
            <div className="tw-set tw-set--col">
              <label htmlFor="s-rules"><span className="tw-ibox tw-ibox--sm"><ListChecks aria-hidden="true" /></span>{translate("Rules")}</label>
              <textarea id="s-rules" className="tw-input tw-input--area" rows={3} value={quiz.instructions.join('\n')} placeholder={translate("One per line")} onChange={(e) => patch({ instructions: e.target.value.split('\n') })} />
            </div>
          </aside>
        </div>
      )}

      {tab === 'preview' && <Preview quiz={quiz} />}

      {tab === 'results' && <Results quiz={source} isNew={id === 'new'} />}

      <BankModal
        open={bankOpen}
        courseId={quiz.courseId}
        onClose={() => setBankOpen(false)}
        onInsert={(bq) => {
          insertAfter(cloneQuestion(bq), quiz.questions.length - 1);
          toast.success('Question added', 'Copied from the bank.');
        }}
      />

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          const rest = quiz.questions.filter((x) => x.id !== toDelete);
          setQuiz((q) => ({ ...q, questions: q.questions.filter((x) => x.id !== toDelete) }));
          if (active === toDelete || !active) setActive(rest[0]?.id);
        }}
        title={translate("Delete this question?")}
        text={translate("The question and its answers will be removed.")}
        confirmLabel={translate("Delete")}
      />

      <ConfirmDialog
        open={confirmDeleteQuiz}
        onClose={() => setConfirmDeleteQuiz(false)}
        onConfirm={() => {
          deleteQuiz(id);
          toast.success('Quiz deleted');
          navigate('/teacher/quizzes', { replace: true });
        }}
        title={translate("Delete this quiz?")}
        text={translate("The quiz is removed from this browser. This cannot be undone.")}
        confirmLabel={translate("Delete quiz")}
      />
    </div>
  );
}

/* ---------- Per-type answer editors ---------- */

function AnswerEditor({ q, patch }) {
  const { t: translate } = useLanguage();
  if (isChoiceKind(q.kind)) {
    const fixed = q.kind === 'truefalse';
    const noCorrect = !(q.correct ?? []).length;
    return (
      <fieldset className="tw-answers">
        <legend><CircleCheck aria-hidden="true" />{fixed ? translate("Correct answer") : translate("Answers")}{noCorrect && <span className="tw-chip tw-chip--red tw-chip--xs">{translate("Mark correct")}</span>}</legend>
        {q.options.map((o, oi) => {
          const isCorrect = q.correct.includes(o.id);
          return (
            <div key={o.id} className={cx('tw-opt', isCorrect && 'is-correct')}>
              <label className="tw-opt__pick">
                <input
                  type={q.kind === 'multiple' ? 'checkbox' : 'radio'}
                  name={`correct-${q.id}`}
                  checked={isCorrect}
                  aria-label={`${fixed ? o.text : `Option ${LETTERS[oi]}`} is correct`}
                  onChange={() => patch({ correct: q.kind !== 'multiple' ? [o.id] : isCorrect ? q.correct.filter((c) => c !== o.id) : [...q.correct, o.id] })}
                />
              </label>
              <span className="tw-opt__key">{LETTERS[oi]}</span>
              {fixed ? (
                <span className="tw-opt__label">{translate(o.text)}</span>
              ) : (
                <input className="tw-opt__text" value={o.text} placeholder={`Option ${LETTERS[oi]}`} aria-label={`Option ${LETTERS[oi]}`} onChange={(e) => patch({ options: q.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })} />
              )}
              {isCorrect && <span className="tw-pill tw-pill--blue tw-pill--sm"><Check aria-hidden="true" />{translate("Correct")}</span>}
              {!fixed && (
                <button type="button" className="tw-iconbtn" aria-label={`Remove option ${LETTERS[oi]}`} disabled={q.options.length <= 2} onClick={() => patch({ options: q.options.filter((x) => x.id !== o.id), correct: q.correct.filter((c) => c !== o.id) })}><X aria-hidden="true" /></button>
              )}
            </div>
          );
        })}
        {!fixed && (
          <button type="button" className="tw-dashed tw-dashed--pill" disabled={q.options.length >= 6} onClick={() => patch({ options: [...q.options, { id: newId('o'), text: '' }] })}><Plus aria-hidden="true" />{translate("Add option")}</button>
        )}
      </fieldset>
    );
  }

  if (q.kind === 'short') {
    const list = q.accepted ?? [];
    const manual = isManualQuestion(q);
    return (
      <fieldset className="tw-answers">
        <legend><TextCursorInput aria-hidden="true" />{translate("Accepted answers")}{manual && <span className="tw-chip tw-chip--soft tw-chip--xs"><ClipboardCheck aria-hidden="true" />{translate("Graded by you")}</span>}</legend>
        {list.map((a, i) => (
          <div key={i} className="tw-opt">
            <span className="tw-opt__key">{i + 1}</span>
            <input className="tw-opt__text" value={a} placeholder={translate("Accepted answer")} aria-label={`Accepted answer ${i + 1}`} onChange={(e) => patch({ accepted: list.map((x, j) => (j === i ? e.target.value : x)) })} />
            <button type="button" className="tw-iconbtn" aria-label={`Remove answer ${i + 1}`} onClick={() => patch({ accepted: list.filter((_, j) => j !== i) })}><X aria-hidden="true" /></button>
          </div>
        ))}
        <button type="button" className="tw-dashed tw-dashed--pill" onClick={() => patch({ accepted: [...list, ''] })}><Plus aria-hidden="true" />{translate("Add answer")}</button>
        <p className="fz-hint"><Info aria-hidden="true" />{translate("Letter case and extra spaces are ignored. Leave empty to grade by hand.")}</p>
      </fieldset>
    );
  }

  if (q.kind === 'numeric') {
    return (
      <fieldset className="tw-answers">
        <legend><Hash aria-hidden="true" />{translate("Correct number")}{questionProblems(q).some((m) => m.includes('number')) && <span className="tw-chip tw-chip--red tw-chip--xs">{translate("Required")}</span>}</legend>
        <div className="fz-numrow">
          <label className="tw-field">
            <span>{translate("Answer")}</span>
            <input className="tw-input" inputMode="decimal" value={q.answer ?? ''} placeholder={translate("e.g. 3")} onChange={(e) => patch({ answer: e.target.value })} />
          </label>
          <label className="tw-field">
            <span>{translate("Tolerance (±)")}</span>
            <input className="tw-input" inputMode="decimal" value={q.tolerance ?? 0} onChange={(e) => patch({ tolerance: e.target.value })} />
          </label>
        </div>
        <p className="fz-hint"><Info aria-hidden="true" />{translate("Answers within the tolerance count as correct.")}</p>
      </fieldset>
    );
  }

  return (
    <div className="tw-field">
      <label htmlFor={`qg-${q.id}`}><ClipboardCheck aria-hidden="true" />{translate("Grading guidance")}<span className="tw-chip tw-chip--soft tw-chip--xs">{translate("Graded by you")}</span></label>
      <textarea id={`qg-${q.id}`} className="tw-input tw-input--area" rows={3} value={q.guidance ?? ''} placeholder={translate("Optional: what a good answer includes (only you see this)")} onChange={(e) => patch({ guidance: e.target.value })} />
    </div>
  );
}

/* ---------- Preview (student view) ---------- */

function keyText(q) {
  if (q.kind === 'short') {
    const acc = (q.accepted ?? []).filter((a) => a.trim());
    return acc.length ? `Accepted: ${acc.join(', ')}` : 'Graded by you';
  }
  if (q.kind === 'numeric') return `Answer: ${q.answer}${Number(q.tolerance) ? ` (± ${q.tolerance})` : ''}`;
  if (q.kind === 'long') return q.guidance?.trim() ? `Graded by you. ${q.guidance}` : 'Graded by you';
  return '';
}

function Preview({ quiz }) {
  const { t: translate } = useLanguage();
  const [answers, setAnswers] = useState({});
  const [showKey, setShowKey] = useState(false);
  const setText = (qid, v) => setAnswers((a) => ({ ...a, [qid]: [v] }));

  return (
    <div className="tw-preview">
      <div className="tw-preview__bar">
        <span className="tw-chip tw-chip--soft"><Eye aria-hidden="true" />{translate("Student view")}</span>
        {quiz.shuffle && <span className="tw-chip tw-chip--soft"><Shuffle aria-hidden="true" />{translate("Shuffled for each attempt")}</span>}
        <div className="tw-seg" role="group" aria-label={translate("Correct answers")}>
          <button type="button" aria-pressed={!showKey} onClick={() => setShowKey(false)}>{translate("Hide answers")}</button>
          <button type="button" aria-pressed={showKey} onClick={() => setShowKey(true)}><Check aria-hidden="true" />{translate("Show answers")}</button>
        </div>
      </div>
      {quiz.questions.map((q, i) => (
        <section key={q.id} className="tw-card tw-pq" aria-label={`Question ${i + 1}`}>
          <div className="tw-pq__head">
            <span className="tw-numdot">{i + 1}</span>
            <h3>{q.text || <span className="tw-muted">{translate("Empty question")}</span>}</h3>
            <span className="tw-chip tw-chip--soft"><KindIcon kind={q.kind} />{q.points} {translate("pts")}</span>
          </div>
          {isChoiceKind(q.kind) ? (
            <div className="tw-pq__opts">
              {q.kind === 'multiple' && <small className="tw-muted">{translate("Select all that apply.")}</small>}
              {q.options.map((o, oi) => {
                const sel = (answers[q.id] ?? []).includes(o.id);
                const correct = showKey && q.correct.includes(o.id);
                return (
                  <label key={o.id} className={cx('tw-opt', 'tw-opt--pick', sel && 'is-selected', correct && 'is-correct')}>
                    <span className="tw-opt__pick">
                      <input
                        type={q.kind === 'multiple' ? 'checkbox' : 'radio'}
                        name={`pv-${q.id}`}
                        checked={sel}
                        onChange={() =>
                          setAnswers((a) => {
                            const cur = a[q.id] ?? [];
                            return { ...a, [q.id]: q.kind !== 'multiple' ? [o.id] : cur.includes(o.id) ? cur.filter((x) => x !== o.id) : [...cur, o.id] };
                          })
                        }
                      />
                    </span>
                    <span className="tw-opt__key">{LETTERS[oi]}</span>
                    <span className="tw-opt__label">{o.text || <span className="tw-muted">{translate("Empty option")}</span>}</span>
                    {correct && <span className="tw-pill tw-pill--blue tw-pill--sm"><Check aria-hidden="true" />{translate("Correct")}</span>}
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="tw-pq__opts">
              {q.kind === 'long' ? (
                <textarea className="tw-input tw-input--area fz-pv-long" rows={5} aria-label={translate("Your answer")} placeholder={translate("Write your answer")} value={answers[q.id]?.[0] ?? ''} onChange={(e) => setText(q.id, e.target.value)} />
              ) : (
                <input
                  className={cx('tw-input', q.kind === 'numeric' && 'fz-pv-num')}
                  inputMode={q.kind === 'numeric' ? 'decimal' : undefined}
                  aria-label={translate("Your answer")}
                  placeholder={q.kind === 'numeric' ? translate("Enter a number") : translate("Type your answer")}
                  value={answers[q.id]?.[0] ?? ''}
                  onChange={(e) => setText(q.id, e.target.value)}
                />
              )}
              {showKey && <p className="fz-key"><Check aria-hidden="true" />{keyText(q)}</p>}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

/* ---------- Question bank ---------- */

function BankModal({ open, courseId, onClose, onInsert }) {
  const { t: translate } = useLanguage();
  useLms();
  const [toRemove, setToRemove] = useState(null);
  const list = open ? questionBank(courseId) : [];
  return (
    <>
      <Modal open={open} onClose={onClose} title={translate("Question bank")} description={`Saved questions for ${courseShort(courseId)}. Adding inserts a copy.`} size="lg">
        {list.length === 0 ? (
          <EmptyState icon={<Library size={24} />} title={translate("The bank is empty")} text={translate("Use “Save to bank” on a question to reuse it later.")} />
        ) : (
          <ul className="fz-bank">
            {list.map((bq) => (
              <li key={bq.bankId} className="fz-bank__row">
                <span className="tw-ibox tw-ibox--sm"><KindIcon kind={bq.kind} /></span>
                <span className="fz-bank__main">
                  <span className="fz-bank__text">{bq.text}</span>
                  <span className="fz-bank__meta">{translate(kindLabel(bq.kind))} · {bq.points} {translate("pts")}</span>
                </span>
                <button type="button" className="tw-btn tw-btn--secondary" onClick={() => onInsert(bq)}><Plus aria-hidden="true" />{translate("Add")}</button>
                <button type="button" className="tw-iconbtn" aria-label={translate("Remove from bank")} title={translate("Remove from bank")} onClick={() => setToRemove(bq.bankId)}><Trash2 aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
      <ConfirmDialog
        open={!!toRemove}
        onClose={() => setToRemove(null)}
        onConfirm={() => removeFromBank(toRemove)}
        title={translate("Remove from bank?")}
        text={translate("Quizzes that already use this question keep their copy.")}
        confirmLabel={translate("Remove")}
      />
    </>
  );
}

/* ---------- Results (recorded attempts, manual grading) ---------- */

function Results({ quiz, isNew }) {
  const { t: translate } = useLanguage();
  useLms();
  const [filter, setFilter] = useState('all');
  const [reviewId, setReviewId] = useState(null);

  const rows = isNew || !quiz
    ? []
    : allAttempts()
        .filter((a) => a.quizId === quiz.id)
        .map((a) => ({ a, ...attemptScore(a) }));

  if (rows.length === 0) {
    return <div className="tw-card"><EmptyState icon={<ChartColumn size={24} />} title={translate("No results yet")} text={!isNew && quiz?.status === 'published' ? translate("Attempts appear here once students take the quiz.") : undefined} /></div>;
  }

  const summary = quizResultSummary(quiz);
  // Attempt number per student, oldest first.
  const ordinal = new Map();
  const seen = {};
  [...rows].sort((x, y) => x.a.completedAt.localeCompare(y.a.completedAt)).forEach(({ a }) => {
    seen[a.studentId] = (seen[a.studentId] ?? 0) + 1;
    ordinal.set(a.id, seen[a.studentId]);
  });
  const sorted = [...rows].sort((x, y) => (y.pending - x.pending) || y.a.completedAt.localeCompare(x.a.completedAt));
  const shown = filter === 'pending' ? sorted.filter((r) => r.pending) : sorted;

  // Share of points earned per question (pending answers excluded).
  const rates = quiz.questions.map((q) => {
    const res = rows.map((r) => questionResult(q, r.a)).filter((r) => r.state !== 'pending');
    const max = res.reduce((n, r) => n + r.max, 0);
    return max ? Math.round((res.reduce((n, r) => n + r.points, 0) / max) * 100) : 0;
  });

  const review = reviewId ? rows.find((r) => r.a.id === reviewId) : null;

  return (
    <div className="tw-results">
      <div className="tw-stats fz-stats">
        <StatCard label={translate("Attempts")} value={summary.attempts} icon={<ListChecks />} />
        <StatCard label={translate("Students")} value={summary.students} icon={<Users />} />
        <StatCard label={translate("Average")} value={summary.avg} unit="%" icon={<ChartColumn />} meta="Best attempt each" />
        <StatCard label={translate("Pass rate")} value={summary.passRate} unit="%" icon={<Target />} meta={`Pass mark ${quiz.passPercent}%`} />
        <StatCard label={translate("To grade")} value={summary.pending} icon={<ClipboardCheck />} tone={summary.pending ? 'danger' : undefined} />
      </div>
      <ChartCard title={translate("Correct by question")} subtitle={translate("Share of points earned; answers waiting for grading are left out")} demo={false}>
        <BarChart labels={quiz.questions.map((_, i) => `Q${i + 1}`)} series={[{ name: 'Correct', values: rates }]} max={100} suffix="%" ariaLabel="Correct answer rate by question" />
      </ChartCard>
      <section className="tw-card tw-attempts" aria-label={translate("Attempts")}>
        <div className="fz-attempts__head">
          <h2 className="tw-h2 tw-h2--sm">{translate("Attempts")}</h2>
          <div className="tw-seg" role="group" aria-label={translate("Show")}>
            <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{translate("All")}<span className="tw-seg__n">{rows.length}</span></button>
            <button type="button" aria-pressed={filter === 'pending'} onClick={() => setFilter('pending')}>{translate("To grade")}<span className="tw-seg__n">{summary.pending}</span></button>
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="tw-muted fz-none">{translate("Nothing to grade.")}</p>
        ) : (
          <div role="list" className="tw-srows">
            {shown.map(({ a, percent: pct, score, maxScore, pending, pendingCount }) => {
              const name = fullName(getUser(a.studentId));
              const pass = pct >= quiz.passPercent;
              return (
                <div key={a.id} role="listitem" className="tw-srow">
                  <span className="tw-srow__who">
                    <Avatar name={name} size={40} />
                    <span className="fz-who">
                      <span className="tw-ell tw-strong">{name}</span>
                      <small className="tw-muted">{translate("Attempt")} {ordinal.get(a.id)}{a.timedOut ? " " + translate("· time ran out") : ''}</small>
                    </span>
                  </span>
                  <span className="tw-srow__time">
                    <span className="tw-chip tw-chip--soft"><Calendar aria-hidden="true" />{shortDateTime(a.completedAt)}</span>
                    {a.durationMin != null && <span className="tw-chip tw-chip--soft"><Timer aria-hidden="true" />{a.durationMin} {translate("min")}</span>}
                  </span>
                  <span className="fz-arow__act">
                    {pending ? (
                      <StatusBadge status="pending" label={`Pending grading (${pendingCount})`} />
                    ) : (
                      <span className={cx('tw-score', !pass && 'tw-score--red')}>{pass ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}{pct}<small>%</small></span>
                    )}
                    <span className="fz-pts">{score}/{maxScore}</span>
                    <button type="button" className={cx('tw-btn', pending ? 'tw-btn--primary' : 'tw-btn--secondary')} onClick={() => setReviewId(a.id)}>
                      {pending ? <><ClipboardCheck aria-hidden="true" />{translate("Grade")}</> : <><Eye aria-hidden="true" />{translate("Review")}</>}
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        open={!!review}
        onClose={() => setReviewId(null)}
        size="lg"
        title={review ? `${fullName(getUser(review.a.studentId))} · Attempt ${ordinal.get(review.a.id)}` : ''}
        description={review ? `${shortDateTime(review.a.completedAt)}${review.a.durationMin != null ? ` · ${review.a.durationMin} min` : ''}` : undefined}
      >
        {review && <AttemptReview quiz={quiz} attempt={review.a} />}
      </Modal>
    </div>
  );
}

const STATE_LABEL = { correct: 'Correct', wrong: 'Wrong', blank: 'No answer', pending: 'Pending grading', graded: 'Graded' };

function AttemptReview({ quiz, attempt }) {
  const { t: translate } = useLanguage();
  useLms();
  const total = attemptScore(attempt);
  return (
    <div className="fz-review">
      <div className="fz-review__total">
        <b>{total.score}/{total.maxScore} {translate("pts")}</b>
        <span>{total.percent}%</span>
        {total.pending ? <StatusBadge status="pending" label={`Pending grading (${total.pendingCount})`} /> : <StatusBadge status={total.percent >= quiz.passPercent ? 'passed' : 'failed'} />}
      </div>
      <ol className="fz-review__list">
        {quiz.questions.map((q, i) => {
          const r = questionResult(q, attempt);
          const given = attempt.answers?.[q.id] ?? [];
          return (
            <li key={q.id} className={cx('fz-rq', `fz-rq--${r.state}`)}>
              <div className="fz-rq__head">
                <span className="tw-numdot">{i + 1}</span>
                <p className="fz-rq__text">{q.text}</p>
                <span className="fz-rq__state">{STATE_LABEL[r.state]} · {r.points}/{r.max}</span>
              </div>
              <span className="fz-rq__kind"><KindIcon kind={q.kind} />{translate(kindLabel(q.kind))}</span>
              {isChoiceKind(q.kind) ? (
                <ul className="fz-rq__opts">
                  {q.options.map((o) => {
                    const picked = given.includes(o.id);
                    const right = (q.correct ?? []).includes(o.id);
                    return (
                      <li key={o.id} className={cx(picked && 'is-picked', right && 'is-right')}>
                        {right ? <Check aria-hidden="true" /> : picked ? <X aria-hidden="true" /> : <span className="fz-rq__blank" aria-hidden="true" />}
                        {o.text}
                        {picked && <small>{translate("Student's answer")}</small>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <>
                  <div className={cx('fz-rq__answer', q.kind === 'long' && 'fz-rq__answer--long')}>{String(given[0] ?? '').trim() || <span className="tw-muted">{translate("No answer")}</span>}</div>
                  {!isManualQuestion(q) && <p className="fz-key"><Check aria-hidden="true" />{keyText(q)}</p>}
                </>
              )}
              {isManualQuestion(q) && (
                <>
                  {q.guidance && <p className="fz-hint"><Info aria-hidden="true" />{q.guidance}</p>}
                  <ManualGrade key={`${attempt.id}-${q.id}-${r.state}`} attemptId={attempt.id} q={q} result={r} />
                </>
              )}
            </li>
          );
        })}
      </ol>
      <Conversation kind="quiz" itemId={quiz.id} studentId={attempt.studentId} role="teacher" compact />
    </div>
  );
}

function ManualGrade({ attemptId, q, result }) {
  const { t: translate } = useLanguage();
  const toast = useToast();
  const max = Number(q.points) || 0;
  const [value, setValue] = useState(result.state === 'graded' ? String(result.points) : '');
  const n = Number(value);
  const valid = value.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= max;
  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    setManualGrade(attemptId, q.id, n);
    const saved = getAttempt(attemptId);
    const after = saved && attemptScore(saved);
    toast.success('Points saved', after?.pending ? `${after.pendingCount} still to grade in this attempt.` : 'All answers graded. The student now sees the final score.');
  };
  return (
    <form className="fz-grade" onSubmit={submit}>
      <label htmlFor={`mg-${attemptId}-${q.id}`}><ClipboardCheck aria-hidden="true" />{translate("Points")}</label>
      <span className="tw-unitbox">
        <input id={`mg-${attemptId}-${q.id}`} type="number" min={0} max={max} step="0.5" value={value} onChange={(e) => setValue(e.target.value)} />
        <span>/ {max}</span>
      </span>
      <button type="submit" className="tw-btn tw-btn--primary" disabled={!valid}><Check aria-hidden="true" />{result.state === 'graded' ? translate("Update") : translate("Save")}</button>
      {value.trim() !== '' && !valid && <small className="tw-error">{translate("0 to")} {max}</small>}
    </form>
  );
}
