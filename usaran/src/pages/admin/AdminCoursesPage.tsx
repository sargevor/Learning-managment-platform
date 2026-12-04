import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, Clock, Eye, Hourglass, Inbox, Undo2, X, XCircle } from 'lucide-react';
import type { CategoryId, CourseReview, ReviewStatus } from '../../types';
import { useAdminData } from '../../context/AdminData';
import { useToast } from '../../context/ToastContext';
import { PLATFORM } from '../../data/admin';
import { categories, categoryName } from '../../data/courses';
import { AdminMeta, REVIEW_LABEL, ReviewBadge } from '../../components/admin/AdminBits';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, EmptyState, Notice, PageHeader, Tabs } from '../../components/ui/Misc';
import { Select, Textarea } from '../../components/ui/Field';
import { ConfirmDialog, Modal } from '../../components/ui/Overlay';
import { ProgressBar } from '../../components/ui/Progress';
import { CATEGORY_ICONS, CATEGORY_TINT } from '../../lib/visual';
import { cx, formatDate, relativeTime } from '../../lib/format';

const quizText = (n: number) => (n === 0 ? 'no quizzes' : `${n} ${n === 1 ? 'quiz' : 'quizzes'}`);
const missing = (r: CourseReview) => r.checklist.filter((c) => !c.ok);

