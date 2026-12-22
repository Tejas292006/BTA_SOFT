import React, { useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';

export interface OrderBillDto {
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
  status: 'DRAFT' | 'CONFIRMED' | 'PARTIAL' | 'SETTLED' | 'CANCELLED';
}

export interface OrderSettlementGroupDto {
  offerId: string;
  offerEntryNo: number;
  offerNo: string;
  suppOfferNo: string;
  offerDate: string;
  supplierId: string;
  supplierName: string;
  offerStatus: 'DRAFT' | 'CONFIRMED' | 'PARTIAL' | 'SETTLED' | 'CANCELLED';
  orderedValue: number;
  billedAmount: number;
  billsPaidAmount: number;
  directAdvancePaid: number;
  totalPaid: number;
  billsDueAmount: number;
  unbilledValue: number;
  isSettled: boolean;
  bills: OrderBillDto[];
}

export interface PendingPartySummaryDto {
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

export interface PendingOrdersTotalsDto {
  totalOrderedValue: number;
  totalBilledAmount: number;
  totalPrevPaid: number;
  totalDue: number;
  pendingOrderCount: number;
  pendingBillCount: number;
}

export interface ActiveAdjustmentSummary {
  invoiceId?: string;
  offerId?: string;
  adjAmount: string;
}

interface OrderPaymentSettlementCardProps {
  partySelected: boolean;
  supplierSelected: boolean;
  loading: boolean;
  orders: OrderSettlementGroupDto[];
  unlinkedBills: OrderBillDto[];
  summaries: PendingPartySummaryDto[];
  totals: PendingOrdersTotalsDto;
  activeAdjustments: ActiveAdjustmentSummary[];
  onSelectPartySupplier: (partyId: string, supplierId: string) => void;
  onToggleBill: (bill: OrderBillDto, checked: boolean) => void;
  onSettleFullOrder: (order: OrderSettlementGroupDto) => void;
  onAllocateOrderAmount: (order: OrderSettlementGroupDto, amount: number) => void;
  onAddOrderAdvance: (order: OrderSettlementGroupDto) => void;
  onAutoAllocateAll: (amount: number) => void;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
}

/**
 * Displays Finish Offer (Order) groups and their Bills/Invoices for order-wise payment
 * settlement, partial payment tracking, and live remaining dues.
 */
export const OrderPaymentSettlementCard: React.FC<OrderPaymentSettlementCardProps> = ({
  partySelected,
  supplierSelected,
  loading,
  orders,
  unlinkedBills,
  summaries,
  totals,
  activeAdjustments,
  onSelectPartySupplier,
  onToggleBill,
  onSettleFullOrder,
  onAllocateOrderAmount,
  onAddOrderAdvance,
  onAutoAllocateAll,
}) => {
  const [showSettled, setShowSettled] = useState(false);
  const [globalPayInput, setGlobalPayInput] = useState('');
  const [orderPayInputs, setOrderPayInputs] = useState<Record<string, string>>({});

  const payingNowTotal = activeAdjustments.reduce(
    (sum, r) => sum + (parseFloat(r.adjAmount) || 0),
    0,
  );

  const payingByInvoice = new Map<string, number>();
  const advanceByOffer = new Map<string, number>();
  for (const row of activeAdjustments) {
    const amt = parseFloat(row.adjAmount) || 0;
    if (row.invoiceId) {
      payingByInvoice.set(row.invoiceId, (payingByInvoice.get(row.invoiceId) ?? 0) + amt);
    } else if (row.offerId) {
      advanceByOffer.set(row.offerId, (advanceByOffer.get(row.offerId) ?? 0) + amt);
    }
  }

  const totalBillSettling = Array.from(payingByInvoice.values()).reduce((s, v) => s + v, 0);
  const duesAfterPayment = Math.max(0, Number((totals.totalDue - totalBillSettling).toFixed(2)));

  if (!partySelected) {
    return (
      <Card className="flex flex-col min-h-0 max-h-[42%]">
        <CardHeader
          title="Order-Wise Pending Dues & Settlement"
          subtitle="Select a Party (and Supplier) above, or load a pending Party/Supplier account below"
          icon="receipt_long"
          action={<Badge tone="neutral">{summaries.length} Accounts with Dues</Badge>}
        />
        {loading ? (
          <div className="px-4 py-3 text-xs text-slate-500">Loading pending dues summary...</div>
        ) : summaries.length === 0 ? (
          <div className="px-4 py-3 text-xs text-slate-500">
            No pending unpaid invoices found. Select a Party &amp; Supplier to view Finish Offers or record an advance.
          </div>
        ) : (
          <div className="overflow-auto flex-1 min-h-0">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="bg-slate-50 border-y border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2">Party</th>
                  <th className="px-3 py-2">Supplier</th>
                  <th className="px-3 py-2 text-right">Pending Bills</th>
                  <th className="px-3 py-2 text-right">Total Billed</th>
                  <th className="px-3 py-2 text-right">Paid</th>
                  <th className="px-3 py-2 text-right">Dues</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summaries.map((s) => (
                  <tr key={`${s.partyId}-${s.supplierId}`} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {s.partyName}
                      {s.partyCity ? <span className="text-slate-400"> ({s.partyCity})</span> : null}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {s.supplierName}
                      {s.supplierCity ? (
                        <span className="text-slate-400"> ({s.supplierCity})</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-700">
                      {s.pendingBillCount}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-700">
                      ₹{s.totalBilled.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-700">
                      ₹{s.totalPaid.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-amber-700">
                      ₹{s.totalDue.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        icon="arrow_forward"
                        onClick={() => onSelectPartySupplier(s.partyId, s.supplierId)}
                      >
                        Load Orders &amp; Bills
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    );
  }

  const visibleOrders = showSettled
    ? orders
    : orders.filter(
        (o) =>
          !o.isSettled ||
          o.bills.some((b) => payingByInvoice.has(b.invoiceId)) ||
          advanceByOffer.has(o.offerId),
      );

  const visibleUnlinkedBills = showSettled
    ? unlinkedBills
    : unlinkedBills.filter((b) => b.dueAmount > 0.009 || payingByInvoice.has(b.invoiceId));

  const renderBillRow = (bill: OrderBillDto, offerNoLabel?: string) => {
    const isSelected = payingByInvoice.has(bill.invoiceId);
    const payingNow = payingByInvoice.get(bill.invoiceId) ?? 0;
    const dueAfter = Math.max(0, Number((bill.dueAmount - payingNow).toFixed(2)));
    const billSettled = bill.dueAmount <= 0.009;

    return (
      <tr
        key={bill.invoiceId}
        className={isSelected ? 'bg-brand-50/40' : 'hover:bg-slate-50/80'}
      >
        <td className="px-3 py-2 text-center">
          <input
            type="checkbox"
            checked={isSelected}
            disabled={billSettled && !isSelected}
            aria-label={`Select bill #${bill.entryNo}`}
            onChange={(e) => onToggleBill(bill, e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500 disabled:opacity-40"
          />
        </td>
        <td className="px-3 py-2 whitespace-nowrap">
          <div className="font-mono font-semibold text-slate-900">
            Bill #{bill.entryNo}
            {bill.suppBillNo ? (
              <span className="text-slate-500 font-normal"> ({bill.suppBillNo})</span>
            ) : null}
          </div>
          {!supplierSelected && (
            <div className="text-[11px] text-slate-500">{bill.supplierName}</div>
          )}
        </td>
        <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
          {formatShortDate(bill.billDate)}
        </td>
        <td className="px-3 py-2 text-xs text-slate-600 whitespace-nowrap">
          {offerNoLabel ?? (bill.linkedOfferNos.length > 0 ? bill.linkedOfferNos.join(', ') : 'Direct')}
        </td>
        <td className="px-3 py-2 text-right font-mono text-slate-700 whitespace-nowrap">
          ₹{bill.netAmount.toFixed(2)}
        </td>
        <td className="px-3 py-2 text-right font-mono text-emerald-700 whitespace-nowrap">
          ₹{bill.prevPaidAmount.toFixed(2)}
        </td>
        <td className="px-3 py-2 text-right font-mono whitespace-nowrap">
          <Badge tone={billSettled ? 'emerald' : 'amber'}>
            ₹{bill.dueAmount.toFixed(2)}
          </Badge>
        </td>
        <td className="px-3 py-2 whitespace-nowrap">
          {isSelected ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] text-slate-700">
                Paying: <strong>₹{payingNow.toFixed(2)}</strong>
              </span>
              {dueAfter > 0.009 ? (
                <Badge tone="amber">Due: ₹{dueAfter.toFixed(2)} (Partial)</Badge>
              ) : (
                <Badge tone="emerald">Settled</Badge>
              )}
            </div>
          ) : (
            <Badge
              tone={
                bill.status === 'SETTLED'
                  ? 'emerald'
                  : bill.status === 'PARTIAL'
                  ? 'amber'
                  : 'neutral'
              }
            >
              {bill.status === 'SETTLED'
                ? 'Settled'
                : bill.status === 'PARTIAL'
                ? 'Partial Due'
                : 'Unpaid'}
            </Badge>
          )}
        </td>
      </tr>
    );
  };

  return (
    <Card className="flex flex-col min-h-0 flex-1">
      <CardHeader
        title="Order-Wise Bills & Dues Settlement"
        subtitle="Settle payments per Finish Offer (Order) and its Bills — paying less automatically keeps remaining dues open"
        icon="local_offer"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={totals.totalDue > 0.009 ? 'amber' : 'emerald'}>
              Total Dues: ₹{totals.totalDue.toFixed(2)}
            </Badge>
            {payingNowTotal > 0 && (
              <>
                <Badge tone="brand">Settling: ₹{payingNowTotal.toFixed(2)}</Badge>
                <Badge tone={duesAfterPayment > 0.009 ? 'amber' : 'emerald'}>
                  Dues After: ₹{duesAfterPayment.toFixed(2)}
                </Badge>
              </>
            )}
            <Button
              variant="ghost"
              size="sm"
              icon={showSettled ? 'visibility_off' : 'visibility'}
              onClick={() => setShowSettled((v) => !v)}
            >
              {showSettled ? 'Hide Settled' : 'Show Settled'}
            </Button>
          </div>
        }
      />

      {/* Order-wise Auto-Allocate Toolbar */}
      <div className="shrink-0 px-3 py-1.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span>
            Orders: <strong className="font-mono text-slate-900">{orders.length}</strong>
          </span>
          <span>
            Pending Bills: <strong className="font-mono text-slate-900">{totals.pendingBillCount}</strong>
          </span>
          <span>
            Billed Total: <strong className="font-mono text-slate-900">₹{totals.totalBilledAmount.toFixed(2)}</strong>
          </span>
          <span>
            Prev. Paid: <strong className="font-mono text-emerald-700">₹{totals.totalPrevPaid.toFixed(2)}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min="0"
            step="0.01"
            value={globalPayInput}
            onChange={(e) => setGlobalPayInput(e.target.value)}
            placeholder="Pay amt (e.g. 5000)"
            aria-label="Total amount to settle order-wise"
            className="h-7 w-36 rounded-md border border-slate-200 bg-white px-2 text-right font-mono text-xs tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <Button
            variant="primary"
            size="sm"
            icon="auto_fix_high"
            disabled={!globalPayInput || parseFloat(globalPayInput) <= 0}
            onClick={() => {
              const amt = parseFloat(globalPayInput) || 0;
              if (amt > 0) {
                onAutoAllocateAll(amt);
                setGlobalPayInput('');
              }
            }}
          >
            Auto-Settle Order-wise
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="px-4 py-3 text-xs text-slate-500">Loading Finish Offers &amp; Bills...</div>
      ) : visibleOrders.length === 0 && visibleUnlinkedBills.length === 0 ? (
        <div className="px-4 py-3 text-xs text-slate-500">
          No pending orders or unpaid bills found for this selection. Toggle &ldquo;Show Settled&rdquo; to inspect cleared orders, or add an On-Account / Advance row below.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-auto flex-1 min-h-0">
          {visibleOrders.map((order) => {
            const orderBillsPaying = order.bills.reduce(
              (s, b) => s + (payingByInvoice.get(b.invoiceId) ?? 0),
              0,
            );
            const orderDirectAdv = advanceByOffer.get(order.offerId) ?? 0;
            const orderDueAfter = Math.max(
              0,
              Number((order.billsDueAmount - orderBillsPaying).toFixed(2)),
            );
            const visibleBills = showSettled
              ? order.bills
              : order.bills.filter(
                  (b) => b.dueAmount > 0.009 || payingByInvoice.has(b.invoiceId),
                );
            const orderAmtStr = orderPayInputs[order.offerId] ?? '';

            return (
              <div key={order.offerId} className="bg-white">
                {/* Order Header */}
                <div className="px-4 py-2.5 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <Badge tone="brand">
                      Order #{order.offerEntryNo}
                      {order.offerNo && order.offerNo !== String(order.offerEntryNo)
                        ? ` (${order.offerNo})`
                        : ''}
                    </Badge>
                    <span className="font-mono text-slate-500">
                      {formatShortDate(order.offerDate)}
                    </span>
                    {!supplierSelected && (
                      <span className="font-medium text-slate-700">{order.supplierName}</span>
                    )}
                    <span className="text-slate-500">
                      Order Val:{' '}
                      <strong className="font-mono text-slate-800">
                        ₹{order.orderedValue.toFixed(2)}
                      </strong>
                    </span>
                    <span className="text-slate-500">
                      Billed:{' '}
                      <strong className="font-mono text-slate-800">
                        ₹{order.billedAmount.toFixed(2)}
                      </strong>
                    </span>
                    <span className="text-slate-500">
                      Paid:{' '}
                      <strong className="font-mono text-emerald-700">
                        ₹{order.totalPaid.toFixed(2)}
                      </strong>
                    </span>
                    <Badge tone={order.billsDueAmount > 0.009 ? 'amber' : 'emerald'}>
                      Order Due: ₹{order.billsDueAmount.toFixed(2)}
                    </Badge>
                    {(orderBillsPaying > 0 || orderDirectAdv > 0) && (
                      <Badge tone={orderDueAfter > 0.009 ? 'amber' : 'emerald'}>
                        After Pay: ₹{orderDueAfter.toFixed(2)}
                      </Badge>
                    )}
                    {order.bills.length === 0 && order.unbilledValue > 0 && (
                      <Badge tone="neutral">
                        Unbilled Order: ₹{order.unbilledValue.toFixed(2)}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={orderAmtStr}
                      onChange={(e) =>
                        setOrderPayInputs((prev) => ({
                          ...prev,
                          [order.offerId]: e.target.value,
                        }))
                      }
                      placeholder="Order pay ₹"
                      aria-label={`Pay amount for Order #${order.offerEntryNo}`}
                      className="h-7 w-28 rounded-md border border-slate-200 bg-white px-2 text-right font-mono text-xs tabular-nums focus:border-brand-500 focus:outline-none"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!orderAmtStr || parseFloat(orderAmtStr) <= 0}
                      onClick={() => {
                        const amt = parseFloat(orderAmtStr) || 0;
                        if (amt > 0) {
                          onAllocateOrderAmount(order, amt);
                          setOrderPayInputs((prev) => ({ ...prev, [order.offerId]: '' }));
                        }
                      }}
                    >
                      Pay Order
                    </Button>
                    {order.billsDueAmount > 0.009 ? (
                      <Button
                        variant="outline"
                        size="sm"
                        icon="done_all"
                        onClick={() => onSettleFullOrder(order)}
                      >
                        Settle Full Order
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        icon="add"
                        onClick={() => onAddOrderAdvance(order)}
                      >
                        Order Advance
                      </Button>
                    )}
                  </div>
                </div>

                {/* Order's Bills Table */}
                {visibleBills.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-y border-slate-100 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <th className="w-10 px-3 py-1.5 text-center">Sel</th>
                          <th className="px-3 py-1.5">Bill / Invoice #</th>
                          <th className="px-3 py-1.5">Bill Date</th>
                          <th className="px-3 py-1.5">Offer Ref</th>
                          <th className="px-3 py-1.5 text-right">Bill Amt</th>
                          <th className="px-3 py-1.5 text-right">Prev. Paid</th>
                          <th className="px-3 py-1.5 text-right">Pending Due</th>
                          <th className="px-3 py-1.5">Settlement / Dues After</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleBills.map((bill) =>
                          renderBillRow(
                            bill,
                            `Order #${order.offerEntryNo}${order.offerNo && order.offerNo !== String(order.offerEntryNo) ? ` (${order.offerNo})` : ''}`,
                          ),
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-4 py-2 text-[11px] text-slate-500">
                    {order.bills.length === 0
                      ? 'No sales invoices raised against this Finish Offer yet. Use "Pay Order" or "Order Advance" to record an order-wise advance.'
                      : 'All bills in this order are settled.'}
                  </div>
                )}
              </div>
            );
          })}

          {visibleUnlinkedBills.length > 0 && (
            <div className="bg-white">
              <div className="px-4 py-2.5 bg-amber-50/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <Badge tone="amber">Direct / Unlinked Bills</Badge>
                  <span className="text-slate-600">
                    Bills created without linking a Finish Offer item
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-y border-slate-100 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="w-10 px-3 py-1.5 text-center">Sel</th>
                      <th className="px-3 py-1.5">Bill / Invoice #</th>
                      <th className="px-3 py-1.5">Bill Date</th>
                      <th className="px-3 py-1.5">Offer Ref</th>
                      <th className="px-3 py-1.5 text-right">Bill Amt</th>
                      <th className="px-3 py-1.5 text-right">Prev. Paid</th>
                      <th className="px-3 py-1.5 text-right">Pending Due</th>
                      <th className="px-3 py-1.5">Settlement / Dues After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleUnlinkedBills.map((bill) => renderBillRow(bill))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};
