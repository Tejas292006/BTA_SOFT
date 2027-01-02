import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { F2FieldKind } from '../../config/navigation';
import { useF2Navigation } from '../../lib/f2Context';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
  TransportOption,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface TransportMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

const EMPTY_FORM = {
  name: '',
  address: '',
  city: '',
  state: '',
  stateId: '',
  gstin: '',
  phone: '',
  mobileNo: '',
  email: '',
};

export const TransportMasterWindow: React.FC<TransportMasterWindowProps> = ({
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
        if (kind === 'city') {
          const name = String(rec.name ?? '');
          if (name) {
            setForm((prev) => ({
              ...prev,
              city: name,
              state: rec.state ? String(rec.state) : prev.state,
              stateId: rec.stateId ? String(rec.stateId) : prev.stateId,
            }));
          }
        } else if (kind === 'state') {
          const name = String(rec.name ?? '');
          if (name) {
            setForm((prev) => ({
              ...prev,
              state: name,
              stateId: String(rec.id ?? ''),
            }));
          }
        }
        onStatusToast(`Saved ${kind} in Master and resumed Transport Master.`);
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

  const cityOptions = useMemo<SelectOptionItem[]>(() => {
    const list: SelectOptionItem[] = (ctx?.citiesList ?? []).map((c) => ({
      value: c.name,
      label: c.name,
      meta: c.state || undefined,
    }));
    if (form.city && !list.some((c) => c.value === form.city)) {
      list.unshift({ value: form.city, label: form.city });
    }
    return list;
  }, [ctx, form.city]);

  const stateOptions = useMemo<SelectOptionItem[]>(() => {
    const list: SelectOptionItem[] = (ctx?.states ?? []).map((s) => ({
      value: s.name,
      label: s.name,
      meta: s.gstStateCode || undefined,
    }));
    if (form.state && !list.some((s) => s.value === form.state)) {
      list.unshift({ value: form.state, label: form.state });
    }
    return list;
  }, [ctx, form.state]);

  const handleCityChange = (cityName: string) => {
    const matchedCity = ctx?.citiesList.find((c) => c.name === cityName);
    setForm((prev) => ({
      ...prev,
      city: cityName,
      state: matchedCity?.state ?? prev.state,
      stateId: matchedCity?.stateId ?? prev.stateId,
    }));
  };

  const handleStateChange = (stateName: string) => {
    const matchedState = ctx?.states.find((s) => s.name === stateName);
    setForm((prev) => ({
      ...prev,
      state: stateName,
      stateId: matchedState?.id ?? '',
    }));
  };

  const savedRows = useMemo<MasterRecordRow[]>(
    () =>
      (ctx?.transports ?? []).map((t) => ({
        id: t.id,
        title: t.name,
        badges: [
          t.city ?? '',
          t.state ?? '',
          t.gstin ? `GST: ${t.gstin}` : '',
          t.mobileNo || t.phone || '',
        ],
        raw: t as unknown as Record<string, unknown>,
      })),
    [ctx],
  );

  const loadTransport = (raw: Record<string, unknown>) => {
    const t = raw as unknown as TransportOption;
    setEditingId(t.id);
    setErrorMsg(null);
    setForm({
      name: t.name ?? '',
      address: t.address ?? '',
      city: t.city ?? '',
      state: t.state ?? '',
      stateId: t.stateId ?? '',
      gstin: t.gstin ?? '',
      phone: t.phone ?? '',
      mobileNo: t.mobileNo ?? '',
      email: t.email ?? '',
    });
    onStatusToast(`Loaded Transport "${t.name}" for editing.`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'Transport Name is required.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/transports/${editingId}` : '/api/masters/transports';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Transport.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated Transport "${form.name.trim().toUpperCase()}" in database.`
          : `Saved Transport "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Transport.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('Transport Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/transports/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete Transport.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted Transport "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete Transport.';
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
      onStatusToast('Ready for new Transport entry.');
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
          title="Transport Information"
          subtitle="Manage transporter details, City/State linkage, GSTIN & contact info"
          icon="local_shipping"
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{savedRows.length} Saved</Badge>
              <Badge tone={editingId ? 'brand' : 'emerald'}>
                {editingId ? 'Editing Transport' : 'New Transport'}
              </Badge>
            </div>
          }
        />
        <div className="p-4 flex-1 min-h-0 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 max-w-5xl">
            <FormField
              id="tr-name"
              label="Name *"
              value={form.name}
              onChange={update('name')}
              placeholder="e.g. VRL LOGISTICS"
              highlight
              className="sm:col-span-2"
            />
            <FormField
              id="tr-gstin"
              label="GSTIN"
              value={form.gstin}
              onChange={update('gstin')}
              tabular
              className="sm:col-span-2"
            />
            <FormField
              id="tr-address"
              label="Address"
              value={form.address}
              onChange={update('address')}
              className="sm:col-span-2 xl:col-span-4"
            />
            <FormField
              id="tr-city"
              label="City (F2)"
              value={form.city}
              onChange={handleCityChange}
              optionItems={cityOptions}
              emptyOptionLabel="Select City..."
              onKeyDown={openF2OnKey('city')}
              hintTitle="Press F2 to open City Master"
              className="sm:col-span-1 xl:col-span-2"
            />
            <FormField
              id="tr-state"
              label="State (F2)"
              value={form.state}
              onChange={handleStateChange}
              optionItems={stateOptions}
              emptyOptionLabel="Select State..."
              onKeyDown={openF2OnKey('state')}
              hintTitle="Press F2 to open State Master"
              className="sm:col-span-1 xl:col-span-2"
            />
            <FormField
              id="tr-phone"
              label="Phone No"
              value={form.phone}
              onChange={update('phone')}
              tabular
            />
            <FormField
              id="tr-mobile"
              label="Mobile No."
              value={form.mobileNo}
              onChange={update('mobileNo')}
              tabular
            />
            <FormField
              id="tr-email"
              label="Email Address"
              value={form.email}
              onChange={update('email')}
              className="sm:col-span-2"
            />
          </div>
        </div>
      </Card>

      <WorkspaceActionBar
        entryLabel={editingId ? `Transport: ${form.name}` : 'Transport Master'}
        hints={['New Entry', 'View/Modify Saved', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved Transport Master Records"
        subtitle="Load a transport record to modify or delete from database"
        icon="local_shipping"
        records={savedRows}
        endpoint="/api/masters/transports"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadTransport}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted Transport "${label}" from database.`);
        }}
      />
    </div>
  );
};
