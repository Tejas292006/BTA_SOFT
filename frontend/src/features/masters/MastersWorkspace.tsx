import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { MasterTabId } from '../../config/navigation';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';

interface MastersWorkspaceProps {
  activeTab: MasterTabId;
  onSelectTab: (tab: MasterTabId) => void;
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

interface TabMeta {
  id: MasterTabId;
  label: string;
  icon: string;
  endpoint: string;
  description: string;
}

const MASTER_TABS: TabMeta[] = [
  { id: 'party', label: 'Party', icon: 'person', endpoint: '/api/masters/parties', description: 'Buyers linked to City, Default Transport & Default Agent' },
  { id: 'supplier', label: 'Supplier', icon: 'badge', endpoint: '/api/masters/suppliers', description: 'Mills/Suppliers linked to City & Default Supp Agent' },
  { id: 'item', label: 'Item / Quality', icon: 'inventory_2', endpoint: '/api/masters/items', description: 'Fabrics & qualities linked to Unit Master' },
  { id: 'city', label: 'City / Despatch', icon: 'location_city', endpoint: '/api/masters/cities', description: 'Cities used in Parties, Suppliers, Transports & Despatch' },
  { id: 'unit', label: 'Units', icon: 'straighten', endpoint: '/api/masters/units', description: 'Units like CM, M, MTR, PCS, KGS for Items, Offers & Invoices' },
  { id: 'transport', label: 'Transport', icon: 'local_shipping', endpoint: '/api/masters/transports', description: 'Transporters linked to City Master' },
  { id: 'broker', label: 'Broker / Agent', icon: 'handshake', endpoint: '/api/masters/brokers', description: 'Agents, Supp Agents, Sub Agents & Salesmen linked to City' },
  { id: 'payment-mode', label: 'Payment Mode', icon: 'credit_card', endpoint: '/api/masters/payment-modes', description: 'Modes like CREDIT, CASH, NEFT/RTGS, UPI for Invoices' },
  { id: 'sample-type', label: 'Sample Type', icon: 'style', endpoint: '/api/masters/sample-types', description: 'Sample types used in Finish Sales Invoice' },
  { id: 'sundry', label: 'Sundry', icon: 'tune', endpoint: '/api/masters/sundries', description: 'Sundry charges & discounts for Finish Sales Invoice' },
  { id: 'narration', label: 'Terms & Narration', icon: 'notes', endpoint: '/api/masters/narrations', description: 'Standard Terms & Conditions for Finish Offer' },
];

export const MastersWorkspace: React.FC<MastersWorkspaceProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  onStatusToast,
}) => {
  const [ctx, setCtx] = useState<WorkspaceContextData | null>(() => getCachedWorkspaceContext());
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Unified form fields (reset when switching tabs)
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [pincode, setPincode] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [creditDays, setCreditDays] = useState('0');
  const [defaultTransportId, setDefaultTransportId] = useState('');
  const [defaultAgentId, setDefaultAgentId] = useState('');
  const [defaultSuppAgentId, setDefaultSuppAgentId] = useState('');
  const [lrPrefix, setLrPrefix] = useState('');
  const [role, setRole] = useState<'AGENT' | 'SUPP_AGENT' | 'SUB_AGENT' | 'SALESMAN'>('AGENT');
  const [commPercent, setCommPercent] = useState('0');
  const [category, setCategory] = useState<'FINISH' | 'YARN' | 'GREY'>('FINISH');
  const [hsnCode, setHsnCode] = useState('');
  const [defaultCut, setDefaultCut] = useState('');
  const [defaultRate, setDefaultRate] = useState('0');
  const [defaultRateOn, setDefaultRateOn] = useState('');
  const [gstPercent, setGstPercent] = useState('5');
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

  const resetForm = (tab: MasterTabId, latestCtx: WorkspaceContextData | null) => {
    setEditingId(null);
    setErrorMsg(null);
    setName('');
    setCode('');
    setCity('');
    setStateVal('');
    setPincode('');
    setAddress('');
    setPhone('');
    setEmail('');
    setGstin('');
    setPan('');
    setCreditDays('0');
    setDefaultTransportId('');
    setDefaultAgentId('');
    setDefaultSuppAgentId('');
    setLrPrefix('');
    setRole('AGENT');
    setCommPercent('0');
    setCategory('FINISH');
    setHsnCode('');
    setDefaultCut('');
    setDefaultRate('0');
    setDefaultRateOn(
      tab === 'item' ? latestCtx?.units[0]?.code ?? '' : '',
    );
    setGstPercent('5');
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
    resetForm(activeTab, ctx);
    setSearchQuery('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const tabMeta = MASTER_TABS.find((t) => t.id === activeTab) ?? MASTER_TABS[0];

  const cityOptions = useMemo<SelectOptionItem[]>(
    () => (ctx?.citiesList ?? []).map((c) => ({ value: c.name, label: c.state ? `${c.name} (${c.state})` : c.name })),
    [ctx],
  );

  const transportOptions = useMemo<SelectOptionItem[]>(
    () => (ctx?.transports ?? []).map((t) => ({ value: t.id, label: t.city ? `${t.name} (${t.city})` : t.name })),
    [ctx],
  );

  const agentOptions = useMemo<SelectOptionItem[]>(
    () => (ctx?.brokers ?? []).filter((b) => b.role === 'AGENT').map((b) => ({ value: b.id, label: b.name })),
    [ctx],
  );

  const suppAgentOptions = useMemo<SelectOptionItem[]>(
    () => (ctx?.brokers ?? []).filter((b) => b.role === 'SUPP_AGENT').map((b) => ({ value: b.id, label: b.name })),
    [ctx],
  );

  const unitOptions = useMemo<SelectOptionItem[]>(
    () => (ctx?.units ?? []).map((u) => ({ value: u.code, label: `${u.code} — ${u.name}` })),
    [ctx],
  );

  const handleCitySelect = (selectedCity: string) => {
    setCity(selectedCity);
    const matched = ctx?.citiesList.find((c) => c.name === selectedCity);
    if (matched?.state) {
      setStateVal(matched.state);
    }
  };

  const countForTab = (tab: MasterTabId): number => {
    if (!ctx) return 0;
    switch (tab) {
      case 'party': return ctx.parties.length;
      case 'supplier': return ctx.suppliers.length;
      case 'item': return ctx.items.length;
      case 'city': return ctx.citiesList.length;
      case 'unit': return ctx.units.length;
      case 'transport': return ctx.transports.length;
      case 'broker': return ctx.brokers.length;
      case 'payment-mode': return ctx.paymentModes.length;
      case 'sample-type': return ctx.sampleTypes.length;
      case 'sundry': return ctx.sundryMasters.length;
      case 'narration': return ctx.narrations.length;
    }
  };

  const buildPayload = (): Record<string, unknown> => {
    switch (activeTab) {
      case 'party':
        return {
          name,
          code,
          city,
          state: stateVal,
          address,
          phone,
          email,
          gstin,
          pan,
          creditDays,
          defaultTransportId: defaultTransportId || null,
          defaultAgentId: defaultAgentId || null,
        };
      case 'supplier':
        return {
          name,
          code,
          city,
          state: stateVal,
          address,
          phone,
          email,
          gstin,
          pan,
          defaultSuppAgentId: defaultSuppAgentId || null,
        };
      case 'item':
        return {
          name,
          code,
          category,
          hsnCode,
          defaultCut,
          defaultRate,
          defaultRateOn: defaultRateOn || ctx?.units[0]?.code || 'MTR',
          gstPercent,
          description,
        };
      case 'city':
        return { name, state: stateVal, pincode };
      case 'unit':
        return { code, name: name || code, description };
      case 'transport':
        return { name, city, phone, lrPrefix };
      case 'broker':
        return { name, role, city, commPercent, phone };
      case 'payment-mode':
        return { name, description };
      case 'sample-type':
        return { name, description };
      case 'sundry':
        return { name, addLess, calcBy, calcOn, defaultRateOrAmt, isDefault: isDefaultSundry };
      case 'narration':
        return { title: name, body: narrationBody || name, moduleHint };
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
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

      const fresh = await fetchWorkspaceContext(true);
      onStatusToast(
        editingId
          ? `Updated ${tabMeta.label} record in database.`
          : `Added ${tabMeta.label} record to database.`,
      );
      resetForm(activeTab, fresh);
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to save ${tabMeta.label}.`;
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, label: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`${tabMeta.endpoint}/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Cannot delete ${label}.`);
      }
      const fresh = await fetchWorkspaceContext(true);
      if (editingId === id) {
        resetForm(activeTab, fresh);
      }
      onStatusToast(`Deleted "${label}" from ${tabMeta.label}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to delete ${label}.`;
      setErrorMsg(msg);
      onStatusToast(msg);
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const startEditRow = (row: Record<string, unknown>) => {
    setEditingId(String(row.id));
    setErrorMsg(null);
    switch (activeTab) {
      case 'party':
        setName(String(row.name ?? ''));
        setCode(String(row.code ?? ''));
        setCity(String(row.city ?? ''));
        setStateVal(String(row.state ?? ''));
        setAddress(String(row.address ?? ''));
        setPhone(String(row.phone ?? ''));
        setEmail(String(row.email ?? ''));
        setGstin(String(row.gstin ?? ''));
        setPan(String(row.pan ?? ''));
        setCreditDays(String(row.creditDays ?? 0));
        setDefaultTransportId(String(row.defaultTransportId ?? ''));
        setDefaultAgentId(String(row.defaultAgentId ?? ''));
        break;
      case 'supplier':
        setName(String(row.name ?? ''));
        setCode(String(row.code ?? ''));
        setCity(String(row.city ?? ''));
        setStateVal(String(row.state ?? ''));
        setAddress(String(row.address ?? ''));
        setPhone(String(row.phone ?? ''));
        setEmail(String(row.email ?? ''));
        setGstin(String(row.gstin ?? ''));
        setPan(String(row.pan ?? ''));
        setDefaultSuppAgentId(String(row.defaultSuppAgentId ?? ''));
        break;
      case 'item':
        setName(String(row.name ?? ''));
        setCode(String(row.code ?? ''));
        setCategory((row.category as 'FINISH' | 'YARN' | 'GREY') ?? 'FINISH');
        setHsnCode(String(row.hsnCode ?? ''));
        setDefaultCut(row.defaultCut !== null && row.defaultCut !== undefined ? String(row.defaultCut) : '');
        setDefaultRate(String(row.defaultRate ?? 0));
        setDefaultRateOn(String(row.defaultRateOn ?? ''));
        setGstPercent(String(row.gstPercent ?? 5));
        setDescription(String(row.description ?? ''));
        break;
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
      case 'broker':
        setName(String(row.name ?? ''));
        setRole((row.role as 'AGENT' | 'SUPP_AGENT' | 'SUB_AGENT' | 'SALESMAN') ?? 'AGENT');
        setCity(String(row.city ?? ''));
        setCommPercent(String(row.commPercent ?? 0));
        setPhone(String(row.phone ?? ''));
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

  const renderRecords = (): Array<{ id: string; title: string; cols: string[]; raw: Record<string, unknown> }> => {
    if (!ctx) return [];
    const filter = (text: string) => !q || text.toLowerCase().includes(q);
    switch (activeTab) {
      case 'party':
        return ctx.parties
          .filter((p) => filter(`${p.name} ${p.city ?? ''} ${p.gstin ?? ''}`))
          .map((p) => {
            const tr = ctx.transports.find((t) => t.id === p.defaultTransportId)?.name ?? '—';
            const ag = ctx.brokers.find((b) => b.id === p.defaultAgentId)?.name ?? '—';
            return {
              id: p.id,
              title: p.name,
              cols: [p.city ?? '—', p.phone ?? '—', `Trans: ${tr}`, `Agent: ${ag}`],
              raw: p as unknown as Record<string, unknown>,
            };
          });
      case 'supplier':
        return ctx.suppliers
          .filter((s) => filter(`${s.name} ${s.city ?? ''} ${s.gstin ?? ''}`))
          .map((s) => {
            const sa = ctx.brokers.find((b) => b.id === s.defaultSuppAgentId)?.name ?? '—';
            return {
              id: s.id,
              title: s.name,
              cols: [s.city ?? '—', s.phone ?? '—', s.gstin ?? '—', `Supp Ag: ${sa}`],
              raw: s as unknown as Record<string, unknown>,
            };
          });
      case 'item':
        return ctx.items
          .filter((it) => filter(`${it.name} ${it.category} ${it.defaultRateOn}`))
          .map((it) => ({
            id: it.id,
            title: it.name,
            cols: [
              it.category,
              it.defaultCut !== null ? `Cut: ${it.defaultCut}` : 'Cut: —',
              `Rate: ₹${it.defaultRate} / ${it.defaultRateOn}`,
              `GST: ${it.gstPercent}%`,
            ],
            raw: it as unknown as Record<string, unknown>,
          }));
      case 'city':
        return ctx.citiesList
          .filter((c) => filter(`${c.name} ${c.state ?? ''}`))
          .map((c) => ({
            id: c.id,
            title: c.name,
            cols: [c.state ?? '—', c.pincode ?? '—'],
            raw: c as unknown as Record<string, unknown>,
          }));
      case 'unit':
        return ctx.units
          .filter((u) => filter(`${u.code} ${u.name}`))
          .map((u) => ({
            id: u.id,
            title: u.code,
            cols: [u.name, u.description ?? '—'],
            raw: u as unknown as Record<string, unknown>,
          }));
      case 'transport':
        return ctx.transports
          .filter((t) => filter(`${t.name} ${t.city ?? ''}`))
          .map((t) => ({
            id: t.id,
            title: t.name,
            cols: [t.city ?? '—', t.phone ?? '—', t.lrPrefix ? `LR: ${t.lrPrefix}` : '—'],
            raw: t as unknown as Record<string, unknown>,
          }));
      case 'broker':
        return ctx.brokers
          .filter((b) => filter(`${b.name} ${b.role} ${b.city ?? ''}`))
          .map((b) => ({
            id: b.id,
            title: b.name,
            cols: [b.role, b.city ?? '—', `Comm: ${b.commPercent}%`, b.phone ?? '—'],
            raw: b as unknown as Record<string, unknown>,
          }));
      case 'payment-mode':
        return ctx.paymentModes
          .filter((m) => filter(`${m.name} ${m.description ?? ''}`))
          .map((m) => ({
            id: m.id,
            title: m.name,
            cols: [m.description ?? '—'],
            raw: m as unknown as Record<string, unknown>,
          }));
      case 'sample-type':
        return ctx.sampleTypes
          .filter((s) => filter(`${s.name} ${s.description ?? ''}`))
          .map((s) => ({
            id: s.id,
            title: s.name,
            cols: [s.description ?? '—'],
            raw: s as unknown as Record<string, unknown>,
          }));
      case 'sundry':
        return ctx.sundryMasters
          .filter((s) => filter(`${s.name} ${s.addLess} ${s.calcBy}`))
          .map((s) => ({
            id: s.id,
            title: s.name,
            cols: [
              s.addLess,
              s.calcBy,
              s.calcOn,
              `Default: ${s.defaultRateOrAmt}${s.isDefault ? ' (Auto Row)' : ''}`,
            ],
            raw: s as unknown as Record<string, unknown>,
          }));
      case 'narration':
        return ctx.narrations
          .filter((n) => filter(`${n.title} ${n.body}`))
          .map((n) => ({
            id: n.id,
            title: n.title,
            cols: [n.body, n.moduleHint ?? 'ALL'],
            raw: n as unknown as Record<string, unknown>,
          }));
    }
  };

  const rows = renderRecords();

  const citySelectAction = (
    <button
      type="button"
      title="Open City Master"
      onClick={() => onSelectTab('city')}
      className="h-9 px-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 text-[11px] font-medium"
    >
      + City
    </button>
  );

  return (
    <div className="space-y-5 pb-6">
      {/* Master Register Tabs */}
      <Card>
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Interconnected Master Registers
            </h2>
            <p className="text-[11px] text-slate-500">
              Feed and manage database values — dropdowns in Finish Offer & Finish Sales Invoice only show values stored here
            </p>
          </div>
          <Button variant="ghost" size="sm" icon="close" onClick={onClose}>
            Back to Dashboard
          </Button>
        </div>
        <div className="p-3 flex flex-wrap gap-1.5">
          {MASTER_TABS.map((t) => {
            const active = t.id === activeTab;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                  active
                    ? 'bg-brand-700 text-white border-brand-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="material-symbols-rounded text-[15px]" aria-hidden="true">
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

      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Add / Edit Master Form */}
        <Card className="lg:col-span-5">
          <CardHeader
            title={editingId ? `Edit ${tabMeta.label}` : `Add ${tabMeta.label}`}
            subtitle={tabMeta.description}
            icon={tabMeta.icon}
            action={
              editingId ? (
                <Badge tone="brand">Editing</Badge>
              ) : (
                <Badge tone="emerald">New Record</Badge>
              )
            }
          />
          <form onSubmit={handleSave} className="p-4 sm:p-5 space-y-3.5">
            {activeTab === 'party' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="m-party-name" label="Party Name *" value={name} onChange={setName} placeholder="e.g. KK" className="sm:col-span-2" />
                <FormField id="m-party-code" label="Code" value={code} onChange={setCode} placeholder="Optional" />
                <FormField id="m-party-days" label="Credit Days" type="number" value={creditDays} onChange={setCreditDays} tabular />
                <FormField id="m-party-city" label="City (from City Master)" value={city} onChange={handleCitySelect} optionItems={cityOptions} emptyOptionLabel="Select City..." actionSlot={citySelectAction} />
                <FormField id="m-party-state" label="State" value={stateVal} onChange={setStateVal} placeholder="Auto / Manual" />
                <FormField id="m-party-phone" label="Phone" value={phone} onChange={setPhone} />
                <FormField id="m-party-gst" label="GSTIN" value={gstin} onChange={setGstin} tabular />
                <FormField id="m-party-trans" label="Default Transport" value={defaultTransportId} onChange={setDefaultTransportId} optionItems={transportOptions} emptyOptionLabel="Select Transport..." />
                <FormField id="m-party-agent" label="Default Agent" value={defaultAgentId} onChange={setDefaultAgentId} optionItems={agentOptions} emptyOptionLabel="Select Agent..." />
                <FormField id="m-party-addr" label="Address" value={address} onChange={setAddress} className="sm:col-span-2" />
              </div>
            )}

            {activeTab === 'supplier' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="m-supp-name" label="Supplier Name *" value={name} onChange={setName} placeholder="e.g. CHOTHMATA SYNTHETICS" className="sm:col-span-2" />
                <FormField id="m-supp-code" label="Code" value={code} onChange={setCode} placeholder="Optional" />
                <FormField id="m-supp-agent" label="Default Supp Agent" value={defaultSuppAgentId} onChange={setDefaultSuppAgentId} optionItems={suppAgentOptions} emptyOptionLabel="Select Supp Agent..." />
                <FormField id="m-supp-city" label="City (from City Master)" value={city} onChange={handleCitySelect} optionItems={cityOptions} emptyOptionLabel="Select City..." actionSlot={citySelectAction} />
                <FormField id="m-supp-state" label="State" value={stateVal} onChange={setStateVal} placeholder="Auto / Manual" />
                <FormField id="m-supp-phone" label="Phone" value={phone} onChange={setPhone} />
                <FormField id="m-supp-gst" label="GSTIN" value={gstin} onChange={setGstin} tabular />
                <FormField id="m-supp-addr" label="Address" value={address} onChange={setAddress} className="sm:col-span-2" />
              </div>
            )}

            {activeTab === 'item' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="m-item-name" label="Item / Quality Name *" value={name} onChange={setName} placeholder="e.g. COTTON 60S" className="sm:col-span-2" />
                <FormField id="m-item-code" label="Code" value={code} onChange={setCode} />
                <FormField id="m-item-cat" label="Category" value={category} onChange={(v) => setCategory(v as 'FINISH' | 'YARN' | 'GREY')} options={['FINISH', 'YARN', 'GREY']} />
                <FormField id="m-item-cut" label="Default Cut" type="number" value={defaultCut} onChange={setDefaultCut} placeholder="e.g. 1.20" tabular />
                <FormField id="m-item-rate" label="Default Rate" type="number" value={defaultRate} onChange={setDefaultRate} tabular />
                <FormField
                  id="m-item-unit"
                  label="Default Unit (from Unit Master)"
                  value={defaultRateOn}
                  onChange={setDefaultRateOn}
                  optionItems={unitOptions}
                  emptyOptionLabel="Select Unit..."
                  actionSlot={
                    <button
                      type="button"
                      onClick={() => onSelectTab('unit')}
                      className="h-9 px-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 text-[11px] font-medium"
                    >
                      + Unit
                    </button>
                  }
                />
                <FormField id="m-item-gst" label="GST %" type="number" value={gstPercent} onChange={setGstPercent} tabular />
                <FormField id="m-item-hsn" label="HSN Code" value={hsnCode} onChange={setHsnCode} tabular />
                <FormField id="m-item-desc" label="Description" value={description} onChange={setDescription} />
              </div>
            )}

            {activeTab === 'city' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="m-city-name" label="City Name *" value={name} onChange={setName} placeholder="e.g. SURAT" className="sm:col-span-2" />
                <FormField id="m-city-state" label="State" value={stateVal} onChange={setStateVal} placeholder="e.g. GUJARAT" />
                <FormField id="m-city-pin" label="Pincode" value={pincode} onChange={setPincode} tabular />
              </div>
            )}

            {activeTab === 'unit' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="m-unit-code" label="Unit Code *" value={code} onChange={setCode} placeholder="e.g. CM, M, MTR, PCS" tabular />
                <FormField id="m-unit-name" label="Unit Label *" value={name} onChange={setName} placeholder="e.g. Centimeters" />
                <FormField id="m-unit-desc" label="Description" value={description} onChange={setDescription} className="sm:col-span-2" />
              </div>
            )}

            {activeTab === 'transport' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="m-tr-name" label="Transport Name *" value={name} onChange={setName} placeholder="e.g. VRL LOGISTICS" className="sm:col-span-2" />
                <FormField id="m-tr-city" label="City (from City Master)" value={city} onChange={setCity} optionItems={cityOptions} emptyOptionLabel="Select City..." actionSlot={citySelectAction} />
                <FormField id="m-tr-lr" label="L.R. Prefix" value={lrPrefix} onChange={setLrPrefix} tabular />
                <FormField id="m-tr-phone" label="Phone" value={phone} onChange={setPhone} className="sm:col-span-2" />
              </div>
            )}

            {activeTab === 'broker' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="m-br-name" label="Name *" value={name} onChange={setName} placeholder="e.g. DEFAULT AGENT" className="sm:col-span-2" />
                <FormField
                  id="m-br-role"
                  label="Role *"
                  value={role}
                  onChange={(v) => setRole(v as 'AGENT' | 'SUPP_AGENT' | 'SUB_AGENT' | 'SALESMAN')}
                  optionItems={[
                    { value: 'AGENT', label: 'Agent' },
                    { value: 'SUPP_AGENT', label: 'Supp Agent' },
                    { value: 'SUB_AGENT', label: 'Sub Agent' },
                    { value: 'SALESMAN', label: 'Sales Man' },
                  ]}
                />
                <FormField id="m-br-city" label="City (from City Master)" value={city} onChange={setCity} optionItems={cityOptions} emptyOptionLabel="Select City..." actionSlot={citySelectAction} />
                <FormField id="m-br-comm" label="Commission %" type="number" value={commPercent} onChange={setCommPercent} tabular />
                <FormField id="m-br-phone" label="Phone" value={phone} onChange={setPhone} />
              </div>
            )}

            {(activeTab === 'payment-mode' || activeTab === 'sample-type') && (
              <div className="space-y-3">
                <FormField
                  id="m-simple-name"
                  label={activeTab === 'payment-mode' ? 'Payment Mode Name *' : 'Sample Type Name *'}
                  value={name}
                  onChange={setName}
                  placeholder={activeTab === 'payment-mode' ? 'e.g. NEFT/RTGS, LC' : 'e.g. FRESH, LOT'}
                />
                <FormField id="m-simple-desc" label="Description" value={description} onChange={setDescription} />
              </div>
            )}

            {activeTab === 'sundry' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="m-sun-name" label="Sundry Name *" value={name} onChange={setName} placeholder="e.g. FREIGHT, C.D." className="sm:col-span-2" />
                <FormField id="m-sun-dir" label="Add / Less" value={addLess} onChange={(v) => setAddLess(v as 'ADD' | 'LESS')} options={['ADD', 'LESS']} />
                <FormField id="m-sun-by" label="Calc By" value={calcBy} onChange={(v) => setCalcBy(v as 'AMOUNT' | 'PER')} optionItems={[{ value: 'AMOUNT', label: 'AMOUNT' }, { value: 'PER', label: 'PER(%)' }]} />
                <FormField id="m-sun-on" label="Calc On" value={calcOn} onChange={(v) => setCalcOn(v as 'MANUAL' | 'GROSS_VALUE' | 'NET_VALUE')} optionItems={[{ value: 'MANUAL', label: 'Manual' }, { value: 'GROSS_VALUE', label: 'GROSS VALUE' }, { value: 'NET_VALUE', label: 'NET VALUE' }]} />
                <FormField id="m-sun-amt" label="Default Rate / Amt" type="number" value={defaultRateOrAmt} onChange={setDefaultRateOrAmt} tabular />
                <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-slate-700 pt-1">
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
              <div className="space-y-3">
                <FormField id="m-nar-title" label="Short Title *" value={name} onChange={setName} placeholder="e.g. DELIVERY 7 DAYS" />
                <FormField id="m-nar-body" label="Condition / Remark Text *" value={narrationBody} onChange={setNarrationBody} placeholder="Full printed condition text" />
                <FormField id="m-nar-hint" label="Module" value={moduleHint} onChange={setModuleHint} options={['FINISH_OFFER', 'FINISH_SALES_INVOICE', 'ALL']} />
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2">
              {editingId && (
                <Button variant="ghost" size="sm" onClick={() => resetForm(activeTab, ctx)}>
                  Cancel Edit
                </Button>
              )}
              <Button variant="primary" size="sm" type="submit" icon="save" disabled={saving}>
                {saving ? 'Saving...' : editingId ? `Update ${tabMeta.label}` : `Save ${tabMeta.label}`}
              </Button>
            </div>
          </form>
        </Card>

        {/* Right: Database Records List */}
        <Card className="lg:col-span-7">
          <CardHeader
            title={`Stored ${tabMeta.label} Records`}
            subtitle={`${rows.length} record(s) currently in Prisma database`}
            icon="table_view"
            action={
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Filter ${tabMeta.label.toLowerCase()}...`}
                className="h-8 w-44 sm:w-56 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              />
            }
          />
          <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
            {rows.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                No {tabMeta.label} records found in database. Add one using the form.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3.5 py-2.5">Name / Value</th>
                    <th className="px-3.5 py-2.5">Interconnected Details</th>
                    <th className="px-3.5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      className={editingId === r.id ? 'bg-brand-50/50' : 'hover:bg-slate-50/80'}
                    >
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {r.title}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600">
                        <div className="flex flex-wrap gap-1.5">
                          {r.cols.map((c, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded bg-slate-100 text-[11px] text-slate-700"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            icon="edit"
                            onClick={() => startEditRow(r.raw)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            icon="delete"
                            onClick={() => void handleDelete(r.id, r.title)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
