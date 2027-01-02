import {
  AdjustmentType,
  CalculationIn,
  DocumentStatus,
  PaymentMode,
  PostAccountType,
} from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import {
  getActiveContext,
  getNextPaymentAdviseEntryNo,
  getTodayIsoDate,
  getWorkspaceSnapshot,
  invalidateWorkspaceCache,
  parseOfferDate,
  parseOptionalDate,
} from '../lib/companyContext.js';
import { cleanStr, toNumber } from '../lib/masterResolvers.js';
import { recomputeInvoicePaymentStatuses } from '../lib/paymentStatus.js';
import { prisma } from '../lib/prisma.js';

export const paymentAdvisesRouter = Router();

const PAYMENT_INCLUDE = {
  party: { select: { id: true, name: true, city: true } },
  supplier: { select: { id: true, name: true, city: true } },
  adjustments: {
    orderBy: { srNo: 'asc' as const },
    include: {
      offer: {
        select: {
          id: true,
          entryNo: true,
          offerNo: true,
          offerDate: true,
          status: true,
        },
      },
      invoice: {
        select: {
          id: true,
          entryNo: true,
          suppBillNo: true,
          billDate: true,
          netAmount: true,
          paidAmount: true,
          balanceAmount: true,
          status: true,
        },
      },
    },
  },
  sundryBreakdown: true,
};

function paramStr(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function toPaymentModeEnum(val: unknown): PaymentMode {
  const upper = String(val ?? 'NET_BANKING')
    .trim()
    .toUpperCase()
    .replace(/[/\s-]+/g, '_');
  if (upper === 'CASH') return 'CASH';
  if (upper === 'CHEQUE' || upper === 'CHQ') return 'CHEQUE';
  if (upper === 'DD') return 'DD';
  if (upper === 'NET_BANKING' || upper === 'NETBANKING') return 'NET_BANKING';
  if (upper === 'TRANSFER') return 'TRANSFER';
  if (upper === 'ONLINE') return 'ONLINE';
  if (upper === 'BY_OS' || upper === 'BYOS') return 'BY_OS';
  if (upper === 'UPI') return 'UPI';
  if (upper === 'CREDIT') return 'CREDIT';
  return 'NEFT_RTGS';
}

function toCalculationInEnum(val: unknown): CalculationIn {
  const upper = String(val ?? 'NET_AMT').trim().toUpperCase().replace(/\s+/g, '_');
  return upper.includes('GROSS') ? 'GROSS_AMT' : 'NET_AMT';
}

function toPostAccountEnum(val: unknown): PostAccountType {
  return String(val ?? 'SUPPLIER').trim().toUpperCase() === 'PARTY' ? 'PARTY' : 'SUPPLIER';
}

function toAdjustmentTypeEnum(val: unknown): AdjustmentType {
  const normalized = String(val ?? 'AGAINST REF/BILL')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  switch (normalized) {
    case 'AGAINST_REF_BILL':
      return 'AGAINST_REF_BILL';
    case 'AGAINST_BILL':
      return 'AGAINST_BILL';
    case 'AGENCY_COMMISSION':
      return 'AGENCY_COMMISSION';
    case 'CARTAGE_FREIGHT':
      return 'CARTAGE_FREIGHT';
    case 'CASH_DISCOUNT':
      return 'CASH_DISCOUNT';
    case 'CLAIM_SHORTAGE':
      return 'CLAIM_SHORTAGE';
    case 'DD_COMMISSION':
      return 'DD_COMMISSION';
    case 'GOODS_RETURN':
      return 'GOODS_RETURN';
    case 'GST_ON_INTEREST':
      return 'GST_ON_INTEREST';
    case 'INSURANCE':
      return 'INSURANCE';
    case 'INTEREST':
      return 'INTEREST';
    case 'OLD_ON_A_C_AG_REF':
    case 'OLD_ON_AC_AG_REF':
      return 'OLD_ON_AC_AG_REF';
    case 'OLD_ON_A_C_GR':
    case 'OLD_ON_AC_GR':
      return 'OLD_ON_AC_GR';
    case 'OLD_ON_A_C_INTEREST':
    case 'OLD_ON_AC_INTEREST':
      return 'OLD_ON_AC_INTEREST';
    case 'ON_ACCOUNT':
    case 'ON_AC':
      return 'ON_ACCOUNT';
    case 'OTHER_MIS_DEDUCTION':
      return 'OTHER_MIS_DEDUCTION';
    case 'RATE_DIFF':
      return 'RATE_DIFF';
    case 'SUB_AGENCY_COMMISSION':
      return 'SUB_AGENCY_COMMISSION';
    case 'TDS_INTEREST':
      return 'TDS_INTEREST';
    case 'TDS_INVOICE':
      return 'TDS_INVOICE';
    case 'ADVANCE':
      return 'ADVANCE';
    case 'CREDIT_NOTE':
      return 'CREDIT_NOTE';
    default:
      return 'AGAINST_REF_BILL';
  }
}

interface NormalizedAdjustmentInput {
  srNo: number;
  adjustmentType: AdjustmentType;
  offerId: string | null;
  offerNo: string | null;
  invoiceId: string | null;
  billNo: string | null;
  billDate: Date | null;
  adjAmount: number;
  billBalance: number;
  remark: string | null;
}

function normalizeSundryBreakdown(raw: unknown) {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    rdAmount: Number(toNumber(obj.rdAmount ?? obj['RD Amount'], 0).toFixed(2)),
    cdAmount: Number(toNumber(obj.cdAmount ?? obj['CD Amount'], 0).toFixed(2)),
    grAmount: Number(toNumber(obj.grAmount ?? obj['GR Amount'], 0).toFixed(2)),
    agComm: Number(toNumber(obj.agComm ?? obj['Ag. Comm.'], 0).toFixed(2)),
    ddComm: Number(toNumber(obj.ddComm ?? obj['DD Comm.'], 0).toFixed(2)),
    freight: Number(toNumber(obj.freight ?? obj['Freight'], 0).toFixed(2)),
    insurance: Number(toNumber(obj.insurance ?? obj['Insurance'], 0).toFixed(2)),
    claimShort: Number(toNumber(obj.claimShort ?? obj['Claim/Short'], 0).toFixed(2)),
    tdsAmount: Number(toNumber(obj.tdsAmount ?? obj['TDS Amount'], 0).toFixed(2)),
    tdsOnInt: Number(toNumber(obj.tdsOnInt ?? obj['TDS On Int.'], 0).toFixed(2)),
    interest: Number(toNumber(obj.interest ?? obj['Interest'], 0).toFixed(2)),
    ddChqAmt: Number(toNumber(obj.ddChqAmt ?? obj['DD/Chq Amt'], 0).toFixed(2)),
    onAcAmt: Number(toNumber(obj.onAcAmt ?? obj['On A/c Amt'], 0).toFixed(2)),
    alreadyPaid: Number(toNumber(obj.alreadyPaid ?? obj['Already Paid'], 0).toFixed(2)),
  };
}

