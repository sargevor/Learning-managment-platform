import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Clock, Download, Eye, FileArchive, FileText, Layers,
  Link2, ListChecks, Paperclip, Play, Undo2, Video,
} from 'lucide-react';

import { useAdminData } from '../../context/AdminData';
import { useToast } from '../../context/ToastContext';
import { courses, categoryName, difficultyLabel } from '../../data/courses';
import { getLessonContent } from '../../data/lessonContent';
import { ReviewBadge } from '../../components/admin/AdminBits';
import { ShellTitle } from '../../components/layout/AppShell';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Avatar, EmptyState } from '../../components/ui/Misc';
import { ConfirmDialog } from '../../components/ui/Overlay';
import { Chip } from '../../components/ui/Visual';
import { CATEGORY_ICONS, categoryImage } from '../../lib/visual';
import { cx } from '../../lib/format';

const TYPE_ICON = { video: Video, text: FileText, resource: Paperclip, assignment: ClipboardList, quiz: ListChecks };
const TYPE_LABEL = { video: 'Video', text: 'Reading', resource: 'Resource', assignment: 'Task', quiz: 'Quiz' };

/** CC0 sample clip, the same one students see for lessons without their own video. */
const SAMPLE_VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

/** Lesson plan used for a submitted course that has no lessons in the demo data yet. */
const LESSON_PATTERN = [
  ['Introduction to {m}', 'video', 12],
  ['{m}: key ideas', 'text', 15],
  ['{m} in practice', 'video', 18],
  ['{m}: worked example', 'resource', 10],
  ['{m}: summary', 'text', 8],
];

/**
 * The course as a student would get it. Courses already in the demo data are shown with their
 * real modules and lessons; a new submission is built from the modules, lesson and quiz counts
 * the teacher sent.
 */
function previewCourse(review) {
  const real = courses.find((c) => c.title === review.title);
  if (real) return real;
  const n = review.modules.length;
  const per = review.modules.map((_, i) => Math.floor(review.lessons / n) + (i < review.lessons % n ? 1 : 0));
  let quizzesLeft = review.quizzes;
  const modules = review.modules.map((title, mi) => {
    const count = per[mi];
    const withQuiz = quizzesLeft > 0 && count > 1 && (n - mi <= quizzesLeft || mi % 2 === 1 || mi === n - 1);
    if (withQuiz) quizzesLeft -= 1;
    const lessons = Array.from({ length: count }, (_, li) => {
      const isQuiz = withQuiz && li === count - 1;
      const [t, type, min] = isQuiz ? ['{m}: quiz', 'quiz', 15] : LESSON_PATTERN[li % LESSON_PATTERN.length];
      const extra = !isQuiz && li >= LESSON_PATTERN.length ? ` ${Math.floor(li / LESSON_PATTERN.length) + 1}` : '';
      return { id: `${review.id}-m${mi + 1}-l${li + 1}`, title: t.replace('{m}', title) + extra, type, durationMin: min, moduleId: `${review.id}-m${mi + 1}` };
    });
    return { id: `${review.id}-m${mi + 1}`, title, lessons };
  });
  return {
    id: review.id,
    title: review.title,
    category: review.category,
    difficulty: 'beginner',
    description: review.description,
    image: categoryImage(review.category),
    modules,
  };
}

