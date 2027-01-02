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
  BankOption,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  getLocalTodayIso,
  PartyOption,
  PaymentModeOption,
  subscribeWorkspaceContext,
  SupplierOption,
  updateCachedEntryNumbers,
} from '../../lib/workspaceStore';
import { OrderBillDto, OrderSettlementGroupDto } from './OrderPaymentSettlementCard';
import { PendingBillsModal } from './PendingBillsModal';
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
  baseDue: string;
  adjAmount: string;
  billBalance: string;
  remark: string;
}

interface PaymentAdviseWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

const PAYMENT_MODE_OPTIONS = [
  'CASH',
  'DD',
  'NET BANKING',
  'TRANSFER',
  'CHEQUE',
  'ONLINE',
  'BY OS',
];

const ADJUSTMENT_TYPE_OPTIONS = [
  'AGAINST REF/BILL',
  'AGENCY COMMISSION',
  'CARTAGE/FREIGHT',
  'CASH DISCOUNT',
  'CLAIM/SHORTAGE',
  'DD COMMISSION',
  'GOODS RETURN',
  'GST ON INTEREST',
  'INSURANCE',
  'INTEREST',
  'OLD ON A/C AG.REF.',
  'OLD ON A/C GR',
  'OLD ON A/C INTEREST',
  'ON ACCOUNT',
  'OTHER/MIS DEDUCTION',
  'RATE DIFF.',
  'SUB AGENCY COMMISSION',
  'TDS (INTEREST)',
  'TDS (INVOICE)',
];

const SUNDRY_FIELDS = [
  { key: 'rdAmount', label: 'RD Amount' },
  { key: 'cdAmount', label: 'CD Amount' },
  { key: 'grAmount', label: 'GR Amount' },
  { key: 'agComm', label: 'Ag. Comm.' },
  { key: 'ddComm', label: 'DD Comm.' },
  { key: 'freight', label: 'Freight' },
  { key: 'insurance', label: 'Insurance' },
  { key: 'claimShort', label: 'Claim/Short' },
  { key: 'tdsAmount', label: 'TDS Amount' },
  { key: 'tdsOnInt', label: 'TDS On Int.' },
  { key: 'interest', label: 'Interest' },
  { key: 'ddChqAmt', label: 'DD/Chq Amt' },
  { key: 'onAcAmt', label: 'On A/c Amt' },
  { key: 'alreadyPaid', label: 'Already Paid' },
] as const;

type SundryKey = (typeof SUNDRY_FIELDS)[number]['key'];

