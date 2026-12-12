import {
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'City name is required.' });
      return;
    }

    const created = await prisma.city.create({
      data: {
        companyId: ctx.companyId,
        name,
        state: cleanOptionalString(body.state)?.toUpperCase() ?? null,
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'City name is required.' });
      return;
    }

    const existing = await prisma.city.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'City not found.' });
      return;
    }

    const updated = await prisma.city.update({
      where: { id },
      data: {
        name,
        state: cleanOptionalString(body.state)?.toUpperCase() ?? null,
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

mastersRouter.post('/parties', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';

    if (!name) {
      res.status(400).json({ error: 'Party name is required.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    const creditDays =
      body.creditDays !== undefined && body.creditDays !== ''
        ? Math.max(0, Number.parseInt(String(body.creditDays), 10) || 0)
        : 0;

    const created = await prisma.party.create({
      data: {
        companyId: ctx.companyId,
        code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
        name,
        city,
        address: cleanOptionalString(body.address),
        state: cleanOptionalString(body.state)?.toUpperCase() ?? null,
        gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
        pan: cleanOptionalString(body.pan)?.toUpperCase() ?? null,
        phone: cleanOptionalString(body.phone),
        email: cleanOptionalString(body.email),
        creditDays,
        defaultTransportId: cleanOptionalString(body.defaultTransportId),
        defaultAgentId: cleanOptionalString(body.defaultAgentId),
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Party name is required.' });
      return;
    }

    const existing = await prisma.party.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Party not found.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    const creditDays =
      body.creditDays !== undefined && body.creditDays !== ''
        ? Math.max(0, Number.parseInt(String(body.creditDays), 10) || 0)
        : 0;

    const updated = await prisma.party.update({
      where: { id },
      data: {
        code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
        name,
        city,
        address: cleanOptionalString(body.address),
        state: cleanOptionalString(body.state)?.toUpperCase() ?? null,
        gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
        pan: cleanOptionalString(body.pan)?.toUpperCase() ?? null,
        phone: cleanOptionalString(body.phone),
        email: cleanOptionalString(body.email),
        creditDays,
        defaultTransportId: cleanOptionalString(body.defaultTransportId),
        defaultAgentId: cleanOptionalString(body.defaultAgentId),
      },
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

mastersRouter.post('/suppliers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';

    if (!name) {
      res.status(400).json({ error: 'Supplier name is required.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    const created = await prisma.supplier.create({
      data: {
        companyId: ctx.companyId,
        code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
        name,
        city,
        address: cleanOptionalString(body.address),
        state: cleanOptionalString(body.state)?.toUpperCase() ?? null,
        gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
        pan: cleanOptionalString(body.pan)?.toUpperCase() ?? null,
        phone: cleanOptionalString(body.phone),
        email: cleanOptionalString(body.email),
        defaultSuppAgentId: cleanOptionalString(body.defaultSuppAgentId),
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Supplier name is required.' });
      return;
    }

    const existing = await prisma.supplier.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    const updated = await prisma.supplier.update({
      where: { id },
      data: {
        code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
        name,
        city,
        address: cleanOptionalString(body.address),
        state: cleanOptionalString(body.state)?.toUpperCase() ?? null,
        gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
        pan: cleanOptionalString(body.pan)?.toUpperCase() ?? null,
        phone: cleanOptionalString(body.phone),
        email: cleanOptionalString(body.email),
        defaultSuppAgentId: cleanOptionalString(body.defaultSuppAgentId),
      },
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
  if (upper === 'YARN' || upper === 'GREY') return upper;
  return 'FINISH';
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Item name is required.' });
      return;
    }

    const defaultRateOn =
      cleanOptionalString(body.defaultRateOn)?.toUpperCase() ?? 'MTR';

    const created = await prisma.item.create({
      data: {
        companyId: ctx.companyId,
        code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
        name,
        category: normalizeCategory(body.category),
        hsnCode: cleanOptionalString(body.hsnCode),
        defaultCut: parseNullableNum(body.defaultCut),
        defaultRate: parseNum(body.defaultRate, 0),
        defaultRateOn,
        gstPercent: parseNum(body.gstPercent, 5),
        description: cleanOptionalString(body.description),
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Item name is required.' });
      return;
    }

    const existing = await prisma.item.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }

    const updated = await prisma.item.update({
      where: { id },
      data: {
        code: cleanOptionalString(body.code)?.toUpperCase() ?? null,
        name,
        category: normalizeCategory(body.category),
        hsnCode: cleanOptionalString(body.hsnCode),
        defaultCut: parseNullableNum(body.defaultCut),
        defaultRate: parseNum(body.defaultRate, 0),
        defaultRateOn: cleanOptionalString(body.defaultRateOn)?.toUpperCase() ?? 'MTR',
        gstPercent: parseNum(body.gstPercent, 5),
        description: cleanOptionalString(body.description),
      },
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';

    if (!name) {
      res.status(400).json({ error: 'Transport name is required.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    const created = await prisma.transport.create({
      data: {
        companyId: ctx.companyId,
        name,
        city,
        phone: cleanOptionalString(body.phone),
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    if (!name) {
      res.status(400).json({ error: 'Transport name is required.' });
      return;
    }

    const existing = await prisma.transport.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Transport not found.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    const updated = await prisma.transport.update({
      where: { id },
      data: {
        name,
        city,
        phone: cleanOptionalString(body.phone),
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

function normalizeBrokerRole(raw: unknown): BrokerRole {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : 'AGENT';
  if (upper === 'SUPP_AGENT' || upper === 'SUB_AGENT' || upper === 'SALESMAN') return upper;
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
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const role = normalizeBrokerRole(body.role);

    if (!name) {
      res.status(400).json({ error: 'Broker / Agent name is required.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    const created = await prisma.broker.create({
      data: {
        companyId: ctx.companyId,
        name,
        role,
        commPercent: parseNum(body.commPercent, 0),
        city,
        phone: cleanOptionalString(body.phone),
      },
    });

    invalidateWorkspaceCache();
    res.status(201).json({ item: { ...created, commPercent: Number(created.commPercent) } });
  } catch (err) {
    handlePrismaError(err, res, next, 'Broker');
  }
});

mastersRouter.put('/brokers/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
    const role = normalizeBrokerRole(body.role);
    if (!name) {
      res.status(400).json({ error: 'Broker / Agent name is required.' });
      return;
    }

    const existing = await prisma.broker.findFirst({ where: { id, companyId: ctx.companyId } });
    if (!existing) {
      res.status(404).json({ error: 'Broker not found.' });
      return;
    }

    const city = cleanOptionalString(body.city)?.toUpperCase() ?? null;
    await ensureCityExists(ctx.companyId, city);

    const updated = await prisma.broker.update({
      where: { id },
      data: {
        name,
        role,
        commPercent: parseNum(body.commPercent, 0),
        city,
        phone: cleanOptionalString(body.phone),
      },
    });

    invalidateWorkspaceCache();
    res.json({ item: { ...updated, commPercent: Number(updated.commPercent) } });
  } catch (err) {
    handlePrismaError(err, res, next, 'Broker');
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
