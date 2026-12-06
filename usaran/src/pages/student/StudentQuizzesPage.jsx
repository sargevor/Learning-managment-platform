import { useLanguage } from '../../i18n/LanguageProvider';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CalendarX, CircleCheck, CircleX, Clock, Eye, FileCheck, FileQuestionMark, Hourglass, Layers, ListChecks, Lock, Play, RotateCcw, Timer, Trophy } from 'lucide-react';

import { attemptsLeft, nowStamp, studentQuizzes, useLms } from '../../lib/lms';
import { categoryName } from '../../data/courses';
import { ShellTitle } from '../../components/layout/AppShell';
import { EmptyState, Tabs } from '../../components/ui/Misc';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Ring } from '../../components/ui/Visual';
import { CATEGORY_ICONS } from '../../lib/visual';
import { average, cx, daysUntil, formatShortDate } from '../../lib/format';

/** Short category labels for the photo chip. */
const SHORT_CAT = {
  ai: 'AI',
  data: 'Data',
  science: 'Science',
  business: 'Business',
};

export function StudentQuizzesPage() {
  const { t: translate } = useLanguage();
  useLms();
  const all = studentQuizzes();
  const [filter, setFilter] = useState('all');
  const list = all.filter((q) => filter === 'all' || q.state === filter);
  const taken = all.filter((q) => q.bestPercent !== undefined);
  const count = (s) => all.filter((q) => q.state === s).length;

  return (
    <>
      <ShellTitle
        title={translate("Quizzes")}
        meta={
          <>
            <Trophy aria-hidden="true" />
            <b>{translate("Average: {score}%", { score: average(taken.map((q) => q.bestPercent)) })}</b>
            <span className="sr-dot" aria-hidden="true" />
            {taken.length}/{all.length} {translate("done")}
          </>
        }
      />

      <div className="sr-tabs-row">
        <Tabs
          label={translate("Quiz status")}
          value={filter}
          onChange={setFilter}
          items={[
            { key: 'all', label: translate("All"), count: all.length, icon: <Layers /> },
            {
              key: 'available',
              label: translate("Available"),
              count: count('available'),
              icon: <Play />,
            },
            {
              key: 'passed',
              label: translate("Passed"),
              count: count('passed'),
              icon: <CircleCheck />,
            },
            {
              key: 'failed',
              label: translate("Not passed"),
              count: count('failed'),
              icon: <CircleX />,
            },
            {
              key: 'pending',
              label: translate("Pending grading"),
              count: count('pending'),
              icon: <Hourglass />,
            },
            {
              key: 'closed',
              label: translate("Closed"),
              count: count('closed'),
              icon: <CalendarX />,
            },
            {
              key: 'locked',
              label: translate("Locked"),
              count: count('locked'),
              icon: <Lock />,
            },
          ]}
        />
      </div>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState icon={<FileQuestionMark size={24} />} title={translate("No quizzes here")} />
        </div>
      ) : (
        <section aria-label={translate("Quizzes")} className="sr-quiz-grid">
          {list.map((q) => (
            <QuizTile key={q.quiz.id} q={q} />
          ))}
        </section>
      )}
    </>
  );
}

