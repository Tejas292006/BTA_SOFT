import { BrokerRole } from '@prisma/client';
import { prisma } from './prisma.js';

export interface ActiveCompanyContext {
  companyId: string;
  companyName: string;
  financialYearId: string;
  financialYearLabel: string;
}

export interface MasterPartyDto {
  id: string;
  code: string | null;
  name: string;
  city: string | null;
  phone: string | null;
  gstin: string | null;
  defaultTransportId: string | null;
  defaultAgentId: string | null;
}

export interface MasterSupplierDto {
  id: string;
  code: string | null;
  name: string;
  city: string | null;
  phone: string | null;
  gstin: string | null;
  defaultSuppAgentId: string | null;
}

export interface MasterTransportDto {
  id: string;
  name: string;
  city: string | null;
  phone: string | null;
  lrPrefix: string | null;
}

export interface MasterBrokerDto {
  id: string;
  name: string;
  role: BrokerRole;
  city: string | null;
  phone: string | null;
}

export interface WorkspaceSnapshot {
  companyId: string;
  companyName: string;
  financialYearId: string;
  financialYearLabel: string;
  nextOfferEntryNo: number;
  nextInvoiceEntryNo: number;
  parties: MasterPartyDto[];
  suppliers: MasterSupplierDto[];
  transports: MasterTransportDto[];
  brokers: MasterBrokerDto[];
  cities: string[];
  defaults: {
    transportId: string;
    transportName: string;
    agentId: string;
    agentName: string;
    subAgentId: string;
    subAgentName: string;
    despatch: string;
  };
}

let cachedContext: ActiveCompanyContext | null = null;
let inflightContext: Promise<ActiveCompanyContext> | null = null;

let cachedSnapshot: WorkspaceSnapshot | null = null;
let inflightSnapshot: Promise<WorkspaceSnapshot> | null = null;

/**
 * Invalidates cached masters & entry sequence snapshot after writes.
 */
export function invalidateWorkspaceCache(): void {
  cachedSnapshot = null;
}

/**
 * Resolves and caches the active Company and FinancialYear from Prisma.
 */
export async function getActiveContext(): Promise<ActiveCompanyContext> {
  if (cachedContext) return cachedContext;
  if (inflightContext) return inflightContext;

  inflightContext = (async () => {
    let company =
      (await prisma.company.findUnique({ where: { code: 'BTA' } })) ??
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

    let financialYear =
      (await prisma.financialYear.findFirst({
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

    cachedContext = {
      companyId: company.id,
      companyName: company.name,
      financialYearId: financialYear.id,
      financialYearLabel: financialYear.label,
    };
    return cachedContext;
  })().finally(() => {
    inflightContext = null;
  });

  return inflightContext;
}

/**
 * Returns the cached workspace snapshot (masters, cities, defaults, next entry numbers),
 * loading from Prisma in a single parallel batch when cold or invalidated.
 */
export async function getWorkspaceSnapshot(): Promise<WorkspaceSnapshot> {
  if (cachedSnapshot) return cachedSnapshot;
  if (inflightSnapshot) return inflightSnapshot;

  inflightSnapshot = (async () => {
    const ctx = await getActiveContext();

    const [
      offerAgg,
      invoiceAgg,
      parties,
      suppliers,
      transports,
      brokers,
      companyRow,
      mills,
      offerDespatches,
      invoiceDespatches,
    ] = await Promise.all([
      prisma.finishOffer.aggregate({
        where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
        _max: { entryNo: true },
      }),
      prisma.finishSalesInvoice.aggregate({
        where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
        _max: { entryNo: true },
      }),
      prisma.party.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          city: true,
          phone: true,
          gstin: true,
          defaultTransportId: true,
          defaultAgentId: true,
        },
      }),
      prisma.supplier.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          city: true,
          phone: true,
          gstin: true,
          defaultSuppAgentId: true,
        },
      }),
      prisma.transport.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          city: true,
          phone: true,
          lrPrefix: true,
        },
      }),
      prisma.broker.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          role: true,
          city: true,
          phone: true,
        },
      }),
      prisma.company.findUnique({ where: { id: ctx.companyId }, select: { city: true } }),
      prisma.millWeaver.findMany({ where: { companyId: ctx.companyId, isActive: true }, select: { city: true } }),
      prisma.finishOffer.findMany({
        where: { companyId: ctx.companyId, despatch: { not: null } },
        select: { despatch: true },
        distinct: ['despatch'],
      }),
      prisma.finishSalesInvoice.findMany({
        where: { companyId: ctx.companyId, despatch: { not: null } },
        select: { despatch: true },
        distinct: ['despatch'],
      }),
    ]);

    const citySet = new Set<string>();
    const addCity = (raw: string | null | undefined) => {
      const trimmed = raw?.trim();
      if (trimmed) citySet.add(trimmed.toUpperCase());
    };

    addCity(companyRow?.city);
    for (const p of parties) addCity(p.city);
    for (const s of suppliers) addCity(s.city);
    for (const t of transports) addCity(t.city);
    for (const b of brokers) addCity(b.city);
    for (const m of mills) addCity(m.city);
    for (const o of offerDespatches) addCity(o.despatch);
    for (const inv of invoiceDespatches) addCity(inv.despatch);

    const cities = Array.from(citySet).sort((a, b) => a.localeCompare(b));

    const defaultTransport =
      transports.find((t) => t.name.toUpperCase() === 'DEFAULT TRANSPORT') ?? transports[0] ?? null;
    const defaultAgent =
      brokers.find((b) => b.role === 'AGENT' && b.name.toUpperCase() === 'DEFAULT AGENT') ??
      brokers.find((b) => b.role === 'AGENT') ??
      null;
    const defaultSubAgent =
      brokers.find((b) => b.role === 'SUB_AGENT' && b.name.toUpperCase() === 'DEFAULT AGENT') ??
      brokers.find((b) => b.role === 'SUB_AGENT') ??
      defaultAgent;
    const defaultCity = cities.find((c) => c === 'AHMDABAD') ?? cities[0] ?? 'AHMDABAD';

    cachedSnapshot = {
      companyId: ctx.companyId,
      companyName: ctx.companyName,
      financialYearId: ctx.financialYearId,
      financialYearLabel: ctx.financialYearLabel,
      nextOfferEntryNo: (offerAgg._max.entryNo ?? 0) + 1,
      nextInvoiceEntryNo: (invoiceAgg._max.entryNo ?? 0) + 1,
      parties,
      suppliers,
      transports,
      brokers,
      cities,
      defaults: {
        transportId: defaultTransport?.id ?? '',
        transportName: defaultTransport?.name ?? 'DEFAULT TRANSPORT',
        agentId: defaultAgent?.id ?? '',
        agentName: defaultAgent?.name ?? 'DEFAULT AGENT',
        subAgentId: defaultSubAgent?.id ?? '',
        subAgentName: defaultSubAgent?.name ?? 'DEFAULT AGENT',
        despatch: defaultCity,
      },
    };

    return cachedSnapshot;
  })().finally(() => {
    inflightSnapshot = null;
  });

  return inflightSnapshot;
}

