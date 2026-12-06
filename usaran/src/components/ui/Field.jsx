import { useId } from 'react';
import { useLanguage } from '../../i18n/LanguageProvider';
import { cx } from '../../lib/format';

/** Wraps a control with label, hint and validation message. */
export function Field({ label, hint, error, required, className, children }) {
  const { t: translate } = useLanguage();
  const id = useId();
  const descId = error || hint ? `${id}-desc` : undefined;
  return (
    <div className={cx('field', className)}>
      {label && (
        <label className="field__label" htmlFor={id}>
          {label}
          {required && <span className="req" aria-hidden="true">*</span>}
        </label>
      )}
      {children(id, descId)}
      {error ? (
        <span id={descId} className="field__error" role="alert">{translate(error)}</span>
      ) : hint ? (
        <span id={descId} className="field__hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function Input({ label, hint, error, required, fieldClassName, className, ...rest }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={fieldClassName}>
      {(id, d) => <input id={id} aria-describedby={d} aria-invalid={error ? true : undefined} required={required} className={cx('input', className)} {...rest} />}
    </Field>
  );
}

export function Textarea({ label, hint, error, required, fieldClassName, className, ...rest }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={fieldClassName}>
      {(id, d) => <textarea id={id} aria-describedby={d} aria-invalid={error ? true : undefined} required={required} className={cx('textarea', className)} {...rest} />}
    </Field>
  );
}

export function Select({ label, hint, error, required, fieldClassName, className, options, ...rest }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={fieldClassName}>
      {(id, d) => (
        <select id={id} aria-describedby={d} aria-invalid={error ? true : undefined} required={required} className={cx('select', className)} {...rest}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Checkbox({ label, className, ...rest }) {
  return (
    <label className={cx('check', className)}>
      <input type="checkbox" {...rest} />
      <span>{label}</span>
    </label>
  );
}

export function Toggle({ label, description, checked, onChange }) {
  return (
    <label className="toggle">
      <span>
        <span className="strong small" style={{ display: 'block', color: 'var(--navy-900)' }}>{label}</span>
        {description && <span className="xs muted">{description}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle__track" aria-hidden="true" />
    </label>
  );
}
