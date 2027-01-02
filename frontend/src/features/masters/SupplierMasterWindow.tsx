import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { useF2Navigation } from '../../lib/f2Context';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
  SupplierOption,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface SupplierMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

const EMPTY_FORM = {
  name: '',
  chqPrintName: '',
  address: '',
  address2: '',
  address3: '',
  city: '',
  phone: '',
  mobile1: '',
  mobile2: '',
  email: '',
  gstin: '',
  pan: '',
  aadharNo: '',
  defaultSuppAgentId: '',
  defaultTransportId: '',
  detailInfo: 'NO',
  contactPerson: '',
  cpMobileNo: '',
  bankName: '',
  bankAcNo: '',
  ifscCode: '',
  commPercent: '0.00',
  interestPercent: '0.00',
  sideDays: '0',
  drLimit: '0.00',
  mergeCompany: '',
  remark: '',
};

export const SupplierMasterWindow: React.FC<SupplierMasterWindowProps> = ({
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

  const onF2 = (fieldKind: 'city' | 'suppAgent' | 'transport', formKey: 'city' | 'defaultSuppAgentId' | 'defaultTransportId') =>
    (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (e.key !== 'F2' && e.code !== 'F2') return;
      e.preventDefault();
      e.stopPropagation();
      openF2Master({
        fieldKind,
        returnFocusId: e.currentTarget.id || undefined,
        onSelectCreated: (rec) => {
          const val = fieldKind === 'city' ? String(rec.name ?? '').toUpperCase() : String(rec.id ?? '');
          if (val) setForm((prev) => ({ ...prev, [formKey]: val }));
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
    const list = (ctx?.citiesList ?? []).map((c) => ({
      value: c.name,
      label: c.state ? `${c.name} (${c.state})` : c.name,
    }));
    if (form.city && !list.some((c) => c.value === form.city)) {
      list.unshift({ value: form.city, label: form.city });
    }
    return list;
  }, [ctx, form.city]);

  const agentOptions = useMemo<SelectOptionItem[]>(
    () =>
      (ctx?.brokers ?? []).map((b) => ({
        value: b.id,
        label: b.city ? `${b.name} (${b.role} · ${b.city})` : `${b.name} (${b.role})`,
      })),
    [ctx],
  );

  const transportOptions = useMemo<SelectOptionItem[]>(
    () =>
      (ctx?.transports ?? []).map((t) => ({
        value: t.id,
        label: t.city ? `${t.name} (${t.city})` : t.name,
      })),
    [ctx],
  );

  const savedRows = useMemo<MasterRecordRow[]>(() => {
    const suppliers = ctx?.suppliers ?? [];
    const brokers = ctx?.brokers ?? [];
    const transports = ctx?.transports ?? [];
    return suppliers.map((s) => {
      const ag = brokers.find((b) => b.id === s.defaultSuppAgentId)?.name;
      const tr = transports.find((t) => t.id === s.defaultTransportId)?.name;
      return {
        id: s.id,
        title: s.name,
        badges: [
          s.city ?? '',
          ag ? `Agent: ${ag}` : '',
          tr ? `Trans: ${tr}` : '',
          s.gstin ? `GST: ${s.gstin}` : '',
          s.mobile1 || s.phone || '',
        ],
        raw: s as unknown as Record<string, unknown>,
      };
    });
  }, [ctx]);

  const loadSupplier = (raw: Record<string, unknown>) => {
    const s = raw as unknown as SupplierOption;
    setEditingId(s.id);
    setErrorMsg(null);
    setForm({
      name: s.name ?? '',
      chqPrintName: s.chqPrintName ?? '',
      address: s.address ?? '',
      address2: s.address2 ?? '',
      address3: s.address3 ?? '',
      city: s.city ?? '',
      phone: s.phone ?? '',
      mobile1: s.mobile1 ?? '',
      mobile2: s.mobile2 ?? '',
      email: s.email ?? '',
      gstin: s.gstin ?? '',
      pan: s.pan ?? '',
      aadharNo: s.aadharNo ?? '',
      defaultSuppAgentId: s.defaultSuppAgentId ?? '',
      defaultTransportId: s.defaultTransportId ?? '',
      detailInfo: s.detailInfo ? 'YES' : 'NO',
      contactPerson: s.contactPerson ?? '',
      cpMobileNo: s.cpMobileNo ?? '',
      bankName: s.bankName ?? '',
      bankAcNo: s.bankAcNo ?? '',
      ifscCode: s.ifscCode ?? '',
      commPercent: String(s.commPercent ?? 0),
      interestPercent: String(s.interestPercent ?? 0),
      sideDays: String(s.sideDays ?? 0),
      drLimit: String(s.drLimit ?? 0),
      mergeCompany: s.mergeCompany ?? '',
      remark: s.remark ?? '',
    });
    onStatusToast(`Loaded Supplier "${s.name}" for editing.`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'Supplier Name is compulsory.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.city.trim()) {
      const msg = 'City is compulsory in Supplier Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.defaultSuppAgentId) {
      const msg = 'Agent is compulsory in Supplier Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.defaultTransportId) {
      const msg = 'Transport is compulsory in Supplier Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/suppliers/${editingId}` : '/api/masters/suppliers';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Supplier.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated Supplier "${form.name.trim().toUpperCase()}" in database.`
          : `Saved Supplier "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Supplier.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('Supplier Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/suppliers/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete Supplier.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted Supplier "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete Supplier.';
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
      onStatusToast('Ready for new Supplier entry.');
    } else if (action === 'save') {
      void handleSave();
    } else if (action === 'delete') {
      void handleDelete();
    } else if (action === 'view' || action === 'modify') {
      setIsSavedOpen(true);
    }
  };

  return (
    <div className="h-full flex flex-col gap-2 min-h-0">
      {errorMsg && (
        <div className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Single Complete-Screen Form */}
      <div className="flex-1 min-h-0 flex flex-col gap-2">
        <Card className="shrink-0">
          <CardHeader
            title="Supplier Profile, Address & Statutory Details"
            subtitle="Fields marked with * (Supplier Name, City, Agent, Transport) are compulsory"
            icon="badge"
            action={
              <div className="flex items-center gap-2">
                <Badge tone="neutral">{savedRows.length} Saved</Badge>
                <Badge tone={editingId ? 'brand' : 'emerald'}>
                  {editingId ? 'Editing Supplier' : 'New Supplier'}
                </Badge>
              </div>
            }
          />
          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <FormField id="sm-name" label="Supplier Name *" value={form.name} onChange={update('name')} highlight className="sm:col-span-2" />
            <FormField id="sm-chq" label="Chq Print Name" value={form.chqPrintName} onChange={update('chqPrintName')} className="sm:col-span-2" />
            <FormField id="sm-merge" label="Merge Company" value={form.mergeCompany} onChange={update('mergeCompany')} />
            <FormField
              id="sm-city"
              label="City * (F2)"
              value={form.city}
              onChange={update('city')}
              optionItems={cityOptions}
              emptyOptionLabel="Select City..."
              onKeyDown={onF2('city', 'city')}
              hintTitle="Press F2 to open City Master"
            />

            <FormField id="sm-addr1" label="Address" value={form.address} onChange={update('address')} className="sm:col-span-2" />
            <FormField id="sm-addr2" label="Address-II" value={form.address2} onChange={update('address2')} className="sm:col-span-2" />
            <FormField id="sm-addr3" label="Address-III" value={form.address3} onChange={update('address3')} className="sm:col-span-2" />

            <FormField id="sm-phone" label="Phone No" value={form.phone} onChange={update('phone')} tabular />
            <FormField id="sm-mob1" label="Mobile No-1" value={form.mobile1} onChange={update('mobile1')} tabular />
            <FormField id="sm-mob2" label="Mobile No-2" value={form.mobile2} onChange={update('mobile2')} tabular />
            <FormField id="sm-email" label="E-Mail ID" value={form.email} onChange={update('email')} className="sm:col-span-2" />
            <FormField
              id="sm-detinfo"
              label="Detail Info"
              value={form.detailInfo}
              onChange={update('detailInfo')}
              options={['NO', 'YES']}
              enterJumpToId={form.detailInfo === 'NO' ? 'workspace-save-btn' : undefined}
              hintTitle={form.detailInfo === 'NO' ? 'Press Enter to jump straight to Save' : 'Press Enter to fill details below'}
            />

            <FormField id="sm-gst" label="GSTIN/TIN" value={form.gstin} onChange={update('gstin')} tabular className="sm:col-span-2" />
            <FormField id="sm-pan" label="PAN No" value={form.pan} onChange={update('pan')} tabular />
            <FormField id="sm-aadhar" label="Aadhar Card No" value={form.aadharNo} onChange={update('aadharNo')} tabular />
            <FormField
              id="sm-agent"
              label="Agent * (F2)"
              value={form.defaultSuppAgentId}
              onChange={update('defaultSuppAgentId')}
              optionItems={agentOptions}
              emptyOptionLabel="Select Agent..."
              onKeyDown={onF2('suppAgent', 'defaultSuppAgentId')}
              hintTitle="Press F2 to open Agent Master"
            />
            <FormField
              id="sm-trans"
              label="Transport * (F2)"
              value={form.defaultTransportId}
              onChange={update('defaultTransportId')}
              optionItems={transportOptions}
              emptyOptionLabel="Select Transport..."
              onKeyDown={onF2('transport', 'defaultTransportId')}
              hintTitle="Press F2 to open Transport Master"
            />
          </div>
        </Card>

        <Card className={`flex-1 min-h-0 flex flex-col transition-opacity ${form.detailInfo === 'NO' ? 'opacity-60' : 'opacity-100'}`}>
          <CardHeader
            title="Contact Person, Bank Details & Trade Terms"
            subtitle={form.detailInfo === 'NO' ? 'Detail Info is NO — press Enter on Detail Info to jump straight to Save' : 'Bank information, commission/interest percentages, side days & credit limit'}
            icon="account_balance"
          />
          <div className="p-2.5 flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-6 gap-2 content-start">
            <FormField id="sm-cp" label="Contact Person" value={form.contactPerson} onChange={update('contactPerson')} className="col-span-2" />
            <FormField id="sm-cpmob" label="CP. Mobile No" value={form.cpMobileNo} onChange={update('cpMobileNo')} tabular />
            <FormField id="sm-bank" label="Bank Name" value={form.bankName} onChange={update('bankName')} className="col-span-2" />
            <FormField id="sm-ifsc" label="IFSC" value={form.ifscCode} onChange={update('ifscCode')} tabular />

            <FormField id="sm-acno" label="Bank A/c No" value={form.bankAcNo} onChange={update('bankAcNo')} tabular className="col-span-2" />
            <FormField id="sm-comm" label="Comm %" type="number" value={form.commPercent} onChange={update('commPercent')} tabular />
            <FormField id="sm-int" label="Interest %" type="number" value={form.interestPercent} onChange={update('interestPercent')} tabular />
            <FormField id="sm-side" label="Side Days" type="number" value={form.sideDays} onChange={update('sideDays')} tabular />
            <FormField id="sm-drlim" label="Dr Limit" type="number" value={form.drLimit} onChange={update('drLimit')} tabular />

            <FormField id="sm-remark" label="Remark" value={form.remark} onChange={update('remark')} className="col-span-2 sm:col-span-4 xl:col-span-6" />
          </div>
        </Card>
      </div>

      <WorkspaceActionBar
        entryLabel={editingId ? `Supplier: ${form.name}` : 'Supplier Master (Ctrl+B)'}
        hints={['New Entry', 'View/Modify Saved', 'Compulsory: Name, City, Agent, Transport', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved Supplier Master Records"
        subtitle="Load a supplier to modify or delete from database"
        icon="badge"
        records={savedRows}
        endpoint="/api/masters/suppliers"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadSupplier}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted Supplier "${label}" from database.`);
        }}
      />
    </div>
  );
};
