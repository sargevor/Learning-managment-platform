import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessagesSquare, Search, SendHorizontal, UserRound } from 'lucide-react';

import { ShellTitle } from '../../components/layout/AppShell';
import { Avatar } from '../../components/ui/Misc';
import { useLms } from '../../lib/lms';
import { chatList, chatPerson, chatSelfId, chatThread, chatUnreadTotal, markChatRead, nameMatches, searchPeople, sendChatMessage } from '../../lib/chat';
import { courses } from '../../data/courses';
import { TODAY, cx, dateText, longDayLabel } from '../../lib/format';

/*
  Messages tab (student, teacher and admin).

  Left: search and the chat list (contacts from shared courses plus anyone
  already written with). Typing a name also lists "Other users": everyone on
  the platform with that name. Right: the open chat, chosen with ?with=<userId>.
  On a phone only one side shows at a time.
*/

const ROLE_LABEL = { student: 'Student', teacher: 'Teacher', admin: 'Admin' };

const dayKey = (stamp) => stamp.slice(0, 10);
const timeOf = (stamp) => stamp.slice(11, 16);
const localKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayKey = localKey(TODAY);
const yesterdayKey = localKey(new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - 1));

/** Where to see more about a person, if this role has such a page. */
function profileLink(role, person, contact) {
  if (role === 'teacher' && person.role === 'student' && contact) return `/teacher/students/${person.id}`;
  if (role === 'admin') return `/admin/users?user=${person.id}`;
  return null;
}

