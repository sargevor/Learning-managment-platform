/*
  Armenian date names for browsers that ship without them.

  Chrome's built-in Intl data has no Armenian ("hy") month or weekday names, so
  `new Intl.DateTimeFormat('hy', …)` falls back to English. This module checks for
  that once at startup and, only if needed, wraps Intl.DateTimeFormat,
  Intl.RelativeTimeFormat and Date#toLocale*String so "hy" gets Armenian text.
  Every other language is passed through untouched.
*/

const MONTHS = ['հունվար', 'փետրվար', 'մարտ', 'ապրիլ', 'մայիս', 'հունիս', 'հուլիս', 'օգոստոս', 'սեպտեմբեր', 'հոկտեմբեր', 'նոյեմբեր', 'դեկտեմբեր'];
/** Month with a day number: "15 հոկտեմբերի". */
const MONTHS_GEN = MONTHS.map((m) => `${m}ի`);
const MONTHS_SHORT = ['հնվ', 'փտվ', 'մրտ', 'ապր', 'մյս', 'հնս', 'հլս', 'օգս', 'սեպ', 'հոկ', 'նոյ', 'դեկ'];
const WEEKDAYS = ['կիրակի', 'երկուշաբթի', 'երեքշաբթի', 'չորեքշաբթի', 'հինգշաբթի', 'ուրբաթ', 'շաբաթ'];
const WEEKDAYS_SHORT = ['կիր', 'երկ', 'երք', 'չրք', 'հնգ', 'ուր', 'շբթ'];
const WEEKDAYS_NARROW = ['Կ', 'Ե', 'Ե', 'Չ', 'Հ', 'Ո', 'Շ'];

const isHy = (locales) => {
  const first = Array.isArray(locales) ? locales[0] : locales;
  return typeof first === 'string' && /^hy(-|$)/i.test(first);
};

function needsShim() {
  try {
    const text = new Intl.DateTimeFormat('hy', { month: 'long' }).format(new Date(2026, 9, 15));
    return /[A-Za-z]/.test(text);
  } catch {
    return true;
  }
}

const pad = (n) => String(n).padStart(2, '0');

/** Build the Armenian parts for the given options, in Armenian order. */
function hyParts(date, options = {}) {
  const o = { ...options };
  // toLocaleDateString / format() with no fields means a numeric date.
  const hasField = ['weekday', 'year', 'month', 'day', 'hour', 'minute', 'second', 'dateStyle', 'timeStyle'].some((k) => o[k] !== undefined);
  if (!hasField) {
    o.day = '2-digit';
    o.month = '2-digit';
    o.year = 'numeric';
  }
  if (o.dateStyle) {
    o.day = 'numeric';
    o.month = o.dateStyle === 'short' ? '2-digit' : o.dateStyle === 'medium' ? 'short' : 'long';
    o.year = 'numeric';
    if (o.dateStyle === 'full') o.weekday = 'long';
  }
  if (o.timeStyle) {
    o.hour = '2-digit';
    o.minute = '2-digit';
  }

  const parts = [];
  const lit = (value) => parts.push({ type: 'literal', value });
  const d = date.getDate();
  const m = date.getMonth();

  if (o.weekday) {
    const list = o.weekday === 'long' ? WEEKDAYS : o.weekday === 'narrow' ? WEEKDAYS_NARROW : WEEKDAYS_SHORT;
    parts.push({ type: 'weekday', value: list[date.getDay()] });
  }

  const numericMonth = o.month === 'numeric' || o.month === '2-digit';
  if (numericMonth) {
    // 15.10.2026
    if (parts.length) lit(', ');
    const seg = [];
    if (o.day) seg.push({ type: 'day', value: o.day === '2-digit' ? pad(d) : String(d) });
    seg.push({ type: 'month', value: o.month === '2-digit' ? pad(m + 1) : String(m + 1) });
    if (o.year) seg.push({ type: 'year', value: String(date.getFullYear()) });
    seg.forEach((p, i) => {
      if (i) lit('.');
      parts.push(p);
    });
  } else if (o.day || o.month || o.year) {
    if (parts.length) lit(', ');
    if (o.day) parts.push({ type: 'day', value: o.day === '2-digit' ? pad(d) : String(d) });
    if (o.month) {
      if (o.day) lit(' ');
      const name = o.month === 'long' ? (o.day ? MONTHS_GEN[m] : MONTHS[m]) : o.month === 'narrow' ? MONTHS[m][0].toUpperCase() : MONTHS_SHORT[m];
      parts.push({ type: 'month', value: name });
    }
    if (o.year) {
      if (o.day || o.month) lit(o.day ? ', ' : ' ');
      parts.push({ type: 'year', value: String(date.getFullYear()) });
      if (o.day && o.month) lit(' թ.');
    }
  }

  if (o.hour || o.minute) {
    if (parts.length) lit(', ');
    parts.push({ type: 'hour', value: pad(date.getHours()) });
    if (o.minute) {
      lit(':');
      parts.push({ type: 'minute', value: pad(date.getMinutes()) });
    }
  }
  return parts;
}

