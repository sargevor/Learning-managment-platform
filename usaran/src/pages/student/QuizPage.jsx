import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlignLeft, ArrowLeft, Bookmark, Calendar, Check, ChevronRight, CircleCheck, CircleDot, Clock, Eye, Hash, Info, ListChecks, Lock, Play, RotateCcw, Send, Star, Target, Timer, ToggleLeft, TriangleAlert, Type, Undo2 } from 'lucide-react';
import {
  DEMO_STUDENT_ID,
  QUESTION_KINDS,
  attemptsFor,
  attemptsLeft as attemptsLeftFor,
  getQuiz,
  isChoiceKind,
  nowStamp,
  quizMaxScore,
  quizState,
  recordAttempt,
  studentCourseIds,
  useLms,
} from '../../lib/lms';
import { sessionGet, sessionSet } from '../../lib/store';
import { getCourse } from '../../data/courses';
import { useToast } from '../../context/ToastContext';
import { ShellTitle } from '../../components/layout/AppShell';
import { Button, ButtonLink } from '../../components/ui/Button';
import { EmptyState, Notice } from '../../components/ui/Misc';
import { ConfirmDialog } from '../../components/ui/Overlay';
import { CATEGORY_ICONS } from '../../lib/visual';
import { cx, formatShortDate } from '../../lib/format';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const KIND_ICONS = { single: CircleDot, multiple: ListChecks, truefalse: ToggleLeft, short: Type, long: AlignLeft, numeric: Hash };

const kindLabel = (kind) => QUESTION_KINDS.find((k) => k.key === kind)?.label ?? kind;

/** Questions in the order the student sees them (shuffled order first, then anything added later). */
function orderedQuestions(quiz, order) {
  if (!order?.length) return quiz.questions;
  const byId = new Map(quiz.questions.map((q) => [q.id, q]));
  const list = order.map((id) => byId.get(id)).filter(Boolean);
  return [...list, ...quiz.questions.filter((q) => !order.includes(q.id))];
}

/** A question counts as answered when its answer is not empty. */
const hasAnswer = (given) => (given ?? []).some((v) => String(v).trim() !== '');

function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const draftKey = (quizId) => `quizDraft:${DEMO_STUDENT_ID}:${quizId}`;

export function QuizPage() {
  const { id } = useParams();
  // A fresh runner per quiz, so state never leaks between quizzes.
  return <QuizRunner key={id} id={id} />;
}

