import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, Download, Ellipsis, KeyRound, Repeat, UserCheck, UserPlus, Users, UserX, X } from 'lucide-react';

import { NOW, useAdminData } from '../../context/AdminData';
import { useToast } from '../../context/ToastContext';
import { ADMIN_USER, PLATFORM } from '../../data/admin';
import { AccountBadge, AdminMeta, ROLE_NAME, RoleBadge } from '../../components/admin/AdminBits';
import { Button } from '../../components/ui/Button';
import { Avatar, Card, EmptyState, Notice, PageHeader, Pagination, Person, Tabs } from '../../components/ui/Misc';
import { Checkbox, Input, Select } from '../../components/ui/Field';
import { SearchBar } from '../../components/ui/SearchBar';
import { ConfirmDialog, Dropdown, Modal } from '../../components/ui/Overlay';
import { TODAY, formatDate, formatNumber, formatShortDate, relativeTime } from '../../lib/format';

const PAGE = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ['student', 'teacher', 'admin'];
const STATUSES = ['active', 'pending', 'blocked'];

function shortDate(iso) {
  const y = new Date(iso).getFullYear();
  return `${formatShortDate(iso)}${y !== TODAY.getFullYear() ? `, ${y}` : ''}`;
}

function freshMetrics(role) {
  if (role === 'teacher') return [{ label: 'Courses', value: '0' }, { label: 'Students', value: '0' }, { label: 'Rating', value: '—' }];
  if (role === 'admin') return [{ label: 'Approvals', value: '0' }, { label: 'Actions', value: '0' }, { label: 'Reports', value: '0' }];
  return [{ label: 'Courses', value: '0' }, { label: 'Average', value: '—' }, { label: 'Lessons', value: '0' }];
}

