import React, { useEffect, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { COMMAND_PALETTE_ITEMS, MASTER_NAV_ITEMS, MasterTabId, ScreenId } from '../../config/navigation';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
} from '../../lib/workspaceStore';

interface DashboardWorkspaceProps {
  onNavigate: (screen: ScreenId, masterTab?: MasterTabId) => void;
  onOpenPalette: () => void;
  onStatusToast: (message: string) => void;
}

const MODULE_CARDS: Array<{
  id: ScreenId;
  title: string;
  description: string;
  icon: string;
  shortcut: string;
  accentClass: string;
  badgeText: string;
}> = [
  {
    id: 'finish-offer',
    title: 'Finish Offer',
    description: 'Create party offers, assign shade details, quantities, rates & terms.',
    icon: 'local_offer',
    shortcut: 'Ctrl+L',
    accentClass: 'bg-blue-50 text-brand-700',
    badgeText: 'Next Entry #1',
  },
  {
    id: 'finish-sales-invoice',
    title: 'Finish Sales Invoice',
    description: 'Bill dispatched bales & meters with sundry charges and auto-totals.',
    icon: 'receipt_long',
    shortcut: 'Ctrl+F',
    accentClass: 'bg-teal-50 text-teal-700',
    badgeText: 'Next Entry #1',
  },
  {
    id: 'payment-advise',
    title: 'Payment Advise',
    description: 'Settle supplier bills, apply CD/RD/TDS sundries & record NEFT/Chq.',
    icon: 'payments',
    shortcut: 'Ctrl+M',
    accentClass: 'bg-amber-50 text-amber-700',
    badgeText: 'Next Entry #1',
  },
  {
    id: 'goods-return-advise',
    title: 'Goods Return Advise',
    description: 'Log returned lots, compute 5% GST credit & adjust against party bills.',
    icon: 'assignment_return',
    shortcut: 'Ctrl+S',
    accentClass: 'bg-rose-50 text-rose-700',
    badgeText: 'Entry #31',
  },
];

const SYSTEM_DETAILS = [
  { label: 'Database', value: '0001/0003/Agency_3_15420261639' },
  { label: 'Version', value: 'Soft Tex PRO+ (Ver 15.5.1)' },
  { label: 'Last Update', value: '12/03/2025' },
  { label: 'Active User', value: 'User 1 · Licensed' },
  { label: 'Sales Desk', value: '+91-75975-50208, +91-93515-10838' },
  { label: 'Customer Care', value: '01482-357462, +91-83022-67455, +91-94687-59800' },
];

