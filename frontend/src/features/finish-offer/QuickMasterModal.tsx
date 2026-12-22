import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { fetchWorkspaceContext, getCachedWorkspaceContext, WorkspaceContextData } from '../../lib/workspaceStore';

export type MasterEntityKind = 'party' | 'supplier';

export interface CreatedMasterRecord {
  id: string;
  name: string;
  city: string | null;
  phone: string | null;
  gstin: string | null;
  defaultTransportId?: string | null;
  defaultAgentId?: string | null;
  defaultSuppAgentId?: string | null;
}

interface QuickMasterModalProps {
  kind: MasterEntityKind | null;
  existingCities: string[];
  onClose: () => void;
  onCreated: (kind: MasterEntityKind, record: CreatedMasterRecord) => void;
}

/**
 * Modal dialog to create a new Party or Supplier directly into Prisma Master tables.
 */
export const QuickMasterModal: React.FC<QuickMasterModalProps> = ({
  kind,
  existingCities,
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [agentId, setAgentId] = useState('');
  const [transportId, setTransportId] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cachedCtx = getCachedWorkspaceContext();
  const transports = cachedCtx?.transports ?? [];
  const brokers = cachedCtx?.brokers ?? [];

  useEffect(() => {
    if (kind) {
      const init = (ctx: WorkspaceContextData | null) => {
        setName('');
        setCity(ctx?.defaults.despatch || ctx?.cities[0] || '');
        setTransportId(ctx?.defaults.transportId || ctx?.transports[0]?.id || '');
        if (kind === 'party') {
          const defaultAg =
            ctx?.defaults.agentId ||
            ctx?.brokers.find((b) => b.role === 'AGENT')?.id ||
            ctx?.brokers[0]?.id ||
            '';
          setAgentId(defaultAg);
        } else {
          const defaultSa =
            ctx?.brokers.find((b) => b.role === 'SUPP_AGENT')?.id ||
            ctx?.brokers[0]?.id ||
            '';
          setAgentId(defaultSa);
        }
        setPhone('');
        setGstin('');
        setAddress('');
        setError(null);
        setSubmitting(false);
      };

      const existing = getCachedWorkspaceContext();
      init(existing);
      if (!existing) {
        void fetchWorkspaceContext(true).then(init).catch(() => {});
      }
    }
  }, [kind]);

  if (!kind) return null;

  const isParty = kind === 'party';
  const title = isParty ? 'Create New Party' : 'Create New Supplier';
  const endpoint = isParty ? '/api/masters/parties' : '/api/masters/suppliers';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(`${isParty ? 'Party' : 'Supplier'} Name is required.`);
      return;
    }
    if (!city.trim()) {
      setError('City is compulsory.');
      return;
    }
    if (!agentId) {
      setError('Agent Name is compulsory.');
      return;
    }
    if (!transportId) {
      setError('Transport is compulsory.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          city: city.trim(),
          ...(isParty ? { defaultAgentId: agentId } : { defaultSuppAgentId: agentId }),
          defaultTransportId: transportId,
          phone: phone.trim() || null,
          gstin: gstin.trim() || null,
          address: address.trim() || null,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error || `Failed to create ${kind}.`);
        setSubmitting(false);
        return;
      }

      await fetchWorkspaceContext(true);
      onCreated(kind, payload.item);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to create ${kind}.`);
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-elevated overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 inline-flex items-center justify-center">
              <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
                {isParty ? 'person_add' : 'domain_add'}
              </span>
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-500">
                Saves directly to {isParty ? 'Party Master' : 'Supplier Master'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <span className="material-symbols-rounded text-[18px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label htmlFor="quick-master-name" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {isParty ? 'Party Name *' : 'Supplier Name *'}
            </label>
            <input
              id="quick-master-name"
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isParty ? 'e.g. SHREE GANESH TEXTILES' : 'e.g. RISHABH SYNTHETICS'}
              className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs sm:text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="quick-master-city" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                City *
              </label>
              <select
                id="quick-master-city"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              >
                <option value="">Select City...</option>
                {existingCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="quick-master-agent" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {isParty ? 'Agent Name *' : 'Agent *'}
              </label>
              <select
                id="quick-master-agent"
                required
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              >
                <option value="">Select Agent...</option>
                {brokers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="quick-master-transport" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Transport *
              </label>
              <select
                id="quick-master-transport"
                required
                value={transportId}
                onChange={(e) => setTransportId(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              >
                <option value="">Select Transport...</option>
                {transports.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="quick-master-phone" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Phone
              </label>
              <input
                id="quick-master-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs sm:text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="quick-master-gstin" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              GSTIN
            </label>
            <input
              id="quick-master-gstin"
              type="text"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              placeholder="Optional"
              className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs sm:text-[13px] font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="quick-master-address" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Address
            </label>
            <input
              id="quick-master-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Optional"
              className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs sm:text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" icon="add" disabled={submitting}>
              {submitting ? 'Saving...' : `Create ${isParty ? 'Party' : 'Supplier'}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
