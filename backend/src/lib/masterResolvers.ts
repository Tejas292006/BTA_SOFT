import { BrokerRole } from '@prisma/client';
import { getWorkspaceSnapshot } from './companyContext.js';
import { prisma } from './prisma.js';

export function cleanStr(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed ? trimmed : null;
}

export function toNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Number.parseFloat(val.trim());
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function toNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const parsed = Number.parseFloat(String(val).trim());
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Normalizes unit code strings from UnitMaster (e.g. "MTR", "CM", "M", "PCS", "KGS").
 */
export function toUnitType(val: unknown): string {
  const upper = typeof val === 'string' ? val.trim().toUpperCase() : '';
  return upper || 'MTR';
}

export async function resolveTransportId(
  companyId: string,
  transportId: unknown,
  transportName: unknown,
): Promise<string | null> {
  const cleanId = cleanStr(transportId);
  const cleanName = cleanStr(transportName)?.toUpperCase() ?? null;
  const snapshot = await getWorkspaceSnapshot();

  if (cleanId) {
    const cached = snapshot.transports.find((t) => t.id === cleanId);
    if (cached) return cached.id;

    const dbRow = await prisma.transport.findFirst({
      where: { id: cleanId, companyId, isActive: true },
      select: { id: true },
    });
    if (dbRow) return dbRow.id;
  }

  if (!cleanName) return null;

  const matchedByName = snapshot.transports.find((t) => t.name.toUpperCase() === cleanName);
  if (matchedByName) return matchedByName.id;

  const dbByName = await prisma.transport.findFirst({
    where: { companyId, name: cleanName, isActive: true },
    select: { id: true },
  });
  return dbByName?.id ?? null;
}

export async function resolveBrokerId(
  companyId: string,
  role: BrokerRole,
  brokerId: unknown,
  brokerName: unknown,
): Promise<string | null> {
  const cleanId = cleanStr(brokerId);
  const cleanName = cleanStr(brokerName)?.toUpperCase() ?? null;
  const snapshot = await getWorkspaceSnapshot();

  if (cleanId) {
    const cached = snapshot.brokers.find((b) => b.id === cleanId);
    if (cached) return cached.id;

    const dbRow = await prisma.broker.findFirst({
      where: { id: cleanId, companyId, isActive: true },
      select: { id: true },
    });
    if (dbRow) return dbRow.id;
  }

  if (!cleanName) return null;

  const matchedByName = snapshot.brokers.find(
    (b) => b.role === role && b.name.toUpperCase() === cleanName,
  );
  if (matchedByName) return matchedByName.id;

  const dbByName = await prisma.broker.findFirst({
    where: { companyId, name: cleanName, role, isActive: true },
    select: { id: true },
  });
  return dbByName?.id ?? null;
}