export function AdminUsersPage() {
  const { language, t: translate } = useLanguage();
  const toast = useToast();
  const { users, updateUser, log } = useAdminData();
  const [params, setParams] = useSearchParams();
  // Start on students; links that look for one person (?q=, ?user=) search everyone. "All" is the last tab.
  const [tab, setTab] = useState(() => (params.get('q') || params.get('user') ? 'all' : 'student'));
  const [q, setQ] = useState(params.get('q') ?? '');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState(new Set());
  const [openId, setOpenId] = useState(params.get('user') ?? 's1');
  const [creating, setCreating] = useState(params.get('new') === '1');
  const [blocking, setBlocking] = useState(null);

  // Links from the dashboard, notifications and the top search bar land here with query params.
  useEffect(() => {
    const query = params.get('q');
    if (query !== null) {
      setQ(query);
      setTab('all');
      setPage(1);
    }
    const user = params.get('user');
    if (user) setOpenId(user);
    const st = params.get('status');
    if (st && (STATUSES ).includes(st)) setStatus(st );
    if (params.get('new') === '1') setCreating(true);
  }, [params]);

  const counts = {
    all: users.length,
    student: users.filter((u) => u.role === 'student').length,
    teacher: users.filter((u) => u.role === 'teacher').length,
    admin: users.filter((u) => u.role === 'admin').length,
    blocked: users.filter((u) => u.status === 'blocked').length,
  };

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users.filter(
      (u) =>
        (tab === 'all' || (tab === 'blocked' ? u.status === 'blocked' : u.role === tab)) &&
        (status === 'all' || u.status === status) &&
        (!term || u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)),
    );
  }, [users, tab, status, q]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pageCount);
  const visible = rows.slice((current - 1) * PAGE, current * PAGE);
  const allVisibleChecked = visible.length > 0 && visible.every((u) => checked.has(u.id));
  const someVisibleChecked = visible.some((u) => checked.has(u.id));
  const selection = users.filter((u) => checked.has(u.id));
  const openUser = users.find((u) => u.id === openId);
  // With the details panel open, courses and join date move to the panel to keep the table narrow.
  const wide = !openUser;

  const toggle = (id) =>
    setChecked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleVisible = () =>
    setChecked((s) => {
      const next = new Set(s);
      visible.forEach((u) => (allVisibleChecked ? next.delete(u.id) : next.add(u.id)));
      return next;
    });

  const changeRole = (list, role) => {
    const targets = list.filter((u) => u.id !== ADMIN_USER.id && u.role !== role);
    if (targets.length === 0) {
      toast.info('Nothing to change', `The selected accounts already have the ${ROLE_NAME[role].toLowerCase()} role or include your own account.`);
      return;
    }
    targets.forEach((u) => updateUser(u.id, { role, metrics: freshMetrics(role), courses: role === 'admin' ? null : 0 }));
    log(targets.length === 1 ? `changed ${targets[0].name}'s role to ${ROLE_NAME[role].toLowerCase()}` : `changed the role of ${targets.length} users to ${ROLE_NAME[role].toLowerCase()}`);
    toast.success('Role updated', targets.length === 1 ? `${targets[0].name} is now a ${ROLE_NAME[role].toLowerCase()}.` : `${targets.length} accounts updated.`);
  };

  const block = (list) => {
    list.forEach((u) => updateUser(u.id, { status: 'blocked' }));
    log(list.length === 1 ? `blocked ${list[0].name}` : `blocked ${list.length} accounts`);
    toast.warning(list.length === 1 ? 'Account blocked' : `${list.length} accounts blocked`, 'They can no longer sign in.');
    setChecked(new Set());
  };

  const askBlock = (list) => {
    const targets = list.filter((u) => u.id !== ADMIN_USER.id && u.status !== 'blocked');
    if (targets.length === 0) toast.info('Nothing to block', 'The selection is already blocked or is your own account.');
    else setBlocking(targets);
  };

  const unblock = (u) => {
    updateUser(u.id, { status: 'active' }, `unblocked ${u.name}`);
    toast.success('Account unblocked', `${u.name} can sign in again.`);
  };

  const closeCreate = () => {
    setCreating(false);
    if (params.has('new')) setParams({}, { replace: true });
  };

  return (
    <>
      <PageHeader
        title={translate("Users")}
        description={<AdminMeta>{translate("Administrator ·")} {translate("Accounts: {count} · +{newCount} this month", { count: formatNumber(PLATFORM.users), newCount: PLATFORM.usersThisMonth })}</AdminMeta>}
        actions={
          <>
            <Button variant="secondary" icon={<Download />} onClick={() => toast.info('Export started', 'This is a demo, so no CSV file is created.')}>{translate("Export CSV")}</Button>
            <Button variant="primary" icon={<UserPlus />} onClick={() => setCreating(true)}>{translate("New user")}</Button>
          </>
        }
      />

      <div className="adm-toolbar">
        <Tabs
          label={translate("Filter by role")}
          value={tab}
          onChange={(k) => {
            setTab(k);
            setPage(1);
          }}
          items={[
            { key: 'student', label: translate("Students"), count: counts.student },
            { key: 'teacher', label: translate("Teachers"), count: counts.teacher },
            { key: 'admin', label: translate("Admins"), count: counts.admin },
            { key: 'blocked', label: translate("Blocked"), count: counts.blocked },
            { key: 'all', label: translate("All"), count: counts.all },
          ]}
        />
      </div>

      <div className={openUser ? 'grid grid-main-aside' : undefined}>
        <Card padded={false} className="adm-users">
          <div className="filters-bar" style={{ padding: 16 }}>
            <SearchBar
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(1);
              }}
              placeholder={translate("Search by name or email")}
            />
            <Select
              aria-label={translate("Status")}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value );
                setPage(1);
              }}
              options={[{ value: 'all', label: translate("All statuses") }, { value: 'active', label: translate("Active") }, { value: 'pending', label: translate("Pending") }, { value: 'blocked', label: translate("Blocked") }]}
            />
          </div>

          {selection.length > 0 && (
            <div className="adm-bulk" role="region" aria-label={translate("Bulk actions")}>
              <strong className="small" style={{ color: 'var(--navy-900)' }}>{selection.length} {translate("selected")}</strong>
              <Dropdown
                align="left"
                trigger={({ toggle: open, open: isOpen }) => (
                  <Button variant="secondary" size="sm" icon={<Repeat />} onClick={open} aria-expanded={isOpen}>{translate("Change role")}</Button>
                )}
              >
                {(close) =>
                  ROLES.map((r) => (
                    <button key={r} type="button" className="dropdown__item" onClick={() => { changeRole(selection, r); close(); }}>
                      {translate("Change role to {role}", { role: translate(ROLE_NAME[r]) })}
                    </button>
                  ))
                }
              </Dropdown>
              <Button variant="secondary" size="sm" icon={<Ban />} onClick={() => askBlock(selection)}>{translate("Block")}</Button>
              <Button variant="ghost" size="sm" onClick={() => setChecked(new Set())}>{translate("Clear selection")}</Button>
            </div>
          )}

          {rows.length === 0 ? (
            <EmptyState icon={<Users size={24} />} title={translate("No users found")} text={translate("Try another search or filter.")} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">{translate("Platform users")}</caption>
                <thead>
                  <tr>
                    <th className="adm-check-col">
                      <input
                        type="checkbox"
                        aria-label={translate("Select all users on this page")}
                        checked={allVisibleChecked}
                        ref={(el) => {
                          if (el) el.indeterminate = someVisibleChecked && !allVisibleChecked;
                        }}
                        onChange={toggleVisible}
                      />
                    </th>
                    <th>{translate("User")}</th>
                    <th>{translate("Role")}</th>
                    {wide && <th style={{ textAlign: 'right' }}>{translate("Courses")}</th>}
                    {wide && <th>{translate("Joined")}</th>}
                    <th>{translate("Last sign-in")}</th>
                    <th>{translate("Status")}</th>
                    <th><span className="sr-only">{translate("Actions")}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((u) => (
                    <tr
                      key={u.id}
                      className={u.id === openId ? 'is-clickable is-selected' : 'is-clickable'}
                      onClick={() => setOpenId(u.id)}
                      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && setOpenId(u.id)}
                      tabIndex={0}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" aria-label={`Select ${u.name}`} checked={checked.has(u.id)} onChange={() => toggle(u.id)} />
                      </td>
                      <td style={{ maxWidth: 280 }}><Person name={u.name} sub={u.email} size={34} /></td>
                      <td><RoleBadge role={u.role} /></td>
                      {wide && <td className="num">{u.courses ?? '—'}</td>}
                      {wide && <td className="nowrap">{shortDate(u.joinedAt)}</td>}
                      <td className="nowrap small">{u.lastSeen ? relativeTime(u.lastSeen, language) : '—'}</td>
                      <td><AccountBadge status={u.status} /></td>
                      <td onClick={(e) => e.stopPropagation()} style={{ width: 52 }}>
                        <Dropdown
                          trigger={({ toggle: open, open: isOpen }) => (
                            <button type="button" className="icon-btn" style={{ width: 34, height: 34 }} onClick={open} aria-expanded={isOpen} aria-label={`Actions for ${u.name}`}>
                              <Ellipsis />
                            </button>
                          )}
                        >
                          {(close) => (
                            <>
                              <button type="button" className="dropdown__item" onClick={() => { setOpenId(u.id); close(); }}><Users />{translate("Open details")}</button>
                              <button type="button" className="dropdown__item" onClick={() => { toast.info('Password reset link sent', `In this demo no email reaches ${u.email}.`); close(); }}><KeyRound />{translate("Reset password")}</button>
                              {u.id !== ADMIN_USER.id && (
                                <>
                                  <div className="dropdown__sep" />
                                  {u.status === 'blocked' ? (
                                    <button type="button" className="dropdown__item" onClick={() => { unblock(u); close(); }}><UserCheck />{translate("Unblock")}</button>
                                  ) : (
                                    <button type="button" className="dropdown__item dropdown__item--danger" onClick={() => { askBlock([u]); close(); }}><Ban />{translate("Block account")}</button>
                                  )}
                                </>
                              )}
                            </>
                          )}
                        </Dropdown>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ padding: 16, borderTop: '1px solid var(--border)' }}>
            {pageCount > 1 ? (
              <Pagination page={current} pageCount={pageCount} onChange={setPage} total={rows.length} pageSize={PAGE} />
            ) : (
              <span className="small muted">{translate("Showing {visible} of {sample} sample accounts. Platform total: {total}.", { visible: rows.length, sample: users.length, total: formatNumber(PLATFORM.users) })}</span>
            )}
          </div>
        </Card>

        {openUser && (
          <UserCard
            key={openUser.id}
            user={openUser}
            onClose={() => setOpenId(null)}
            onChangeRole={(r) => changeRole([openUser], r)}
            onBlock={() => askBlock([openUser])}
            onUnblock={() => unblock(openUser)}
          />
        )}
      </div>

      <NewUserModal
        open={creating}
        onClose={closeCreate}
        onCreated={(id) => {
          setTab('all');
          setStatus('all');
          setQ('');
          setPage(1);
          setOpenId(id);
        }}
      />

      <ConfirmDialog
        open={blocking !== null}
        onClose={() => setBlocking(null)}
        onConfirm={() => blocking && block(blocking)}
        title={blocking?.length === 1 ? `Block ${blocking[0].name}?` : `Block ${blocking?.length ?? 0} accounts?`}
        text={translate("Blocked users are signed out and cannot sign in until an admin unblocks them. Their courses and grades are kept.")}
        confirmLabel={translate("Block")}
      />
    </>
  );
}

