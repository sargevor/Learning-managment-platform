import { useLanguage } from '../i18n/LanguageProvider';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const ICONS = { success: CheckCircle2, warning: AlertTriangle, error: XCircle, info: Info };

export function ToastProvider({ children }) {
  const { t: translate } = useLanguage();
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const show = useCallback(
    (tone, title, text) => {
      const id = nextId.current++;
      setToasts((t) => [...t.slice(-3), { id, tone, title, text }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      show,
      success: (a, b) => show('success', a, b),
      warning: (a, b) => show('warning', a, b),
      error: (a, b) => show('error', a, b),
      info: (a, b) => show('info', a, b),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => {
          const Icon = ICONS[t.tone];
          return (
            <div key={t.id} className={`toast toast--${t.tone}`} role="status">
              <Icon className="toast__icon" size={18} aria-hidden="true" />
              <div>
                <div className="toast__title">{translate(t.title)}</div>
                {t.text && <div className="toast__text">{translate(t.text)}</div>}
              </div>
              <button type="button" className="toast__close" onClick={() => dismiss(t.id)} aria-label={translate("Dismiss notification")}>
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
