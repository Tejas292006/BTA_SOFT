import React, { useEffect, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

export interface SavedOfferDto {
  id: string;
  entryNo: number;
  offerNo: string | null;
  offerDate: string;
  suppOfferNo: string | null;
  agentOfferNo: string | null;
  partyId: string;
  supplierId: string;
  suppAgentId: string | null;
  transportId: string | null;
  despatch: string | null;
  agentId: string | null;
  subAgentId: string | null;
  salesManId: string | null;
  caseIdNo: string | null;
  shadeDetail: string | null;
  remarks: string | null;
  totalPcs: string | number;
  totalQuantity: string | number;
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
    itemName: string;
    cut: string | number | null;
    shadeDet: string | null;
    pcs: string | number;
    quantity: string | number;
    qtyType: string;
    rate: string | number;
    cancelQty: string | number;
    remark: string | null;
    isCleared: boolean;
  }>;
  terms: Array<{
    id: string;
    lineNo: number;
    remarkText: string;
  }>;
}

interface SavedOffersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectOffer: (offer: SavedOfferDto) => void;
  onDeletedOffer: (nextEntryNo: number, deletedEntryNo: number) => void;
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
 * Modal listing saved Finish Offers from Prisma for View / Modify / Delete workflows.
 */
export const SavedOffersModal: React.FC<SavedOffersModalProps> = ({
  isOpen,
  onClose,
  onSelectOffer,
  onDeletedOffer,
}) => {
  const [offers, setOffers] = useState<SavedOfferDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch('/api/finish-offers')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load Finish Offers.');
        return data.items as SavedOfferDto[];
      })
      .then((items) => {
        if (!cancelled) {
          setOffers(items ?? []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load Finish Offers.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDelete = async (offer: SavedOfferDto) => {
    setDeletingId(offer.id);
    try {
      const res = await fetch(`/api/finish-offers/${offer.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to delete Finish Offer.');
        setDeletingId(null);
        return;
      }
      setOffers((prev) => prev.filter((o) => o.id !== offer.id));
      setDeletingId(null);
      onDeletedOffer(data.nextEntryNo ?? 1, offer.entryNo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete Finish Offer.');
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
                inventory
              </span>
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Saved Finish Offers</h3>
              <p className="text-[11px] text-slate-500">
                Select an entry to modify or delete from Prisma database
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close saved offers"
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
            <div className="py-12 text-center text-xs text-slate-500">Loading Finish Offers...</div>
          ) : offers.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No Finish Offers saved yet. Save an entry to see it here.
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
                    <th className="px-3 py-2.5">Transport</th>
                    <th className="px-3 py-2.5">Despatch</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {offers.map((offer) => (
                    <tr key={offer.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                        <Badge tone="amber">#{offer.entryNo}</Badge>
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {formatDisplayDate(offer.offerDate)}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-800">{offer.party.name}</td>
                      <td className="px-3 py-2 text-slate-700">{offer.supplier.name}</td>
                      <td className="px-3 py-2 text-slate-600">{offer.transport?.name ?? '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{offer.despatch ?? '—'}</td>
                      <td className="px-3 py-2 text-right font-mono text-slate-800">
                        {Number(offer.totalQuantity).toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            icon="edit"
                            onClick={() => {
                              onSelectOffer(offer);
                              onClose();
                            }}
                          >
                            Load
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            icon="delete"
                            disabled={deletingId === offer.id}
                            onClick={() => handleDelete(offer)}
                          >
                            {deletingId === offer.id ? '...' : 'Delete'}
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
