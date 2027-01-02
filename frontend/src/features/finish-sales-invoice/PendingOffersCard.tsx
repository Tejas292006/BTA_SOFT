import React, { useEffect, useRef, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';

export interface PendingOfferItemDto {
  offerItemId: string;
  offerId: string;
  offerEntryNo: number;
  offerNo: string;
  suppOfferNo: string;
  offerDate: string;
  caseIdNo: string;
  despatch: string;
  transportId: string;
  transportName: string;
  agentId: string;
  agentName: string;
  suppAgentId: string;
  suppAgentName: string;
  subAgentId: string;
  subAgentName: string;
  salesManId: string;
  salesManName: string;
  sno: number;
  itemName: string;
  categoryName?: string;
  cut: number | null;
  cutName?: string;
  shadeDet: string;
  pcs: number;
  kgs?: number;
  qtyType: string;
  rateOn?: string;
  rate: number;
  amount?: number;
  remark: string;
  isCleared: boolean;
  orderedQty: number;
  billedQty: number;
  remainingQty: number;
  orderedPcs?: number;
  billedPcs?: number;
  remainingPcs?: number;
  remainingKgs?: number;
  isCompleted: boolean;
}

export interface LinkedInvoiceRowSummary {
  offerItemId?: string;
  bales: string;
  pcs: string;
  meters: string;
  kgs?: string;
  rtOn: string;
  forceComplete: string;
}

interface PendingOffersCardProps {
  partySelected: boolean;
  supplierSelected: boolean;
  loading: boolean;
  pendingItems: PendingOfferItemDto[];
  completedItems: PendingOfferItemDto[];
  invoiceRows: LinkedInvoiceRowSummary[];
  onAddOfferItem: (offerItem: PendingOfferItemDto) => void;
  onRemoveOfferItem: (offerItemId: string) => void;
  onToggleForceCompleteInInvoice: (offerItemId: string, forceComplete: boolean) => void;
  onForceCompleteDirectly: (offerItem: PendingOfferItemDto) => Promise<void>;
  onAddAllPending: () => void;
  onCloseModal?: () => void;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
}

/**
 * Displays pending Finish Offer orders for the selected Party + Supplier,
 * allowing partial billing, remaining quantity tracking, and Force Complete.
 */
export const PendingOffersCard: React.FC<PendingOffersCardProps> = ({
  partySelected,
  supplierSelected,
  loading,
  pendingItems,
  completedItems,
  invoiceRows,
  onAddOfferItem,
  onRemoveOfferItem,
  onToggleForceCompleteInInvoice,
  onForceCompleteDirectly,
  onAddAllPending,
  onCloseModal,
}) => {
  const [showCompleted, setShowCompleted] = useState(false);
  const [forcingId, setForcingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, []);

  if (!partySelected || !supplierSelected) {
    return (
      <Card className="shrink-0">
        <CardHeader
          title="Finish Offer Orders"
          icon="local_offer"
          action={<Badge tone="neutral">Select Party & Supplier</Badge>}
        />
      </Card>
    );
  }

  const handleDirectForceComplete = async (item: PendingOfferItemDto) => {
    setForcingId(item.offerItemId);
    try {
      await onForceCompleteDirectly(item);
    } finally {
      setForcingId(null);
    }
  };

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const matchesSearch = (item: PendingOfferItemDto) => {
    if (!normalizedSearch) return true;
    return [
      String(item.offerEntryNo),
      item.offerNo,
      item.suppOfferNo,
      item.itemName,
      item.shadeDet,
      item.despatch,
      item.transportName,
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedSearch);
  };
  const visiblePending = pendingItems.filter(matchesSearch);
  const visibleCompleted = completedItems.filter(matchesSearch);

  useEffect(() => {
    if (!onCloseModal) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onCloseModal();
        return;
      }
      if (visiblePending.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setActiveIdx((i) => Math.min(visiblePending.length - 1, i + 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setActiveIdx((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const target = visiblePending[activeIdx] ?? visiblePending[0];
        if (!target) return;
        const alreadySelected = invoiceRows.some((r) => r.offerItemId === target.offerItemId);
        if (!alreadySelected) {
          onAddOfferItem(target);
        } else {
          onCloseModal();
        }
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [onCloseModal, visiblePending, activeIdx, invoiceRows, onAddOfferItem]);

  return (
    <Card className="flex flex-col shrink-0 overflow-hidden">
      <CardHeader
        title="Finish Offer Orders"
        icon="local_offer"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setActiveIdx(0);
                }}
                placeholder="Search Offer #, Item..."
                className="h-7 w-44 sm:w-52 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <Badge tone={pendingItems.length > 0 ? 'amber' : 'emerald'}>
              {pendingItems.length} Pending
            </Badge>
            {completedItems.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                icon={showCompleted ? 'visibility_off' : 'visibility'}
                onClick={() => setShowCompleted((v) => !v)}
              >
                {showCompleted ? 'Hide Completed' : `Completed (${completedItems.length})`}
              </Button>
            )}
            {pendingItems.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                icon="playlist_add"
                onClick={onAddAllPending}
              >
                Add All Pending
              </Button>
            )}
          </div>
        }
      />

      {loading ? (
        <div className="px-3 py-2 text-xs text-slate-500">Loading Finish Offer orders...</div>
      ) : visiblePending.length === 0 && (!showCompleted || visibleCompleted.length === 0) ? (
        <div className="px-3 py-2 text-xs text-slate-500 flex items-center justify-between">
          <span>
            {normalizedSearch
              ? 'No Finish Offer orders match your search.'
              : 'No pending Finish Offer orders found for this Party and Supplier.'}
          </span>
        </div>
      ) : (
        <div className="overflow-y-auto overflow-x-hidden max-h-[55vh]">
          <table className="w-full border-collapse text-left text-[10.5px]">
            <thead className="sticky top-0 z-10 bg-slate-50">
              <tr className="bg-slate-50 border-y border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <th className="w-10 px-3 py-2 text-center">Sel</th>
                <th className="px-3 py-2 whitespace-nowrap">Offer # / Date</th>
                <th className="px-3 py-2 whitespace-nowrap">Item / Cut / Shade</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">Ordered</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">Prev. Billed</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">Remaining</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">Rate</th>
                <th className="px-3 py-2 whitespace-nowrap">Invoice Status / Force Complete</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visiblePending.map((item, idx) => {
                const isActive = idx === activeIdx;
                const linkedRows = invoiceRows.filter((r) => r.offerItemId === item.offerItemId);
                const isSelected = linkedRows.length > 0;
                const qtyUnit = (item.qtyType || '').trim().toUpperCase();
                const currentBillQty = linkedRows.reduce((sum, r) => {
                  if (qtyUnit === 'PCS' || qtyUnit === 'PIECE' || qtyUnit === 'PIECES') {
                    return sum + (parseFloat(r.pcs) || 0);
                  }
                  if (qtyUnit === 'KG' || qtyUnit === 'KGS' || qtyUnit === 'KILOGRAM') {
                    return sum + (parseFloat(r.kgs ?? '') || 0);
                  }
                  if (qtyUnit === 'BALE' || qtyUnit === 'BALES') {
                    return sum + (parseFloat(r.bales) || 0);
                  }
                  return sum + (parseFloat(r.meters) || 0);
                }, 0);
                const isForceComplete = linkedRows.some((r) => r.forceComplete === 'YES');
                const afterSaveRemaining = isForceComplete
                  ? 0
                  : Math.max(0, Number((item.remainingQty - currentBillQty).toFixed(2)));

                return (
                  <tr
                    key={item.offerItemId}
                    onMouseEnter={() => setActiveIdx(idx)}
                    className={
                      isActive
                        ? 'bg-sky-100/80 ring-1 ring-inset ring-sky-300'
                        : isSelected
                        ? 'bg-brand-50/40'
                        : 'hover:bg-slate-50/80'
                    }
                  >
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        aria-label={`Select offer #${item.offerEntryNo} ${item.itemName}`}
                        onChange={(e) => {
                          if (e.target.checked) {
                            onAddOfferItem(item);
                          } else {
                            onRemoveOfferItem(item.offerItemId);
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500"
                      />
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">
                        #{item.offerEntryNo}
                        {item.offerNo && item.offerNo !== String(item.offerEntryNo)
                          ? ` (${item.offerNo})`
                          : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {formatShortDate(item.offerDate)}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-900">{item.itemName}</div>
                      <div className="text-[11px] text-slate-500">
                        {[
                          item.cutName || (item.cut !== null ? String(item.cut) : null)
                            ? `Cut: ${item.cutName || item.cut}`
                            : null,
                          item.shadeDet ? `Shade: ${item.shadeDet}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-700 whitespace-nowrap">
                      {item.orderedQty.toFixed(2)} {item.qtyType}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-600 whitespace-nowrap">
                      {item.billedQty.toFixed(2)} {item.qtyType}
                    </td>
                    <td className="px-3 py-2 text-right font-mono whitespace-nowrap">
                      <Badge tone="amber">
                        {item.remainingQty.toFixed(2)} {item.qtyType}
                      </Badge>
                      {item.orderedPcs !== undefined && item.orderedPcs > 0 && item.qtyType.toUpperCase() !== 'PCS' && (
                        <div className="text-[10px] text-slate-600 mt-0.5">
                          {(item.remainingPcs ?? item.orderedPcs).toFixed(0)} Pcs rem.
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-800 whitespace-nowrap">
                      ₹{item.rate.toFixed(2)}
                    </td>
                    <td className="px-3 py-2">
                      {isSelected ? (
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-[11px] text-slate-700">
                            Billing: <strong>{currentBillQty.toFixed(2)}</strong>
                          </span>
                          {afterSaveRemaining > 0 ? (
                            <Badge tone="amber">
                              {afterSaveRemaining.toFixed(2)} rem. next
                            </Badge>
                          ) : (
                            <Badge tone="emerald">
                              {isForceComplete ? 'Force Completed' : 'Full Completed'}
                            </Badge>
                          )}
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-rose-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isForceComplete}
                              onChange={(e) =>
                                onToggleForceCompleteInInvoice(item.offerItemId, e.target.checked)
                              }
                              className="h-3.5 w-3.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                            />
                            Force Complete
                          </label>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Not added to invoice</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {isSelected ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon="remove_circle_outline"
                            onClick={() => onRemoveOfferItem(item.offerItemId)}
                          >
                            Remove
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            icon="add_shopping_cart"
                            onClick={() => onAddOfferItem(item)}
                          >
                            Add
                          </Button>
                        )}
                        <Button
                          variant="danger"
                          size="sm"
                          icon="task_alt"
                          disabled={forcingId === item.offerItemId}
                          onClick={() => void handleDirectForceComplete(item)}
                        >
                          {forcingId === item.offerItemId ? '...' : 'Force Complete'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {showCompleted &&
                visibleCompleted.map((item) => (
                  <tr key={`done-${item.offerItemId}`} className="bg-slate-50/70 text-slate-500">
                    <td className="px-3 py-2 text-center">
                      <span className="material-symbols-rounded text-[16px] text-emerald-600">
                        check_circle
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono">
                      #{item.offerEntryNo} ({formatShortDate(item.offerDate)})
                    </td>
                    <td className="px-3 py-2">{item.itemName}</td>
                    <td className="px-3 py-2 text-right font-mono">
                      {item.orderedQty.toFixed(2)} {item.qtyType}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {item.billedQty.toFixed(2)} {item.qtyType}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">0.00 {item.qtyType}</td>
                    <td className="px-3 py-2 text-right font-mono">₹{item.rate.toFixed(2)}</td>
                    <td className="px-3 py-2" colSpan={2}>
                      <Badge tone="emerald">
                        {item.isCleared ? 'Force Completed' : 'Completed'}
                      </Badge>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};
