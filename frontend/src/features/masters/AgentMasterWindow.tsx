import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { F2FieldKind } from '../../config/navigation';
import { useF2Navigation } from '../../lib/f2Context';
import {
  BrokerOption,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface AgentMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
  defaultAgentFor?: string;
}

const DEFAULT_AGENT_FOR_OPTIONS = [
  'DEFAULT MILL/SUPPLIER A/C',
  'DEFAULT PARTY A/C',
  'SUB AGENT A/C',
  'SALESMAN A/C',
];

const EMPTY_FORM = {
  name: '',
  address: '',
  address2: '',
  address3: '',
  city: '',
  phone: '',
  mobileNo: '',
  gstin: '',
  pan: '',
  aadharNo: '',
  commPercent: '0.00',
  agentFor: 'DEFAULT MILL/SUPPLIER A/C',
};

export const AgentMasterWindow: React.FC<AgentMasterWindowProps> = ({
  onClose,
  onStatusToast,
  onRecordSaved,
  defaultAgentFor,
}) => {
  const [ctx, setCtx] = useState<WorkspaceContextData | null>(() => getCachedWorkspaceContext());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSavedOpen, setIsSavedOpen] = useState(false);
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    ...(defaultAgentFor ? { agentFor: defaultAgentFor } : {}),
  }));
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
          if (name) setForm((prev) => ({ ...prev, city: name }));
        }
        onStatusToast(`Saved ${kind} in Master and resumed Agent Master.`);
      },
    });
  };

  useEffect(() => {
    if (defaultAgentFor && !editingId) {
      setForm((prev) => ({ ...prev, agentFor: defaultAgentFor }));
    }
  }, [defaultAgentFor, editingId]);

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

  const agentForOptions = useMemo<SelectOptionItem[]>(() => {
    const opts: SelectOptionItem[] = DEFAULT_AGENT_FOR_OPTIONS.map((v) => ({ value: v, label: v }));
    for (const s of ctx?.suppliers ?? []) {
      const val = `SUPPLIER: ${s.name}`;
      opts.push({ value: val, label: val });
    }
    if (form.agentFor && !opts.some((o) => o.value === form.agentFor)) {
      opts.unshift({ value: form.agentFor, label: form.agentFor });
    }
    return opts;
  }, [ctx, form.agentFor]);

  const savedRows = useMemo<MasterRecordRow[]>(
    () =>
      (ctx?.brokers ?? []).map((b) => ({
        id: b.id,
        title: b.name,
        badges: [
          b.agentFor || b.role,
          b.city ?? '',
          `Comm: ${b.commPercent}%`,
          b.mobileNo || b.phone || '',
          b.gstin ? `GST: ${b.gstin}` : '',
        ],
        raw: b as unknown as Record<string, unknown>,
      })),
    [ctx],
  );

  const loadAgent = (raw: Record<string, unknown>) => {
    const b = raw as unknown as BrokerOption;
    setEditingId(b.id);
    setErrorMsg(null);
    const fallbackAgentFor =
      b.agentFor ??
      (b.role === 'SUPP_AGENT'
        ? 'DEFAULT MILL/SUPPLIER A/C'
        : b.role === 'SUB_AGENT'
        ? 'SUB AGENT A/C'
        : b.role === 'SALESMAN'
        ? 'SALESMAN A/C'
        : 'DEFAULT PARTY A/C');
    setForm({
      name: b.name ?? '',
      address: b.address ?? '',
      address2: b.address2 ?? '',
      address3: b.address3 ?? '',
      city: b.city ?? '',
      phone: b.phone ?? '',
      mobileNo: b.mobileNo ?? '',
      gstin: b.gstin ?? '',
      pan: b.pan ?? '',
      aadharNo: b.aadharNo ?? '',
      commPercent: String(b.commPercent ?? 0),
      agentFor: fallbackAgentFor,
    });
    onStatusToast(`Loaded Agent "${b.name}" for editing.`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'Agent Name is compulsory.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.city.trim()) {
      const msg = 'City is compulsory in Agent Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.agentFor.trim()) {
      const msg = 'Agent For is compulsory in Agent Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/brokers/${editingId}` : '/api/masters/brokers';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Agent.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated Agent "${form.name.trim().toUpperCase()}" in database.`
          : `Saved Agent "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Agent.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('Agent Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/brokers/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete Agent.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted Agent "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete Agent.';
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
      onStatusToast('Ready for new Agent entry.');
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

      {/* Single Complete-Screen Form */}
      <Card className="flex-1 min-h-0 flex flex-col">
        <CardHeader
          title="Agent Information"
          subtitle="Fields marked with * (Agent Name, City, Agent For) are compulsory"
          icon="handshake"
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{savedRows.length} Saved</Badge>
              <Badge tone={editingId ? 'brand' : 'emerald'}>
                {editingId ? 'Editing Agent' : 'New Agent'}
              </Badge>
            </div>
          }
        />
        <div className="p-3 sm:p-4 flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 content-start">
          <FormField id="am-name" label="Agent Name *" value={form.name} onChange={update('name')} highlight className="sm:col-span-2" />
          <FormField id="am-city" label="City (F2) *" value={form.city} onChange={update('city')} optionItems={cityOptions} emptyOptionLabel="Select City..." onKeyDown={openF2OnKey('city')} hintTitle="Press F2 to open City Master" />
          <FormField id="am-for" label="Agent For *" value={form.agentFor} onChange={update('agentFor')} optionItems={agentForOptions} emptyOptionLabel="Select Agent For..." />

          <FormField id="am-addr1" label="Address" value={form.address} onChange={update('address')} className="sm:col-span-2 xl:col-span-4" />
          <FormField id="am-addr2" label="Address-II" value={form.address2} onChange={update('address2')} className="sm:col-span-2" />
          <FormField id="am-addr3" label="Address-III" value={form.address3} onChange={update('address3')} className="sm:col-span-2" />

          <FormField id="am-phone" label="Phone No" value={form.phone} onChange={update('phone')} tabular />
          <FormField id="am-mobile" label="Mobile No" value={form.mobileNo} onChange={update('mobileNo')} tabular />
          <FormField id="am-comm" label="Commission %" type="number" value={form.commPercent} onChange={update('commPercent')} tabular />
          <FormField id="am-gst" label="GSTIN/TIN" value={form.gstin} onChange={update('gstin')} tabular />

          <FormField id="am-pan" label="PAN No" value={form.pan} onChange={update('pan')} tabular className="sm:col-span-1 xl:col-span-2" />
          <FormField id="am-aadhar" label="Aadhar Card No" value={form.aadharNo} onChange={update('aadharNo')} tabular className="sm:col-span-1 xl:col-span-2" />
        </div>
      </Card>

      <WorkspaceActionBar
        entryLabel={editingId ? `Agent: ${form.name}` : 'Agent Master'}
        hints={['New Entry', 'View/Modify Saved', 'Compulsory: Name, City, Agent For', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved Agent Master Records"
        subtitle="Load an agent to modify or delete from database"
        icon="handshake"
        records={savedRows}
        endpoint="/api/masters/brokers"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadAgent}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted Agent "${label}" from database.`);
        }}
      />
    </div>
  );
};
