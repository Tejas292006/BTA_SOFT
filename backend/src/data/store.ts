export type EntryCollectionKey =
  | 'finish-offers'
  | 'finish-sales-invoices'
  | 'payment-advises'
  | 'goods-return-advises';

export interface BaseEntryRecord {
  id: string;
  entryNo: string;
  date: string;
  partyName: string;
  supplierName: string;
  updatedAt: string;
  [key: string]: unknown;
}

/**
 * In-memory typed repository for Soft Tex Agency transaction modules.
 */
const store: Record<EntryCollectionKey, BaseEntryRecord[]> = {
  'finish-offers': [
    {
      id: 'offer-4',
      entryNo: '4',
      date: '07/11/2026',
      partyName: 'KK',
      supplierName: 'CHOTHMATA SYNTHETICS',
      transport: 'DEFAULT TRANSPORT',
      despatch: 'AHMDABAD',
      items: [],
      updatedAt: new Date().toISOString(),
    },
  ],
  'finish-sales-invoices': [
    {
      id: 'invoice-4',
      entryNo: '4',
      date: '05/11/2026',
      partyName: 'KK',
      supplierName: 'CHOTHMATA SYNTHETICS',
      suppBillNo: '110',
      netAmount: 2332.0,
      updatedAt: new Date().toISOString(),
    },
  ],
  'payment-advises': [
    {
      id: 'payment-1529',
      entryNo: '1529',
      date: '23/11/2026',
      partyName: 'SUNDRAM FABRICS',
      supplierName: 'BALAJI FABRICS',
      paymentMode: 'NEFT/RTGS',
      netAmount: 0,
      updatedAt: new Date().toISOString(),
    },
  ],
  'goods-return-advises': [
    {
      id: 'gr-31',
      entryNo: '31',
      date: '21/11/2026',
      partyName: 'V.P TEXTILES  MANDSAUR',
      supplierName: 'AMRIT SPINNERS PVT LTD',
      gstPercent: 5,
      netAmount: 0,
      updatedAt: new Date().toISOString(),
    },
  ],
};

export function isValidCollection(key: string): key is EntryCollectionKey {
  return key in store;
}

export function listEntries(key: EntryCollectionKey): BaseEntryRecord[] {
  return store[key];
}

export function getEntryById(key: EntryCollectionKey, id: string): BaseEntryRecord | undefined {
  return store[key].find((item) => item.id === id);
}

export function createEntry(
  key: EntryCollectionKey,
  payload: Partial<BaseEntryRecord>,
): BaseEntryRecord {
  const record: BaseEntryRecord = {
    entryNo: String(payload.entryNo ?? ''),
    date: String(payload.date ?? ''),
    partyName: String(payload.partyName ?? ''),
    supplierName: String(payload.supplierName ?? ''),
    ...payload,
    id: `${key}-${Date.now()}`,
    updatedAt: new Date().toISOString(),
  };
  store[key].push(record);
  return record;
}

export function updateEntry(
  key: EntryCollectionKey,
  id: string,
  payload: Partial<BaseEntryRecord>,
): BaseEntryRecord | undefined {
  const idx = store[key].findIndex((item) => item.id === id);
  if (idx === -1) return undefined;

  const updated: BaseEntryRecord = {
    ...store[key][idx],
    ...payload,
    id,
    updatedAt: new Date().toISOString(),
  };
  store[key][idx] = updated;
  return updated;
}

export function deleteEntry(key: EntryCollectionKey, id: string): boolean {
  const idx = store[key].findIndex((item) => item.id === id);
  if (idx === -1) return false;
  store[key].splice(idx, 1);
  return true;
}
