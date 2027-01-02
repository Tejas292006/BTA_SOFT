import { NextFunction, Request, Response, Router } from 'express';
import {
  getActiveContext,
  getNextFinishOfferEntryNo,
  getTodayIsoDate,
  getWorkspaceSnapshot,
  invalidateWorkspaceCache,
  parseOfferDate,
} from '../lib/companyContext.js';
import {
  cleanStr,
  resolveBrokerId,
  resolveTransportId,
  toNullableNumber,
  toNumber,
  toUnitType,
} from '../lib/masterResolvers.js';
import { computeOfferItemBalance, recomputeOfferStatuses } from '../lib/offerStatus.js';
import { prisma } from '../lib/prisma.js';

export const finishOffersRouter = Router();

const OFFER_INCLUDE = {
  party: { select: { id: true, name: true, city: true } },
  supplier: { select: { id: true, name: true, city: true } },
  transport: { select: { id: true, name: true, city: true } },
  agent: { select: { id: true, name: true, role: true } },
  suppAgent: { select: { id: true, name: true, role: true } },
  subAgent: { select: { id: true, name: true, role: true } },
  salesMan: { select: { id: true, name: true, role: true } },
  items: { orderBy: { sno: 'asc' as const } },
  terms: { orderBy: { lineNo: 'asc' as const } },
};

