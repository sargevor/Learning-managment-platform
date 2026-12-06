import { useLanguage } from '../../i18n/LanguageProvider';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cx } from '../../lib/format';

/**
 * Styled dropdown that replaces the browser's native <select> list.
 *
 * options: [{ value, label, icon?, hint? }]. `icon` is a React element shown before the label.
 * With `searchable`, a search field at the top of the list filters the options by label and hint.
 * Keyboard: Enter / Space / Arrow keys open the list, arrows move, Enter picks, Escape closes.
 */
export function SelectMenu({ value, onChange, options, label, icon, searchable = false, searchPlaceholder, className, align = 'left', size = 'md', width }) {
  const { t: translate } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const buttonRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return options;
    return options.filter((o) => `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(term));
  }, [options, query]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // On open: start on the selected option and focus the search field (or the list).
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    window.requestAnimationFrame(() => (searchable ? searchRef.current : listRef.current)?.focus());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep the active option in view.
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };
  const pick = (o) => {
    if (!o) return;
    onChange(o.value);
    close();
  };

  const onListKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(shown.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(shown.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const onButtonKey = (e) => {
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      setOpen(true);
    }
  };

  return (
    <div ref={ref} className={cx('selmenu', `selmenu--${size}`, open && 'is-open', className)}>
      <button
        ref={buttonRef}
        type="button"
        className="selmenu__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label ? `${label}: ${selected?.label ?? ''}` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onButtonKey}
      >
        {icon && <span className="selmenu__lead" aria-hidden="true">{icon}</span>}
        {selected?.icon && !icon && <span className="selmenu__lead" aria-hidden="true">{selected.icon}</span>}
        <span className="selmenu__value">{selected?.label ?? translate("Choose")}</span>
        <ChevronDown className="selmenu__chev" aria-hidden="true" />
      </button>

      {open && (
        <div className={cx('selmenu__pop', align === 'right' && 'selmenu__pop--right')} style={width ? { width } : undefined}>
          {searchable && (
            <label className="selmenu__search">
              <Search aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                placeholder={searchPlaceholder ?? translate("Search")}
                aria-label={searchPlaceholder ?? translate("Search")}
                aria-controls={listId}
                aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onListKey}
              />
            </label>
          )}
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={searchable ? -1 : 0}
            aria-label={label}
            aria-activedescendant={!searchable && shown[active] ? `${listId}-${active}` : undefined}
            className="selmenu__list"
            onKeyDown={searchable ? undefined : onListKey}
          >
            {shown.length === 0 && <li className="selmenu__empty">{translate("Nothing found")}</li>}
            {shown.map((o, i) => {
              const isSel = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSel}
                  className={cx('selmenu__option', i === active && 'is-active', isSel && 'is-selected')}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(o)}
                >
                  {o.icon && <span className="selmenu__icon" aria-hidden="true">{o.icon}</span>}
                  <span className="selmenu__text">
                    <span className="selmenu__label">{o.label}</span>
                    {o.hint && <span className="selmenu__hint">{o.hint}</span>}
                  </span>
                  {isSel && <Check className="selmenu__check" aria-hidden="true" />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