function QuizRunner({ id }) {
  const { language, t: translate } = useLanguage();
  useLms();
  const quiz = getQuiz(id);
  const navigate = useNavigate();
  const toast = useToast();
  const key = draftKey(id);

  // Restore the draft once (the initializer is pure, so StrictMode's double call is harmless).
  const [initial] = useState(() => {
    const d = sessionGet(key);
    return d && d.phase && d.phase !== 'intro' && d.endsAt ? d : undefined;
  });
  const [phase, setPhase] = useState(initial?.phase ?? 'intro');
  const [current, setCurrent] = useState(initial?.current ?? 0);
  /* How far the student has moved through the quiz. Questions before it can only be reopened if flagged. */
  const [furthest, setFurthest] = useState(initial?.furthest ?? initial?.current ?? 0);
  const [answers, setAnswers] = useState(initial?.answers ?? {});
  const [flagged, setFlagged] = useState(() => new Set(initial?.flagged ?? []));
  const [order, setOrder] = useState(initial?.order);
  const [endsAt, setEndsAt] = useState(initial?.endsAt ?? 0);
  const [startedAt, setStartedAt] = useState(initial?.startedAt ?? 0);
  const [restored, setRestored] = useState(Boolean(initial));
  const [now, setNow] = useState(() => Date.now());
  const [confirm, setConfirm] = useState(false);
  const submitted = useRef(false);

  const available = Boolean(quiz && quiz.status === 'published' && studentCourseIds().includes(quiz.courseId));
  const running = available && phase !== 'intro';

  function finish(timedOut = false) {
    if (submitted.current || !quiz) return;
    submitted.current = true;
    sessionSet(key, undefined);
    if (attemptsLeftFor(quiz) === 0) {
      // Already counted elsewhere (e.g. another tab); never record more than allowed.
      navigate(`/student/quizzes/${quiz.id}/results`, { replace: true });
      return;
    }
    const end = Math.min(Date.now(), endsAt || Date.now());
    const durationMin = Math.max(1, Math.round((end - (startedAt || end)) / 60000));
    const attempt = recordAttempt({ quizId: quiz.id, answers, order, durationMin, timedOut });
    if (timedOut) toast.warning('Time is up', 'Your quiz was submitted automatically.');
    navigate(`/student/quizzes/${quiz.id}/results?attempt=${attempt.id}`, { replace: true });
  }

  // Auto-save the draft for this tab.
  useEffect(() => {
    if (!running || submitted.current) return;
    sessionSet(key, { answers, flagged: [...flagged], current, furthest, order, endsAt, startedAt, phase });
  }, [running, key, answers, flagged, current, furthest, order, endsAt, startedAt, phase]);

  // Clock tick while the quiz is running.
  useEffect(() => {
    if (!running) return undefined;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [running]);

  // Time out (also right after restoring an expired draft). The ref guards against double submits.
  useEffect(() => {
    if (running && endsAt && now >= endsAt) finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, endsAt, now]);

  if (!available) {
    return (
      <>
        <ShellTitle title={translate("Quiz")} />
        <div className="card">
          <EmptyState title={translate("Quiz unavailable")} action={<ButtonLink to="/student/quizzes" icon={<ArrowLeft />}>{translate("Quizzes")}</ButtonLink>} />
        </div>
      </>
    );
  }

  const course = getCourse(quiz.courseId);
  const CatIcon = CATEGORY_ICONS[course?.category] ?? ListChecks;
  const prev = attemptsFor(quiz.id);
  const left = attemptsLeftFor(quiz);
  const state = quizState(quiz);
  const closed = nowStamp() > quiz.dueDate;
  const locked = state === 'locked';
  const blocked = quiz.questions.length === 0 ? 'empty' : left === 0 ? 'no-attempts' : closed ? 'closed' : locked ? 'locked' : null;

  const questions = orderedQuestions(quiz, order);
  const total = questions.length;
  const q = questions[Math.min(current, total - 1)];
  const isAnswered = (qid) => hasAnswer(answers[qid]);
  const answeredCount = questions.filter((x) => isAnswered(x.id)).length;
  const secondsLeft = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const attemptNo = Math.min(prev.length + 1, quiz.attemptsAllowed);
  /* A question the student has moved past is closed for good unless it was flagged. */
  const isLocked = (i) => i < furthest && !flagged.has(questions[i]?.id);
  const revisiting = current < furthest;

  /** Move on to the next question; the one being left is closed unless flagged. */
  const goNext = () => {
    const n = current + 1;
    setCurrent(n);
    setFurthest((f) => Math.max(f, n));
  };

  /** After the last question, every question has been passed: go to the review list. */
  const toReview = () => {
    setFurthest(total);
    setPhase('review');
  };

  const openFlagged = (i) => {
    if (isLocked(i)) return;
    setCurrent(i);
    setPhase('taking');
  };

  function start() {
    if (blocked) return;
    const t = Date.now();
    submitted.current = false;
    setOrder(quiz.shuffle ? shuffled(quiz.questions.map((x) => x.id)) : undefined);
    setAnswers({});
    setFlagged(new Set());
    setCurrent(0);
    setFurthest(0);
    setStartedAt(t);
    setEndsAt(t + quiz.timeLimitMin * 60000);
    setNow(t);
    setRestored(false);
    setPhase('taking');
  }

  const select = (optionId) => {
    setAnswers((a) => {
      const cur = a[q.id] ?? [];
      const next = q.kind === 'multiple' ? (cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId]) : [optionId];
      return { ...a, [q.id]: next };
    });
  };

  const setText = (text) => setAnswers((a) => ({ ...a, [q.id]: text === '' ? [] : [text] }));

  const toggleFlag = () =>
    setFlagged((s) => {
      const n = new Set(s);
      if (n.has(q.id)) n.delete(q.id);
      else n.add(q.id);
      return n;
    });

  const title = (
    <ShellTitle
      title={quiz.title}
      meta={
        <>
          <CatIcon aria-hidden="true" />
          <b>{course?.title}</b>
          <span className="sr-dot" aria-hidden="true" />
          {translate("Attempt {current} of {total}", { current: attemptNo, total: quiz.attemptsAllowed })}
        </>
      }
    />
  );

  const back = (
    <Link to="/student/quizzes" className="sr-back">
      <ArrowLeft aria-hidden="true" />
      {translate("Quizzes")}
    </Link>
  );

  /* ---------- Intro ---------- */
  if (phase === 'intro') {
    const facts = [
      { icon: <Timer />, label: `${quiz.timeLimitMin} min` },
      { icon: <Star />, label: `${quizMaxScore(quiz)} points` },
      { icon: <Target />, label: `Pass ${quiz.passPercent}%` },
      { icon: <RotateCcw />, label: `${prev.length}/${quiz.attemptsAllowed} attempts` },
      { icon: <Calendar />, label: `Due ${formatShortDate(quiz.dueDate, language)}` },
    ];
    const blockedText = {
      'no-attempts': translate("You have used all {count} attempts.", { count: quiz.attemptsAllowed }),
      closed: translate("This quiz closed on {date}.", { date: formatShortDate(quiz.dueDate, language) }),
      locked: translate("Start the course to unlock this quiz."),
      empty: translate("This quiz has no questions yet."),
    }[blocked];
    return (
      <>
        {title}
        <div className="sr-narrow">
          {back}
          <section className="sr-hero" aria-label={translate("Quiz")}>
            {course?.image && <img src={course.image} alt="" className="sr-hero__img" />}
            <div className="sr-hero__scrim" aria-hidden="true" />
            <div className="sr-hero__inner">
              <span className="sr-hero__badge" aria-hidden="true"><Play /></span>
              <div className="sr-hero__text">
                <h2 className="sr-hero__title">{total} {translate("questions")}</h2>
                <div className="sr-hero__facts">
                  {facts.map((f) => (
                    <span key={f.label} className="sr-glass-chip">{f.icon}{f.label}</span>
                  ))}
                </div>
                <div className="sr-hero__actions">
                  <button type="button" className="sr-btn-white" disabled={Boolean(blocked)} onClick={start}>
                    {blocked ? <Lock aria-hidden="true" /> : prev.length ? <RotateCcw aria-hidden="true" /> : <Play aria-hidden="true" />}
                    {prev.length ? translate("Retake") : translate("Start")}
                  </button>
                  {prev.length > 0 && (
                    <Link to={`/student/quizzes/${quiz.id}/results`} className="sr-btn-ghost">
                      <Eye aria-hidden="true" />
                      {translate("Results")}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </section>

          {blocked ? (
            <Notice tone="warning" className="fq-notice">{blockedText}</Notice>
          ) : prev.length > 0 ? (
            <Notice className="fq-notice">{translate("Attempts left: {count}", { count: left })}</Notice>
          ) : null}

          <section className="sr-card" aria-labelledby="rules-title">
            <h2 id="rules-title" className="sr-h2">{translate("Rules")}</h2>
            <ul className="sr-rules">
              {(quiz.instructions ?? []).map((i, n) => (
                <li key={i}>
                  <span className="sr-rules__n" aria-hidden="true">{n + 1}</span>
                  <span>{i}</span>
                </li>
              ))}
              {quiz.shuffle && (
                <li>
                  <span className="sr-rules__n" aria-hidden="true">{(quiz.instructions ?? []).length + 1}</span>
                  <span>{translate("Questions appear in a new order on each attempt.")}</span>
                </li>
              )}
            </ul>
          </section>
        </div>
      </>
    );
  }

  /* ---------- Navigator (taking + review) ---------- */
  const navigator = (
    <div className="sr-navbar">
      <nav aria-label={translate("Questions")} className="sr-dots">
        {questions.map((x, i) => {
          const answered = isAnswered(x.id);
          const isCurrent = phase === 'taking' && i === current;
          /* Only flagged questions can be reopened, and only once the student reached the end. */
          const canOpen = !isCurrent && furthest >= total && !isLocked(i);
          return (
            <button
              key={x.id}
              type="button"
              className={cx('sr-qdot', answered && 'is-answered', isCurrent && 'is-current', !canOpen && !isCurrent && 'is-closed')}
              disabled={!canOpen && !isCurrent}
              onClick={() => openFlagged(i)}
              aria-label={`Question ${i + 1}${answered ? ', answered' : ''}${flagged.has(x.id) ? ', flagged' : ''}`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              {i + 1}
              {flagged.has(x.id) && <span className="sr-qdot__flag" aria-hidden="true"><Bookmark /></span>}
            </button>
          );
        })}
        <span className="sr-dots__count">{answeredCount}/{total}</span>
      </nav>
      <span className={cx('sr-timer', secondsLeft < 60 && 'is-low')} role="timer" aria-live="off" aria-label={`Time left ${mm}:${ss}`}>
        <Clock aria-hidden="true" />
        {mm}:{ss}
      </span>
    </div>
  );

  const KindIcon = KIND_ICONS[q.kind] ?? CircleCheck;
  const given = answers[q.id] ?? [];
  const text = given[0] ?? '';

  let input;
  if (isChoiceKind(q.kind)) {
    const multi = q.kind === 'multiple';
    input = (
      <div className="sr-options" role={multi ? 'group' : 'radiogroup'} aria-labelledby="q-title">
        {(q.options ?? []).map((o, i) => {
          const selected = given.includes(o.id);
          return (
            <label key={o.id} className={cx('sr-option', selected && 'is-selected')}>
              <input type={multi ? 'checkbox' : 'radio'} name={q.id} checked={selected} onChange={() => select(o.id)} />
              <span className="sr-option__key">{LETTERS[i]}</span>
              <span className="sr-option__text">{q.kind === "truefalse" ? translate(o.text) : o.text}</span>
              {selected && <span className="sr-option__check" aria-hidden="true"><Check /></span>}
            </label>
          );
        })}
      </div>
    );
  } else if (q.kind === 'long') {
    input = (
      <div className="fq-field">
        <textarea
          className="textarea fq-textarea"
          aria-labelledby="q-title"
          aria-describedby="q-count"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={translate("Write your answer")}
        />
        <div className="fq-field__foot">
          <span className="fq-hint"><AlignLeft aria-hidden="true" />{translate("Graded by your teacher")}</span>
          <span id="q-count" className="fq-count">{text.length} {translate("characters")}</span>
        </div>
      </div>
    );
  } else if (q.kind === 'numeric') {
    input = (
      <div className="fq-field">
        <input
          className="input fq-input fq-input--num"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-labelledby="q-title"
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            if (/^-?\d*([.,]\d*)?$/.test(v)) setText(v);
          }}
          placeholder="0"
        />
      </div>
    );
  } else {
    input = (
      <div className="fq-field">
        <input
          className="input fq-input"
          type="text"
          autoComplete="off"
          aria-labelledby="q-title"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={translate("Your answer")}
        />
        {q.kind === 'short' && !(q.accepted ?? []).some((a) => a.trim()) && (
          <div className="fq-field__foot">
            <span className="fq-hint">{translate("Graded by your teacher")}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      {title}
      <div className="sr-narrow">
        {back}
        {restored && (
          <Notice tone="success" className="fq-notice">{translate("Restored your answers.")}</Notice>
        )}
        {navigator}

        {phase === 'taking' ? (
          <section className="sr-qcard-big" aria-labelledby="q-title">
            <div className="sr-qhead">
              <span className="sr-qnum">{current + 1}</span>
              <span className="sr-qof">of {total}</span>
              <span className="sr-chip sr-chip--lg">
                <KindIcon aria-hidden="true" />
                {kindLabel(q.kind)}
              </span>
              <span className="sr-chip sr-chip--lg"><Star aria-hidden="true" />{q.points} {Number(q.points) === 1 ? translate("point") : translate("points")}</span>
              <span className="sr-grow" />
              <Button variant={flagged.has(q.id) ? 'primary' : 'secondary'} icon={<Bookmark />} aria-pressed={flagged.has(q.id)} onClick={toggleFlag}>
                {flagged.has(q.id) ? translate("Flagged") : translate("Flag")}
              </Button>
            </div>

            <h2 id="q-title" className="sr-qtext">{q.text}</h2>

            {input}

            <div className="sr-qfoot">
              {revisiting ? (
                <span className="fq-hint fq-flag-hint"><Bookmark aria-hidden="true" />{translate("Unflag this question to lock your answer.")}</span>
              ) : (
                <span className="fq-hint fq-flag-hint"><Info aria-hidden="true" />{translate("You can't go back. Flag a question to answer it again at the end.")}</span>
              )}
              <div className="sr-qfoot__right">
                {revisiting ? (
                  <Button variant="primary" icon={<Undo2 />} onClick={() => setPhase('review')}>{translate("Back to review")}</Button>
                ) : current < total - 1 ? (
                  <Button variant="primary" iconRight={<ChevronRight />} onClick={goNext}>{translate("Next")}</Button>
                ) : (
                  <Button variant="primary" icon={<Send />} onClick={toReview}>{translate("Finish")}</Button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <section className="sr-qcard-big" aria-labelledby="review-title">
            <div className="sr-qhead">
              <h2 id="review-title" className="sr-h2">{translate("Review")}</h2>
              <span className="sr-grow" />
              {answeredCount < total ? (
                <span className="sr-chip sr-chip--lg sr-chip--red"><TriangleAlert aria-hidden="true" />{total - answeredCount} {translate("unanswered")}</span>
              ) : (
                <span className="sr-chip sr-chip--lg sr-chip--blue"><CircleCheck aria-hidden="true" />{translate("All answered")}</span>
              )}
            </div>
            <div className="sr-review">
              {questions.map((x, i) => {
                const g = answers[x.id] ?? [];
                const answered = hasAnswer(g);
                const locked = isLocked(i);
                return (
                  <button
                    key={x.id}
                    type="button"
                    className={cx('sr-review__row', locked && 'is-locked')}
                    disabled={locked}
                    title={locked ? translate("Only flagged questions can be changed") : undefined}
                    onClick={() => openFlagged(i)}
                  >
                    <span className={cx('sr-num', answered ? 'sr-num--navy' : 'sr-num--red')}>{i + 1}</span>
                    <span className="sr-review__q">{x.text}</span>
                    {flagged.has(x.id) ? <Bookmark className="sr-review__flag" aria-label={translate("Flagged")} /> : <Lock className="sr-review__lock" aria-label={translate("Locked")} />}
                    {!answered ? (
                      <span className="sr-chip sr-chip--red">{translate("Empty")}</span>
                    ) : isChoiceKind(x.kind) ? (
                      <span className="sr-letters">
                        {g.map((v) => (
                          <span key={v} className="sr-letter">{LETTERS[(x.options ?? []).findIndex((o) => o.id === v)] ?? '?'}</span>
                        ))}
                      </span>
                    ) : (
                      <span className="fq-review-text" title={g[0]}>{g[0]}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="sr-qfoot">
              <span className="fq-hint fq-flag-hint">
                <Bookmark aria-hidden="true" />
                {flagged.size > 0 ? translate("Open a flagged question to change its answer.") : translate("No flagged questions.")}
              </span>
              <Button variant="primary" icon={<Send />} onClick={() => setConfirm(true)}>{translate("Submit")}</Button>
            </div>
          </section>
        )}
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => finish(false)}
        tone="warning"
        title={translate("Submit quiz?")}
        text={translate("Answered: {done}/{total}. Answers can't be changed after submitting.", { done: answeredCount, total })}
        confirmLabel={translate("Submit")}
      />
    </>
  );
}