export const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
  onNavigate,
  onOpenPalette,
  onStatusToast,
}) => {
  const initialCache = getCachedWorkspaceContext();
  const [nextOfferEntryNo, setNextOfferEntryNo] = useState<number | null>(
    initialCache?.nextOfferEntryNo ?? null,
  );
  const [nextInvoiceEntryNo, setNextInvoiceEntryNo] = useState<number | null>(
    initialCache?.nextInvoiceEntryNo ?? null,
  );
  const [nextPaymentEntryNo, setNextPaymentEntryNo] = useState<number | null>(
    initialCache?.nextPaymentEntryNo ?? null,
  );

  useEffect(() => {
    const unsubscribe = subscribeWorkspaceContext((data) => {
      setNextOfferEntryNo(data.nextOfferEntryNo);
      setNextInvoiceEntryNo(data.nextInvoiceEntryNo);
      setNextPaymentEntryNo(data.nextPaymentEntryNo);
    });
    void fetchWorkspaceContext().catch(() => {});
    return unsubscribe;
  }, []);

  const quickMasters = MASTER_NAV_ITEMS;
  const quickReports = COMMAND_PALETTE_ITEMS.filter((i) => i.category === 'Reports & Utilities');

  return (
    <div className="h-full flex flex-col gap-3 min-h-0">
      {/* Hero Banner */}
      <div className="shrink-0 relative overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 via-brand-900 to-brand-800 text-white px-5 py-4 shadow-elevated">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-blue-100">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              BHAVESH TEXTILE AGENCY · FY 01/04/2026 – 31/03/2027
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              Soft Tex <span className="text-emerald-400">PRO+</span> Workspace
            </h2>
            <p className="text-xs text-slate-300">
              Fast keyboard-first textile agency ERP for offers, sales billing, payment reconciliation,
              and goods return adjustments. Press <kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono text-[11px]">Ctrl+K</kbd> anytime to jump anywhere.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              icon="search"
              onClick={onOpenPalette}
              className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white"
            >
              Command Palette
            </Button>
            <Button
              variant="primary"
              icon="receipt_long"
              onClick={() => onNavigate('finish-sales-invoice')}
              className="bg-emerald-500 border-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold"
            >
              New Sales Invoice
            </Button>
          </div>
        </div>
      </div>

      {/* Data Entry Module Cards */}
      <div className="shrink-0">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-display text-xs font-bold text-slate-900 uppercase tracking-wider">
            Data Entry Modules
          </h3>
          <span className="text-[11px] text-slate-500">Select a module or use its keyboard shortcut</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {MODULE_CARDS.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => onNavigate(mod.id)}
              className="group text-left bg-white border border-slate-200 rounded-xl p-3.5 shadow-card hover:shadow-elevated hover:border-brand-300 transition-all duration-150 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`w-8 h-8 rounded-lg inline-flex items-center justify-center ${mod.accentClass}`}
                  >
                    <span className="material-symbols-rounded text-[19px]" aria-hidden="true">
                      {mod.icon}
                    </span>
                  </span>
                  <kbd className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-[10px] font-medium text-slate-600">
                    {mod.shortcut}
                  </kbd>
                </div>

                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 group-hover:text-brand-700 transition-colors">
                    {mod.title}
                  </h4>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">{mod.description}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <Badge tone="neutral">
                  {mod.id === 'finish-offer' && nextOfferEntryNo !== null
                    ? `Next Entry #${nextOfferEntryNo}`
                    : mod.id === 'finish-sales-invoice' && nextInvoiceEntryNo !== null
                    ? `Next Entry #${nextInvoiceEntryNo}`
                    : mod.id === 'payment-advise' && nextPaymentEntryNo !== null
                    ? `Next Entry #${nextPaymentEntryNo}`
                    : mod.badgeText}
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 group-hover:translate-x-0.5 transition-transform">
                  Open
                  <span className="material-symbols-rounded text-[16px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Split: Masters & Reports + System & Support Card */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
        <Card className="lg:col-span-7 flex flex-col min-h-0">
          <CardHeader
            title="Masters & Reports"
            subtitle="Quick access to ledgers, parties, items, and daily summaries"
            icon="bolt"
            action={
              <Button variant="ghost" size="sm" onClick={onOpenPalette}>
                View all
              </Button>
            }
          />
          <div className="p-3 sm:p-4 flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Master Registers
              </div>
              {quickMasters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    item.targetScreen
                      ? onNavigate(item.targetScreen, item.masterTab)
                      : onStatusToast(`Opened ${item.label} (${item.shortcut ?? 'Menu'}).`)
                  }
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50 text-xs transition-colors"
                >
                  <span className="flex items-center gap-2.5 font-medium text-slate-700">
                    <span className="material-symbols-rounded text-[17px] text-brand-700" aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.shortcut && (
                    <kbd className="font-mono text-[10px] text-slate-400">{item.shortcut}</kbd>
                  )}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Reports &amp; Utilities
              </div>
              {quickReports.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    item.targetScreen
                      ? onNavigate(item.targetScreen, item.masterTab)
                      : onStatusToast(`Opened ${item.label} (${item.shortcut ?? 'Menu'}).`)
                  }
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50 text-xs transition-colors"
                >
                  <span className="flex items-center gap-2.5 font-medium text-slate-700">
                    <span className="material-symbols-rounded text-[17px] text-teal-600" aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.shortcut && (
                    <kbd className="font-mono text-[10px] text-slate-400">{item.shortcut}</kbd>
                  )}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-5 flex flex-col min-h-0">
          <CardHeader
            title="Soft-Tex Technologies"
            subtitle="Where Innovation Meets Excellence"
            icon="dns"
            action={<Badge tone="emerald">Connected</Badge>}
          />
          <div className="p-3 sm:p-4 flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
            {SYSTEM_DETAILS.map((row) => (
              <div key={row.label} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-4 text-xs">
                <span className="font-medium text-slate-500 shrink-0">{row.label}</span>
                <span className="font-mono text-[11px] text-slate-800 text-right break-all">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
