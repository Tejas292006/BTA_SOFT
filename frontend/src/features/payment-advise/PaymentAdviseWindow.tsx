import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DataTable, TableColumn } from '../../components/ui/DataTable';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { F2FieldKind } from '../../config/navigation';
import { useF2Navigation } from '../../lib/f2Context';
import {
  applyCreatedMasterToCache,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  getLocalTodayIso,
  PartyOption,
  PaymentModeOption,
  subscribeWorkspaceContext,
  SupplierOption,
  updateCachedEntryNumbers,
} from '../../lib/workspaceStore';
import { CreatedMasterRecord, MasterEntityKind, QuickMasterModal } from '../finish-offer/QuickMasterModal';
import {
  OrderBillDto,
  OrderPaymentSettlementCard,
  OrderSettlementGroupDto,
  PendingOrdersTotalsDto,
  PendingPartySummaryDto,
} from './OrderPaymentSettlementCard';
import { SavedPaymentAdviseDto, SavedPaymentAdvisesModal } from './SavedPaymentAdvisesModal';

interface PaymentAdjustmentRow {
  id: string;
  srNo: string;
  adjustmentType: string;
  offerId?: string;
  offerNo: string;
  invoiceId?: string;
  billNo: string;
  billDate: string;
  dueBefore: string;
  adjAmount: string;
  billBalance: string;
  remark: string;
}

interface PaymentAdviseWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

const SUNDRY_FIELDS = [
  { key: 'rdAmount', label: 'RD Amount', kind: 'LESS' },
  { key: 'cdAmount', label: 'CD Amount', kind: 'LESS' },
  { key: 'grAmount', label: 'GR Amount', kind: 'LESS' },
  { key: 'agComm', label: 'Ag. Comm.', kind: 'LESS' },
  { key: 'ddComm', label: 'DD Comm.', kind: 'LESS' },
  { key: 'freight', label: 'Freight', kind: 'ADD' },
  { key: 'insurance', label: 'Insurance', kind: 'ADD' },
  { key: 'claimShort', label: 'Claim/Short', kind: 'LESS' },
  { key: 'tdsAmount', label: 'TDS Amount', kind: 'LESS' },
  { key: 'tdsOnInt', label: 'TDS On Int.', kind: 'LESS' },
  { key: 'interest', label: 'Interest', kind: 'ADD' },
  { key: 'ddChqAmt', label: 'DD/Chq Amt', kind: 'PAY' },
  { key: 'onAcAmt', label: 'On A/c Amt', kind: 'PAY' },
  { key: 'alreadyPaid', label: 'Already Paid', kind: 'INFO' },
] as const;

type SundryKey = (typeof SUNDRY_FIELDS)[number]['key'];

const EMPTY_SUNDRIES: Record<SundryKey, string> = {
  rdAmount: '0.00',
  cdAmount: '0.00',
  grAmount: '0.00',
  agComm: '0.00',
  ddComm: '0.00',
  freight: '0.00',
  insurance: '0.00',
  claimShort: '0.00',
  tdsAmount: '0.00',
  tdsOnInt: '0.00',
  interest: '0.00',
  ddChqAmt: '0.00',
  onAcAmt: '0.00',
  alreadyPaid: '0.00',
};

const EMPTY_TOTALS: PendingOrdersTotalsDto = {
  totalOrderedValue: 0,
  totalBilledAmount: 0,
  totalPrevPaid: 0,
  totalDue: 0,
  pendingOrderCount: 0,
  pendingBillCount: 0,
};

