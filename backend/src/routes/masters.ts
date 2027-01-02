import {
  BalanceType,
  BrokerRole,
  ItemCategory,
  Prisma,
  SundryCalcBy,
  SundryCalcOn,
  SundryDirection,
} from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import {
  getActiveContext,
  getTodayIsoDate,
  getWorkspaceSnapshot,
  invalidateWorkspaceCache,
} from '../lib/companyContext.js';
import { prisma } from '../lib/prisma.js';

export const mastersRouter = Router();

function paramStr(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function cleanOptionalString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed ? trimmed : null;
}

function parseNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Number.parseFloat(val.trim());
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function parseNullableNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const parsed = Number.parseFloat(String(val).trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function parseBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const upper = val.trim().toUpperCase();
    if (upper === 'YES' || upper === 'TRUE' || upper === '1') return true;
    if (upper === 'NO' || upper === 'FALSE' || upper === '0') return false;
  }
  return fallback;
}

function parseIntSafe(val: unknown, fallback = 0): number {
  if (val === undefined || val === null || val === '') return fallback;
  const parsed = Number.parseInt(String(val).trim(), 10);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
}

function parseBalanceType(val: unknown, fallback: BalanceType = 'DR'): BalanceType {
  const upper = typeof val === 'string' ? val.trim().toUpperCase() : '';
  if (upper === 'CR') return 'CR';
  if (upper === 'DR') return 'DR';
  return fallback;
}

async function ensureMillExists(companyId: string, millName: string | null): Promise<void> {
  if (!millName) return;
  await prisma.millWeaver.upsert({
    where: { companyId_name: { companyId, name: millName } },
    update: {},
    create: { companyId, name: millName },
  });
}

function handlePrismaError(err: unknown, res: Response, next: NextFunction, entityLabel: string) {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ error: `${entityLabel} with this name/code already exists.` });
      return;
    }
    if (err.code === 'P2003') {
      res.status(409).json({
        error: `Cannot delete ${entityLabel} because it is referenced by existing offers or invoices.`,
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({ error: `${entityLabel} not found.` });
      return;
    }
  }
  next(err);
}

async function ensureCityExists(companyId: string, city: string | null): Promise<void> {
  if (!city) return;
  await prisma.city.upsert({
    where: { companyId_name: { companyId, name: city } },
    update: {},
    create: { companyId, name: city },
  });
}

/**
 * Combined fast workspace context (shared by Finish Offer, Finish Sales Invoice, Masters, and Dashboard).
 */
mastersRouter.get('/workspace-context', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({
      ...snapshot,
      nextEntryNo: snapshot.nextOfferEntryNo,
      serverDate: getTodayIsoDate(),
    });
  } catch (err) {
    next(err);
  }
});

mastersRouter.get('/finish-offer-context', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({
      ...snapshot,
      nextEntryNo: snapshot.nextOfferEntryNo,
      serverDate: getTodayIsoDate(),
    });
  } catch (err) {
    next(err);
  }
});

mastersRouter.get('/finish-sales-invoice-context', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({
      ...snapshot,
      nextEntryNo: snapshot.nextInvoiceEntryNo,
      serverDate: getTodayIsoDate(),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// STATES
// ---------------------------------------------------------------------------

mastersRouter.get('/states', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.states });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/states', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'State Name is required.' });
      return;
    }

    const created = await prisma.stateMaster.create({
      data: {
        companyId: ctx.companyId,
        name,
        country: cleanOptionalString(body.country)?.toUpperCase() ?? 'INDIA',
        gstStateCode: cleanOptionalString(body.gstStateCode)?.toUpperCase() ?? null,
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'State');
  }
});

mastersRouter.put('/states/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'State Name is required.' });
      return;
    }

    const existing = await prisma.stateMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'State not found.' });
      return;
    }

    const updated = await prisma.stateMaster.update({
      where: { id },
      data: {
        name,
        country: cleanOptionalString(body.country)?.toUpperCase() ?? 'INDIA',
        gstStateCode: cleanOptionalString(body.gstStateCode)?.toUpperCase() ?? null,
      },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'State');
  }
});

mastersRouter.delete('/states/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.stateMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'State not found.' });
      return;
    }
    await prisma.stateMaster.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'State');
  }
});

async function ensureCategoryExists(companyId: string, categoryName: string | null): Promise<string | null> {
  if (!categoryName) return null;
  const cat = await prisma.categoryMaster.upsert({
    where: { companyId_name: { companyId, name: categoryName } },
    update: {},
    create: { companyId, name: categoryName },
  });
  return cat.id;
}

// ---------------------------------------------------------------------------
// BANKS
// ---------------------------------------------------------------------------

mastersRouter.get('/banks', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.banks });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/banks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Bank Name is required.' });
      return;
    }

    const created = await prisma.bankMaster.create({
      data: {
        companyId: ctx.companyId,
        name,
        branch: cleanOptionalString(body.branch)?.toUpperCase() ?? null,
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Bank');
  }
});

