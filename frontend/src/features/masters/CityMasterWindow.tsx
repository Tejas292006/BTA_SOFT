import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { F2FieldKind } from '../../config/navigation';
import { useF2Navigation } from '../../lib/f2Context';
import {
  CityOption,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface CityMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

const EMPTY_FORM = {
  name: '',
  stateId: '',
  state: '',
  stdCode: '',
  pincode: '',
};

export const CityMasterWindow: React.FC<CityMasterWindowProps> = ({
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
  const { openF2Master } = useF2Navigation();

  const openF2OnKey = (kind: F2FieldKind) => (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key !== 'F2' && e.code !== 'F2') return;
    e.preventDefault();
    e.stopPropagation();
    openF2Master({
      fieldKind: kind,
      returnFocusId: e.currentTarget.id || undefined,
      onSelectCreated: (rec) => {
        if (kind === 'state') {
          setForm((prev) => ({
            ...prev,
            stateId: String(rec.id ?? prev.stateId),
            state: String(rec.name ?? prev.state),
          }));
        }
        onStatusToast(`Saved ${kind} in Master and resumed City Master.`);
      },
    });
  };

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

  const stateOptions = useMemo<SelectOptionItem[]>(() => {
    const list: SelectOptionItem[] = (ctx?.states ?? []).map((s) => ({
      value: s.id,
      label: s.name,
      meta: s.gstStateCode || undefined,
    }));
    if (form.state && !list.some((s) => s.value === form.stateId)) {
      list.unshift({ value: form.stateId || form.state, label: form.state });
    }
    return list;
  }, [ctx, form.state, form.stateId]);

  const handleStateChange = (val: string) => {
    const matched = ctx?.states.find((s) => s.id === val || s.name === val);
    setForm((prev) => ({
      ...prev,
      stateId: matched?.id ?? '',
      state: matched?.name ?? val,
    }));
  };

  const savedRows = useMemo<MasterRecordRow[]>(
    () =>
      (ctx?.citiesList ?? []).map((c) => ({
        id: c.id,
        title: c.name,
        badges: [
          c.state ? `State: ${c.state}` : '',
          c.stdCode ? `STD: ${c.stdCode}` : '',
          c.pincode ? `PIN: ${c.pincode}` : '',
        ],
        raw: c as unknown as Record<string, unknown>,
      })),
    [ctx],
  );

  const loadCity = (raw: Record<string, unknown>) => {
    const c = raw as unknown as CityOption;
    setEditingId(c.id);
    setErrorMsg(null);
    setForm({
      name: c.name ?? '',
      stateId: c.stateId ?? '',
      state: c.state ?? '',
      stdCode: c.stdCode ?? '',
      pincode: c.pincode ?? '',
    });
    onStatusToast(`Loaded City "${c.name}" for editing.`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'City Name is compulsory.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.stateId && !form.state.trim()) {
      const msg = 'State Name is compulsory in City Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/cities/${editingId}` : '/api/masters/cities';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save City.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated City "${form.name.trim().toUpperCase()}" in database.`
          : `Saved City "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save City.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('City Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/cities/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete City.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted City "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete City.';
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
      onStatusToast('Ready for new City entry.');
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
          title="City Information"
          subtitle="Fields marked with * (City Name, State Name) are compulsory — State Name linked to State Master"
          icon="location_city"
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{savedRows.length} Saved</Badge>
              <Badge tone={editingId ? 'brand' : 'emerald'}>
                {editingId ? 'Editing City' : 'New City'}
              </Badge>
            </div>
          }
        />
        <div className="p-4 flex-1 min-h-0 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 max-w-5xl">
            <FormField
              id="city-name"
              label="City Name *"
              value={form.name}
              onChange={update('name')}
              placeholder="e.g. SURAT"
              highlight
              className="sm:col-span-2"
            />
            <FormField
              id="city-state"
              label="State Name (F2) *"
              value={form.stateId || form.state}
              onChange={handleStateChange}
              optionItems={stateOptions}
              emptyOptionLabel="Select State..."
              onKeyDown={openF2OnKey('state')}
              hintTitle="Press F2 to open State Master"
              className="sm:col-span-2"
            />
            <FormField
              id="city-std"
              label="STD Code"
              value={form.stdCode}
              onChange={update('stdCode')}
              placeholder="e.g. 0261"
              tabular
            />
            <FormField
              id="city-pin"
              label="PIN Code"
              value={form.pincode}
              onChange={update('pincode')}
              placeholder="e.g. 395002"
              tabular
            />
          </div>
        </div>
      </Card>

      <WorkspaceActionBar
        entryLabel={editingId ? `City: ${form.name}` : 'City Master'}
        hints={['New Entry', 'View/Modify Saved', 'Compulsory: City Name, State Name', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved City Master Records"
        subtitle="Load a city to modify or delete from database"
        icon="location_city"
        records={savedRows}
        endpoint="/api/masters/cities"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadCity}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted City "${label}" from database.`);
        }}
      />
    </div>
  );
};
