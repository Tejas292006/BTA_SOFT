import { SundryCalcBy, SundryCalcOn, SundryDirection } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import {
  getActiveContext,
  getNextFinishSalesInvoiceEntryNo,
  getTodayIsoDate,
  getWorkspaceSnapshot,
  invalidateWorkspaceCache,
  parseOfferDate,
  parseOptionalDate,
} from '../lib/companyContext.js';
import {
  cleanStr,
  resolveBrokerId,
  resolveTransportId,
  toNullableNumber,
  toNumber,
  toUnitType,
} from '../lib/masterResolvers.js';
import { recomputeOfferStatuses } from '../lib/offerStatus.js';
import { recomputeInvoicePaymentStatuses } from '../lib/paymentStatus.js';
import { prisma } from '../lib/prisma.js';

export const finishSalesInvoicesRouter = Router();

const INVOICE_INCLUDE = {
  party: { select: { id: true, name: true, city: true } },
  supplier: { select: { id: true, name: true, city: true } },
  transport: { select: { id: true, name: true, city: true } },
  agent: { select: { id: true, name: true, role: true } },
  suppAgent: { select: { id: true, name: true, role: true } },
  subAgent: { select: { id: true, name: true, role: true } },
  salesMan: { select: { id: true, name: true, role: true } },
  items: {
    orderBy: { sno: 'asc' as const },
    include: {
      offerItem: {
        select: { id: true, offerId: true, isCleared: true },
      },
    },
  },
  sundries: { orderBy: { sno: 'asc' as const } },
};