mastersRouter.put('/banks/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Bank Name is required.' });
      return;
    }

    const existing = await prisma.bankMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Bank not found.' });
      return;
    }

    const updated = await prisma.bankMaster.update({
      where: { id },
      data: {
        name,
        branch: cleanOptionalString(body.branch)?.toUpperCase() ?? null,
      },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Bank');
  }
});

mastersRouter.delete('/banks/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.bankMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Bank not found.' });
      return;
    }
    await prisma.bankMaster.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Bank');
  }
});

// ---------------------------------------------------------------------------
// CATEGORIES (Group Name / Category Master)
// ---------------------------------------------------------------------------

mastersRouter.get('/categories', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.categories });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/categories', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Category Name is required.' });
      return;
    }

    const created = await prisma.categoryMaster.create({
      data: {
        companyId: ctx.companyId,
        name,
        description: cleanOptionalString(body.description),
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Category');
  }
});

mastersRouter.put('/categories/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Category Name is required.' });
      return;
    }

    const existing = await prisma.categoryMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }

    const updated = await prisma.categoryMaster.update({
      where: { id },
      data: {
        name,
        description: cleanOptionalString(body.description),
      },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Category');
  }
});

mastersRouter.delete('/categories/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.categoryMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    await prisma.categoryMaster.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Category');
  }
});

// ---------------------------------------------------------------------------
// CUTS
// ---------------------------------------------------------------------------

const ALLOWED_CUT_UNITS = new Set(['MTR', 'METER', 'PCS', 'PIECE', 'KGS', 'KG']);
const ALLOWED_CUT_TYPES = new Set(['LUMP', 'THAN', 'T/L', 'FENT', 'PCS', 'SAMPLE']);

mastersRouter.get('/cuts', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.cuts });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/cuts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const unit = typeof body.unit === 'string' ? body.unit.trim().toUpperCase() : '';
    const cutType = typeof body.cutType === 'string' ? body.cutType.trim().toUpperCase() : '';

    if (!name) {
      res.status(400).json({ error: 'Cut Name is compulsory.' });
      return;
    }
    if (!unit || !ALLOWED_CUT_UNITS.has(unit)) {
      res.status(400).json({ error: 'Unit is compulsory (Mtr, Pcs, or Kgs).' });
      return;
    }
    if (!cutType || !ALLOWED_CUT_TYPES.has(cutType)) {
      res.status(400).json({ error: 'Cut Type is compulsory (Lump, Than, T/L, Fent, Pcs, or Sample).' });
      return;
    }

    let categoryId = cleanOptionalString(body.categoryId);
    let categoryName = cleanOptionalString(body.categoryName)?.toUpperCase() ?? null;
    if (categoryId) {
      const cat = await prisma.categoryMaster.findFirst({ where: { id: categoryId, companyId: ctx.companyId } });
      if (cat) categoryName = cat.name;
      else categoryId = null;
    } else if (categoryName) {
      categoryId = await ensureCategoryExists(ctx.companyId, categoryName);
    }

    const created = await prisma.cutMaster.create({
      data: {
        companyId: ctx.companyId,
        name,
        categoryId,
        categoryName,
        unit,
        cutType,
        orderNo: parseIntSafe(body.orderNo, 0),
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Cut');
  }
});

mastersRouter.put('/cuts/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const unit = typeof body.unit === 'string' ? body.unit.trim().toUpperCase() : '';
    const cutType = typeof body.cutType === 'string' ? body.cutType.trim().toUpperCase() : '';

    if (!name) {
      res.status(400).json({ error: 'Cut Name is compulsory.' });
      return;
    }
    if (!unit || !ALLOWED_CUT_UNITS.has(unit)) {
      res.status(400).json({ error: 'Unit is compulsory (Mtr, Pcs, or Kgs).' });
      return;
    }
    if (!cutType || !ALLOWED_CUT_TYPES.has(cutType)) {
      res.status(400).json({ error: 'Cut Type is compulsory (Lump, Than, T/L, Fent, Pcs, or Sample).' });
      return;
    }

    const existing = await prisma.cutMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Cut not found.' });
      return;
    }

    let categoryId = cleanOptionalString(body.categoryId);
    let categoryName = cleanOptionalString(body.categoryName)?.toUpperCase() ?? null;
    if (categoryId) {
      const cat = await prisma.categoryMaster.findFirst({ where: { id: categoryId, companyId: ctx.companyId } });
      if (cat) categoryName = cat.name;
      else categoryId = null;
    } else if (categoryName) {
      categoryId = await ensureCategoryExists(ctx.companyId, categoryName);
    }

    const updated = await prisma.cutMaster.update({
      where: { id },
      data: {
        name,
        categoryId,
        categoryName,
        unit,
        cutType,
        orderNo: parseIntSafe(body.orderNo, 0),
      },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Cut');
  }
});

mastersRouter.delete('/cuts/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.cutMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Cut not found.' });
      return;
    }
    await prisma.cutMaster.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Cut');
  }
});

// ---------------------------------------------------------------------------
// CITIES
// ---------------------------------------------------------------------------

