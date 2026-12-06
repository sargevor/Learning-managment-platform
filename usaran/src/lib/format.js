/** Fixed "today" so the demo data always reads consistently. */
export const TODAY = new Date('2026-10-15T12:00:00');

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/* ---------- Active UI language ----------
   Set by LanguageProvider on every render, so helpers called without a
   language argument format dates in the language the user picked. */
let LANG = 'en';
export function setFormatLanguage(code) {
  LANG = code;
}
export function uiLanguage() {
  return LANG;
}

/** Intl date text in the active language, e.g. dateText(d, { weekday: 'long', day: 'numeric', month: 'long' }). */
export function dateText(v, options, language = LANG) {
  const d = typeof v === 'string' ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(language, options).format(d);
}

/** "Thursday, October 15" / "հինգշաբթի, 15 հոկտեմբերի" / "четверг, 15 октября" */
export function longDayLabel(v = TODAY, language = LANG) {
  return dateText(v, { weekday: 'long', day: 'numeric', month: 'long' }, language);
}

/** Short month name for month index 0–11: "Oct", "հոկ", "окт.". */
export function monthShort(i, language = LANG) {
  return new Intl.DateTimeFormat(language, { month: 'short' }).format(new Date(2026, i, 1));
}

/** Long month name for month index 0–11 (standalone form). */
export function monthLong(i, language = LANG) {
  return new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(new Date(2026, i, 1)).replace(/\s*2026.*$/, '');
}

/** Short weekday for Monday-first index 0–6: "Mon", "երկ", "пн". */
export function weekdayShort(i, language = LANG) {
  return new Intl.DateTimeFormat(language, { weekday: 'short' }).format(new Date(2026, 9, 12 + i));
}

/** Weekday name, Monday-first: weekdayLong(0) is Monday. */
export function weekdayLong(i, language = LANG) {
  return new Intl.DateTimeFormat(language, { weekday: 'long' }).format(new Date(2026, 9, 12 + i));
}

/** "18 Oct, 23:59" in the active language. */
export function shortDateTimeText(v, language = LANG) {
  const d = typeof v === 'string' ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${monthShort(d.getMonth(), language)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const AGE_UNITS = { en: ['min', 'h', 'd'], hy: ['ր', 'ժ', 'օր'], ru: ['мин', 'ч', 'д'] };
/** Age chip text: "40 min", "4 h", "47 d" (units in the active language). */
export function shortAge(v, language = LANG) {
  const [mi, hr, dy] = AGE_UNITS[language] ?? AGE_UNITS.en;
  const min = Math.max(0, Math.round((TODAY.getTime() - new Date(v).getTime()) / 60000));
  if (min < 60) return `${min} ${mi}`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} ${hr}`;
  return `${Math.round(h / 24)} ${dy}`;
}

function toDate(v) {
  return typeof v === 'string' ? new Date(v) : v;
}

const pad = (n) => String(n).padStart(2, '0');

export function formatDate(v, withYear = true, language = LANG) {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return '—';
  const showYear = withYear && d.getFullYear() !== TODAY.getFullYear();
  if (language !== 'en') {
    return new Intl.DateTimeFormat(language, { month: 'long', day: 'numeric', year: showYear ? 'numeric' : undefined }).format(d);
  }
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return showYear ? `${base}, ${d.getFullYear()}` : base;
}

export function formatShortDate(v, language = LANG) {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return '—';
  if (language !== 'en') return new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric' }).format(d);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function formatDateTime(v, language = LANG) {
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

export function relativeDue(v, language = LANG) {
  const n = daysUntil(v);
  if (language !== 'en' && Number.isFinite(n)) return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(n, 'day');
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n > 1) return `${n} days remaining`;
  if (n === -1) return "yesterday";
  return `${Math.abs(n)} days ago`;
}

export function relativeTime(v, language = LANG) {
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

export function formatMinutes(min, language = LANG) {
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