/**
 * Warms up Prisma connection and populates the workspace cache at server startup.
 */
export async function warmWorkspaceCache(): Promise<void> {
  try {
    await prisma.$connect();
    await getWorkspaceSnapshot();
    console.log('Prisma workspace cache warmed and ready.');
  } catch (err) {
    console.warn('Workspace cache warmup skipped:', err instanceof Error ? err.message : err);
  }
}

/**
 * Returns the next sequential Finish Offer entry number (starting at 1).
 */
export async function getNextFinishOfferEntryNo(
  companyId: string,
  financialYearId: string,
): Promise<number> {
  const agg = await prisma.finishOffer.aggregate({
    where: { companyId, financialYearId },
    _max: { entryNo: true },
  });
  return (agg._max.entryNo ?? 0) + 1;
}

/**
 * Returns the next sequential Finish Sales Invoice entry number (starting at 1).
 */
export async function getNextFinishSalesInvoiceEntryNo(
  companyId: string,
  financialYearId: string,
): Promise<number> {
  const agg = await prisma.finishSalesInvoice.aggregate({
    where: { companyId, financialYearId },
    _max: { entryNo: true },
  });
  return (agg._max.entryNo ?? 0) + 1;
}

/**
 * Returns today's local calendar date in YYYY-MM-DD format.
 */
export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses YYYY-MM-DD, DD/MM/YYYY, or ISO datetime strings into a valid Date.
 */
export function parseOfferDate(value: unknown): Date {
  if (typeof value !== 'string' || !value.trim()) {
    const today = getTodayIsoDate();
    return new Date(`${today}T00:00:00.000Z`);
  }

  const trimmed = value.trim();

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = trimmed.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    const parsed = new Date(`${yyyy}-${mm}-${dd}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  const fallback = new Date(trimmed);
  if (!Number.isNaN(fallback.getTime())) {
    return fallback;
  }

  throw new Error(`Invalid date "${trimmed}". Expected YYYY-MM-DD or DD/MM/YYYY.`);
}

/**
 * Parses optional date strings, returning null when blank.
 */
export function parseOptionalDate(value: unknown): Date | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  return parseOfferDate(value);
}

/**
 * Collects distinct non-empty city names from the workspace snapshot.
 */
export async function collectAvailableCities(): Promise<string[]> {
  const snapshot = await getWorkspaceSnapshot();
  return snapshot.cities;
}