mastersRouter.get('/cities', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.cities, records: snapshot.citiesList });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/cities', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const stateIdInput = cleanOptionalString(body.stateId);
    const stateNameInput = cleanOptionalString(body.state)?.toUpperCase() ?? '';

    if (!name) {
      res.status(400).json({ error: 'City Name is compulsory.' });
      return;
    }

    let resolvedStateId = stateIdInput;
    let resolvedStateName = stateNameInput;
    if (resolvedStateId) {
      const st = await prisma.stateMaster.findFirst({ where: { id: resolvedStateId, companyId: ctx.companyId } });
      if (st) {
        resolvedStateName = st.name;
      } else {
        resolvedStateId = null;
      }
    } else if (resolvedStateName) {
      const st = await prisma.stateMaster.upsert({
        where: { companyId_name: { companyId: ctx.companyId, name: resolvedStateName } },
        update: {},
        create: { companyId: ctx.companyId, name: resolvedStateName, country: 'INDIA' },
      });
      resolvedStateId = st.id;
    }

    if (!resolvedStateName) {
      res.status(400).json({ error: 'State Name is compulsory in City Master.' });
      return;
    }

    const created = await prisma.city.create({
      data: {
        companyId: ctx.companyId,
        name,
        state: resolvedStateName,
        stateId: resolvedStateId,
        stdCode: cleanOptionalString(body.stdCode),
        pincode: cleanOptionalString(body.pincode),
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'City');
  }
});

mastersRouter.put('/cities/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const stateIdInput = cleanOptionalString(body.stateId);
    const stateNameInput = cleanOptionalString(body.state)?.toUpperCase() ?? '';

    if (!name) {
      res.status(400).json({ error: 'City Name is compulsory.' });
      return;
    }

    const existing = await prisma.city.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'City not found.' });
      return;
    }

    let resolvedStateId = stateIdInput;
    let resolvedStateName = stateNameInput;
    if (resolvedStateId) {
      const st = await prisma.stateMaster.findFirst({ where: { id: resolvedStateId, companyId: ctx.companyId } });
      if (st) {
        resolvedStateName = st.name;
      } else {
        resolvedStateId = null;
      }
    } else if (resolvedStateName) {
      const st = await prisma.stateMaster.upsert({
        where: { companyId_name: { companyId: ctx.companyId, name: resolvedStateName } },
        update: {},
        create: { companyId: ctx.companyId, name: resolvedStateName, country: 'INDIA' },
      });
      resolvedStateId = st.id;
    }

    if (!resolvedStateName) {
      res.status(400).json({ error: 'State Name is compulsory in City Master.' });
      return;
    }

    const updated = await prisma.city.update({
      where: { id },
      data: {
        name,
        state: resolvedStateName,
        stateId: resolvedStateId,
        stdCode: cleanOptionalString(body.stdCode),
        pincode: cleanOptionalString(body.pincode),
      },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'City');
  }
});

mastersRouter.delete('/cities/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.city.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'City not found.' });
      return;
    }
    await prisma.city.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'City');
  }
});

// ---------------------------------------------------------------------------
// PARTIES
// ---------------------------------------------------------------------------

mastersRouter.get('/parties', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.parties });
  } catch (err) {
    next(err);
  }
});

function buildPartyData(body: Record<string, unknown>, name: string, city: string) {
  const sideDays = parseIntSafe(body.sideDays ?? body.creditDays, 0);
  return {
    code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
    name,
    chqPrintName: cleanOptionalString(body.chqPrintName)?.toUpperCase() ?? null,
    mergeCompany: cleanOptionalString(body.mergeCompany)?.toUpperCase() ?? null,
    city,
    address: cleanOptionalString(body.address),
    address2: cleanOptionalString(body.address2),
    address3: cleanOptionalString(body.address3),
    state: cleanOptionalString(body.state)?.toUpperCase() ?? null,
    gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
    pan: cleanOptionalString(body.pan)?.toUpperCase() ?? null,
    aadharNo: cleanOptionalString(body.aadharNo),
    phone: cleanOptionalString(body.phone),
    mobile1: cleanOptionalString(body.mobile1),
    mobile2: cleanOptionalString(body.mobile2),
    email: cleanOptionalString(body.email),
    creditDays: parseIntSafe(body.creditDays ?? body.sideDays, sideDays),
    sideDays,
    daysLimit: parseIntSafe(body.daysLimit, 0),
    defaultTransportId: cleanOptionalString(body.defaultTransportId),
    defaultAgentId: cleanOptionalString(body.defaultAgentId),
    detailInfo: parseBool(body.detailInfo, false),
    contactPerson: cleanOptionalString(body.contactPerson),
    cpMobileNo: cleanOptionalString(body.cpMobileNo),
    bankName: cleanOptionalString(body.bankName)?.toUpperCase() ?? null,
    bankAcNo: cleanOptionalString(body.bankAcNo),
    ifscCode: cleanOptionalString(body.ifscCode)?.toUpperCase() ?? null,
    commPercent: parseNum(body.commPercent, 0),
    interestPercent: parseNum(body.interestPercent, 0),
    postage: parseNum(body.postage, 0),
    adhatPercent: parseNum(body.adhatPercent, 0),
    drLimit: parseNum(body.drLimit, 0),
    remark: cleanOptionalString(body.remark),
    terms1: cleanOptionalString(body.terms1),
    terms2: cleanOptionalString(body.terms2),
    terms3: cleanOptionalString(body.terms3),
    terms4: cleanOptionalString(body.terms4),
    mobileApp: parseBool(body.mobileApp, false),
    openingBalance: parseNum(body.openingBalance, 0),
    openingBalanceType: parseBalanceType(body.openingBalanceType, 'DR'),
  };
}

