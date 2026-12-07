import { prisma } from './prisma.js';
/**
 * Resolves the active Company and FinancialYear from Prisma,
 * creating baseline records if the database has not been seeded yet.
 */
export async function getActiveContext() {
    let company = (await prisma.company.findUnique({ where: { code: 'BTA' } })) ??
        (await prisma.company.findFirst({ orderBy: { createdAt: 'asc' } }));
    if (!company) {
        company = await prisma.company.create({
            data: {
                code: 'BTA',
                name: 'BHAVESH TEXTILE AGENCY',
                licenseVersion: 'License Version',
                appVersion: '15.5.1',
            },
        });
    }
    let financialYear = (await prisma.financialYear.findFirst({
        where: { companyId: company.id, isActive: true },
        orderBy: { startDate: 'desc' },
    })) ??
        (await prisma.financialYear.findFirst({
            where: { companyId: company.id },
            orderBy: { startDate: 'desc' },
        }));
    if (!financialYear) {
        financialYear = await prisma.financialYear.create({
            data: {
                companyId: company.id,
                label: '01/04/2026 - 31/03/2027',
                databaseName: '0001/0003/Agency_3_15420261639',
                startDate: new Date('2026-04-01T00:00:00.000Z'),
                endDate: new Date('2027-03-31T23:59:59.999Z'),
                isActive: true,
            },
        });
    }
    return {
        companyId: company.id,
        companyName: company.name,
        financialYearId: financialYear.id,
        financialYearLabel: financialYear.label,
    };
}
/**
 * Returns the next sequential Finish Offer entry number (starting at 1).
 */
export async function getNextFinishOfferEntryNo(companyId, financialYearId) {
    const agg = await prisma.finishOffer.aggregate({
        where: { companyId, financialYearId },
        _max: { entryNo: true },
    });
    return (agg._max.entryNo ?? 0) + 1;
}
/**
 * Returns today's local calendar date in YYYY-MM-DD format.
 */
export function getTodayIsoDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
/**
 * Parses YYYY-MM-DD, DD/MM/YYYY, or ISO datetime strings into a valid Date.
 */
export function parseOfferDate(value) {
    if (typeof value !== 'string' || !value.trim()) {
        const today = getTodayIsoDate();
        return new Date(`${today}T00:00:00.000Z`);
    }
    const trimmed = value.trim();
    // YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        const parsed = new Date(`${trimmed}T00:00:00.000Z`);
        if (!Number.isNaN(parsed.getTime()))
            return parsed;
    }
    // DD/MM/YYYY or DD-MM-YYYY
    const dmy = trimmed.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (dmy) {
        const [, dd, mm, yyyy] = dmy;
        const parsed = new Date(`${yyyy}-${mm}-${dd}T00:00:00.000Z`);
        if (!Number.isNaN(parsed.getTime()))
            return parsed;
    }
    const fallback = new Date(trimmed);
    if (!Number.isNaN(fallback.getTime())) {
        return fallback;
    }
    throw new Error(`Invalid offer date "${trimmed}". Expected YYYY-MM-DD or DD/MM/YYYY.`);
}
/**
 * Collects distinct non-empty city names from all master tables and past offers.
 */
export async function collectAvailableCities(companyId) {
    const [company, parties, suppliers, transports, brokers, mills, offers] = await Promise.all([
        prisma.company.findUnique({ where: { id: companyId }, select: { city: true } }),
        prisma.party.findMany({ where: { companyId, isActive: true }, select: { city: true } }),
        prisma.supplier.findMany({ where: { companyId, isActive: true }, select: { city: true } }),
        prisma.transport.findMany({ where: { companyId, isActive: true }, select: { city: true } }),
        prisma.broker.findMany({ where: { companyId, isActive: true }, select: { city: true } }),
        prisma.millWeaver.findMany({ where: { companyId, isActive: true }, select: { city: true } }),
        prisma.finishOffer.findMany({
            where: { companyId, despatch: { not: null } },
            select: { despatch: true },
            distinct: ['despatch'],
        }),
    ]);
    const seen = new Map();
    const addCity = (raw) => {
        const trimmed = raw?.trim();
        if (!trimmed)
            return;
        const key = trimmed.toUpperCase();
        if (!seen.has(key)) {
            seen.set(key, trimmed.toUpperCase());
        }
    };
    addCity(company?.city);
    for (const row of parties)
        addCity(row.city);
    for (const row of suppliers)
        addCity(row.city);
    for (const row of transports)
        addCity(row.city);
    for (const row of brokers)
        addCity(row.city);
    for (const row of mills)
        addCity(row.city);
    for (const row of offers)
        addCity(row.despatch);
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}