export function AdminCoursePreviewPage() {
  const { language, t: translate } = useLanguage();
  const { reviewId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { reviews, decideReview } = useAdminData();
  const review = reviews.find((r) => r.id === reviewId);
  const course = useMemo(() => (review ? previewCourse(review) : null), [review]);
  const lessons = useMemo(() => (course ? course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id }))) : []), [course]);
  const currentId = params.get('lesson') ?? lessons[0]?.id;
  const index = Math.max(0, lessons.findIndex((l) => l.id === currentId));
  const current = lessons[index];
  const [openModules, setOpenModules] = useState(() => new Set(course?.modules.map((m) => m.id) ?? []));
  const [tab, setTab] = useState('overview');
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    setTab('overview');
  }, [currentId]);

  if (!review || !course || !current) {
    return (
      <>
        <ShellTitle title={translate("Course preview")} />
        <div className="card">
          <EmptyState title={translate("Course not found")} action={<ButtonLink to="/admin/courses" icon={<ArrowLeft />}>{translate("Course approval")}</ButtonLink>} />
        </div>
      </>
    );
  }

  const module = course.modules.find((m) => m.id === current.moduleId);
  const moduleIndex = course.modules.indexOf(module);
  const content = getLessonContent(course, module, current);
  const prev = lessons[index - 1];
  const next = lessons[index + 1];
  const go = (lid) => setParams({ lesson: lid });
  const CatIcon = CATEGORY_ICONS[course.category] ?? Layers;
  const TypeIcon = TYPE_ICON[current.type] ?? FileText;
  const pending = review.status === 'pending';
  const missing = review.checklist.filter((c) => !c.ok);
  const backUrl = `/admin/courses?review=${review.id}`;

  const publish = () => {
    decideReview(review.id, 'published', '');
    toast.success('Course approved', `"${review.title}" is approved. In this demo the public catalog does not change.`);
    navigate(backUrl);
  };

  const toggleModule = (mid) =>
    setOpenModules((s) => {
      const n = new Set(s);
      if (n.has(mid)) n.delete(mid);
      else n.add(mid);
      return n;
    });

  return (
    <>
      <ShellTitle
        title={course.title}
        meta={
          <>
            <CatIcon aria-hidden="true" />
            <b>{translate(categoryName(course.category))}</b>
            <span className="sl-dot" aria-hidden="true" />
            <Avatar name={review.teacher} size={20} />
            {review.teacher}
          </>
        }
      />

      {/* Review bar: what the admin is looking at, and the decision. */}
      <section className="adm-previewbar" aria-label={translate("Course review")}>
        <Link to={backUrl} className="adm-previewbar__back"><ArrowLeft aria-hidden="true" />{translate("Course approval")}</Link>
        <span className="adm-previewbar__label">
          <Eye aria-hidden="true" />
          <span><b>{translate("Student view")}</b> · {translate("This is how students will see the course.")}</span>
        </span>
        <span className="adm-previewbar__actions">
          {pending ? (
            <>
              <ButtonLink to={backUrl} variant="secondary" size="sm" icon={<Undo2 />}>{translate("Return or reject")}</ButtonLink>
              <Button variant="primary" size="sm" icon={<Check />} onClick={() => (missing.length ? setConfirming(true) : publish())}>{translate("Approve")}</Button>
            </>
          ) : (
            <ReviewBadge status={review.status} />
          )}
        </span>
      </section>

      <section className="sl-learn">
        <div className="sl-learn__main">
          {current.type === 'video' ? (
            <div className="sl-player fl-player">
              <video key={current.id} className="fl-video" src={SAMPLE_VIDEO} controls preload="metadata" playsInline>
                <track kind="captions" />
              </video>
              <Chip tone="glass" className="sl-player__module fl-player__module" icon={<Layers />}>
                {translate("Module")} {moduleIndex + 1} · {module.title}
              </Chip>
            </div>
          ) : (
            <div className="sl-player sl-player--short">
              <img src={course.image} alt="" />
              <span className="sl-player__scrim" aria-hidden="true" />
              <Chip tone="glass" className="sl-player__module" icon={<Layers />}>
                {translate("Module")} {moduleIndex + 1} · {module.title}
              </Chip>
              <span className="sl-player__center">
                <span className="sl-player__type" aria-hidden="true"><TypeIcon /></span>
                {current.type === 'quiz' && <span className="fl-unlinked">{translate("Students take the quiz here")}</span>}
                {current.type === 'assignment' && <span className="fl-unlinked">{translate("Students open the task here")}</span>}
              </span>
            </div>
          )}

          <div className="sl-card sl-lesson-head">
            <div className="sl-lesson-head__text">
              <span className="sl-lesson-head__chips">
                <Chip tone="blue" icon={<TypeIcon />}>{translate(TYPE_LABEL[current.type])}</Chip>
                <Chip icon={<Clock />}>{current.durationMin} {translate("min")}</Chip>
                <Chip icon={<Layers />}>{index + 1} / {lessons.length}</Chip>
              </span>
              <h2>{current.title}</h2>
            </div>
            <nav aria-label={translate("Lesson navigation")} className="sl-lesson-head__nav">
              <Button variant="secondary" icon={<ChevronLeft />} onClick={() => prev && go(prev.id)} disabled={!prev}>{translate("Previous")}</Button>
              <Button variant="secondary" iconRight={<ChevronRight />} onClick={() => next && go(next.id)} disabled={!next}>{translate("Next")}</Button>
            </nav>
          </div>

          <div className="sl-card sl-ltabs">
            <div role="tablist" aria-label={translate("Lesson")} className="sl-ltabs__list">
              {[
                { key: 'overview', label: 'Overview', icon: FileText },
                { key: 'resources', label: 'Resources', icon: Paperclip, count: content.resources.length },
              ].map((t) => (
                <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="sl-ltabs__tab" onClick={() => setTab(t.key)}>
                  <t.icon aria-hidden="true" />
                  {translate(t.label)}
                  {t.count !== undefined && <span className="sl-ltabs__count">{t.count}</span>}
                </button>
              ))}
            </div>
            <div role="tabpanel" className="sl-ltabs__panel">
              {tab === 'overview' ? (
                <article className="sl-article">
                  <p>{content.intro}</p>
                  {content.sections.map((s) => (
                    <section key={s.heading}>
                      <h3>{s.heading}</h3>
                      {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
                      {s.code && <pre className="sl-code"><code>{s.code}</code></pre>}
                    </section>
                  ))}
                  <ul className="sl-keypoints" aria-label={translate("Key points")}>
                    {content.keyPoints.map((k) => (
                      <li key={k}><span className="sl-keypoints__check" aria-hidden="true"><Check /></span>{k}</li>
                    ))}
                  </ul>
                </article>
              ) : (
                <div className="sl-files">
                  {content.resources.map((r) => {
                    const Icon = r.kind === 'zip' ? FileArchive : r.kind === 'link' ? Link2 : FileText;
                    const isLink = r.kind === 'link';
                    return (
                      <div key={r.name} className="sl-file">
                        <span className="sl-file__icon" aria-hidden="true"><Icon /></span>
                        <span className="sl-file__name">{r.name}</span>
                        <Chip>{isLink ? translate("Link") : r.size}</Chip>
                        <button type="button" className="sl-icon-btn" aria-label={isLink ? `Open ${r.name}` : `Download ${r.name}`} onClick={() => toast.info(isLink ? 'External link' : 'Download', 'Not available in the demo.')}>
                          {isLink ? <ArrowRight /> : <Download />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <aside aria-label={translate("Course curriculum")} className="sl-learn__side">
          <div className="sl-card adm-preview-about">
            <img src={course.image} alt="" />
            <div className="adm-preview-about__body">
              <h2>{translate("About the course")}</h2>
              <p>{review.description || course.description}</p>
              <div className="adm-preview-about__facts">
                <span><Layers aria-hidden="true" />{course.modules.length} {translate("modules")}</span>
                <span><FileText aria-hidden="true" />{lessons.length} {translate("lessons")}</span>
                <span><ListChecks aria-hidden="true" />{lessons.filter((l) => l.type === 'quiz').length || review.quizzes} {translate("quizzes")}</span>
                <span><CatIcon aria-hidden="true" />{translate(difficultyLabel[course.difficulty] ?? 'Beginner')}</span>
              </div>
              <span className="adm-preview-about__sent">{translate("Sent")} {new Date(review.submittedAt).toLocaleDateString(language === 'en' ? 'en-GB' : language, { day: 'numeric', month: 'long' })}</span>
            </div>
          </div>

          <div className="sl-card sl-modules">
            <h2>{translate("Modules")}</h2>
            <div className="sl-modules__list">
              {course.modules.map((m, mi) => {
                const open = openModules.has(m.id);
                return (
                  <div key={m.id} className={cx('sl-module', open && 'is-open')}>
                    <button type="button" className="sl-module__head" aria-expanded={open} onClick={() => toggleModule(m.id)}>
                      <span className="sl-module__num">{mi + 1}</span>
                      <span className="sl-module__text">
                        <span className="sl-module__title">{m.title}</span>
                        <span className="sl-module__meter"><span>{m.lessons.length} {translate("lessons")}</span></span>
                      </span>
                      {open ? <ChevronDown aria-hidden="true" className="sl-module__chev" /> : <ChevronRight aria-hidden="true" className="sl-module__chev" />}
                    </button>
                    {open && (
                      <div className="sl-module__lessons">
                        {m.lessons.map((l) => {
                          const LIcon = TYPE_ICON[l.type] ?? FileText;
                          const isCurrent = l.id === current.id;
                          return (
                            <Link key={l.id} to={`?lesson=${l.id}`} className={cx('sl-lesson', isCurrent && 'is-current')} aria-current={isCurrent ? 'step' : undefined}>
                              <span className="sl-lesson__type" aria-hidden="true"><LIcon /></span>
                              <span className="sl-lesson__title">{l.title}</span>
                              <span className="sl-lesson__dur">{l.durationMin} {translate("min")}</span>
                              {isCurrent ? (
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

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={publish}
        tone="warning"
        title={translate("Publish with open items?")}
        text={`Not done yet: ${missing.map((c) => c.label.toLowerCase()).join(', ')}. You can publish now and ask the teacher to fix it later.`}
        confirmLabel={translate("Publish anyway")}
      />
    </>
  );
}
