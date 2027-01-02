import React, { useRef } from 'react';

export interface TableColumn<T> {
  key: keyof T;
  header: string;
  widthClass?: string;
  align?: 'left' | 'right' | 'center';
  tabular?: boolean;
  readOnly?: boolean;
  required?: boolean;
  positiveOnly?: boolean;
  placeholder?: string;
  options?: string[];
  optionItems?: Array<{ value: string; label: string }>;
  getOptionItems?: (row: T) => Array<{ value: string; label: string }>;
  emptyOptionLabel?: string;
}

interface DataTableProps<T extends { id: string }> {
  columns: TableColumn<T>[];
  rows: T[];
  selectedRowId?: string;
  onSelectRow?: (id: string) => void;
  onCellChange?: (rowId: string, key: keyof T, value: string) => void;
  onCellClick?: (rowId: string, key: keyof T) => void;
  onCellKeyDown?: (rowId: string, key: keyof T, e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => void;
  onDeleteRow?: (rowId: string) => void;
}

const SELECT_CHEVRON_STYLE: React.CSSProperties = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E\")",
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 2px center',
  backgroundSize: '8px 8px',
};

/**
 * Modern responsive editable data table with crisp borders, compact custom selects,
 * full-width fit (no horizontal scroll), and vertical scrolling for extra rows.
 */
export function DataTable<T extends { id: string }>({
  columns,
  rows,
  selectedRowId,
  onSelectRow,
  onCellChange,
  onCellClick,
  onCellKeyDown,
  onDeleteRow,
}: DataTableProps<T>) {
  const restoreZeroMapRef = useRef<Map<string, string>>(new Map());
  const isDefaultZero = (v: string) => /^0+(?:\.0+)?$/.test(v.trim());
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
      <table className="w-full table-fixed border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-slate-100/95 backdrop-blur-sm">
          <tr className="bg-slate-100/95 border-y border-slate-200 text-[9px] font-semibold uppercase tracking-normal text-slate-700">
            {columns.map((col) => {
              const alignClass =
                col.align === 'right'
                  ? 'text-right'
                  : col.align === 'center'
                  ? 'text-center'
                  : 'text-left';
              return (
                <th
                  key={String(col.key)}
                  className={`${col.widthClass ?? ''} px-1 py-1 whitespace-nowrap overflow-hidden text-ellipsis border-r border-slate-200/80 last:border-r-0 ${alignClass}`}
                  title={col.header}
                >
                  {col.header}
                </th>
              );
            })}
            {onDeleteRow && (
              <th
                className="w-6 px-0 py-1 text-center border-l border-slate-200/80"
                aria-label="Row actions"
              />
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/70 text-[10px]">
          {rows.map((row) => {
            const isSelected = row.id === selectedRowId;
            return (
              <tr
                key={row.id}
                onClick={() => onSelectRow?.(row.id)}
                className={`group transition-colors ${
                  isSelected ? 'bg-brand-50/50' : 'hover:bg-slate-50/80'
                }`}
              >
                {columns.map((col) => {
                  const raw = String(row[col.key] ?? '');
                  const alignClass =
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';
                  const selectOptions =
                    col.getOptionItems?.(row) ??
                    col.optionItems ??
                    col.options?.map((opt) => ({ value: opt, label: opt })) ??
                    [];
                  const selectedOptLabel =
                    selectOptions.find((opt) => opt.value === raw)?.label ?? raw;

                  return (
                    <td
                      key={String(col.key)}
                      className={`px-0.5 py-0.5 ${col.widthClass ?? ''} ${alignClass} border-r border-slate-200/70 last:border-r-0 ${
                        col.tabular ? 'font-mono tabular-nums' : 'font-sans'
                      }`}
                    >
                      {col.readOnly || !onCellChange ? (
                        <span
                          className="block px-1 py-0.5 text-[10px] text-slate-700 font-medium overflow-hidden text-ellipsis whitespace-nowrap"
                          title={raw}
                        >
                          {raw}
                        </span>
                      ) : col.getOptionItems || col.optionItems || col.options ? (
                        <select
                          id={`cell-${row.id}-${String(col.key)}`}
                          value={raw}
                          title={selectedOptLabel || col.header}
                          aria-label={`${col.header} row ${row.id}`}
                          data-required={col.required || col.header.includes('*') ? 'true' : undefined}
                          style={SELECT_CHEVRON_STYLE}
                          onChange={(e) => {
                            delete e.currentTarget.dataset.enterOpened;
                            onCellChange(row.id, col.key, e.target.value);
                          }}
                          onBlur={(e) => {
                            delete e.currentTarget.dataset.enterOpened;
                          }}
                          onClick={() => onCellClick?.(row.id, col.key)}
                          onKeyDown={(e) => onCellKeyDown?.(row.id, col.key, e)}
                          className={`w-full min-w-0 h-[26px] py-0 appearance-none rounded border border-slate-200 bg-white pl-1.5 pr-3.5 text-[10.5px] leading-normal text-slate-800 hover:border-slate-300 focus:bg-white focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500/20 ${alignClass}`}
                        >
                          {col.emptyOptionLabel !== undefined && (
                            <option value="">{col.emptyOptionLabel}</option>
                          )}
                          {selectOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={`cell-${row.id}-${String(col.key)}`}
                          type="text"
                          value={raw}
                          title={raw || col.placeholder || col.header}
                          aria-label={`${col.header} row ${row.id}`}
                          data-required={col.required || col.header.includes('*') ? 'true' : undefined}
                          data-positive={col.positiveOnly ? 'true' : undefined}
                          placeholder={col.placeholder ?? '—'}
                          onFocus={(e) => {
                            if (col.tabular && isDefaultZero(raw)) {
                              restoreZeroMapRef.current.set(`cell-${row.id}-${String(col.key)}`, raw);
                              onCellChange(row.id, col.key, '');
                            } else if (col.tabular) {
                              restoreZeroMapRef.current.delete(`cell-${row.id}-${String(col.key)}`);
                              e.currentTarget.select();
                            }
                          }}
                          onBlur={(e) => {
                            const cellKey = `cell-${row.id}-${String(col.key)}`;
                            const prev = restoreZeroMapRef.current.get(cellKey);
                            if (col.tabular && e.currentTarget.value.trim() === '' && prev !== undefined) {
                              restoreZeroMapRef.current.delete(cellKey);
                              onCellChange(row.id, col.key, prev);
                            } else {
                              restoreZeroMapRef.current.delete(cellKey);
                            }
                          }}
                          onChange={(e) => onCellChange(row.id, col.key, e.target.value)}
                          onClick={() => onCellClick?.(row.id, col.key)}
                          onKeyDown={(e) => onCellKeyDown?.(row.id, col.key, e)}
                          className={`w-full min-w-0 h-[26px] py-0 rounded border border-slate-200 bg-white px-1.5 text-[10.5px] leading-normal text-slate-800 placeholder:text-slate-300 hover:border-slate-300 focus:bg-white focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500/20 ${alignClass} ${
                            col.tabular ? 'font-mono tabular-nums' : ''
                          }`}
                        />
                      )}
                    </td>
                  );
                })}
                {onDeleteRow && (
                  <td className="w-6 px-0 py-0.5 text-center border-l border-slate-200/70">
                    <button
                      type="button"
                      aria-label="Remove row"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRow(row.id);
                      }}
                      disabled={rows.length <= 1}
                      className="w-5 h-5 rounded inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                      <span className="material-symbols-rounded text-[13px]" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