mastersRouter.post('/parties', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const city = cleanOptionalString(body.city)?.toUpperCase() ?? '';
    const defaultAgentId = cleanOptionalString(body.defaultAgentId);
    const defaultTransportId = cleanOptionalString(body.defaultTransportId);

    if (!name) {
      res.status(400).json({ error: 'Party Name is required.' });
      return;
    }
    if (!city) {
      res.status(400).json({ error: 'City is compulsory in Party Master.' });
      return;
    }
    if (!defaultAgentId) {
      res.status(400).json({ error: 'Agent Name is compulsory in Party Master.' });
      return;
    }
    if (!defaultTransportId) {
      res.status(400).json({ error: 'Transport is compulsory in Party Master.' });
      return;
    }

    await ensureCityExists(ctx.companyId, city);

    const created = await prisma.party.create({
      data: {
        companyId: ctx.companyId,
        ...buildPartyData(body, name, city),
      },
    });

    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Party');
  }
});

mastersRouter.put('/parties/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const city = cleanOptionalString(body.city)?.toUpperCase() ?? '';
    const defaultAgentId = cleanOptionalString(body.defaultAgentId);
    const defaultTransportId = cleanOptionalString(body.defaultTransportId);

    if (!name) {
      res.status(400).json({ error: 'Party Name is required.' });
      return;
    }
    if (!city) {
      res.status(400).json({ error: 'City is compulsory in Party Master.' });
      return;
    }
    if (!defaultAgentId) {
      res.status(400).json({ error: 'Agent Name is compulsory in Party Master.' });
      return;
    }
    if (!defaultTransportId) {
      res.status(400).json({ error: 'Transport is compulsory in Party Master.' });
      return;
    }

    const existing = await prisma.party.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Party not found.' });
      return;
    }

    await ensureCityExists(ctx.companyId, city);

    const updated = await prisma.party.update({
      where: { id },
      data: buildPartyData(body, name, city),
    });

    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Party');
  }
});

mastersRouter.delete('/parties/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.party.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Party not found.' });
      return;
    }
    await prisma.party.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Party');
  }
});

// ---------------------------------------------------------------------------
// SUPPLIERS
// ---------------------------------------------------------------------------

mastersRouter.get('/suppliers', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.suppliers });
  } catch (err) {
    next(err);
  }
});

function buildSupplierData(body: Record<string, unknown>, name: string, city: string) {
  return {
    code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
    name,
    chqPrintName: cleanOptionalString(body.chqPrintName)?.toUpperCase() ?? null,
    mergeCompany: cleanOptionalString(body.mergeCompany)?.toUpperCase() ?? null,
    city,
    address: cleanOptionalString(body.address),
    address2: cleanOptionalString(body.address2),
    address3: cleanOptionalString(body.address3),
    state: cleanOptionalString(body.state)?.toUpperCase() ?? null,
    gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
    pan: cleanOptionalString(body.pan)?.toUpperCase() ?? null,
    aadharNo: cleanOptionalString(body.aadharNo),
    phone: cleanOptionalString(body.phone),
    mobile1: cleanOptionalString(body.mobile1),
    mobile2: cleanOptionalString(body.mobile2),
    email: cleanOptionalString(body.email),
    defaultSuppAgentId: cleanOptionalString(body.defaultSuppAgentId),
    defaultTransportId: cleanOptionalString(body.defaultTransportId),
    detailInfo: parseBool(body.detailInfo, false),
    contactPerson: cleanOptionalString(body.contactPerson),
    cpMobileNo: cleanOptionalString(body.cpMobileNo),
    bankName: cleanOptionalString(body.bankName)?.toUpperCase() ?? null,
    bankAcNo: cleanOptionalString(body.bankAcNo),
    ifscCode: cleanOptionalString(body.ifscCode)?.toUpperCase() ?? null,
    commPercent: parseNum(body.commPercent, 0),
    interestPercent: parseNum(body.interestPercent, 0),
    sideDays: parseIntSafe(body.sideDays, 0),
    drLimit: parseNum(body.drLimit, 0),
    remark: cleanOptionalString(body.remark),
  };
}

