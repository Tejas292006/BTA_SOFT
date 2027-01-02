import { DocumentStatus, Prisma } from '@prisma/client';

export interface OfferItemBalanceInput {
  quantity: Prisma.Decimal | number | string;
  cancelQty: Prisma.Decimal | number | string;
  pcs: Prisma.Decimal | number | string;
  kgs?: Prisma.Decimal | number | string;
  qtyType: string;
  isCleared: boolean;
  invoiceItems: Array<{
    pcs: Prisma.Decimal | number | string;
    meters: Prisma.Decimal | number | string;
    kgs?: Prisma.Decimal | number | string;
    bales?: Prisma.Decimal | number | string | null;
  }>;
}

/**
 * Computes ordered, billed, and remaining quantities (plus independent Pcs & Kg balances)
 * for a FinishOfferItem so partial invoices always carry forward accurate remaining counts.
 */
export function computeOfferItemBalance(item: OfferItemBalanceInput): {
  orderedQty: number;
  billedQty: number;
  remainingQty: number;
  orderedPcs: number;
  billedPcs: number;
  remainingPcs: number;
  remainingKgs: number;
  isCompleted: boolean;
} {
  const baseOrder = Number(item.quantity) > 0 ? Number(item.quantity) : Number(item.pcs);
  const orderedQty = Math.max(0, Number((baseOrder - Number(item.cancelQty)).toFixed(2)));
  const unitUpper = (item.qtyType || '').trim().toUpperCase();
  const isPcs = unitUpper === 'PCS' || unitUpper === 'PIECE' || unitUpper === 'PIECES';
  const isKg = unitUpper === 'KG' || unitUpper === 'KGS' || unitUpper === 'KILOGRAM';
  const isBale = unitUpper === 'BALE' || unitUpper === 'BALES';

  const billedPcs = Number(
    item.invoiceItems.reduce((sum, inv) => sum + Number(inv.pcs ?? 0), 0).toFixed(2),
  );
  const orderedPcs = Math.max(0, Number(Number(item.pcs ?? 0).toFixed(2)));
  const remainingPcs = item.isCleared
    ? 0
    : Math.max(0, Number((orderedPcs - billedPcs).toFixed(2)));

  const billedKgs = Number(
    item.invoiceItems.reduce((sum, inv) => sum + Number(inv.kgs ?? 0), 0).toFixed(2),
  );
  const orderedKgs = Math.max(0, Number(Number(item.kgs ?? 0).toFixed(2)));
  const remainingKgs = item.isCleared
    ? 0
    : Math.max(0, Number((orderedKgs - billedKgs).toFixed(2)));

  const billedQty = Number(
    item.invoiceItems
      .reduce((sum, inv) => {
        if (isPcs) {
          const val = Number(inv.pcs) > 0 ? Number(inv.pcs) : Number(inv.meters);
          return sum + val;
        }
        if (isKg) {
          const val = Number(inv.kgs ?? 0) > 0 ? Number(inv.kgs ?? 0) : Number(inv.meters);
          return sum + val;
        }
        if (isBale) {
          const val = Number(inv.bales ?? 0) > 0 ? Number(inv.bales ?? 0) : 0;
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
    orderedPcs,
    billedPcs,
    remainingPcs,
    remainingKgs,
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
            select: { pcs: true, meters: true, kgs: true, bales: true },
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
