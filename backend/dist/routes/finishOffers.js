import { Router } from 'express';
import { getActiveContext, getNextFinishOfferEntryNo, getTodayIsoDate, getWorkspaceSnapshot, invalidateWorkspaceCache, parseOfferDate, } from '../lib/companyContext.js';
import { cleanStr, resolveBrokerId, resolveTransportId, toNullableNumber, toNumber, toUnitType, } from '../lib/masterResolvers.js';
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
    items: { orderBy: { sno: 'asc' } },
    terms: { orderBy: { lineNo: 'asc' } },
};
function paramStr(value) {
    return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}
async function normalizeOfferItems(companyId, rawItems) {
    if (!Array.isArray(rawItems)) {
        return { items: [], totalPcs: 0, totalQuantity: 0 };
    }
    const validRows = rawItems.filter((r) => Boolean(r && typeof r === 'object' && typeof r.itemName === 'string' && r.itemName.trim() !== ''));
    const uniqueNames = Array.from(new Set(validRows.map((r) => String(r.itemName).trim())));
    const matchedItems = uniqueNames.length > 0
        ? await prisma.item.findMany({
            where: {
                companyId,
                OR: uniqueNames.map((name) => ({ name: { equals: name, mode: 'insensitive' } })),
            },
            select: { id: true, name: true },
        })
        : [];
    const itemByLowerName = new Map(matchedItems.map((m) => [m.name.toLowerCase(), m.id]));
    const items = [];
    let totalPcs = 0;
    let totalQuantity = 0;
    for (let i = 0; i < validRows.length; i += 1) {
        const row = validRows[i];
        const itemName = String(row.itemName).trim();
        const pcs = toNumber(row.pcs, 0);
        const quantity = toNumber(row.quantity, 0);
        totalPcs += pcs;
        totalQuantity += quantity;
        const isCleared = typeof row.isCleared === 'boolean'
            ? row.isCleared
            : String(row.clear ?? 'NO').trim().toUpperCase() === 'YES';
        items.push({
            sno: i + 1,
            itemId: itemByLowerName.get(itemName.toLowerCase()) ?? null,
            itemName,
            cut: toNullableNumber(row.cut),
            shadeDet: cleanStr(row.shadeDet),
            pcs,
            quantity,
            qtyType: toUnitType(row.qtyType),
            rate: toNumber(row.rate, 0),
            cancelQty: toNumber(row.cancelQty, 0),
            remark: cleanStr(row.remark),
            isCleared,
        });
    }
    return { items, totalPcs, totalQuantity };
}
function normalizeTerms(rawTerms) {
    if (!Array.isArray(rawTerms))
        return [];
    return rawTerms
        .map((t, index) => {
        const text = typeof t === 'string'
            ? t.trim()
            : t && typeof t === 'object' && typeof t.remarkText === 'string'
                ? t.remarkText.trim()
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
    }
    catch (err) {
        next(err);
    }
});
finishOffersRouter.get('/next-entry-no', async (_req, res, next) => {
    try {
        const snapshot = await getWorkspaceSnapshot();
        res.json({ nextEntryNo: snapshot.nextOfferEntryNo, serverDate: getTodayIsoDate() });
    }
    catch (err) {
        next(err);
    }
});
/**
 * Lists pending (and completed) Finish Offer order items for a Party + Supplier pair,
 * computing ordered, billed, and remaining quantities dynamically from linked invoices.
 */
finishOffersRouter.get('/pending', async (req, res, next) => {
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
                            },
                        },
                    },
                },
            },
        });
        const pendingItems = [];
        const completedItems = [];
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
                    cut: item.cut !== null ? Number(item.cut) : null,
                    shadeDet: item.shadeDet ?? '',
                    pcs: Number(item.pcs),
                    qtyType: item.qtyType,
                    rate: Number(item.rate),
                    remark: item.remark ?? '',
                    isCleared: item.isCleared,
                    orderedQty: bal.orderedQty,
                    billedQty: bal.billedQty,
                    remainingQty: bal.remainingQty,
                    isCompleted: bal.isCompleted,
                };
                if (bal.isCompleted) {
                    completedItems.push(dto);
                }
                else {
                    pendingItems.push(dto);
                }
            }
        }
        res.json({ items: pendingItems, completedItems });
    }
    catch (err) {
        next(err);
    }
});
/**
 * Force-completes a FinishOfferItem so any leftover remaining quantity is closed out.
 */
finishOffersRouter.post('/items/:itemId/force-complete', async (req, res, next) => {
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
        await prisma.$transaction(async (tx) => {
            await tx.finishOfferItem.update({
                where: { id: itemId },
                data: { isCleared: true },
            });
            await recomputeOfferStatuses(tx, [existing.offerId]);
        }, { timeout: 15000 });
        invalidateWorkspaceCache();
        res.json({ completed: true, itemId });
    }
    catch (err) {
        next(err);
    }
});
finishOffersRouter.get('/:id', async (req, res, next) => {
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
    }
    catch (err) {
        next(err);
    }
});
finishOffersRouter.post('/', async (req, res, next) => {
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
        let offerDate;
        try {
            offerDate = parseOfferDate(body.offerDate);
        }
        catch (err) {
            res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid date.' });
            return;
        }
        const snapshot = await getWorkspaceSnapshot();
        const partyExists = snapshot.parties.some((p) => p.id === partyId) ||
            Boolean(await prisma.party.findFirst({ where: { id: partyId, companyId: ctx.companyId }, select: { id: true } }));
        const supplierExists = snapshot.suppliers.some((s) => s.id === supplierId) ||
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
        const terms = normalizeTerms(body.terms);
        const created = await prisma.$transaction(async (tx) => {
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
        }, { timeout: 15000 });
        invalidateWorkspaceCache();
        res.status(201).json({ item: created, nextEntryNo: created.entryNo + 1 });
    }
    catch (err) {
        next(err);
    }
});
finishOffersRouter.put('/:id', async (req, res, next) => {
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
        let offerDate;
        try {
            offerDate = parseOfferDate(body.offerDate);
        }
        catch (err) {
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
        const terms = normalizeTerms(body.terms);
        const updated = await prisma.$transaction(async (tx) => {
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
        }, { timeout: 15000 });
        invalidateWorkspaceCache();
        const nextEntryNo = await getNextFinishOfferEntryNo(ctx.companyId, ctx.financialYearId);
        res.json({ item: updated, nextEntryNo });
    }
    catch (err) {
        next(err);
    }
});
finishOffersRouter.delete('/:id', async (req, res, next) => {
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
    }
    catch (err) {
        next(err);
    }
});
