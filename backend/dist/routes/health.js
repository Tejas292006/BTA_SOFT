import { Router } from 'express';
export const healthRouter = Router();
healthRouter.get('/', (_req, res) => {
    res.json({
        status: 'ok',
        service: 'bta-soft-tex-backend',
        company: 'BHAVESH TEXTILE AGENCY',
        financialYear: '01/04/2026 - 31/03/2027',
        database: '0001/0003/Agency_3_15420261639',
        timestamp: new Date().toISOString(),
    });
});
