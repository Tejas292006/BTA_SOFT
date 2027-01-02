import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { useF2Navigation } from '../../lib/f2Context';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  PartyOption,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface PartyMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

const EMPTY_FORM = {
  name: '',
  chqPrintName: '',
  mergeCompany: '',
  address: '',
  address2: '',
  address3: '',
  city: '',
  phone: '',
  openingBalance: '0.00',
  openingBalanceType: 'DR',
  mobile1: '',
  mobile2: '',
  email: '',
  gstin: '',
  pan: '',
  aadharNo: '',
  defaultAgentId: '',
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
  postage: '0.00',
  adhatPercent: '0.00',
  drLimit: '0.00',
  daysLimit: '0',
  remark: '',
  terms1: '',
  terms2: '',
  terms3: '',
  terms4: '',
  mobileApp: 'NO',
};

export const PartyMasterWindow: React.FC<PartyMasterWindowProps> = ({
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
  const [chqTouched, setChqTouched] = useState(false);
  const { openF2Master } = useF2Navigation();

  const onF2 = (fieldKind: 'city' | 'agent' | 'transport', formKey: 'city' | 'defaultAgentId' | 'defaultTransportId') =>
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
    if (key === 'chqPrintName') {
      setChqTouched(true);
      setForm((prev) => ({ ...prev, chqPrintName: val }));
      return;
    }
    if (key === 'name') {
      setForm((prev) => ({
        ...prev,
        name: val,
        chqPrintName: chqTouched ? prev.chqPrintName : val,
      }));
      return;
    }
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const resetForm = () => {
    setEditingId(null);
    setErrorMsg(null);
    setChqTouched(false);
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
    const parties = ctx?.parties ?? [];
    const brokers = ctx?.brokers ?? [];
    const transports = ctx?.transports ?? [];
    return parties.map((p) => {
      const ag = brokers.find((b) => b.id === p.defaultAgentId)?.name;
      const tr = transports.find((t) => t.id === p.defaultTransportId)?.name;
      return {
        id: p.id,
        title: p.name,
        badges: [
          p.city ?? '',
          ag ? `Agent: ${ag}` : '',
          tr ? `Trans: ${tr}` : '',
          p.gstin ? `GST: ${p.gstin}` : '',
          p.mobile1 || p.phone || '',
        ],
        raw: p as unknown as Record<string, unknown>,
      };
    });
  }, [ctx]);

  const loadParty = (raw: Record<string, unknown>) => {
    const p = raw as unknown as PartyOption;
    setEditingId(p.id);
    setErrorMsg(null);
    setChqTouched(true);
    setForm({
      name: p.name ?? '',
      chqPrintName: p.chqPrintName ?? '',
      mergeCompany: p.mergeCompany ?? '',
      address: p.address ?? '',
      address2: p.address2 ?? '',
      address3: p.address3 ?? '',
      city: p.city ?? '',
      phone: p.phone ?? '',
      openingBalance: String(p.openingBalance ?? 0),
      openingBalanceType: p.openingBalanceType ?? 'DR',
      mobile1: p.mobile1 ?? '',
      mobile2: p.mobile2 ?? '',
      email: p.email ?? '',
      gstin: p.gstin ?? '',
      pan: p.pan ?? '',
      aadharNo: p.aadharNo ?? '',
      defaultAgentId: p.defaultAgentId ?? '',
      defaultTransportId: p.defaultTransportId ?? '',
      detailInfo: p.detailInfo ? 'YES' : 'NO',
      contactPerson: p.contactPerson ?? '',
      cpMobileNo: p.cpMobileNo ?? '',
      bankName: p.bankName ?? '',
      bankAcNo: p.bankAcNo ?? '',
      ifscCode: p.ifscCode ?? '',
      commPercent: String(p.commPercent ?? 0),
      interestPercent: String(p.interestPercent ?? 0),
      sideDays: String(p.sideDays ?? p.creditDays ?? 0),
      postage: String(p.postage ?? 0),
      adhatPercent: String(p.adhatPercent ?? 0),
      drLimit: String(p.drLimit ?? 0),
      daysLimit: String(p.daysLimit ?? 0),
      remark: p.remark ?? '',
      terms1: p.terms1 ?? '',
      terms2: p.terms2 ?? '',
      terms3: p.terms3 ?? '',
      terms4: p.terms4 ?? '',
      mobileApp: p.mobileApp ? 'YES' : 'NO',
    });
    onStatusToast(`Loaded Party "${p.name}" for editing.`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'Party Name is compulsory.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.city.trim()) {
      const msg = 'City is compulsory in Party Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.defaultAgentId) {
      const msg = 'Agent Name is compulsory in Party Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.defaultTransportId) {
      const msg = 'Transport is compulsory in Party Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/parties/${editingId}` : '/api/masters/parties';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Party.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated Party "${form.name.trim().toUpperCase()}" in database.`
          : `Saved Party "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Party.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('Party Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/parties/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete Party.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted Party "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete Party.';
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
      onStatusToast('Ready for new Party entry.');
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
            title="Party Profile, Address & Statutory Details"
            subtitle="Fields marked with * (Party Name, City, Agent Name, Transport) are compulsory"
            icon="person"
            action={
              <div className="flex items-center gap-2">
                <Badge tone="neutral">{savedRows.length} Saved</Badge>
                <Badge tone={editingId ? 'brand' : 'emerald'}>
                  {editingId ? 'Editing Party' : 'New Party'}
                </Badge>
              </div>
            }
          />
          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <FormField id="pm-name" label="Party Name *" value={form.name} onChange={update('name')} highlight className="sm:col-span-2" />
            <FormField id="pm-chq" label="Chq Print Name" value={form.chqPrintName} onChange={update('chqPrintName')} className="sm:col-span-2" />
            <FormField id="pm-merge" label="Merge Company" value={form.mergeCompany} onChange={update('mergeCompany')} />
            <FormField
              id="pm-city"
              label="City * (F2)"
              value={form.city}
              onChange={update('city')}
              optionItems={cityOptions}
              emptyOptionLabel="Select City..."
              onKeyDown={onF2('city', 'city')}
              hintTitle="Press F2 to open City Master"
            />

            <FormField id="pm-addr1" label="Address" value={form.address} onChange={update('address')} className="sm:col-span-2" />
            <FormField id="pm-addr2" label="Address-II" value={form.address2} onChange={update('address2')} className="sm:col-span-2" />
            <FormField id="pm-addr3" label="Address-III" value={form.address3} onChange={update('address3')} className="sm:col-span-2" />

            <FormField id="pm-phone" label="Phone No" value={form.phone} onChange={update('phone')} tabular />
            <FormField id="pm-mob1" label="Mobile No-1" value={form.mobile1} onChange={update('mobile1')} tabular />
            <FormField id="pm-mob2" label="Mobile No-2" value={form.mobile2} onChange={update('mobile2')} tabular />
            <FormField id="pm-email" label="E-Mail ID" value={form.email} onChange={update('email')} className="sm:col-span-2" />
            <FormField id="pm-mapp" label="Mobile App" value={form.mobileApp} onChange={update('mobileApp')} options={['NO', 'YES']} />

            <FormField id="pm-gst" label="GSTIN/TIN" value={form.gstin} onChange={update('gstin')} tabular className="sm:col-span-2" />
            <FormField id="pm-pan" label="PAN No" value={form.pan} onChange={update('pan')} tabular />
            <FormField id="pm-aadhar" label="Aadhar Card No" value={form.aadharNo} onChange={update('aadharNo')} tabular />
            <FormField
              id="pm-agent"
              label="Agent Name * (F2)"
              value={form.defaultAgentId}
              onChange={update('defaultAgentId')}
              optionItems={agentOptions}
              emptyOptionLabel="Select Agent..."
              onKeyDown={onF2('agent', 'defaultAgentId')}
              hintTitle="Press F2 to open Agent Master"
            />
            <FormField
              id="pm-trans"
              label="Transport * (F2)"
              value={form.defaultTransportId}
              onChange={update('defaultTransportId')}
              optionItems={transportOptions}
              emptyOptionLabel="Select Transport..."
              onKeyDown={onF2('transport', 'defaultTransportId')}
              hintTitle="Press F2 to open Transport Master"
            />

            <FormField id="pm-opbal" label="Opening Balance" type="number" value={form.openingBalance} onChange={update('openingBalance')} tabular className="sm:col-span-2" />
            <FormField id="pm-baltype" label="Balance Type" value={form.openingBalanceType} onChange={update('openingBalanceType')} options={['DR', 'CR']} className="sm:col-span-2" />
            <FormField
              id="pm-detinfo"
              label="Detail Info"
              value={form.detailInfo}
              onChange={update('detailInfo')}
              options={['NO', 'YES']}
              enterJumpToId={form.detailInfo === 'NO' ? 'workspace-save-btn' : undefined}
              hintTitle={form.detailInfo === 'NO' ? 'Press Enter to jump straight to Save' : 'Press Enter to fill details below'}
              className="sm:col-span-2"
            />
          </div>
        </Card>

        <Card className={`flex-1 min-h-0 flex flex-col transition-opacity ${form.detailInfo === 'NO' ? 'opacity-60' : 'opacity-100'}`}>
          <CardHeader
            title="Financial, Bank, Credit Limits & Terms"
            subtitle={form.detailInfo === 'NO' ? 'Detail Info is NO — press Enter on Detail Info to jump straight to Save' : 'Contact person, bank account, commission/interest slabs & default terms'}
            icon="account_balance"
          />
          <div className="p-2.5 flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-6 gap-2 content-start">
            <FormField id="pm-cp" label="Contact Person" value={form.contactPerson} onChange={update('contactPerson')} className="col-span-2" />
            <FormField id="pm-cpmob" label="CP. Mobile No" value={form.cpMobileNo} onChange={update('cpMobileNo')} tabular />

            <FormField id="pm-bank" label="Bank Name" value={form.bankName} onChange={update('bankName')} className="col-span-2" />
            <FormField id="pm-acno" label="Bank A/c No" value={form.bankAcNo} onChange={update('bankAcNo')} tabular className="col-span-2" />
            <FormField id="pm-ifsc" label="IFSC" value={form.ifscCode} onChange={update('ifscCode')} tabular />
            <FormField id="pm-comm" label="Comm %" type="number" value={form.commPercent} onChange={update('commPercent')} tabular />

            <FormField id="pm-int" label="Interest %" type="number" value={form.interestPercent} onChange={update('interestPercent')} tabular />
            <FormField id="pm-side" label="Side Days" type="number" value={form.sideDays} onChange={update('sideDays')} tabular />
            <FormField id="pm-post" label="Postage" type="number" value={form.postage} onChange={update('postage')} tabular />
            <FormField id="pm-adhat" label="Adhat %" type="number" value={form.adhatPercent} onChange={update('adhatPercent')} tabular />
            <FormField id="pm-drlim" label="Dr Limit" type="number" value={form.drLimit} onChange={update('drLimit')} tabular />
            <FormField id="pm-daylim" label="Days Limit" type="number" value={form.daysLimit} onChange={update('daysLimit')} tabular />

            <FormField id="pm-remark" label="Remark" value={form.remark} onChange={update('remark')} className="col-span-2" />
            <FormField id="pm-t1" label="Terms-1" value={form.terms1} onChange={update('terms1')} />
            <FormField id="pm-t2" label="Terms-2" value={form.terms2} onChange={update('terms2')} />
            <FormField id="pm-t3" label="Terms-3" value={form.terms3} onChange={update('terms3')} />
            <FormField id="pm-t4" label="Terms-4" value={form.terms4} onChange={update('terms4')} />
          </div>
        </Card>
      </div>

      <WorkspaceActionBar
        entryLabel={editingId ? `Party: ${form.name}` : 'Party Master (Ctrl+A)'}
        hints={['New Entry', 'View/Modify Saved', 'Compulsory: Name, City, Agent, Transport', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved Party Master Records"
        subtitle="Load a party to modify or delete from database"
        icon="person"
        records={savedRows}
        endpoint="/api/masters/parties"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadParty}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted Party "${label}" from database.`);
        }}
      />
    </div>
  );
};
