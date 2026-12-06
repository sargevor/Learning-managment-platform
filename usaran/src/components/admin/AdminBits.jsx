import { useLanguage } from '../../i18n/LanguageProvider';
import { Server, ShieldCheck } from 'lucide-react';

import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Misc';
import { TODAY, formatNumber, relativeTime } from '../../lib/format';

/** "Administrator · …" line under admin page titles. */
export function AdminMeta({ children }) {
  return (
    <span className="adm-meta">
      <ShieldCheck aria-hidden="true" />
      {children}
    </span>
  );
}

export const ROLE_NAME = { student: 'Student', teacher: 'Teacher', admin: 'Admin' };
const ROLE_TONE = { student: 'info', teacher: 'accent', admin: 'neutral' };

export function RoleBadge({ role }) {
  const { t: translate } = useLanguage();
  return <Badge tone={ROLE_TONE[role]}>{translate(ROLE_NAME[role])}</Badge>;
}

const ACCOUNT = {
  active: { label: 'Active', tone: 'success' },
  pending: { label: 'Pending', tone: 'warning' },
  blocked: { label: 'Blocked', tone: 'danger' },
};

export function AccountBadge({ status }) {
  const { t: translate } = useLanguage();
  return (
    <Badge tone={ACCOUNT[status].tone} dot>
      {translate(ACCOUNT[status].label)}
    </Badge>
  );
}

export const REVIEW_LABEL = {
  pending: 'Awaiting review',
  published: 'Published',
  returned: 'Returned for changes',
  rejected: 'Rejected',
};
const REVIEW_TONE = { pending: 'warning', published: 'success', returned: 'info', rejected: 'danger' };

export function ReviewBadge({ status }) {
  const { t: translate } = useLanguage();
  return (
    <Badge tone={REVIEW_TONE[status]} dot>
      {translate(REVIEW_LABEL[status])}
    </Badge>
  );
}

/** Compact age for pills: "35 min", "2 h", "3 d". */
export function shortAgo(iso) {
  const min = Math.max(0, Math.round((TODAY.getTime() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'now';
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} d`;
}

/** Labelled horizontal bars, each scaled against `max`. */
export function ShareBars({ items, max, dense }) {
  const { t: translate } = useLanguage();
  return (
    <div className={dense ? 'adm-bars adm-bars--dense' : 'adm-bars'}>
      {items.map((it) => (
        <div key={translate(it.label)}>
          <div className="adm-bar__head">
            <span>
              <b>{translate(it.label)}</b>
              {it.sub && <small>{it.sub}</small>}
            </span>
            <strong>{it.display ?? formatNumber(it.value)}</strong>
          </div>
          <div className="adm-bar__track" role="presentation">
            <div className="adm-bar__fill" style={{ width: `${Math.max(0, Math.min(100, (it.value / max) * 100))}%`, background: it.color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** One row of the activity log. */
export function EventRow({ event }) {
  return (
    <div className="list-row" style={{ alignItems: 'flex-start' }}>
      {event.system ? (
        <span className="adm-system-avatar" aria-hidden="true"><Server /></span>
      ) : (
        <Avatar name={event.actor} size={34} />
      )}
      <div className="grow small">
        <span className="strong" style={{ color: 'var(--navy-900)' }}>{event.actor}</span> {event.text}
      </div>
      <span className="xs muted nowrap">{relativeTime(event.time)}</span>
    </div>
  );
}
