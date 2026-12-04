import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Lock, Pencil, Plus, Save, Settings2, ShieldCheck, Tag } from 'lucide-react';
import type { PlatformCategory } from '../../types';
import { useAdminData } from '../../context/AdminData';
import { useToast } from '../../context/ToastContext';
import { PLATFORM } from '../../data/admin';
import { AdminMeta } from '../../components/admin/AdminBits';
import { Button } from '../../components/ui/Button';
import { Card, PageHeader, Segmented } from '../../components/ui/Misc';
import { Input, Select, Textarea, Toggle } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Overlay';
import { CATEGORY_ICONS, CATEGORY_TINT } from '../../lib/visual';
import { formatNumber } from '../../lib/format';

type SectionKey = 'roles' | 'general' | 'security' | 'notifications' | 'categories';

const SECTIONS: { key: SectionKey; label: string; icon: typeof Tag }[] = [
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

type Perms = Record<string, { student: boolean; teacher: boolean }>;
const initialPerms: Perms = Object.fromEntries(PERMISSIONS.map((p) => [p.key, { student: p.student, teacher: p.teacher }]));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminSettingsPage() {
  const toast = useToast();
  const { log } = useAdminData();
  const [params, setParams] = useSearchParams();
  const [active, setActive] = useState<SectionKey>('roles');
  const refs = useRef<Partial<Record<SectionKey, HTMLDivElement | null>>>({});

  const [savedPerms, setSavedPerms] = useState(initialPerms);
  const [perms, setPerms] = useState(initialPerms);
  const permsDirty = JSON.stringify(perms) !== JSON.stringify(savedPerms);

  const [general, setGeneral] = useState({ name: 'LearnSpace', email: 'support@learnspace.example', language: 'en', timezone: 'Asia/Yerevan', year: '2026-fall' });
  const [generalErr, setGeneralErr] = useState<{ name?: string; email?: string }>({});

  const [security, setSecurity] = useState({ selfSignup: true, teacherReview: true, courseReview: true, adminTwoFactor: false });
  const [alerts, setAlerts] = useState({ courses: true, applications: true, reports: true, weekly: false });
  const [editing, setEditing] = useState<{ category: PlatformCategory; isNew: boolean } | null>(null);

  const goTo = (key: SectionKey) => {
    setActive(key);
    refs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // "New category" on the dashboard and "Manage" on the categories card link here.
  useEffect(() => {
    const section = params.get('section') as SectionKey | null;
    const wantsNew = params.get('category') === 'new';
    if (wantsNew) setEditing({ category: { id: '', name: '', description: '', courseCount: 0, students: 0 }, isNew: true });
    const target = wantsNew ? 'categories' : section;
    if (target && SECTIONS.some((s) => s.key === target)) {
      setActive(target);
      requestAnimationFrame(() => refs.current[target]?.scrollIntoView({ block: 'start' }));
    }
    if (wantsNew || section) setParams({}, { replace: true });
  }, [params, setParams]);

  const setSecurityFlag = (key: keyof typeof security, label: string, value: boolean) => {
    setSecurity((s) => ({ ...s, [key]: value }));
    log(`turned ${value ? 'on' : 'off'} "${label}"`);
    toast.success(`${label}: ${value ? 'on' : 'off'}`, 'Saved for this demo session only.');
  };

  const saveGeneral = () => {
    const next: typeof generalErr = {};
    if (!general.name.trim()) next.name = 'Enter the platform name';
    if (!EMAIL_RE.test(general.email)) next.email = 'Enter a valid email address';
    setGeneralErr(next);
    if (Object.keys(next).length) return;
    log('updated the general platform settings');
    toast.success('Settings saved', 'Saved for this demo session only.');
  };

  const section = (key: SectionKey) => ({ ref: (el: HTMLDivElement | null) => (refs.current[key] = el), id: `settings-${key}`, className: 'adm-section' });

  return (
    <>
      <PageHeader title="Settings" description={<AdminMeta>Administrator · Platform settings</AdminMeta>} />

      <nav className="adm-section-nav" aria-label="Settings sections">
        {SECTIONS.map((s) => (
          <button key={s.key} type="button" className="chip" aria-pressed={active === s.key} onClick={() => goTo(s.key)}>
            <s.icon aria-hidden="true" />
            {s.label}
          </button>
        ))}
      </nav>

      <div className="grid grid-main-aside mb-20">
        <div {...section('roles')}>
          <Card
            title="Roles and permissions"
            subtitle="What each role can do on the platform. Admin permissions cannot be changed."
            actions={
              <>
                {permsDirty && <Button variant="ghost" size="sm" onClick={() => setPerms(savedPerms)}>Discard</Button>}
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
                  Save
                </Button>
              </>
            }
            padded={false}
          >
            <div className="table-wrap">
              <table className="table adm-perm">
                <caption className="sr-only">Permissions by role</caption>
                <thead>
                  <tr>
                    <th>Permission</th>
                    <th>Student</th>
                    <th>Teacher</th>
                    <th>Admin</th>
                  </tr>
                </thead>
                <tbody>
                  {PERMISSIONS.map((p) => (
                    <tr key={p.key}>
                      <td className="cell-title" style={{ fontWeight: 600 }}>{p.label}</td>
                      {(['student', 'teacher'] as const).map((role) => (
                        <td key={role}>
                          <input
                            type="checkbox"
                            aria-label={`${role === 'student' ? 'Students' : 'Teachers'}: ${p.label}`}
                            checked={perms[p.key][role]}
                            onChange={(e) => setPerms((all) => ({ ...all, [p.key]: { ...all[p.key], [role]: e.target.checked } }))}
                          />
                        </td>
                      ))}
                      <td>
                        <input type="checkbox" aria-label={`Admins: ${p.label}`} checked disabled />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Accounts with this role</td>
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
          <Card title="General" footer={<Button variant="primary" onClick={saveGeneral}>Save</Button>}>
            <div className="stack" style={{ ['--gap' as string]: '16px' }}>
              <Input label="Platform name" value={general.name} onChange={(e) => setGeneral({ ...general, name: e.target.value })} error={generalErr.name} />
              <Input label="Support email" type="email" value={general.email} onChange={(e) => setGeneral({ ...general, email: e.target.value })} error={generalErr.email} />
              <div className="field">
                <span className="field__label">Default language</span>
                <Segmented label="Default language" value={general.language} onChange={(v) => setGeneral({ ...general, language: v })} items={[{ key: 'en', label: 'English' }, { key: 'hy', label: 'Armenian' }]} />
              </div>
              <Select label="Time zone" value={general.timezone} onChange={(e) => setGeneral({ ...general, timezone: e.target.value })} options={[{ value: 'Asia/Yerevan', label: 'Yerevan (UTC+4)' }, { value: 'Europe/Moscow', label: 'Moscow (UTC+3)' }, { value: 'Europe/Paris', label: 'Paris (UTC+1)' }, { value: 'America/Los_Angeles', label: 'Los Angeles (UTC−8)' }]} />
              <Select label="Academic year" value={general.year} onChange={(e) => setGeneral({ ...general, year: e.target.value })} options={[{ value: '2026-fall', label: '2026–2027, fall semester' }, { value: '2027-spring', label: '2026–2027, spring semester' }]} />
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-2 mb-20">
        <div {...section('security')}>
          <Card title="Sign-up and security">
            <div className="settings-list">
              <Toggle label="Self sign-up" description="New students can create an account themselves" checked={security.selfSignup} onChange={(v) => setSecurityFlag('selfSignup', 'Self sign-up', v)} />
              <Toggle label="Review teacher applications" description="The teacher role is granted only after an admin approves it" checked={security.teacherReview} onChange={(v) => setSecurityFlag('teacherReview', 'Review teacher applications', v)} />
              <Toggle label="Review new courses" description="New courses go live only after an admin approves them" checked={security.courseReview} onChange={(v) => setSecurityFlag('courseReview', 'Review new courses', v)} />
              <Toggle label="Two-step verification for admins" description="Admins enter a confirmation code when they sign in" checked={security.adminTwoFactor} onChange={(v) => setSecurityFlag('adminTwoFactor', 'Two-step verification for admins', v)} />
            </div>
          </Card>
        </div>

        <div {...section('notifications')}>
          <Card title="Admin notifications" subtitle="What to tell admins about" footer={<Button variant="primary" onClick={() => toast.success('Notification settings saved', 'Saved for this demo session only.')}>Save</Button>}>
            <div className="settings-list">
              <Toggle label="Course sent for review" description="When a teacher submits a new course or an update" checked={alerts.courses} onChange={(v) => setAlerts({ ...alerts, courses: v })} />
              <Toggle label="Teacher application" description="When someone applies for the teacher role" checked={alerts.applications} onChange={(v) => setAlerts({ ...alerts, applications: v })} />
              <Toggle label="Reported accounts" description="When users report an account or a course" checked={alerts.reports} onChange={(v) => setAlerts({ ...alerts, reports: v })} />
              <Toggle label="Weekly platform summary" description="Sign-ups, activity and completion every Monday" checked={alerts.weekly} onChange={(v) => setAlerts({ ...alerts, weekly: v })} />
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

function CategoriesCard({ onEdit }: { onEdit: (c: PlatformCategory, isNew: boolean) => void }) {
  const { categories } = useAdminData();
  const courses = categories.reduce((n, c) => n + c.courseCount, 0);
  return (
    <Card
      title="Categories"
      subtitle={`${categories.length} categories · ${courses} courses`}
      actions={<Button variant="secondary" size="sm" icon={<Plus />} onClick={() => onEdit({ id: '', name: '', description: '', courseCount: 0, students: 0 }, true)}>Add</Button>}
    >
      <div className="grid grid-2" style={{ ['--gap' as string]: '10px' }}>
        {categories.map((c) => {
          const Icon = CATEGORY_ICONS[c.id as keyof typeof CATEGORY_ICONS] ?? Tag;
          const tint = CATEGORY_TINT[c.id as keyof typeof CATEGORY_TINT] ?? 't-accent';
          return (
            <div key={c.id} className="list-row" style={{ margin: 0, border: '1px solid var(--border)', borderRadius: 18 }}>
              <span className={`list-row__icon ${tint}`}><Icon /></span>
              <div className="grow">
                <div className="list-row__title">{c.name}</div>
                <div className="list-row__sub">{c.courseCount} courses · {formatNumber(c.students)} students</div>
              </div>
              <Button variant="ghost" iconOnly icon={<Pencil />} aria-label={`Edit ${c.name}`} onClick={() => onEdit(c, false)} />
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function CategoryModal({ editing, onClose }: { editing: { category: PlatformCategory; isNew: boolean } | null; onClose: () => void }) {
  const toast = useToast();
  const { categories, saveCategory } = useAdminData();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string>();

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
      title={isNew ? 'New category' : `Edit "${category.name}"`}
      description="Categories group courses in the catalog and in reports."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>{isNew ? 'Add category' : 'Save'}</Button>
        </>
      }
    >
      <div className="stack" style={{ ['--gap' as string]: '16px' }}>
        <Input label="Name" value={name} onChange={(e) => { setName(e.target.value); setError(undefined); }} error={error} required />
        <Textarea label="Description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} hint="Shown under the category name in the catalog" />
      </div>
    </Modal>
  );
}
