import { Router } from 'express';
import { getActiveContext, getNextFinishOfferEntryNo, getTodayIsoDate, parseOfferDate, } from '../lib/companyContext.js';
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
function cleanStr(val) {
    if (typeof val !== 'string')
        return null;
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
}
function toNumber(val, fallback = 0) {
    if (typeof val === 'number' && Number.isFinite(val))
        return val;
    if (typeof val === 'string') {
        const parsed = Number.parseFloat(val.trim());
        return Number.isFinite(parsed) ? parsed : fallback;
    }
    return fallback;
}
function toNullableNumber(val) {
    if (val === null || val === undefined || val === '')
        return null;
    const parsed = Number.parseFloat(String(val).trim());
    return Number.isFinite(parsed) ? parsed : null;
}
function toUnitType(val) {
    const upper = typeof val === 'string' ? val.trim().toUpperCase() : 'MTR';
    if (upper === 'PCS' || upper === 'KGS')
        return upper;
    return 'MTR';
}
async function resolveTransportId(companyId, transportId, transportName) {
    const cleanId = cleanStr(transportId);
    const cleanName = cleanStr(transportName)?.toUpperCase() ?? null;
    if (cleanId) {
        const existing = await prisma.transport.findFirst({
            where: { id: cleanId, companyId },
            select: { id: true, name: true },
        });
        if (existing && (!cleanName || existing.name.toUpperCase() === cleanName)) {
            return existing.id;
        }
    }
    if (!cleanName)
        return null;
    const upserted = await prisma.transport.upsert({
        where: { companyId_name: { companyId, name: cleanName } },
        update: {},
        create: { companyId, name: cleanName },
        select: { id: true },
    });
    return upserted.id;
}
async function resolveBrokerId(companyId, role, brokerId, brokerName) {
    const cleanId = cleanStr(brokerId);
    const cleanName = cleanStr(brokerName)?.toUpperCase() ?? null;
    if (cleanId) {
        const existing = await prisma.broker.findFirst({
            where: { id: cleanId, companyId },
            select: { id: true, name: true },
        });
        if (existing && (!cleanName || existing.name.toUpperCase() === cleanName)) {
            return existing.id;
        }
    }
    if (!cleanName)
        return null;
    const upserted = await prisma.broker.upsert({
        where: { companyId_name_role: { companyId, name: cleanName, role } },
        update: {},
        create: { companyId, name: cleanName, role },
        select: { id: true },
    });
    return upserted.id;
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
        const ctx = await getActiveContext();
        const nextEntryNo = await getNextFinishOfferEntryNo(ctx.companyId, ctx.financialYearId);
        res.json({ nextEntryNo, serverDate: getTodayIsoDate() });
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
        const [party, supplier] = await Promise.all([
            prisma.party.findFirst({ where: { id: partyId, companyId: ctx.companyId }, select: { id: true } }),
            prisma.supplier.findFirst({ where: { id: supplierId, companyId: ctx.companyId }, select: { id: true } }),
        ]);
        if (!party) {
            res.status(400).json({ error: 'Selected Party does not exist.' });
            return;
        }
        if (!supplier) {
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
        const nextEntryNo = await getNextFinishOfferEntryNo(ctx.companyId, ctx.financialYearId);
        res.status(201).json({ item: created, nextEntryNo });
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
        const nextEntryNo = await getNextFinishOfferEntryNo(ctx.companyId, ctx.financialYearId);
        res.json({ deleted: true, nextEntryNo });
    }
    catch (err) {
        next(err);
    }
});
