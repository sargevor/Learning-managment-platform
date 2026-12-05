import { Search, X } from 'lucide-react';
import { cx } from '../../lib/format';

export function SearchBar({ value, onChange, placeholder = "Search…", className, label = "Search", onSubmit }) {
  return (
    <div className={cx('search', className)} role="search">
      <Search aria-hidden="true" />
      <input
        className="input"
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSubmit?.();
        }}
      />
      {value && (
        <button type="button" className="search__clear" aria-label="Clear search" onClick={() => onChange('')}>
          <X />
        </button>
      )}
    </div>
  );
}
