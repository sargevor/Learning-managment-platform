import { cx } from '../../lib/format';

export function Badge({ tone = 'neutral', dot, outline, children, className }) {
  return (
    <span className={cx('badge', tone !== 'neutral' && `badge--${tone}`, outline && 'badge--outline', className)}>
      {dot && <span className="badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

const STATUS        = {
  // assignments
  'not-started': { label: "Not started", tone: 'neutral' },
  draft: { label: "Draft", tone: 'info' },
  submitted: { label: "Awaiting grading", tone: 'warning' },
  graded: { label: "Graded", tone: 'success' },
  returned: { label: "Returned", tone: 'success' },
  overdue: { label: "Overdue", tone: 'danger' },
  // courses / enrollment
  'in-progress': { label: "In progress", tone: 'accent' },
  completed: { label: "Completed", tone: 'success' },
  published: { label: "Published", tone: 'success' },
  archived: { label: "Archived", tone: 'neutral' },
  // quizzes
  available: { label: "Available", tone: 'accent' },
  passed: { label: "Passed", tone: 'success' },
  failed: { label: "Not passed", tone: 'danger' },
  locked: { label: "Locked", tone: 'neutral' },
  // students
  active: { label: "Active", tone: 'success' },
  'at-risk': { label: "At risk", tone: 'warning' },
  inactive: { label: "Inactive", tone: 'neutral' },
};

export function StatusBadge({ status, label }) {
  const s = STATUS[status] ?? { label: status, tone: 'neutral' };
  return (
    <Badge tone={s.tone} dot>
      {label ?? s.label}
    </Badge>
  );
}

export function statusLabel(status)  {
  return STATUS[status]?.label ?? status;
}
