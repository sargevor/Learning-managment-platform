import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleX, Hourglass, Lightbulb, List, Play, RotateCcw, Star, Target, Timer, X } from 'lucide-react';
import {
  QUESTION_KINDS,
  answersRevealed,
  attemptScore,
  attemptsFor,
  attemptsLeft as attemptsLeftFor,
  getQuiz,
  isChoiceKind,
  isManualQuestion,
  nowStamp,
  questionResult,
  useLms,
} from '../../lib/lms';
import { getCourse } from '../../data/courses';
import { ShellTitle } from '../../components/layout/AppShell';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState, Notice } from '../../components/ui/Misc';
import { CATEGORY_ICONS } from '../../lib/visual';
import { cx, formatDate } from '../../lib/format';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

const kindLabel = (kind) => QUESTION_KINDS.find((k) => k.key === kind)?.label ?? kind;

/** Questions in the order the student saw them in this attempt. */
function orderedQuestions(quiz, order) {
  if (!order?.length) return quiz.questions;
  const byId = new Map(quiz.questions.map((q) => [q.id, q]));
  const list = order.map((id) => byId.get(id)).filter(Boolean);
  return [...list, ...quiz.questions.filter((q) => !order.includes(q.id))];
}

/** kind: 'ok' | 'bad' | 'fix' | 'plain' (plain = the student's choice while answers are hidden). */
function AnswerChip({ k, text, kind }) {
  const { t: translate } = useLanguage();
  return (
    <span className={cx('sr-ans', kind !== 'plain' && `sr-ans--${kind}`)}>
      <span className="sr-ans__key">{k}</span>
      <span className="sr-ans__text">{text}</span>
      {kind !== 'plain' && (
        <span className="sr-ans__mark" aria-label={kind === 'bad' ? translate("Wrong") : kind === 'fix' ? translate("Correct answer") : translate("Correct")}>
          {kind === 'bad' ? <X /> : <Check />}
        </span>
      )}
    </span>
  );
}

function correctText(q) {
  if (q.kind === 'numeric') return Number(q.tolerance) ? `${q.answer} (± ${q.tolerance})` : String(q.answer);
  if (q.kind === 'short') return (q.accepted ?? []).filter((a) => a.trim()).join(' / ');
  return '';
}

const PTS = {
  correct: (r) => ({ text: `+${r.max} pt`, cls: '' }),
  wrong: (r) => ({ text: `0/${r.max} pt`, cls: 'sr-pts--red' }),
  blank: (r) => ({ text: `0/${r.max} pt`, cls: 'sr-pts--red' }),
  pending: (r) => ({ text: `–/${r.max} pt`, cls: 'fq-pts--pending' }),
  graded: (r) => ({ text: `${r.points}/${r.max} pt`, cls: r.points > 0 ? '' : 'sr-pts--red' }),
};

const NUM = { correct: 'sr-num--blue', wrong: 'sr-num--red', blank: 'sr-num--red', pending: 'fq-num--pending' };

