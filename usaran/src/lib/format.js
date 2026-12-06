/** Fixed "today" so the demo data always reads consistently. */
export const TODAY = new Date('2026-10-15T12:00:00');

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function toDate(v) {
  return typeof v === 'string' ? new Date(v) : v;
}

const pad = (n) => String(n).padStart(2, '0');

export function formatDate(v, withYear = true, language = 'en') {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return '—';
  const showYear = withYear && d.getFullYear() !== TODAY.getFullYear();
  if (language !== 'en') {
    return new Intl.DateTimeFormat(language, { month: 'long', day: 'numeric', year: showYear ? 'numeric' : undefined }).format(d);
  }
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return showYear ? `${base}, ${d.getFullYear()}` : base;
}

export function formatShortDate(v, language = 'en') {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return '—';
  if (language !== 'en') return new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric' }).format(d);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function formatDateTime(v, language = 'en') {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return '—';
  return `${formatDate(d, true, language)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Whole days between today and the given date (negative = in the past). */
export function daysUntil(v) {
  const d = toDate(v);
  const a = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function relativeDue(v, language = 'en') {
  const n = daysUntil(v);
  if (language !== 'en' && Number.isFinite(n)) return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(n, 'day');
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n > 1) return `${n} days remaining`;
  if (n === -1) return "yesterday";
  return `${Math.abs(n)} days ago`;
}

export function relativeTime(v, language = 'en') {
  const d = toDate(v);
  const diffMin = Math.round((TODAY.getTime() - d.getTime()) / 60000);
  if (language !== 'en' && Number.isFinite(diffMin)) {
    const formatter = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
    if (diffMin < 60) return formatter.format(-Math.max(0, diffMin), 'minute');
    const hours = Math.round(diffMin / 60);
    if (hours < 24) return formatter.format(-hours, 'hour');
    const days = Math.round(hours / 24);
    if (days < 30) return formatter.format(-days, 'day');
  }
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin} minutes ago`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `${h} hours ago`;
  const days = Math.round(h / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return formatDate(d, true, language);
}

export function formatNumber(n) {
  return n.toLocaleString('en-US').replace(/,/g, ' ');
}

export function formatMinutes(min, language = 'en') {
  const units = { en: ['hr', 'min'], hy: ['ժ', 'ր'], ru: ['ч', 'мин'] };
  const [hour, minute] = units[language] ?? units.en;
  if (min < 60) return `${min} ${minute}`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} ${hour} ${m} ${minute}` : `${h} ${hour}`;
}

export function percent(part, whole) {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

export function average(values) {
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
}

export function cx(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function formatFileSize(kb) {
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

export function letterGrade(p) {
  if (p >= 93) return 'A';
  if (p >= 85) return 'B+';
  if (p >= 77) return 'B';
  if (p >= 70) return 'C';
  if (p >= 60) return 'D';
  return 'F';
}
