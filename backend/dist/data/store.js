/**
 * In-memory typed repository for Soft Tex Agency transaction modules.
 */
const store = {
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
export function isValidCollection(key) {
    return key in store;
}
export function listEntries(key) {
    return store[key];
}
export function getEntryById(key, id) {
    return store[key].find((item) => item.id === id);
}
export function createEntry(key, payload) {
    const record = {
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
export function updateEntry(key, id, payload) {
    const idx = store[key].findIndex((item) => item.id === id);
    if (idx === -1)
        return undefined;
    const updated = {
        ...store[key][idx],
        ...payload,
        id,
        updatedAt: new Date().toISOString(),
    };
    store[key][idx] = updated;
    return updated;
}
export function deleteEntry(key, id) {
    const idx = store[key].findIndex((item) => item.id === id);
    if (idx === -1)
        return false;
    store[key].splice(idx, 1);
    return true;
}
