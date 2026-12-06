import { BookOpen, Check, CircleAlert, Clock, FileText, Lock, Minus, Play, Send, Sparkles, Trophy, Undo2, X } from 'lucide-react';
import { cx } from '../../lib/format';
import { useLanguage } from '../../i18n/LanguageProvider';

 

export function Badge({ tone = 'neutral', dot, outline, icon, children, className }) {
  return (
    <span className={cx('badge', tone !== 'neutral' && `badge--${tone}`, outline && 'badge--outline', className)}>
      {icon ? <span className="badge__icon" aria-hidden="true">{icon}</span> : dot && <span className="badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

/* Calm palette: grey for neutral states, blue for good/active, red only for problems. */
const STATUS = {
  // assignments
  'not-started': { label: 'New', tone: 'neutral', icon: Sparkles },
  draft: { label: 'Draft', tone: 'neutral', icon: FileText },
  submitted: { label: 'Sent', tone: 'neutral', icon: Send },
  graded: { label: 'Graded', tone: 'accent', icon: Check },
  returned: { label: 'Needs revision', tone: 'danger', icon: Undo2 },
  pending: { label: 'Pending grading', tone: 'neutral', icon: Clock },
  'not-submitted': { label: 'Not submitted', tone: 'neutral', icon: Minus },
  'not-attempted': { label: 'Not attempted', tone: 'neutral', icon: Minus },
  overdue: { label: 'Overdue', tone: 'danger', icon: Clock },
  // courses / enrollment
  'in-progress': { label: 'Active', tone: 'accent', icon: Play },
  completed: { label: 'Done', tone: 'accent', icon: Trophy },
  published: { label: 'Published', tone: 'accent', icon: Check },
  archived: { label: 'Archived', tone: 'neutral', icon: Minus },
  // quizzes
  available: { label: 'Open', tone: 'accent', icon: BookOpen },
  passed: { label: 'Passed', tone: 'accent', icon: Check },
  failed: { label: 'Not passed', tone: 'danger', icon: X },
  locked: { label: 'Locked', tone: 'neutral', icon: Lock },
  closed: { label: 'Closed', tone: 'neutral', icon: Lock },
  // students
  active: { label: 'Active', tone: 'accent', icon: Check },
  'at-risk': { label: 'At risk', tone: 'danger', icon: CircleAlert },
  inactive: { label: 'Inactive', tone: 'neutral', icon: Minus },
};

export function StatusBadge({ status, label }) {
  const { t: translate } = useLanguage();
  const s = STATUS[status];
  if (!s) return <Badge>{label ?? translate(status)}</Badge>;
  const I = s.icon;
  return (
    <Badge tone={s.tone} icon={<I />}>
      {label ?? translate(s.label)}
    </Badge>
  );
}

export function statusLabel(status) {
  return STATUS[status]?.label ?? status;
}
