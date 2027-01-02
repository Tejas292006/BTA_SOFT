import React from 'react';
import { Button } from './Button';

export type WorkspaceActionId = 'add' | 'new' | 'modify' | 'delete' | 'view' | 'save' | 'print' | 'close';

interface WorkspaceActionBarProps {
  entryLabel: string;
  hints?: string[];
  showPrint?: boolean;
  isBusy?: boolean;
  onAction: (action: WorkspaceActionId) => void;
}

/**
 * Sticky modern bottom action bar replacing legacy beveled toolbars.
 */
export const WorkspaceActionBar: React.FC<WorkspaceActionBarProps> = ({
  entryLabel,
  hints = ['ESC Close', 'F1 Next Step', 'F3 Delete Row'],
  showPrint = false,
  isBusy = false,
  onAction,
}) => {
  return (
    <div className="shrink-0 z-20 bg-white/95 backdrop-blur border border-slate-200 rounded-xl shadow-elevated px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 pr-2 border-r border-slate-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          {entryLabel}
        </span>
        <div className="hidden md:flex items-center gap-1.5">
          {hints.map((hint) => (
            <kbd
              key={hint}
              className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] font-medium text-slate-600"
            >
              {hint}
            </kbd>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" icon="add" onClick={() => onAction('add')}>
          Add Row
        </Button>
        <Button variant="outline" size="sm" icon="edit_note" onClick={() => onAction('modify')}>
          Modify
        </Button>
        <Button variant="outline" size="sm" icon="search" onClick={() => onAction('view')}>
          View
        </Button>
        <Button variant="danger" size="sm" icon="delete" disabled={isBusy} onClick={() => onAction('delete')}>
          Delete
        </Button>
        {showPrint && (
          <Button variant="outline" size="sm" icon="print" disabled={isBusy} onClick={() => onAction('print')}>
            Print
          </Button>
        )}
        <Button
          id="workspace-save-btn"
          variant="primary"
          size="sm"
          icon="save"
          disabled={isBusy}
          onClick={() => onAction('save')}
        >
          {isBusy ? 'Saving...' : 'Save Entry'}
        </Button>
        <Button variant="ghost" size="sm" icon="close" onClick={() => onAction('close')}>
          Close
        </Button>
      </div>
    </div>
  );
};
