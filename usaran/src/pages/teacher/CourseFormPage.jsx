import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Award, Calendar, Check, ChevronDown, CircleCheck, CloudUpload, Eye, FileText, Globe, Image, Languages,
  LibraryBig, Link as LinkIcon, Plus, Save, Send, SlidersHorizontal, Tag, Target, Trash2, Upload, UserPlus, X,
} from 'lucide-react';

import { categories, difficultyLabel, getCourse } from '../../data/courses';
import { useToast } from '../../context/ToastContext';
import { ShellTitle } from '../../components/layout/AppShell';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState, Thumb } from '../../components/ui/Misc';
import { IconBox } from '../../components/ui/Visual';
import { CATEGORY_ICONS, categoryImage, SCENES } from '../../lib/visual';
import { cx } from '../../lib/format';
import { addCourseCategory, courseCategories, currentTeacherId, useLms } from '../../lib/lms';

/** Suggested covers: local category photos and a study scene. */
const COVERS = [
  { src: categoryImage('programming'), label: 'Code on a laptop' },
  { src: categoryImage('math'), label: 'Mathematics' },
  { src: categoryImage('design'), label: 'Design sketches' },
  { src: categoryImage('science'), label: 'Science lab' },
  { src: SCENES.study, label: 'Students at a laptop' },
];

const SHORT_CAT = {
  programming: 'Programming', design: 'Design', math: 'Mathematics', ai: 'AI',
  data: 'Data analysis', languages: 'Languages', science: 'Sciences', business: 'Business',
};


/* No "Locked" option: a course that is not published yet is a draft, and only its teacher can see it. */
const VISIBILITY = [
  { key: 'public', name: 'Public', icon: Globe, hint: 'Catalog', hintIcon: LibraryBig },
  { key: 'link', name: 'Unlisted', icon: LinkIcon, hint: 'Link only', hintIcon: LinkIcon },
];

/** Accessible on/off switch (44px target). */
function Switch({ id, checked, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} className="tc-switch" onClick={() => onChange(!checked)}>
      <span className="tc-switch__track"><span className="tc-switch__knob" /></span>
    </button>
  );
}

function SectionTitle({ id, icon, children }) {
  return (
    <div className="tc-sec-title">
      <IconBox icon={icon} size="md" />
      <h2 id={id}>{children}</h2>
    </div>
  );
}