mastersRouter.post('/suppliers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const city = cleanOptionalString(body.city)?.toUpperCase() ?? '';
    const defaultSuppAgentId = cleanOptionalString(body.defaultSuppAgentId);
    const defaultTransportId = cleanOptionalString(body.defaultTransportId);

    if (!name) {
      res.status(400).json({ error: 'Supplier Name is required.' });
      return;
    }
    if (!city) {
      res.status(400).json({ error: 'City is compulsory in Supplier Master.' });
      return;
    }
    if (!defaultSuppAgentId) {
      res.status(400).json({ error: 'Agent is compulsory in Supplier Master.' });
      return;
    }
    if (!defaultTransportId) {
      res.status(400).json({ error: 'Transport is compulsory in Supplier Master.' });
      return;
    }

    await ensureCityExists(ctx.companyId, city);

    const created = await prisma.supplier.create({
      data: {
        companyId: ctx.companyId,
        ...buildSupplierData(body, name, city),
      },
    });

    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Supplier');
  }
});

mastersRouter.put('/suppliers/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const city = cleanOptionalString(body.city)?.toUpperCase() ?? '';
    const defaultSuppAgentId = cleanOptionalString(body.defaultSuppAgentId);
    const defaultTransportId = cleanOptionalString(body.defaultTransportId);

    if (!name) {
      res.status(400).json({ error: 'Supplier Name is required.' });
      return;
    }
    if (!city) {
      res.status(400).json({ error: 'City is compulsory in Supplier Master.' });
      return;
    }
    if (!defaultSuppAgentId) {
      res.status(400).json({ error: 'Agent is compulsory in Supplier Master.' });
      return;
    }
    if (!defaultTransportId) {
      res.status(400).json({ error: 'Transport is compulsory in Supplier Master.' });
      return;
    }

    const existing = await prisma.supplier.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }

    await ensureCityExists(ctx.companyId, city);

    const updated = await prisma.supplier.update({
      where: { id },
      data: buildSupplierData(body, name, city),
    });

    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Supplier');
  }
});

mastersRouter.delete('/suppliers/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.supplier.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }
    await prisma.supplier.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Supplier');
  }
});

// ---------------------------------------------------------------------------
// ITEMS
// ---------------------------------------------------------------------------

function normalizeCategory(val: unknown): ItemCategory {
  const upper = typeof val === 'string' ? val.trim().toUpperCase() : 'FINISH';
  if (upper.includes('YARN')) return 'YARN';
  if (upper.includes('GREY')) return 'GREY';
  return 'FINISH';
}

function buildItemData(body: Record<string, unknown>, name: string, groupName: string, millName: string) {
  const lumpRate = parseNum(body.lumpRate, 0);
  const rightCutRate = parseNum(body.rightCutRate, 0);
  const saffariRate = parseNum(body.saffariRate, 0);
  const thanRate = parseNum(body.thanRate, 0);
  const tlRate = parseNum(body.tlRate, 0);
  const greyRate = parseNum(body.greyRate, 0);
  const explicitDefaultRate = parseNum(body.defaultRate, 0);
  const defaultRate =
    explicitDefaultRate > 0
      ? explicitDefaultRate
      : rightCutRate || lumpRate || thanRate || saffariRate || tlRate || greyRate || 0;

  return {
    code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
    name,
    groupName,
    category: normalizeCategory(body.category ?? groupName),
    hsnCode: cleanOptionalString(body.hsnCode),
    width: cleanOptionalString(body.width),
    lumpRate,
    rightCutRate,
    saffariRate,
    thanRate,
    tlRate,
    greyRate,
    weightPerMtr: parseNullableNum(body.weightPerMtr),
    wtVariance: parseNullableNum(body.wtVariance),
    minShrinkPercent: parseNullableNum(body.minShrinkPercent),
    maxShrinkPercent: parseNullableNum(body.maxShrinkPercent),
    yarnWastePercent: parseNullableNum(body.yarnWastePercent),
    pick: cleanOptionalString(body.pick),
    millName,
    imageData: typeof body.imageData === 'string' && body.imageData.trim() ? body.imageData.trim() : null,
    defaultCut: parseNullableNum(body.defaultCut),
    defaultRate,
    defaultRateOn: cleanOptionalString(body.defaultRateOn)?.toUpperCase() ?? 'MTR',
    gstPercent: parseNum(body.gstPercent, 5),
    description: cleanOptionalString(body.description),
  };
}

mastersRouter.get('/items', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.items });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/items', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const groupName = cleanOptionalString(body.groupName ?? body.category)?.toUpperCase() ?? '';
    const millName = cleanOptionalString(body.millName)?.toUpperCase() ?? '';

    if (!name) {
      res.status(400).json({ error: 'Item Name is required.' });
      return;
    }
    if (!groupName) {
      res.status(400).json({ error: 'Group Name is compulsory in Item Master.' });
      return;
    }
    if (!millName) {
      res.status(400).json({ error: 'Mill Name is compulsory in Item Master.' });
      return;
    }

    await ensureMillExists(ctx.companyId, millName);
    await ensureCategoryExists(ctx.companyId, groupName);

    const created = await prisma.item.create({
      data: {
        companyId: ctx.companyId,
        ...buildItemData(body, name, groupName, millName),
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Item');
  }
});

