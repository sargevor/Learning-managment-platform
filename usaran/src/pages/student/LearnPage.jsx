import { useLanguage } from '../../i18n/LanguageProvider';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, Award, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Clock, Download, FileArchive, FileQuestion, FileText, Layers,
  Link2, Megaphone, MessageCircle, Paperclip, Pencil, Play, RotateCcw, Send, TrendingUp, Trophy, Video,
} from 'lucide-react';

import { allLessons, categoryName, getCourse } from '../../data/courses';
import { getLessonContent } from '../../data/lessonContent';
import { fullName, getUser } from '../../data/users';
import { useToast } from '../../context/ToastContext';
import { ShellTitle } from '../../components/layout/AppShell';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Avatar, EmptyState } from '../../components/ui/Misc';
import { Chip, Meter, Ring } from '../../components/ui/Visual';
import { cx, formatDate, formatDateTime, percent } from '../../lib/format';
import {
  addPost, announcements, certificateFor, courseProgress, courseSettings, enrolledCourses, getNote, lessonCompletion, lessonPosts, lessonRule, lessonTarget,
  markLessonComplete, recordVideoProgress, remainingSteps, setNote, useLms, videoWatchedPercent,
} from '../../lib/lms';
import { CATEGORY_ICONS, SCENES } from '../../lib/visual';

const TYPE_ICON = {
  video: Video,
  text: FileText,
  resource: Paperclip,
  assignment: ClipboardList,
  quiz: FileQuestion,
};
const TYPE_LABEL = {
  video: 'Video',
  text: 'Reading',
  resource: 'Resource',
  assignment: 'Task',
  quiz: 'Quiz',
};
const RULE_TEXT = {
  video: 'Completes when you watch 90%',
  quiz: 'Completes when you pass the quiz',
  assignment: 'Completes when you hand in the task',
};
const STEP_ICON = {
  watch: Video,
  read: FileText,
  quiz: FileQuestion,
  assignment: ClipboardList,
  unlinked: AlertTriangle,
};

/** CC0 sample clip used when a lesson has no video of its own. */
const SAMPLE_VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
/** Largest forward step between two timeupdate events that still counts as watching (a bigger one is a seek). */
const MAX_STEP_S = 1.5;
/** Send watched seconds to the store once this many are waiting (also on pause, end and leaving). */
const FLUSH_EVERY = 3;
const STEPS_SHOWN = 4;