function QuizTile({ q }) {
  const { language, t: translate } = useLanguage();
  const { quiz, course, attempts, bestPercent, state } = q;
  const tried = attempts.length > 0;
  const done = bestPercent !== undefined;
  const pending = state === 'pending';
  const locked = state === 'locked';
  const closed = nowStamp() > quiz.dueDate;
  const left = attemptsLeft(quiz);
  const canRetake = tried && left > 0 && !closed;
  const days = daysUntil(quiz.dueDate);
  const urgent = !tried && !locked && !closed && days <= 2;
  const CatIcon = CATEGORY_ICONS[course?.category] ?? FileQuestionMark;
  const quizUrl = `/student/quizzes/${quiz.id}`;
  const resultsUrl = `${quizUrl}/results`;
  const lastDate = tried ? attempts[attempts.length - 1].completedAt : quiz.dueDate;

  return (
    <article className="sr-qcard v-lift">
      <div className="sr-qcard__media">
        {course?.image && <img src={course.image} alt="" className={cx((locked || (closed && !tried)) && 'is-locked')} />}
        <span className="sr-qcard__cat">
          <CatIcon aria-hidden="true" />
          {translate(SHORT_CAT[course?.category] ?? categoryName(course?.category))}
        </span>
        <span className={cx('sr-qcard__icon', locked || (closed && !tried) ? 'is-locked' : tried ? 'is-done' : 'is-open')} aria-hidden="true">
          {locked ? <Lock /> : closed && !tried ? <CalendarX /> : pending ? <Hourglass /> : tried ? <FileCheck /> : <FileQuestionMark />}
        </span>
        {done && (
          <Link to={resultsUrl} className="sr-qcard__ring" aria-label={`Best score ${bestPercent}%, see results`}>
            <Ring value={bestPercent} size={54} thickness={6} label={translate("Best score")} />
          </Link>
        )}
        {pending && (
          <Link to={resultsUrl} className="fq-tile-pending">
            <Hourglass aria-hidden="true" />
            {translate("Pending grading")}
          </Link>
        )}
      </div>
      <div className="sr-qcard__body">
        <div className="sr-qcard__title">
          <h2>{quiz.title}</h2>
          <div className="sr-ellipsis sr-muted">{course?.title}</div>
        </div>
        <div className="sr-chips">
          <span className="sr-chip">
            <ListChecks aria-hidden="true" />
            {quiz.questions.length} {translate("questions")}
          </span>
          <span className="sr-chip">
            <Timer aria-hidden="true" />
            {quiz.timeLimitMin} {translate("min")}
          </span>
          <span className="sr-chip" title={`${attempts.length} of ${quiz.attemptsAllowed} attempts used`}>
            <RotateCcw aria-hidden="true" />
            {attempts.length}/{quiz.attemptsAllowed}
            <span className="sr-chip__sub">· {left} {translate("left")}</span>
          </span>
        </div>
        <div className="sr-qcard__foot">
          <span className={cx('sr-chip', 'sr-chip--lg', tried ? 'sr-chip--blue' : urgent || closed ? 'sr-chip--red' : '')}>
            {tried ? <CircleCheck aria-hidden="true" /> : urgent ? <Clock aria-hidden="true" /> : <Calendar aria-hidden="true" />}
            {tried ? formatShortDate(lastDate, language) : closed ? `Closed ${formatShortDate(quiz.dueDate, language)}` : `Due ${formatShortDate(quiz.dueDate, language)}`}
            {!tried && !closed && <span className="sr-chip__sub">· {days < 0 ? translate("late") : `${days} d`}</span>}
          </span>
          {locked ? (
            <Button variant="secondary" disabled icon={<Lock />}>
              {translate("Locked")}
            </Button>
          ) : !tried ? (
            closed ? (
              <Button variant="secondary" disabled icon={<CalendarX />}>
                {translate("Closed")}
              </Button>
            ) : (
              <ButtonLink to={quizUrl} variant="primary" icon={<Play />}>
                {translate("Start")}
              </ButtonLink>
            )
          ) : canRetake ? (
            <span className="fq-tile-actions">
              <ButtonLink to={resultsUrl} variant="secondary" icon={<Eye />} iconOnly aria-label={translate("Results")} title={translate("Results")} />
              <ButtonLink to={quizUrl} variant="secondary" icon={<RotateCcw />}>
                {translate("Retake")}
              </ButtonLink>
            </span>
          ) : (
            <ButtonLink to={resultsUrl} variant="secondary" icon={<Eye />}>
              {translate("Results")}
            </ButtonLink>
          )}
        </div>
      </div>
    </article>
  );
}
