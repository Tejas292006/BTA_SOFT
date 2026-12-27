import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { CUT_TYPE_OPTIONS, CUT_UNIT_OPTIONS } from './CutMasterWindow';

export type F2MasterKind =
  | 'party'
  | 'supplier'
  | 'agent'
  | 'suppAgent'
  | 'subAgent'
  | 'salesMan'
  | 'transport'
  | 'city'
  | 'state'
  | 'item'
  | 'category'
  | 'cut'
  | 'unit'
  | 'paymentMode'
  | 'sampleType'
  | 'sundry'
  | 'narration';

export interface F2CreatedResult {
  kind: F2MasterKind;
  item: Record<string, unknown>;
}

interface F2QuickMasterModalProps {
  kind: F2MasterKind | null;
  onClose: () => void;
  onCreated: (result: F2CreatedResult) => void;
}

const META: Record<F2MasterKind, { title: string; subtitle: string; icon: string }> = {
  party: { title: 'Quick Add Party', subtitle: 'Party Name, City, Agent & Transport compulsory', icon: 'person_add' },
  supplier: { title: 'Quick Add Supplier', subtitle: 'Supplier Name, City, Agent & Transport compulsory', icon: 'domain_add' },
  agent: { title: 'Quick Add Agent', subtitle: 'Agent Name, City & Agent For compulsory', icon: 'handshake' },
  suppAgent: { title: 'Quick Add Supp Agent', subtitle: 'Agent Name, City & Agent For compulsory', icon: 'handshake' },
  subAgent: { title: 'Quick Add Sub Agent', subtitle: 'Agent Name, City & Agent For compulsory', icon: 'handshake' },
  salesMan: { title: 'Quick Add Sales Man', subtitle: 'Name, City & Agent For compulsory', icon: 'person' },
  transport: { title: 'Quick Add Transport', subtitle: 'Saves directly to Transport Master', icon: 'local_shipping' },
  city: { title: 'Quick Add City', subtitle: 'City Name & State Name compulsory', icon: 'location_city' },
  state: { title: 'Quick Add State', subtitle: 'Saves directly to State Master', icon: 'map' },
  item: { title: 'Quick Add Item', subtitle: 'Item Name, Category (Group) & Mill Name compulsory', icon: 'inventory_2' },
  category: { title: 'Quick Add Category', subtitle: 'Saves directly to Category Master', icon: 'category' },
  cut: { title: 'Quick Add Cut', subtitle: 'Cut Name, Unit & Cut Type compulsory', icon: 'content_cut' },
  unit: { title: 'Quick Add Unit', subtitle: 'Saves directly to Unit Master', icon: 'straighten' },
  paymentMode: { title: 'Quick Add Payment Mode', subtitle: 'Saves directly to Payment Mode Master', icon: 'credit_card' },
  sampleType: { title: 'Quick Add Sample Type', subtitle: 'Saves directly to Sample Type Master', icon: 'style' },
  sundry: { title: 'Quick Add Sundry', subtitle: 'Saves directly to Sundry Charge Master', icon: 'tune' },
  narration: { title: 'Quick Add Term / Narration', subtitle: 'Saves directly to Terms & Narration Master', icon: 'notes' },
};

const ITEM_GROUPS = ['FINISH', 'YARN', 'GREY', 'SUITING', 'SHIRTING', 'SAREE', 'DRESS MATERIAL', 'COTTON', 'SYNTHETIC'];

/**
 * Keyboard-friendly modal invoked by pressing F2 on master fields in
 * Finish Offer, Finish Sales Invoice, and Payment Advise.
 */
