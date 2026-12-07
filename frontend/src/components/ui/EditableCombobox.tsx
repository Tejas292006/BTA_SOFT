import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface ComboboxOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface EditableComboboxProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string, selectedOption?: ComboboxOption) => void;
  options: ComboboxOption[];
  placeholder?: string;
  className?: string;
}

/**
 * Editable text input paired with a master-list dropdown menu.
 * Shows default values immediately while allowing both selection and free editing.
 */
export const EditableCombobox: React.FC<EditableComboboxProps> = ({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = '',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [filterByQuery, setFilterByQuery] = useState(false);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setFilterByQuery(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const visibleOptions = useMemo(() => {
    if (!filterByQuery || !value.trim()) return options;
    const query = value.trim().toLowerCase();
    const filtered = options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(query)),
    );
    return filtered.length > 0 ? filtered : options;
  }, [filterByQuery, options, value]);

  return (
    <div ref={containerRef} className={`relative flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          value={value}
          placeholder={placeholder}
          onFocus={() => {
            setIsOpen(true);
            setFilterByQuery(false);
          }}
          onChange={(e) => {
            setIsOpen(true);
            setFilterByQuery(true);
            onChange(e.target.value, undefined);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
              setFilterByQuery(false);
            } else if (e.key === 'ArrowDown') {
              setIsOpen(true);
              setFilterByQuery(false);
            }
          }}
          className="w-full h-9 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-900 text-xs sm:text-[13px] pl-2.5 pr-8 font-sans transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Toggle ${label} dropdown`}
          onClick={() => {
            setIsOpen((prev) => !prev);
            setFilterByQuery(false);
          }}
          className="absolute right-1 w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
            {isOpen ? 'expand_less' : 'expand_more'}
          </span>
        </button>
      </div>

      {isOpen && visibleOptions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1 z-30 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-elevated py-1 text-xs"
        >
          {visibleOptions.map((opt) => {
            const isSelected = opt.label.toUpperCase() === value.trim().toUpperCase();
            return (
              <li key={opt.id} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(opt.label, opt);
                    setIsOpen(false);
                    setFilterByQuery(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'bg-brand-50 text-brand-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {opt.sublabel && (
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {opt.sublabel}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