function paramStr(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function toPaymentMode(val: unknown): string {
  const normalized = typeof val === 'string' ? val.trim().toUpperCase() : '';
  return normalized || 'CREDIT';
}

function toSundryDirection(val: unknown): SundryDirection {
  return String(val ?? 'ADD').trim().toUpperCase() === 'LESS' ? 'LESS' : 'ADD';
}

function toSundryCalcBy(val: unknown): SundryCalcBy {
  const upper = String(val ?? 'AMOUNT').trim().toUpperCase();
  if (upper.startsWith('PER')) return 'PER';
  if (upper === 'RATE') return 'RATE';
  return 'AMOUNT';
}

function toSundryCalcOn(val: unknown): SundryCalcOn {
  const upper = String(val ?? 'MANUAL').trim().toUpperCase().replace(/\s+/g, '_');
  if (upper === 'GROSS_VALUE') return 'GROSS_VALUE';
  if (upper === 'NET_VALUE') return 'NET_VALUE';
  if (upper === 'METER' || upper === 'MTR') return 'METER';
  if (upper === 'PCS' || upper === 'PIECE') return 'PCS';
  if (upper === 'KG' || upper === 'KGS') return 'KG';
  return 'MANUAL';
}

interface NormalizedInvoiceItemInput {
  sno: number;
  offerItemId: string | null;
  offerNo: string | null;
  suppOffNo: string | null;
  caseNo: string | null;
  itemId: string | null;
  itemName: string;
  categoryName: string | null;
  descr: string | null;
  bales: number | null;
  cut: string | null;
  pcs: number;
  meters: number;
  kgs: number;
  rate: number;
  rateOn: string;
  cdPercent: number;
  amount: number;
}

function getInvoiceRateBaseQty(rateOn: string, pcs: number, meters: number, kgs: number): number {
  const upper = rateOn.trim().toUpperCase();
  if (upper === 'PCS' || upper === 'PIECE') return pcs;
  if (upper === 'KG' || upper === 'KGS') return kgs;
  return meters;
}

async function validateSupplierUniqueness(
  companyId: string,
  supplierId: string,
  suppBillNo: string | null,
  caseNos: string[],
  excludeInvoiceId?: string,
): Promise<string | null> {
  // 1. Check duplicate Supplier Bill No. for same Supplier
  if (suppBillNo) {
    const dupBill = await prisma.finishSalesInvoice.findFirst({
      where: {
        companyId,
        supplierId,
        suppBillNo: { equals: suppBillNo, mode: 'insensitive' },
        ...(excludeInvoiceId ? { id: { not: excludeInvoiceId } } : {}),
      },
      select: { entryNo: true, suppBillNo: true },
    });
    if (dupBill) {
      return `Supplier Bill No. "${suppBillNo}" already exists for this supplier (Invoice #${dupBill.entryNo}).`;
    }
  }

  // 2. Allow duplicate Case No. within the SAME invoice; deduplicate for DB cross-invoice check
  const cleanedCases = Array.from(new Set(caseNos.map((c) => c.trim()).filter(Boolean)));

  // 3. Check duplicate Case No. across OTHER existing invoices for the same Supplier
  if (cleanedCases.length > 0) {
    const dupCaseItem = await prisma.finishSalesInvoiceItem.findFirst({
      where: {
        invoice: {
          companyId,
          supplierId,
          ...(excludeInvoiceId ? { id: { not: excludeInvoiceId } } : {}),
        },
        OR: cleanedCases.map((c) => ({
          caseNo: { equals: c, mode: 'insensitive' as const },
        })),
      },
      select: {
        caseNo: true,
        invoice: { select: { entryNo: true } },
      },
    });
    if (dupCaseItem) {
      return `Case No. "${dupCaseItem.caseNo}" already exists for this supplier (Invoice #${dupCaseItem.invoice.entryNo}).`;
    }
  }

  return null;
}

async function normalizeInvoiceItems(
  companyId: string,
  rawItems: unknown,
): Promise<{
  items: NormalizedInvoiceItemInput[];
  totalPcs: number;
  totalMeters: number;
  totalKgs: number;
  grossAmount: number;
  forceCompleteOfferItemIds: string[];
  unforceOfferItemIds: string[];
  affectedOfferIds: string[];
}> {
  if (!Array.isArray(rawItems)) {
    return {
      items: [],
      totalPcs: 0,
      totalMeters: 0,
      totalKgs: 0,
      grossAmount: 0,
      forceCompleteOfferItemIds: [],
      unforceOfferItemIds: [],
      affectedOfferIds: [],
    };
  }

  const validRows = rawItems.filter(
    (r): r is Record<string, unknown> =>
      Boolean(
        r &&
          typeof r === 'object' &&
          typeof (r as Record<string, unknown>).itemName === 'string' &&
          ((r as Record<string, unknown>).itemName as string).trim() !== '',
      ),
  );

  const uniqueNames = Array.from(new Set(validRows.map((r) => String(r.itemName).trim())));
  const requestedOfferItemIds = Array.from(
    new Set(validRows.map((r) => cleanStr(r.offerItemId)).filter((id): id is string => Boolean(id))),
  );

  const [matchedItems, matchedOfferItems] = await Promise.all([
    uniqueNames.length > 0
      ? prisma.item.findMany({
          where: {
            companyId,
            OR: uniqueNames.map((name) => ({ name: { equals: name, mode: 'insensitive' as const } })),
          },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    requestedOfferItemIds.length > 0
      ? prisma.finishOfferItem.findMany({
          where: { id: { in: requestedOfferItemIds }, offer: { companyId } },
          select: { id: true, offerId: true },
        })
      : Promise.resolve([]),
  ]);

  const itemByLowerName = new Map(matchedItems.map((m) => [m.name.toLowerCase(), m.id]));
  const offerIdByOfferItemId = new Map(matchedOfferItems.map((o) => [o.id, o.offerId]));

  const items: NormalizedInvoiceItemInput[] = [];
  const forceCompleteSet = new Set<string>();
  const unforceSet = new Set<string>();
  const affectedOfferSet = new Set<string>();
  let totalPcs = 0;
  let totalMeters = 0;
  let totalKgs = 0;
  let grossAmount = 0;

  for (let i = 0; i < validRows.length; i += 1) {
    const row = validRows[i];
    const itemName = String(row.itemName).trim();
    const pcs = toNumber(row.pcs, 0);
    const meters = toNumber(row.meters, 0);
    const kgs = toNumber(row.kgs, 0);
    const rate = toNumber(row.rate, 0);
    const rateOn = toUnitType(row.rateOn ?? row.rtOn);
    const cdPercent = toNumber(row.cdPercent, 0);
    const computedAmt =
      row.amount !== undefined && row.amount !== ''
        ? toNumber(row.amount, 0)
        : getInvoiceRateBaseQty(rateOn, pcs, meters, kgs) * rate * (1 - cdPercent / 100);

    totalPcs += pcs;
    totalMeters += meters;
    totalKgs += kgs;
    grossAmount += computedAmt;

    const rawOfferItemId = cleanStr(row.offerItemId);
    const validOfferItemId =
      rawOfferItemId && offerIdByOfferItemId.has(rawOfferItemId) ? rawOfferItemId : null;

    if (validOfferItemId) {
      const parentOfferId = offerIdByOfferItemId.get(validOfferItemId);
      if (parentOfferId) affectedOfferSet.add(parentOfferId);

      const fc = row.forceComplete;
      const isForce =
        fc === true || String(fc ?? '').trim().toUpperCase() === 'YES';
      if (isForce) {
        forceCompleteSet.add(validOfferItemId);
      } else if (fc === false || String(fc ?? '').trim().toUpperCase() === 'NO') {
        unforceSet.add(validOfferItemId);
      }
    }

    items.push({
      sno: i + 1,
      offerItemId: validOfferItemId,
      offerNo: cleanStr(row.offerNo),
      suppOffNo: cleanStr(row.suppOffNo ?? row.suppOffN),
      caseNo: cleanStr(row.caseNo)?.toUpperCase() ?? null,
      itemId: itemByLowerName.get(itemName.toLowerCase()) ?? null,
      itemName,
      categoryName: cleanStr(row.categoryName)?.toUpperCase() ?? null,
      descr: cleanStr(row.descr),
      bales: toNullableNumber(row.bales),
      cut: cleanStr(row.cut),
      pcs,
      meters,
      kgs,
      rate,
      rateOn,
      cdPercent,
      amount: Number(computedAmt.toFixed(2)),
    });
  }

  return {
    items,
    totalPcs: Number(totalPcs.toFixed(2)),
    totalMeters: Number(totalMeters.toFixed(2)),
    totalKgs: Number(totalKgs.toFixed(2)),
    grossAmount: Number(grossAmount.toFixed(2)),
    forceCompleteOfferItemIds: Array.from(forceCompleteSet),
    unforceOfferItemIds: Array.from(unforceSet).filter((id) => !forceCompleteSet.has(id)),
    affectedOfferIds: Array.from(affectedOfferSet),
  };
}

interface NormalizedSundryInput {
  sno: number;
  sundryName: string;
  addLess: SundryDirection;
  calcBy: SundryCalcBy;
  calcOn: SundryCalcOn;
  rateOrAmt: number;
  amount: number;
}

function isGstSundryName(name: string): boolean {
  const upper = name.trim().toUpperCase();
  return upper === 'ADD GST TAX' || upper === 'GST TAX' || upper.includes('GST');
}

function normalizeSundries(
  rawSundries: unknown,
  itemTotals?: { grossAmount: number; totalMeters: number; totalPcs: number; totalKgs: number },
): {
  sundries: NormalizedSundryInput[];
  sundryDelta: number;
  gstDelta: number;
} {
  if (!Array.isArray(rawSundries)) {
    return { sundries: [], sundryDelta: 0, gstDelta: 0 };
  }

  const sundries: NormalizedSundryInput[] = [];
  let sundryDelta = 0;
  let gstDelta = 0;

  for (let i = 0; i < rawSundries.length; i += 1) {
    const row = rawSundries[i];
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const sundryName = cleanStr(r.sundryName);
    if (!sundryName) continue;

    const addLess = toSundryDirection(r.addLess);
    const calcBy = toSundryCalcBy(r.calcBy);
    const calcOn = toSundryCalcOn(r.calcOn);
    const rateOrAmt = toNumber(r.rateOrAmt ?? r.rateAmt, 0);

    let computedAmt = toNumber(r.amount, 0);
    if (itemTotals && !isGstSundryName(sundryName)) {
      if (calcBy === 'PER' && calcOn === 'GROSS_VALUE') {
        computedAmt = (itemTotals.grossAmount * rateOrAmt) / 100;
      } else if (calcBy === 'RATE') {
        const qtyBase =
          calcOn === 'PCS'
            ? itemTotals.totalPcs
            : calcOn === 'KG'
            ? itemTotals.totalKgs
            : itemTotals.totalMeters;
        computedAmt = qtyBase * rateOrAmt;
      } else if (calcBy === 'AMOUNT') {
        computedAmt = rateOrAmt;
      }
    }
    const amount = Number(computedAmt.toFixed(2));
    const signed = addLess === 'LESS' ? -amount : amount;

    if (isGstSundryName(sundryName)) {
      gstDelta += signed;
    } else {
      sundryDelta += signed;
    }

    sundries.push({
      sno: sundries.length + 1,
      sundryName,
      addLess,
      calcBy,
      calcOn,
      rateOrAmt,
      amount,
    });
  }

  return { sundries, sundryDelta, gstDelta };
}

function computeInvoiceNetTotals(
  grossAmount: number,
  sundries: NormalizedSundryInput[],
  sundryDelta: number,
  otherCommAmt: number,
): { taxableTotal: number; gstAmount: number; rawNet: number; netAmount: number; roundOff: number } {
  const taxableTotal = Number((grossAmount + sundryDelta + otherCommAmt).toFixed(2));
  const gstRows = sundries.filter((s) => isGstSundryName(s.sundryName));
  const gstAmount =
    gstRows.length > 0
      ? Number(
          gstRows
            .reduce((sum, s) => {
              const val = s.calcBy === 'PER' ? (taxableTotal * s.rateOrAmt) / 100 : s.amount;
              return s.addLess === 'LESS' ? sum - val : sum + val;
            }, 0)
            .toFixed(2),
        )
      : 0;
  const rawNet = taxableTotal + gstAmount;
  const floor = Math.floor(rawNet);
  const frac = Number((rawNet - floor).toFixed(6));
  const netAmount = frac >= 0.5 ? floor + 1 : floor;
  const roundOff = Number((netAmount - rawNet).toFixed(2));
  return { taxableTotal, gstAmount, rawNet, netAmount, roundOff };
}

finishSalesInvoicesRouter.get('/', async (_req, res, next) => {
  try {
    const ctx = await getActiveContext();
    const items = await prisma.finishSalesInvoice.findMany({
      where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      orderBy: { entryNo: 'desc' },
      include: INVOICE_INCLUDE,
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

finishSalesInvoicesRouter.get('/next-entry-no', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ nextEntryNo: snapshot.nextInvoiceEntryNo, serverDate: getTodayIsoDate() });
  } catch (err) {
    next(err);
  }
});

finishSalesInvoicesRouter.get('/check-unique', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const ctx = await getActiveContext();
    const supplierId = cleanStr(req.query.supplierId);
    const suppBillNo = cleanStr(req.query.suppBillNo)?.toUpperCase() ?? null;
    const caseNo = cleanStr(req.query.caseNo)?.toUpperCase() ?? null;
    const excludeInvoiceId = cleanStr(req.query.excludeInvoiceId) ?? undefined;

    if (!supplierId) {
      res.json({ ok: true });
      return;
    }

    if (suppBillNo) {
      const dupBill = await prisma.finishSalesInvoice.findFirst({
        where: {
          companyId: ctx.companyId,
          supplierId,
          suppBillNo: { equals: suppBillNo, mode: 'insensitive' },
          ...(excludeInvoiceId ? { id: { not: excludeInvoiceId } } : {}),
        },
        select: { entryNo: true },
      });
      if (dupBill) {
        res.json({
          ok: false,
          field: 'suppBillNo',
          error: `Bill No. "${suppBillNo}" already exists for this supplier (Inv #${dupBill.entryNo}).`,
        });
        return;
      }
    }

    if (caseNo) {
      const dupCase = await prisma.finishSalesInvoiceItem.findFirst({
        where: {
          invoice: {
            companyId: ctx.companyId,
            supplierId,
            ...(excludeInvoiceId ? { id: { not: excludeInvoiceId } } : {}),
          },
          caseNo: { equals: caseNo, mode: 'insensitive' },
        },
        select: { caseNo: true, invoice: { select: { entryNo: true } } },
      });
      if (dupCase) {
        res.json({
          ok: false,
          field: 'caseNo',
          error: `Case No. "${caseNo}" already exists for this supplier (Inv #${dupCase.invoice.entryNo}).`,
        });
        return;
      }
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

finishSalesInvoicesRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const item = await prisma.finishSalesInvoice.findFirst({
      where: {
        id: paramStr(req.params.id),
        companyId: ctx.companyId,
        financialYearId: ctx.financialYearId,
      },
      include: INVOICE_INCLUDE,
    });
    if (!item) {
      res.status(404).json({ error: 'Finish Sales Invoice not found.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

finishSalesInvoicesRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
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
      res.status(400).json({ error: 'Please select a Supplier Name.' });
      return;
    }

    let billDate: Date;
    let lrDate: Date | null;
    let rcptDate: Date | null;
    try {
      billDate = parseOfferDate(body.billDate);
      lrDate = parseOptionalDate(body.lrDate);
      rcptDate = parseOptionalDate(body.rcptDate);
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
      normalizeInvoiceItems(ctx.companyId, body.items),
    ]);

    const {
      items,
      totalPcs,
      totalMeters,
      totalKgs,
      grossAmount,
      forceCompleteOfferItemIds,
      affectedOfferIds,
    } = normalized;

    const suppBillNo = cleanStr(body.suppBillNo);
    const despatch = cleanStr(body.despatch)?.toUpperCase() ?? null;
    const totalBalesVal = Math.max(0, Math.trunc(toNumber(body.totalBales, 0)));
    if (!suppBillNo) {
      res.status(400).json({ error: 'Supplier Bill No. is compulsory.' });
      return;
    }
    if (!despatch) {
      res.status(400).json({ error: 'Despatch is compulsory.' });
      return;
    }
    if (!transportId) {
      res.status(400).json({ error: 'Transport is compulsory.' });
      return;
    }
    if (!(totalBalesVal > 0)) {
      res.status(400).json({ error: 'Total Bales is compulsory and must be greater than 0.' });
      return;
    }
    if (items.length === 0) {
      res.status(400).json({ error: 'At least one Invoice line item is required.' });
      return;
    }
    for (let i = 0; i < items.length; i += 1) {
      if (!items[i].cut) {
        res.status(400).json({ error: `Row #${i + 1}: Cut is compulsory.` });
        return;
      }
      if (!(items[i].rate > 0)) {
        res.status(400).json({ error: `Row #${i + 1}: Rate is compulsory and must be greater than 0.` });
        return;
      }
    }

    const uniquenessError = await validateSupplierUniqueness(
      ctx.companyId,
      supplierId,
      suppBillNo,
      items.map((it) => it.caseNo ?? '').filter(Boolean),
    );
    if (uniquenessError) {
      res.status(400).json({ error: uniquenessError });
      return;
    }

    const { sundries, sundryDelta } = normalizeSundries(body.sundries, {
      grossAmount,
      totalMeters,
      totalPcs,
      totalKgs,
    });
    const otherCommAmt = toNumber(body.otherCommAmt, 0);
    const { netAmount, roundOff } = computeInvoiceNetTotals(
      grossAmount,
      sundries,
      sundryDelta,
      otherCommAmt,
    );
    if (!(netAmount > 0)) {
      res.status(400).json({ error: 'Net Amount must be greater than 0.' });
      return;
    }
    if (body.manualNetAmount !== undefined) {
      const manualNet = toNumber(body.manualNetAmount, NaN);
      if (!Number.isFinite(manualNet) || manualNet <= 0) {
        res.status(400).json({ error: 'Manual Net Amount is compulsory and must be greater than 0.' });
        return;
      }
      if (Math.abs(manualNet - netAmount) >= 0.01) {
        res.status(400).json({
          error: `Net Amount mismatch: Manual ₹${manualNet.toFixed(2)} must equal calculated Net Amount ₹${netAmount.toFixed(2)}.`,
        });
        return;
      }
    }

    const created = await prisma.$transaction(
      async (tx) => {
        const agg = await tx.finishSalesInvoice.aggregate({
          where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
          _max: { entryNo: true },
        });
        const entryNo = (agg._max.entryNo ?? 0) + 1;

        const invoice = await tx.finishSalesInvoice.create({
          data: {
            companyId: ctx.companyId,
            financialYearId: ctx.financialYearId,
            entryNo,
            billDate,
            suppBillNo: cleanStr(body.suppBillNo)?.toUpperCase() ?? null,
            partyId,
            supplierId,
            agentId,
            suppAgentId,
            subAgentId,
            salesManId,
            despatch: cleanStr(body.despatch)?.toUpperCase() ?? null,
            transportId,
            lrNo: cleanStr(body.lrNo),
            lrDate,
            lrThrough: cleanStr(body.lrThrough),
            totalBales: Math.max(0, Math.trunc(toNumber(body.totalBales, 0))),
            paymentMode: toPaymentMode(body.paymentMode ?? body.pymtMode),
            sideDays: Math.max(0, Math.trunc(toNumber(body.sideDays, 0))),
            sampleType: cleanStr(body.sampleType),
            rcptDate,
            remarks: cleanStr(body.remarks),
            totalPcs,
            totalMeters,
            totalKgs,
            grossAmount,
            otherCommRem: cleanStr(body.otherCommRem),
            otherCommAmt,
            roundOff,
            netAmount,
            balanceAmount: netAmount,
            items: items.length > 0 ? { create: items } : undefined,
            sundries: sundries.length > 0 ? { create: sundries } : undefined,
          },
          include: INVOICE_INCLUDE,
        });

        if (forceCompleteOfferItemIds.length > 0) {
          await tx.finishOfferItem.updateMany({
            where: { id: { in: forceCompleteOfferItemIds } },
            data: { isCleared: true },
          });
        }

        if (affectedOfferIds.length > 0) {
          await recomputeOfferStatuses(tx, affectedOfferIds);
        }

        return invoice;
      },
      { timeout: 15000 },
    );

    invalidateWorkspaceCache();
    res.status(201).json({ item: created, nextEntryNo: created.entryNo + 1 });
  } catch (err) {
    next(err);
  }
});

finishSalesInvoicesRouter.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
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
      res.status(400).json({ error: 'Please select a Supplier Name.' });
      return;
    }

    let billDate: Date;
    let lrDate: Date | null;
    let rcptDate: Date | null;
    try {
      billDate = parseOfferDate(body.billDate);
      lrDate = parseOptionalDate(body.lrDate);
      rcptDate = parseOptionalDate(body.rcptDate);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid date.' });
      return;
    }

    const existing = await prisma.finishSalesInvoice.findFirst({
      where: { id, companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      select: {
        id: true,
        paidAmount: true,
        items: {
          select: {
            offerItem: { select: { offerId: true } },
          },
        },
      },
    });
    if (!existing) {
      res.status(404).json({ error: 'Finish Sales Invoice not found.' });
      return;
    }

    const [transportId, agentId, subAgentId, suppAgentId, salesManId, normalized] = await Promise.all([
      resolveTransportId(ctx.companyId, body.transportId, body.transportName ?? body.transport),
      resolveBrokerId(ctx.companyId, 'AGENT', body.agentId, body.agentName ?? body.agent),
      resolveBrokerId(ctx.companyId, 'SUB_AGENT', body.subAgentId, body.subAgentName ?? body.subAgent),
      resolveBrokerId(ctx.companyId, 'SUPP_AGENT', body.suppAgentId, body.suppAgentName ?? body.suppAgent),
      resolveBrokerId(ctx.companyId, 'SALESMAN', body.salesManId, body.salesManName ?? body.salesMan),
      normalizeInvoiceItems(ctx.companyId, body.items),
    ]);

    const {
      items,
      totalPcs,
      totalMeters,
      totalKgs,
      grossAmount,
      forceCompleteOfferItemIds,
      unforceOfferItemIds,
      affectedOfferIds,
    } = normalized;

    const suppBillNo = cleanStr(body.suppBillNo);
    const despatch = cleanStr(body.despatch)?.toUpperCase() ?? null;
    const totalBalesVal = Math.max(0, Math.trunc(toNumber(body.totalBales, 0)));
    if (!suppBillNo) {
      res.status(400).json({ error: 'Supplier Bill No. is compulsory.' });
      return;
    }
    if (!despatch) {
      res.status(400).json({ error: 'Despatch is compulsory.' });
      return;
    }
    if (!transportId) {
      res.status(400).json({ error: 'Transport is compulsory.' });
      return;
    }
    if (!(totalBalesVal > 0)) {
      res.status(400).json({ error: 'Total Bales is compulsory and must be greater than 0.' });
      return;
    }
    if (items.length === 0) {
      res.status(400).json({ error: 'At least one Invoice line item is required.' });
      return;
    }
    for (let i = 0; i < items.length; i += 1) {
      if (!items[i].cut) {
        res.status(400).json({ error: `Row #${i + 1}: Cut is compulsory.` });
        return;
      }
      if (!(items[i].rate > 0)) {
        res.status(400).json({ error: `Row #${i + 1}: Rate is compulsory and must be greater than 0.` });
        return;
      }
    }

    const uniquenessError = await validateSupplierUniqueness(
      ctx.companyId,
      supplierId,
      suppBillNo,
      items.map((it) => it.caseNo ?? '').filter(Boolean),
      id,
    );
    if (uniquenessError) {
      res.status(400).json({ error: uniquenessError });
      return;
    }

    const previousOfferIds = existing.items
      .map((it) => it.offerItem?.offerId)
      .filter((oid): oid is string => Boolean(oid));
    const allAffectedOfferIds = Array.from(new Set([...previousOfferIds, ...affectedOfferIds]));

    const { sundries, sundryDelta } = normalizeSundries(body.sundries, {
      grossAmount,
      totalMeters,
      totalPcs,
      totalKgs,
    });
    const otherCommAmt = toNumber(body.otherCommAmt, 0);
    const { netAmount, roundOff } = computeInvoiceNetTotals(
      grossAmount,
      sundries,
      sundryDelta,
      otherCommAmt,
    );
    if (!(netAmount > 0)) {
      res.status(400).json({ error: 'Net Amount must be greater than 0.' });
      return;
    }
    if (body.manualNetAmount !== undefined) {
      const manualNet = toNumber(body.manualNetAmount, NaN);
      if (!Number.isFinite(manualNet) || manualNet <= 0) {
        res.status(400).json({ error: 'Manual Net Amount is compulsory and must be greater than 0.' });
        return;
      }
      if (Math.abs(manualNet - netAmount) >= 0.01) {
        res.status(400).json({
          error: `Net Amount mismatch: Manual ₹${manualNet.toFixed(2)} must equal calculated Net Amount ₹${netAmount.toFixed(2)}.`,
        });
        return;
      }
    }
    const balanceAmount = Number((netAmount - Number(existing.paidAmount)).toFixed(2));

    const updated = await prisma.$transaction(
      async (tx) => {
        await tx.finishSalesInvoiceItem.deleteMany({ where: { invoiceId: id } });
        await tx.finishSalesInvoiceSundry.deleteMany({ where: { invoiceId: id } });

        const invoice = await tx.finishSalesInvoice.update({
          where: { id },
          data: {
            billDate,
            suppBillNo: cleanStr(body.suppBillNo)?.toUpperCase() ?? null,
            partyId,
            supplierId,
            agentId,
            suppAgentId,
            subAgentId,
            salesManId,
            despatch: cleanStr(body.despatch)?.toUpperCase() ?? null,
            transportId,
            lrNo: cleanStr(body.lrNo),
            lrDate,
            lrThrough: cleanStr(body.lrThrough),
            totalBales: Math.max(0, Math.trunc(toNumber(body.totalBales, 0))),
            paymentMode: toPaymentMode(body.paymentMode ?? body.pymtMode),
            sideDays: Math.max(0, Math.trunc(toNumber(body.sideDays, 0))),
            sampleType: cleanStr(body.sampleType),
            rcptDate,
            remarks: cleanStr(body.remarks),
            totalPcs,
            totalMeters,
            totalKgs,
            grossAmount,
            otherCommRem: cleanStr(body.otherCommRem),
            otherCommAmt,
            roundOff,
            netAmount,
            balanceAmount,
            items: items.length > 0 ? { create: items } : undefined,
            sundries: sundries.length > 0 ? { create: sundries } : undefined,
          },
          include: INVOICE_INCLUDE,
        });

        if (forceCompleteOfferItemIds.length > 0) {
          await tx.finishOfferItem.updateMany({
            where: { id: { in: forceCompleteOfferItemIds } },
            data: { isCleared: true },
          });
        }
        if (unforceOfferItemIds.length > 0) {
          await tx.finishOfferItem.updateMany({
            where: { id: { in: unforceOfferItemIds } },
            data: { isCleared: false },
          });
        }
        if (allAffectedOfferIds.length > 0) {
          await recomputeOfferStatuses(tx, allAffectedOfferIds);
        }
        await recomputeInvoicePaymentStatuses(tx, [id]);

        return invoice;
      },
      { timeout: 15000 },
    );

    invalidateWorkspaceCache();
    const nextEntryNo = await getNextFinishSalesInvoiceEntryNo(ctx.companyId, ctx.financialYearId);
    res.json({ item: updated, nextEntryNo });
  } catch (err) {
    next(err);
  }
});

finishSalesInvoicesRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);

    const existing = await prisma.finishSalesInvoice.findFirst({
      where: { id, companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      select: {
        id: true,
        items: {
          select: {
            offerItem: { select: { offerId: true } },
          },
        },
      },
    });
    if (!existing) {
      res.status(404).json({ error: 'Finish Sales Invoice not found.' });
      return;
    }

    const affectedOfferIds = existing.items
      .map((it) => it.offerItem?.offerId)
      .filter((oid): oid is string => Boolean(oid));

    await prisma.$transaction(
      async (tx) => {
        await tx.finishSalesInvoice.delete({ where: { id } });
        if (affectedOfferIds.length > 0) {
          await recomputeOfferStatuses(tx, affectedOfferIds);
        }
      },
      { timeout: 15000 },
    );
    invalidateWorkspaceCache();
    const nextEntryNo = await getNextFinishSalesInvoiceEntryNo(ctx.companyId, ctx.financialYearId);
    res.json({ deleted: true, nextEntryNo });
  } catch (err) {
    next(err);
  }
});