export const F2QuickMasterModal: React.FC<F2QuickMasterModalProps> = ({
  kind,
  onClose,
  onCreated,
}) => {
  const [ctx, setCtx] = useState<WorkspaceContextData | null>(() => getCachedWorkspaceContext());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('');
  const [stateId, setStateId] = useState('');
  const [stateName, setStateName] = useState('');
  const [agentId, setAgentId] = useState('');
  const [transportId, setTransportId] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [agentFor, setAgentFor] = useState('DEFAULT MILL/SUPPLIER A/C');
  const [commPercent, setCommPercent] = useState('0');
  const [groupName, setGroupName] = useState('FINISH');
  const [millName, setMillName] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [gstPercent, setGstPercent] = useState('5');
  const [rightCutRate, setRightCutRate] = useState('0');
  const [cutUnit, setCutUnit] = useState('Mtr');
  const [cutType, setCutType] = useState('Lump');
  const [orderNo, setOrderNo] = useState('0');
  const [stdCode, setStdCode] = useState('');
  const [pincode, setPincode] = useState('');
  const [country, setCountry] = useState('INDIA');
  const [gstStateCode, setGstStateCode] = useState('');
  const [description, setDescription] = useState('');
  const [addLess, setAddLess] = useState<'ADD' | 'LESS'>('ADD');
  const [calcBy, setCalcBy] = useState<'AMOUNT' | 'PER'>('AMOUNT');
  const [calcOn, setCalcOn] = useState<'MANUAL' | 'GROSS_VALUE' | 'NET_VALUE'>('MANUAL');
  const [defaultRateOrAmt, setDefaultRateOrAmt] = useState('0');

  useEffect(() => {
    if (!kind) return;
    const latest = getCachedWorkspaceContext();
    setCtx(latest);
    setError(null);
    setSubmitting(false);
    setName('');
    setCode('');
    setCity(latest?.defaults.despatch || latest?.cities[0] || '');
    setStateId(latest?.states[0]?.id || '');
    setStateName(latest?.states[0]?.name || '');
    setTransportId(latest?.defaults.transportId || latest?.transports[0]?.id || '');
    const defaultAgent =
      kind === 'supplier'
        ? latest?.brokers.find((b) => b.role === 'SUPP_AGENT')?.id || latest?.brokers[0]?.id || ''
        : latest?.defaults.agentId || latest?.brokers.find((b) => b.role === 'AGENT')?.id || latest?.brokers[0]?.id || '';
    setAgentId(defaultAgent);
    setPhone('');
    setGstin('');
    setAgentFor(
      kind === 'suppAgent'
        ? 'DEFAULT MILL/SUPPLIER A/C'
        : kind === 'subAgent'
        ? 'SUB AGENT A/C'
        : kind === 'salesMan'
        ? 'SALESMAN A/C'
        : 'DEFAULT PARTY A/C',
    );
    setCommPercent('0');
    setGroupName('FINISH');
    setMillName(latest?.mills[0]?.name || latest?.suppliers[0]?.name || '');
    setHsnCode('');
    setGstPercent('5');
    setRightCutRate('0');
    setCutUnit('Mtr');
    setCutType('Lump');
    setOrderNo('0');
    setStdCode('');
    setPincode('');
    setCountry('INDIA');
    setGstStateCode('');
    setDescription('');
    setAddLess('ADD');
    setCalcBy('AMOUNT');
    setCalcOn('MANUAL');
    setDefaultRateOrAmt('0');
  }, [kind]);

  useEffect(() => {
    if (!kind) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [kind, onClose]);

  if (!kind) return null;

  const meta = META[kind];
  const cities = ctx?.cities ?? [];
  const states = ctx?.states ?? [];
  const brokers = ctx?.brokers ?? [];
  const transports = ctx?.transports ?? [];
  const mills = Array.from(
    new Set([
      ...(ctx?.mills.map((m) => m.name) ?? []),
      ...(ctx?.suppliers.map((s) => s.name) ?? []),
    ]),
  ).sort((a, b) => a.localeCompare(b));

  const submitRequest = (): { url: string; body: Record<string, unknown> } => {
    switch (kind) {
      case 'party':
        return {
          url: '/api/masters/parties',
          body: {
            name: name.trim(),
            city: city.trim(),
            defaultAgentId: agentId,
            defaultTransportId: transportId,
            phone: phone.trim() || null,
            gstin: gstin.trim() || null,
          },
        };
      case 'supplier':
        return {
          url: '/api/masters/suppliers',
          body: {
            name: name.trim(),
            city: city.trim(),
            defaultSuppAgentId: agentId,
            defaultTransportId: transportId,
            phone: phone.trim() || null,
            gstin: gstin.trim() || null,
          },
        };
      case 'agent':
      case 'suppAgent':
      case 'subAgent':
      case 'salesMan':
        return {
          url: '/api/masters/brokers',
          body: {
            name: name.trim(),
            city: city.trim(),
            agentFor: agentFor.trim(),
            role:
              kind === 'suppAgent'
                ? 'SUPP_AGENT'
                : kind === 'subAgent'
                ? 'SUB_AGENT'
                : kind === 'salesMan'
                ? 'SALESMAN'
                : 'AGENT',
            commPercent: commPercent || 0,
            phone: phone.trim() || null,
          },
        };
      case 'transport':
        return {
          url: '/api/masters/transports',
          body: {
            name: name.trim(),
            city: city.trim() || null,
            state: stateName.trim() || null,
            phone: phone.trim() || null,
            gstin: gstin.trim() || null,
          },
        };
      case 'city':
        return {
          url: '/api/masters/cities',
          body: {
            name: name.trim(),
            stateId: stateId || null,
            state: stateName.trim(),
            stdCode: stdCode.trim() || null,
            pincode: pincode.trim() || null,
          },
        };
      case 'state':
        return {
          url: '/api/masters/states',
          body: {
            name: name.trim(),
            country: country.trim() || 'INDIA',
            gstStateCode: gstStateCode.trim() || null,
          },
        };
      case 'item':
        return {
          url: '/api/masters/items',
          body: {
            name: name.trim(),
            groupName: groupName.trim(),
            millName: millName.trim(),
            hsnCode: hsnCode.trim() || null,
            gstPercent: gstPercent || 5,
            rightCutRate: rightCutRate || 0,
            defaultRate: rightCutRate || 0,
            defaultRateOn: 'MTR',
          },
        };
      case 'category':
        return {
          url: '/api/masters/categories',
          body: {
            name: name.trim(),
            description: description.trim() || null,
          },
        };
      case 'cut':
        return {
          url: '/api/masters/cuts',
          body: {
            name: name.trim(),
            categoryName: groupName.trim() || null,
            unit: cutUnit,
            cutType,
            orderNo: orderNo || 0,
          },
        };
      case 'unit':
        return {
          url: '/api/masters/units',
          body: {
            code: code.trim() || name.trim(),
            name: name.trim() || code.trim(),
          },
        };
      case 'paymentMode':
        return {
          url: '/api/masters/payment-modes',
          body: { name: name.trim(), description: description.trim() || null },
        };
      case 'sampleType':
        return {
          url: '/api/masters/sample-types',
          body: { name: name.trim(), description: description.trim() || null },
        };
      case 'sundry':
        return {
          url: '/api/masters/sundries',
          body: {
            name: name.trim(),
            addLess,
            calcBy,
            calcOn,
            defaultRateOrAmt: defaultRateOrAmt || 0,
            isDefault: false,
          },
        };
      case 'narration':
        return {
          url: '/api/masters/narrations',
          body: {
            title: name.trim(),
            body: description.trim() || name.trim(),
            moduleHint: 'FINISH_OFFER',
          },
        };
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() && kind !== 'unit') {
      setError('Name is required.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { url, body } = submitRequest();
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to save entry.');
        setSubmitting(false);
        return;
      }

      await fetchWorkspaceContext(true);
      onCreated({ kind, item: data.item as Record<string, unknown> });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry.');
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600';
  const labelCls = 'text-[10px] font-semibold uppercase tracking-wide text-slate-500';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-elevated overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 inline-flex items-center justify-center">
              <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
                {meta.icon}
              </span>
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                {meta.title}{' '}
                <kbd className="ml-1 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] font-medium text-slate-600">
                  F2
                </kbd>
              </h3>
              <p className="text-[11px] text-slate-500">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close quick add modal"
            onClick={onClose}
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <span className="material-symbols-rounded text-[18px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {kind === 'unit' && (
              <div className="flex flex-col gap-0.5">
                <label className={labelCls}>Unit Code *</label>
                <input autoFocus type="text" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. MTR, YRD" className={inputCls} />
              </div>
            )}

            <div className={`flex flex-col gap-0.5 ${kind === 'unit' ? '' : 'sm:col-span-2'}`}>
              <label className={labelCls}>
                {kind === 'narration' ? 'Short Title *' : kind === 'unit' ? 'Unit Label *' : 'Name *'}
              </label>
              <input
                autoFocus={kind !== 'unit'}
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter name..."
                className={inputCls}
              />
            </div>

            {(kind === 'party' || kind === 'supplier') && (
              <>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>City *</label>
                  <select required value={city} onChange={(e) => setCity(e.target.value)} className={inputCls}>
                    <option value="">Select City...</option>
                    {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Agent *</label>
                  <select required value={agentId} onChange={(e) => setAgentId(e.target.value)} className={inputCls}>
                    <option value="">Select Agent...</option>
                    {brokers.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.role})</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Transport *</label>
                  <select required value={transportId} onChange={(e) => setTransportId(e.target.value)} className={inputCls}>
                    <option value="">Select Transport...</option>
                    {transports.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Phone</label>
                  <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
                </div>
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <label className={labelCls}>GSTIN</label>
                  <input type="text" value={gstin} onChange={(e) => setGstin(e.target.value)} className={inputCls} />
                </div>
              </>
            )}

            {(kind === 'agent' || kind === 'suppAgent' || kind === 'subAgent' || kind === 'salesMan') && (
              <>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>City *</label>
                  <select required value={city} onChange={(e) => setCity(e.target.value)} className={inputCls}>
                    <option value="">Select City...</option>
                    {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Agent For *</label>
                  <select required value={agentFor} onChange={(e) => setAgentFor(e.target.value)} className={inputCls}>
                    <option value="DEFAULT MILL/SUPPLIER A/C">DEFAULT MILL/SUPPLIER A/C</option>
                    <option value="DEFAULT PARTY A/C">DEFAULT PARTY A/C</option>
                    <option value="SUB AGENT A/C">SUB AGENT A/C</option>
                    <option value="SALESMAN A/C">SALESMAN A/C</option>
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Commission %</label>
                  <input type="number" step="0.01" value={commPercent} onChange={(e) => setCommPercent(e.target.value)} className={inputCls} />
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Phone</label>
                  <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
                </div>
              </>
            )}

            {kind === 'transport' && (
              <>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>City</label>
                  <select
                    value={city}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCity(val);
                      const mc = ctx?.citiesList.find((c) => c.name === val);
                      if (mc?.state) setStateName(mc.state);
                    }}
                    className={inputCls}
                  >
                    <option value="">Select City...</option>
                    {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>State</label>
                  <select value={stateName} onChange={(e) => setStateName(e.target.value)} className={inputCls}>
                    <option value="">Select State...</option>
                    {states.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>GSTIN</label>
                  <input type="text" value={gstin} onChange={(e) => setGstin(e.target.value)} className={inputCls} />
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Phone</label>
                  <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
                </div>
              </>
            )}

            {kind === 'city' && (
              <>
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <label className={labelCls}>State Name *</label>
                  <select
                    required
                    value={stateId || stateName}
                    onChange={(e) => {
                      const val = e.target.value;
                      const matched = states.find((s) => s.id === val || s.name === val);
                      setStateId(matched?.id ?? '');
                      setStateName(matched?.name ?? val);
                    }}
                    className={inputCls}
                  >
                    <option value="">Select State...</option>
                    {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>STD Code</label>
                  <input type="text" value={stdCode} onChange={(e) => setStdCode(e.target.value)} className={inputCls} />
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>PIN Code</label>
                  <input type="text" value={pincode} onChange={(e) => setPincode(e.target.value)} className={inputCls} />
                </div>
              </>
            )}

            {kind === 'state' && (
              <>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Country</label>
                  <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls} />
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>GST State Code</label>
                  <input type="text" value={gstStateCode} onChange={(e) => setGstStateCode(e.target.value)} placeholder="e.g. 24" className={inputCls} />
                </div>
              </>
            )}

            {kind === 'item' && (
              <>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Group Name *</label>
                  <select required value={groupName} onChange={(e) => setGroupName(e.target.value)} className={inputCls}>
                    {ITEM_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Mill Name *</label>
                  <input list="f2-mills-list" required value={millName} onChange={(e) => setMillName(e.target.value)} placeholder="Select or type mill" className={inputCls} />
                  <datalist id="f2-mills-list">
                    {mills.map((m) => <option key={m} value={m} />)}
                  </datalist>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>HSN Code</label>
                  <input type="text" value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} className={inputCls} />
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>GST %</label>
                  <input type="number" step="0.01" value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} className={inputCls} />
                </div>
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <label className={labelCls}>Right Cut / Default Rate</label>
                  <input type="number" step="0.01" value={rightCutRate} onChange={(e) => setRightCutRate(e.target.value)} className={inputCls} />
                </div>
              </>
            )}

            {kind === 'cut' && (
              <>
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <label className={labelCls}>Category Master</label>
                  <select value={groupName} onChange={(e) => setGroupName(e.target.value)} className={inputCls}>
                    <option value="">Select Category...</option>
                    {Array.from(new Set([...ITEM_GROUPS, ...(ctx?.categories.map((c) => c.name) ?? [])])).sort().map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Unit *</label>
                  <select required value={cutUnit} onChange={(e) => setCutUnit(e.target.value)} className={inputCls}>
                    {CUT_UNIT_OPTIONS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Cut Type *</label>
                  <select required value={cutType} onChange={(e) => setCutType(e.target.value)} className={inputCls}>
                    {CUT_TYPE_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <label className={labelCls}>Order No</label>
                  <input type="number" value={orderNo} onChange={(e) => setOrderNo(e.target.value)} className={inputCls} />
                </div>
              </>
            )}

            {(kind === 'category' || kind === 'paymentMode' || kind === 'sampleType' || kind === 'narration') && (
              <div className="flex flex-col gap-0.5 sm:col-span-2">
                <label className={labelCls}>{kind === 'narration' ? 'Condition / Remark Text' : 'Description'}</label>
                <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
              </div>
            )}

            {kind === 'sundry' && (
              <>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Add / Less</label>
                  <select value={addLess} onChange={(e) => setAddLess(e.target.value as 'ADD' | 'LESS')} className={inputCls}>
                    <option value="ADD">ADD</option>
                    <option value="LESS">LESS</option>
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Calc By</label>
                  <select value={calcBy} onChange={(e) => setCalcBy(e.target.value as 'AMOUNT' | 'PER')} className={inputCls}>
                    <option value="AMOUNT">AMOUNT</option>
                    <option value="PER">PER(%)</option>
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Calc On</label>
                  <select value={calcOn} onChange={(e) => setCalcOn(e.target.value as 'MANUAL' | 'GROSS_VALUE' | 'NET_VALUE')} className={inputCls}>
                    <option value="MANUAL">Manual</option>
                    <option value="GROSS_VALUE">GROSS VALUE</option>
                    <option value="NET_VALUE">NET VALUE</option>
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className={labelCls}>Default Rate / Amt</label>
                  <input type="number" step="0.01" value={defaultRateOrAmt} onChange={(e) => setDefaultRateOrAmt(e.target.value)} className={inputCls} />
                </div>
              </>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
              Cancel (Esc)
            </Button>
            <Button variant="primary" size="sm" type="submit" icon="save" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save & Select'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