paymentAdvisesRouter.get('/', async (_req, res, next) => {
  try {
    const ctx = await getActiveContext();
    const items = await prisma.paymentAdvise.findMany({
      where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      orderBy: { entryNo: 'desc' },
      include: PAYMENT_INCLUDE,
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

paymentAdvisesRouter.get('/next-entry-no', async (_req, res, next) => {
  try {
    const snapshot = await getWorkspaceSnapshot();
    res.json({ nextEntryNo: snapshot.nextPaymentEntryNo, serverDate: getTodayIsoDate() });
  } catch (err) {
    next(err);
  }
});

/**
 * Returns pending Finish Offers (orders) and their Finish Sales Invoices (bills) with live dues,
 * grouped order-wise for settlement. When partyId is omitted, returns pending party-supplier summaries.
 */
paymentAdvisesRouter.get('/pending-orders', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const partyId = cleanStr(req.query.partyId);
    const supplierId = cleanStr(req.query.supplierId);
    const excludePaymentId = cleanStr(req.query.excludePaymentId);

    if (!partyId) {
      const openInvoices = await prisma.finishSalesInvoice.findMany({
        where: {
          companyId: ctx.companyId,
          financialYearId: ctx.financialYearId,
          status: { not: 'CANCELLED' },
          ...(supplierId ? { supplierId } : {}),
        },
        select: {
          id: true,
          partyId: true,
          supplierId: true,
          netAmount: true,
          paidAmount: true,
          balanceAmount: true,
          party: { select: { id: true, name: true, city: true } },
          supplier: { select: { id: true, name: true, city: true } },
        },
      });

      const summaryMap = new Map<
        string,
        {
          partyId: string;
          partyName: string;
          partyCity: string | null;
          supplierId: string;
          supplierName: string;
          supplierCity: string | null;
          totalBilled: number;
          totalPaid: number;
          totalDue: number;
          pendingBillCount: number;
        }
      >();

      for (const inv of openInvoices) {
        const key = `${inv.partyId}::${inv.supplierId}`;
        const existing = summaryMap.get(key) ?? {
          partyId: inv.partyId,
          partyName: inv.party.name,
          partyCity: inv.party.city,
          supplierId: inv.supplierId,
          supplierName: inv.supplier.name,
          supplierCity: inv.supplier.city,
          totalBilled: 0,
          totalPaid: 0,
          totalDue: 0,
          pendingBillCount: 0,
        };
        const due = Number(inv.balanceAmount);
        existing.totalBilled = Number((existing.totalBilled + Number(inv.netAmount)).toFixed(2));
        existing.totalPaid = Number((existing.totalPaid + Number(inv.paidAmount)).toFixed(2));
        existing.totalDue = Number((existing.totalDue + due).toFixed(2));
        if (due > 0.009) existing.pendingBillCount += 1;
        summaryMap.set(key, existing);
      }

      const summaries = Array.from(summaryMap.values())
        .filter((s) => s.totalDue > 0.009)
        .sort((a, b) => b.totalDue - a.totalDue);

      res.json({
        orders: [],
        unlinkedBills: [],
        summaries,
        totals: {
          totalOrderedValue: 0,
          totalBilledAmount: 0,
          totalPrevPaid: 0,
          totalDue: 0,
          pendingOrderCount: 0,
          pendingBillCount: 0,
        },
      });
      return;
    }

    const [offers, invoices] = await Promise.all([
      prisma.finishOffer.findMany({
        where: {
          companyId: ctx.companyId,
          financialYearId: ctx.financialYearId,
          partyId,
          ...(supplierId ? { supplierId } : {}),
          status: { not: 'CANCELLED' },
        },
        orderBy: [{ offerDate: 'asc' }, { entryNo: 'asc' }],
        include: {
          supplier: { select: { id: true, name: true, city: true } },
          items: {
            select: {
              id: true,
              pcs: true,
              quantity: true,
              cancelQty: true,
              rate: true,
              qtyType: true,
            },
          },
          paymentAdjs: {
            where: {
              paymentAdvise: {
                status: { not: 'CANCELLED' },
                ...(excludePaymentId ? { id: { not: excludePaymentId } } : {}),
              },
            },
            select: {
              id: true,
              invoiceId: true,
              adjAmount: true,
            },
          },
        },
      }),
      prisma.finishSalesInvoice.findMany({
        where: {
          companyId: ctx.companyId,
          financialYearId: ctx.financialYearId,
          partyId,
          ...(supplierId ? { supplierId } : {}),
          status: { not: 'CANCELLED' },
        },
        orderBy: [{ billDate: 'asc' }, { entryNo: 'asc' }],
        include: {
          supplier: { select: { id: true, name: true, city: true } },
          items: {
            select: {
              offerNo: true,
              offerItem: {
                select: {
                  offerId: true,
                },
              },
            },
          },
          paymentAdjs: {
            where: {
              paymentAdvise: {
                status: { not: 'CANCELLED' },
                ...(excludePaymentId ? { id: { not: excludePaymentId } } : {}),
              },
            },
            select: { adjAmount: true },
          },
          goodsReturnAdjs: {
            where: {
              goodsReturn: { status: { not: 'CANCELLED' } },
            },
            select: { adjustmentAmount: true },
          },
        },
      }),
    ]);

    const offerLookupBySupplierAndRef = new Map<string, string>();
    const offerMetaById = new Map<
      string,
      { entryNo: number; offerNo: string }
    >();
    for (const off of offers) {
      const displayNo = off.offerNo ?? String(off.entryNo);
      offerMetaById.set(off.id, { entryNo: off.entryNo, offerNo: displayNo });
      offerLookupBySupplierAndRef.set(`${off.supplierId}::${String(off.entryNo).toUpperCase()}`, off.id);
      if (off.offerNo) {
        offerLookupBySupplierAndRef.set(`${off.supplierId}::${off.offerNo.trim().toUpperCase()}`, off.id);
      }
      if (off.suppOfferNo) {
        offerLookupBySupplierAndRef.set(`${off.supplierId}::${off.suppOfferNo.trim().toUpperCase()}`, off.id);
      }
    }

    interface BillDto {
      invoiceId: string;
      entryNo: number;
      billNo: string;
      suppBillNo: string;
      billDate: string;
      supplierId: string;
      supplierName: string;
      offerId: string | null;
      offerNo: string;
      linkedOfferNos: string[];
      netAmount: number;
      prevPaidAmount: number;
      dueAmount: number;
      status: DocumentStatus;
    }

    const billsByOfferId = new Map<string, BillDto[]>();
    const unlinkedBills: BillDto[] = [];

    for (const inv of invoices) {
      const matchedOfferIds = new Set<string>();
      for (const it of inv.items) {
        if (it.offerItem?.offerId) {
          matchedOfferIds.add(it.offerItem.offerId);
        } else if (it.offerNo) {
          const refKey = `${inv.supplierId}::${it.offerNo.trim().toUpperCase()}`;
          const matchedId = offerLookupBySupplierAndRef.get(refKey);
          if (matchedId) matchedOfferIds.add(matchedId);
        }
      }

      const offerIdList = Array.from(matchedOfferIds);
      const primaryOfferId = offerIdList[0] ?? null;
      const primaryMeta = primaryOfferId ? offerMetaById.get(primaryOfferId) : null;
      const linkedOfferNos = offerIdList.map((oid) => {
        const meta = offerMetaById.get(oid);
        return meta ? `#${meta.entryNo}${meta.offerNo && meta.offerNo !== String(meta.entryNo) ? ` (${meta.offerNo})` : ''}` : oid;
      });

      const netAmount = Number(inv.netAmount);
      const paymentPaid = inv.paymentAdjs.reduce((sum, a) => sum + Number(a.adjAmount), 0);
      const grPaid = inv.goodsReturnAdjs.reduce((sum, a) => sum + Number(a.adjustmentAmount), 0);
      const prevPaidAmount = Number((paymentPaid + grPaid).toFixed(2));
      const rawDue = Number((netAmount - prevPaidAmount).toFixed(2));
      const dueAmount = rawDue <= 0.009 ? 0 : rawDue;

      let status: DocumentStatus = 'CONFIRMED';
      if (netAmount > 0 && dueAmount <= 0) {
        status = 'SETTLED';
      } else if (prevPaidAmount > 0) {
        status = 'PARTIAL';
      }

      const billDto: BillDto = {
        invoiceId: inv.id,
        entryNo: inv.entryNo,
        billNo: inv.suppBillNo ? `${inv.entryNo} (${inv.suppBillNo})` : String(inv.entryNo),
        suppBillNo: inv.suppBillNo ?? '',
        billDate: inv.billDate.toISOString().slice(0, 10),
        supplierId: inv.supplierId,
        supplierName: inv.supplier.name,
        offerId: primaryOfferId,
        offerNo: primaryMeta ? primaryMeta.offerNo : '',
        linkedOfferNos,
        netAmount,
        prevPaidAmount,
        dueAmount,
        status,
      };

      if (primaryOfferId) {
        const existing = billsByOfferId.get(primaryOfferId) ?? [];
        existing.push(billDto);
        billsByOfferId.set(primaryOfferId, existing);
      } else {
        unlinkedBills.push(billDto);
      }
    }

    let totalOrderedValue = 0;
    let totalBilledAmount = 0;
    let totalPrevPaid = 0;
    let totalDue = 0;
    let pendingOrderCount = 0;
    let pendingBillCount = 0;

    const orderDtos = offers.map((off) => {
      const orderedValue = Number(
        off.items
          .reduce((sum, it) => {
            const baseQty = Number(it.quantity) > 0 ? Number(it.quantity) : Number(it.pcs);
            const effectiveQty = Math.max(0, baseQty - Number(it.cancelQty));
            return sum + effectiveQty * Number(it.rate);
          }, 0)
          .toFixed(2),
      );

      const bills = billsByOfferId.get(off.id) ?? [];
      const billedAmount = Number(bills.reduce((s, b) => s + b.netAmount, 0).toFixed(2));
      const billsPaidAmount = Number(bills.reduce((s, b) => s + b.prevPaidAmount, 0).toFixed(2));
      const billsDueAmount = Number(bills.reduce((s, b) => s + b.dueAmount, 0).toFixed(2));

      const directAdvancePaid = Number(
        off.paymentAdjs
          .filter((a) => !a.invoiceId)
          .reduce((s, a) => s + Number(a.adjAmount), 0)
          .toFixed(2),
      );

      const totalPaid = Number((billsPaidAmount + directAdvancePaid).toFixed(2));
      const unbilledValue = Math.max(
        0,
        Number((orderedValue - billedAmount - directAdvancePaid).toFixed(2)),
      );

      const orderPendingBills = bills.filter((b) => b.dueAmount > 0.009).length;
      if (billsDueAmount > 0.009 || (bills.length === 0 && unbilledValue > 0.009)) {
        pendingOrderCount += 1;
      }
      pendingBillCount += orderPendingBills;

      totalOrderedValue = Number((totalOrderedValue + orderedValue).toFixed(2));
      totalBilledAmount = Number((totalBilledAmount + billedAmount).toFixed(2));
      totalPrevPaid = Number((totalPrevPaid + totalPaid).toFixed(2));
      totalDue = Number((totalDue + billsDueAmount).toFixed(2));

      return {
        offerId: off.id,
        offerEntryNo: off.entryNo,
        offerNo: off.offerNo ?? String(off.entryNo),
        suppOfferNo: off.suppOfferNo ?? '',
        offerDate: off.offerDate.toISOString().slice(0, 10),
        supplierId: off.supplierId,
        supplierName: off.supplier.name,
        offerStatus: off.status,
        orderedValue,
        billedAmount,
        billsPaidAmount,
        directAdvancePaid,
        totalPaid,
        billsDueAmount,
        unbilledValue,
        isSettled: bills.length > 0 ? billsDueAmount <= 0.009 : unbilledValue <= 0.009,
        bills,
      };
    });

    for (const ub of unlinkedBills) {
      totalBilledAmount = Number((totalBilledAmount + ub.netAmount).toFixed(2));
      totalPrevPaid = Number((totalPrevPaid + ub.prevPaidAmount).toFixed(2));
      totalDue = Number((totalDue + ub.dueAmount).toFixed(2));
      if (ub.dueAmount > 0.009) pendingBillCount += 1;
    }

    res.json({
      orders: orderDtos,
      unlinkedBills,
      summaries: [],
      totals: {
        totalOrderedValue,
        totalBilledAmount,
        totalPrevPaid,
        totalDue,
        pendingOrderCount,
        pendingBillCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

paymentAdvisesRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const item = await prisma.paymentAdvise.findFirst({
      where: {
        id: paramStr(req.params.id),
        companyId: ctx.companyId,
        financialYearId: ctx.financialYearId,
      },
      include: PAYMENT_INCLUDE,
    });
    if (!item) {
      res.status(404).json({ error: 'Payment Advise not found.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

async function prepareAdjustments(
  companyId: string,
  financialYearId: string,
  partyId: string,
  supplierId: string,
  rawAdjustments: unknown,
  excludePaymentId?: string,
): Promise<{
  adjustments: NormalizedAdjustmentInput[];
  totalAdjAmount: number;
  totalDueRemaining: number;
  affectedInvoiceIds: string[];
}> {
  if (!Array.isArray(rawAdjustments)) {
    return { adjustments: [], totalAdjAmount: 0, totalDueRemaining: 0, affectedInvoiceIds: [] };
  }

  const validRows = rawAdjustments.filter((r): r is Record<string, unknown> => {
    if (!r || typeof r !== 'object') return false;
    const obj = r as Record<string, unknown>;
    const adjAmt = toNumber(obj.adjAmount, 0);
    const hasRef = Boolean(cleanStr(obj.invoiceId) || cleanStr(obj.offerId) || cleanStr(obj.billNo) || cleanStr(obj.offerNo));
    return adjAmt > 0 || hasRef;
  });

  const requestedInvoiceIds = Array.from(
    new Set(validRows.map((r) => cleanStr(r.invoiceId)).filter((id): id is string => Boolean(id))),
  );
  const requestedOfferIds = Array.from(
    new Set(validRows.map((r) => cleanStr(r.offerId)).filter((id): id is string => Boolean(id))),
  );

  const [partyInvoices, partyOffers] = await Promise.all([
    validRows.length > 0
      ? prisma.finishSalesInvoice.findMany({
          where: {
            companyId,
            financialYearId,
            OR: [
              ...(requestedInvoiceIds.length > 0 ? [{ id: { in: requestedInvoiceIds } }] : []),
              { partyId, supplierId, status: { not: 'CANCELLED' } },
            ],
          },
          select: {
            id: true,
            entryNo: true,
            suppBillNo: true,
            billDate: true,
            netAmount: true,
            items: {
              select: {
                offerNo: true,
                offerItem: {
                  select: {
                    offerId: true,
                    offer: { select: { id: true, entryNo: true, offerNo: true } },
                  },
                },
              },
            },
            paymentAdjs: {
              where: {
                paymentAdvise: {
                  status: { not: 'CANCELLED' },
                  ...(excludePaymentId ? { id: { not: excludePaymentId } } : {}),
                },
              },
              select: { adjAmount: true },
            },
            goodsReturnAdjs: {
              where: { goodsReturn: { status: { not: 'CANCELLED' } } },
              select: { adjustmentAmount: true },
            },
          },
        })
      : Promise.resolve([]),
    validRows.length > 0
      ? prisma.finishOffer.findMany({
          where: {
            companyId,
            financialYearId,
            OR: [
              ...(requestedOfferIds.length > 0 ? [{ id: { in: requestedOfferIds } }] : []),
              { partyId, supplierId, status: { not: 'CANCELLED' } },
            ],
          },
          select: { id: true, entryNo: true, offerNo: true, suppOfferNo: true },
        })
      : Promise.resolve([]),
  ]);

  const invoiceMap = new Map(partyInvoices.map((inv) => [inv.id, inv]));
  const invoiceByRef = new Map<string, (typeof partyInvoices)[number]>();
  for (const inv of partyInvoices) {
    invoiceByRef.set(String(inv.entryNo).toUpperCase(), inv);
    invoiceByRef.set(`#${inv.entryNo}`.toUpperCase(), inv);
    if (inv.suppBillNo) {
      invoiceByRef.set(inv.suppBillNo.trim().toUpperCase(), inv);
      invoiceByRef.set(`${inv.entryNo} (${inv.suppBillNo})`.toUpperCase(), inv);
    }
  }

  const offerMap = new Map(partyOffers.map((off) => [off.id, off]));
  const offerByRef = new Map<string, (typeof partyOffers)[number]>();
  for (const off of partyOffers) {
    offerByRef.set(String(off.entryNo).toUpperCase(), off);
    offerByRef.set(`#${off.entryNo}`.toUpperCase(), off);
    if (off.offerNo) offerByRef.set(off.offerNo.trim().toUpperCase(), off);
    if (off.suppOfferNo) offerByRef.set(off.suppOfferNo.trim().toUpperCase(), off);
  }

  // Track cumulative payments in THIS advise if the same invoice appears multiple times
  const runningPaidForInvoice = new Map<string, number>();

  const adjustments: NormalizedAdjustmentInput[] = [];
  const affectedInvoiceSet = new Set<string>();
  let totalAdjAmount = 0;
  let totalDueRemaining = 0;

  for (let i = 0; i < validRows.length; i += 1) {
    const row = validRows[i];
    const adjustmentType = toAdjustmentTypeEnum(row.adjustmentType);
    const rawInvoiceId = cleanStr(row.invoiceId);
    const rawBillNo = cleanStr(row.billNo);
    const inv =
      (rawInvoiceId ? invoiceMap.get(rawInvoiceId) : undefined) ??
      (rawBillNo ? invoiceByRef.get(rawBillNo.toUpperCase()) : undefined);
    const rawOfferId = cleanStr(row.offerId);
    const rawOfferNo = cleanStr(row.offerNo);
    const off =
      (rawOfferId ? offerMap.get(rawOfferId) : undefined) ??
      (rawOfferNo ? offerByRef.get(rawOfferNo.toUpperCase()) : undefined);

    const adjAmount = Math.max(0, Number(toNumber(row.adjAmount, 0).toFixed(2)));
    let resolvedOfferId: string | null = off?.id ?? null;
    let resolvedOfferNo: string | null = off
      ? off.offerNo ?? String(off.entryNo)
      : cleanStr(row.offerNo);

    let billBalance = Math.max(0, Number(toNumber(row.billBalance, 0).toFixed(2)));
    let billNo = cleanStr(row.billNo);
    let billDate = parseOptionalDate(row.billDate);

    if (inv) {
      affectedInvoiceSet.add(inv.id);
      billNo = billNo ?? (inv.suppBillNo ? `${inv.entryNo} (${inv.suppBillNo})` : String(inv.entryNo));
      billDate = billDate ?? inv.billDate;

      if (!resolvedOfferId) {
        const linkedItem = inv.items.find((it) => it.offerItem?.offer);
        if (linkedItem?.offerItem?.offer) {
          resolvedOfferId = linkedItem.offerItem.offer.id;
          resolvedOfferNo =
            resolvedOfferNo ??
            linkedItem.offerItem.offer.offerNo ??
            String(linkedItem.offerItem.offer.entryNo);
        } else if (!resolvedOfferNo) {
          const fallbackNo = inv.items.find((it) => it.offerNo)?.offerNo ?? null;
          resolvedOfferNo = fallbackNo;
          if (fallbackNo) {
            const matchedOff = offerByRef.get(fallbackNo.trim().toUpperCase());
            if (matchedOff) {
              resolvedOfferId = matchedOff.id;
              resolvedOfferNo = matchedOff.offerNo ?? String(matchedOff.entryNo);
            }
          }
        }
      }

      const priorOtherPaid =
        inv.paymentAdjs.reduce((s, a) => s + Number(a.adjAmount), 0) +
        inv.goodsReturnAdjs.reduce((s, a) => s + Number(a.adjustmentAmount), 0) +
        (runningPaidForInvoice.get(inv.id) ?? 0);

      runningPaidForInvoice.set(inv.id, (runningPaidForInvoice.get(inv.id) ?? 0) + adjAmount);

      const dueBefore = Math.max(0, Number((Number(inv.netAmount) - priorOtherPaid).toFixed(2)));
      billBalance = Math.max(0, Number((dueBefore - adjAmount).toFixed(2)));
    }

    totalAdjAmount = Number((totalAdjAmount + adjAmount).toFixed(2));
    totalDueRemaining = Number((totalDueRemaining + billBalance).toFixed(2));

    adjustments.push({
      srNo: adjustments.length + 1,
      adjustmentType,
      offerId: resolvedOfferId,
      offerNo: resolvedOfferNo,
      invoiceId: inv?.id ?? null,
      billNo,
      billDate,
      adjAmount,
      billBalance,
      remark: cleanStr(row.remark),
    });
  }

  return {
    adjustments,
    totalAdjAmount,
    totalDueRemaining,
    affectedInvoiceIds: Array.from(affectedInvoiceSet),
  };
}

paymentAdvisesRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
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

    let adviseDate: Date;
    let chqDdDate: Date | null;
    try {
      adviseDate = parseOfferDate(body.adviseDate);
      chqDdDate = parseOptionalDate(body.chqDdDate ?? body.chqDate);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid date.' });
      return;
    }

    const [party, supplier] = await Promise.all([
      prisma.party.findFirst({ where: { id: partyId, companyId: ctx.companyId }, select: { id: true, name: true } }),
      prisma.supplier.findFirst({ where: { id: supplierId, companyId: ctx.companyId }, select: { id: true, name: true } }),
    ]);
    if (!party) {
      res.status(400).json({ error: 'Selected Party does not exist.' });
      return;
    }
    if (!supplier) {
      res.status(400).json({ error: 'Selected Supplier does not exist.' });
      return;
    }

    const { adjustments, totalAdjAmount, totalDueRemaining, affectedInvoiceIds } =
      await prepareAdjustments(ctx.companyId, ctx.financialYearId, partyId, supplierId, body.adjustments);
    const sundryData = normalizeSundryBreakdown(body.sundryBreakdown ?? body.sundries);

    const netAmount =
      totalAdjAmount > 0
        ? totalAdjAmount
        : Number(toNumber(body.netAmount, sundryData.ddChqAmt).toFixed(2));
    const commPercent = Number(toNumber(body.commPercent, 0).toFixed(2));
    const commAmount = Number(toNumber(body.commAmount ?? body.commAmt, 0).toFixed(2));
    const postAccount = toPostAccountEnum(body.postAccount);
    const postLedger =
      body.postLedger === true || String(body.postLedger ?? '').trim().toUpperCase() === 'YES';

    const status: DocumentStatus =
      totalDueRemaining > 0.009
        ? 'PARTIAL'
        : totalAdjAmount > 0
        ? 'SETTLED'
        : 'CONFIRMED';

    const created = await prisma.$transaction(
      async (tx) => {
        const agg = await tx.paymentAdvise.aggregate({
          where: { companyId: ctx.companyId, financialYearId: ctx.financialYearId },
          _max: { entryNo: true },
        });
        const entryNo = (agg._max.entryNo ?? 0) + 1;

        const payment = await tx.paymentAdvise.create({
          data: {
            companyId: ctx.companyId,
            financialYearId: ctx.financialYearId,
            entryNo,
            adviseNo: cleanStr(body.adviseNo),
            adviseDate,
            partyId,
            supplierId,
            paymentMode: toPaymentModeEnum(body.paymentMode),
            chqDdNo: cleanStr(body.chqDdNo ?? body.chqNo),
            chqDdDate,
            bankBranch: cleanStr(body.bankBranch),
            narrRemark: cleanStr(body.narrRemark),
            calculationIn: toCalculationInEnum(body.calculationIn ?? body.calcIn),
            commPercent,
            commAmount,
            postAccount,
            postLedger,
            netAmount,
            totalAdjAmount,
            balanceAmount: totalDueRemaining,
            longNarration: cleanStr(body.longNarration),
            status,
            adjustments: adjustments.length > 0 ? { create: adjustments } : undefined,
            sundryBreakdown: { create: sundryData },
          },
          include: PAYMENT_INCLUDE,
        });

        if (postLedger && netAmount > 0) {
          await tx.ledgerEntry.create({
            data: {
              companyId: ctx.companyId,
              financialYearId: ctx.financialYearId,
              voucherType: 'PAYMENT_ADVISE',
              voucherNo: String(entryNo),
              voucherDate: adviseDate,
              partyId: postAccount === 'PARTY' ? partyId : null,
              supplierId: postAccount === 'SUPPLIER' ? supplierId : null,
              debitAmount: postAccount === 'SUPPLIER' ? netAmount : 0,
              creditAmount: postAccount === 'PARTY' ? netAmount : 0,
              narration:
                cleanStr(body.longNarration) ??
                cleanStr(body.narrRemark) ??
                `Payment Advise #${entryNo} (${party.name} -> ${supplier.name})`,
              referenceId: payment.id,
            },
          });
        }

        if (affectedInvoiceIds.length > 0) {
          await recomputeInvoicePaymentStatuses(tx, affectedInvoiceIds);
        }

        return payment;
      },
      { timeout: 15000 },
    );

    invalidateWorkspaceCache();
    res.status(201).json({ item: created, nextEntryNo: created.entryNo + 1 });
  } catch (err) {
    next(err);
  }
});

paymentAdvisesRouter.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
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

    let adviseDate: Date;
    let chqDdDate: Date | null;
    try {
      adviseDate = parseOfferDate(body.adviseDate);
      chqDdDate = parseOptionalDate(body.chqDdDate ?? body.chqDate);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid date.' });
      return;
    }

    const existing = await prisma.paymentAdvise.findFirst({
      where: { id, companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      select: {
        id: true,
        entryNo: true,
        adjustments: { select: { invoiceId: true } },
      },
    });
    if (!existing) {
      res.status(404).json({ error: 'Payment Advise not found.' });
      return;
    }

    const [party, supplier] = await Promise.all([
      prisma.party.findFirst({ where: { id: partyId, companyId: ctx.companyId }, select: { id: true, name: true } }),
      prisma.supplier.findFirst({ where: { id: supplierId, companyId: ctx.companyId }, select: { id: true, name: true } }),
    ]);
    if (!party) {
      res.status(400).json({ error: 'Selected Party does not exist.' });
      return;
    }
    if (!supplier) {
      res.status(400).json({ error: 'Selected Supplier does not exist.' });
      return;
    }

    const { adjustments, totalAdjAmount, totalDueRemaining, affectedInvoiceIds } =
      await prepareAdjustments(ctx.companyId, ctx.financialYearId, partyId, supplierId, body.adjustments, id);
    const previousInvoiceIds = existing.adjustments
      .map((a) => a.invoiceId)
      .filter((invId): invId is string => Boolean(invId));
    const allAffectedInvoiceIds = Array.from(new Set([...previousInvoiceIds, ...affectedInvoiceIds]));

    const sundryData = normalizeSundryBreakdown(body.sundryBreakdown ?? body.sundries);
    const netAmount =
      totalAdjAmount > 0
        ? totalAdjAmount
        : Number(toNumber(body.netAmount, sundryData.ddChqAmt).toFixed(2));
    const commPercent = Number(toNumber(body.commPercent, 0).toFixed(2));
    const commAmount = Number(toNumber(body.commAmount ?? body.commAmt, 0).toFixed(2));
    const postAccount = toPostAccountEnum(body.postAccount);
    const postLedger =
      body.postLedger === true || String(body.postLedger ?? '').trim().toUpperCase() === 'YES';

    const status: DocumentStatus =
      totalDueRemaining > 0.009
        ? 'PARTIAL'
        : totalAdjAmount > 0
        ? 'SETTLED'
        : 'CONFIRMED';

    const updated = await prisma.$transaction(
      async (tx) => {
        await tx.paymentAdviseAdjustment.deleteMany({ where: { paymentAdviseId: id } });

        const payment = await tx.paymentAdvise.update({
          where: { id },
          data: {
            adviseNo: cleanStr(body.adviseNo),
            adviseDate,
            partyId,
            supplierId,
            paymentMode: toPaymentModeEnum(body.paymentMode),
            chqDdNo: cleanStr(body.chqDdNo ?? body.chqNo),
            chqDdDate,
            bankBranch: cleanStr(body.bankBranch),
            narrRemark: cleanStr(body.narrRemark),
            calculationIn: toCalculationInEnum(body.calculationIn ?? body.calcIn),
            commPercent,
            commAmount,
            postAccount,
            postLedger,
            netAmount,
            totalAdjAmount,
            balanceAmount: totalDueRemaining,
            longNarration: cleanStr(body.longNarration),
            status,
            adjustments: adjustments.length > 0 ? { create: adjustments } : undefined,
            sundryBreakdown: {
              upsert: {
                create: sundryData,
                update: sundryData,
              },
            },
          },
          include: PAYMENT_INCLUDE,
        });

        await tx.ledgerEntry.deleteMany({
          where: { voucherType: 'PAYMENT_ADVISE', referenceId: id },
        });
        if (postLedger && netAmount > 0) {
          await tx.ledgerEntry.create({
            data: {
              companyId: ctx.companyId,
              financialYearId: ctx.financialYearId,
              voucherType: 'PAYMENT_ADVISE',
              voucherNo: String(existing.entryNo),
              voucherDate: adviseDate,
              partyId: postAccount === 'PARTY' ? partyId : null,
              supplierId: postAccount === 'SUPPLIER' ? supplierId : null,
              debitAmount: postAccount === 'SUPPLIER' ? netAmount : 0,
              creditAmount: postAccount === 'PARTY' ? netAmount : 0,
              narration:
                cleanStr(body.longNarration) ??
                cleanStr(body.narrRemark) ??
                `Payment Advise #${existing.entryNo} (${party.name} -> ${supplier.name})`,
              referenceId: id,
            },
          });
        }

        if (allAffectedInvoiceIds.length > 0) {
          await recomputeInvoicePaymentStatuses(tx, allAffectedInvoiceIds);
        }

        return payment;
      },
      { timeout: 15000 },
    );

    invalidateWorkspaceCache();
    const nextEntryNo = await getNextPaymentAdviseEntryNo(ctx.companyId, ctx.financialYearId);
    res.json({ item: updated, nextEntryNo });
  } catch (err) {
    next(err);
  }
});

paymentAdvisesRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await getActiveContext();
    const id = paramStr(req.params.id);

    const existing = await prisma.paymentAdvise.findFirst({
      where: { id, companyId: ctx.companyId, financialYearId: ctx.financialYearId },
      select: {
        id: true,
        adjustments: { select: { invoiceId: true } },
      },
    });
    if (!existing) {
      res.status(404).json({ error: 'Payment Advise not found.' });
      return;
    }

    const affectedInvoiceIds = existing.adjustments
      .map((a) => a.invoiceId)
      .filter((invId): invId is string => Boolean(invId));

    await prisma.$transaction(
      async (tx) => {
        await tx.ledgerEntry.deleteMany({
          where: { voucherType: 'PAYMENT_ADVISE', referenceId: id },
        });
        await tx.paymentAdvise.delete({ where: { id } });
        if (affectedInvoiceIds.length > 0) {
          await recomputeInvoicePaymentStatuses(tx, affectedInvoiceIds);
        }
      },
      { timeout: 15000 },
    );

    invalidateWorkspaceCache();
    const nextEntryNo = await getNextPaymentAdviseEntryNo(ctx.companyId, ctx.financialYearId);
    res.json({ deleted: true, nextEntryNo });
  } catch (err) {
    next(err);
  }
});
