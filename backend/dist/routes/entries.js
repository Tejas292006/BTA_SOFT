import { Router } from 'express';
import { createEntry, deleteEntry, getEntryById, isValidCollection, listEntries, updateEntry, } from '../data/store.js';
export const entriesRouter = Router();
function paramStr(value) {
    return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}
function resolveCollection(req, res) {
    const collection = paramStr(req.params.collection);
    if (!isValidCollection(collection)) {
        res.status(404).json({ error: `Unknown entry module "${collection}".` });
        return null;
    }
    return collection;
}
entriesRouter.get('/:collection', (req, res) => {
    const collection = resolveCollection(req, res);
    if (!collection)
        return;
    res.json({ items: listEntries(collection) });
});
entriesRouter.get('/:collection/:id', (req, res) => {
    const collection = resolveCollection(req, res);
    if (!collection)
        return;
    const item = getEntryById(collection, paramStr(req.params.id));
    if (!item) {
        res.status(404).json({ error: 'Entry not found.' });
        return;
    }
    res.json({ item });
});
entriesRouter.post('/:collection', (req, res) => {
    const collection = resolveCollection(req, res);
    if (!collection)
        return;
    const body = req.body ?? {};
    if (typeof body.entryNo !== 'string' || !body.entryNo.trim()) {
        res.status(400).json({ error: 'Field "entryNo" is required.' });
        return;
    }
    const created = createEntry(collection, body);
    res.status(201).json({ item: created });
});
entriesRouter.put('/:collection/:id', (req, res) => {
    const collection = resolveCollection(req, res);
    if (!collection)
        return;
    const updated = updateEntry(collection, paramStr(req.params.id), req.body ?? {});
    if (!updated) {
        res.status(404).json({ error: 'Entry not found.' });
        return;
    }
    res.json({ item: updated });
});
entriesRouter.delete('/:collection/:id', (req, res) => {
    const collection = resolveCollection(req, res);
    if (!collection)
        return;
    const deleted = deleteEntry(collection, paramStr(req.params.id));
    if (!deleted) {
        res.status(404).json({ error: 'Entry not found.' });
        return;
    }
    res.status(204).send();
});