mastersRouter.put('/items/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const groupName = cleanOptionalString(body.groupName ?? body.category)?.toUpperCase() ?? '';
    const millName = cleanOptionalString(body.millName)?.toUpperCase() ?? '';

    if (!name) {
      res.status(400).json({ error: 'Item Name is required.' });
      return;
    }
    if (!groupName) {
      res.status(400).json({ error: 'Group Name is compulsory in Item Master.' });
      return;
    }
    if (!millName) {
      res.status(400).json({ error: 'Mill Name is compulsory in Item Master.' });
      return;
    }

    const existing = await prisma.item.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }

    await ensureMillExists(ctx.companyId, millName);
    await ensureCategoryExists(ctx.companyId, groupName);

    const updated = await prisma.item.update({
      where: { id },
      data: buildItemData(body, name, groupName, millName),
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Item');
  }
});

mastersRouter.delete('/items/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.item.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    await prisma.item.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Item');
  }
});

// ---------------------------------------------------------------------------
// UNITS (cm, m, mtr, pcs, kgs...)
// ---------------------------------------------------------------------------

mastersRouter.get('/units', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.units });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/units', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = req.body ?? {};
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : code;
    if (!code) {
      res.status(400).json({ error: 'Unit code is required (e.g. CM, M, MTR).' });
      return;
    }

    const created = await prisma.unitMaster.create({
      data: {
        companyId: ctx.companyId,
        code,
        name,
        description: cleanOptionalString(body.description),
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Unit');
  }
});

mastersRouter.put('/units/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = req.body ?? {};
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : code;
    if (!code) {
      res.status(400).json({ error: 'Unit code is required.' });
      return;
    }

    const existing = await prisma.unitMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Unit not found.' });
      return;
    }

    const updated = await prisma.unitMaster.update({
      where: { id },
      data: { code, name, description: cleanOptionalString(body.description) },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Unit');
  }
});

mastersRouter.delete('/units/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.unitMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Unit not found.' });
      return;
    }
    await prisma.unitMaster.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Unit');
  }
});

// ---------------------------------------------------------------------------
// TRANSPORTS
// ---------------------------------------------------------------------------

mastersRouter.get('/transports', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.transports });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/transports', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';

    if (!name) {
      res.status(400).json({ error: 'Transport Name is required.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    let stateId = cleanOptionalString(body.stateId);
    let state = cleanOptionalString(body.state)?.toUpperCase() ?? null;
    if (stateId) {
      const st = await prisma.stateMaster.findFirst({ where: { id: stateId, companyId: ctx.companyId } });
      if (st) state = st.name;
      else stateId = null;
    } else if (state) {
      const st = await prisma.stateMaster.upsert({
        where: { companyId_name: { companyId: ctx.companyId, name: state } },
        update: {},
        create: { companyId: ctx.companyId, name: state, country: 'INDIA' },
      });
      stateId = st.id;
    }

    const created = await prisma.transport.create({
      data: {
        companyId: ctx.companyId,
        name,
        address: cleanOptionalString(body.address),
        city,
        state,
        stateId,
        gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
        phone: cleanOptionalString(body.phone),
        mobileNo: cleanOptionalString(body.mobileNo),
        email: cleanOptionalString(body.email),
        lrPrefix: cleanOptionalString(body.lrPrefix)?.toUpperCase() ?? null,
      },
    });

    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Transport');
  }
});

mastersRouter.put('/transports/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Transport Name is required.' });
      return;
    }

    const existing = await prisma.transport.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Transport not found.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    let stateId = cleanOptionalString(body.stateId);
    let state = cleanOptionalString(body.state)?.toUpperCase() ?? null;
    if (stateId) {
      const st = await prisma.stateMaster.findFirst({ where: { id: stateId, companyId: ctx.companyId } });
      if (st) state = st.name;
      else stateId = null;
    } else if (state) {
      const st = await prisma.stateMaster.upsert({
        where: { companyId_name: { companyId: ctx.companyId, name: state } },
        update: {},
        create: { companyId: ctx.companyId, name: state, country: 'INDIA' },
      });
      stateId = st.id;
    }

    const updated = await prisma.transport.update({
      where: { id },
      data: {
        name,
        address: cleanOptionalString(body.address),
        city,
        state,
        stateId,
        gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
        phone: cleanOptionalString(body.phone),
        mobileNo: cleanOptionalString(body.mobileNo),
        email: cleanOptionalString(body.email),
        lrPrefix: cleanOptionalString(body.lrPrefix)?.toUpperCase() ?? null,
      },
    });

    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Transport');
  }
});

mastersRouter.delete('/transports/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.transport.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Transport not found.' });
      return;
    }
    await prisma.transport.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Transport');
  }
});

// ---------------------------------------------------------------------------
// BROKERS / AGENTS / SUB-AGENTS / SALESMEN
// ---------------------------------------------------------------------------

