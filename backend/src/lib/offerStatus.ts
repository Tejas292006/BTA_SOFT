import { DocumentStatus, Prisma } from '@prisma/client';

export interface OfferItemBalanceInput {
  quantity: Prisma.Decimal | number | string;
  cancelQty: Prisma.Decimal | number | string;
  pcs: Prisma.Decimal | number | string;
  qtyType: string;
  isCleared: boolean;
  invoiceItems: Array<{
    pcs: Prisma.Decimal | number | string;
    meters: Prisma.Decimal | number | string;
  }>;
}

/**
 * Computes ordered, billed, and remaining quantities for a FinishOfferItem.
 */
export function computeOfferItemBalance(item: OfferItemBalanceInput): {
  orderedQty: number;
  billedQty: number;
  remainingQty: number;
  isCompleted: boolean;
} {
  const baseOrder = Number(item.quantity) > 0 ? Number(item.quantity) : Number(item.pcs);
  const orderedQty = Math.max(0, Number((baseOrder - Number(item.cancelQty)).toFixed(2)));

  const billedQty = Number(
    item.invoiceItems
      .reduce((sum, inv) => {
        if (item.qtyType === 'PCS') {
          const val = Number(inv.pcs) > 0 ? Number(inv.pcs) : Number(inv.meters);
          return sum + val;
        }
        return sum + Number(inv.meters);
      }, 0)
      .toFixed(2),
  );

  const remainingQty = item.isCleared
    ? 0
    : Math.max(0, Number((orderedQty - billedQty).toFixed(2)));

  return {
    orderedQty,
    billedQty,
    remainingQty,
    isCompleted: item.isCleared || remainingQty <= 0,
  };
}

/**
 * Recomputes and updates DocumentStatus (CONFIRMED / PARTIAL / SETTLED) for the given FinishOffer IDs.
 */
export async function recomputeOfferStatuses(
  tx: Prisma.TransactionClient,
  offerIds: string[],
): Promise<void> {
  const uniqueIds = Array.from(new Set(offerIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const offers = await tx.finishOffer.findMany({
    where: { id: { in: uniqueIds }, status: { not: 'CANCELLED' } },
    include: {
      items: {
        include: {
          invoiceItems: {
            select: { pcs: true, meters: true },
          },
        },
      },
    },
  });

  for (const offer of offers) {
    if (offer.items.length === 0) continue;

    let allCompleted = true;
    let anyActivity = false;

    for (const item of offer.items) {
      const bal = computeOfferItemBalance(item);
      if (!bal.isCompleted) allCompleted = false;
      if (bal.billedQty > 0 || item.isCleared) anyActivity = true;
    }

    const nextStatus: DocumentStatus = allCompleted
      ? 'SETTLED'
      : anyActivity
      ? 'PARTIAL'
      : 'CONFIRMED';

    if (offer.status !== nextStatus) {
      await tx.finishOffer.update({
        where: { id: offer.id },
        data: { status: nextStatus },
      });
    }
  }
}
