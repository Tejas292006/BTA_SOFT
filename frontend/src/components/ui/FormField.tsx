import React, { useEffect, useRef, useState } from 'react';

export interface SelectOptionItem {
  value: string;
  label: string;
  meta?: string;
}

interface FormFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'date' | 'number';
  placeholder?: string;
  tabular?: boolean;
  highlight?: boolean;
  readOnly?: boolean;
  options?: string[];
  optionItems?: SelectOptionItem[];
  emptyOptionLabel?: string;
  actionSlot?: React.ReactNode;
  className?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement | HTMLSelectElement>;
  hintTitle?: string;
  enterJumpToId?: string;
  error?: string;
  required?: boolean;
}

const FORM_SELECT_CHEVRON_STYLE: React.CSSProperties = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E\")",
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 6px center',
  backgroundSize: '10px 10px',
};

/**
 * Clean modern form control supporting text/date input or select dropdown with optional trailing action.
 */
export const FormField: React.FC<FormFieldProps> = ({
  id,
  label,
  value,
  onChange,
  type = 'text',
  placeholder = '',
  tabular = false,
  highlight = false,
  readOnly = false,
  options,
  optionItems,
  emptyOptionLabel,
  actionSlot,
  className = '',
  onKeyDown,
  hintTitle,
  enterJumpToId,
  error,
  required,
}) => {
  const isRequired = Boolean(required || label.includes('*'));
  const baseInput = `w-full h-7 py-0 rounded border leading-normal transition-colors focus:outline-none focus:ring-1 ${
    error
      ? 'border-rose-400 bg-rose-50/40 focus:ring-rose-500/20 focus:border-rose-500'
      : 'focus:ring-brand-500/20 focus:border-brand-600'
  } ${
    type === 'date' ? 'px-1.5 text-[10.5px]' : 'px-2 text-[11px]'
  } ${
    tabular ? 'font-mono tabular-nums' : 'font-sans'
  } ${
    readOnly
      ? 'bg-slate-50 text-slate-600 border-slate-200 cursor-default'
      : highlight && !error
      ? 'bg-amber-50/70 text-slate-900 border-amber-300 font-semibold'
      : !error
      ? 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
      : 'text-slate-900'
  }`;

  const normalizedOptions: SelectOptionItem[] | undefined = optionItems
    ? optionItems
    : options
    ? options.map((opt) => ({ value: opt, label: opt }))
    : undefined;

  const hasMetaOptions = Boolean(normalizedOptions?.some((opt) => Boolean(opt.meta)));
  const selectedOpt = normalizedOptions?.find((opt) => opt.value === value);
  const selectedLabel = selectedOpt?.label ?? value;
  const effectiveTitle = selectedLabel
    ? hintTitle
      ? `${selectedLabel} — ${hintTitle}`
      : selectedLabel
    : hintTitle;

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [searchQuery, setSearchQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const justSelectedRef = useRef(false);
  const restoreZeroRef = useRef<string | null>(null);
  const isDefaultZero = (v: string) => /^0+(?:\.0+)?$/.test(v.trim());

  useEffect(() => {
    if (!menuOpen) {
      setSearchQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);
    const handleOutside = (ev: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [menuOpen]);

  const rawMetaItems: SelectOptionItem[] = normalizedOptions
    ? emptyOptionLabel !== undefined
      ? [{ value: '', label: emptyOptionLabel }, ...normalizedOptions]
      : normalizedOptions
    : [];

  const q = searchQuery.trim().toLowerCase();
  const metaItems: SelectOptionItem[] = q
    ? rawMetaItems.filter(
        (opt) =>
          opt.value !== '' &&
          (opt.label.toLowerCase().includes(q) || (opt.meta ?? '').toLowerCase().includes(q)),
      )
    : rawMetaItems;

  const selectAndClose = (val: string, advanceNext = false) => {
    justSelectedRef.current = true;
    onChange(val);
    setMenuOpen(false);
    setSearchQuery('');
    window.setTimeout(() => {
      if (advanceNext && triggerRef.current) {
        const allControls = Array.from(
          document.querySelectorAll<HTMLElement>(
            'input:not([type="hidden"]):not([type="file"]):not([disabled]), select:not([disabled]), button[data-form-select="true"]:not([disabled]), button#workspace-save-btn:not([disabled])',
          ),
        ).filter((el) => el.offsetParent !== null && el.tabIndex !== -1);
        const currentIdx = allControls.indexOf(triggerRef.current);
        if (currentIdx !== -1) {
          for (let i = currentIdx + 1; i < allControls.length; i += 1) {
            const candidate = allControls[i];
            if (candidate.tagName === 'INPUT' && (candidate as HTMLInputElement).readOnly) {
              continue;
            }
            candidate.focus();
            return;
          }
        }
      }
      triggerRef.current?.focus();
    }, 0);
  };

  const handleMetaKeyDown = (e: React.KeyboardEvent<HTMLButtonElement | HTMLInputElement>) => {
    if (onKeyDown && (e.key === 'F2' || e.code === 'F2')) {
      setMenuOpen(false);
      onKeyDown(e as unknown as React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>);
      return;
    }
    if (e.key === 'Escape') {
      if (menuOpen) {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!menuOpen) {
        setMenuOpen(true);
        const idx = metaItems.findIndex((o) => o.value === value);
        setActiveIdx(idx >= 0 ? idx : 0);
      } else {
        setActiveIdx((i) => Math.min(metaItems.length - 1, i + 1));
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (menuOpen) {
        setActiveIdx((i) => Math.max(0, i - 1));
      }
      return;
    }
    if (e.key === 'Enter') {
      if (menuOpen) {
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        const targetItem =
          (activeIdx >= 0 && metaItems[activeIdx]) ||
          metaItems[0];
        if (targetItem) {
          selectAndClose(targetItem.value, Boolean(targetItem.value));
        }
        return;
      }
      // If a value is already selected, let Enter advance to the next column (do NOT reopen)
      if (!value && !readOnly) {
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        setMenuOpen(true);
        const idx = rawMetaItems.findIndex((it) => it.value === value);
        setActiveIdx(idx >= 0 ? idx : 0);
        return;
      }
    }
    if (e.key === ' ' && e.currentTarget.tagName === 'BUTTON') {
      e.preventDefault();
      setMenuOpen((o) => !o);
    }
  };

  const hasF2Shortcut = Boolean(onKeyDown && label.includes('(F2)'));
  const triggerF2FromLabel = () => {
    if (!onKeyDown) return;
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    if (!el) return;
    el.focus();
    const synthetic = {
      key: 'F2',
      code: 'F2',
      preventDefault: () => {},
      stopPropagation: () => {},
      currentTarget: el,
      target: el,
    } as unknown as React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>;
    onKeyDown(synthetic);
  };

  const labelContent = hasF2Shortcut ? (
    <span className="inline-flex items-center gap-1 min-w-0">
      <span className="truncate">{label.replace(/\s*\(F2\)/g, '')}</span>
      <button
        type="button"
        tabIndex={-1}
        onClick={triggerF2FromLabel}
        title={hintTitle || 'Press F2 to open Master'}
        className="shrink-0 rounded border border-brand-200 bg-brand-50 px-1 py-0 text-[8.5px] font-bold leading-tight text-brand-700 hover:bg-brand-100 cursor-pointer"
      >
        F2
      </button>
    </span>
  ) : (
    label
  );

  return (
    <div className={`flex flex-col gap-0.5 min-w-0 ${className}`}>
      <label
        htmlFor={id}
        title={label}
        className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-600 leading-none truncate"
      >
        {labelContent}
      </label>
      <div className="flex items-center gap-1 min-w-0 relative" ref={wrapRef}>
        {normalizedOptions && hasMetaOptions ? (
          <div className="relative flex-1 min-w-0">
            <button
              ref={triggerRef}
              id={id}
              type="button"
              disabled={readOnly}
              title={effectiveTitle}
              data-form-select="true"
              data-required={isRequired ? 'true' : undefined}
              data-value={value}
              data-enter-jump={enterJumpToId}
              style={FORM_SELECT_CHEVRON_STYLE}
              onFocus={() => {
                if (readOnly) return;
                if (justSelectedRef.current) {
                  justSelectedRef.current = false;
                  return;
                }
                if (!value) {
                  setMenuOpen(true);
                  const idx = rawMetaItems.findIndex((it) => it.value === value);
                  setActiveIdx(idx >= 0 ? idx : 0);
                }
              }}
              onClick={() => {
                if (readOnly) return;
                setMenuOpen((o) => {
                  const next = !o;
                  if (next) {
                    const idx = rawMetaItems.findIndex((it) => it.value === value);
                    setActiveIdx(idx >= 0 ? idx : 0);
                  }
                  return next;
                });
              }}
              onKeyDown={handleMetaKeyDown}
              className={`${baseInput} appearance-none text-left truncate pl-2 pr-5 py-0 flex items-center`}
            >
              <span className={`truncate ${selectedOpt ? 'text-slate-900' : 'text-slate-500'}`}>
                {selectedOpt ? selectedOpt.label : (emptyOptionLabel ?? 'Select...')}
              </span>
            </button>
            {menuOpen && !readOnly && (
              <div
                role="listbox"
                className="absolute left-0 top-full z-50 mt-0.5 min-w-full w-max max-w-[420px] rounded-md border border-slate-200 bg-white shadow-elevated overflow-hidden"
              >
                <div className="p-1 border-b border-slate-100 bg-slate-50">
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setActiveIdx(0);
                    }}
                    onKeyDown={handleMetaKeyDown}
                    placeholder="Search name or city..."
                    aria-label={`Search ${label}`}
                    className="w-full h-6 rounded border border-slate-200 bg-white px-2 text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500/20"
                  />
                </div>
                <div className="max-h-52 overflow-y-auto py-0.5">
                  {metaItems.length === 0 ? (
                    <div className="px-2 py-2 text-[11px] text-slate-400 text-center">
                      No matching results
                    </div>
                  ) : (
                    metaItems.map((opt, idx) => {
                      const isSelected = opt.value === value;
                      const isActive = idx === activeIdx;
                      return (
                        <button
                          key={`${opt.value}-${idx}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIdx(idx)}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectAndClose(opt.value);
                          }}
                          className={`w-full px-2 py-1 text-left text-[11px] flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? 'bg-brand-50 text-brand-800 font-semibold'
                              : isActive
                              ? 'bg-slate-100 text-slate-900'
                              : 'text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {opt.meta && (
                            <span className="shrink-0 rounded bg-slate-100 border border-slate-200/80 px-1.5 py-0 text-[9.5px] font-medium text-slate-600 uppercase">
                              {opt.meta}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        ) : normalizedOptions ? (
          <select
            id={id}
            value={value}
            disabled={readOnly}
            title={effectiveTitle}
            data-required={isRequired ? 'true' : undefined}
            data-error={error ? 'true' : undefined}
            data-enter-jump={enterJumpToId}
            style={FORM_SELECT_CHEVRON_STYLE}
            onFocus={(e) => {
              if (readOnly) return;
              try {
                (e.currentTarget as HTMLSelectElement & { showPicker?: () => void }).showPicker?.();
              } catch {
                // Ignore if browser blocks programmatic showPicker without gesture
              }
            }}
            onChange={(e) => {
        delete e.currentTarget.dataset.enterOpened;
        onChange(e.target.value);
      }}
            onBlur={(e) => {
              delete e.currentTarget.dataset.enterOpened;
            }}
            onKeyDown={onKeyDown}
            className={`${baseInput} appearance-none flex-1 min-w-0 pl-2 pr-5 py-0`}
          >
            {emptyOptionLabel !== undefined && (
              <option value="">{emptyOptionLabel}</option>
            )}
            {normalizedOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={id}
            type={type}
            value={value}
            readOnly={readOnly}
            title={effectiveTitle}
            data-required={isRequired ? 'true' : undefined}
            data-error={error ? 'true' : undefined}
            data-enter-jump={enterJumpToId}
            placeholder={placeholder}
            onFocus={(e) => {
              if (!readOnly && (type === 'number' || tabular) && isDefaultZero(value)) {
                restoreZeroRef.current = value;
                onChange('');
              } else if (!readOnly && (type === 'number' || tabular)) {
                restoreZeroRef.current = null;
                try {
                  e.currentTarget.select();
                } catch {
                  // Ignore if input type does not support select()
                }
              }
            }}
            onBlur={(e) => {
              if (!readOnly && (type === 'number' || tabular) && e.currentTarget.value.trim() === '' && restoreZeroRef.current !== null) {
                const prev = restoreZeroRef.current;
                restoreZeroRef.current = null;
                onChange(prev);
              }
            }}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            className={`${baseInput} flex-1 min-w-0`}
          />
        )}
        {actionSlot && <div className="shrink-0">{actionSlot}</div>}
      </div>
      {error && (
        <p className="text-[9px] font-medium text-rose-600 leading-tight truncate" title={error}>
          {error}
        </p>
      )}
    </div>
  );
};
