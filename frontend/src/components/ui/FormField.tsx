import React from 'react';

export interface SelectOptionItem {
  value: string;
  label: string;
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
}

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
}) => {
  const baseInput = `w-full h-[26px] rounded border leading-tight transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 ${
    type === 'date' ? 'px-1 text-[10.5px]' : 'px-1.5 text-[11px]'
  } ${
    tabular ? 'font-mono tabular-nums' : 'font-sans'
  } ${
    readOnly
      ? 'bg-slate-50 text-slate-600 border-slate-200 cursor-default'
      : highlight
      ? 'bg-amber-50/70 text-slate-900 border-amber-300 font-semibold'
      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
  }`;

  const normalizedOptions: SelectOptionItem[] | undefined = optionItems
    ? optionItems
    : options
    ? options.map((opt) => ({ value: opt, label: opt }))
    : undefined;

  const selectedLabel = normalizedOptions
    ? normalizedOptions.find((opt) => opt.value === value)?.label ?? value
    : value;
  const effectiveTitle = selectedLabel
    ? hintTitle
      ? `${selectedLabel} — ${hintTitle}`
      : selectedLabel
    : hintTitle;

  return (
    <div className={`flex flex-col gap-0.5 min-w-0 ${className}`}>
      <label
        htmlFor={id}
        title={label}
        className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-600 leading-none truncate"
      >
        {label}
      </label>
      <div className="flex items-center gap-1 min-w-0">
        {normalizedOptions ? (
          <select
            id={id}
            value={value}
            disabled={readOnly}
            title={effectiveTitle}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            className={`${baseInput} flex-1 min-w-0 pl-1 pr-3.5`}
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
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            className={`${baseInput} flex-1 min-w-0`}
          />
        )}
        {actionSlot && <div className="shrink-0">{actionSlot}</div>}
      </div>
    </div>
  );
};
