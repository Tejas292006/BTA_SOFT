import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  StateOption,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface StateMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

const EMPTY_FORM = {
  name: '',
  country: 'INDIA',
  gstStateCode: '',
};

export const StateMasterWindow: React.FC<StateMasterWindowProps> = ({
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
      (ctx?.states ?? []).map((s) => ({
        id: s.id,
        title: s.name,
        badges: [
          `Country: ${s.country}`,
          s.gstStateCode ? `GST Code: ${s.gstStateCode}` : '',
        ],
        raw: s as unknown as Record<string, unknown>,
      })),
    [ctx],
  );

  const loadState = (raw: Record<string, unknown>) => {
    const s = raw as unknown as StateOption;
    setEditingId(s.id);
    setErrorMsg(null);
    setForm({
      name: s.name ?? '',
      country: s.country ?? 'INDIA',
      gstStateCode: s.gstStateCode ?? '',
    });
    onStatusToast(`Loaded State "${s.name}" for editing.`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'State Name is compulsory.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/states/${editingId}` : '/api/masters/states';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save State.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated State "${form.name.trim().toUpperCase()}" in database.`
          : `Saved State "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save State.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('State Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/states/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete State.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted State "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete State.';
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
      onStatusToast('Ready for new State entry.');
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
          title="State Information"
          subtitle="Manage states linked to City Master & Transport Master with GST state codes"
          icon="map"
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{savedRows.length} Saved</Badge>
              <Badge tone={editingId ? 'brand' : 'emerald'}>
                {editingId ? 'Editing State' : 'New State'}
              </Badge>
            </div>
          }
        />
        <div className="p-4 flex-1 min-h-0 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-4xl">
            <FormField
              id="st-name"
              label="State Name *"
              value={form.name}
              onChange={update('name')}
              placeholder="e.g. GUJARAT"
              highlight
            />
            <FormField
              id="st-country"
              label="Country"
              value={form.country}
              onChange={update('country')}
              placeholder="e.g. INDIA"
            />
            <FormField
              id="st-gstcode"
              label="GST State Code"
              value={form.gstStateCode}
              onChange={update('gstStateCode')}
              placeholder="e.g. 24"
              tabular
            />
          </div>
        </div>
      </Card>

      <WorkspaceActionBar
        entryLabel={editingId ? `State: ${form.name}` : 'State Master'}
        hints={['New Entry', 'View/Modify Saved', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved State Master Records"
        subtitle="Load a state to modify or delete from database"
        icon="map"
        records={savedRows}
        endpoint="/api/masters/states"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadState}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted State "${label}" from database.`);
        }}
      />
    </div>
  );
};
