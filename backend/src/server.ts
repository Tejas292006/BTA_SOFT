import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { warmWorkspaceCache } from './lib/companyContext.js';
import { entriesRouter } from './routes/entries.js';
import { finishOffersRouter } from './routes/finishOffers.js';
import { finishSalesInvoicesRouter } from './routes/finishSalesInvoices.js';
import { healthRouter } from './routes/health.js';
import { mastersRouter } from './routes/masters.js';
import { paymentAdvisesRouter } from './routes/paymentAdvises.js';

const app = express();
const PORT = Number(process.env.PORT ?? 5000);

app.set('etag', false);
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

app.use('/api/health', healthRouter);
app.use('/api/entries', entriesRouter);
app.use('/api/masters', mastersRouter);
app.use('/api/finish-offers', finishOffersRouter);
app.use('/api/finish-sales-invoices', finishSalesInvoicesRouter);
app.use('/api/payment-advises', paymentAdvisesRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`Soft Tex Agency backend listening on http://localhost:${PORT}`);
  void warmWorkspaceCache();
});