function paramStr(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

// Shared cleanStr / number / master resolvers imported from ../lib/masterResolvers.js

interface NormalizedItemInput {
  sno: number;
  itemId: string | null;
  itemName: string;
  categoryName: string | null;
  cut: number | null;
  cutName: string | null;
  shadeDet: string | null;
  pcs: number;
  quantity: number;
  kgs: number;
  qtyType: string;
  rate: number;
  rateOn: string;
  amount: number;
  cancelQty: number;
  remark: string | null;
  isCleared: boolean;
}

function getRateBaseQty(rateOn: string, pcs: number, meters: number, kgs: number): number {
  const upper = rateOn.trim().toUpperCase();
  if (upper === 'PCS' || upper === 'PIECE') return pcs;
  if (upper === 'KG' || upper === 'KGS') return kgs;
  return meters;
}

async function normalizeOfferItems(
  companyId: string,
  rawItems: unknown,
): Promise<{ items: NormalizedItemInput[]; totalPcs: number; totalQuantity: number }> {
  if (!Array.isArray(rawItems)) {
    return { items: [], totalPcs: 0, totalQuantity: 0 };
  }

  const validRows = rawItems.filter(
    (r): r is Record<string, unknown> =>
      Boolean(r && typeof r === 'object' && typeof (r as Record<string, unknown>).itemName === 'string' && ((r as Record<string, unknown>).itemName as string).trim() !== ''),
  );

  const uniqueNames = Array.from(new Set(validRows.map((r) => String(r.itemName).trim())));
  const matchedItems =
    uniqueNames.length > 0
      ? await prisma.item.findMany({
          where: {
            companyId,
            OR: uniqueNames.map((name) => ({ name: { equals: name, mode: 'insensitive' as const } })),
          },
          select: { id: true, name: true, groupName: true },
        })
      : [];
  const itemByLowerName = new Map(matchedItems.map((m) => [m.name.toLowerCase(), m]));

  const items: NormalizedItemInput[] = [];
  let totalPcs = 0;
  let totalQuantity = 0;

  for (let i = 0; i < validRows.length; i += 1) {
    const row = validRows[i];
    const itemName = String(row.itemName).trim();
    const matched = itemByLowerName.get(itemName.toLowerCase());

    const cutRaw = cleanStr(row.cutName ?? row.cut);
    const parsedCut = toNullableNumber(cutRaw);
    const pcs = toNumber(row.pcs, 0);
    const quantity = toNumber(row.quantity, 0);
    const kgs = toNumber(row.kgs, 0);
    const rate = toNumber(row.rate, 0);
    const rateOn = toUnitType(row.rateOn ?? row.qtyType ?? 'METER');
    const qtyType = toUnitType(row.qtyType ?? rateOn);
    const computedAmt =
      row.amount !== undefined && row.amount !== ''
        ? toNumber(row.amount, 0)
        : Number((getRateBaseQty(rateOn, pcs, quantity, kgs) * rate).toFixed(2));

    totalPcs += pcs;
    totalQuantity += quantity;

    const isCleared =
      typeof row.isCleared === 'boolean'
        ? row.isCleared
        : String(row.clear ?? 'NO').trim().toUpperCase() === 'YES';

    items.push({
      sno: i + 1,
      itemId: matched?.id ?? null,
      itemName,
      categoryName: cleanStr(row.categoryName)?.toUpperCase() ?? matched?.groupName ?? null,
      cut: parsedCut,
      cutName: cutRaw,
      shadeDet: cleanStr(row.shadeDet),
      pcs,
      quantity,
      kgs,
      qtyType,
      rate,
      rateOn,
      amount: computedAmt,
      cancelQty: toNumber(row.cancelQty, 0),
      remark: cleanStr(row.remark),
      isCleared,
    });
  }

  return { items, totalPcs, totalQuantity };
}

function normalizeTerms(rawTerms: unknown): Array<{ lineNo: number; remarkText: string }> {
  if (!Array.isArray(rawTerms)) return [];
  return rawTerms
    .map((t, index) => {
      const text =
        typeof t === 'string'
          ? t.trim()
          : t && typeof t === 'object' && typeof (t as Record<string, unknown>).remarkText === 'string'
          ? ((t as Record<string, unknown>).remarkText as string).trim()
          : '';
      return { lineNo: index + 1, remarkText: text };
    })
    .filter((t) => t.remarkText.length > 0);
}

finishOffersRouter.get('/', async (_req, res, next) => {
  try {
    const ctx = await getActiveContext();
    const items = await prisma.finishOffer.findMany({
      where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      orderBy: { entryNo: 'desc' },
      include: OFFER_INCLUDE,
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

finishOffersRouter.get('/next-entry-no', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ nextEntryNo: snapshot.nextOfferEntryNo, serverDate: getTodayIsoDate() });
  } catch (err) {
    next(err);
  }
});

/**
 * Lists pending (and completed) Finish Offer order items for a Party + Supplier pair,
 * computing ordered, billed, and remaining quantities dynamically from linked invoices.
 */
finishOffersRouter.get('/pending', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const partyId = cleanStr(req.query.partyId);
    const supplierId = cleanStr(req.query.supplierId);
    const excludeInvoiceId = cleanStr(req.query.excludeInvoiceId);

    if (!partyId || !supplierId) {
      res.json({ items: [], completedItems: [] });
      return;
    }

    const offers = await prisma.finishOffer.findMany({
      where: {
        companyId: ctx.companyId,
        financialYearId: ctx.financialYearId,
        partyId,
        supplierId,
        status: { not: 'CANCELLED' },
      },
      orderBy: [{ offerDate: 'asc' }, { entryNo: 'asc' }],
      include: {
        transport: { select: { id: true, name: true } },
        agent: { select: { id: true, name: true } },
        suppAgent: { select: { id: true, name: true } },
        subAgent: { select: { id: true, name: true } },
        salesMan: { select: { id: true, name: true } },
        items: {
          orderBy: { sno: 'asc' },
          include: {
            invoiceItems: {
              where: excludeInvoiceId ? { invoiceId: { not: excludeInvoiceId } } : undefined,
              select: {
                id: true,
                invoiceId: true,
                pcs: true,
                meters: true,
                kgs: true,
                bales: true,
              },
            },
          },
        },
      },
    });

    const pendingItems: Array<Record<string, unknown>> = [];
    const completedItems: Array<Record<string, unknown>> = [];

    for (const offer of offers) {
      for (const item of offer.items) {
        const bal = computeOfferItemBalance(item);
        const dto = {
          offerItemId: item.id,
          offerId: offer.id,
          offerEntryNo: offer.entryNo,
          offerNo: offer.offerNo ?? String(offer.entryNo),
          suppOfferNo: offer.suppOfferNo ?? '',
          offerDate: offer.offerDate.toISOString().slice(0, 10),
          caseIdNo: offer.caseIdNo ?? '',
          despatch: offer.despatch ?? '',
          transportId: offer.transportId ?? '',
          transportName: offer.transport?.name ?? '',
          agentId: offer.agentId ?? '',
          agentName: offer.agent?.name ?? '',
          suppAgentId: offer.suppAgentId ?? '',
          suppAgentName: offer.suppAgent?.name ?? '',
          subAgentId: offer.subAgentId ?? '',
          subAgentName: offer.subAgent?.name ?? '',
          salesManId: offer.salesManId ?? '',
          salesManName: offer.salesMan?.name ?? '',
          sno: item.sno,
          itemName: item.itemName,
          categoryName: item.categoryName ?? '',
          cut: item.cut !== null ? Number(item.cut) : null,
          cutName: item.cutName ?? (item.cut !== null ? String(Number(item.cut)) : ''),
          shadeDet: item.shadeDet ?? '',
          pcs: Number(item.pcs),
          quantity: Number(item.quantity),
          kgs: Number(item.kgs),
          qtyType: item.qtyType,
          rateOn: item.rateOn || item.qtyType,
          rate: Number(item.rate),
          amount: Number(item.amount),
          remark: item.remark ?? '',
          isCleared: item.isCleared,
          orderedQty: bal.orderedQty,
          billedQty: bal.billedQty,
          remainingQty: bal.remainingQty,
          orderedPcs: bal.orderedPcs,
          billedPcs: bal.billedPcs,
          remainingPcs: bal.remainingPcs,
          remainingKgs: bal.remainingKgs,
          isCompleted: bal.isCompleted,
        };

        if (bal.isCompleted) {
          completedItems.push(dto);
        } else {
          pendingItems.push(dto);
        }
      }
    }

    res.json({ items: pendingItems, completedItems });
  } catch (err) {
    next(err);
  }
});

