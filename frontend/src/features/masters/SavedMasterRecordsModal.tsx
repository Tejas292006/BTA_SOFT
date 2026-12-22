import React, { useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

export interface MasterRecordRow {
  id: string;
  title: string;
  badges: string[];
  raw: Record<string, unknown>;
}

interface SavedMasterRecordsModalProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  icon: string;
  records: MasterRecordRow[];
  endpoint: string;
  onClose: () => void;
  onSelectRecord: (raw: Record<string, unknown>) => void;
  onDeletedRecord: (id: string, label: string) => Promise<void> | void;
}

/**
 * Reusable modal for viewing, filtering, loading, and deleting saved master records
 * so the main workspace remains a clean single-screen form.
 */
export const SavedMasterRecordsModal: React.FC<SavedMasterRecordsModalProps> = ({
  isOpen,
  title,
  subtitle,
  icon,
  records,
  endpoint,
  onClose,
  onSelectRecord,
  onDeletedRecord,
}) => {
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      `${r.title} ${r.badges.join(' ')}`.toLowerCase().includes(q),
    );
  }, [records, query]);

  if (!isOpen) return null;

  const handleDelete = async (row: MasterRecordRow) => {
    setDeletingId(row.id);
    setError(null);
    try {
      const res = await fetch(`${endpoint}/${row.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Cannot delete "${row.title}".`);
        setDeletingId(null);
        return;
      }
      setDeletingId(null);
      await onDeletedRecord(row.id, row.title);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to delete "${row.title}".`);
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-elevated overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
                {icon}
              </span>
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900 truncate">{title}</h3>
              <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search records..."
              className="h-8 w-44 sm:w-56 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
            />
            <button
              type="button"
              aria-label="Close saved records"
              onClick={onClose}
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <span className="material-symbols-rounded text-[18px]">close</span>
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          {error && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No matching records found in database.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3.5 py-2">Name / Value</th>
                    <th className="px-3.5 py-2">Details</th>
                    <th className="px-3.5 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/80">
                      <td className="px-3.5 py-2 font-semibold text-slate-900 whitespace-nowrap">
                        {r.title}
                      </td>
                      <td className="px-3.5 py-2">
                        <div className="flex flex-wrap gap-1.5">
                          {r.badges.filter(Boolean).map((b, i) => (
                            <Badge key={i} tone="neutral">
                              {b}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-3.5 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            icon="edit"
                            onClick={() => {
                              onSelectRecord(r.raw);
                              onClose();
                            }}
                          >
                            Load
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            icon="delete"
                            disabled={deletingId === r.id}
                            onClick={() => void handleDelete(r)}
                          >
                            {deletingId === r.id ? '...' : 'Delete'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