function install() {
  const NativeDTF = Intl.DateTimeFormat;
  function DateTimeFormat(locales, options) {
    if (!isHy(locales)) return new NativeDTF(locales, options);
    const native = new NativeDTF('en', options);
    return {
      format: (v) => hyParts(v === undefined ? new Date() : new Date(v), options).map((p) => p.value).join(''),
      formatToParts: (v) => hyParts(v === undefined ? new Date() : new Date(v), options),
      resolvedOptions: () => ({ ...native.resolvedOptions(), locale: 'hy' }),
      formatRange: (a, b) => `${hyParts(new Date(a), options).map((p) => p.value).join('')} – ${hyParts(new Date(b), options).map((p) => p.value).join('')}`,
    };
  }
  DateTimeFormat.supportedLocalesOf = NativeDTF.supportedLocalesOf;
  DateTimeFormat.prototype = NativeDTF.prototype;
  Intl.DateTimeFormat = DateTimeFormat;

  const UNITS = { second: 'վայրկյան', minute: 'րոպե', hour: 'ժամ', day: 'օր', week: 'շաբաթ', month: 'ամիս', quarter: 'եռամսյակ', year: 'տարի' };
  const NativeRTF = Intl.RelativeTimeFormat;
  if (NativeRTF) {
    function RelativeTimeFormat(locales, options = {}) {
      if (!isHy(locales)) return new NativeRTF(locales, options);
      return {
        format(value, unit) {
          const u = String(unit).replace(/s$/, '');
          const n = Number(value);
          if (options.numeric === 'auto') {
            if (u === 'day' && n === 0) return 'այսօր';
            if (u === 'day' && n === 1) return 'վաղը';
            if (u === 'day' && n === -1) return 'երեկ';
            if (u === 'day' && n === 2) return 'վաղը չէ մյուս օրը';
            if (u === 'minute' && n === 0) return 'հիմա';
          }
          const word = UNITS[u] ?? u;
          return n < 0 || Object.is(n, -0) ? `${Math.abs(n)} ${word} առաջ` : `${n} ${word} հետո`;
        },
        resolvedOptions: () => ({ locale: 'hy', ...options }),
      };
    }
    RelativeTimeFormat.supportedLocalesOf = NativeRTF.supportedLocalesOf;
    Intl.RelativeTimeFormat = RelativeTimeFormat;
  }

  const wrap = (name, defaults) => {
    const native = Date.prototype[name];
    Date.prototype[name] = function localized(locales, options) {
      if (!isHy(locales)) return native.call(this, locales, options);
      return new Intl.DateTimeFormat('hy', options ?? defaults).format(this);
    };
  };
  wrap('toLocaleDateString', undefined);
  wrap('toLocaleTimeString', { hour: '2-digit', minute: '2-digit' });
  wrap('toLocaleString', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

if (typeof Intl !== 'undefined' && needsShim()) install();
