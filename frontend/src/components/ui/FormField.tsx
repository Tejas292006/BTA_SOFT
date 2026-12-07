import React from 'react';

interface FormFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  tabular?: boolean;
  highlight?: boolean;
  readOnly?: boolean;
  options?: string[];
  className?: string;
}

/**
 * Clean modern form control supporting text input or select dropdown with subtle focus states.
 */
export const FormField: React.FC<FormFieldProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder = '',
  tabular = false,
  highlight = false,
  readOnly = false,
  options,
  className = '',
}) => {
  const baseInput = `w-full h-9 rounded-lg border text-xs sm:text-[13px] px-2.5 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 ${
    tabular ? 'font-mono tabular-nums' : 'font-sans'
  } ${
    readOnly
      ? 'bg-slate-50 text-slate-600 border-slate-200 cursor-default'
      : highlight
      ? 'bg-amber-50/70 text-slate-900 border-amber-300 font-semibold'
      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
  }`;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      {options ? (
        <select
          id={id}
          value={value}
          disabled={readOnly}
          onChange={(e) => onChange(e.target.value)}
          className={baseInput}
        >
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type="text"
          value={value}
          readOnly={readOnly}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={baseInput}
        />
      )}
    </div>
  );
};