/**
 * Force-completes a FinishOfferItem so any leftover remaining quantity is closed out.
 */
finishOffersRouter.post('/items/:itemId/force-complete', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const itemId = paramStr(req.params.itemId);

    const existing = await prisma.finishOfferItem.findFirst({
      where: {
        id: itemId,
        offer: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      },
      select: { id: true, offerId: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Finish Offer item not found.' });
      return;
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.finishOfferItem.update({
          where: { id: itemId },
          data: { isCleared: true },
        });
        await recomputeOfferStatuses(tx, [existing.offerId]);
      },
      { timeout: 15000 },
    );

    invalidateWorkspaceCache();
    res.json({ completed: true, itemId });
  } catch (err) {
    next(err);
  }
});

finishOffersRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const item = await prisma.finishOffer.findFirst({
      where: {
        id: paramStr(req.params.id),
        companyId: ctx.companyId,
        financialYearId: ctx.financialYearId,
      },
      include: OFFER_INCLUDE,
    });
    if (!item) {
      res.status(404).json({ error: 'Finish Offer not found.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

finishOffersRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const body = req.body ?? {};
    const partyId = cleanStr(body.partyId);
    const supplierId = cleanStr(body.supplierId);

    if (!partyId) {
      res.status(400).json({ error: 'Please select a Party Name.' });
      return;
    }
    if (!supplierId) {
      res.status(400).json({ error: 'Please select a Supplier.' });
      return;
    }

    let offerDate: Date;
    try {
      offerDate = parseOfferDate(body.offerDate);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid date.' });
      return;
    }

    const snapshot = await getWorkspaceSnapshot();
    const partyExists =
      snapshot.parties.some((p) => p.id === partyId) ||
      Boolean(await prisma.party.findFirst({ where: { id: partyId, companyId: ctx.companyId }, select: { id: true } }));
    const supplierExists =
      snapshot.suppliers.some((s) => s.id === supplierId) ||
      Boolean(await prisma.supplier.findFirst({ where: { id: supplierId, companyId: ctx.companyId }, select: { id: true } }));

    if (!partyExists) {
      res.status(400).json({ error: 'Selected Party does not exist.' });
      return;
    }
    if (!supplierExists) {
      res.status(400).json({ error: 'Selected Supplier does not exist.' });
      return;
    }

    const [transportId, agentId, subAgentId, suppAgentId, salesManId, normalized] = await Promise.all([
      resolveTransportId(ctx.companyId, body.transportId, body.transportName ?? body.transport),
      resolveBrokerId(ctx.companyId, 'AGENT', body.agentId, body.agentName ?? body.agent),
      resolveBrokerId(ctx.companyId, 'SUB_AGENT', body.subAgentId, body.subAgentName ?? body.subAgent),
      resolveBrokerId(ctx.companyId, 'SUPP_AGENT', body.suppAgentId, body.suppAgentName ?? body.suppAgent),
      resolveBrokerId(ctx.companyId, 'SALESMAN', body.salesManId, body.salesManName ?? body.salesMan),
      normalizeOfferItems(ctx.companyId, body.items),
    ]);

    const { items, totalPcs, totalQuantity } = normalized;
    const despatch = cleanStr(body.despatch)?.toUpperCase() ?? null;
    if (!transportId) {
      res.status(400).json({ error: 'Transport is compulsory.' });
      return;
    }
    if (!despatch) {
      res.status(400).json({ error: 'Despatch is compulsory.' });
      return;
    }
    if (items.length === 0) {
      res.status(400).json({ error: 'At least one Order line item is required.' });
      return;
    }
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (!it.cutName) {
        res.status(400).json({ error: `Row #${i + 1}: Cut is compulsory.` });
        return;
      }
      if (!(it.quantity > 0)) {
        res.status(400).json({ error: `Row #${i + 1}: Quantity must be greater than 0.` });
        return;
      }
      if (!it.qtyType) {
        res.status(400).json({ error: `Row #${i + 1}: Quantity Type is compulsory.` });
        return;
      }
      if (!(it.rate > 0)) {
        res.status(400).json({ error: `Row #${i + 1}: Rate must be greater than 0.` });
        return;
      }
      if (!it.rateOn) {
        res.status(400).json({ error: `Row #${i + 1}: Rate On is compulsory.` });
        return;
      }
    }
    const terms = normalizeTerms(body.terms);
    const caseIdNo = cleanStr(body.caseIdNo ?? body.caseId);
    if (caseIdNo) {
      const dupOfferCase = await prisma.finishOffer.findFirst({
        where: {
          companyId: ctx.companyId,
          supplierId,
          caseIdNo: { equals: caseIdNo, mode: 'insensitive' },
        },
        select: { entryNo: true, caseIdNo: true },
      });
      if (dupOfferCase) {
        res.status(400).json({
          error: `Case No. "${caseIdNo}" already exists for this supplier (Offer #${dupOfferCase.entryNo}).`,
        });
        return;
      }
    }

    const created = await prisma.$transaction(
      async (tx) => {
        const agg = await tx.finishOffer.aggregate({
          where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
          _max: { entryNo: true },
        });
        const entryNo = (agg._max.entryNo ?? 0) + 1;

        return tx.finishOffer.create({
          data: {
            companyId: ctx.companyId,
            financialYearId: ctx.financialYearId,
            entryNo,
            offerNo: cleanStr(body.offerNo) ?? String(entryNo),
            offerDate,
            suppOfferNo: cleanStr(body.suppOfferNo ?? body.suppOfNo),
            agentOfferNo: cleanStr(body.agentOfferNo ?? body.agentOfNo),
            partyId,
            supplierId,
            suppAgentId,
            transportId,
            despatch: cleanStr(body.despatch)?.toUpperCase() ?? null,
            agentId,
            subAgentId,
            salesManId,
            caseIdNo: cleanStr(body.caseIdNo ?? body.caseId),
            shadeDetail: cleanStr(body.shadeDetail),
            remarks: cleanStr(body.remarks),
            totalPcs,
            totalQuantity,
            items: items.length > 0 ? { create: items } : undefined,
            terms: terms.length > 0 ? { create: terms } : undefined,
          },
          include: OFFER_INCLUDE,
        });
      },
      { timeout: 15000 },
    );

    invalidateWorkspaceCache();
    res.status(201).json({ item: created, nextEntryNo: created.entryNo + 1 });
  } catch (err) {
    next(err);
  }
});

