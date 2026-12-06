import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Lock, Pencil, Plus, Save, Settings2, ShieldCheck, Tag } from 'lucide-react';

import { LanguageSelect } from '../../i18n/LanguageSelect';
import { useAdminData } from '../../context/AdminData';
import { useToast } from '../../context/ToastContext';
import { PLATFORM } from '../../data/admin';
import { AdminMeta } from '../../components/admin/AdminBits';
import { Button } from '../../components/ui/Button';
import { Card, PageHeader } from '../../components/ui/Misc';
import { Input, Select, Textarea, Toggle } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Overlay';
import { CATEGORY_ICONS, CATEGORY_TINT } from '../../lib/visual';
import { formatNumber } from '../../lib/format';

const SECTIONS = [
  { key: 'roles', label: 'Roles and permissions', icon: ShieldCheck },
  { key: 'general', label: 'General', icon: Settings2 },
  { key: 'security', label: 'Sign-up and security', icon: Lock },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'categories', label: 'Categories', icon: Tag },
];

const PERMISSIONS = [
  { key: 'view', label: 'View courses and enroll', student: true, teacher: true },
  { key: 'create', label: 'Create and edit courses', student: false, teacher: true },
  { key: 'grade', label: 'Grade assignments and quizzes', student: false, teacher: true },
  { key: 'own-reports', label: 'Reports for their own courses', student: false, teacher: true },
  { key: 'platform-reports', label: 'Platform reports', student: false, teacher: false },
  { key: 'approve', label: 'Approve courses', student: false, teacher: false },
  { key: 'users', label: 'Manage users and roles', student: false, teacher: false },
];

