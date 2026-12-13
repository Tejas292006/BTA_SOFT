import React, { useEffect, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

export interface SavedPaymentAdviseDto {
  id: string;
  entryNo: number;
  adviseNo: string | null;
  adviseDate: string;
  partyId: string;
  supplierId: string;
  paymentMode: string;
  chqDdNo: string | null;
  chqDdDate: string | null;
  bankBranch: string | null;
  narrRemark: string | null;
  calculationIn: string;
  commPercent: string | number;
  commAmount: string | number;
  postAccount: string;
  postLedger: boolean;
  netAmount: string | number;
  totalAdjAmount: string | number;
  balanceAmount: string | number;
  longNarration: string | null;
  status: 'DRAFT' | 'CONFIRMED' | 'PARTIAL' | 'SETTLED' | 'CANCELLED';
  party: { id: string; name: string; city: string | null };
  supplier: { id: string; name: string; city: string | null };
  adjustments: Array<{
    id: string;
    srNo: number;
    adjustmentType: string;
    offerId: string | null;
    offerNo: string | null;
    invoiceId: string | null;
    billNo: string | null;
    billDate: string | null;
    adjAmount: string | number;
    billBalance: string | number;
    remark: string | null;
    offer?: {
      id: string;
      entryNo: number;
      offerNo: string | null;
      offerDate: string;
      status: string;
    } | null;
    invoice?: {
      id: string;
      entryNo: number;
      suppBillNo: string | null;
      billDate: string;
      netAmount: string | number;
      paidAmount: string | number;
      balanceAmount: string | number;
      status: string;
    } | null;
  }>;
  sundryBreakdown: {
    rdAmount: string | number;
    cdAmount: string | number;
    grAmount: string | number;
    agComm: string | number;
    ddComm: string | number;
    freight: string | number;
    insurance: string | number;
    claimShort: string | number;
    tdsAmount: string | number;
    tdsOnInt: string | number;
    interest: string | number;
    ddChqAmt: string | number;
    onAcAmt: string | number;
    alreadyPaid: string | number;
  } | null;
}

interface SavedPaymentAdvisesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPayment: (payment: SavedPaymentAdviseDto) => void;
  onDeletedPayment: (nextEntryNo: number, deletedEntryNo: number) => void;
}

function formatDisplayDate(isoDate: string): string {
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
}

function formatModeLabel(mode: string): string {
  return mode === 'NEFT_RTGS' ? 'NEFT/RTGS' : mode;
}

/**
 * Modal listing saved Payment Advises from PostgreSQL for View / Modify / Delete workflows.
 */
export const SavedPaymentAdvisesModal: React.FC<SavedPaymentAdvisesModalProps> = ({
  isOpen,
  onClose,
  onSelectPayment,
  onDeletedPayment,
}) => {
  const [items, setItems] = useState<SavedPaymentAdviseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch('/api/payment-advises')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load Payment Advises.');
        return data.items as SavedPaymentAdviseDto[];
      })
      .then((rows) => {
        if (!cancelled) {
          setItems(rows ?? []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load Payment Advises.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDelete = async (payment: SavedPaymentAdviseDto) => {
    setDeletingId(payment.id);
    try {
      const res = await fetch(`/api/payment-advises/${payment.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to delete Payment Advise.');
        setDeletingId(null);
        return;
      }
      setItems((prev) => prev.filter((p) => p.id !== payment.id));
      setDeletingId(null);
      onDeletedPayment(data.nextEntryNo ?? 1, payment.entryNo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete Payment Advise.');
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl bg-white rounded-2xl border border-slate-200 shadow-elevated overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 inline-flex items-center justify-center">
              <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
                payments
              </span>
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Saved Payment Advises
              </h3>
              <p className="text-[11px] text-slate-500">
                Select an entry to view, modify, or delete (deleting restores bill dues automatically)
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close saved payment advises"
            onClick={onClose}
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <span className="material-symbols-rounded text-[18px]">close</span>
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          {error && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Loading Payment Advises...
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No Payment Advises saved yet. Save an entry to see it here.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Entry #</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Party</th>
                    <th className="px-3 py-2.5">Supplier</th>
                    <th className="px-3 py-2.5">Mode</th>
                    <th className="px-3 py-2.5 text-right">Paid / Adj</th>
                    <th className="px-3 py-2.5 text-right">Remaining Due</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((p) => {
                    const dueAmt = Number(p.balanceAmount);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                          <Badge tone="amber">#{p.entryNo}</Badge>
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-600">
                          {formatDisplayDate(p.adviseDate)}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800">{p.party.name}</td>
                        <td className="px-3 py-2 text-slate-700">{p.supplier.name}</td>
                        <td className="px-3 py-2 text-slate-600">{formatModeLabel(p.paymentMode)}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">
                          ₹{Number(p.totalAdjAmount).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-amber-700">
                          ₹{dueAmt.toFixed(2)}
                        </td>
                        <td className="px-3 py-2">
                          <Badge
                            tone={
                              p.status === 'SETTLED'
                                ? 'emerald'
                                : p.status === 'PARTIAL'
                                ? 'amber'
                                : 'neutral'
                            }
                          >
                            {p.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              icon="edit"
                              onClick={() => {
                                onSelectPayment(p);
                                onClose();
                              }}
                            >
                              Load
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              icon="delete"
                              disabled={deletingId === p.id}
                              onClick={() => void handleDelete(p)}
                            >
                              {deletingId === p.id ? '...' : 'Delete'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
