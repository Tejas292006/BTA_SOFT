import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { MasterTabId } from '../../config/navigation';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { AgentMasterWindow } from './AgentMasterWindow';
import { BankMasterWindow } from './BankMasterWindow';
import { CategoryMasterWindow } from './CategoryMasterWindow';
import { CityMasterWindow } from './CityMasterWindow';
import { CutMasterWindow } from './CutMasterWindow';
import { ItemMasterWindow } from './ItemMasterWindow';
import { PartyMasterWindow } from './PartyMasterWindow';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';
import { StateMasterWindow } from './StateMasterWindow';
import { SupplierMasterWindow } from './SupplierMasterWindow';
import { TransportMasterWindow } from './TransportMasterWindow';

interface MastersWorkspaceProps {
  activeTab: MasterTabId;
  onSelectTab: (tab: MasterTabId) => void;
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

interface TabMeta {
  id: MasterTabId;
  label: string;
  icon: string;
  endpoint: string;
  description: string;
}

const MASTER_TABS: TabMeta[] = [
  { id: 'party', label: 'Party', icon: 'person', endpoint: '/api/masters/parties', description: 'Buyers linked to City, Agent & Transport' },
  { id: 'supplier', label: 'Supplier', icon: 'badge', endpoint: '/api/masters/suppliers', description: 'Mills/Suppliers linked to City, Agent & Transport' },
  { id: 'broker', label: 'Agent', icon: 'handshake', endpoint: '/api/masters/brokers', description: 'Agents, Sub Agents, Mill Agents & Salesmen' },
  { id: 'item', label: 'Item / Quality', icon: 'inventory_2', endpoint: '/api/masters/items', description: 'Fabrics, rate slabs, specs & images' },
  { id: 'category', label: 'Category', icon: 'category', endpoint: '/api/masters/categories', description: 'Categories linked to Item Master & Cut Master' },
  { id: 'cut', label: 'Cut', icon: 'content_cut', endpoint: '/api/masters/cuts', description: 'Cut names, categories, units, cut types & order' },
  { id: 'transport', label: 'Transport', icon: 'local_shipping', endpoint: '/api/masters/transports', description: 'Transporters linked to City & State Master' },
  { id: 'city', label: 'City', icon: 'location_city', endpoint: '/api/masters/cities', description: 'Cities linked to State Master with STD & PIN' },
  { id: 'state', label: 'State', icon: 'map', endpoint: '/api/masters/states', description: 'States, countries & GST state codes' },
  { id: 'unit', label: 'Units', icon: 'straighten', endpoint: '/api/masters/units', description: 'Units like CM, M, MTR, PCS, KGS for Items, Offers & Invoices' },
  { id: 'payment-mode', label: 'Payment Mode', icon: 'credit_card', endpoint: '/api/masters/payment-modes', description: 'Modes like CREDIT, CASH, NEFT/RTGS, UPI for Invoices' },
  { id: 'bank', label: 'Bank', icon: 'account_balance', endpoint: '/api/masters/banks', description: 'Banks & branches linked to Payment Advise' },
  { id: 'sample-type', label: 'Sample Type', icon: 'style', endpoint: '/api/masters/sample-types', description: 'Sample types used in Finish Sales Invoice' },
  { id: 'sundry', label: 'Sundry', icon: 'tune', endpoint: '/api/masters/sundries', description: 'Sundry charges & discounts for Finish Sales Invoice' },
  { id: 'narration', label: 'Terms & Narration', icon: 'notes', endpoint: '/api/masters/narrations', description: 'Standard Terms & Conditions for Finish Offer' },
];

export const MastersWorkspace: React.FC<MastersWorkspaceProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  onStatusToast,
  onRecordSaved,
}) => {
  const [ctx, setCtx] = useState<WorkspaceContextData | null>(() => getCachedWorkspaceContext());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSavedModalOpen, setIsSavedModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [pincode, setPincode] = useState('');
  const [phone, setPhone] = useState('');
  const [lrPrefix, setLrPrefix] = useState('');
  const [description, setDescription] = useState('');
  const [addLess, setAddLess] = useState<'ADD' | 'LESS'>('ADD');
  const [calcBy, setCalcBy] = useState<'AMOUNT' | 'PER'>('AMOUNT');
  const [calcOn, setCalcOn] = useState<'MANUAL' | 'GROSS_VALUE' | 'NET_VALUE'>('MANUAL');
  const [defaultRateOrAmt, setDefaultRateOrAmt] = useState('0');
  const [isDefaultSundry, setIsDefaultSundry] = useState(true);
  const [narrationBody, setNarrationBody] = useState('');
  const [moduleHint, setModuleHint] = useState('FINISH_OFFER');

  useEffect(() => {
    const unsub = subscribeWorkspaceContext((next) => setCtx(next));
    void fetchWorkspaceContext(!getCachedWorkspaceContext()).catch(() => {});
    return unsub;
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setErrorMsg(null);
    setName('');
    setCode('');
    setCity('');
    setStateVal('');
    setPincode('');
    setPhone('');
    setLrPrefix('');
    setDescription('');
    setAddLess('ADD');
    setCalcBy('AMOUNT');
    setCalcOn('MANUAL');
    setDefaultRateOrAmt('0');
    setIsDefaultSundry(true);
    setNarrationBody('');
    setModuleHint('FINISH_OFFER');
  };

  useEffect(() => {
    resetForm();
  }, [activeTab]);

  const tabMeta = MASTER_TABS.find((t) => t.id === activeTab) ?? MASTER_TABS[0];

  const countForTab = (tab: MasterTabId): number => {
    if (!ctx) return 0;
    switch (tab) {
      case 'party': return ctx.parties.length;
      case 'supplier': return ctx.suppliers.length;
      case 'item': return ctx.items.length;
      case 'category': return ctx.categories.length;
      case 'cut': return ctx.cuts.length;
      case 'state': return ctx.states.length;
      case 'city': return ctx.citiesList.length;
      case 'unit': return ctx.units.length;
      case 'transport': return ctx.transports.length;
      case 'broker': return ctx.brokers.length;
      case 'payment-mode': return ctx.paymentModes.length;
      case 'bank': return ctx.banks.length;
      case 'sample-type': return ctx.sampleTypes.length;
      case 'sundry': return ctx.sundryMasters.length;
      case 'narration': return ctx.narrations.length;
    }
  };

  const buildPayload = (): Record<string, unknown> => {
    switch (activeTab) {
      case 'city':
        return { name, state: stateVal, pincode };
      case 'unit':
        return { code, name: name || code, description };
      case 'transport':
        return { name, city, phone, lrPrefix };
      case 'payment-mode':
      case 'sample-type':
        return { name, description };
      case 'sundry':
        return { name, addLess, calcBy, calcOn, defaultRateOrAmt, isDefault: isDefaultSundry };
      case 'narration':
        return { title: name, body: narrationBody || name, moduleHint };
      default:
        return { name };
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `${tabMeta.endpoint}/${editingId}` : tabMeta.endpoint;
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Failed to save ${tabMeta.label}.`);
      }

      await fetchWorkspaceContext(true);
      if (data.item && onRecordSaved) {
        onRecordSaved(data.item as Record<string, unknown>);
      }
      onStatusToast(
        editingId
          ? `Updated ${tabMeta.label} record in database.`
          : `Added ${tabMeta.label} record to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to save ${tabMeta.label}.`;
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast(`${tabMeta.label} form cleared.`);
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${tabMeta.endpoint}/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Cannot delete ${tabMeta.label}.`);
      }
      await fetchWorkspaceContext(true);
      if (data.item && onRecordSaved) {
        onRecordSaved(data.item as Record<string, unknown>);
      }
      onStatusToast(`Deleted "${name}" from ${tabMeta.label}.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to delete ${tabMeta.label}.`;
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setSaving(false);
    }
  };

  const startEditRow = (row: Record<string, unknown>) => {
    setEditingId(String(row.id));
    setErrorMsg(null);
    switch (activeTab) {
      case 'city':
        setName(String(row.name ?? ''));
        setStateVal(String(row.state ?? ''));
        setPincode(String(row.pincode ?? ''));
        break;
      case 'unit':
        setCode(String(row.code ?? ''));
        setName(String(row.name ?? ''));
        setDescription(String(row.description ?? ''));
        break;
      case 'transport':
        setName(String(row.name ?? ''));
        setCity(String(row.city ?? ''));
        setPhone(String(row.phone ?? ''));
        setLrPrefix(String(row.lrPrefix ?? ''));
        break;
      case 'payment-mode':
      case 'sample-type':
        setName(String(row.name ?? ''));
        setDescription(String(row.description ?? ''));
        break;
      case 'sundry':
        setName(String(row.name ?? ''));
        setAddLess((row.addLess as 'ADD' | 'LESS') ?? 'ADD');
        setCalcBy((row.calcBy as 'AMOUNT' | 'PER') ?? 'AMOUNT');
        setCalcOn((row.calcOn as 'MANUAL' | 'GROSS_VALUE' | 'NET_VALUE') ?? 'MANUAL');
        setDefaultRateOrAmt(String(row.defaultRateOrAmt ?? 0));
        setIsDefaultSundry(Boolean(row.isDefault));
        break;
      case 'narration':
        setName(String(row.title ?? ''));
        setNarrationBody(String(row.body ?? ''));
        setModuleHint(String(row.moduleHint ?? 'FINISH_OFFER'));
        break;
    }
  };

  const savedRows = useMemo<MasterRecordRow[]>(() => {
    if (!ctx) return [];
    switch (activeTab) {
      case 'city':
        return ctx.citiesList.map((c) => ({
          id: c.id,
          title: c.name,
          badges: [c.state ?? '', c.pincode ?? ''],
          raw: c as unknown as Record<string, unknown>,
        }));
      case 'unit':
        return ctx.units.map((u) => ({
          id: u.id,
          title: u.code,
          badges: [u.name, u.description ?? ''],
          raw: u as unknown as Record<string, unknown>,
        }));
      case 'transport':
        return ctx.transports.map((t) => ({
          id: t.id,
          title: t.name,
          badges: [t.city ?? '', t.phone ?? '', t.lrPrefix ? `LR: ${t.lrPrefix}` : ''],
          raw: t as unknown as Record<string, unknown>,
        }));
      case 'payment-mode':
        return ctx.paymentModes.map((m) => ({
          id: m.id,
          title: m.name,
          badges: [m.description ?? ''],
          raw: m as unknown as Record<string, unknown>,
        }));
      case 'sample-type':
        return ctx.sampleTypes.map((s) => ({
          id: s.id,
          title: s.name,
          badges: [s.description ?? ''],
          raw: s as unknown as Record<string, unknown>,
        }));
      case 'sundry':
        return ctx.sundryMasters.map((s) => ({
          id: s.id,
          title: s.name,
          badges: [s.addLess, s.calcBy, s.calcOn, `Default: ${s.defaultRateOrAmt}`],
          raw: s as unknown as Record<string, unknown>,
        }));
      case 'narration':
        return ctx.narrations.map((n) => ({
          id: n.id,
          title: n.title,
          badges: [n.body, n.moduleHint ?? 'ALL'],
          raw: n as unknown as Record<string, unknown>,
        }));
      default:
        return [];
    }
  }, [ctx, activeTab]);

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      onClose();
    } else if (action === 'add' || action === 'new') {
      resetForm();
      onStatusToast(`Ready for new ${tabMeta.label} entry.`);
    } else if (action === 'save') {
      void handleSave();
    } else if (action === 'delete') {
      void handleDeleteCurrent();
    } else if (action === 'view' || action === 'modify') {
      setIsSavedModalOpen(true);
    }
  };

  const renderTabBar = () => (
    <Card className="shrink-0">
      <div className="px-3 py-1.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-display text-xs font-bold text-slate-900">
            Master Registers
          </h2>
          <span className="hidden md:inline text-[11px] text-slate-500 truncate">
            Single-screen master forms — use View / Modify in the bottom bar to inspect or edit saved records
          </span>
        </div>
        <Button variant="ghost" size="sm" icon="close" onClick={onClose}>
          Back to Dashboard
        </Button>
      </div>
      <div className="px-3 py-1.5 flex flex-wrap gap-1">
        {MASTER_TABS.map((t) => {
          const active = t.id === activeTab;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors border ${
                active
                  ? 'bg-brand-700 text-white border-brand-700 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span className="material-symbols-rounded text-[14px]" aria-hidden="true">
                {t.icon}
              </span>
              <span>{t.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {countForTab(t.id)}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );

  if (activeTab === 'party') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <PartyMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }
  if (activeTab === 'supplier') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <SupplierMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }
  if (activeTab === 'broker') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <AgentMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }
  if (activeTab === 'item') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <ItemMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }
  if (activeTab === 'category') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <CategoryMasterWindow onClose={onClose} onStatusToast={onStatusToast} />
        </div>
      </div>
    );
  }
  if (activeTab === 'cut') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <CutMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }
  if (activeTab === 'transport') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <TransportMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }
  if (activeTab === 'city') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <CityMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }
  if (activeTab === 'state') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <StateMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }
  if (activeTab === 'bank') {
    return (
      <div className="h-full flex flex-col gap-2 min-h-0">
        {renderTabBar()}
        <div className="flex-1 min-h-0">
          <BankMasterWindow onClose={onClose} onStatusToast={onStatusToast} onRecordSaved={onRecordSaved} />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col gap-2 min-h-0">
      {renderTabBar()}

      {errorMsg && (
        <div className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Single Complete-Screen Form (No Stored Records Section) */}
      <Card className="flex-1 min-h-0 flex flex-col">
        <CardHeader
          title={editingId ? `Edit ${tabMeta.label}` : `Add ${tabMeta.label}`}
          subtitle={tabMeta.description}
          icon={tabMeta.icon}
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{savedRows.length} Saved</Badge>
              <Badge tone={editingId ? 'brand' : 'emerald'}>
                {editingId ? 'Editing Record' : 'New Record'}
              </Badge>
            </div>
          }
        />
        <div className="p-3 sm:p-4 flex-1 min-h-0 overflow-y-auto">
          {activeTab === 'unit' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-4xl">
              <FormField id="m-unit-code" label="Unit Code *" value={code} onChange={setCode} placeholder="e.g. CM, M, MTR, PCS" highlight tabular />
              <FormField id="m-unit-name" label="Unit Label *" value={name} onChange={setName} placeholder="e.g. Centimeters" />
              <FormField id="m-unit-desc" label="Description" value={description} onChange={setDescription} />
            </div>
          )}

          {(activeTab === 'payment-mode' || activeTab === 'sample-type') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl">
              <FormField
                id="m-simple-name"
                label={activeTab === 'payment-mode' ? 'Payment Mode Name *' : 'Sample Type Name *'}
                value={name}
                onChange={setName}
                placeholder={activeTab === 'payment-mode' ? 'e.g. NEFT/RTGS, LC' : 'e.g. FRESH, LOT'}
                highlight
              />
              <FormField id="m-simple-desc" label="Description" value={description} onChange={setDescription} />
            </div>
          )}

          {activeTab === 'sundry' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 max-w-5xl">
              <FormField id="m-sun-name" label="Sundry Name *" value={name} onChange={setName} placeholder="e.g. FREIGHT, C.D." highlight className="sm:col-span-2" />
              <FormField id="m-sun-dir" label="Add / Less" value={addLess} onChange={(v) => setAddLess(v as 'ADD' | 'LESS')} options={['ADD', 'LESS']} />
              <FormField id="m-sun-by" label="Calc By" value={calcBy} onChange={(v) => setCalcBy(v as 'AMOUNT' | 'PER')} optionItems={[{ value: 'AMOUNT', label: 'AMOUNT' }, { value: 'PER', label: 'PER(%)' }]} />
              <FormField id="m-sun-on" label="Calc On" value={calcOn} onChange={(v) => setCalcOn(v as 'MANUAL' | 'GROSS_VALUE' | 'NET_VALUE')} optionItems={[{ value: 'MANUAL', label: 'Manual' }, { value: 'GROSS_VALUE', label: 'GROSS VALUE' }, { value: 'NET_VALUE', label: 'NET VALUE' }]} />
              <FormField id="m-sun-amt" label="Default Rate / Amt" type="number" value={defaultRateOrAmt} onChange={setDefaultRateOrAmt} tabular />
              <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-slate-700 pt-4">
                <input
                  type="checkbox"
                  checked={isDefaultSundry}
                  onChange={(e) => setIsDefaultSundry(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
                />
                Include automatically as default sundry row on new Finish Sales Invoices
              </label>
            </div>
          )}

          {activeTab === 'narration' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 max-w-5xl">
              <FormField id="m-nar-title" label="Short Title *" value={name} onChange={setName} placeholder="e.g. DELIVERY 7 DAYS" highlight />
              <FormField id="m-nar-hint" label="Module" value={moduleHint} onChange={setModuleHint} options={['FINISH_OFFER', 'FINISH_SALES_INVOICE', 'ALL']} />
              <FormField id="m-nar-body" label="Condition / Remark Text *" value={narrationBody} onChange={setNarrationBody} placeholder="Full printed condition text" className="sm:col-span-2" />
            </div>
          )}
        </div>
      </Card>

      <WorkspaceActionBar
        entryLabel={editingId ? `${tabMeta.label}: ${name}` : `${tabMeta.label} Master`}
        hints={['New Entry', 'View/Modify Saved', 'ESC Close']}
        isBusy={saving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedModalOpen}
        title={`Saved ${tabMeta.label} Records`}
        subtitle={`Load a ${tabMeta.label.toLowerCase()} record to modify or delete`}
        icon={tabMeta.icon}
        records={savedRows}
        endpoint={tabMeta.endpoint}
        onClose={() => setIsSavedModalOpen(false)}
        onSelectRecord={startEditRow}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted "${label}" from ${tabMeta.label}.`);
        }}
      />
    </div>
  );
};