export function CourseFormPage() {
  const { t: translate, language } = useLanguage();
  useLms();
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const existing = id ? getCourse(id) : undefined;
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    title: existing?.title ?? '',
    shortDescription: existing?.shortDescription ?? '',
    description: existing?.description ?? '',
    category: (existing?.category ?? 'programming') ,
    difficulty: (existing?.difficulty ?? 'beginner') ,
    language: existing?.language ?? 'English',
    image: existing?.image ?? COVERS[0].src,
    startDate: '2026-11-02',
  });
  const [objectives, setObjectives] = useState(existing?.objectives ?? ['']);
  const [visibility, setVisibility] = useState('public');
  const [openEnroll, setOpenEnroll] = useState(true);
  const [certificate, setCertificate] = useState(true);
  const [errors, setErrors] = useState({});
  const [dragOver, setDragOver] = useState(false);
  const [newCat, setNewCat] = useState(null); // { name, error } while the "new category" field is open
  const objectUrl = useRef(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => () => { if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); }, []);

  if (isEdit && (!existing || existing.teacherId !== currentTeacherId())) {
    return <div className="tc-card"><EmptyState title={translate("Course not found")} action={<ButtonLink to="/teacher/courses">{translate("My courses")}</ButtonLink>} /></div>;
  }

  /** Local preview only: the file is not uploaded in this demo. */
  const pickFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);
    set('image', objectUrl.current);
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    pickFile(e.dataTransfer.files?.[0]);
  };

  const validate = () => {
    const n = {};
    if (form.title.trim().length < 5) n.title = 'At least 5 characters';
    if (form.shortDescription.trim().length < 20) n.shortDescription = 'At least 20 characters';
    if (objectives.filter((o) => o.trim()).length === 0) n.objectives = 'Add at least one goal';
    setErrors(n);
    return Object.keys(n).length === 0;
  };

  const save = (publish) => (e) => {
    e?.preventDefault();
    if (!validate()) {
      toast.warning('Check the form', 'Some fields need attention.');
      return;
    }
    toast.success(publish ? 'Course published' : 'Draft saved', 'Demo: nothing is saved to a server.');
    navigate(isEdit ? `/teacher/courses/${id}` : '/teacher/courses');
  };

  const CatIcon = CATEGORY_ICONS[form.category] ?? Tag;
  const allCategories = courseCategories(categories);

  const saveCategory = () => {
    const res = addCourseCategory(newCat?.name ?? '', categories);
    if (res.error) return setNewCat({ ...newCat, error: res.error });
    set('category', res.category.id);
    setNewCat(null);
    toast.success('Category added', res.category.name);
  };
  const covers = existing && !COVERS.some((c) => c.src === existing.image) ? [{ src: existing.image, label: 'Current cover' }, ...COVERS] : COVERS;
  const updated = existing ? new Date(existing.updatedAt) : null;
  const live = existing?.status === 'published';

  return (
    <div className="tc-page">
      <ShellTitle
        title={isEdit ? translate("Edit course") : translate("New course")}
        meta={
          existing ? (
            <><CatIcon aria-hidden="true" /><b>{existing.title}</b><span className="tc-dot" aria-hidden="true" />{translate("Updated")} {updated.toLocaleDateString(language === "en" ? "en-GB" : language, { day: "numeric", month: "long" })}</>
          ) : (
            <><FileText aria-hidden="true" /><b>{translate("Draft")}</b></>
          )
        }
      />

      <form aria-label={translate("Course form")} className="tc-form" onSubmit={save(false)} noValidate>
        <Link to={existing ? `/teacher/courses/${existing.id}` : '/teacher/courses'} className="tc-back"><ArrowLeft aria-hidden="true" />{existing ? translate("Course") : translate("Courses")}</Link>

        <section aria-labelledby="s-basics" className="tc-card tc-form__sec">
          <SectionTitle id="s-basics" icon={<FileText />}>{translate("Basics")}</SectionTitle>
          <label className="tc-field">
            <span className="tc-field__label">{translate("Title")}<span className="tc-count">{form.title.length}/90</span></span>
            <input className="input tc-input" type="text" value={form.title} maxLength={90} onChange={(e) => set('title', e.target.value)} aria-invalid={!!errors.title} placeholder={translate("e.g. Web Development Fundamentals")} />
            {errors.title && <span className="field__error">{errors.title}</span>}
          </label>
          <label className="tc-field">
            <span className="tc-field__label">{translate("Short description")}<span className="tc-count">{form.shortDescription.length}/160</span></span>
            <textarea className="textarea tc-textarea" rows={2} maxLength={160} value={form.shortDescription} onChange={(e) => set('shortDescription', e.target.value)} aria-invalid={!!errors.shortDescription} />
            {errors.shortDescription && <span className="field__error">{errors.shortDescription}</span>}
          </label>
          <label className="tc-field">
            <span className="tc-field__label">{translate("Full description")}</span>
            <textarea className="textarea tc-textarea" rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </label>
          <div role="group" aria-labelledby="l-cat" className="tc-field">
            <span id="l-cat" className="tc-field__label">{translate("Category")}</span>
            <div className="tc-picks">
              {allCategories.map((c) => {
                const Icon = CATEGORY_ICONS[c.id] ?? Tag;
                const on = form.category === c.id;
                return (
                  <button key={c.id} type="button" className={cx('tc-pick', on && 'is-on')} aria-pressed={on} onClick={() => set('category', c.id)} title={translate(c.name)}>
                    <span className="tc-pick__icon"><Icon aria-hidden="true" /></span>
                    <span className="tc-grow tc-pick__name">{SHORT_CAT[c.id] ? translate(SHORT_CAT[c.id]) : c.name}</span>
                    {on && <CircleCheck aria-hidden="true" className="tc-pick__check" />}
                  </button>
                );
              })}
              {!newCat && (
                <button type="button" className="tc-pick tc-pick--add" onClick={() => setNewCat({ name: '', error: '' })}>
                  <span className="tc-pick__icon"><Plus aria-hidden="true" /></span>
                  <span className="tc-grow tc-pick__name">{translate("New category")}</span>
                </button>
              )}
            </div>
            {newCat && (
              <div className="tc-newcat">
                <span className="tc-iconfield tc-grow">
                  <Tag aria-hidden="true" />
                  <input
                    className="input tc-input"
                    type="text"
                    autoFocus
                    maxLength={40}
                    value={newCat.name}
                    aria-label={translate("Category name")}
                    aria-invalid={!!newCat.error}
                    placeholder={translate("Category name")}
                    onChange={(e) => setNewCat({ name: e.target.value, error: '' })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); saveCategory(); }
                      if (e.key === 'Escape') setNewCat(null);
                    }}
                  />
                </span>
                <button type="button" className="btn btn--primary" onClick={saveCategory}><Plus aria-hidden="true" />{translate("Add")}</button>
                <button type="button" className="tc-iconbtn" aria-label={translate("Cancel")} onClick={() => setNewCat(null)}><X /></button>
                {newCat.error && <span className="field__error tc-newcat__error">{translate(newCat.error)}</span>}
              </div>
            )}
          </div>
          <div role="group" aria-labelledby="l-level" className="tc-field">
            <span id="l-level" className="tc-field__label">{translate("Level")}</span>
            <div className="tc-seg tc-seg--3">
              {(Object.entries(difficultyLabel) ).map(([key, name], i) => {
                const on = form.difficulty === key;
                return (
                  <button key={key} type="button" aria-pressed={on} className={cx('tc-seg__btn', on && 'is-on')} onClick={() => set('difficulty', key)}>
                    <span className="tc-lvl" aria-hidden="true">
                      {[6, 11, 16].map((h, j) => <span key={h} className={cx(j <= i && 'is-fill')} style={{ height: h }} />)}
                    </span>
                    {translate(name)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section aria-labelledby="s-goals" className="tc-card tc-form__sec">
          <SectionTitle id="s-goals" icon={<Target />}>{translate("Goals")}</SectionTitle>
          <div className="tc-goals">
            {objectives.map((o, i) => (
              <div key={i} className="tc-goal">
                <span className="tc-goal__n" aria-hidden="true">{i + 1}</span>
                <input className="input tc-input tc-grow" value={o} aria-label={`Goal ${i + 1}`} placeholder={translate("e.g. Build an interactive page")} onChange={(e) => setObjectives((l) => l.map((x, j) => (j === i ? e.target.value : x)))} />
                <button type="button" className="tc-iconbtn" aria-label={`Remove goal ${i + 1}`} disabled={objectives.length === 1} onClick={() => setObjectives((l) => l.filter((_, j) => j !== i))}><Trash2 /></button>
              </div>
            ))}
            {errors.objectives && <span className="field__error">{errors.objectives}</span>}
            <button type="button" className="tc-dashed-btn tc-dashed-btn--tall" onClick={() => setObjectives((l) => [...l, ''])} disabled={objectives.length >= 8}><Plus aria-hidden="true" />{translate("Add goal")}</button>
          </div>
        </section>

        <section aria-labelledby="s-cover" className="tc-card tc-form__sec">
          <SectionTitle id="s-cover" icon={<Image />}>{translate("Cover image")}</SectionTitle>
          <div
            className={cx('tc-drop', dragOver && 'is-over')}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
          >
            <div className="tc-drop__img">
              <Thumb src={form.image} alt={translate("Current cover")} className="tc-fill" />
              <span className="tc-drop__scrim" />
              <div className="tc-drop__bar">
                <span className="tc-drop__hint"><CloudUpload aria-hidden="true" />{translate("Drop a photo here")}</span>
                <span className="tc-grow" />
                <span className="tc-glass-chip">16:9</span>
                <label className="tc-pill tc-pill--white">
                  <Upload aria-hidden="true" />{translate("Change")}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
                </label>
              </div>
            </div>
          </div>
          <div role="group" aria-label={translate("Suggested covers")} className="tc-covers">
            {covers.map((p) => {
              const on = form.image === p.src;
              return (
                <button key={p.src} type="button" aria-pressed={on} aria-label={translate(p.label)} className={cx('tc-cover', on && 'is-on')} onClick={() => set('image', p.src)}>
                  <img src={p.src} alt="" loading="lazy" />
                  {on && <span className="tc-cover__check"><Check aria-hidden="true" /></span>}
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="s-details" className="tc-card tc-form__sec">
          <SectionTitle id="s-details" icon={<SlidersHorizontal />}>{translate("Details")}</SectionTitle>
          <div className="tc-cols">
            <label className="tc-field">
              <span className="tc-field__label">{translate("Language")}</span>
              <span className="tc-iconfield">
                <Languages aria-hidden="true" />
                <select className="input tc-input tc-nativeselect" value={form.language} onChange={(e) => set('language', e.target.value)}>
                  <option value="English">{translate("English")}</option>
                </select>
                <ChevronDown aria-hidden="true" className="tc-iconfield__chev" />
              </span>
            </label>
            <label className="tc-field">
              <span className="tc-field__label">{translate("Start date")}</span>
              <span className="tc-iconfield">
                <Calendar aria-hidden="true" />
                <input className="input tc-input" type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
              </span>
            </label>
          </div>
        </section>

        <section aria-labelledby="s-publish" className="tc-card tc-form__sec">
          <SectionTitle id="s-publish" icon={<Send />}>{translate("Publish")}</SectionTitle>
          <div role="group" aria-label={translate("Visibility")} className="tc-vis">
            {VISIBILITY.map((v) => {
              const on = visibility === v.key;
              return (
                <button key={v.key} type="button" aria-pressed={on} className={cx('tc-pick tc-pick--tall', on && 'is-on')} onClick={() => setVisibility(v.key)}>
                  <span className="tc-pick__icon tc-pick__icon--lg"><v.icon aria-hidden="true" /></span>
                  <b>{translate(v.name)}</b>
                  <span className="tc-pick__hint"><v.hintIcon aria-hidden="true" />{translate(v.hint)}</span>
                </button>
              );
            })}
          </div>
          <p className="tc-vis-note">
            <FileText aria-hidden="true" />
            {live ? translate("This course is published.") : translate("Until you publish it, the course is a draft that only you can see.")}
          </p>
          <div className="tc-switches">
            <div className="tc-switchrow">
              <IconBox icon={<UserPlus />} size="sm" />
              <span id="sw-enrol" className="tc-grow">{translate("Open enrolment")}</span>
              <Switch id="sw-enrol" checked={openEnroll} onChange={setOpenEnroll} />
            </div>
            <div className="tc-switchrow">
              <IconBox icon={<Award />} size="sm" />
              <span id="sw-cert" className="tc-grow">{translate("Certificate")}</span>
              <Switch id="sw-cert" checked={certificate} onChange={setCertificate} />
            </div>
          </div>
        </section>

        <div className="tc-actionbar">
          <img src={form.image} alt="" className="tc-actionbar__thumb" />
          <span className={live ? 'tc-status tc-status--live tc-status--static' : 'tc-status tc-status--static'}>
            {live ? <Eye aria-hidden="true" /> : <FileText aria-hidden="true" />}
            {live ? translate("Published") : translate("Draft")}
          </span>
          <span className="tc-grow" />
          <button type="button" className="tc-textbtn" onClick={() => navigate(-1)}><X aria-hidden="true" />{translate("Cancel")}</button>
          <button type="submit" className="btn btn--secondary"><Save aria-hidden="true" />{translate("Save draft")}</button>
          <button type="button" className="btn btn--primary" onClick={() => save(true)()}><Send aria-hidden="true" />{translate("Publish")}</button>
        </div>
      </form>
    </div>
  );
}
