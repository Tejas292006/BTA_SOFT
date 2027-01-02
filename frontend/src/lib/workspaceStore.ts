import { CreatedMasterRecord, MasterEntityKind } from '../features/finish-offer/QuickMasterModal';

export interface StateOption {
  id: string;
  name: string;
  country: string;
  gstStateCode: string | null;
}

export interface CityOption {
  id: string;
  name: string;
  state: string | null;
  stateId: string | null;
  stdCode: string | null;
  pincode: string | null;
}

export interface CategoryOption {
  id: string;
  name: string;
  description: string | null;
}

export interface CutOption {
  id: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  unit: string;
  cutType: string;
  orderNo: number;
}

export interface UnitOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export interface PaymentModeOption {
  id: string;
  name: string;
  description: string | null;
}

export interface BankOption {
  id: string;
  name: string;
  branch: string | null;
}

export interface SampleTypeOption {
  id: string;
  name: string;
  description: string | null;
}

export interface SundryMasterOption {
  id: string;
  name: string;
  addLess: 'ADD' | 'LESS';
  calcBy: 'AMOUNT' | 'PER';
  calcOn: 'MANUAL' | 'GROSS_VALUE' | 'NET_VALUE';
  defaultRateOrAmt: number;
  isDefault: boolean;
}

export interface ItemOption {
  id: string;
  code: string | null;
  name: string;
  groupName: string | null;
  category: 'FINISH' | 'YARN' | 'GREY';
  hsnCode: string | null;
  width: string | null;
  lumpRate: number;
  rightCutRate: number;
  saffariRate: number;
  thanRate: number;
  tlRate: number;
  greyRate: number;
  weightPerMtr: number | null;
  wtVariance: number | null;
  minShrinkPercent: number | null;
  maxShrinkPercent: number | null;
  yarnWastePercent: number | null;
  pick: string | null;
  millName: string | null;
  imageData: string | null;
  defaultCut: number | null;
  defaultRate: number;
  defaultRateOn: string;
  gstPercent: number;
  description: string | null;
}

export interface MillOption {
  id: string;
  name: string;
  city: string | null;
}

export interface NarrationOption {
  id: string;
  title: string;
  body: string;
  moduleHint: string | null;
}

export interface PartyOption {
  id: string;
  code: string | null;
  name: string;
  chqPrintName: string | null;
  mergeCompany: string | null;
  city: string | null;
  state: string | null;
  address: string | null;
  address2: string | null;
  address3: string | null;
  phone: string | null;
  mobile1: string | null;
  mobile2: string | null;
  email: string | null;
  gstin: string | null;
  pan: string | null;
  aadharNo: string | null;
  creditDays: number;
  sideDays: number;
  daysLimit: number;
  defaultTransportId: string | null;
  defaultAgentId: string | null;
  detailInfo: boolean;
  contactPerson: string | null;
  cpMobileNo: string | null;
  bankName: string | null;
  bankAcNo: string | null;
  ifscCode: string | null;
  commPercent: number;
  interestPercent: number;
  postage: number;
  adhatPercent: number;
  drLimit: number;
  remark: string | null;
  terms1: string | null;
  terms2: string | null;
  terms3: string | null;
  terms4: string | null;
  mobileApp: boolean;
  openingBalance: number;
  openingBalanceType: 'DR' | 'CR';
}

export interface SupplierOption {
  id: string;
  code: string | null;
  name: string;
  chqPrintName: string | null;
  mergeCompany: string | null;
  city: string | null;
  state: string | null;
  address: string | null;
  address2: string | null;
  address3: string | null;
  phone: string | null;
  mobile1: string | null;
  mobile2: string | null;
  email: string | null;
  gstin: string | null;
  pan: string | null;
  aadharNo: string | null;
  defaultSuppAgentId: string | null;
  defaultTransportId: string | null;
  detailInfo: boolean;
  contactPerson: string | null;
  cpMobileNo: string | null;
  bankName: string | null;
  bankAcNo: string | null;
  ifscCode: string | null;
  commPercent: number;
  interestPercent: number;
  sideDays: number;
  drLimit: number;
  remark: string | null;
}

export interface TransportOption {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  stateId: string | null;
  gstin: string | null;
  phone: string | null;
  mobileNo: string | null;
  email: string | null;
  lrPrefix: string | null;
}

export interface BrokerOption {
  id: string;
  name: string;
  role: 'AGENT' | 'SUPP_AGENT' | 'SUB_AGENT' | 'SALESMAN';
  agentFor: string | null;
  address: string | null;
  address2: string | null;
  address3: string | null;
  commPercent: number;
  city: string | null;
  phone: string | null;
  mobileNo: string | null;
  gstin: string | null;
  pan: string | null;
  aadharNo: string | null;
}

export interface WorkspaceDefaults {
  transportId: string;
  transportName: string;
  agentId: string;
  agentName: string;
  subAgentId: string;
  subAgentName: string;
  despatch: string;
  unitCode: string;
  paymentMode: string;
}

