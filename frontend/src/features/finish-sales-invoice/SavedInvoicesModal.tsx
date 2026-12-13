import React, { useEffect, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

export interface SavedInvoiceDto {
  id: string;
  entryNo: number;
  billDate: string;
  suppBillNo: string | null;
  partyId: string;
  supplierId: string;
  agentId: string | null;
  suppAgentId: string | null;
  subAgentId: string | null;
  salesManId: string | null;
  despatch: string | null;
  transportId: string | null;
  lrNo: string | null;
  lrDate: string | null;
  lrThrough: string | null;
  totalBales: number;
  paymentMode: string;
  sideDays: number;
  sampleType: string | null;
  rcptDate: string | null;
  remarks: string | null;
  otherCommRem: string | null;
  otherCommAmt: string | number;
  netAmount: string | number;
  paidAmount?: string | number;
  balanceAmount?: string | number;
  status?: string;
  party: { id: string; name: string; city: string | null };
  supplier: { id: string; name: string; city: string | null };
  transport: { id: string; name: string; city: string | null } | null;
  agent: { id: string; name: string } | null;
  suppAgent: { id: string; name: string } | null;
  subAgent: { id: string; name: string } | null;
  salesMan: { id: string; name: string } | null;
  items: Array<{
    id: string;
    sno: number;
    offerItemId: string | null;
    offerItem?: {
      id: string;
      offerId: string;
      isCleared: boolean;
    } | null;
    offerNo: string | null;
    suppOffNo: string | null;
    caseNo: string | null;
    itemName: string;
    descr: string | null;
    bales: string | number | null;
    cut: string | null;
    pcs: string | number;
    meters: string | number;
    rate: string | number;
    rateOn: string;
    cdPercent: string | number;
    amount: string | number;
  }>;
  sundries: Array<{
    id: string;
    sno: number;
    sundryName: string;
    addLess: string;
    calcBy: string;
    calcOn: string;
    rateOrAmt: string | number;
    amount: string | number;
  }>;
}

interface SavedInvoicesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectInvoice: (invoice: SavedInvoiceDto) => void;
  onDeletedInvoice: (nextEntryNo: number, deletedEntryNo: number) => void;
}

function formatDisplayDate(isoDate: string): string {
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate;
}

/**
 * Modal listing saved Finish Sales Invoices from Prisma for View / Modify / Delete workflows.
 */
export const SavedInvoicesModal: React.FC<SavedInvoicesModalProps> = ({
  isOpen,
  onClose,
  onSelectInvoice,
  onDeletedInvoice,
}) => {
  const [invoices, setInvoices] = useState<SavedInvoiceDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch('/api/finish-sales-invoices')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load Finish Sales Invoices.');
        return data.items as SavedInvoiceDto[];
      })
      .then((items) => {
        if (!cancelled) {
          setInvoices(items ?? []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load Finish Sales Invoices.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDelete = async (invoice: SavedInvoiceDto) => {
    setDeletingId(invoice.id);
    try {
      const res = await fetch(`/api/finish-sales-invoices/${invoice.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to delete Finish Sales Invoice.');
        setDeletingId(null);
        return;
      }
      setInvoices((prev) => prev.filter((inv) => inv.id !== invoice.id));
      setDeletingId(null);
      onDeletedInvoice(data.nextEntryNo ?? 1, invoice.entryNo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete Finish Sales Invoice.');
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
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-elevated overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 inline-flex items-center justify-center">
              <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
                receipt_long
              </span>
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Saved Finish Sales Invoices
              </h3>
              <p className="text-[11px] text-slate-500">
                Select an invoice to modify or delete from Prisma database
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close saved invoices"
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
              Loading Finish Sales Invoices...
            </div>
          ) : invoices.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No Finish Sales Invoices saved yet. Save an entry to see it here.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Entry #</th>
                    <th className="px-3 py-2.5">Bill Date</th>
                    <th className="px-3 py-2.5">Supp. Bill</th>
                    <th className="px-3 py-2.5">Party</th>
                    <th className="px-3 py-2.5">Supplier</th>
                    <th className="px-3 py-2.5">Despatch</th>
                    <th className="px-3 py-2.5 text-right">Net Amt</th>
                    <th className="px-3 py-2.5 text-right">Paid</th>
                    <th className="px-3 py-2.5 text-right">Due</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                        <Badge tone="amber">#{inv.entryNo}</Badge>
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {formatDisplayDate(inv.billDate)}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {inv.suppBillNo ?? '—'}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-800">{inv.party.name}</td>
                      <td className="px-3 py-2 text-slate-700">{inv.supplier.name}</td>
                      <td className="px-3 py-2 text-slate-600">{inv.despatch ?? '—'}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">
                        ₹{Number(inv.netAmount).toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-emerald-700">
                        ₹{Number(inv.paidAmount ?? 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-amber-700">
                        ₹{Number(inv.balanceAmount ?? inv.netAmount).toFixed(2)}
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          tone={
                            inv.status === 'SETTLED'
                              ? 'emerald'
                              : inv.status === 'PARTIAL'
                              ? 'amber'
                              : 'neutral'
                          }
                        >
                          {inv.status === 'SETTLED'
                            ? 'SETTLED'
                            : inv.status === 'PARTIAL'
                            ? 'PARTIAL'
                            : 'UNPAID'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            icon="edit"
                            onClick={() => {
                              onSelectInvoice(inv);
                              onClose();
                            }}
                          >
                            Load
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            icon="delete"
                            disabled={deletingId === inv.id}
                            onClick={() => handleDelete(inv)}
                          >
                            {deletingId === inv.id ? '...' : 'Delete'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 flex justify-end shrink-0">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