const createEmptyRow = (index: number): PaymentAdjustmentRow => ({
  id: `pa-row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
  srNo: String(index),
  adjustmentType: 'AGAINST REF/BILL',
  offerId: undefined,
  offerNo: '',
  invoiceId: undefined,
  billNo: '',
  billDate: '',
  baseDue: '',
  adjAmount: '',
  billBalance: '',
  remark: '',
});

function formatDisplayDate(iso: string): string {
  const parts = (iso || '').slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

function dbPaymentModeToUi(mode: string): string {
  const map: Record<string, string> = {
    NET_BANKING: 'NET BANKING',
    BY_OS: 'BY OS',
    NEFT_RTGS: 'NET BANKING',
    CASH: 'CASH',
    DD: 'DD',
    TRANSFER: 'TRANSFER',
    CHEQUE: 'CHEQUE',
    ONLINE: 'ONLINE',
  };
  return map[mode] ?? mode.replace(/_/g, ' ');
}

function dbAdjTypeToUi(adjType: string): string {
  const map: Record<string, string> = {
    AGAINST_REF_BILL: 'AGAINST REF/BILL',
    AGAINST_BILL: 'AGAINST REF/BILL',
    AGENCY_COMMISSION: 'AGENCY COMMISSION',
    CARTAGE_FREIGHT: 'CARTAGE/FREIGHT',
    CASH_DISCOUNT: 'CASH DISCOUNT',
    CLAIM_SHORTAGE: 'CLAIM/SHORTAGE',
    DD_COMMISSION: 'DD COMMISSION',
    GOODS_RETURN: 'GOODS RETURN',
    GST_ON_INTEREST: 'GST ON INTEREST',
    INSURANCE: 'INSURANCE',
    INTEREST: 'INTEREST',
    OLD_ON_AC_AG_REF: 'OLD ON A/C AG.REF.',
    OLD_ON_AC_GR: 'OLD ON A/C GR',
    OLD_ON_AC_INTEREST: 'OLD ON A/C INTEREST',
    ON_ACCOUNT: 'ON ACCOUNT',
    OTHER_MIS_DEDUCTION: 'OTHER/MIS DEDUCTION',
    RATE_DIFF: 'RATE DIFF.',
    SUB_AGENCY_COMMISSION: 'SUB AGENCY COMMISSION',
    TDS_INTEREST: 'TDS (INTEREST)',
    TDS_INVOICE: 'TDS (INVOICE)',
  };
  return map[adjType] ?? adjType.replace(/_/g, ' ');
}

function isRowBlank(row: PaymentAdjustmentRow): boolean {
  return !row.invoiceId && !row.billNo.trim() && !(parseFloat(row.adjAmount) > 0);
}

function renumberRows(rows: PaymentAdjustmentRow[]): PaymentAdjustmentRow[] {
  return rows.map((r, idx) => ({ ...r, srNo: String(idx + 1) }));
}

function recomputeRunningBillBalances(rows: PaymentAdjustmentRow[]): PaymentAdjustmentRow[] {
  const runningBalance = new Map<string, number>();

  return rows.map((row) => {
    const key = row.invoiceId || row.billNo.trim().toUpperCase();
    if (!key) {
      return { ...row, billBalance: '' };
    }
    const baseNum = parseFloat(row.baseDue);
    const adjNum = parseFloat(row.adjAmount) || 0;
    if (!Number.isFinite(baseNum) && !runningBalance.has(key)) {
      return row;
    }

    const startBal = runningBalance.has(key)
      ? (runningBalance.get(key) as number)
      : Number.isFinite(baseNum)
      ? baseNum
      : 0;

    const afterBal = Math.max(0, Number((startBal - adjNum).toFixed(2)));
    runningBalance.set(key, afterBal);

    return {
      ...row,
      billBalance: afterBal.toFixed(2),
    };
  });
}

function computeSundryTotals(rows: PaymentAdjustmentRow[]): Record<SundryKey, string> {
  const sums: Record<SundryKey, number> = {
    rdAmount: 0,
    cdAmount: 0,
    grAmount: 0,
    agComm: 0,
    ddComm: 0,
    freight: 0,
    insurance: 0,
    claimShort: 0,
    tdsAmount: 0,
    tdsOnInt: 0,
    interest: 0,
    ddChqAmt: 0,
    onAcAmt: 0,
    alreadyPaid: 0,
  };

  for (const r of rows) {
    const amt = parseFloat(r.adjAmount) || 0;
    if (amt === 0) continue;
    switch (r.adjustmentType) {
      case 'RATE DIFF.':
        sums.rdAmount += amt;
        break;
      case 'CASH DISCOUNT':
        sums.cdAmount += amt;
        break;
      case 'GOODS RETURN':
      case 'OLD ON A/C GR':
        sums.grAmount += amt;
        break;
      case 'AGENCY COMMISSION':
      case 'SUB AGENCY COMMISSION':
        sums.agComm += amt;
        break;
      case 'DD COMMISSION':
        sums.ddComm += amt;
        break;
      case 'CARTAGE/FREIGHT':
        sums.freight += amt;
        break;
      case 'INSURANCE':
        sums.insurance += amt;
        break;
      case 'CLAIM/SHORTAGE':
      case 'OTHER/MIS DEDUCTION':
        sums.claimShort += amt;
        break;
      case 'TDS (INVOICE)':
        sums.tdsAmount += amt;
        break;
      case 'TDS (INTEREST)':
        sums.tdsOnInt += amt;
        break;
      case 'INTEREST':
      case 'GST ON INTEREST':
      case 'OLD ON A/C INTEREST':
        sums.interest += amt;
        break;
      case 'AGAINST REF/BILL':
      case 'OLD ON A/C AG.REF.':
        sums.ddChqAmt += amt;
        break;
      case 'ON ACCOUNT':
        sums.onAcAmt += amt;
        break;
      default:
        break;
    }
  }

  return Object.fromEntries(
    Object.entries(sums).map(([k, v]) => [k, v.toFixed(2)]),
  ) as Record<SundryKey, string>;
}

export const PaymentAdviseWindow: React.FC<PaymentAdviseWindowProps> = ({
  onClose,
  onStatusToast,
}) => {
  const initialCache = getCachedWorkspaceContext();

  const [parties, setParties] = useState<PartyOption[]>(() => initialCache?.parties ?? []);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>(() => initialCache?.suppliers ?? []);
  const [banks, setBanks] = useState<BankOption[]>(() => initialCache?.banks ?? []);
  const [, setPaymentModesMaster] = useState<PaymentModeOption[]>(
    () => initialCache?.paymentModes ?? [],
  );

  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(!initialCache);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isSavedModalOpen, setIsSavedModalOpen] = useState(false);
  const [billPickerRowId, setBillPickerRowId] = useState<string | null>(null);
  const { openF2Master } = useF2Navigation();

  const [orders, setOrders] = useState<OrderSettlementGroupDto[]>([]);
  const [unlinkedBills, setUnlinkedBills] = useState<OrderBillDto[]>([]);
  const [isLoadingPending, setIsLoadingPending] = useState(false);

  const [form, setForm] = useState(() => {
    const entry = String(initialCache?.nextPaymentEntryNo ?? 1);
    return {
      entryNo: entry,
      adviseNo: entry,
      adviseDate: initialCache?.serverDate ?? getLocalTodayIso(),
      partyId: '',
      supplierId: '',
      paymentMode: 'NET BANKING',
      netAmount: '',
      chqNo: '',
      chqDate: initialCache?.serverDate ?? getLocalTodayIso(),
      bankBranch: '',
      narrRemark: '',
      longNarration: '',
    };
  });

  const [rows, setRows] = useState<PaymentAdjustmentRow[]>([createEmptyRow(1)]);
  const [selectedRowId, setSelectedRowId] = useState(rows[0].id);

  const applyF2Selection = (kind: F2FieldKind, rec: Record<string, unknown>) => {
    const id = String(rec.id ?? '');
    const name = String(rec.name ?? '');
    if (kind === 'party') {
      handlePartyOrSupplierSelect(id, form.supplierId);
    } else if (kind === 'supplier') {
      handlePartyOrSupplierSelect(form.partyId, id);
    } else if (kind === 'paymentMode') {
      setForm((prev) => ({ ...prev, paymentMode: name }));
    } else if (kind === 'bank') {
      setForm((prev) => ({ ...prev, bankBranch: name }));
    }
    onStatusToast(`Saved ${kind} in Master and resumed Payment Advise.`);
  };

  const openF2OnKey = (kind: F2FieldKind) =>
    (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (e.key === 'F2' || e.code === 'F2') {
        e.preventDefault();
        e.stopPropagation();
        openF2Master({
          fieldKind: kind,
          returnFocusId: e.currentTarget.id || undefined,
          onSelectCreated: (rec) => applyF2Selection(kind, rec),
        });
        return;
      }
      if (e.key === 'Enter' && e.currentTarget.tagName === 'SELECT') {
        const sel = e.currentTarget as HTMLSelectElement;
        if (sel.dataset.enterOpened !== 'true') {
          try {
            (sel as HTMLSelectElement & { showPicker?: () => void }).showPicker?.();
            sel.dataset.enterOpened = 'true';
            e.preventDefault();
            e.stopPropagation();
          } catch {
            // Browser blocked programmatic showPicker
          }
        } else {
          delete sel.dataset.enterOpened;
        }
      }
    };

  const applyNewEntryForm = useCallback((nextEntryNo: number, serverDate: string) => {
    const firstRow = createEmptyRow(1);
    const entry = String(nextEntryNo);
    setEditingPaymentId(null);
    setErrorMessage(null);
    setForm({
      entryNo: entry,
      adviseNo: entry,
      adviseDate: serverDate,
      partyId: '',
      supplierId: '',
      paymentMode: 'NET BANKING',
      netAmount: '',
      chqNo: '',
      chqDate: serverDate,
      bankBranch: '',
      narrRemark: '',
      longNarration: '',
    });
    setRows([firstRow]);
    setSelectedRowId(firstRow.id);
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
        setBanks(data.banks);
        setPaymentModesMaster(data.paymentModes);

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
        setBanks(data.banks);
        setPaymentModesMaster(data.paymentModes);
      }),
    [],
  );

  const fetchPendingOrders = useCallback(
    async (partyId: string, supplierId: string, excludePaymentId: string | null) => {
      if (!partyId || !supplierId) {
        setOrders([]);
        setUnlinkedBills([]);
        return;
      }
      setIsLoadingPending(true);
      try {
        const params = new URLSearchParams({ partyId, supplierId });
        if (excludePaymentId) params.set('excludePaymentId', excludePaymentId);

        const res = await fetch(`/api/payment-advises/pending-orders?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load pending bills.');
        }

        setOrders(data.orders ?? []);
        setUnlinkedBills(data.unlinkedBills ?? []);
      } catch (err) {
        onStatusToast(err instanceof Error ? err.message : 'Failed to load pending bills.');
      } finally {
        setIsLoadingPending(false);
      }
    },
    [onStatusToast],
  );

  useEffect(() => {
    void fetchPendingOrders(form.partyId, form.supplierId, editingPaymentId);
  }, [form.partyId, form.supplierId, editingPaymentId, fetchPendingOrders]);

  const availableBills = useMemo<OrderBillDto[]>(() => {
    const map = new Map<string, OrderBillDto>();
    for (const o of orders) {
      for (const b of o.bills) {
        map.set(b.invoiceId, b);
      }
    }
    for (const b of unlinkedBills) {
      map.set(b.invoiceId, b);
    }
    return Array.from(map.values()).sort((a, b) => a.billDate.localeCompare(b.billDate));
  }, [orders, unlinkedBills]);

  const partySelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      parties.map((p) => ({
        value: p.id,
        label: p.name,
        meta: p.city || undefined,
      })),
    [parties],
  );

  const supplierSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      suppliers.map((s) => ({
        value: s.id,
        label: s.name,
        meta: s.city || undefined,
      })),
    [suppliers],
  );

  const paymentModeOptions = useMemo<SelectOptionItem[]>(
    () => PAYMENT_MODE_OPTIONS.map((m) => ({ value: m, label: m })),
    [],
  );

  const bankSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const list: SelectOptionItem[] = banks.map((b) => ({
      value: b.name,
      label: b.name,
      meta: b.branch || undefined,
    }));
    const current = form.bankBranch.trim();
    if (current && !list.some((opt) => opt.value.toUpperCase() === current.toUpperCase())) {
      list.unshift({ value: current, label: current });
    }
    return list;
  }, [banks, form.bankBranch]);

  const sundries = useMemo(() => computeSundryTotals(rows), [rows]);

  const totalAdj = useMemo(
    () => Number(((parseFloat(sundries.ddChqAmt) || 0) + (parseFloat(sundries.onAcAmt) || 0)).toFixed(2)),
    [sundries.ddChqAmt, sundries.onAcAmt],
  );

  const balanceAmount = useMemo(() => {
    const net = parseFloat(form.netAmount) || 0;
    return Number((net - totalAdj).toFixed(2));
  }, [form.netAmount, totalAdj]);

  const columns = useMemo<TableColumn<PaymentAdjustmentRow>[]>(
    () => [
      { key: 'srNo', header: 'Sr-No', widthClass: 'w-[5%]', readOnly: true, tabular: true },
      {
        key: 'adjustmentType',
        header: 'Adjustment Type/Name',
        widthClass: 'w-[24%]',
        options: ADJUSTMENT_TYPE_OPTIONS,
      },
      {
        key: 'billNo',
        header: 'Bill No.',
        widthClass: 'w-[12%]',
        tabular: true,
        placeholder: 'F2 / Enter',
      },
      { key: 'billDate', header: 'Bill Date', widthClass: 'w-[12%]', tabular: true, readOnly: true },
      { key: 'adjAmount', header: 'Adj. Amount', widthClass: 'w-[13%]', align: 'right', tabular: true, placeholder: '0.00' },
      { key: 'billBalance', header: 'Bill Balance', widthClass: 'w-[13%]', align: 'right', readOnly: true, tabular: true },
      { key: 'remark', header: 'Remark/Narration', widthClass: 'w-[21%]', placeholder: 'Note' },
    ],
    [],
  );

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === 'netAmount') {
      const netNum = parseFloat(value) || 0;
      setRows((prev) => {
        const linkedRows = prev.filter((r) => Boolean(r.invoiceId || r.billNo.trim()));
        if (linkedRows.length !== 1 || netNum <= 0) return prev;
        const target = linkedRows[0];
        const baseDue = parseFloat(target.baseDue);
        const capped = Number.isFinite(baseDue) && baseDue > 0 ? Math.min(netNum, baseDue) : netNum;
        const updated = prev.map((r) =>
          r.id === target.id ? { ...r, adjAmount: capped.toFixed(2) } : r,
        );
        return recomputeRunningBillBalances(updated);
      });
    }
  };

  const handlePartyOrSupplierSelect = (partyId: string, supplierId: string) => {
    setForm((prev) => ({ ...prev, partyId, supplierId }));
    if (!editingPaymentId) {
      const fresh = createEmptyRow(1);
      setRows([fresh]);
      setSelectedRowId(fresh.id);
    }
  };

  const getRowAvailableBillBalance = (
    allRows: PaymentAdjustmentRow[],
    targetRowId: string,
    billKey: string,
    baseDue: number,
  ): number => {
    const usedByOtherRows = allRows.reduce((sum, r) => {
      if (r.id === targetRowId) return sum;
      const k = r.invoiceId || r.billNo.trim().toUpperCase();
      return k === billKey ? sum + (parseFloat(r.adjAmount) || 0) : sum;
    }, 0);
    return Math.max(0, Number((baseDue - usedByOtherRows).toFixed(2)));
  };

  const getDefaultAdjForBill = (
    allRows: PaymentAdjustmentRow[],
    targetRowId: string,
    billKey: string,
    baseDue: number,
  ): string => {
    const availDue = getRowAvailableBillBalance(allRows, targetRowId, billKey, baseDue);
    const netNum = parseFloat(form.netAmount) || 0;
    if (netNum <= 0) {
      return availDue.toFixed(2);
    }
    const otherRowsAdj = allRows.reduce((sum, r) => {
      if (r.id === targetRowId) return sum;
      return sum + (parseFloat(r.adjAmount) || 0);
    }, 0);
    const remainingNet = Math.max(0, Number((netNum - otherRowsAdj).toFixed(2)));
    return Math.min(remainingNet, availDue).toFixed(2);
  };

  const handleBillSelected = (bill: OrderBillDto) => {
    if (!billPickerRowId) return;
    const targetRowId = billPickerRowId;
    const billDisplay = bill.suppBillNo || String(bill.entryNo);
    const billKey = bill.invoiceId || billDisplay.toUpperCase();
    const offerLabel =
      bill.offerNo || (bill.linkedOfferNos.length > 0 ? bill.linkedOfferNos[0] : '');

    setRows((prev) => {
      const defaultAdj = getDefaultAdjForBill(prev, targetRowId, billKey, bill.dueAmount);
      const updated = prev.map((row) => {
        if (row.id !== targetRowId) return row;
        return {
          ...row,
          invoiceId: bill.invoiceId,
          offerId: bill.offerId ?? undefined,
          offerNo: offerLabel,
          billNo: billDisplay,
          billDate: formatDisplayDate(bill.billDate),
          baseDue: bill.dueAmount.toFixed(2),
          adjAmount: defaultAdj,
        };
      });
      return recomputeRunningBillBalances(updated);
    });

    const netNum = parseFloat(form.netAmount) || 0;
    const cappedMsg =
      netNum > bill.dueAmount + 0.009
        ? ` — capped at bill balance ₹${bill.dueAmount.toFixed(2)}`
        : '';
    setErrorMessage(null);
    window.setTimeout(() => {
      document.getElementById(`cell-${targetRowId}-adjAmount`)?.focus();
    }, 30);
    onStatusToast(
      `Selected Bill ${billDisplay} (Balance ₹${bill.dueAmount.toFixed(2)})${cappedMsg}.`,
    );
  };

  const handleCellChange = (rowId: string, key: keyof PaymentAdjustmentRow, value: string) => {
    setRows((prev) => {
      let validationError: string | null = null;
      const updated = prev.map((row) => {
        if (row.id !== rowId) return row;
        const nextRow = { ...row, [key]: value };
        if (key === 'billNo' && value.trim()) {
          const matched = availableBills.find(
            (b) =>
              (b.suppBillNo ?? '').toUpperCase() === value.trim().toUpperCase() ||
              String(b.entryNo) === value.trim(),
          );
          if (matched) {
            const billKey = matched.invoiceId || (matched.suppBillNo || String(matched.entryNo)).toUpperCase();
            nextRow.invoiceId = matched.invoiceId;
            nextRow.offerId = matched.offerId ?? undefined;
            nextRow.offerNo =
              matched.offerNo || (matched.linkedOfferNos.length > 0 ? matched.linkedOfferNos[0] : '');
            nextRow.billDate = formatDisplayDate(matched.billDate);
            nextRow.baseDue = matched.dueAmount.toFixed(2);
            nextRow.adjAmount = getDefaultAdjForBill(prev, rowId, billKey, matched.dueAmount);
          }
        }
        if (key === 'adjAmount') {
          const billKey = nextRow.invoiceId || nextRow.billNo.trim().toUpperCase();
          const baseNum = parseFloat(nextRow.baseDue);
          const adjNum = parseFloat(value) || 0;
          if (billKey && Number.isFinite(baseNum) && baseNum > 0) {
            const availDue = getRowAvailableBillBalance(prev, rowId, billKey, baseNum);
            if (adjNum > availDue + 0.009) {
              validationError = `Adjustment amount (₹${adjNum.toFixed(2)}) for Bill ${nextRow.billNo} must not exceed bill balance (₹${availDue.toFixed(2)}).`;
            }
          }
        }
        return nextRow;
      });
      if (key === 'adjAmount') {
        setErrorMessage(validationError);
      }
      return recomputeRunningBillBalances(updated);
    });
  };

  const deleteRow = (rowId: string) => {
    if (rows.length <= 1) {
      const fresh = createEmptyRow(1);
      setRows([fresh]);
      setSelectedRowId(fresh.id);
      return;
    }
    const remaining = recomputeRunningBillBalances(renumberRows(rows.filter((r) => r.id !== rowId)));
    setRows(remaining);
    setSelectedRowId(remaining[0].id);
  };

  const handleLoadSavedPayment = (payment: SavedPaymentAdviseDto) => {
    setEditingPaymentId(payment.id);
    setErrorMessage(null);
    setForm({
      entryNo: String(payment.entryNo),
      adviseNo: payment.adviseNo ?? String(payment.entryNo),
      adviseDate: payment.adviseDate.slice(0, 10),
      partyId: payment.partyId,
      supplierId: payment.supplierId,
      paymentMode: dbPaymentModeToUi(payment.paymentMode),
      netAmount: Number(payment.netAmount).toFixed(2),
      chqNo: payment.chqDdNo ?? '',
      chqDate: payment.chqDdDate ? payment.chqDdDate.slice(0, 10) : '',
      bankBranch: payment.bankBranch ?? '',
      narrRemark: payment.narrRemark ?? '',
      longNarration: payment.longNarration ?? '',
    });

    if (payment.adjustments.length > 0) {
      const mapped: PaymentAdjustmentRow[] = payment.adjustments.map((adj, idx) => {
        const adjAmt = Number(adj.adjAmount);
        const bal = Number(adj.billBalance);
        const base = Number((adjAmt + bal).toFixed(2));
        return {
          id: adj.id || `loaded-pa-${idx}`,
          srNo: String(adj.srNo),
          adjustmentType: dbAdjTypeToUi(adj.adjustmentType),
          offerId: adj.offerId ?? adj.offer?.id ?? undefined,
          offerNo:
            adj.offerNo ?? (adj.offer ? adj.offer.offerNo ?? String(adj.offer.entryNo) : ''),
          invoiceId: adj.invoiceId ?? undefined,
          billNo:
            adj.billNo ??
            (adj.invoice ? adj.invoice.suppBillNo || String(adj.invoice.entryNo) : ''),
          billDate: adj.billDate ? formatDisplayDate(adj.billDate) : '',
          baseDue: base > 0 ? base.toFixed(2) : '',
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
    if (activeRows.length === 0) {
      const msg = 'Add at least one adjustment row before saving.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }

    // Ensure every adjustment amount does not exceed its remaining bill balance
    const runningBalanceCheck = new Map<string, number>();
    for (const r of activeRows) {
      const key = r.invoiceId || r.billNo.trim().toUpperCase();
      if (!key) continue;
      const baseNum = parseFloat(r.baseDue);
      const adjNum = parseFloat(r.adjAmount) || 0;
      const startBal = runningBalanceCheck.has(key)
        ? (runningBalanceCheck.get(key) as number)
        : Number.isFinite(baseNum)
        ? baseNum
        : null;
      if (startBal !== null) {
        if (adjNum > startBal + 0.009) {
          const msg = `Adjustment amount (₹${adjNum.toFixed(2)}) for Bill ${r.billNo} exceeds remaining bill balance (₹${startBal.toFixed(2)}).`;
          setErrorMessage(msg);
          onStatusToast(msg);
          document.getElementById(`cell-${r.id}-adjAmount`)?.focus();
          return;
        }
        runningBalanceCheck.set(key, Math.max(0, Number((startBal - adjNum).toFixed(2))));
      }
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
          adviseNo: form.adviseNo || form.entryNo,
          adviseDate: form.adviseDate,
          partyId: form.partyId,
          supplierId: form.supplierId,
          paymentMode: form.paymentMode,
          chqDdNo: form.chqNo,
          chqDdDate: form.chqDate || null,
          bankBranch: form.bankBranch,
          narrRemark: form.narrRemark,
          netAmount: parseFloat(form.netAmount) || totalAdj,
          longNarration: form.longNarration,
          adjustments: activeRows.map((r) => ({
            adjustmentType: r.adjustmentType,
            offerId: r.offerId || null,
            offerNo: r.offerNo || null,
            invoiceId: r.invoiceId || null,
            billNo: r.billNo || null,
            billDate: r.billDate
              ? r.billDate.includes('/')
                ? r.billDate.split('/').reverse().join('-')
                : r.billDate
              : null,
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
      if (typeof payload.nextEntryNo === 'number') {
        updateCachedEntryNumbers({ nextPaymentEntryNo: payload.nextEntryNo });
      }
      onStatusToast(
        isEditing
          ? `Updated Payment Advise #${savedEntryNo}.`
          : `Saved Payment Advise #${savedEntryNo}.`,
      );

      await loadWorkspace(true, true);
      window.setTimeout(() => {
        document.getElementById('pa-entry')?.focus();
      }, 30);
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
        onStatusToast(`Deleted Payment Advise #${form.entryNo} and restored bill dues.`);
        await loadWorkspace(true, true);
      window.setTimeout(() => {
        document.getElementById('pa-entry')?.focus();
      }, 30);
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

      {/* Merged Single-Card Header (Party, Advise, Instrument & Bank Details) */}
      <div className="shrink-0" data-f1-section="true">
        <Card>
          <CardHeader
            title="Party, Advise & Bank Details"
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
          <div className="p-2 grid grid-cols-2 sm:grid-cols-6 xl:grid-cols-12 gap-1.5">
            <FormField
              id="pa-entry"
              label="Entry No."
              value={form.entryNo}
              onChange={updateField('entryNo')}
              highlight
              readOnly
              tabular
              className="xl:col-span-2"
            />
            <FormField
              id="pa-no"
              label="Advise No."
              value={form.adviseNo}
              onChange={updateField('adviseNo')}
              tabular
              className="xl:col-span-2"
            />
            <FormField
              id="pa-date"
              label="Advise Date"
              type="date"
              value={form.adviseDate}
              onChange={updateField('adviseDate')}
              tabular
              className="xl:col-span-2"
            />
            <FormField
              id="pa-party"
              label="Party Name (F2) *"
              value={form.partyId}
              onChange={(val) => handlePartyOrSupplierSelect(val, form.supplierId)}
              optionItems={partySelectOptions}
              emptyOptionLabel="Select Party..."
              onKeyDown={openF2OnKey('party')}
              hintTitle="Press F2 to open Party Master"
              className="sm:col-span-3 xl:col-span-3"
            />
            <FormField
              id="pa-supp"
              label="Supplier Name (F2) *"
              value={form.supplierId}
              onChange={(val) => handlePartyOrSupplierSelect(form.partyId, val)}
              optionItems={supplierSelectOptions}
              emptyOptionLabel="Select Supplier..."
              onKeyDown={openF2OnKey('supplier')}
              hintTitle="Press F2 to open Supplier Master"
              className="sm:col-span-3 xl:col-span-3"
            />
            <FormField
              id="pa-mode"
              label="Payment Mode (F2)"
              value={form.paymentMode}
              onChange={updateField('paymentMode')}
              optionItems={paymentModeOptions}
              onKeyDown={openF2OnKey('paymentMode')}
              hintTitle="Press F2 to open Payment Mode Master"
              className="xl:col-span-2"
            />
            <FormField
              id="pa-net"
              label="Net Amount *"
              value={form.netAmount}
              onChange={updateField('netAmount')}
              placeholder="0.00"
              highlight
              tabular
              className="xl:col-span-2"
            />
            <FormField
              id="pa-chq-no"
              label="Chq / DD No"
              value={form.chqNo}
              onChange={updateField('chqNo')}
              tabular
              className="xl:col-span-2"
            />
            <FormField
              id="pa-chq-date"
              label="Chq / DD Date"
              type="date"
              value={form.chqDate}
              onChange={updateField('chqDate')}
              tabular
              className="xl:col-span-2"
            />
            <FormField
              id="pa-bank"
              label="Bank / Branch (F2)"
              value={form.bankBranch}
              onChange={updateField('bankBranch')}
              optionItems={bankSelectOptions}
              emptyOptionLabel="Select Bank..."
              onKeyDown={openF2OnKey('bank')}
              hintTitle="Press F2 to open Bank Master"
              className="xl:col-span-2"
            />
            <FormField
              id="pa-remark"
              label="Narr / Remark"
              value={form.narrRemark}
              onChange={updateField('narrRemark')}
              className="xl:col-span-2"
            />
          </div>
        </Card>
      </div>

      {/* Main Split: Adjustment Grid (9 cols) + Total Of Add And Less Sundry (3 cols) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 gap-2">
        <div className="xl:col-span-9 flex flex-col min-h-0 overflow-hidden" data-f1-section="true">
          <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <CardHeader
            title="Payment Adjustment Grid"
            subtitle="Press Enter or F2 in Bill No. to pick bill · Enter on Remark adds a new row"
            icon="receipt"
            action={
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon="list_alt"
                  onClick={() => setBillPickerRowId(selectedRowId || rows[0]?.id || null)}
                >
                  Select Bill
                </Button>
                <Button variant="outline" size="sm" icon="add" onClick={() => handleAction('add')}>
                  Add Row
                </Button>
              </div>
            }
          />
          <DataTable
            columns={columns}
            rows={rows}
            selectedRowId={selectedRowId}
            onSelectRow={setSelectedRowId}
            onCellChange={handleCellChange}
            onCellKeyDown={(rowId, key, e) => {
              if (key === 'adjustmentType' && e.key === 'Enter' && e.currentTarget.tagName === 'SELECT') {
                const sel = e.currentTarget as HTMLSelectElement;
                if (sel.dataset.enterOpened !== 'true') {
                  try {
                    (sel as HTMLSelectElement & { showPicker?: () => void }).showPicker?.();
                    sel.dataset.enterOpened = 'true';
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                  } catch {
                    // Browser blocked programmatic showPicker
                  }
                } else {
                  delete sel.dataset.enterOpened;
                }
              }
              if (key === 'billNo' && (e.key === 'F2' || e.key === 'Enter')) {
                e.preventDefault();
                e.stopPropagation();
                setSelectedRowId(rowId);
                setBillPickerRowId(rowId);
                return;
              }
              if (e.key === 'Enter' && key === 'remark') {
                const idx = rows.findIndex((r) => r.id === rowId);
                if (idx === rows.length - 1) {
                  e.preventDefault();
                  e.stopPropagation();
                  const next = createEmptyRow(rows.length + 1);
                  setRows((prev) => [...prev, next]);
                  setSelectedRowId(next.id);
                  window.setTimeout(() => {
                    document.getElementById(`cell-${next.id}-adjustmentType`)?.focus();
                  }, 20);
                }
              }
            }}
            onDeleteRow={deleteRow}
          />
          <div className="shrink-0 px-3 py-2 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-5 text-xs">
              <span className="text-slate-600">
                Balance Amount:{' '}
                <strong
                  className={`font-mono ${
                    Math.abs(balanceAmount) > 0.009 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  ₹{balanceAmount.toFixed(2)}
                </strong>
              </span>
              <span className="text-slate-600">
                Total Adj.:{' '}
                <strong className="font-mono text-brand-700">₹{totalAdj.toFixed(2)}</strong>
              </span>
            </div>
            <div className="flex-1 min-w-[220px] max-w-lg flex items-center gap-2">
              <label htmlFor="long-narration" className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                Long Narration :
              </label>
              <input
                id="long-narration"
                data-f1-section="true"
                type="text"
                value={form.longNarration}
                onChange={(e) => updateField('longNarration')(e.target.value)}
                placeholder="Narration..."
                className="flex-1 h-7 rounded border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500/20"
              />
            </div>
          </div>
          </Card>
        </div>

        <div className="xl:col-span-3 flex flex-col min-h-0 overflow-hidden">
          <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <CardHeader title="Total Of Add And Less Sundry" icon="calculate" />
          <div className="p-2 flex-1 min-h-0 overflow-y-auto grid grid-cols-2 gap-x-2 gap-y-1 content-start">
            {SUNDRY_FIELDS.map((field) => (
              <div key={field.key} className="flex flex-col gap-0.5">
                <label className="text-[9.5px] font-medium text-slate-600 truncate">
                  {field.label}
                </label>
                <input
                  type="text"
                  readOnly
                  value={sundries[field.key]}
                  className="h-6 rounded border border-slate-200 bg-slate-50 px-1.5 text-right font-mono text-[11px] font-semibold text-slate-800 tabular-nums cursor-default"
                />
              </div>
            ))}
          </div>
          </Card>
        </div>
      </div>

      <WorkspaceActionBar
        entryLabel={
          editingPaymentId
            ? `Editing Payment Advise #${form.entryNo}`
            : `Payment Advise #${form.entryNo}`
        }
        hints={['F1 Next Section', 'F2 / Enter on Bill No. Pick Bill', 'Enter on Remark New Row', 'ESC Close']}
        showPrint
        isBusy={isSaving}
        onAction={handleAction}
      />

      <PendingBillsModal
        isOpen={Boolean(billPickerRowId)}
        bills={availableBills}
        loading={isLoadingPending}
        partySelected={Boolean(form.partyId)}
        supplierSelected={Boolean(form.supplierId)}
        allowZeroBalance={
          rows.find((r) => r.id === billPickerRowId)?.adjustmentType !== 'AGAINST REF/BILL'
        }
        onClose={() => setBillPickerRowId(null)}
        onSelectBill={handleBillSelected}
      />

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