function UserCard({ user, onClose, onChangeRole, onBlock, onUnblock }) {
  const { language, t: translate } = useLanguage();
  const toast = useToast();
  const { updateUser } = useAdminData();
  const [role, setRole] = useState(user.role);
  const isSelf = user.id === ADMIN_USER.id;

  const approve = () => {
    updateUser(user.id, { status: 'active', courses: 0, metrics: freshMetrics('teacher'), application: undefined, activity: [{ text: 'Teacher application approved', time: NOW }, ...user.activity] }, `approved ${user.name}'s teacher application`);
    toast.success('Application approved', `${user.name} can now create courses.`);
  };
  const decline = () => {
    updateUser(user.id, { role: 'student', status: 'active', courses: 0, metrics: freshMetrics('student'), application: undefined, activity: [{ text: 'Teacher application declined', time: NOW }, ...user.activity] }, `declined ${user.name}'s teacher application`);
    toast.info('Application declined', `${user.name} keeps a student account.`);
  };

  return (
    <aside className="card adm-aside" aria-label={`${user.name}: account details`}>
      <div className="card__body stack" style={{ ['--gap' ]: '18px', paddingTop: 20 }}>
        <div className="adm-user-head">
          <Avatar name={user.name} size={52} />
          <div className="grow">
            <h2>{user.name}</h2>
            <div className="xs muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={user.email}>{user.email}</div>
            <div className="row row--wrap" style={{ ['--gap' ]: '6px', marginTop: 8 }}>
              <RoleBadge role={user.role} />
              <AccountBadge status={user.status} />
            </div>
          </div>
          <button type="button" className="icon-btn" style={{ width: 34, height: 34 }} onClick={onClose} aria-label={translate("Close details")}><X /></button>
        </div>

        {user.application && (
          <Notice tone="warning">
            {translate("Applied to teach")} <strong>{user.application.subject}</strong> on {formatDate(user.application.appliedAt, true, language)}.
          </Notice>
        )}

        <div className="adm-metrics">
          {user.metrics.map((m) => (
            <div key={m.label}>
              <strong>{m.value}</strong>
              <span>{translate(m.label)}</span>
            </div>
          ))}
        </div>

        <dl className="kv" style={{ margin: 0 }}>
          <dt>{translate("Joined")}</dt>
          <dd>{formatDate(user.joinedAt, true, language)}</dd>
          <dt>{translate("Last sign-in")}</dt>
          <dd>{user.lastSeen ? relativeTime(user.lastSeen, language) : translate("Never")}</dd>
          <dt>{translate("Language")}</dt>
          <dd>{translate(user.language)}</dd>
          <dt>{translate("Two-step verification")}</dt>
          <dd>{user.twoFactor ? translate("On") : translate("Off")}</dd>
        </dl>

        <div className="stack" style={{ ['--gap' ]: '10px' }}>
          <span className="adm-subhead">{translate("Recent activity")}</span>
          {user.activity.length === 0 ? (
            <span className="small muted">{translate("No activity in the last 30 days.")}</span>
          ) : (
            <div className="adm-timeline">
              {user.activity.slice(0, 4).map((a) => (
                <div key={a.text + a.time}>
                  <i aria-hidden="true" />
                  <span>{translate(a.text)}</span>
                  <span>{relativeTime(a.time, language)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {user.status === 'pending' ? (
          <div className="stack" style={{ ['--gap' ]: '8px' }}>
            <Button variant="primary" block icon={<UserCheck />} onClick={approve}>{translate("Approve application")}</Button>
            <Button variant="secondary" block icon={<UserX />} onClick={decline}>{translate("Decline")}</Button>
          </div>
        ) : (
          <>
            <Select
              label={translate("Role")}
              value={role}
              disabled={isSelf}
              hint={isSelf ? translate("You cannot change your own role.") : undefined}
              onChange={(e) => setRole(e.target.value )}
              options={ROLES.map((r) => ({ value: r, label: translate(ROLE_NAME[r]) }))}
            />
            <div className="stack" style={{ ['--gap' ]: '8px' }}>
              <Button variant="primary" block disabled={role === user.role} onClick={() => onChangeRole(role)}>{translate("Save changes")}</Button>
              <Button variant="secondary" block icon={<KeyRound />} onClick={() => toast.info('Password reset link sent', `In this demo no email reaches ${user.email}.`)}>{translate("Reset password")}</Button>
              {!isSelf &&
                (user.status === 'blocked' ? (
                  <Button variant="secondary" block icon={<UserCheck />} onClick={onUnblock}>{translate("Unblock account")}</Button>
                ) : (
                  <Button variant="ghost" block icon={<Ban />} onClick={onBlock} style={{ color: 'var(--danger-600)' }}>{translate("Block account")}</Button>
                ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

function NewUserModal({ open, onClose, onCreated }) {
  const { t: translate } = useLanguage();
  const toast = useToast();
  const { users, addUser } = useAdminData();
  const [form, setForm] = useState({ name: '', email: '', role: 'student' , invite: true });
  const [errors, setErrors] = useState({});

  const submit = () => {
    const next = {};
    const name = form.name.trim().replace(/\s+/g, ' ');
    const email = form.email.trim().toLowerCase();
    if (name.split(' ').length < 2) next.name = 'Enter a first and last name';
    if (!EMAIL_RE.test(email)) next.email = 'Enter a valid email address';
    else if (users.some((u) => u.email.toLowerCase() === email)) next.email = 'An account with this email already exists';
    setErrors(next);
    if (Object.keys(next).length) return;
    const id = `u-${Date.now()}`;
    addUser({
      id,
      name,
      email,
      role: form.role,
      status: 'active',
      courses: form.role === 'admin' ? null : 0,
      joinedAt: NOW,
      twoFactor: false,
      language: 'English',
      metrics: freshMetrics(form.role),
      activity: [{ text: 'Account created by an admin', time: NOW }],
    });
    toast.success('User added', form.invite ? 'In this demo the invitation email is not sent.' : 'They can sign in once they set a password.');
    setForm({ name: '', email: '', role: 'student', invite: true });
    setErrors({});
    onCreated(id);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={translate("New user")}
      description={translate("Create an account and choose what the person can do.")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{translate("Cancel")}</Button>
          <Button variant="primary" icon={<UserPlus />} onClick={submit}>{translate("Add user")}</Button>
        </>
      }
    >
      <div className="stack" style={{ ['--gap' ]: '16px' }}>
        <Input label={translate("Full name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} autoComplete="off" required />
        <Input label={translate("Email")} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} placeholder="name@learnspace.example" autoComplete="off" required />
        <Select label={translate("Role")} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value  })} options={ROLES.map((r) => ({ value: r, label: translate(ROLE_NAME[r]) }))} />
        <Checkbox label={translate("Send an invitation email")} checked={form.invite} onChange={(e) => setForm({ ...form, invite: e.target.checked })} />
      </div>
    </Modal>
  );
}
