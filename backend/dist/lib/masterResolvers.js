import { getWorkspaceSnapshot, invalidateWorkspaceCache } from './companyContext.js';
import { prisma } from './prisma.js';
export function cleanStr(val) {
    if (typeof val !== 'string')
        return null;
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
}
export function toNumber(val, fallback = 0) {
    if (typeof val === 'number' && Number.isFinite(val))
        return val;
    if (typeof val === 'string') {
        const parsed = Number.parseFloat(val.trim());
        return Number.isFinite(parsed) ? parsed : fallback;
    }
    return fallback;
}
export function toNullableNumber(val) {
    if (val === null || val === undefined || val === '')
        return null;
    const parsed = Number.parseFloat(String(val).trim());
    return Number.isFinite(parsed) ? parsed : null;
}
export function toUnitType(val) {
    const upper = typeof val === 'string' ? val.trim().toUpperCase() : 'MTR';
    if (upper === 'PCS' || upper === 'KGS')
        return upper;
    return 'MTR';
}
export async function resolveTransportId(companyId, transportId, transportName) {
    const cleanId = cleanStr(transportId);
    const cleanName = cleanStr(transportName)?.toUpperCase() ?? null;
    const snapshot = await getWorkspaceSnapshot();
    if (cleanId) {
        const cached = snapshot.transports.find((t) => t.id === cleanId);
        if (cached && (!cleanName || cached.name.toUpperCase() === cleanName)) {
            return cached.id;
        }
    }
    if (!cleanName)
        return null;
    const matchedByName = snapshot.transports.find((t) => t.name.toUpperCase() === cleanName);
    if (matchedByName)
        return matchedByName.id;
    const upserted = await prisma.transport.upsert({
        where: { companyId_name: { companyId, name: cleanName } },
        update: {},
        create: { companyId, name: cleanName },
        select: { id: true },
    });
    invalidateWorkspaceCache();
    return upserted.id;
}
export async function resolveBrokerId(companyId, role, brokerId, brokerName) {
    const cleanId = cleanStr(brokerId);
    const cleanName = cleanStr(brokerName)?.toUpperCase() ?? null;
    const snapshot = await getWorkspaceSnapshot();
    if (cleanId) {
        const cached = snapshot.brokers.find((b) => b.id === cleanId);
        if (cached && (!cleanName || cached.name.toUpperCase() === cleanName)) {
            return cached.id;
        }
    }
    if (!cleanName)
        return null;
    const matchedByName = snapshot.brokers.find((b) => b.role === role && b.name.toUpperCase() === cleanName);
    if (matchedByName)
        return matchedByName.id;
    const upserted = await prisma.broker.upsert({
        where: { companyId_name_role: { companyId, name: cleanName, role } },
        update: {},
        create: { companyId, name: cleanName, role },
        select: { id: true },
    });
    invalidateWorkspaceCache();
    return upserted.id;
}