const initialPerms = Object.fromEntries(PERMISSIONS.map((p) => [p.key, { student: p.student, teacher: p.teacher }]));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminSettingsPage() {
  const { t: translate } = useLanguage();
  const toast = useToast();
  const { log } = useAdminData();
  const [params, setParams] = useSearchParams();
  const [active, setActive] = useState('roles');
  const refs = useRef({});

  const [savedPerms, setSavedPerms] = useState(initialPerms);
  const [perms, setPerms] = useState(initialPerms);
  const permsDirty = JSON.stringify(perms) !== JSON.stringify(savedPerms);

  const [general, setGeneral] = useState({ name: 'LearnSpace', email: 'support@learnspace.example', timezone: 'Asia/Yerevan', year: '2026-fall' });
  const [generalErr, setGeneralErr] = useState({});

  const [security, setSecurity] = useState({ selfSignup: true, teacherReview: true, courseReview: true, adminTwoFactor: false });
  const [alerts, setAlerts] = useState({ courses: true, applications: true, reports: true, weekly: false });
  const [editing, setEditing] = useState(null);

  const goTo = (key) => {
    setActive(key);
    refs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // "New category" on the dashboard and "Manage" on the categories card link here.
  useEffect(() => {
    const section = params.get('section') ;
    const wantsNew = params.get('category') === 'new';
    if (wantsNew) setEditing({ category: { id: '', name: '', description: '', courseCount: 0, students: 0 }, isNew: true });
    const target = wantsNew ? 'categories' : section;
    if (target && SECTIONS.some((s) => s.key === target)) {
      setActive(target);
      requestAnimationFrame(() => refs.current[target]?.scrollIntoView({ block: 'start' }));
    }
    if (wantsNew || section) setParams({}, { replace: true });
  }, [params, setParams]);

  const setSecurityFlag = (key, label, value) => {
    setSecurity((s) => ({ ...s, [key]: value }));
    log(`turned ${value ? 'on' : 'off'} "${label}"`);
    toast.success(`${label}: ${value ? 'on' : 'off'}`, 'Saved for this demo session only.');
  };

  const saveGeneral = () => {
    const next = {};
    if (!general.name.trim()) next.name = 'Enter the platform name';
    if (!EMAIL_RE.test(general.email)) next.email = 'Enter a valid email address';
    setGeneralErr(next);
    if (Object.keys(next).length) return;
    log('updated the general platform settings');
    toast.success('Settings saved', 'Saved for this demo session only.');
  };

  const section = (key) => ({ ref: (el) => (refs.current[key] = el), id: `settings-${key}`, className: 'adm-section' });

  return (
    <>
      <PageHeader title={translate("Settings")} description={<AdminMeta>{translate("Administrator · Platform settings")}</AdminMeta>} />

      <nav className="adm-section-nav" aria-label={translate("Settings sections")}>
        {SECTIONS.map((s) => (
          <button key={s.key} type="button" className="chip" aria-pressed={active === s.key} onClick={() => goTo(s.key)}>
            <s.icon aria-hidden="true" />
            {translate(s.label)}
          </button>
        ))}
      </nav>

      <div className="grid grid-main-aside mb-20">
        <div {...section('roles')}>
          <Card
            title={translate("Roles and permissions")}
            subtitle={translate("What each role can do on the platform. Admin permissions cannot be changed.")}
            actions={
              <>
                {permsDirty && <Button variant="ghost" size="sm" onClick={() => setPerms(savedPerms)}>{translate("Discard")}</Button>}
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Save />}
                  disabled={!permsDirty}
                  onClick={() => {
                    setSavedPerms(perms);
                    log('updated role permissions');
                    toast.success('Permissions saved', 'Saved for this demo session only.');
                  }}
                >
                  {translate("Save")}
                </Button>
              </>
            }
            padded={false}
          >
            <div className="table-wrap">
              <table className="table adm-perm">
                <caption className="sr-only">{translate("Permissions by role")}</caption>
                <thead>
                  <tr>
                    <th>{translate("Permission")}</th>
                    <th>{translate("Student")}</th>
                    <th>{translate("Teacher")}</th>
                    <th>{translate("Admin")}</th>
                  </tr>
                </thead>
                <tbody>
                  {PERMISSIONS.map((p) => (
                    <tr key={p.key}>
                      <td className="cell-title" style={{ fontWeight: 600 }}>{translate(p.label)}</td>
                      {(['student', 'teacher'] ).map((role) => (
                        <td key={role}>
                          <input
                            type="checkbox"
                            aria-label={`${role === 'student' ? 'Students' : 'Teachers'}: ${translate(p.label)}`}
                            checked={perms[p.key][role]}
                            onChange={(e) => setPerms((all) => ({ ...all, [p.key]: { ...all[p.key], [role]: e.target.checked } }))}
                          />
                        </td>
                      ))}
                      <td>
                        <input type="checkbox" aria-label={`Admins: ${translate(p.label)}`} checked disabled />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>{translate("Accounts with this role")}</td>
                    <td style={{ textAlign: 'center' }}><strong>{formatNumber(PLATFORM.students)}</strong></td>
                    <td style={{ textAlign: 'center' }}><strong>{formatNumber(PLATFORM.teachers)}</strong></td>
                    <td style={{ textAlign: 'center' }}><strong>{PLATFORM.admins}</strong></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </div>

        <div {...section('general')}>
          <Card title={translate("General")} footer={<Button variant="primary" onClick={saveGeneral}>{translate("Save")}</Button>}>
            <div className="stack" style={{ ['--gap' ]: '16px' }}>
              <Input label={translate("Platform name")} value={general.name} onChange={(e) => setGeneral({ ...general, name: e.target.value })} error={generalErr.name} />
              <Input label={translate("Support email")} type="email" value={general.email} onChange={(e) => setGeneral({ ...general, email: e.target.value })} error={generalErr.email} />
              <div className="field">
                <span className="field__label">{translate("Interface language")}</span>
                <LanguageSelect />
              </div>
              <Select label={translate("Time zone")} value={general.timezone} onChange={(e) => setGeneral({ ...general, timezone: e.target.value })} options={[{ value: 'Asia/Yerevan', label: translate("Yerevan (UTC+4)") }, { value: 'Europe/Moscow', label: translate("Moscow (UTC+3)") }, { value: 'Europe/Paris', label: translate("Paris (UTC+1)") }, { value: 'America/Los_Angeles', label: translate("Los Angeles (UTC−8)") }]} />
              <Select label={translate("Academic year")} value={general.year} onChange={(e) => setGeneral({ ...general, year: e.target.value })} options={[{ value: '2026-fall', label: translate("2026–2027, fall semester") }, { value: '2027-spring', label: translate("2026–2027, spring semester") }]} />
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-2 mb-20">
        <div {...section('security')}>
          <Card title={translate("Sign-up and security")}>
            <div className="settings-list">
              <Toggle label={translate("Self sign-up")} description={translate("New students can create an account themselves")} checked={security.selfSignup} onChange={(v) => setSecurityFlag('selfSignup', 'Self sign-up', v)} />
              <Toggle label={translate("Review teacher applications")} description={translate("The teacher role is granted only after an admin approves it")} checked={security.teacherReview} onChange={(v) => setSecurityFlag('teacherReview', 'Review teacher applications', v)} />
              <Toggle label={translate("Review new courses")} description={translate("New courses go live only after an admin approves them")} checked={security.courseReview} onChange={(v) => setSecurityFlag('courseReview', 'Review new courses', v)} />
              <Toggle label={translate("Two-step verification for admins")} description={translate("Admins enter a confirmation code when they sign in")} checked={security.adminTwoFactor} onChange={(v) => setSecurityFlag('adminTwoFactor', 'Two-step verification for admins', v)} />
            </div>
          </Card>
        </div>

        <div {...section('notifications')}>
          <Card title={translate("Admin notifications")} subtitle={translate("What to tell admins about")} footer={<Button variant="primary" onClick={() => toast.success('Notification settings saved', 'Saved for this demo session only.')}>{translate("Save")}</Button>}>
            <div className="settings-list">
              <Toggle label={translate("Course sent for review")} description={translate("When a teacher submits a new course or an update")} checked={alerts.courses} onChange={(v) => setAlerts({ ...alerts, courses: v })} />
              <Toggle label={translate("Teacher application")} description={translate("When someone applies for the teacher role")} checked={alerts.applications} onChange={(v) => setAlerts({ ...alerts, applications: v })} />
              <Toggle label={translate("Reported accounts")} description={translate("When users report an account or a course")} checked={alerts.reports} onChange={(v) => setAlerts({ ...alerts, reports: v })} />
              <Toggle label={translate("Weekly platform summary")} description={translate("Sign-ups, activity and completion every Monday")} checked={alerts.weekly} onChange={(v) => setAlerts({ ...alerts, weekly: v })} />
            </div>
          </Card>
        </div>
      </div>

      <div {...section('categories')}>
        <CategoriesCard onEdit={(category, isNew) => setEditing({ category, isNew })} />
      </div>

      <CategoryModal editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function CategoriesCard({ onEdit }) {
  const { t: translate } = useLanguage();
  const { categories } = useAdminData();
  const courses = categories.reduce((n, c) => n + c.courseCount, 0);
  return (
    <Card
      title={translate("Categories")}
      subtitle={translate("Categories: {categories} · Courses: {courses}", { categories: categories.length, courses })}
      actions={<Button variant="secondary" size="sm" icon={<Plus />} onClick={() => onEdit({ id: '', name: '', description: '', courseCount: 0, students: 0 }, true)}>{translate("Add")}</Button>}
    >
      <div className="grid grid-2" style={{ ['--gap' ]: '10px' }}>
        {categories.map((c) => {
          const Icon = CATEGORY_ICONS[c.id ] ?? Tag;
          const tint = CATEGORY_TINT[c.id ] ?? 't-accent';
          return (
            <div key={c.id} className="list-row" style={{ margin: 0, border: '1px solid var(--border)', borderRadius: 18 }}>
              <span className={`list-row__icon ${tint}`}><Icon /></span>
              <div className="grow">
                <div className="list-row__title">{c.name}</div>
                <div className="list-row__sub">{translate("Courses: {courses} · Students: {students}", { courses: c.courseCount, students: formatNumber(c.students) })}</div>
              </div>
              <Button variant="ghost" iconOnly icon={<Pencil />} aria-label={`Edit ${c.name}`} onClick={() => onEdit(c, false)} />
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function CategoryModal({ editing, onClose }) {
  const { t: translate } = useLanguage();
  const toast = useToast();
  const { categories, saveCategory } = useAdminData();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState();

  useEffect(() => {
    setName(editing?.category.name ?? '');
    setDescription(editing?.category.description ?? '');
    setError(undefined);
  }, [editing]);

  if (!editing) return null;
  const { category, isNew } = editing;

  const save = () => {
    const clean = name.trim();
    if (!clean) return setError('Enter a name');
    if (categories.some((c) => c.id !== category.id && c.name.toLowerCase() === clean.toLowerCase())) return setError('A category with this name already exists');
    let id = category.id;
    if (isNew) {
      const base = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'category';
      id = base;
      for (let n = 2; categories.some((c) => c.id === id); n++) id = `${base}-${n}`;
    }
    saveCategory({ ...category, id, name: clean, description: description.trim() }, isNew);
    toast.success(isNew ? 'Category added' : 'Category saved', isNew ? `"${clean}" is ready for new courses.` : undefined);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? translate("New category") : `Edit "${category.name}"`}
      description={translate("Categories group courses in the catalog and in reports.")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{translate("Cancel")}</Button>
          <Button variant="primary" onClick={save}>{isNew ? translate("Add category") : translate("Save")}</Button>
        </>
      }
    >
      <div className="stack" style={{ ['--gap' ]: '16px' }}>
        <Input label={translate("Name")} value={name} onChange={(e) => { setName(e.target.value); setError(undefined); }} error={error} required />
        <Textarea label={translate("Description")} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} hint={translate("Shown under the category name in the catalog")} />
      </div>
    </Modal>
  );
}
