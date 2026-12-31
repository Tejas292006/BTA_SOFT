export interface TableColumn<T> {
  key: keyof T;
  header: string;
  widthClass?: string;
  align?: 'left' | 'right' | 'center';
  tabular?: boolean;
  readOnly?: boolean;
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
  onCellKeyDown?: (rowId: string, key: keyof T, e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => void;
  onDeleteRow?: (rowId: string) => void;
}

/**
 * Modern responsive editable data table with crisp borders, inline selects, and row actions.
 */
export function DataTable<T extends { id: string }>({
  columns,
  rows,
  selectedRowId,
  onSelectRow,
  onCellChange,
  onCellKeyDown,
  onDeleteRow,
}: DataTableProps<T>) {
  return (
    <div className="flex-1 min-h-0 overflow-auto">
      <table className="w-full table-fixed border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-slate-50">
          <tr className="bg-slate-50 border-y border-slate-200 text-[9.5px] font-semibold uppercase tracking-wide text-slate-600">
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
                  className={`${col.widthClass ?? ''} px-1 py-1 whitespace-nowrap truncate ${alignClass}`}
                  title={col.header}
                >
                  {col.header}
                </th>
              );
            })}
            {onDeleteRow && <th className="w-7 px-0.5 py-1 text-center" aria-label="Row actions" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-[11px]">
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
                      className={`px-0.5 py-0.5 ${col.widthClass ?? ''} ${alignClass} ${
                        col.tabular ? 'font-mono tabular-nums' : 'font-sans'
                      }`}
                    >
                      {col.readOnly || !onCellChange ? (
                        <span
                          className="block px-1 py-0.5 text-[11px] text-slate-700 font-medium truncate"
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
                          onChange={(e) => onCellChange(row.id, col.key, e.target.value)}
                          onKeyDown={(e) => onCellKeyDown?.(row.id, col.key, e)}
                          className={`w-full min-w-0 h-[26px] rounded border border-slate-200/70 bg-white pl-1 pr-0 text-[10.5px] text-slate-800 hover:border-slate-300 focus:bg-white focus:border-brand-500 focus:ring-1 focus:ring-brand-500/20 ${alignClass}`}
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
                          placeholder={col.placeholder ?? '—'}
                          onChange={(e) => onCellChange(row.id, col.key, e.target.value)}
                          onKeyDown={(e) => onCellKeyDown?.(row.id, col.key, e)}
                          className={`w-full min-w-0 h-[26px] rounded border border-slate-200/70 bg-white px-1 text-[10.5px] text-slate-800 placeholder:text-slate-300 hover:border-slate-300 focus:bg-white focus:border-brand-500 focus:ring-1 focus:ring-brand-500/20 ${alignClass} ${
                            col.tabular ? 'font-mono tabular-nums' : ''
                          }`}
                        />
                      )}
                    </td>
                  );
                })}
                {onDeleteRow && (
                  <td className="px-0.5 py-0.5 text-center">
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
                      <span className="material-symbols-rounded text-[14px]" aria-hidden="true">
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
