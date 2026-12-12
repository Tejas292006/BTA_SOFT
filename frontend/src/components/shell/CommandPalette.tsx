import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COMMAND_PALETTE_ITEMS, MasterTabId, NavEntryItem, ScreenId } from '../../config/navigation';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (screen: ScreenId, masterTab?: MasterTabId) => void;
  onStatusToast: (message: string) => void;
}

/**
 * Searchable Ctrl+K Command Palette replacing legacy dropdown menus & 14-button dock.
 */
export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  onStatusToast,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_PALETTE_ITEMS;
    return COMMAND_PALETTE_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.shortcut?.toLowerCase().includes(q) ?? false),
    );
  }, [query]);

  if (!open) return null;

  const handleSelect = (item: NavEntryItem) => {
    onClose();
    if (item.targetScreen) {
      onNavigate(item.targetScreen, item.masterTab);
      return;
    }
    onStatusToast(`Selected "${item.label}"${item.shortcut ? ` (${item.shortcut})` : ''}.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Command Palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-900/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-elevated overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100">
          <span className="material-symbols-rounded text-[20px] text-slate-400" aria-hidden="true">
            search
          </span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, master, report, or shortcut (e.g. Invoice, Party, Ctrl+L)..."
            className="flex-1 border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:ring-0 p-0"
          />
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-mono text-slate-500 hover:bg-slate-200"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No matching modules for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-brand-50/70 group transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-white text-slate-600 group-hover:text-brand-700 inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
                      {item.icon}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{item.label}</div>
                    <div className="text-[11px] text-slate-500">{item.category}</div>
                  </div>
                </div>
                {item.shortcut && (
                  <kbd className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] text-slate-600 shrink-0">
                    {item.shortcut}
                  </kbd>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
