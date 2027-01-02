import React, { useEffect, useMemo, useRef, useState } from 'react';
import { OrderBillDto } from './OrderPaymentSettlementCard';

interface PendingBillsModalProps {
  isOpen: boolean;
  bills: OrderBillDto[];
  loading: boolean;
  partySelected: boolean;
  supplierSelected: boolean;
  allowZeroBalance?: boolean;
  onClose: () => void;
  onSelectBill: (bill: OrderBillDto) => void;
}

function formatDisplayDate(iso: string): string {
  const parts = (iso || '').slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

function computeDaysSince(iso: string): number {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 0;
  const now = new Date();
  const diffMs = now.getTime() - dt.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Pending/Outstanding Bill Selection List modal modeled after Soft Tex Agency.
 */
export const PendingBillsModal: React.FC<PendingBillsModalProps> = ({
  isOpen,
  bills,
  loading,
  partySelected,
  supplierSelected,
  allowZeroBalance = false,
  onClose,
  onSelectBill,
}) => {
  const [search, setSearch] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
      setActiveIdx(0);
      return;
    }
    const timer = window.setTimeout(() => {
      searchRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allowZeroBalance
      ? bills.filter((b) => b.dueAmount > 0.009 || b.netAmount > 0)
      : bills.filter((b) => b.dueAmount > 0.009);
    if (!q) return list;
    return list.filter(
      (b) =>
        b.billNo.toLowerCase().includes(q) ||
        String(b.entryNo).includes(q) ||
        formatDisplayDate(b.billDate).includes(q) ||
        (b.suppBillNo ?? '').toLowerCase().includes(q),
    );
  }, [bills, search, allowZeroBalance]);

  const totalBalance = useMemo(
    () => filtered.reduce((sum, b) => sum + b.dueAmount, 0),
    [filtered],
  );

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      e.stopPropagation();
      onSelectBill(filtered[activeIdx]);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="w-full max-w-3xl rounded-xl border border-slate-300 bg-white shadow-elevated overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-rounded text-[18px] text-amber-300">receipt_long</span>
            <h3 className="font-display text-sm font-semibold">
              Pending/Outstanding Bill Selection List
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-slate-800"
          >
            Esc / Close
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          {loading ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              Loading pending/outstanding bills...
            </div>
          ) : !partySelected || !supplierSelected ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              Please select both <strong>Party Name</strong> and <strong>Supplier Name</strong> first to view pending bills.
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              No pending/outstanding bills found for this Party &amp; Supplier.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-amber-100 border-b border-amber-300 text-[11px] font-semibold text-slate-800">
                <tr>
                  <th className="px-3 py-1.5 border-r border-amber-200">Bill No</th>
                  <th className="px-3 py-1.5 border-r border-amber-200">Bill Date</th>
                  <th className="px-3 py-1.5 border-r border-amber-200 text-right">Bill Amount</th>
                  <th className="px-3 py-1.5 border-r border-amber-200 text-right">Balance</th>
                  <th className="px-2 py-1.5 border-r border-amber-200 text-center w-12">(+/-)</th>
                  <th className="px-3 py-1.5 border-r border-amber-200 text-right w-16">Days</th>
                  <th className="px-3 py-1.5 text-right w-20">Entry No</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((bill, idx) => {
                  const isActive = idx === activeIdx;
                  const days = computeDaysSince(bill.billDate);
                  return (
                    <tr
                      key={bill.invoiceId}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => {
                        onSelectBill(bill);
                        onClose();
                      }}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-sky-200/80 text-slate-900 font-semibold' : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <td className="px-3 py-1.5 border-r border-slate-200 font-mono">
                        {bill.suppBillNo || String(bill.entryNo)}
                      </td>
                      <td className="px-3 py-1.5 border-r border-slate-200 font-mono">
                        {formatDisplayDate(bill.billDate)}
                      </td>
                      <td className="px-3 py-1.5 border-r border-slate-200 text-right font-mono tabular-nums">
                        {bill.netAmount.toFixed(2)}
                      </td>
                      <td className="px-3 py-1.5 border-r border-slate-200 text-right font-mono tabular-nums text-brand-800">
                        {bill.dueAmount.toFixed(2)}
                      </td>
                      <td className="px-2 py-1.5 border-r border-slate-200 text-center">
                        <input
                          type="checkbox"
                          readOnly
                          checked={isActive}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-brand-700 pointer-events-none"
                        />
                      </td>
                      <td className="px-3 py-1.5 border-r border-slate-200 text-right font-mono tabular-nums">
                        {days}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {bill.entryNo}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="shrink-0 px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 max-w-sm">
            <label htmlFor="bill-search-input" className="text-[11px] font-semibold text-slate-700 whitespace-nowrap">
              Search Value :
            </label>
            <input
              ref={searchRef}
              id="bill-search-input"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setActiveIdx(0);
              }}
              placeholder="Bill No, Date, Entry No..."
              className="flex-1 h-7 rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500/20"
            />
          </div>
          <div className="text-right font-mono text-xs font-bold text-slate-900 tabular-nums">
            {totalBalance.toFixed(2)}
          </div>
        </div>
      </div>
    </div>
  );
};