export interface WorkspaceContextData {
  nextOfferEntryNo: number;
  nextInvoiceEntryNo: number;
  nextPaymentEntryNo: number;
  serverDate: string;
  parties: PartyOption[];
  suppliers: SupplierOption[];
  transports: TransportOption[];
  brokers: BrokerOption[];
  items: ItemOption[];
  mills: MillOption[];
  units: UnitOption[];
  paymentModes: PaymentModeOption[];
  banks: BankOption[];
  sampleTypes: SampleTypeOption[];
  sundryMasters: SundryMasterOption[];
  narrations: NarrationOption[];
  states: StateOption[];
  categories: CategoryOption[];
  cuts: CutOption[];
  citiesList: CityOption[];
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
  transportName: '',
  agentId: '',
  agentName: '',
  subAgentId: '',
  subAgentName: '',
  despatch: '',
  unitCode: '',
  paymentMode: '',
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
    const res = await fetch('/api/masters/workspace-context', { cache: 'no-store' });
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
      unitCode: data.defaults?.unitCode ?? EMPTY_DEFAULTS.unitCode,
      paymentMode: data.defaults?.paymentMode ?? EMPTY_DEFAULTS.paymentMode,
    };

    const next: WorkspaceContextData = {
      nextOfferEntryNo: Number(data.nextOfferEntryNo ?? data.nextEntryNo) || 1,
      nextInvoiceEntryNo: Number(data.nextInvoiceEntryNo) || 1,
      nextPaymentEntryNo: Number(data.nextPaymentEntryNo) || 1,
      serverDate: data.serverDate || getLocalTodayIso(),
      parties: data.parties ?? [],
      suppliers: data.suppliers ?? [],
      transports: data.transports ?? [],
      brokers: data.brokers ?? [],
      items: data.items ?? [],
      mills: data.mills ?? [],
      units: data.units ?? [],
      paymentModes: data.paymentModes ?? [],
      banks: data.banks ?? [],
      sampleTypes: data.sampleTypes ?? [],
      sundryMasters: data.sundryMasters ?? [],
      narrations: data.narrations ?? [],
      states: data.states ?? [],
      categories: data.categories ?? [],
      cuts: data.cuts ?? [],
      citiesList: data.citiesList ?? [],
      cities: Array.isArray(data.cities) ? data.cities : [],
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

export function toPartyOptionFromRecord(record: CreatedMasterRecord): PartyOption {
  return {
    id: record.id,
    code: null,
    name: record.name,
    chqPrintName: null,
    mergeCompany: null,
    city: record.city,
    state: null,
    address: null,
    address2: null,
    address3: null,
    phone: record.phone,
    mobile1: null,
    mobile2: null,
    email: null,
    gstin: record.gstin,
    pan: null,
    aadharNo: null,
    creditDays: 0,
    sideDays: 0,
    daysLimit: 0,
    defaultTransportId: record.defaultTransportId ?? null,
    defaultAgentId: record.defaultAgentId ?? null,
    detailInfo: false,
    contactPerson: null,
    cpMobileNo: null,
    bankName: null,
    bankAcNo: null,
    ifscCode: null,
    commPercent: 0,
    interestPercent: 0,
    postage: 0,
    adhatPercent: 0,
    drLimit: 0,
    remark: null,
    terms1: null,
    terms2: null,
    terms3: null,
    terms4: null,
    mobileApp: false,
    openingBalance: 0,
    openingBalanceType: 'DR',
  };
}

export function toSupplierOptionFromRecord(record: CreatedMasterRecord): SupplierOption {
  return {
    id: record.id,
    code: null,
    name: record.name,
    chqPrintName: null,
    mergeCompany: null,
    city: record.city,
    state: null,
    address: null,
    address2: null,
    address3: null,
    phone: record.phone,
    mobile1: null,
    mobile2: null,
    email: null,
    gstin: record.gstin,
    pan: null,
    aadharNo: null,
    defaultSuppAgentId: record.defaultSuppAgentId ?? null,
    defaultTransportId: record.defaultTransportId ?? null,
    detailInfo: false,
    contactPerson: null,
    cpMobileNo: null,
    bankName: null,
    bankAcNo: null,
    ifscCode: null,
    commPercent: 0,
    interestPercent: 0,
    sideDays: 0,
    drLimit: 0,
    remark: null,
  };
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

  const nextCitiesList =
    cityUpper && !cachedWorkspace.citiesList.some((c) => c.name === cityUpper)
      ? [
          ...cachedWorkspace.citiesList,
          { id: `temp-${cityUpper}`, name: cityUpper, state: null, stateId: null, stdCode: null, pincode: null },
        ].sort((a, b) => a.name.localeCompare(b.name))
      : cachedWorkspace.citiesList;

  const next: WorkspaceContextData = {
    ...cachedWorkspace,
    cities: nextCities,
    citiesList: nextCitiesList,
    parties:
      kind === 'party'
        ? [...cachedWorkspace.parties, toPartyOptionFromRecord(record)].sort((a, b) =>
            a.name.localeCompare(b.name),
          )
        : cachedWorkspace.parties,
    suppliers:
      kind === 'supplier'
        ? [...cachedWorkspace.suppliers, toSupplierOptionFromRecord(record)].sort((a, b) =>
            a.name.localeCompare(b.name),
          )
        : cachedWorkspace.suppliers,
  };

  cachedWorkspace = next;
  notifyListeners(next);
  return next;
}

export function updateCachedEntryNumbers(patch: {
  nextOfferEntryNo?: number;
  nextInvoiceEntryNo?: number;
  nextPaymentEntryNo?: number;
}): void {
  if (!cachedWorkspace) return;
  cachedWorkspace = {
    ...cachedWorkspace,
    ...(patch.nextOfferEntryNo !== undefined ? { nextOfferEntryNo: patch.nextOfferEntryNo } : {}),
    ...(patch.nextInvoiceEntryNo !== undefined
      ? { nextInvoiceEntryNo: patch.nextInvoiceEntryNo }
      : {}),
    ...(patch.nextPaymentEntryNo !== undefined
      ? { nextPaymentEntryNo: patch.nextPaymentEntryNo }
      : {}),
  };
  notifyListeners(cachedWorkspace);
}
