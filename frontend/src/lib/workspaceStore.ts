import { CreatedMasterRecord, MasterEntityKind } from '../features/finish-offer/QuickMasterModal';

export interface PartyOption {
  id: string;
  name: string;
  city: string | null;
  defaultTransportId: string | null;
  defaultAgentId: string | null;
}

export interface SupplierOption {
  id: string;
  name: string;
  city: string | null;
  defaultSuppAgentId: string | null;
}

export interface TransportOption {
  id: string;
  name: string;
  city: string | null;
}

export interface BrokerOption {
  id: string;
  name: string;
  role: 'AGENT' | 'SUPP_AGENT' | 'SUB_AGENT' | 'SALESMAN';
  city: string | null;
}

export interface WorkspaceDefaults {
  transportId: string;
  transportName: string;
  agentId: string;
  agentName: string;
  subAgentId: string;
  subAgentName: string;
  despatch: string;
}

export interface WorkspaceContextData {
  nextOfferEntryNo: number;
  nextInvoiceEntryNo: number;
  serverDate: string;
  parties: PartyOption[];
  suppliers: SupplierOption[];
  transports: TransportOption[];
  brokers: BrokerOption[];
  cities: string[];
  defaults: WorkspaceDefaults;
}

export const getLocalTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const EMPTY_DEFAULTS: WorkspaceDefaults = {
  transportId: '',
  transportName: 'DEFAULT TRANSPORT',
  agentId: '',
  agentName: 'DEFAULT AGENT',
  subAgentId: '',
  subAgentName: 'DEFAULT AGENT',
  despatch: 'AHMDABAD',
};

let cachedWorkspace: WorkspaceContextData | null = null;
let inflightFetch: Promise<WorkspaceContextData> | null = null;
const listeners = new Set<(data: WorkspaceContextData) => void>();

function notifyListeners(data: WorkspaceContextData) {
  for (const listener of listeners) {
    listener(data);
  }
}

export function subscribeWorkspaceContext(listener: (data: WorkspaceContextData) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCachedWorkspaceContext(): WorkspaceContextData | null {
  return cachedWorkspace;
}

export async function fetchWorkspaceContext(forceRefresh = false): Promise<WorkspaceContextData> {
  if (!forceRefresh && cachedWorkspace) {
    return cachedWorkspace;
  }
  if (!forceRefresh && inflightFetch) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    const res = await fetch('/api/masters/workspace-context');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to load workspace masters.');
    }

    const defaults: WorkspaceDefaults = {
      transportId: data.defaults?.transportId ?? EMPTY_DEFAULTS.transportId,
      transportName: data.defaults?.transportName ?? EMPTY_DEFAULTS.transportName,
      agentId: data.defaults?.agentId ?? EMPTY_DEFAULTS.agentId,
      agentName: data.defaults?.agentName ?? EMPTY_DEFAULTS.agentName,
      subAgentId: data.defaults?.subAgentId ?? EMPTY_DEFAULTS.subAgentId,
      subAgentName: data.defaults?.subAgentName ?? EMPTY_DEFAULTS.subAgentName,
      despatch: data.defaults?.despatch ?? EMPTY_DEFAULTS.despatch,
    };

    const next: WorkspaceContextData = {
      nextOfferEntryNo: Number(data.nextOfferEntryNo ?? data.nextEntryNo) || 1,
      nextInvoiceEntryNo: Number(data.nextInvoiceEntryNo) || 1,
      serverDate: data.serverDate || getLocalTodayIso(),
      parties: data.parties ?? [],
      suppliers: data.suppliers ?? [],
      transports: data.transports ?? [],
      brokers: data.brokers ?? [],
      cities:
        Array.isArray(data.cities) && data.cities.length > 0
          ? data.cities
          : [defaults.despatch],
      defaults,
    };

    cachedWorkspace = next;
    notifyListeners(next);
    return next;
  })().finally(() => {
    inflightFetch = null;
  });

  return inflightFetch;
}

/**
 * Optimistically updates the frontend workspace cache when a new Party or Supplier is created.
 */
export function applyCreatedMasterToCache(
  kind: MasterEntityKind,
  record: CreatedMasterRecord,
): WorkspaceContextData | null {
  if (!cachedWorkspace) return null;

  const cityUpper = record.city ? record.city.toUpperCase() : null;
  const nextCities =
    cityUpper && !cachedWorkspace.cities.includes(cityUpper)
      ? [...cachedWorkspace.cities, cityUpper].sort((a, b) => a.localeCompare(b))
      : cachedWorkspace.cities;

  const next: WorkspaceContextData = {
    ...cachedWorkspace,
    cities: nextCities,
    parties:
      kind === 'party'
        ? [
            ...cachedWorkspace.parties,
            {
              id: record.id,
              name: record.name,
              city: record.city,
              defaultTransportId: null,
              defaultAgentId: null,
            },
          ].sort((a, b) => a.name.localeCompare(b.name))
        : cachedWorkspace.parties,
    suppliers:
      kind === 'supplier'
        ? [
            ...cachedWorkspace.suppliers,
            {
              id: record.id,
              name: record.name,
              city: record.city,
              defaultSuppAgentId: null,
            },
          ].sort((a, b) => a.name.localeCompare(b.name))
        : cachedWorkspace.suppliers,
  };

  cachedWorkspace = next;
  notifyListeners(next);
  return next;
}

export function updateCachedEntryNumbers(patch: {
  nextOfferEntryNo?: number;
  nextInvoiceEntryNo?: number;
}): void {
  if (!cachedWorkspace) return;
  cachedWorkspace = {
    ...cachedWorkspace,
    ...(patch.nextOfferEntryNo !== undefined ? { nextOfferEntryNo: patch.nextOfferEntryNo } : {}),
    ...(patch.nextInvoiceEntryNo !== undefined
      ? { nextInvoiceEntryNo: patch.nextInvoiceEntryNo }
      : {}),
  };
  notifyListeners(cachedWorkspace);
}