export function AdminCoursesPage() {
  const toast = useToast();
  const { reviews, decideReview, session } = useAdminData();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<ReviewStatus>('pending');
  const [category, setCategory] = useState<'all' | CategoryId>('all');
  const [selectedId, setSelectedId] = useState<string | null>(params.get('review'));
  const [previewing, setPreviewing] = useState<CourseReview | null>(null);
  const [rejecting, setRejecting] = useState<CourseReview | null>(null);
  const [confirming, setConfirming] = useState<{ review: CourseReview; comment?: string } | null>(null);

  useEffect(() => {
    const id = params.get('review');
    const review = reviews.find((r) => r.id === id);
    if (review) {
      setSelectedId(review.id);
      setTab(review.status);
      setCategory('all');
    }
    // Only follow links into the page, not later status changes.
  }, [params]);

  const count = (s: ReviewStatus) => reviews.filter((r) => r.status === s).length;
  const list = reviews
    .filter((r) => r.status === tab && (category === 'all' || r.category === category))
    .sort((a, b) => (tab === 'pending' ? b.submittedAt.localeCompare(a.submittedAt) : (b.decidedAt ?? '').localeCompare(a.decidedAt ?? '')));
  const selected = list.find((r) => r.id === selectedId) ?? list[0];
  const recentlyPublished = reviews
    .filter((r) => r.status === 'published')
    .sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''))
    .slice(0, 3);

  const publish = (r: CourseReview, comment?: string) => {
    decideReview(r.id, 'published', comment);
    toast.success('Course approved', `"${r.title}" is approved. In this demo the public catalog does not change.`);
  };

  /** Approving with unmet checks asks first. */
  const approve = (r: CourseReview, comment?: string) => (missing(r).length ? setConfirming({ review: r, comment }) : publish(r, comment));

  return (
    <>
      <PageHeader
        title="Course approval"
        description={<AdminMeta>Administrator · {count('pending') === 0 ? 'No courses waiting for review' : `${count('pending')} ${count('pending') === 1 ? 'course is' : 'courses are'} waiting for review`}</AdminMeta>}
      />

      <div className="adm-toolbar">
        <Tabs<ReviewStatus>
          label="Review status"
          value={tab}
          onChange={setTab}
          items={[
            { key: 'pending', label: 'Pending', count: count('pending') },
            { key: 'published', label: 'Published', count: count('published') },
            { key: 'returned', label: 'Returned', count: count('returned') },
            { key: 'rejected', label: 'Rejected', count: count('rejected') },
          ]}
        />
        <Select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as 'all' | CategoryId)}
          options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
        />
      </div>

      <div className={selected ? 'grid grid-main-aside' : undefined}>
        <div className="stack" style={{ ['--gap' as string]: '14px', minWidth: 0 }}>
          <div className="adm-mini-stats">
            <div className="adm-mini-stat">
              <span className="list-row__icon t-sky"><Hourglass /></span>
              <span><strong>{PLATFORM.reviewDays} days</strong><span>Average review time</span></span>
            </div>
            <div className="adm-mini-stat">
              <span className="list-row__icon t-mint"><CheckCircle2 /></span>
              <span><strong>{PLATFORM.approvedThisMonth + session.approved}</strong><span>Approved this month</span></span>
            </div>
            <div className="adm-mini-stat">
              <span className="list-row__icon t-rose"><XCircle /></span>
              <span><strong>{PLATFORM.rejectedThisMonth + session.rejected}</strong><span>Rejected this month</span></span>
            </div>
          </div>

          {list.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Inbox size={24} />}
                title={tab === 'pending' ? 'The queue is empty' : `No ${REVIEW_LABEL[tab].toLowerCase()} courses`}
                text={category === 'all' ? 'New submissions from teachers will show up here.' : 'Try another category.'}
              />
            </Card>
          ) : (
            list.map((r) => {
              const Icon = CATEGORY_ICONS[r.category];
              return (
                <article
                  key={r.id}
                  className={cx('adm-review', selected?.id === r.id && 'is-selected')}
                  onClick={() => setSelectedId(r.id)}
                  onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && setSelectedId(r.id)}
                  tabIndex={0}
                  aria-label={`${r.title} by ${r.teacher}`}
                >
                  <span className={cx('adm-review__thumb', CATEGORY_TINT[r.category])} aria-hidden="true"><Icon /></span>
                  <div className="grow">
                    <h3>{r.title}</h3>
                    <div className="adm-review__meta">{r.teacher} · {r.lessons} lessons · {quizText(r.quizzes)}</div>
                    <div className="row row--wrap" style={{ ['--gap' as string]: '8px', marginTop: 8 }}>
                      <Badge outline>{categoryName(r.category)}</Badge>
                      {r.kind === 'update' && <Badge tone="info">Update</Badge>}
                      <span className="tag"><Clock aria-hidden="true" />{relativeTime(r.status === 'pending' ? r.submittedAt : r.decidedAt ?? r.submittedAt)}</span>
                    </div>
                  </div>
                  <div className="adm-review__actions" onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" iconOnly icon={<Eye />} aria-label={`Preview ${r.title}`} onClick={() => setPreviewing(r)} />
                    {r.status === 'pending' ? (
                      <>
                        <Button variant="secondary" size="sm" onClick={() => setRejecting(r)}>Reject</Button>
                        <Button variant="primary" size="sm" icon={<Check />} onClick={() => approve(r)}>Approve</Button>
                      </>
                    ) : (
                      <ReviewBadge status={r.status} />
                    )}
                  </div>
                </article>
              );
            })
          )}

          {tab === 'pending' && recentlyPublished.length > 0 && (
            <Card title="Recently approved" actions={<Button variant="ghost" size="sm" onClick={() => setTab('published')}>View all</Button>} padded={false}>
              <div className="list">
                {recentlyPublished.map((r) => (
                  <div key={r.id} className="list-row">
                    <span className="list-row__icon t-mint"><CheckCircle2 /></span>
                    <div className="grow">
                      <div className="list-row__title">{r.title}</div>
                      <div className="list-row__sub">{r.kind === 'new' ? 'New course' : 'Update'} · {r.teacher}</div>
                    </div>
                    <span className="xs muted nowrap">{relativeTime(r.decidedAt ?? r.submittedAt)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {selected && (
          <ReviewPanel
            key={selected.id}
            review={selected}
            onPublish={(comment) => approve(selected, comment)}
            onReturn={(comment) => {
              decideReview(selected.id, 'returned', comment);
              toast.info('Returned to the teacher', `${selected.teacher} will see your comment and can send the course again.`);
            }}
          />
        )}
      </div>

      <PreviewModal review={previewing} onClose={() => setPreviewing(null)} onApprove={(r) => { setPreviewing(null); approve(r); }} />

      <RejectModal
        review={rejecting}
        onClose={() => setRejecting(null)}
        onReject={(r, reason) => {
          decideReview(r.id, 'rejected', reason);
          toast.warning('Course rejected', `${r.teacher} will see the reason.`);
        }}
      />

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={() => confirming && publish(confirming.review, confirming.comment)}
        tone="warning"
        title="Publish with open items?"
        text={confirming ? `Not done yet: ${missing(confirming.review).map((c) => c.label.toLowerCase()).join(', ')}. You can publish now and ask the teacher to fix it later.` : ''}
        confirmLabel="Publish anyway"
      />
    </>
  );
}

function ReviewPanel({ review, onPublish, onReturn }: { review: CourseReview; onPublish: (comment: string) => void; onReturn: (comment: string) => void }) {
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string>();
  const done = review.checklist.filter((c) => c.ok).length;
  const pending = review.status === 'pending';

  return (
    <aside className="card adm-aside" aria-label="Course review">
      <div className="card__body stack" style={{ ['--gap' as string]: '18px', paddingTop: 20 }}>
        <div className="adm-panel-hero">
          <small>{pending ? 'Reviewing' : REVIEW_LABEL[review.status]}</small>
          <strong>{review.title}</strong>
          <small>{review.teacher} · {categoryName(review.category)} · {review.lessons} lessons</small>
          <div className="row row--between" style={{ margin: '14px 0 6px' }}>
            <small>Readiness</small>
            <strong style={{ margin: 0, fontSize: 'var(--fs-sm)' }}>{done} / {review.checklist.length}</strong>
          </div>
          <ProgressBar value={(done / review.checklist.length) * 100} showValue={false} autoTone={false} label="Readiness" />
        </div>

        <div className="stack" style={{ ['--gap' as string]: '12px' }}>
          <h2 style={{ fontSize: 'var(--fs-md)' }}>Checklist</h2>
          <ul className="adm-checklist">
            {review.checklist.map((c) => (
              <li key={c.label}>
                <span className={cx('adm-check', !c.ok && 'adm-check--missing')} aria-label={c.ok ? 'Done' : 'Missing'}>{c.ok ? <Check /> : <X />}</span>
                <span>
                  <b>{c.label}</b>
                  <small>{c.detail}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {pending ? (
          <>
            <Textarea
              label="Comment for the teacher"
              rows={3}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setError(undefined);
              }}
              error={error}
              placeholder="For example: add a cover image and send the course again"
            />
            <div className="row" style={{ ['--gap' as string]: '8px' }}>
              <Button
                variant="secondary"
                icon={<Undo2 />}
                className="grow"
                onClick={() => {
                  if (comment.trim().length < 5) {
                    setError('Tell the teacher what to change before returning the course');
                    return;
                  }
                  onReturn(comment.trim());
                }}
              >
                Return
              </Button>
              <Button variant="primary" icon={<Check />} className="grow" onClick={() => onPublish(comment.trim())}>Publish</Button>
            </div>
          </>
        ) : (
          <div className="stack" style={{ ['--gap' as string]: '10px' }}>
            <div className="row row--between small">
              <ReviewBadge status={review.status} />
              <span className="muted">{review.decidedAt ? formatDate(review.decidedAt) : ''}</span>
            </div>
            {review.comment && <Notice tone={review.status === 'rejected' ? 'danger' : 'neutral'}>{review.comment}</Notice>}
          </div>
        )}
      </div>
    </aside>
  );
}

function PreviewModal({ review, onClose, onApprove }: { review: CourseReview | null; onClose: () => void; onApprove: (r: CourseReview) => void }) {
  if (!review) return null;
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={review.title}
      description={`${review.kind === 'new' ? 'New course' : 'Course update'} by ${review.teacher}, sent ${relativeTime(review.submittedAt)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          {review.status === 'pending' && <Button variant="primary" icon={<Check />} onClick={() => onApprove(review)}>Approve</Button>}
        </>
      }
    >
      <div className="stack" style={{ ['--gap' as string]: '18px' }}>
        <p className="secondary" style={{ margin: 0 }}>{review.description}</p>
        <dl className="kv" style={{ margin: 0 }}>
          <dt>Category</dt>
          <dd>{categoryName(review.category)}</dd>
          <dt>Lessons</dt>
          <dd>{review.lessons}</dd>
          <dt>Quizzes</dt>
          <dd>{review.quizzes || '—'}</dd>
          <dt>Status</dt>
          <dd><ReviewBadge status={review.status} /></dd>
        </dl>
        <div className="stack" style={{ ['--gap' as string]: '8px' }}>
          <span className="adm-subhead">Modules</span>
          <ol className="small" style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {review.modules.map((m) => <li key={m}>{m}</li>)}
          </ol>
        </div>
      </div>
    </Modal>
  );
}

function RejectModal({ review, onClose, onReject }: { review: CourseReview | null; onClose: () => void; onReject: (r: CourseReview, reason: string) => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  if (!review) return null;
  const close = () => {
    setReason('');
    setError(undefined);
    onClose();
  };
  return (
    <Modal
      open
      onClose={close}
      title={`Reject "${review.title}"?`}
      description="The teacher sees the reason. To ask for changes instead, use Return in the review panel."
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (reason.trim().length < 10) {
                setError('Give a reason of at least 10 characters');
                return;
              }
              onReject(review, reason.trim());
              close();
            }}
          >
            Reject course
          </Button>
        </>
      }
    >
      <Textarea label="Reason" rows={4} value={reason} onChange={(e) => { setReason(e.target.value); setError(undefined); }} error={error} required />
    </Modal>
  );
}
