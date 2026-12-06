import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { cx } from '../../lib/format';
import { Button } from './Button';

/* ---------- Modal ---------- */

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const { t: translate } = useLanguage();
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = ref.current?.querySelector('input, textarea, select, button:not(.modal__close)');
    first?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={cx('modal', size === 'lg' && 'modal--lg')} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal__header">
          <div>
            <h2 id="modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" className="icon-btn modal__close" onClick={onClose} aria-label={translate("Close")}>
            <X />
          </button>
        </div>
        {children && <div className="modal__body">{children}</div>}
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Confirm dialog ---------- */

export function ConfirmDialog({ open, onClose, onConfirm, title, text, confirmLabel, tone = 'danger' }) {
  const { t: translate } = useLanguage();
  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" style={{ maxWidth: 440 }}>
        <div className="modal__body" style={{ paddingTop: 24 }}>
          <div className={cx('confirm-icon', tone === 'warning' && 'confirm-icon--warning')}>{tone === 'danger' ? <Trash2 size={20} /> : <AlertTriangle size={20} />}</div>
          <h2 id="confirm-title" style={{ fontSize: 'var(--fs-lg)', marginBottom: 6 }}>{translate(title)}</h2>
          <p className="secondary small">{translate(text)}</p>
        </div>
        <div className="modal__footer">
          <Button variant="secondary" onClick={onClose} autoFocus>{translate("Cancel")}</Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Dropdown ---------- */

export function Dropdown({ trigger, children, align = 'right', width }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target )) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <div className="dropdown" ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div className={cx('dropdown__menu', align === 'left' && 'dropdown__menu--left')} role="menu" style={width ? { width } : undefined}>
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  );
}