const createEmptyRow = (index: number): PaymentAdjustmentRow => ({
  id: `pa-row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
  srNo: String(index),
  adjustmentType: 'AGAINST BILL',
  offerId: undefined,
  offerNo: '',
  invoiceId: undefined,
  billNo: '',
  billDate: '',
  dueBefore: '',
  adjAmount: '',
  billBalance: '',
  remark: '',
});

function dbPaymentModeToUi(mode: string): string {
  return mode === 'NEFT_RTGS' ? 'NEFT/RTGS' : mode;
}

function dbAdjTypeToUi(adjType: string): string {
  return adjType.replace(/_/g, ' ');
}

function isRowBlank(row: PaymentAdjustmentRow): boolean {
  return (
    !row.invoiceId &&
    !row.offerId &&
    !row.offerNo.trim() &&
    !row.billNo.trim() &&
    !(parseFloat(row.adjAmount) > 0)
  );
}

function renumberRows(rows: PaymentAdjustmentRow[]): PaymentAdjustmentRow[] {
  return rows.map((r, idx) => ({ ...r, srNo: String(idx + 1) }));
}

export const PaymentAdviseWindow: React.FC<PaymentAdviseWindowProps> = ({
  onClose,
  onStatusToast,
}) => {
  const initialCache = getCachedWorkspaceContext();

  const [parties, setParties] = useState<PartyOption[]>(() => initialCache?.parties ?? []);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>(() => initialCache?.suppliers ?? []);
  const [paymentModesMaster, setPaymentModesMaster] = useState<PaymentModeOption[]>(
    () => initialCache?.paymentModes ?? [],
  );
  const [cities, setCities] = useState<string[]>(() => initialCache?.cities ?? []);

  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(!initialCache);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [quickModalKind, setQuickModalKind] = useState<MasterEntityKind | null>(null);
  const [isSavedModalOpen, setIsSavedModalOpen] = useState(false);
  const { openF2Master } = useF2Navigation();

  const applyF2Selection = (kind: F2FieldKind, rec: Record<string, unknown>) => {
    const id = String(rec.id ?? '');
    const name = String(rec.name ?? '');
    if (kind === 'party') {
      handlePartyOrSupplierSelect(id, form.supplierId);
    } else if (kind === 'supplier') {
      handlePartyOrSupplierSelect(form.partyId, id);
    } else if (kind === 'paymentMode') {
      setForm((prev) => ({ ...prev, paymentMode: name }));
    }
    onStatusToast(`Saved ${kind} in Master and resumed Payment Advise.`);
  };

  const openF2OnKey = (kind: F2FieldKind) =>
    (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (e.key === 'F2') {
        e.preventDefault();
        openF2Master({
          fieldKind: kind,
          returnFocusId: e.currentTarget.id || undefined,
          onSelectCreated: (rec) => applyF2Selection(kind, rec),
        });
      }
    };

  const [orders, setOrders] = useState<OrderSettlementGroupDto[]>([]);
  const [unlinkedBills, setUnlinkedBills] = useState<OrderBillDto[]>([]);
  const [pendingSummaries, setPendingSummaries] = useState<PendingPartySummaryDto[]>([]);
  const [pendingTotals, setPendingTotals] = useState<PendingOrdersTotalsDto>(EMPTY_TOTALS);
  const [isLoadingPending, setIsLoadingPending] = useState(false);

  const [form, setForm] = useState(() => ({
    entryNo: String(initialCache?.nextPaymentEntryNo ?? 1),
    adviseNo: '',
    adviseDate: initialCache?.serverDate ?? getLocalTodayIso(),
    partyId: '',
    supplierId: '',
    paymentMode: 'NEFT/RTGS',
    chqNo: '',
    chqDate: '',
    bankBranch: '',
    narrRemark: '',
    calcIn: 'NET AMT',
    commPercent: '',
    commAmt: '0.00',
    postAccount: 'SUPPLIER',
    postLedger: 'NO',
    longNarration: '',
  }));

  const [rows, setRows] = useState<PaymentAdjustmentRow[]>([createEmptyRow(1)]);
  const [selectedRowId, setSelectedRowId] = useState(rows[0].id);
  const [sundries, setSundries] = useState<Record<SundryKey, string>>({ ...EMPTY_SUNDRIES });

  const applyNewEntryForm = useCallback((nextEntryNo: number, serverDate: string) => {
    const firstRow = createEmptyRow(1);
    setEditingPaymentId(null);
    setErrorMessage(null);
    setForm({
      entryNo: String(nextEntryNo),
      adviseNo: '',
      adviseDate: serverDate,
      partyId: '',
      supplierId: '',
      paymentMode: 'NEFT/RTGS',
      chqNo: '',
      chqDate: '',
      bankBranch: '',
      narrRemark: '',
      calcIn: 'NET AMT',
      commPercent: '',
      commAmt: '0.00',
      postAccount: 'SUPPLIER',
      postLedger: 'NO',
      longNarration: '',
    });
    setRows([firstRow]);
    setSelectedRowId(firstRow.id);
    setSundries({ ...EMPTY_SUNDRIES });
  }, []);

  const loadWorkspace = useCallback(
    async (resetForm: boolean, forceRefresh = true) => {
      if (!getCachedWorkspaceContext()) {
        setIsLoadingContext(true);
      }
      try {
        const data = await fetchWorkspaceContext(forceRefresh);
        setParties(data.parties);
        setSuppliers(data.suppliers);
        setPaymentModesMaster(data.paymentModes);
        setCities(data.cities);

        if (resetForm) {
          applyNewEntryForm(data.nextPaymentEntryNo, data.serverDate);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load workspace masters.';
        setErrorMessage(msg);
        onStatusToast(msg);
      } finally {
        setIsLoadingContext(false);
      }
    },
    [applyNewEntryForm, onStatusToast],
  );

  useEffect(() => {
    void loadWorkspace(true, !getCachedWorkspaceContext());
  }, [loadWorkspace]);

  useEffect(
    () =>
      subscribeWorkspaceContext((data) => {
        setParties(data.parties);
        setSuppliers(data.suppliers);
        setPaymentModesMaster(data.paymentModes);
        setCities(data.cities);
      }),
    [],
  );

  const fetchPendingOrders = useCallback(
    async (partyId: string, supplierId: string, excludePaymentId: string | null) => {
      setIsLoadingPending(true);
      try {
        const params = new URLSearchParams();
        if (partyId) params.set('partyId', partyId);
        if (supplierId) params.set('supplierId', supplierId);
        if (excludePaymentId) params.set('excludePaymentId', excludePaymentId);

        const res = await fetch(`/api/payment-advises/pending-orders?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load pending orders & bills.');
        }

        setOrders(data.orders ?? []);
        setUnlinkedBills(data.unlinkedBills ?? []);
        setPendingSummaries(data.summaries ?? []);
        setPendingTotals(data.totals ?? EMPTY_TOTALS);
      } catch (err) {
        onStatusToast(
          err instanceof Error ? err.message : 'Failed to load pending orders & bills.',
        );
      } finally {
        setIsLoadingPending(false);
      }
    },
    [onStatusToast],
  );

  useEffect(() => {
    void fetchPendingOrders(form.partyId, form.supplierId, editingPaymentId);
  }, [form.partyId, form.supplierId, editingPaymentId, fetchPendingOrders]);

  const partySelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      parties.map((p) => ({
        value: p.id,
        label: p.city ? `${p.name} (${p.city})` : p.name,
      })),
    [parties],
  );

  const supplierSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      suppliers.map((s) => ({
        value: s.id,
        label: s.city ? `${s.name} (${s.city})` : s.name,
      })),
    [suppliers],
  );

  const paymentModeOptions = useMemo<SelectOptionItem[]>(() => {
    const map = new Map<string, SelectOptionItem>();
    for (const pm of paymentModesMaster) {
      if (pm.name !== 'CREDIT') {
        map.set(pm.name, { value: pm.name, label: pm.name });
      }
    }
    if (map.size === 0) {
      for (const fallback of ['NEFT/RTGS', 'CHEQUE', 'DD', 'CASH', 'UPI']) {
        map.set(fallback, { value: fallback, label: fallback });
      }
    }
    if (form.paymentMode && !map.has(form.paymentMode)) {
      map.set(form.paymentMode, { value: form.paymentMode, label: form.paymentMode });
    }
    return Array.from(map.values());
  }, [paymentModesMaster, form.paymentMode]);

  const offerSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const map = new Map<string, SelectOptionItem>();
    for (const o of orders) {
      const val = o.offerNo || String(o.offerEntryNo);
      map.set(val, {
        value: val,
        label: `#${o.offerEntryNo}${o.offerNo && o.offerNo !== String(o.offerEntryNo) ? ` (${o.offerNo})` : ''} · Due ₹${o.billsDueAmount.toFixed(2)}`,
      });
    }
    for (const r of rows) {
      if (r.offerNo && !map.has(r.offerNo)) {
        map.set(r.offerNo, { value: r.offerNo, label: r.offerNo });
      }
    }
    return Array.from(map.values());
  }, [orders, rows]);

  const columns = useMemo<TableColumn<PaymentAdjustmentRow>[]>(
    () => [
      { key: 'srNo', header: 'Sr', widthClass: 'w-10', readOnly: true, tabular: true },
      {
        key: 'adjustmentType',
        header: 'Adjustment Type',
        widthClass: 'min-w-[140px]',
        options: ['AGAINST BILL', 'ADVANCE', 'ON ACCOUNT', 'CREDIT NOTE'],
      },
      {
        key: 'offerNo',
        header: 'Order / Offer #',
        widthClass: 'w-32',
        tabular: true,
        placeholder: 'Offer #',
        ...(offerSelectOptions.length > 0
          ? { optionItems: offerSelectOptions, emptyOptionLabel: 'Select Order...' }
          : {}),
      },
      { key: 'billNo', header: 'Bill / Inv #', widthClass: 'w-28', tabular: true, placeholder: 'Bill #' },
      { key: 'billDate', header: 'Bill Date', widthClass: 'w-28', tabular: true, placeholder: 'YYYY-MM-DD' },
      { key: 'dueBefore', header: 'Bill Due', widthClass: 'w-24', align: 'right', readOnly: true, tabular: true },
      { key: 'adjAmount', header: 'Paid / Adj. Amt', widthClass: 'w-28', align: 'right', tabular: true, placeholder: '0.00' },
      { key: 'billBalance', header: 'Dues After', widthClass: 'w-28', align: 'right', readOnly: true, tabular: true },
      { key: 'remark', header: 'Remark / Narration', widthClass: 'min-w-[150px]' },
    ],
    [offerSelectOptions],
  );

  const sundrySummary = useMemo(() => {
    let deductions = 0;
    let additions = 0;
    for (const f of SUNDRY_FIELDS) {
      const val = parseFloat(sundries[f.key]) || 0;
      if (f.kind === 'LESS') deductions += val;
      if (f.kind === 'ADD') additions += val;
    }
    return {
      deductions: Number(deductions.toFixed(2)),
      additions: Number(additions.toFixed(2)),
    };
  }, [sundries]);

  const totals = useMemo(() => {
    const totalDueBefore = rows.reduce((s, r) => s + (parseFloat(r.dueBefore) || 0), 0);
    const totalAdj = rows.reduce((s, r) => s + (parseFloat(r.adjAmount) || 0), 0);
    const totalRemainingDue = rows.reduce((s, r) => s + (parseFloat(r.billBalance) || 0), 0);
    const ddChq = parseFloat(sundries.ddChqAmt) || 0;
    const netCashOrBank =
      ddChq > 0
        ? ddChq
        : Math.max(0, Number((totalAdj - sundrySummary.deductions + sundrySummary.additions).toFixed(2)));
    return {
      dueBefore: totalDueBefore.toFixed(2),
      adj: totalAdj.toFixed(2),
      bal: totalRemainingDue.toFixed(2),
      netCashOrBank: netCashOrBank.toFixed(2),
      totalAdjNum: totalAdj,
    };
  }, [rows, sundries.ddChqAmt, sundrySummary]);

  const recomputeCommission = useCallback(
    (pctStr: string, adjTotal: number, calcIn: string, curDeductions: number) => {
      const pct = parseFloat(pctStr) || 0;
      if (pct <= 0) return;
      const base = calcIn === 'GROSS AMT' ? adjTotal + curDeductions : adjTotal;
      const computed = ((base * pct) / 100).toFixed(2);
      setForm((prev) => ({ ...prev, commAmt: computed }));
    },
    [],
  );

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'commPercent') {
        const pct = parseFloat(value) || 0;
        const base =
          next.calcIn === 'GROSS AMT'
            ? totals.totalAdjNum + sundrySummary.deductions
            : totals.totalAdjNum;
        next.commAmt = pct > 0 ? ((base * pct) / 100).toFixed(2) : '0.00';
      } else if (key === 'calcIn') {
        const pct = parseFloat(next.commPercent) || 0;
        if (pct > 0) {
          const base =
            value === 'GROSS AMT'
              ? totals.totalAdjNum + sundrySummary.deductions
              : totals.totalAdjNum;
          next.commAmt = ((base * pct) / 100).toFixed(2);
        }
      }
      return next;
    });
  };

  useEffect(() => {
    const pct = parseFloat(form.commPercent) || 0;
    if (pct > 0) {
      recomputeCommission(form.commPercent, totals.totalAdjNum, form.calcIn, sundrySummary.deductions);
    }
  }, [totals.totalAdjNum, sundrySummary.deductions, form.commPercent, form.calcIn, recomputeCommission]);

  const handlePartyOrSupplierSelect = (partyId: string, supplierId: string) => {
    setForm((prev) => ({ ...prev, partyId, supplierId }));
    if (!editingPaymentId) {
      const fresh = createEmptyRow(1);
      setRows([fresh]);
      setSelectedRowId(fresh.id);
    }
  };

  const billToRow = (bill: OrderBillDto, srNo: number, payAmount: number): PaymentAdjustmentRow => {
    const clampedPay = Math.max(0, Number(payAmount.toFixed(2)));
    const remainingDue = Math.max(0, Number((bill.dueAmount - clampedPay).toFixed(2)));
    const offerLabel =
      bill.offerNo ||
      (bill.linkedOfferNos.length > 0 ? bill.linkedOfferNos[0] : '');
    return {
      id: `pa-bill-${bill.invoiceId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      srNo: String(srNo),
      adjustmentType: 'AGAINST BILL',
      offerId: bill.offerId ?? undefined,
      offerNo: offerLabel,
      invoiceId: bill.invoiceId,
      billNo: bill.billNo,
      billDate: bill.billDate,
      dueBefore: bill.dueAmount.toFixed(2),
      adjAmount: clampedPay.toFixed(2),
      billBalance: remainingDue.toFixed(2),
      remark: remainingDue > 0.009 ? `Partial (Due ₹${remainingDue.toFixed(2)})` : 'Full Bill Settled',
    };
  };

  const handleToggleBill = (bill: OrderBillDto, checked: boolean) => {
    if (!form.supplierId && bill.supplierId) {
      setForm((prev) => ({ ...prev, supplierId: bill.supplierId }));
    }

    if (checked) {
      setRows((prev) => {
        if (prev.some((r) => r.invoiceId === bill.invoiceId)) return prev;
        const nonBlank = prev.filter((r) => !isRowBlank(r));
        const newRow = billToRow(bill, nonBlank.length + 1, bill.dueAmount);
        const nextRows = renumberRows([...nonBlank, newRow]);
        setSelectedRowId(newRow.id);
        return nextRows;
      });
      onStatusToast(`Added Bill #${bill.entryNo} (Due ₹${bill.dueAmount.toFixed(2)}) to adjustment grid.`);
    } else {
      setRows((prev) => {
        const remaining = prev.filter((r) => r.invoiceId !== bill.invoiceId);
        if (remaining.length === 0) {
          const empty = createEmptyRow(1);
          setSelectedRowId(empty.id);
          return [empty];
        }
        const nextRows = renumberRows(remaining);
        setSelectedRowId(nextRows[0].id);
        return nextRows;
      });
    }
  };

  const handleAddOrderAdvance = (order: OrderSettlementGroupDto) => {
    if (!form.supplierId && order.supplierId) {
      setForm((prev) => ({ ...prev, supplierId: order.supplierId }));
    }
    setRows((prev) => {
      const nonBlank = prev.filter((r) => !isRowBlank(r));
      const newRow: PaymentAdjustmentRow = {
        id: `pa-adv-${order.offerId}-${Date.now()}`,
        srNo: String(nonBlank.length + 1),
        adjustmentType: 'ADVANCE',
        offerId: order.offerId,
        offerNo: order.offerNo || String(order.offerEntryNo),
        invoiceId: undefined,
        billNo: '',
        billDate: order.offerDate,
        dueBefore: order.unbilledValue > 0 ? order.unbilledValue.toFixed(2) : '0.00',
        adjAmount: order.unbilledValue > 0 ? order.unbilledValue.toFixed(2) : '0.00',
        billBalance: '0.00',
        remark: `Order #${order.offerEntryNo} Advance`,
      };
      setSelectedRowId(newRow.id);
      return renumberRows([...nonBlank, newRow]);
    });
    onStatusToast(`Added Order #${order.offerEntryNo} Advance row.`);
  };

  const handleSettleFullOrder = (order: OrderSettlementGroupDto) => {
    if (!form.supplierId && order.supplierId) {
      setForm((prev) => ({ ...prev, supplierId: order.supplierId }));
    }
    const pendingBills = order.bills.filter((b) => b.dueAmount > 0.009);
    if (pendingBills.length === 0) {
      handleAddOrderAdvance(order);
      return;
    }

    setRows((prev) => {
      const orderBillIds = new Set(pendingBills.map((b) => b.invoiceId));
      const kept = prev.filter((r) => !isRowBlank(r) && !(r.invoiceId && orderBillIds.has(r.invoiceId)));
      const added = pendingBills.map((b, i) => billToRow(b, kept.length + i + 1, b.dueAmount));
      const next = renumberRows([...kept, ...added]);
      if (added[0]) setSelectedRowId(added[0].id);
      return next;
    });
    onStatusToast(`Loaded all ${pendingBills.length} pending bill(s) for Order #${order.offerEntryNo}.`);
  };

  const handleAllocateOrderAmount = (order: OrderSettlementGroupDto, amount: number) => {
    if (!form.supplierId && order.supplierId) {
      setForm((prev) => ({ ...prev, supplierId: order.supplierId }));
    }
    let remainingBudget = Number(amount.toFixed(2));
    const pendingBills = order.bills.filter((b) => b.dueAmount > 0.009);
    const allocatedRows: PaymentAdjustmentRow[] = [];

    for (const bill of pendingBills) {
      if (remainingBudget <= 0.009) break;
      const payHere = Math.min(bill.dueAmount, remainingBudget);
      remainingBudget = Number((remainingBudget - payHere).toFixed(2));
      allocatedRows.push(billToRow(bill, allocatedRows.length + 1, payHere));
    }

    if (remainingBudget > 0.009) {
      allocatedRows.push({
        id: `pa-adv-${order.offerId}-${Date.now()}`,
        srNo: String(allocatedRows.length + 1),
        adjustmentType: 'ADVANCE',
        offerId: order.offerId,
        offerNo: order.offerNo || String(order.offerEntryNo),
        invoiceId: undefined,
        billNo: '',
        billDate: order.offerDate,
        dueBefore: order.unbilledValue > 0 ? order.unbilledValue.toFixed(2) : '0.00',
        adjAmount: remainingBudget.toFixed(2),
        billBalance: Math.max(0, Number((order.unbilledValue - remainingBudget).toFixed(2))).toFixed(2),
        remark: `Order #${order.offerEntryNo} Advance`,
      });
    }

    setRows((prev) => {
      const orderBillIds = new Set(pendingBills.map((b) => b.invoiceId));
      const kept = prev.filter(
        (r) =>
          !isRowBlank(r) &&
          !(r.invoiceId && orderBillIds.has(r.invoiceId)) &&
          !(r.offerId === order.offerId && !r.invoiceId),
      );
      const next = renumberRows([...kept, ...allocatedRows]);
      if (allocatedRows[0]) setSelectedRowId(allocatedRows[0].id);
      return next;
    });
    onStatusToast(`Allocated ₹${amount.toFixed(2)} across Order #${order.offerEntryNo}.`);
  };

  const handleAutoAllocateAll = (amount: number) => {
    let remainingBudget = Number(amount.toFixed(2));
    const allocatedRows: PaymentAdjustmentRow[] = [];

    // 1. Settle bills chronologically by Finish Offer (Order) first
    for (const order of orders) {
      if (remainingBudget <= 0.009) break;
      const pendingBills = order.bills.filter((b) => b.dueAmount > 0.009);
      for (const bill of pendingBills) {
        if (remainingBudget <= 0.009) break;
        const payHere = Math.min(bill.dueAmount, remainingBudget);
        remainingBudget = Number((remainingBudget - payHere).toFixed(2));
        allocatedRows.push(billToRow(bill, allocatedRows.length + 1, payHere));
      }
    }

    // 2. Then settle any unlinked direct bills chronologically
    for (const bill of unlinkedBills) {
      if (remainingBudget <= 0.009) break;
      if (bill.dueAmount <= 0.009) continue;
      const payHere = Math.min(bill.dueAmount, remainingBudget);
      remainingBudget = Number((remainingBudget - payHere).toFixed(2));
      allocatedRows.push(billToRow(bill, allocatedRows.length + 1, payHere));
    }

    // 3. Any remaining excess goes onto an unbilled open Order or On Account
    if (remainingBudget > 0.009) {
      const openOrder = orders.find((o) => !o.isSettled) ?? orders[0];
      allocatedRows.push({
        id: `pa-excess-${Date.now()}`,
        srNo: String(allocatedRows.length + 1),
        adjustmentType: openOrder ? 'ADVANCE' : 'ON ACCOUNT',
        offerId: openOrder?.offerId,
        offerNo: openOrder ? openOrder.offerNo || String(openOrder.offerEntryNo) : '',
        invoiceId: undefined,
        billNo: '',
        billDate: getLocalTodayIso(),
        dueBefore: '0.00',
        adjAmount: remainingBudget.toFixed(2),
        billBalance: '0.00',
        remark: openOrder ? `Excess / Advance on Order #${openOrder.offerEntryNo}` : 'On Account Excess',
      });
    }

    if (allocatedRows.length === 0) {
      onStatusToast('No pending bills or orders available to allocate.');
      return;
    }

    const next = renumberRows(allocatedRows);
    setRows(next);
    setSelectedRowId(next[0].id);
    onStatusToast(
      `Auto-settled ₹${amount.toFixed(2)} order-wise across ${next.length} row(s).`,
    );
  };

  const handleCellChange = (rowId: string, key: keyof PaymentAdjustmentRow, value: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const updated: PaymentAdjustmentRow = { ...row, [key]: value };

        if (key === 'offerNo') {
          const matchedOrder = orders.find(
            (o) =>
              (o.offerNo || String(o.offerEntryNo)).toUpperCase() === value.trim().toUpperCase() ||
              String(o.offerEntryNo) === value.trim(),
          );
          if (matchedOrder) {
            updated.offerId = matchedOrder.offerId;
          }
        }

        if (key === 'adjAmount') {
          const dueBefore = parseFloat(updated.dueBefore);
          const adjAmt = parseFloat(value) || 0;
          if (Number.isFinite(dueBefore) && dueBefore > 0) {
            const rem = Math.max(0, Number((dueBefore - adjAmt).toFixed(2)));
            updated.billBalance = rem.toFixed(2);
            if (updated.invoiceId) {
              updated.remark =
                rem > 0.009 ? `Partial (Due ₹${rem.toFixed(2)})` : 'Full Bill Settled';
            }
          } else {
            updated.billBalance = '0.00';
          }
        }

        return updated;
      }),
    );
  };

  const deleteRow = (rowId: string) => {
    if (rows.length <= 1) {
      const fresh = createEmptyRow(1);
      setRows([fresh]);
      setSelectedRowId(fresh.id);
      return;
    }
    const remaining = renumberRows(rows.filter((r) => r.id !== rowId));
    setRows(remaining);
    setSelectedRowId(remaining[0].id);
  };

  const handleLoadSavedPayment = (payment: SavedPaymentAdviseDto) => {
    setEditingPaymentId(payment.id);
    setErrorMessage(null);
    setForm({
      entryNo: String(payment.entryNo),
      adviseNo: payment.adviseNo ?? '',
      adviseDate: payment.adviseDate.slice(0, 10),
      partyId: payment.partyId,
      supplierId: payment.supplierId,
      paymentMode: dbPaymentModeToUi(payment.paymentMode),
      chqNo: payment.chqDdNo ?? '',
      chqDate: payment.chqDdDate ? payment.chqDdDate.slice(0, 10) : '',
      bankBranch: payment.bankBranch ?? '',
      narrRemark: payment.narrRemark ?? '',
      calcIn: payment.calculationIn === 'GROSS_AMT' ? 'GROSS AMT' : 'NET AMT',
      commPercent: Number(payment.commPercent) > 0 ? String(payment.commPercent) : '',
      commAmt: Number(payment.commAmount).toFixed(2),
      postAccount: payment.postAccount || 'SUPPLIER',
      postLedger: payment.postLedger ? 'YES' : 'NO',
      longNarration: payment.longNarration ?? '',
    });

    if (payment.adjustments.length > 0) {
      const mapped: PaymentAdjustmentRow[] = payment.adjustments.map((adj, idx) => {
        const adjAmt = Number(adj.adjAmount);
        const bal = Number(adj.billBalance);
        const dueBefore = adj.invoiceId ? Number((adjAmt + bal).toFixed(2)) : 0;
        return {
          id: adj.id || `loaded-pa-${idx}`,
          srNo: String(adj.srNo),
          adjustmentType: dbAdjTypeToUi(adj.adjustmentType),
          offerId: adj.offerId ?? adj.offer?.id ?? undefined,
          offerNo:
            adj.offerNo ??
            (adj.offer ? adj.offer.offerNo ?? String(adj.offer.entryNo) : ''),
          invoiceId: adj.invoiceId ?? undefined,
          billNo:
            adj.billNo ??
            (adj.invoice
              ? adj.invoice.suppBillNo
                ? `${adj.invoice.entryNo} (${adj.invoice.suppBillNo})`
                : String(adj.invoice.entryNo)
              : ''),
          billDate: adj.billDate ? adj.billDate.slice(0, 10) : '',
          dueBefore: dueBefore > 0 ? dueBefore.toFixed(2) : '',
          adjAmount: adjAmt.toFixed(2),
          billBalance: bal.toFixed(2),
          remark: adj.remark ?? '',
        };
      });
      setRows(mapped);
      setSelectedRowId(mapped[0].id);
    } else {
      const empty = createEmptyRow(1);
      setRows([empty]);
      setSelectedRowId(empty.id);
    }

    if (payment.sundryBreakdown) {
      const sb = payment.sundryBreakdown;
      setSundries({
        rdAmount: Number(sb.rdAmount).toFixed(2),
        cdAmount: Number(sb.cdAmount).toFixed(2),
        grAmount: Number(sb.grAmount).toFixed(2),
        agComm: Number(sb.agComm).toFixed(2),
        ddComm: Number(sb.ddComm).toFixed(2),
        freight: Number(sb.freight).toFixed(2),
        insurance: Number(sb.insurance).toFixed(2),
        claimShort: Number(sb.claimShort).toFixed(2),
        tdsAmount: Number(sb.tdsAmount).toFixed(2),
        tdsOnInt: Number(sb.tdsOnInt).toFixed(2),
        interest: Number(sb.interest).toFixed(2),
        ddChqAmt: Number(sb.ddChqAmt).toFixed(2),
        onAcAmt: Number(sb.onAcAmt).toFixed(2),
        alreadyPaid: Number(sb.alreadyPaid).toFixed(2),
      });
    } else {
      setSundries({ ...EMPTY_SUNDRIES });
    }

    onStatusToast(`Loaded Payment Advise #${payment.entryNo} for editing.`);
  };

  const handleSaveEntry = async () => {
    if (!form.partyId) {
      const msg = 'Please select a Party Name before saving.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.supplierId) {
      const msg = 'Please select a Supplier Name before saving.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }

    const activeRows = rows.filter((r) => !isRowBlank(r));
    if (activeRows.length === 0 && !(parseFloat(sundries.ddChqAmt) > 0)) {
      const msg = 'Select at least one Order / Bill or enter a Payment amount before saving.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const isEditing = Boolean(editingPaymentId);
      const url = isEditing
        ? `/api/payment-advises/${editingPaymentId}`
        : '/api/payment-advises';
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adviseNo: form.adviseNo,
          adviseDate: form.adviseDate,
          partyId: form.partyId,
          supplierId: form.supplierId,
          paymentMode: form.paymentMode,
          chqDdNo: form.chqNo,
          chqDdDate: form.chqDate || null,
          bankBranch: form.bankBranch,
          narrRemark: form.narrRemark,
          calculationIn: form.calcIn,
          commPercent: form.commPercent || 0,
          commAmount: form.commAmt || 0,
          postAccount: form.postAccount,
          postLedger: form.postLedger,
          netAmount: totals.adj,
          longNarration: form.longNarration,
          adjustments: activeRows.map((r) => ({
            adjustmentType: r.adjustmentType,
            offerId: r.offerId || null,
            offerNo: r.offerNo || null,
            invoiceId: r.invoiceId || null,
            billNo: r.billNo || null,
            billDate: r.billDate || null,
            adjAmount: r.adjAmount || 0,
            billBalance: r.billBalance || 0,
            remark: r.remark || null,
          })),
          sundryBreakdown: sundries,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to save Payment Advise.');
      }

      const savedEntryNo = payload.item?.entryNo ?? form.entryNo;
      const remDue = Number(payload.item?.balanceAmount ?? 0);
      if (typeof payload.nextEntryNo === 'number') {
        updateCachedEntryNumbers({ nextPaymentEntryNo: payload.nextEntryNo });
      }
      onStatusToast(
        isEditing
          ? `Updated Payment Advise #${savedEntryNo} (Remaining Dues: ₹${remDue.toFixed(2)}).`
          : `Saved Payment Advise #${savedEntryNo} (Remaining Dues: ₹${remDue.toFixed(2)}).`,
      );

      await loadWorkspace(true, true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Payment Advise.';
      setErrorMessage(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (editingPaymentId) {
      setIsSaving(true);
      setErrorMessage(null);
      try {
        const res = await fetch(`/api/payment-advises/${editingPaymentId}`, {
          method: 'DELETE',
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.error || 'Failed to delete Payment Advise.');
        }
        onStatusToast(
          `Deleted Payment Advise #${form.entryNo} and restored bill dues.`,
        );
        await loadWorkspace(true, true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete Payment Advise.';
        setErrorMessage(msg);
        onStatusToast(msg);
      } finally {
        setIsSaving(false);
      }
      return;
    }

    await loadWorkspace(true, true);
    onStatusToast('Payment Advise refreshed for new entry.');
  };

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      onClose();
      return;
    }
    if (action === 'add') {
      const next = createEmptyRow(rows.length + 1);
      setRows((prev) => [...prev, next]);
      setSelectedRowId(next.id);
      onStatusToast(`Added Payment Advise row #${rows.length + 1}.`);
      return;
    }
    if (action === 'new') {
      void loadWorkspace(true, true);
      onStatusToast('Refreshed Payment Advise for new entry.');
      return;
    }
    if (action === 'save') {
      void handleSaveEntry();
      return;
    }
    if (action === 'delete') {
      void handleDeleteEntry();
      return;
    }
    if (action === 'view' || action === 'modify') {
      setIsSavedModalOpen(true);
      return;
    }
    if (action === 'print') {
      window.print();
      return;
    }
  };

  const handleQuickMasterCreated = (kind: MasterEntityKind, record: CreatedMasterRecord) => {
    const updated = applyCreatedMasterToCache(kind, record);
    if (updated) {
      setParties(updated.parties);
      setSuppliers(updated.suppliers);
      setCities(updated.cities);
    }
    if (kind === 'party') {
      setForm((prev) => ({ ...prev, partyId: record.id }));
    } else if (kind === 'supplier') {
      setForm((prev) => ({ ...prev, supplierId: record.id }));
    }
    onStatusToast(`Created ${kind === 'party' ? 'Party' : 'Supplier'} "${record.name}".`);
  };

  const createPlusButton = (kind: MasterEntityKind, label: string) => (
    <button
      type="button"
      title={`Create new ${label}`}
      aria-label={`Create new ${label}`}
      onClick={() => setQuickModalKind(kind)}
      className="h-7 w-7 rounded-md border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 hover:border-brand-300 inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20"
    >
      <span className="material-symbols-rounded text-[16px]" aria-hidden="true">
        add
      </span>
    </button>
  );

  return (
    <div className="h-full flex flex-col gap-1.5 min-h-0">
      {errorMessage && (
        <div className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-3">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-800 font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Card Header */}
      <div className="shrink-0 grid grid-cols-1 xl:grid-cols-12 gap-2">
        <Card className="xl:col-span-4">
          <CardHeader
            title="Party & Advise Info"
            icon="account_balance_wallet"
            action={
              <div className="flex items-center gap-1.5">
                {isLoadingContext && <Badge tone="neutral">Syncing...</Badge>}
                <Badge tone={editingPaymentId ? 'brand' : 'amber'}>
                  {editingPaymentId ? `Editing #${form.entryNo}` : `Entry #${form.entryNo}`}
                </Badge>
              </div>
            }
          />
          <div className="p-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <FormField
              id="pa-entry"
              label="Entry No."
              value={form.entryNo}
              onChange={updateField('entryNo')}
              highlight
              readOnly
              tabular
            />
            <FormField
              id="pa-date"
              label="Advise Date"
              type="date"
              value={form.adviseDate}
              onChange={updateField('adviseDate')}
              tabular
            />
            <FormField
              id="pa-no"
              label="Advise No."
              value={form.adviseNo}
              onChange={updateField('adviseNo')}
            />
            <FormField
              id="pa-mode"
              label="Payment Mode (F2)"
              value={form.paymentMode}
              onChange={updateField('paymentMode')}
              optionItems={paymentModeOptions}
              onKeyDown={openF2OnKey('paymentMode')}
              hintTitle="Press F2 to open Payment Mode Master"
            />
            <FormField
              id="pa-party"
              label="Party Name (F2)"
              value={form.partyId}
              onChange={(val) => handlePartyOrSupplierSelect(val, form.supplierId)}
              optionItems={partySelectOptions}
              emptyOptionLabel="Select Party..."
              actionSlot={createPlusButton('party', 'Party')}
              onKeyDown={openF2OnKey('party')}
              hintTitle="Press F2 to open Party Master"
              className="col-span-2"
            />
            <FormField
              id="pa-supp"
              label="Supplier Name (F2)"
              value={form.supplierId}
              onChange={(val) => handlePartyOrSupplierSelect(form.partyId, val)}
              optionItems={supplierSelectOptions}
              emptyOptionLabel="Select Supplier..."
              actionSlot={createPlusButton('supplier', 'Supplier')}
              onKeyDown={openF2OnKey('supplier')}
              hintTitle="Press F2 to open Supplier Master"
              className="col-span-2"
            />
          </div>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Instrument & Bank Details" icon="account_balance" />
          <div className="p-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <FormField
              id="pa-net"
              label="Total Settled Amt"
              value={totals.adj}
              onChange={() => {}}
              readOnly
              highlight
              tabular
            />
            <FormField
              id="pa-due-rem"
              label="Remaining Dues"
              value={totals.bal}
              onChange={() => {}}
              readOnly
              tabular
            />
            <FormField
              id="pa-chq-no"
              label="Chq / DD / UTR No"
              value={form.chqNo}
              onChange={updateField('chqNo')}
              tabular
            />
            <FormField
              id="pa-chq-date"
              label="Chq / DD Date"
              type="date"
              value={form.chqDate}
              onChange={updateField('chqDate')}
              tabular
            />
            <FormField
              id="pa-bank"
              label="Bank / Branch"
              value={form.bankBranch}
              onChange={updateField('bankBranch')}
              className="col-span-2"
            />
            <FormField
              id="pa-remark"
              label="Narr / Remark"
              value={form.narrRemark}
              onChange={updateField('narrRemark')}
              className="col-span-2"
            />
          </div>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Commission & Ledger Posting" icon="settings_suggest" />
          <div className="p-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <FormField
              id="pa-calc-in"
              label="Calculation In"
              value={form.calcIn}
              onChange={updateField('calcIn')}
              options={['NET AMT', 'GROSS AMT']}
              className="col-span-2"
            />
            <FormField
              id="pa-comm-pct"
              label="Comm %"
              value={form.commPercent}
              onChange={updateField('commPercent')}
              placeholder="0.00"
              tabular
            />
            <FormField
              id="pa-comm-amt"
              label="Comm. Amt"
              value={form.commAmt}
              onChange={updateField('commAmt')}
              tabular
            />
            <FormField
              id="pa-post-acc"
              label="Post Account"
              value={form.postAccount}
              onChange={updateField('postAccount')}
              options={['SUPPLIER', 'PARTY']}
              className="col-span-2"
            />
            <FormField
              id="pa-post-ldg"
              label="Post Ledger"
              value={form.postLedger}
              onChange={updateField('postLedger')}
              options={['NO', 'YES']}
              className="col-span-2"
            />
          </div>
        </Card>
      </div>

      {/* Main Middle Split: Left 9 cols (Order Settlement + Bill Grid), Right 3 cols (Sundry Breakdown) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 gap-2.5">
        <div className="xl:col-span-9 flex flex-col gap-2 min-h-0">
          {/* Order-Wise Finish Offer & Bills Settlement Panel */}
          <OrderPaymentSettlementCard
            partySelected={Boolean(form.partyId)}
            supplierSelected={Boolean(form.supplierId)}
            loading={isLoadingPending}
            orders={orders}
            unlinkedBills={unlinkedBills}
            summaries={pendingSummaries}
            totals={pendingTotals}
            activeAdjustments={rows}
            onSelectPartySupplier={(pId, sId) => handlePartyOrSupplierSelect(pId, sId)}
            onToggleBill={handleToggleBill}
            onSettleFullOrder={handleSettleFullOrder}
            onAllocateOrderAmount={handleAllocateOrderAmount}
            onAddOrderAdvance={handleAddOrderAdvance}
            onAutoAllocateAll={handleAutoAllocateAll}
          />

          {/* Main Adjustment Table */}
          <Card className="flex-1 min-h-0 flex flex-col">
            <CardHeader
              title="Order & Bill Adjustment Grid"
              subtitle="Edit Paid / Adj. Amt to make partial payments — Dues After updates automatically"
              icon="receipt"
              action={
                <Button variant="outline" size="sm" icon="add" onClick={() => handleAction('add')}>
                  Add Row
                </Button>
              }
            />
            <DataTable
              columns={columns}
              rows={rows}
              selectedRowId={selectedRowId}
              onSelectRow={setSelectedRowId}
              onCellChange={handleCellChange}
              onDeleteRow={deleteRow}
            />
            <div className="shrink-0 px-3 py-2 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-[11px]">
                <span className="text-slate-600">
                  Due Before:{' '}
                  <strong className="font-mono text-slate-900">₹{totals.dueBefore}</strong>
                </span>
                <span className="text-slate-600">
                  Settled:{' '}
                  <strong className="font-mono text-brand-700">₹{totals.adj}</strong>
                </span>
                <span className="text-slate-600">
                  Remaining Dues:{' '}
                  <strong
                    className={`font-mono ${
                      parseFloat(totals.bal) > 0.009 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    ₹{totals.bal}
                  </strong>
                </span>
                <span className="text-slate-600">
                  Net Bank/Cash:{' '}
                  <strong className="font-mono text-slate-900">₹{totals.netCashOrBank}</strong>
                </span>
              </div>
              <div className="flex-1 min-w-[240px] max-w-md">
                <input
                  id="long-narration"
                  type="text"
                  value={form.longNarration}
                  onChange={(e) => updateField('longNarration')(e.target.value)}
                  placeholder="Long narration for ledger voucher..."
                  aria-label="Long Narration"
                  className="w-full h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>
          </Card>
        </div>

        <Card className="xl:col-span-3 flex flex-col min-h-0">
          <CardHeader
            title="Add / Less Sundry Breakdown"
            subtitle={`Less ₹${sundrySummary.deductions.toFixed(2)} · Add ₹${sundrySummary.additions.toFixed(2)}`}
            icon="list_alt"
          />
          <div className="p-2.5 flex-1 min-h-0 overflow-y-auto grid grid-cols-2 gap-x-2 gap-y-1.5 content-start">
            {SUNDRY_FIELDS.map((field) => (
              <div key={field.key} className="flex flex-col gap-0.5">
                <label className="text-[10px] font-medium text-slate-500 truncate">{field.label}</label>
                <input
                  type="text"
                  value={sundries[field.key]}
                  onChange={(e) =>
                    setSundries((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="h-7 rounded-md border border-slate-200 px-2 text-right font-mono text-xs tabular-nums focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <WorkspaceActionBar
        entryLabel={
          editingPaymentId
            ? `Editing Payment Advise #${form.entryNo}`
            : `Payment Advise #${form.entryNo}`
        }
        hints={['F1 Next Step', 'Order-wise FIFO', 'Partial Bill Dues', 'ESC Close']}
        showPrint
        isBusy={isSaving}
        onAction={handleAction}
      />

      {quickModalKind && (
        <QuickMasterModal
          kind={quickModalKind}
          existingCities={cities}
          onClose={() => setQuickModalKind(null)}
          onCreated={handleQuickMasterCreated}
        />
      )}

      <SavedPaymentAdvisesModal
        isOpen={isSavedModalOpen}
        onClose={() => setIsSavedModalOpen(false)}
        onSelectPayment={handleLoadSavedPayment}
        onDeletedPayment={(nextEntryNo, deletedEntryNo) => {
          updateCachedEntryNumbers({ nextPaymentEntryNo: nextEntryNo });
          onStatusToast(`Deleted Payment Advise #${deletedEntryNo} and restored bill dues.`);
          if (editingPaymentId) {
            void loadWorkspace(true, true);
          } else {
            void fetchPendingOrders(form.partyId, form.supplierId, null);
          }
        }}
      />
    </div>
  );
};