export function LearnPage() {
  const { t: translate } = useLanguage();
  useLms();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const course = getCourse(id);
  const enrollment = enrolledCourses().find((e) => e.course.id === id)?.enrollment;
  const toast = useToast();
  const paramTab = params.get('tab');
  const [tab, setTab] = useState(paramTab ?? 'overview');

  const lessons = useMemo(() => (course ? allLessons(course) : []), [course]);
  const currentId = params.get('lesson') ?? enrollment?.lastLessonId ?? lessons[0]?.id;
  const index = Math.max(0, lessons.findIndex((l) => l.id === currentId));
  const current = lessons[index];
  const [openModules, setOpenModules] = useState(() => new Set(current ? [current.moduleId] : []));

  // A link with ?tab=qa (e.g. from a notification) opens the Q&A tab, also while the page is open.
  useEffect(() => {
    if (paramTab) setTab(paramTab);
  }, [paramTab, currentId]);

  useEffect(() => {
    if (current) setOpenModules((s) => new Set(s).add(current.moduleId));
    if (paramTab === 'qa') document.getElementById('lesson-tabs')?.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  }, [current, paramTab]);

  if (!course || !enrollment || !current) {
    return (
      <>
        <ShellTitle title={translate("Course")} />
        <div className="sl-card">
          <EmptyState title={translate("Course unavailable")} action={<ButtonLink to="/student/courses" icon={<ChevronLeft />}>{translate("My courses")}</ButtonLink>} />
        </div>
      </>
    );
  }

  const prog = courseProgress(course.id);
  const doneSet = new Set(prog.completedIds);
  const isDone = (lid) => doneSet.has(lid);
  const moduleIndex = course.modules.findIndex((m) => m.id === current.moduleId);
  const module = course.modules[moduleIndex];
  const content = getLessonContent(course, module, current);
  const go = (lid) => setParams({ lesson: lid });
  const prev = lessons[index - 1];
  const next = lessons[index + 1];
  const currentDone = isDone(current.id);
  const rule = lessonRule(current);
  const target = rule === 'quiz' || rule === 'assignment' ? lessonTarget(current) : undefined;
  const discussions = courseSettings(course.id).discussions;
  const teacher = fullName(getUser(course.teacherId));
  const CatIcon = CATEGORY_ICONS[course.category];
  const TypeIcon = TYPE_ICON[current.type];
  const toggleManual = () => {
    markLessonComplete(current.id, !currentDone);
    if (!currentDone) toast.success('Lesson done', next ? 'Continue with the next lesson when you are ready.' : 'That was the last lesson.');
  };

  const toggleModule = (mid) =>
    setOpenModules((s) => {
      const n = new Set(s);
      if (n.has(mid)) n.delete(mid);
      else n.add(mid);
      return n;
    });

  const posts = discussions ? lessonPosts(current.id) : [];
  const tabs = [
    { key: 'overview', label: 'Overview', icon: FileText },
    { key: 'resources', label: 'Resources', icon: Paperclip, count: content.resources.length },
    { key: 'notes', label: 'Notes', icon: Pencil },
    ...(discussions ? [{ key: 'qa', label: 'Q&A', icon: MessageCircle, count: posts.length }] : []),
  ];
  const activeTab = tabs.some((t) => t.key === tab) ? tab : 'overview';

  return (
    <>
      <ShellTitle
        title={course.title}
        meta={
          <>
            <CatIcon aria-hidden="true" />
            <b>{translate(categoryName(course.category))}</b>
            <span className="sl-dot" aria-hidden="true" />
            <Avatar name={teacher} size={20} />
            {teacher}
          </>
        }
      />

      <section className="sl-learn">
        {/* Player column */}
        <div className="sl-learn__main">
          {current.type === 'video' ? (
            <>
              <div className="sl-player fl-player">
                <LessonVideo key={current.id} lesson={current} />
                <Chip tone="glass" className="sl-player__module fl-player__module" icon={<Layers />}>
                  {translate("Module")} {moduleIndex + 1} · {module.title}
                </Chip>
              </div>
              <WatchMeter lessonId={current.id} done={currentDone} />
            </>
          ) : (
            <div className="sl-player sl-player--short">
              <img src={course.image} alt="" />
              <span className="sl-player__scrim" aria-hidden="true" />
              <Chip tone="glass" className="sl-player__module" icon={<Layers />}>
                {translate("Module")} {moduleIndex + 1} · {module.title}
              </Chip>
              <span className="sl-player__center">
                <span className="sl-player__type" aria-hidden="true"><TypeIcon /></span>
                {rule === 'assignment' &&
                  (target ? (
                    <ButtonLink to={`/student/assignments/${target.item.id}`} variant="secondary" icon={<ClipboardList />}>{translate("Open task")}</ButtonLink>
                  ) : (
                    <span className="fl-unlinked">{translate("No assignment linked")}</span>
                  ))}
                {rule === 'quiz' &&
                  (target ? (
                    <ButtonLink to={`/student/quizzes/${target.item.id}`} variant="secondary" icon={<Play />}>{translate("Start quiz")}</ButtonLink>
                  ) : (
                    <span className="fl-unlinked">{translate("No quiz linked")}</span>
                  ))}
              </span>
            </div>
          )}

          {/* Lesson head */}
          <div className="sl-card sl-lesson-head">
            <div className="sl-lesson-head__text">
              <span className="sl-lesson-head__chips">
                <Chip tone="blue" icon={<TypeIcon />}>{translate(TYPE_LABEL[current.type])}</Chip>
                <Chip icon={<Clock />}>{current.durationMin} {translate("min")}</Chip>
              </span>
              <h2>{current.title}</h2>
            </div>
            <nav aria-label={translate("Lesson navigation")} className="sl-lesson-head__nav">
              <Button variant="secondary" icon={<ChevronLeft />} onClick={() => prev && go(prev.id)} disabled={!prev}>{translate("Previous")}</Button>
              {rule === 'manual' ? (
                <Button
                  variant={currentDone ? 'secondary' : 'primary'}
                  icon={<Check />}
                  onClick={toggleManual}
                  aria-pressed={currentDone}
                  title={currentDone ? translate("Click to mark as not done") : undefined}
                >
                  {currentDone ? translate("Done") : translate("Mark complete")}
                </Button>
              ) : currentDone ? (
                <span className="fl-rule is-done"><Check aria-hidden="true" />{translate("Done")}</span>
              ) : (
                <span className="fl-rule">{translate(RULE_TEXT[rule])}</span>
              )}
              {next ? (
                <Button variant="secondary" iconRight={<ChevronRight />} onClick={() => go(next.id)}>{translate("Next")}</Button>
              ) : (
                <ButtonLink to="/student/progress" variant="secondary" icon={<TrendingUp />}>{translate("Progress")}</ButtonLink>
              )}
            </nav>
          </div>

          {/* Tabs */}
          <div className="sl-card sl-ltabs" id="lesson-tabs">
            <div role="tablist" aria-label={translate("Lesson")} className="sl-ltabs__list">
              {tabs.map((t) => (
                <button key={t.key} type="button" role="tab" aria-selected={activeTab === t.key} className="sl-ltabs__tab" onClick={() => setTab(t.key)}>
                  <t.icon aria-hidden="true" />
                  {translate(t.label)}
                  {t.count !== undefined && <span className="sl-ltabs__count">{t.count}</span>}
                </button>
              ))}
            </div>

            <div role="tabpanel" className="sl-ltabs__panel">
              {activeTab === 'overview' && (
                <article className="sl-article">
                  <p>{content.intro}</p>
                  {content.sections.map((s) => (
                    <section key={s.heading}>
                      <h3>{s.heading}</h3>
                      {s.paragraphs.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                      {s.code && (
                        <pre className="sl-code">
                          <code>{s.code}</code>
                        </pre>
                      )}
                    </section>
                  ))}
                  <ul className="sl-keypoints" aria-label={translate("Key points")}>
                    {content.keyPoints.map((k) => (
                      <li key={k}>
                        <span className="sl-keypoints__check" aria-hidden="true"><Check /></span>
                        {k}
                      </li>
                    ))}
                  </ul>
                </article>
              )}

              {activeTab === 'resources' && (
                <div className="sl-files">
                  {content.resources.map((r) => {
                    const Icon = r.kind === 'zip' ? FileArchive : r.kind === 'link' ? Link2 : FileText;
                    const isLink = r.kind === 'link';
                    return (
                      <div key={r.name} className="sl-file">
                        <span className="sl-file__icon" aria-hidden="true"><Icon /></span>
                        <span className="sl-file__name">{r.name}</span>
                        <Chip>{isLink ? translate("Link") : r.size}</Chip>
                        <button
                          type="button"
                          className="sl-icon-btn"
                          aria-label={isLink ? `Open ${r.name}` : `Download ${r.name}`}
                          onClick={() => toast.info(isLink ? 'External link' : 'Download', 'Not available in the demo.')}
                        >
                          {isLink ? <ArrowRight /> : <Download />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'notes' && (
                <div className="sl-notes">
                  <label htmlFor="lesson-notes" className="sr-only">{translate("Notes for")} {current.title}</label>
                  <textarea
                    id="lesson-notes"
                    className="textarea"
                    rows={6}
                    placeholder={translate("Key ideas, questions…")}
                    value={getNote(current.id)}
                    onChange={(e) => setNote(current.id, e.target.value)}
                  />
                  <p className="fl-hint">{translate("Saved as you type, for this lesson only.")}</p>
                </div>
              )}

              {activeTab === 'qa' && <LessonQa key={current.id} lesson={current} courseId={course.id} posts={posts} />}
            </div>
          </div>
        </div>

        {/* Curriculum column */}
        <aside aria-label={translate("Course curriculum")} className="sl-learn__side">
          <div className="sl-card sl-learn-progress">
            <Ring value={prog.percent} size={92} thickness={11} label={translate("Course progress")} />
            <div>
              <div className="sl-learn-progress__value">
                {prog.done}
                <small> / {prog.total}</small>
              </div>
              <div className="sl-learn-progress__label">{translate("lessons done")}</div>
            </div>
          </div>

          <FinishCard courseId={course.id} />
          <AnnouncementsCard courseId={course.id} />

          <div className="sl-card sl-modules">
            <h2>{translate("Modules")}</h2>
            <div className="sl-modules__list">
              {course.modules.map((m, mi) => {
                const open = openModules.has(m.id);
                const mDone = m.lessons.filter((l) => isDone(l.id)).length;
                const allDone = mDone === m.lessons.length;
                return (
                  <div key={m.id} className={cx('sl-module', open && 'is-open')}>
                    <button type="button" className="sl-module__head" aria-expanded={open} onClick={() => toggleModule(m.id)}>
                      <span className={cx('sl-module__num', allDone && 'is-done')}>{allDone ? <Check aria-label={translate("Module done")} /> : mi + 1}</span>
                      <span className="sl-module__text">
                        <span className="sl-module__title">{m.title}</span>
                        <span className="sl-module__meter">
                          <Meter value={percent(mDone, m.lessons.length)} height={6} label={`${m.title} progress`} />
                          <span>{mDone}/{m.lessons.length}</span>
                        </span>
                      </span>
                      {open ? <ChevronDown aria-hidden="true" className="sl-module__chev" /> : <ChevronRight aria-hidden="true" className="sl-module__chev" />}
                    </button>
                    {open && (
                      <div className="sl-module__lessons">
                        {m.lessons.map((l) => {
                          const LIcon = TYPE_ICON[l.type];
                          const isCurrent = l.id === current.id;
                          const done = isDone(l.id);
                          return (
                            <Link
                              key={l.id}
                              to={`?lesson=${l.id}`}
                              className={cx('sl-lesson', isCurrent && 'is-current')}
                              aria-current={isCurrent ? 'step' : undefined}
                            >
                              <span className="sl-lesson__type" aria-hidden="true"><LIcon /></span>
                              <span className="sl-lesson__title">{l.title}</span>
                              <span className="sl-lesson__dur">{l.durationMin} {translate("min")}</span>
                              {done ? (
                                <span className="sl-lesson__state sl-lesson__state--done" role="img" aria-label={translate("Done")}><Check /></span>
                              ) : isCurrent ? (
                                <span className="sl-lesson__state sl-lesson__state--play" role="img" aria-label={translate("Current lesson")}><Play /></span>
                              ) : (
                                <span className="sl-lesson__state sl-lesson__state--todo" aria-hidden="true" />
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}

/**
 * Real HTML5 player. Only seconds that were actually played count: a jump of
 * more than MAX_STEP_S between two timeupdate events is a seek and is skipped.
 * Watched seconds are sent to the store in small batches.
 */
function LessonVideo({ lesson }) {
  const { t: translate } = useLanguage();
  const ref = useRef(null);
  const last = useRef(0);
  const pending = useRef(new Set());
  const duration = useRef(0);
  const [error, setError] = useState(false);

  const flush = useCallback(() => {
    if (!pending.current.size || !duration.current) return;
    const seconds = [...pending.current];
    pending.current = new Set();
    recordVideoProgress(lesson.id, seconds, duration.current);
  }, [lesson.id]);

  // Save what is left when the lesson changes or the page closes.
  useEffect(() => () => flush(), [flush]);

  const onMeta = () => {
    const d = ref.current?.duration;
    if (Number.isFinite(d) && d > 0) duration.current = d;
    setError(false);
  };

  const onTime = () => {
    const v = ref.current;
    if (!v) return;
    const t = v.currentTime;
    const step = t - last.current;
    if (!v.seeking && step >= 0 && step <= MAX_STEP_S) {
      for (let s = Math.floor(last.current); s <= Math.floor(t); s++) pending.current.add(s);
      if (pending.current.size >= FLUSH_EVERY) flush();
    }
    last.current = t;
  };

  const onSeeked = () => {
    last.current = ref.current?.currentTime ?? 0;
  };

  const retry = () => {
    setError(false);
    ref.current?.load();
  };

  return (
    <>
      <video
        ref={ref}
        className="fl-video"
        src={lesson.url || SAMPLE_VIDEO}
        poster={SCENES.video}
        controls
        preload="metadata"
        playsInline
        onLoadedMetadata={onMeta}
        onDurationChange={onMeta}
        onTimeUpdate={onTime}
        onSeeked={onSeeked}
        onPause={flush}
        onEnded={flush}
        onError={() => setError(true)}
      >
        {translate("Your browser cannot play this video.")}
      </video>
      {error && (
        <div className="fl-video-error" role="alert">
          <AlertTriangle aria-hidden="true" />
          <p>{translate("The video could not be loaded. Check your connection and try again.")}</p>
          <Button variant="secondary" icon={<RotateCcw />} onClick={retry}>{translate("Retry")}</Button>
        </div>
      )}
    </>
  );
}

function WatchMeter({ lessonId, done }) {
  const { t: translate } = useLanguage();
  const watched = videoWatchedPercent(lessonId);
  return (
    <div className="fl-watch" aria-live="polite">
      <span className="fl-watch__label">
        {translate("Watched")} <b>{watched}%</b>
      </span>
      <span className="fl-watch__bar">
        <Meter value={watched} height={6} label={translate("Share of the video watched")} />
        <i className="fl-watch__mark" style={{ left: '90%' }} aria-hidden="true" />
      </span>
      {done ? (
        <span className="fl-watch__done"><Check aria-hidden="true" />{translate("Completed")}</span>
      ) : (
        <span className="fl-watch__goal">{translate("Completes at 90%")}</span>
      )}
    </div>
  );
}

function LessonQa({ lesson, courseId, posts }) {
  const { t: translate } = useLanguage();
  const [text, setText] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    addPost({ lessonId: lesson.id, courseId, text });
    setText('');
  };

  return (
    <div className="ft-convo fl-qa">
      <form className="ft-convo__form" onSubmit={submit}>
        <label htmlFor="qa-text" className="sr-only">{translate("Ask a question about this lesson")}</label>
        <textarea id="qa-text" className="textarea" rows={3} placeholder={translate("Ask a question about this lesson…")} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="ft-convo__actions">
          <Button type="submit" icon={<Send />} disabled={!text.trim()}>{translate("Post question")}</Button>
        </div>
      </form>

      {posts.length === 0 ? (
        <p className="ft-convo__empty">{translate("No questions yet. Be the first to ask.")}</p>
      ) : (
        <ul className="fl-qa__list">
          {posts.map((p) => (
            <li key={p.id} className="fl-qa__item">
              <QaMessage authorId={p.authorId} time={p.time} text={p.text} />
              {p.replies.length > 0 && (
                <ul className="fl-qa__replies" aria-label={translate("Answers")}>
                  {p.replies.map((r) => (
                    <li key={r.id}>
                      <QaMessage authorId={r.authorId} time={r.time} text={r.text} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QaMessage({ authorId, time, text }) {
  const { language, t: translate } = useLanguage();
  const user = getUser(authorId);
  const name = user ? fullName(user) : 'Unknown';
  const isTeacher = user?.role === 'teacher';
  return (
    <div className={cx('ft-msg', isTeacher && 'ft-msg--teacher')}>
      <Avatar name={name} size={30} />
      <div className="ft-msg__body">
        <div className="ft-msg__meta">
          <b>{name}</b>
          {isTeacher && <span>{translate("Teacher")}</span>}
          <span>{formatDateTime(time, language)}</span>
        </div>
        <p>{text}</p>
      </div>
    </div>
  );
}

function FinishCard({ courseId }) {
  const { language, t: translate } = useLanguage();
  const [showAll, setShowAll] = useState(false);
  const steps = remainingSteps(courseId);
  const cert = certificateFor(courseId);

  if (steps.length === 0) {
    return (
      <div className="sl-card fl-finish is-complete">
        <span className="fl-finish__icon" aria-hidden="true"><Trophy /></span>
        <div className="fl-finish__text">
          <h2>{translate("Course complete")}</h2>
          {cert.completedAt && <p>{translate("Finished on")} {formatDate(cert.completedAt, true, language)}</p>}
        </div>
        {cert.complete && cert.enabled && (
          <ButtonLink to={`/student/courses/${courseId}/certificate`} icon={<Award />} block>{translate("View certificate")}</ButtonLink>
        )}
      </div>
    );
  }

  const shown = showAll ? steps : steps.slice(0, STEPS_SHOWN);
  return (
    <div className="sl-card fl-finish">
      <h2>{translate("To finish this course")}</h2>
      <p className="fl-finish__sub">{translate("Remaining steps: {count}", { count: steps.length })}</p>
      <ul className="fl-steps">
        {shown.map((s) => {
          const Icon = STEP_ICON[s.action] ?? FileText;
          return (
            <li key={s.lesson.id}>
              <Link to={s.to} className={cx('fl-step', s.action === 'unlinked' && 'is-warn')}>
                <span className="fl-step__icon" aria-hidden="true"><Icon /></span>
                <span className="fl-step__text">{translate(s.message, s.values)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {steps.length > STEPS_SHOWN && (
        <button type="button" className="fl-linkbtn" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
          {showAll ? translate("Show fewer") : translate("Show all {count}", { count: steps.length })}
        </button>
      )}
    </div>
  );
}

function AnnouncementsCard({ courseId }) {
  const { language, t: translate } = useLanguage();
  const [open, setOpen] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const list = announcements(courseId);
  const shown = showAll ? list : list.slice(0, 2);

  return (
    <div className="sl-card fl-ann">
      <button type="button" className="fl-ann__head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Megaphone aria-hidden="true" />
        <h2>{translate("Announcements")}</h2>
        <span className="sl-ltabs__count">{list.length}</span>
        {open ? <ChevronDown aria-hidden="true" className="fl-ann__chev" /> : <ChevronRight aria-hidden="true" className="fl-ann__chev" />}
      </button>
      {open &&
        (list.length === 0 ? (
          <p className="fl-ann__empty">{translate("No announcements yet.")}</p>
        ) : (
          <>
            <ul className="fl-ann__list">
              {shown.map((a) => (
                <li key={a.id} className="fl-ann__item">
                  <div className="fl-ann__meta">
                    <b>{a.title}</b>
                    <time dateTime={a.time}>{formatDateTime(a.time, language)}</time>
                  </div>
                  <p>{a.text}</p>
                </li>
              ))}
            </ul>
            {list.length > 2 && (
              <button type="button" className="fl-linkbtn" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
                {showAll ? translate("Show fewer") : `Show all ${list.length}`}
              </button>
            )}
          </>
        ))}
    </div>
  );
}
