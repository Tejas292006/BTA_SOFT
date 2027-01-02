import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import {
  BankOption,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface BankMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

const EMPTY_FORM = {
  name: '',
  branch: '',
};

export const BankMasterWindow: React.FC<BankMasterWindowProps> = ({
  onClose,
  onStatusToast,
  onRecordSaved,
}) => {
  const [ctx, setCtx] = useState<WorkspaceContextData | null>(() => getCachedWorkspaceContext());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSavedOpen, setIsSavedOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  useEffect(() => {
    const unsub = subscribeWorkspaceContext(setCtx);
    void fetchWorkspaceContext(!getCachedWorkspaceContext()).catch(() => {});
    return unsub;
  }, []);

  const update = (key: keyof typeof form) => (val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const resetForm = () => {
    setEditingId(null);
    setErrorMsg(null);
    setForm({ ...EMPTY_FORM });
  };

  const savedRows = useMemo<MasterRecordRow[]>(
    () =>
      (ctx?.banks ?? []).map((b) => ({
        id: b.id,
        title: b.name,
        badges: [b.branch ?? ''].filter(Boolean),
        raw: b as unknown as Record<string, unknown>,
      })),
    [ctx],
  );

  const loadBank = (raw: Record<string, unknown>) => {
    const b = raw as unknown as BankOption;
    setEditingId(b.id);
    setErrorMsg(null);
    setForm({
      name: b.name ?? '',
      branch: b.branch ?? '',
    });
    onStatusToast(`Loaded Bank "${b.name}" for editing.`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'Bank Name is compulsory.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/banks/${editingId}` : '/api/masters/banks';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Bank.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated Bank "${form.name.trim().toUpperCase()}" in database.`
          : `Saved Bank "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Bank.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('Bank Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/banks/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete Bank.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted Bank "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete Bank.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      onClose();
    } else if (action === 'add' || action === 'new') {
      resetForm();
      onStatusToast('Ready for new Bank entry.');
    } else if (action === 'save') {
      void handleSave();
    } else if (action === 'delete') {
      void handleDelete();
    } else if (action === 'view' || action === 'modify') {
      setIsSavedOpen(true);
    }
  };

  return (
    <div className="h-full flex flex-col gap-2.5 min-h-0">
      {errorMsg && (
        <div className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      <Card className="flex-1 min-h-0 flex flex-col">
        <CardHeader
          title="Bank Information"
          subtitle="Manage bank names & branches linked to Payment Advise"
          icon="account_balance"
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{savedRows.length} Saved</Badge>
              <Badge tone={editingId ? 'brand' : 'emerald'}>
                {editingId ? 'Editing Bank' : 'New Bank'}
              </Badge>
            </div>
          }
        />
        <div className="p-4 flex-1 min-h-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl">
            <FormField
              id="bank-name"
              label="Bank Name *"
              value={form.name}
              onChange={update('name')}
              placeholder="e.g. HDFC BANK, SBI, ICICI BANK"
              highlight
            />
            <FormField
              id="bank-branch"
              label="Branch"
              value={form.branch}
              onChange={update('branch')}
              placeholder="Optional branch name"
            />
          </div>
        </div>
      </Card>

      <WorkspaceActionBar
        entryLabel={editingId ? `Bank: ${form.name}` : 'Bank Master'}
        hints={['New Entry', 'View/Modify Saved', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved Bank Master Records"
        subtitle="Load a bank to modify or delete from database"
        icon="account_balance"
        records={savedRows}
        endpoint="/api/masters/banks"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadBank}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted Bank "${label}" from database.`);
        }}
      />
    </div>
  );
};