finishOffersRouter.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);
    const body = req.body ?? {};
    const partyId = cleanStr(body.partyId);
    const supplierId = cleanStr(body.supplierId);

    if (!partyId) {
      res.status(400).json({ error: 'Please select a Party Name.' });
      return;
    }
    if (!supplierId) {
      res.status(400).json({ error: 'Please select a Supplier.' });
      return;
    }

    let offerDate: Date;
    try {
      offerDate = parseOfferDate(body.offerDate);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid date.' });
      return;
    }

    const existing = await prisma.finishOffer.findFirst({
      where: { id, companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Finish Offer not found.' });
      return;
    }

    const [transportId, agentId, subAgentId, suppAgentId, salesManId, normalized] = await Promise.all([
      resolveTransportId(ctx.companyId, body.transportId, body.transportName ?? body.transport),
      resolveBrokerId(ctx.companyId, 'AGENT', body.agentId, body.agentName ?? body.agent),
      resolveBrokerId(ctx.companyId, 'SUB_AGENT', body.subAgentId, body.subAgentName ?? body.subAgent),
      resolveBrokerId(ctx.companyId, 'SUPP_AGENT', body.suppAgentId, body.suppAgentName ?? body.suppAgent),
      resolveBrokerId(ctx.companyId, 'SALESMAN', body.salesManId, body.salesManName ?? body.salesMan),
      normalizeOfferItems(ctx.companyId, body.items),
    ]);

    const { items, totalPcs, totalQuantity } = normalized;
    const despatch = cleanStr(body.despatch)?.toUpperCase() ?? null;
    if (!transportId) {
      res.status(400).json({ error: 'Transport is compulsory.' });
      return;
    }
    if (!despatch) {
      res.status(400).json({ error: 'Despatch is compulsory.' });
      return;
    }
    if (items.length === 0) {
      res.status(400).json({ error: 'At least one Order line item is required.' });
      return;
    }
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (!it.cutName) {
        res.status(400).json({ error: `Row #${i + 1}: Cut is compulsory.` });
        return;
      }
      if (!(it.quantity > 0)) {
        res.status(400).json({ error: `Row #${i + 1}: Quantity must be greater than 0.` });
        return;
      }
      if (!it.qtyType) {
        res.status(400).json({ error: `Row #${i + 1}: Quantity Type is compulsory.` });
        return;
      }
      if (!(it.rate > 0)) {
        res.status(400).json({ error: `Row #${i + 1}: Rate must be greater than 0.` });
        return;
      }
      if (!it.rateOn) {
        res.status(400).json({ error: `Row #${i + 1}: Rate On is compulsory.` });
        return;
      }
    }
    const terms = normalizeTerms(body.terms);
    const caseIdNo = cleanStr(body.caseIdNo ?? body.caseId);
    if (caseIdNo) {
      const dupOfferCase = await prisma.finishOffer.findFirst({
        where: {
          companyId: ctx.companyId,
          supplierId,
          id: { not: id },
          caseIdNo: { equals: caseIdNo, mode: 'insensitive' },
        },
        select: { entryNo: true, caseIdNo: true },
      });
      if (dupOfferCase) {
        res.status(400).json({
          error: `Case No. "${caseIdNo}" already exists for this supplier (Offer #${dupOfferCase.entryNo}).`,
        });
        return;
      }
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        await tx.finishOfferItem.deleteMany({ where: { offerId: id } });
        await tx.finishOfferTerm.deleteMany({ where: { offerId: id } });

        return tx.finishOffer.update({
          where: { id },
          data: {
            offerNo: cleanStr(body.offerNo),
            offerDate,
            suppOfferNo: cleanStr(body.suppOfferNo ?? body.suppOfNo),
            agentOfferNo: cleanStr(body.agentOfferNo ?? body.agentOfNo),
            partyId,
            supplierId,
            suppAgentId,
            transportId,
            despatch: cleanStr(body.despatch)?.toUpperCase() ?? null,
            agentId,
            subAgentId,
            salesManId,
            caseIdNo: cleanStr(body.caseIdNo ?? body.caseId),
            shadeDetail: cleanStr(body.shadeDetail),
            remarks: cleanStr(body.remarks),
            totalPcs,
            totalQuantity,
            items: items.length > 0 ? { create: items } : undefined,
            terms: terms.length > 0 ? { create: terms } : undefined,
          },
          include: OFFER_INCLUDE,
        });
      },
      { timeout: 15000 },
    );

    invalidateWorkspaceCache();
    const nextEntryNo = await getNextFinishOfferEntryNo(ctx.companyId, ctx.financialYearId);
    res.json({ item: updated, nextEntryNo });
  } catch (err) {
    next(err);
  }
});

finishOffersRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);

    const existing = await prisma.finishOffer.findFirst({
      where: { id, companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Finish Offer not found.' });
      return;
    }

    await prisma.finishOffer.delete({ where: { id } });
    invalidateWorkspaceCache();
    const nextEntryNo = await getNextFinishOfferEntryNo(ctx.companyId, ctx.financialYearId);
    res.json({ deleted: true, nextEntryNo });
  } catch (err) {
    next(err);
  }
});