export function MessagesPage({ role }) {
  useLms();
  const { t: translate } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const me = chatSelfId(role);
  const list = chatList(role);
  const requested = params.get('with');
  const activeId = requested && requested !== me && chatPerson(requested) ? requested : null;
  const person = activeId ? chatPerson(activeId) : null;
  const listed = list.find((x) => x.id === activeId);
  const thread = activeId ? chatThread(me, activeId) : [];
  const unread = chatUnreadTotal(role);

  const q = query.trim().toLowerCase();
  const shown = q ? list.filter((x) => nameMatches(x.name, q)) : list;
  const others = searchPeople(role, query, list);

  // Opening a chat marks it read; new messages in the open chat are read too.
  useEffect(() => {
    if (activeId) markChatRead(role, activeId);
  }, [role, activeId, thread.length]);

  // Keep the newest message in view.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeId, thread.length]);

  // A new chat starts with an empty message box.
  useEffect(() => setDraft(''), [activeId]);

  const open = (id) => {
    setParams(id ? { with: id } : {});
    setQuery('');
  };

  const send = () => {
    if (!draft.trim() || !activeId) return;
    sendChatMessage(role, activeId, draft);
    setDraft('');
    inputRef.current?.focus();
  };

  const subline = (p) => {
    const roleText = translate(ROLE_LABEL[p.role] ?? 'Student');
    if (!p.courseIds?.length) return roleText;
    const first = courses.find((c) => c.id === p.courseIds[0])?.title ?? '';
    const more = p.courseIds.length - 1;
    return `${roleText} · ${first}${more > 0 ? ` +${more}` : ''}`;
  };

  const listTime = (stamp) => (dayKey(stamp) === todayKey ? timeOf(stamp) : dateText(stamp, { day: 'numeric', month: 'short' }));

  const dayLabel = (key) => {
    if (key === todayKey) return translate('Today');
    if (key === yesterdayKey) return translate('Yesterday');
    return longDayLabel(new Date(`${key}T12:00`));
  };

  // Messages with a date line before each new day.
  const rows = [];
  let lastDay = '';
  for (const m of thread) {
    const d = dayKey(m.time);
    if (d !== lastDay) rows.push({ day: d });
    lastDay = d;
    rows.push(m);
  }

  const lines = Math.min(5, draft.split('\n').length);

  return (
    <>
      <ShellTitle
        title={translate('Messages')}
        meta={
          <>
            <MessagesSquare aria-hidden="true" />
            <b>{translate('{count} unread', { count: unread })}</b>
            {role !== 'admin' && (
              <>
                <span className="sl-dot" aria-hidden="true" />
                {translate('{count} contacts from your courses', { count: list.filter((x) => x.contact).length })}
              </>
            )}
          </>
        }
      />

      <section className={cx('msg', activeId && 'msg--open')} aria-label={translate('Messages')}>
        <div className="msg__side">
          <label className="msg__search">
            <Search aria-hidden="true" />
            <span className="sr-only">{translate('Search by name')}</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={translate('Search by name…')} />
          </label>

          <div className="msg__list">
            {q && <p className="msg__group">{translate('Contacts')}</p>}
            {shown.map((c) => {
              const mine = c.last?.from === me;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={cx('msg__item', c.id === activeId && 'is-active', c.unread > 0 && 'is-unread')}
                  aria-current={c.id === activeId ? 'true' : undefined}
                  onClick={() => open(c.id)}
                >
                  <Avatar name={c.name} size={44} />
                  <span className="msg__itemtext">
                    <span className="msg__itemtop">
                      <b>{c.name}</b>
                      {c.last && <time dateTime={c.last.time}>{listTime(c.last.time)}</time>}
                    </span>
                    <span className="msg__itemsub">{subline(c)}</span>
                    <span className="msg__itemlast">
                      <span>{c.last ? `${mine ? translate('You: ') : ''}${c.last.text}` : translate('Start the conversation')}</span>
                      {c.unread > 0 && <b className="msg__count" aria-label={translate('{count} unread', { count: c.unread })}>{c.unread}</b>}
                    </span>
                  </span>
                </button>
              );
            })}
            {q && shown.length === 0 && <p className="msg__none">{translate('No contacts with this name.')}</p>}
            {!q && list.length === 0 && (
              <p className="msg__none">{translate('No conversations yet. Search for a person by name to start one.')}</p>
            )}

            {q && (
              <>
                <p className="msg__group">{translate('Other users')}</p>
                {others.map((p) => (
                  <button key={p.id} type="button" className={cx('msg__item msg__item--other', p.id === activeId && 'is-active')} onClick={() => open(p.id)}>
                    <Avatar name={p.name} size={40} />
                    <span className="msg__itemtext">
                      <b>{p.name}</b>
                      <span className="msg__itemsub">{translate(ROLE_LABEL[p.role] ?? 'Student')}</span>
                    </span>
                    <span className="msg__write">{translate('Write')}</span>
                  </button>
                ))}
                {others.length === 0 && <p className="msg__none">{translate('Nobody else found.')}</p>}
              </>
            )}
          </div>
        </div>

        <div className="msg__main">
          {!person ? (
            <div className="msg__empty">
              <span className="msg__emptyicon"><MessagesSquare aria-hidden="true" /></span>
              <p>{translate('Choose a conversation or search for a person by name.')}</p>
            </div>
          ) : (
            <>
              <header className="msg__head">
                <Link to="." className="msg__back" aria-label={translate('Back to conversations')} onClick={(e) => { e.preventDefault(); open(null); }}>
                  <ArrowLeft aria-hidden="true" />
                </Link>
                <Avatar name={person.name} size={44} />
                <div className="msg__headtext">
                  <h2>{person.name}</h2>
                  <p>{subline(listed ?? person)}</p>
                </div>
                {profileLink(role, person, listed?.contact) && (
                  <Link to={profileLink(role, person, listed?.contact)} className="msg__profile">
                    <UserRound aria-hidden="true" />
                    <span>{translate('Profile')}</span>
                  </Link>
                )}
              </header>

              <div className="msg__thread" ref={scrollRef} aria-live="polite">
                {!listed?.contact && <p className="msg__note">{translate('You have no course together yet. Write the first message.')}</p>}
                {thread.length === 0 && listed?.contact && <p className="msg__note">{translate('No messages yet. Say hello!')}</p>}
                {rows.map((r) =>
                  r.day ? (
                    <p key={`d${r.day}`} className="msg__day">{dayLabel(r.day)}</p>
                  ) : (
                    <div key={r.id} className={cx('msg__bubble', r.from === me ? 'msg__bubble--mine' : 'msg__bubble--theirs')}>
                      <span className="sr-only">{r.from === me ? translate('You:') : `${person.name}:`} </span>
                      {r.text}
                      <time dateTime={r.time}>{timeOf(r.time)}</time>
                    </div>
                  ),
                )}
              </div>

              <form
                className="msg__compose"
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
              >
                <label className="msg__field">
                  <span className="sr-only">{translate('Message')}</span>
                  <textarea
                    ref={inputRef}
                    rows={lines}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                    placeholder={translate('Write to {name}…', { name: person.name.split(' ')[0] })}
                  />
                </label>
                <button type="submit" className="msg__send" disabled={!draft.trim()}>
                  <SendHorizontal aria-hidden="true" />
                  <span>{translate('Send')}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </>
  );
}
