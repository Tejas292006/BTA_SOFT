import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { collectAvailableCities, getActiveContext, getNextFinishOfferEntryNo, getTodayIsoDate, } from '../lib/companyContext.js';
import { prisma } from '../lib/prisma.js';
export const mastersRouter = Router();
function cleanOptionalString(val) {
    if (typeof val !== 'string')
        return null;
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
}
function handlePrismaError(err, res, next, entityLabel) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        res.status(409).json({ error: `${entityLabel} with this name already exists.` });
        return;
    }
    next(err);
}
/**
 * Combined context for Finish Offer initialization and refresh.
 */
mastersRouter.get('/finish-offer-context', async (_req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const [nextEntryNo, parties, suppliers, transports, brokers, cities] = await Promise.all([
            getNextFinishOfferEntryNo(ctx.companyId, ctx.financialYearId),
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
            collectAvailableCities(ctx.companyId),
        ]);
        const defaultTransport = transports.find((t) => t.name.toUpperCase() === 'DEFAULT TRANSPORT') ?? transports[0] ?? null;
        const defaultAgent = brokers.find((b) => b.role === 'AGENT' && b.name.toUpperCase() === 'DEFAULT AGENT') ??
            brokers.find((b) => b.role === 'AGENT') ??
            null;
        const defaultSubAgent = brokers.find((b) => b.role === 'SUB_AGENT' && b.name.toUpperCase() === 'DEFAULT AGENT') ??
            brokers.find((b) => b.role === 'SUB_AGENT') ??
            defaultAgent;
        const defaultCity = cities.find((c) => c === 'AHMDABAD') ?? cities[0] ?? 'AHMDABAD';
        res.json({
            companyId: ctx.companyId,
            companyName: ctx.companyName,
            financialYearId: ctx.financialYearId,
            financialYearLabel: ctx.financialYearLabel,
            nextEntryNo,
            serverDate: getTodayIsoDate(),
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
        });
    }
    catch (err) {
        next(err);
    }
});
// ---------------------------------------------------------------------------
// PARTIES
// ---------------------------------------------------------------------------
mastersRouter.get('/parties', async (_req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const items = await prisma.party.findMany({
            where: { companyId: ctx.companyId, isActive: true },
            orderBy: { name: 'asc' },
        });
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
});
mastersRouter.post('/parties', async (req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const body = req.body ?? {};
        const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
        if (!name) {
            res.status(400).json({ error: 'Party name is required.' });
            return;
        }
        const rawCity = cleanOptionalString(body.city);
        const city = rawCity ? rawCity.toUpperCase() : null;
        const creditDays = body.creditDays !== undefined && body.creditDays !== ''
            ? Math.max(0, Number.parseInt(String(body.creditDays), 10) || 0)
            : 0;
        const created = await prisma.party.create({
            data: {
                companyId: ctx.companyId,
                code: cleanOptionalString(body.code),
                name,
                city,
                address: cleanOptionalString(body.address),
                state: cleanOptionalString(body.state),
                gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
                phone: cleanOptionalString(body.phone),
                email: cleanOptionalString(body.email),
                creditDays,
                defaultTransportId: cleanOptionalString(body.defaultTransportId),
                defaultAgentId: cleanOptionalString(body.defaultAgentId),
            },
        });
        res.status(201).json({ item: created });
    }
    catch (err) {
        handlePrismaError(err, res, next, 'Party');
    }
});
// ---------------------------------------------------------------------------
// SUPPLIERS
// ---------------------------------------------------------------------------
mastersRouter.get('/suppliers', async (_req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const items = await prisma.supplier.findMany({
            where: { companyId: ctx.companyId, isActive: true },
            orderBy: { name: 'asc' },
        });
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
});
mastersRouter.post('/suppliers', async (req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const body = req.body ?? {};
        const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
        if (!name) {
            res.status(400).json({ error: 'Supplier name is required.' });
            return;
        }
        const rawCity = cleanOptionalString(body.city);
        const city = rawCity ? rawCity.toUpperCase() : null;
        const created = await prisma.supplier.create({
            data: {
                companyId: ctx.companyId,
                code: cleanOptionalString(body.code),
                name,
                city,
                address: cleanOptionalString(body.address),
                state: cleanOptionalString(body.state),
                gstin: cleanOptionalString(body.gstin)?.toUpperCase() ?? null,
                phone: cleanOptionalString(body.phone),
                email: cleanOptionalString(body.email),
                defaultSuppAgentId: cleanOptionalString(body.defaultSuppAgentId),
            },
        });
        res.status(201).json({ item: created });
    }
    catch (err) {
        handlePrismaError(err, res, next, 'Supplier');
    }
});
// ---------------------------------------------------------------------------
// TRANSPORTS
// ---------------------------------------------------------------------------
mastersRouter.get('/transports', async (_req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const items = await prisma.transport.findMany({
            where: { companyId: ctx.companyId, isActive: true },
            orderBy: { name: 'asc' },
        });
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
});
mastersRouter.post('/transports', async (req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const body = req.body ?? {};
        const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
        if (!name) {
            res.status(400).json({ error: 'Transport name is required.' });
            return;
        }
        const rawCity = cleanOptionalString(body.city);
        const created = await prisma.transport.create({
            data: {
                companyId: ctx.companyId,
                name,
                city: rawCity ? rawCity.toUpperCase() : null,
                phone: cleanOptionalString(body.phone),
                lrPrefix: cleanOptionalString(body.lrPrefix),
            },
        });
        res.status(201).json({ item: created });
    }
    catch (err) {
        handlePrismaError(err, res, next, 'Transport');
    }
});
// ---------------------------------------------------------------------------
// BROKERS & CITIES
// ---------------------------------------------------------------------------
mastersRouter.get('/brokers', async (_req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const items = await prisma.broker.findMany({
            where: { companyId: ctx.companyId, isActive: true },
            orderBy: { name: 'asc' },
        });
        res.json({ items });
    }
    catch (err) {
        next(err);
    }
});
mastersRouter.post('/brokers', async (req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const body = req.body ?? {};
        const name = typeof body.name === 'string' ? body.name.trim().toUpperCase() : '';
        const rawRole = typeof body.role === 'string' ? body.role.trim().toUpperCase() : 'AGENT';
        const role = rawRole === 'SUPP_AGENT' || rawRole === 'SUB_AGENT' || rawRole === 'SALESMAN'
            ? rawRole
            : 'AGENT';
        if (!name) {
            res.status(400).json({ error: 'Broker name is required.' });
            return;
        }
        const rawCity = cleanOptionalString(body.city);
        const created = await prisma.broker.create({
            data: {
                companyId: ctx.companyId,
                name,
                role,
                city: rawCity ? rawCity.toUpperCase() : null,
                phone: cleanOptionalString(body.phone),
            },
        });
        res.status(201).json({ item: created });
    }
    catch (err) {
        handlePrismaError(err, res, next, 'Broker');
    }
});
mastersRouter.get('/cities', async (_req, res, next) => {
    try {
        const ctx = await getActiveContext();
        const cities = await collectAvailableCities(ctx.companyId);
        res.json({ items: cities });
    }
    catch (err) {
        next(err);
    }
});
