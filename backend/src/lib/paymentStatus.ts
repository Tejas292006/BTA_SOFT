import { DocumentStatus, Prisma } from '@prisma/client';

/**
 * Recomputes paidAmount, balanceAmount, and DocumentStatus (CONFIRMED / PARTIAL / SETTLED)
 * for the given FinishSalesInvoice IDs based on active PaymentAdvise and GoodsReturn adjustments.
 */
export async function recomputeInvoicePaymentStatuses(
  tx: Prisma.TransactionClient,
  invoiceIds: string[],
): Promise<void> {
  const uniqueIds = Array.from(new Set(invoiceIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const invoices = await tx.finishSalesInvoice.findMany({
    where: { id: { in: uniqueIds }, status: { not: 'CANCELLED' } },
    select: {
      id: true,
      netAmount: true,
      paidAmount: true,
      balanceAmount: true,
      status: true,
      paymentAdjs: {
        where: { paymentAdvise: { status: { not: 'CANCELLED' } } },
        select: { adjAmount: true },
      },
      goodsReturnAdjs: {
        where: { goodsReturn: { status: { not: 'CANCELLED' } } },
        select: { adjustmentAmount: true },
      },
    },
  });

  for (const inv of invoices) {
    const netAmount = Number(inv.netAmount);
    const paymentSum = inv.paymentAdjs.reduce((sum, adj) => sum + Number(adj.adjAmount), 0);
    const grSum = inv.goodsReturnAdjs.reduce((sum, adj) => sum + Number(adj.adjustmentAmount), 0);
    const paidAmount = Number((paymentSum + grSum).toFixed(2));
    const rawBalance = Number((netAmount - paidAmount).toFixed(2));
    const balanceAmount = rawBalance <= 0.009 ? 0 : rawBalance;

    let nextStatus: DocumentStatus = 'CONFIRMED';
    if (netAmount <= 0 && paidAmount <= 0) {
      nextStatus = 'CONFIRMED';
    } else if (balanceAmount <= 0 && paidAmount > 0) {
      nextStatus = 'SETTLED';
    } else if (paidAmount > 0) {
      nextStatus = 'PARTIAL';
    }

    if (
      Number(inv.paidAmount) !== paidAmount ||
      Number(inv.balanceAmount) !== balanceAmount ||
      inv.status !== nextStatus
    ) {
      await tx.finishSalesInvoice.update({
        where: { id: inv.id },
        data: {
          paidAmount,
          balanceAmount,
          status: nextStatus,
        },
      });
    }
  }
}
