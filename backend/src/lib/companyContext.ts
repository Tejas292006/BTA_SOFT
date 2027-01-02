import { BalanceType, BrokerRole, ItemCategory, SundryCalcBy, SundryCalcOn, SundryDirection } from '@prisma/client';
import { prisma } from './prisma.js';

export interface ActiveCompanyContext {
  companyId: string;
  companyName: string;
  financialYearId: string;
  financialYearLabel: string;
}

export interface MasterStateDto {
  id: string;
  name: string;
  country: string;
  gstStateCode: string | null;
}

export interface MasterCityDto {
  id: string;
  name: string;
  state: string | null;
  stateId: string | null;
  stdCode: string | null;
  pincode: string | null;
}

export interface MasterCategoryDto {
  id: string;
  name: string;
  description: string | null;
}

export interface MasterCutDto {
  id: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  unit: string;
  cutType: string;
  orderNo: number;
}

export interface MasterUnitDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export interface MasterPaymentModeDto {
  id: string;
  name: string;
  description: string | null;
}

export interface MasterBankDto {
  id: string;
  name: string;
  branch: string | null;
}

export interface MasterSampleTypeDto {
  id: string;
  name: string;
  description: string | null;
}

export interface MasterSundryDto {
  id: string;
  name: string;
  addLess: SundryDirection;
  calcBy: SundryCalcBy;
  calcOn: SundryCalcOn;
  defaultRateOrAmt: number;
  isDefault: boolean;
}