export function QuizResultsPage() {
  const { language, t: translate } = useLanguage();
  useLms();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const [show, setShow] = useState('all');

  const quiz = getQuiz(id);
  const list = quiz ? attemptsFor(quiz.id) : [];
  const wanted = params.get('attempt');
  const attempt = list.find((a) => a.id === wanted) ?? list[list.length - 1];

  if (!quiz || !attempt) {
    return (
      <>
        <ShellTitle title={translate("Quiz results")} />
        <div className="card">
          <EmptyState
            icon={<Target size={24} />}
            title={translate("No result yet")}
            action={quiz ? <ButtonLink to={`/student/quizzes/${quiz.id}`} icon={<Play />}>{translate("Start")}</ButtonLink> : <ButtonLink to="/student/quizzes" icon={<ArrowLeft />}>{translate("Quizzes")}</ButtonLink>}
          />
        </div>
      </>
    );
  }

  const course = getCourse(quiz.courseId);
  const CatIcon = CATEGORY_ICONS[course?.category] ?? Target;
  const score = attemptScore(attempt);
  const p = score.percent;
  const passed = !score.pending && p >= quiz.passPercent;
  const reveal = answersRevealed(quiz);
  const left = attemptsLeftFor(quiz);
  const closed = nowStamp() > quiz.dueDate;
  const attemptNo = list.indexOf(attempt) + 1;

  const questions = orderedQuestions(quiz, attempt.order);
  const rows = questions.map((q, i) => ({ q, n: i + 1, r: questionResult(q, attempt) }));
  const isWrong = (r) => r.state === 'wrong' || r.state === 'blank' || (r.state === 'graded' && r.points < r.max);
  const correctCount = rows.filter(({ r }) => r.state === 'correct' || (r.state === 'graded' && r.points >= r.max)).length;
  const wrongCount = rows.filter(({ r }) => isWrong(r)).length;
  const visible = rows.filter(({ r }) => show === 'all' || isWrong(r));

  const facts = [
    { icon: <Timer />, label: `${attempt.durationMin} of ${quiz.timeLimitMin} min${attempt.timedOut ? ' · timed out' : ''}` },
    { icon: <RotateCcw />, label: `${translate("Attempt {current} of {total}", { current: attemptNo, total: quiz.attemptsAllowed })} · ${translate("Attempts left: {count}", { count: left })}` },
    { icon: <Star />, label: `${score.score}/${score.maxScore} points${score.pending ? ' so far' : ''}` },
  ];

  return (
    <>
      <ShellTitle
        title={translate("Quiz results")}
        meta={
          <>
            <CatIcon aria-hidden="true" />
            <b>{course?.title}</b>
            <span className="sr-dot" aria-hidden="true" />
            {formatDate(attempt.completedAt, true, language)}
          </>
        }
      />

      <div className="fq-results-top">
        <Link to="/student/quizzes" className="sr-back sr-back--tight">
          <ArrowLeft aria-hidden="true" />
          {translate("Quizzes")}
        </Link>
        {list.length > 1 && (
          <div className="sr-seg sr-seg--sm" role="group" aria-label={translate("Attempt")}>
            {list.map((a, i) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={a.id === attempt.id}
                onClick={() => setParams({ attempt: a.id }, { replace: true })}
              >
                {translate("Attempt")} {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      <section className="sr-hero sr-hero--result" aria-label={translate("Result")}>
        {course?.image && <img src={course.image} alt="" className="sr-hero__img" />}
        <div className="sr-hero__scrim" aria-hidden="true" />
        <div className="sr-hero__inner">
          <div className="sr-bigring" role="img" aria-label={`Score ${p}%${score.pending ? ', provisional' : ''}`} style={{ background: `conic-gradient(var(--surface) 0 ${p}%, rgba(255,255,255,.16) 0)` }}>
            <div className="sr-bigring__inner">
              <b>{p}<span>%</span></b>
              <span>{score.pending ? translate("Provisional") : `Pass ${quiz.passPercent}%`}</span>
            </div>
          </div>
          <div className="sr-hero__text">
            <div className="sr-hero__status">
              {score.pending ? (
                <span className="sr-status fq-status--pending"><Hourglass aria-hidden="true" />{translate("Pending grading")}</span>
              ) : passed ? (
                <span className="sr-status sr-status--pass"><CircleCheck aria-hidden="true" />{translate("Passed")}</span>
              ) : (
                <span className="sr-status sr-status--fail"><CircleX aria-hidden="true" />{translate("Not passed")}</span>
              )}
              <span className="sr-hero__quiz">{quiz.title}</span>
            </div>
            <div className="sr-hero__big">{translate("Correct answers: {done}/{total}", { done: correctCount, total: questions.length })}</div>
            <div className="sr-hero__facts">
              {facts.map((f) => (
                <span key={f.label} className="sr-glass-chip">{f.icon}{f.label}</span>
              ))}
            </div>
            <div className="sr-hero__actions">
              {left > 0 && !closed && (
                <Link to={`/student/quizzes/${quiz.id}`} className="sr-btn-white"><RotateCcw aria-hidden="true" />{translate("Retake")}</Link>
              )}
              <Link to="/student/quizzes" className="sr-btn-ghost"><ArrowLeft aria-hidden="true" />{translate("Back")}</Link>
            </div>
          </div>
        </div>
      </section>

      {score.pending && (
        <Notice tone="warning" className="fq-notice">
          {translate("Answers awaiting grading: {count}. The score is provisional.", { count: score.pendingCount })}
        </Notice>
      )}
      {!reveal.revealed && (
        <Notice className="fq-notice">{translate(reveal.message)}</Notice>
      )}

      <section className="sr-card" aria-labelledby="review-title">
        <div className="sr-card__head">
          <h2 id="review-title" className="sr-h2">{translate("Answer review")}</h2>
          <div className="sr-seg" role="group" aria-label={translate("Show")}>
            <button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>
              <List aria-hidden="true" />{translate("All")} <span className="sr-seg__n">{questions.length}</span>
            </button>
            <button type="button" aria-pressed={show === 'wrong'} onClick={() => setShow('wrong')}>
              <CircleX aria-hidden="true" />{translate("Wrong")} <span className="sr-seg__n">{wrongCount}</span>
            </button>
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyState compact icon={<CircleCheck size={22} />} title={translate("Nothing wrong")} />
        ) : (
          <div className="sr-arows">
            {visible.map(({ q, n, r }) => (
              <QuestionRow key={q.id} q={q} n={n} r={r} given={attempt.answers?.[q.id] ?? []} revealed={reveal.revealed} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function QuestionRow({ q, n, r, given, revealed }) {
  const { t: translate } = useLanguage();
  const ok = r.state === 'correct' || (r.state === 'graded' && r.points >= r.max);
  const numCls = r.state === 'graded' ? (r.points > 0 ? 'sr-num--blue' : 'sr-num--red') : NUM[r.state];
  const pts = (PTS[r.state] ?? PTS.wrong)(r);
  const manual = isManualQuestion(q);

  let answer;
  if (isChoiceKind(q.kind)) {
    const opts = (q.options ?? []).map((o, oi) => ({ o, k: LETTERS[oi] }));
    const chosen = opts.filter((x) => given.includes(x.o.id));
    const missed = opts.filter((x) => (q.correct ?? []).includes(x.o.id) && !given.includes(x.o.id));
    answer = (
      <>
        {chosen.length === 0 && <span className="sr-chip sr-chip--lg sr-chip--red">{translate("No answer")}</span>}
        {chosen.map(({ o, k }) => (
          <AnswerChip key={o.id} k={k} text={o.text} kind={revealed ? ((q.correct ?? []).includes(o.id) ? 'ok' : 'bad') : 'plain'} />
        ))}
        {revealed && !ok && missed.length > 0 && (
          <>
            <ArrowRight className="sr-arow__arrow" aria-hidden="true" />
            {missed.map(({ o, k }) => (
              <AnswerChip key={o.id} k={k} text={o.text} kind="fix" />
            ))}
          </>
        )}
      </>
    );
  } else {
    const text = String(given[0] ?? '').trim();
    const right = !manual && revealed && !ok ? correctText(q) : '';
    answer = (
      <>
        {text ? (
          <span className={cx('fq-answer', q.kind === 'long' && 'fq-answer--long', !manual && (ok ? 'is-ok' : 'is-bad'))}>{given[0]}</span>
        ) : (
          <span className="sr-chip sr-chip--lg sr-chip--red">{translate("No answer")}</span>
        )}
        {right && (
          <>
            <ArrowRight className="sr-arow__arrow" aria-hidden="true" />
            <AnswerChip k={<Check />} text={right} kind="fix" />
          </>
        )}
      </>
    );
  }

  return (
    <article className="sr-arow">
      <span className={cx('sr-num', numCls)}>{n}</span>
      <div className="sr-arow__main">
        <div className="fq-row-head">
          <span className="sr-chip">{kindLabel(q.kind)}</span>
          {r.state === 'pending' && <span className="sr-chip fq-chip--pending"><Hourglass aria-hidden="true" />{translate("Pending grading")}</span>}
          {r.state === 'graded' && <span className="sr-chip sr-chip--blue"><Check aria-hidden="true" />{translate("Graded by your teacher")}</span>}
          {!revealed && (r.state === 'correct' || r.state === 'wrong') && (
            <span className={cx('sr-chip', r.state === 'correct' ? 'sr-chip--blue' : 'sr-chip--red')}>
              {r.state === 'correct' ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
              {r.state === 'correct' ? translate("Right") : translate("Wrong")}
            </span>
          )}
        </div>
        <h3>{q.text}</h3>
        <div className="sr-arow__answers">{answer}</div>
        {revealed && q.explanation && (!ok || manual) && (
          <p className="sr-arow__tip"><Lightbulb aria-hidden="true" />{q.explanation}</p>
        )}
      </div>
      <span className={cx('sr-pts', pts.cls)}>{pts.text}</span>
    </article>
  );
}