function normalizeBrokerRole(raw: unknown, agentFor?: string | null): BrokerRole {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (upper === 'AGENT' || upper === 'SUPP_AGENT' || upper === 'SUB_AGENT' || upper === 'SALESMAN') {
    return upper;
  }
  const af = (agentFor ?? '').toUpperCase();
  if (af.includes('SUPP') || af.includes('MILL')) return 'SUPP_AGENT';
  if (af.includes('SUB')) return 'SUB_AGENT';
  if (af.includes('SALES')) return 'SALESMAN';
  return 'AGENT';
}

mastersRouter.get('/brokers', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.brokers });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/brokers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const city = cleanOptionalString(body.city)?.toUpperCase() ?? '';
    const agentFor = cleanOptionalString(body.agentFor)?.toUpperCase() ?? '';
    const role = normalizeBrokerRole(body.role, agentFor);

    if (!name) {
      res.status(400).json({ error: 'Agent Name is required.' });
      return;
    }
    if (!city) {
      res.status(400).json({ error: 'City is compulsory in Agent Master.' });
      return;
    }
    if (!agentFor) {
      res.status(400).json({ error: 'Agent For is compulsory in Agent Master.' });
      return;
    }

    await ensureCityExists(ctx.companyId, city);

    const created = await prisma.broker.create({
      data: {
        companyId: ctx.companyId,
        name,
        role,
        agentFor,
        address: cleanOptionalString(body.address),
        address2: cleanOptionalString(body.address2),
        address3: cleanOptionalString(body.address3),
        commPercent: parseNum(body.commPercent, 0),
        city,
        phone: cleanOptionalString(body.phone),
        mobileNo: cleanOptionalString(body.mobileNo),
        gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
        pan: cleanOptionalString(body.pan)?.toUpperCase() ?? null,
        aadharNo: cleanOptionalString(body.aadharNo),
      },
    });

    invalidateWorkspaceCache();
    res.status(201).json({ item: { ...created, commPercent: Number(created.commPercent) } });
  } catch (err) {
    handlePrismaError(err, res, next, 'Agent');
  }
});

mastersRouter.put('/brokers/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const city = cleanOptionalString(body.city)?.toUpperCase() ?? '';
    const agentFor = cleanOptionalString(body.agentFor)?.toUpperCase() ?? '';
    const role = normalizeBrokerRole(body.role, agentFor);

    if (!name) {
      res.status(400).json({ error: 'Agent Name is required.' });
      return;
    }
    if (!city) {
      res.status(400).json({ error: 'City is compulsory in Agent Master.' });
      return;
    }
    if (!agentFor) {
      res.status(400).json({ error: 'Agent For is compulsory in Agent Master.' });
      return;
    }

    const existing = await prisma.broker.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Agent not found.' });
      return;
    }

    await ensureCityExists(ctx.companyId, city);

    const updated = await prisma.broker.update({
      where: { id },
      data: {
        name,
        role,
        agentFor,
        address: cleanOptionalString(body.address),
        address2: cleanOptionalString(body.address2),
        address3: cleanOptionalString(body.address3),
        commPercent: parseNum(body.commPercent, 0),
        city,
        phone: cleanOptionalString(body.phone),
        mobileNo: cleanOptionalString(body.mobileNo),
        gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
        pan: cleanOptionalString(body.pan)?.toUpperCase() ?? null,
        aadharNo: cleanOptionalString(body.aadharNo),
      },
    });

    invalidateWorkspaceCache();
    res.json({ item: { ...updated, commPercent: Number(updated.commPercent) } });
  } catch (err) {
    handlePrismaError(err, res, next, 'Agent');
  }
});

mastersRouter.delete('/brokers/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.broker.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Broker not found.' });
      return;
    }
    await prisma.broker.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Broker');
  }
});

// ---------------------------------------------------------------------------
// PAYMENT MODES
// ---------------------------------------------------------------------------

mastersRouter.get('/payment-modes', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.paymentModes });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/payment-modes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Payment mode name is required.' });
      return;
    }

    const created = await prisma.paymentModeMaster.create({
      data: {
        companyId: ctx.companyId,
        name,
        description: cleanOptionalString(body.description),
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Payment Mode');
  }
});

mastersRouter.put('/payment-modes/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Payment mode name is required.' });
      return;
    }
    const existing = await prisma.paymentModeMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Payment Mode not found.' });
      return;
    }
    const updated = await prisma.paymentModeMaster.update({
      where: { id },
      data: { name, description: cleanOptionalString(body.description) },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Payment Mode');
  }
});

mastersRouter.delete('/payment-modes/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.paymentModeMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Payment Mode not found.' });
      return;
    }
    await prisma.paymentModeMaster.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Payment Mode');
  }
});

// ---------------------------------------------------------------------------
// SAMPLE TYPES
// ---------------------------------------------------------------------------

mastersRouter.get('/sample-types', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.sampleTypes });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/sample-types', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Sample Type name is required.' });
      return;
    }

    const created = await prisma.sampleTypeMaster.create({
      data: {
        companyId: ctx.companyId,
        name,
        description: cleanOptionalString(body.description),
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Sample Type');
  }
});