export interface MasterItemDto {
  id: string;
  code: string | null;
  name: string;
  groupName: string | null;
  category: ItemCategory;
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

export interface MasterMillDto {
  id: string;
  name: string;
  city: string | null;
}

export interface MasterNarrationDto {
  id: string;
  title: string;
  body: string;
  moduleHint: string | null;
}

export interface MasterPartyDto {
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
  openingBalanceType: BalanceType;
}

export interface MasterSupplierDto {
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

export interface MasterTransportDto {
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

export interface MasterBrokerDto {
  id: string;
  name: string;
  role: BrokerRole;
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

export interface WorkspaceSnapshot {
  companyId: string;
  companyName: string;
  financialYearId: string;
  financialYearLabel: string;
  nextOfferEntryNo: number;
  nextInvoiceEntryNo: number;
  nextPaymentEntryNo: number;
  parties: MasterPartyDto[];
  suppliers: MasterSupplierDto[];
  transports: MasterTransportDto[];
  brokers: MasterBrokerDto[];
  items: MasterItemDto[];
  mills: MasterMillDto[];
  units: MasterUnitDto[];
  paymentModes: MasterPaymentModeDto[];
  banks: MasterBankDto[];
  sampleTypes: MasterSampleTypeDto[];
  sundryMasters: MasterSundryDto[];
  narrations: MasterNarrationDto[];
  states: MasterStateDto[];
  categories: MasterCategoryDto[];
  cuts: MasterCutDto[];
  citiesList: MasterCityDto[];
  cities: string[];
  defaults: {
    transportId: string;
    transportName: string;
    agentId: string;
    agentName: string;
    subAgentId: string;
    subAgentName: string;
    despatch: string;
    unitCode: string;
    paymentMode: string;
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
 * Returns the cached workspace snapshot (all masters, defaults, and next entry numbers),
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
      paymentAgg,
      rawParties,
      rawSuppliers,
      transports,
      rawBrokers,
      rawItems,
      mills,
      units,
      paymentModes,
      sampleTypes,
      rawSundries,
      narrations,
      citiesList,
    ] = await Promise.all([
      prisma.finishOffer.aggregate({
        where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
        _max: { entryNo: true },
      }),
      prisma.finishSalesInvoice.aggregate({
        where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
        _max: { entryNo: true },
      }),
      prisma.paymentAdvise.aggregate({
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
          chqPrintName: true,
          mergeCompany: true,
          city: true,
          state: true,
          address: true,
          address2: true,
          address3: true,
          phone: true,
          mobile1: true,
          mobile2: true,
          email: true,
          gstin: true,
          pan: true,
          aadharNo: true,
          creditDays: true,
          sideDays: true,
          daysLimit: true,
          defaultTransportId: true,
          defaultAgentId: true,
          detailInfo: true,
          contactPerson: true,
          cpMobileNo: true,
          bankName: true,
          bankAcNo: true,
          ifscCode: true,
          commPercent: true,
          interestPercent: true,
          postage: true,
          adhatPercent: true,
          drLimit: true,
          remark: true,
          terms1: true,
          terms2: true,
          terms3: true,
          terms4: true,
          mobileApp: true,
          openingBalance: true,
          openingBalanceType: true,
        },
      }),
      prisma.supplier.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          chqPrintName: true,
          mergeCompany: true,
          city: true,
          state: true,
          address: true,
          address2: true,
          address3: true,
          phone: true,
          mobile1: true,
          mobile2: true,
          email: true,
          gstin: true,
          pan: true,
          aadharNo: true,
          defaultSuppAgentId: true,
          defaultTransportId: true,
          detailInfo: true,
          contactPerson: true,
          cpMobileNo: true,
          bankName: true,
          bankAcNo: true,
          ifscCode: true,
          commPercent: true,
          interestPercent: true,
          sideDays: true,
          drLimit: true,
          remark: true,
        },
      }),
      prisma.transport.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          address: true,
          city: true,
          state: true,
          stateId: true,
          gstin: true,
          phone: true,
          mobileNo: true,
          email: true,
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
          agentFor: true,
          address: true,
          address2: true,
          address3: true,
          commPercent: true,
          city: true,
          phone: true,
          mobileNo: true,
          gstin: true,
          pan: true,
          aadharNo: true,
        },
      }),
      prisma.item.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          groupName: true,
          category: true,
          hsnCode: true,
          width: true,
          lumpRate: true,
          rightCutRate: true,
          saffariRate: true,
          thanRate: true,
          tlRate: true,
          greyRate: true,
          weightPerMtr: true,
          wtVariance: true,
          minShrinkPercent: true,
          maxShrinkPercent: true,
          yarnWastePercent: true,
          pick: true,
          millName: true,
          imageData: true,
          defaultCut: true,
          defaultRate: true,
          defaultRateOn: true,
          gstPercent: true,
          description: true,
        },
      }),
      prisma.millWeaver.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, city: true },
      }),
      prisma.unitMaster.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { code: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
        },
      }),
      prisma.paymentModeMaster.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          description: true,
        },
      }),
      prisma.sampleTypeMaster.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          description: true,
        },
      }),
      prisma.sundryMaster.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          addLess: true,
          calcBy: true,
          calcOn: true,
          defaultRateOrAmt: true,
          isDefault: true,
        },
      }),
      prisma.narration.findMany({
        where: { companyId: ctx.companyId },
        orderBy: { title: 'asc' },
        select: {
          id: true,
          title: true,
          body: true,
          moduleHint: true,
        },
      }),
      prisma.city.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          state: true,
          stateId: true,
          stdCode: true,
          pincode: true,
        },
      }),
    ]);

    const [states, categories, cuts, banks] = await Promise.all([
      prisma.stateMaster.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          country: true,
          gstStateCode: true,
        },
      }),
      prisma.categoryMaster.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          description: true,
        },
      }),
      prisma.cutMaster.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: [{ orderNo: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          categoryId: true,
          categoryName: true,
          unit: true,
          cutType: true,
          orderNo: true,
        },
      }),
      prisma.bankMaster.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          branch: true,
        },
      }),
    ]);

    const parties: MasterPartyDto[] = rawParties.map((p) => ({
      ...p,
      commPercent: Number(p.commPercent),
      interestPercent: Number(p.interestPercent),
      postage: Number(p.postage),
      adhatPercent: Number(p.adhatPercent),
      drLimit: Number(p.drLimit),
      openingBalance: Number(p.openingBalance),
    }));

    const suppliers: MasterSupplierDto[] = rawSuppliers.map((s) => ({
      ...s,
      commPercent: Number(s.commPercent),
      interestPercent: Number(s.interestPercent),
      drLimit: Number(s.drLimit),
    }));

    const brokers: MasterBrokerDto[] = rawBrokers.map((b) => ({
      ...b,
      commPercent: Number(b.commPercent),
    }));

    const items: MasterItemDto[] = rawItems.map((it) => ({
      ...it,
      lumpRate: Number(it.lumpRate),
      rightCutRate: Number(it.rightCutRate),
      saffariRate: Number(it.saffariRate),
      thanRate: Number(it.thanRate),
      tlRate: Number(it.tlRate),
      greyRate: Number(it.greyRate),
      weightPerMtr: it.weightPerMtr !== null ? Number(it.weightPerMtr) : null,
      wtVariance: it.wtVariance !== null ? Number(it.wtVariance) : null,
      minShrinkPercent: it.minShrinkPercent !== null ? Number(it.minShrinkPercent) : null,
      maxShrinkPercent: it.maxShrinkPercent !== null ? Number(it.maxShrinkPercent) : null,
      yarnWastePercent: it.yarnWastePercent !== null ? Number(it.yarnWastePercent) : null,
      defaultCut: it.defaultCut !== null ? Number(it.defaultCut) : null,
      defaultRate: Number(it.defaultRate),
      gstPercent: Number(it.gstPercent),
    }));

    const sundryMasters: MasterSundryDto[] = rawSundries.map((s) => ({
      ...s,
      defaultRateOrAmt: Number(s.defaultRateOrAmt),
    }));

    const cities = citiesList.map((c) => c.name);

    const defaultTransport =
      transports.find((t) => t.name.toUpperCase() === 'DEFAULT TRANSPORT') ?? null;
    const defaultAgent =
      brokers.find((b) => b.role === 'AGENT' && b.name.toUpperCase() === 'DEFAULT AGENT') ?? null;
    const defaultSubAgent =
      brokers.find((b) => b.role === 'SUB_AGENT' && b.name.toUpperCase() === 'DEFAULT AGENT') ??
      defaultAgent;
    const defaultCity = cities.find((c) => c === 'AHMDABAD') ?? '';
    const defaultUnit = units.find((u) => u.code === 'MTR')?.code ?? units[0]?.code ?? '';
    const defaultPaymentMode =
      paymentModes.find((pm) => pm.name === 'CREDIT')?.name ?? paymentModes[0]?.name ?? '';

    cachedSnapshot = {
      companyId: ctx.companyId,
      companyName: ctx.companyName,
      financialYearId: ctx.financialYearId,
      financialYearLabel: ctx.financialYearLabel,
      nextOfferEntryNo: (offerAgg._max.entryNo ?? 0) + 1,
      nextInvoiceEntryNo: (invoiceAgg._max.entryNo ?? 0) + 1,
      nextPaymentEntryNo: (paymentAgg._max.entryNo ?? 0) + 1,
      parties,
      suppliers,
      transports,
      brokers,
      items,
      mills,
      units,
      paymentModes,
      banks,
      sampleTypes,
      sundryMasters,
      narrations,
      states,
      categories,
      cuts,
      citiesList,
      cities,
      defaults: {
        transportId: defaultTransport?.id ?? '',
        transportName: defaultTransport?.name ?? '',
        agentId: defaultAgent?.id ?? '',
        agentName: defaultAgent?.name ?? '',
        subAgentId: defaultSubAgent?.id ?? '',
        subAgentName: defaultSubAgent?.name ?? '',
        despatch: defaultCity,
        unitCode: defaultUnit,
        paymentMode: defaultPaymentMode,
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
 * Returns the next sequential Payment Advise entry number (starting at 1).
 */
export async function getNextPaymentAdviseEntryNo(
  companyId: string,
  financialYearId: string,
): Promise<number> {
  const agg = await prisma.paymentAdvise.aggregate({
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

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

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
 * Collects distinct city names strictly from City Master.
 */
export async function collectAvailableCities(): Promise<string[]> {
  const snapshot = await getWorkspaceSnapshot();
  return snapshot.cities;
}
