import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { getActiveContext, getTodayIsoDate, getWorkspaceSnapshot, invalidateWorkspaceCache, } from '../lib/companyContext.js';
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
 * Combined fast workspace context (shared by Finish Offer, Finish Sales Invoice, and Dashboard).
 */
mastersRouter.get('/workspace-context', async (_req, res, next) => {
    try {
        const snapshot = await getWorkspaceSnapshot();
        res.json({
            ...snapshot,
            nextEntryNo: snapshot.nextOfferEntryNo,
            serverDate: getTodayIsoDate(),
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * Backwards-compatible alias for Finish Offer initialization and refresh.
 */
mastersRouter.get('/finish-offer-context', async (_req, res, next) => {
    try {
        const snapshot = await getWorkspaceSnapshot();
        res.json({
            ...snapshot,
            nextEntryNo: snapshot.nextOfferEntryNo,
            serverDate: getTodayIsoDate(),
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * Combined context for Finish Sales Invoice initialization and refresh.
 */
mastersRouter.get('/finish-sales-invoice-context', async (_req, res, next) => {
    try {
        const snapshot = await getWorkspaceSnapshot();
        res.json({
            ...snapshot,
            nextEntryNo: snapshot.nextInvoiceEntryNo,
            serverDate: getTodayIsoDate(),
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
        const snapshot = await getWorkspaceSnapshot();
        res.json({ items: snapshot.parties });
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
        invalidateWorkspaceCache();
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
        const snapshot = await getWorkspaceSnapshot();
        res.json({ items: snapshot.suppliers });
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
        invalidateWorkspaceCache();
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
        const snapshot = await getWorkspaceSnapshot();
        res.json({ items: snapshot.transports });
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
        invalidateWorkspaceCache();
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
        const snapshot = await getWorkspaceSnapshot();
        res.json({ items: snapshot.brokers });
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
        invalidateWorkspaceCache();
        res.status(201).json({ item: created });
    }
    catch (err) {
        handlePrismaError(err, res, next, 'Broker');
    }
});
mastersRouter.get('/cities', async (_req, res, next) => {
    try {
        const snapshot = await getWorkspaceSnapshot();
        res.json({ items: snapshot.cities });
    }
    catch (err) {
        next(err);
    }
});