mastersRouter.put('/sample-types/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Sample Type name is required.' });
      return;
    }
    const existing = await prisma.sampleTypeMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Sample Type not found.' });
      return;
    }
    const updated = await prisma.sampleTypeMaster.update({
      where: { id },
      data: { name, description: cleanOptionalString(body.description) },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Sample Type');
  }
});

mastersRouter.delete('/sample-types/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.sampleTypeMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Sample Type not found.' });
      return;
    }
    await prisma.sampleTypeMaster.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Sample Type');
  }
});

// ---------------------------------------------------------------------------
// SUNDRY MASTERS
// ---------------------------------------------------------------------------

function normalizeSundryDir(val: unknown): SundryDirection {
  return String(val ?? 'ADD').trim().toUpperCase() === 'LESS' ? 'LESS' : 'ADD';
}

function normalizeSundryCalcBy(val: unknown): SundryCalcBy {
  return String(val ?? 'AMOUNT').trim().toUpperCase().startsWith('PER') ? 'PER' : 'AMOUNT';
}

function normalizeSundryCalcOn(val: unknown): SundryCalcOn {
  const upper = String(val ?? 'MANUAL').trim().toUpperCase().replace(/\s+/g, '_');
  if (upper === 'GROSS_VALUE') return 'GROSS_VALUE';
  if (upper === 'NET_VALUE') return 'NET_VALUE';
  return 'MANUAL';
}

mastersRouter.get('/sundries', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.sundryMasters });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/sundries', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Sundry name is required.' });
      return;
    }

    const created = await prisma.sundryMaster.create({
      data: {
        companyId: ctx.companyId,
        name,
        addLess: normalizeSundryDir(body.addLess),
        calcBy: normalizeSundryCalcBy(body.calcBy),
        calcOn: normalizeSundryCalcOn(body.calcOn),
        defaultRateOrAmt: parseNum(body.defaultRateOrAmt, 0),
        isDefault: Boolean(body.isDefault),
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({
      item: { ...created, defaultRateOrAmt: Number(created.defaultRateOrAmt) },
    });
  } catch (err) {
    handlePrismaError(err, res, next, 'Sundry');
  }
});

mastersRouter.put('/sundries/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Sundry name is required.' });
      return;
    }

    const existing = await prisma.sundryMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Sundry not found.' });
      return;
    }

    const updated = await prisma.sundryMaster.update({
      where: { id },
      data: {
        name,
        addLess: normalizeSundryDir(body.addLess),
        calcBy: normalizeSundryCalcBy(body.calcBy),
        calcOn: normalizeSundryCalcOn(body.calcOn),
        defaultRateOrAmt: parseNum(body.defaultRateOrAmt, 0),
        isDefault: Boolean(body.isDefault),
      },
    });
    invalidateWorkspaceCache();
    res.json({
      item: { ...updated, defaultRateOrAmt: Number(updated.defaultRateOrAmt) },
    });
  } catch (err) {
    handlePrismaError(err, res, next, 'Sundry');
  }
});

mastersRouter.delete('/sundries/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.sundryMaster.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Sundry not found.' });
      return;
    }
    await prisma.sundryMaster.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Sundry');
  }
});

// ---------------------------------------------------------------------------
// NARRATIONS / TERMS & CONDITIONS
// ---------------------------------------------------------------------------

mastersRouter.get('/narrations', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ items: snapshot.narrations });
  } catch (err) {
    next(err);
  }
});

mastersRouter.post('/narrations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim().toUpperCase() : '';
    const textBody = typeof body.body === 'string' && body.body.trim() ? body.body.trim() : title;
    if (!title) {
      res.status(400).json({ error: 'Title is required.' });
      return;
    }

    const created = await prisma.narration.create({
      data: {
        companyId: ctx.companyId,
        title,
        body: textBody,
        moduleHint: cleanOptionalString(body.moduleHint)?.toUpperCase() ?? null,
      },
    });
    invalidateWorkspaceCache();
    res.status(201).json({ item: created });
  } catch (err) {
    handlePrismaError(err, res, next, 'Narration / Term');
  }
});

mastersRouter.put('/narrations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim().toUpperCase() : '';
    const textBody = typeof body.body === 'string' && body.body.trim() ? body.body.trim() : title;
    if (!title) {
      res.status(400).json({ error: 'Title is required.' });
      return;
    }

    const existing = await prisma.narration.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Narration / Term not found.' });
      return;
    }

    const updated = await prisma.narration.update({
      where: { id },
      data: {
        title,
        body: textBody,
        moduleHint: cleanOptionalString(body.moduleHint)?.toUpperCase() ?? null,
      },
    });
    invalidateWorkspaceCache();
    res.json({ item: updated });
  } catch (err) {
    handlePrismaError(err, res, next, 'Narration / Term');
  }
});

mastersRouter.delete('/narrations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const existing = await prisma.narration.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Narration / Term not found.' });
      return;
    }
    await prisma.narration.delete({ where: { id } });
    invalidateWorkspaceCache();
    res.json({ deleted: true });
  } catch (err) {
    handlePrismaError(err, res, next, 'Narration / Term');
  }
});
