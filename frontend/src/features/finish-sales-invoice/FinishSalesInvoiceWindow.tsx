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
  computeAmountByRateOn,
  computeMetersFromCutPcs,
  filterCutsByCategory,
  filterItemsBySupplier,
  RATE_ON_OPTIONS,
} from '../../lib/calcUtils';
import {
  BrokerOption,
  CutOption,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  getLocalTodayIso,
  ItemOption,
  PartyOption,
  PaymentModeOption,
  SampleTypeOption,
  subscribeWorkspaceContext,
  SundryMasterOption,
  SupplierOption,
  TransportOption,
  UnitOption,
  updateCachedEntryNumbers,
  WorkspaceDefaults,
} from '../../lib/workspaceStore';
import { PendingOfferItemDto, PendingOffersCard } from './PendingOffersCard';
import { SavedInvoiceDto, SavedInvoicesModal } from './SavedInvoicesModal';

interface InvoiceItemRow {
  id: string;
  sno: string;
  offerItemId?: string;
  offerNo: string;
  suppOffN: string;
  caseNo: string;
  itemName: string;
  categoryName: string;
  descr: string;
  bales: string;
  cut: string;
  pcs: string;
  meters: string;
  kgs: string;
  rate: string;
  rtOn: string;
  cdPercent: string;
  amount: string;
  forceComplete: string;
}

interface SundryRow {
  id: string;
  sno: string;
  sundryName: string;
  addLess: string;
  calcBy: string;
  calcOn: string;
  rateAmt: string;
  amount: string;
}

interface FinishSalesInvoiceWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

const createEmptyItemRow = (index: number, defaultUnit = 'METER'): InvoiceItemRow => ({
  id: `inv-row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
  sno: String(index),
  offerItemId: undefined,
  offerNo: '',
  suppOffN: '',
  caseNo: '',
  itemName: '',
  categoryName: '',
  descr: '',
  bales: '',
  cut: '',
  pcs: '',
  meters: '',
  kgs: '',
  rate: '',
  rtOn: defaultUnit || 'METER',
  cdPercent: '',
  amount: '',
  forceComplete: 'NO',
});

const isGstSundryName = (name: string): boolean => {
  const upper = name.trim().toUpperCase();
  return upper === 'ADD GST TAX' || upper === 'GST TAX' || upper.includes('GST');
};

const FIXED_SUNDRY_TEMPLATE: Array<{
  name: string;
  matchKey: string;
  addLess: 'ADD' | 'LESS';
  calcBy: 'AMOUNT' | 'PER(%)';
  calcOn: string;
  defaultRate: string;
}> = [
  { name: 'C.D.', matchKey: 'CD', addLess: 'LESS', calcBy: 'PER(%)', calcOn: 'GROSS VALUE', defaultRate: '0.00' },
  { name: 'R.D.', matchKey: 'RD', addLess: 'LESS', calcBy: 'AMOUNT', calcOn: 'Manual', defaultRate: '0.00' },
  { name: 'PACKING CHARGES', matchKey: 'PACKING', addLess: 'ADD', calcBy: 'AMOUNT', calcOn: 'Manual', defaultRate: '0.00' },
  { name: 'FREIGHT', matchKey: 'FREIGHT', addLess: 'ADD', calcBy: 'AMOUNT', calcOn: 'Manual', defaultRate: '0.00' },
  { name: 'INSURANCE CHARGES', matchKey: 'INSURANCE', addLess: 'ADD', calcBy: 'AMOUNT', calcOn: 'Manual', defaultRate: '0.00' },
  { name: 'OTHER ADD', matchKey: 'OTHERADD', addLess: 'ADD', calcBy: 'AMOUNT', calcOn: 'Manual', defaultRate: '0.00' },
  { name: 'OTHER LESS', matchKey: 'OTHERLESS', addLess: 'LESS', calcBy: 'AMOUNT', calcOn: 'Manual', defaultRate: '0.00' },
  { name: 'ADD GST TAX', matchKey: 'GST', addLess: 'ADD', calcBy: 'PER(%)', calcOn: 'NET VALUE', defaultRate: '5.00' },
];

const normalizeMatchKey = (name: string): string =>
  name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

const buildDefaultSundryRows = (sundryMasters: SundryMasterOption[]): SundryRow[] => {
  void sundryMasters;
  return FIXED_SUNDRY_TEMPLATE.map((tpl, idx) => ({
    id: `sun-fixed-${tpl.matchKey.toLowerCase()}`,
    sno: String(idx + 1),
    sundryName: tpl.name,
    addLess: tpl.addLess,
    calcBy: tpl.calcBy,
    calcOn: tpl.calcOn,
    rateAmt: tpl.defaultRate,
    amount: '0.00',
  }));
};

export const FinishSalesInvoiceWindow: React.FC<FinishSalesInvoiceWindowProps> = ({
  onClose,
  onStatusToast,
}) => {
  const initialCache = getCachedWorkspaceContext();

  const [parties, setParties] = useState<PartyOption[]>(() => initialCache?.parties ?? []);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>(() => initialCache?.suppliers ?? []);
  const [transports, setTransports] = useState<TransportOption[]>(() => initialCache?.transports ?? []);
  const [brokers, setBrokers] = useState<BrokerOption[]>(() => initialCache?.brokers ?? []);
  const [itemsMaster, setItemsMaster] = useState<ItemOption[]>(() => initialCache?.items ?? []);
  const [cutsMaster, setCutsMaster] = useState<CutOption[]>(() => initialCache?.cuts ?? []);
  const [unitsMaster, setUnitsMaster] = useState<UnitOption[]>(() => initialCache?.units ?? []);
  const [paymentModesMaster, setPaymentModesMaster] = useState<PaymentModeOption[]>(
    () => initialCache?.paymentModes ?? [],
  );
  const [sampleTypesMaster, setSampleTypesMaster] = useState<SampleTypeOption[]>(
    () => initialCache?.sampleTypes ?? [],
  );
  const [sundriesMaster, setSundriesMaster] = useState<SundryMasterOption[]>(
    () => initialCache?.sundryMasters ?? [],
  );
  const [cities, setCities] = useState<string[]>(() => initialCache?.cities ?? []);
  const [defaults, setDefaults] = useState<WorkspaceDefaults>(
    () =>
      initialCache?.defaults ?? {
        transportId: '',
        transportName: '',
        agentId: '',
        agentName: '',
        subAgentId: '',
        subAgentName: '',
        despatch: '',
        unitCode: '',
        paymentMode: '',
      },
  );

  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(!initialCache);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const [isSavedInvoicesOpen, setIsSavedInvoicesOpen] = useState(false);
  const { openF2Master } = useF2Navigation();

  const applyF2Selection = (
    kind: F2FieldKind,
    rec: Record<string, unknown>,
    rowId?: string,
  ) => {
    const id = String(rec.id ?? '');
    const name = String(rec.name ?? '');

    switch (kind) {
      case 'party':
        setForm((prev) => ({
          ...prev,
          partyId: id,
          despatch: rec.city ? String(rec.city).toUpperCase() : prev.despatch,
          transportId: rec.defaultTransportId ? String(rec.defaultTransportId) : prev.transportId,
          agentId: rec.defaultAgentId ? String(rec.defaultAgentId) : prev.agentId,
        }));
        break;
      case 'supplier':
        setForm((prev) => ({
          ...prev,
          supplierId: id,
          suppAgentId: rec.defaultSuppAgentId ? String(rec.defaultSuppAgentId) : prev.suppAgentId,
        }));
        break;
      case 'agent':
        setForm((prev) => ({ ...prev, agentId: id }));
        break;
      case 'suppAgent':
        setForm((prev) => ({ ...prev, suppAgentId: id }));
        break;
      case 'subAgent':
        setForm((prev) => ({ ...prev, subAgentId: id }));
        break;
      case 'salesMan':
        setForm((prev) => ({ ...prev, salesManId: id }));
        break;
      case 'transport':
        setForm((prev) => ({ ...prev, transportId: id }));
        break;
      case 'city':
        setForm((prev) => ({ ...prev, despatch: name }));
        break;
      case 'paymentMode':
        setForm((prev) => ({ ...prev, pymtMode: name }));
        break;
      case 'sampleType':
        setForm((prev) => ({ ...prev, sampleType: name }));
        break;
      case 'item':
        if (rowId) {
          setItems((prev) => prev.map((r) => (r.id === rowId ? { ...r, itemName: name } : r)));
        }
        break;
      case 'cut':
        if (rowId) {
          setItems((prev) => prev.map((r) => (r.id === rowId ? { ...r, cut: name } : r)));
        }
        break;
      case 'unit':
        if (rowId) {
          const code = String(rec.code ?? name);
          setItems((prev) => prev.map((r) => (r.id === rowId ? { ...r, rtOn: code } : r)));
        }
        break;
      case 'sundry':
        if (rowId) {
          setSundryRows((prev) =>
            prev.map((r) => (r.id === rowId ? { ...r, sundryName: name } : r)),
          );
        }
        break;
      default:
        break;
    }
    onStatusToast(`Saved ${kind} in Master and resumed Finish Sales Invoice.`);
  };

  const openF2OnKey = (kind: F2FieldKind, rowId?: string) =>
    (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (e.key === 'F2' || e.code === 'F2') {
        e.preventDefault();
        e.stopPropagation();
        openF2Master({
          fieldKind: kind,
          returnFocusId: e.currentTarget.id || undefined,
          onSelectCreated: (rec) => applyF2Selection(kind, rec, rowId),
        });
      }
    };

  const [pendingOfferItems, setPendingOfferItems] = useState<PendingOfferItemDto[]>([]);
  const [completedOfferItems, setCompletedOfferItems] = useState<PendingOfferItemDto[]>([]);
  const [isLoadingPendingOffers, setIsLoadingPendingOffers] = useState(false);
  const [isPendingOffersModalOpen, setIsPendingOffersModalOpen] = useState(false);

  const [form, setForm] = useState(() => {
    const initialDate = initialCache?.serverDate ?? getLocalTodayIso();
    return {
      entryNo: String(initialCache?.nextInvoiceEntryNo ?? 1),
      billDate: initialDate,
      suppBillNo: '',
      partyId: '',
      supplierId: '',
      agentId: initialCache?.defaults.agentId ?? '',
      suppAgentId: '',
      despatch: initialCache?.defaults.despatch ?? '',
      transportId: initialCache?.defaults.transportId ?? '',
      lrNo: '',
      lrDate: initialDate,
      lrThrough: '',
      manualNetAmount: '',
      totalBales: '0',
      pymtMode: initialCache?.defaults.paymentMode ?? '',
      sideDays: '0',
      sampleType: '',
      rcptDate: '',
      remarks: '',
      subAgentId: initialCache?.defaults.subAgentId ?? '',
      salesManId: '',
    };
  });
  const [lrDateTouched, setLrDateTouched] = useState(false);

  const [items, setItems] = useState<InvoiceItemRow[]>(() => [
    createEmptyItemRow(1, initialCache?.defaults.unitCode ?? ''),
  ]);
  const [selectedItemId, setSelectedItemId] = useState<string>(items[0].id);
  const [sundryRows, setSundryRows] = useState<SundryRow[]>(() =>
    buildDefaultSundryRows(initialCache?.sundryMasters ?? []),
  );
  const [selectedSundryId, setSelectedSundryId] = useState<string>(() => sundryRows[0]?.id ?? '');
  const [otherCommRem, setOtherCommRem] = useState('');
  const [otherCommAmt, setOtherCommAmt] = useState('0');

  const applyNewEntryForm = useCallback(
    (
      nextEntryNo: number,
      billDate: string,
      resolvedDefaults: WorkspaceDefaults,
      latestSundryMasters: SundryMasterOption[],
    ) => {
      const firstRow = createEmptyItemRow(1, resolvedDefaults.unitCode);
      const nextSundries = buildDefaultSundryRows(latestSundryMasters);
      setEditingInvoiceId(null);
      setErrorMessage(null);
      setFieldErrors({});
      setLrDateTouched(false);
      setForm({
        entryNo: String(nextEntryNo),
        billDate,
        suppBillNo: '',
        partyId: '',
        supplierId: '',
        agentId: resolvedDefaults.agentId,
        suppAgentId: '',
        despatch: resolvedDefaults.despatch,
        transportId: resolvedDefaults.transportId,
        lrNo: '',
        lrDate: billDate,
        lrThrough: '',
        manualNetAmount: '',
        totalBales: '0',
        pymtMode: resolvedDefaults.paymentMode,
        sideDays: '0',
        sampleType: '',
        rcptDate: '',
        remarks: '',
        subAgentId: resolvedDefaults.subAgentId,
        salesManId: '',
      });
      setItems([firstRow]);
      setSelectedItemId(firstRow.id);
      setSundryRows(nextSundries);
      setSelectedSundryId(nextSundries[0]?.id ?? '');
      setOtherCommRem('');
      setOtherCommAmt('0');
    },
    [],
  );

  const loadInvoiceContext = useCallback(
    async (resetForm: boolean, forceRefresh = true) => {
      if (!getCachedWorkspaceContext()) {
        setIsLoadingContext(true);
      }
      try {
        const data = await fetchWorkspaceContext(forceRefresh);

        setParties(data.parties);
        setSuppliers(data.suppliers);
        setTransports(data.transports);
        setBrokers(data.brokers);
        setItemsMaster(data.items);
        setCutsMaster(data.cuts);
        setUnitsMaster(data.units);
        setPaymentModesMaster(data.paymentModes);
        setSampleTypesMaster(data.sampleTypes);
        setSundriesMaster(data.sundryMasters);
        setCities(data.cities);
        setDefaults(data.defaults);

        if (resetForm) {
          applyNewEntryForm(
            data.nextInvoiceEntryNo,
            data.serverDate,
            data.defaults,
            data.sundryMasters,
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to connect to backend API.';
        setErrorMessage(msg);
        onStatusToast(msg);
      } finally {
        setIsLoadingContext(false);
      }
    },
    [applyNewEntryForm, onStatusToast],
  );

  useEffect(() => {
    void loadInvoiceContext(true, !getCachedWorkspaceContext());
  }, [loadInvoiceContext]);

  useEffect(
    () =>
      subscribeWorkspaceContext((data) => {
        setParties(data.parties);
        setSuppliers(data.suppliers);
        setTransports(data.transports);
        setBrokers(data.brokers);
        setItemsMaster(data.items);
        setCutsMaster(data.cuts);
        setUnitsMaster(data.units);
        setPaymentModesMaster(data.paymentModes);
        setSampleTypesMaster(data.sampleTypes);
        setSundriesMaster(data.sundryMasters);
        setCities(data.cities);
        setDefaults(data.defaults);
      }),
    [],
  );

  const fetchPendingOffersForSelection = useCallback(
    async (partyId: string, supplierId: string, excludeInvoiceId: string | null) => {
      if (!partyId || !supplierId) {
        setPendingOfferItems([]);
        setCompletedOfferItems([]);
        return;
      }

      setIsLoadingPendingOffers(true);
      try {
        const params = new URLSearchParams({ partyId, supplierId });
        if (excludeInvoiceId) params.set('excludeInvoiceId', excludeInvoiceId);
        const res = await fetch(`/api/finish-offers/pending?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load Finish Offer orders.');
        }
        setPendingOfferItems(data.items ?? []);
        setCompletedOfferItems(data.completedItems ?? []);
      } catch (err) {
        onStatusToast(err instanceof Error ? err.message : 'Failed to load Finish Offer orders.');
      } finally {
        setIsLoadingPendingOffers(false);
      }
    },
    [onStatusToast],
  );

  useEffect(() => {
    void fetchPendingOffersForSelection(form.partyId, form.supplierId, editingInvoiceId);
  }, [form.partyId, form.supplierId, editingInvoiceId, fetchPendingOffersForSelection]);

  const updateField = (key: keyof typeof form) => (value: string) => {
    clearFieldError(key);
    if (key === 'lrDate') {
      setLrDateTouched(true);
      setForm((prev) => ({ ...prev, lrDate: value }));
      return;
    }
    if (key === 'billDate') {
      setForm((prev) => ({
        ...prev,
        billDate: value,
        lrDate: lrDateTouched ? prev.lrDate : value,
      }));
      return;
    }
    setForm((prev) => ({ ...prev, [key]: value }));
  };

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

  const transportSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      transports.map((t) => ({
        value: t.id,
        label: t.name,
        meta: t.city || undefined,
      })),
    [transports],
  );

  const subAgentSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      brokers
        .filter((b) => b.role === 'SUB_AGENT' || b.role === 'AGENT' || b.id === form.subAgentId)
        .map((b) => ({
          value: b.id,
          label: b.role === 'SUB_AGENT' ? b.name : `${b.name} (${b.role})`,
        })),
    [brokers, form.subAgentId],
  );

  const suppAgentSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      brokers
        .filter((b) => b.role === 'SUPP_AGENT' || b.role === 'AGENT' || b.id === form.suppAgentId)
        .map((b) => ({ value: b.id, label: b.name })),
    [brokers, form.suppAgentId],
  );

  const paymentModeSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const map = new Map<string, SelectOptionItem>();
    for (const pm of paymentModesMaster) {
      map.set(pm.name, { value: pm.name, label: pm.name });
    }
    if (form.pymtMode && !map.has(form.pymtMode)) {
      map.set(form.pymtMode, { value: form.pymtMode, label: form.pymtMode });
    }
    return Array.from(map.values());
  }, [paymentModesMaster, form.pymtMode]);

  const sampleTypeSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const map = new Map<string, SelectOptionItem>();
    for (const st of sampleTypesMaster) {
      map.set(st.name, { value: st.name, label: st.name });
    }
    if (form.sampleType && !map.has(form.sampleType)) {
      map.set(form.sampleType, { value: form.sampleType, label: form.sampleType });
    }
    return Array.from(map.values());
  }, [sampleTypesMaster, form.sampleType]);

  const citySelectOptions = useMemo<string[]>(() => {
    const current = form.despatch.trim().toUpperCase();
    if (current && !cities.includes(current)) {
      return [...cities, current].sort((a, b) => a.localeCompare(b));
    }
    return cities;
  }, [cities, form.despatch]);

  const selectedSupplierName = useMemo(
    () => suppliers.find((s) => s.id === form.supplierId)?.name,
    [suppliers, form.supplierId],
  );

  const itemSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const filtered = filterItemsBySupplier(itemsMaster, selectedSupplierName);
    const map = new Map<string, SelectOptionItem>();
    for (const it of filtered) {
      map.set(it.name, { value: it.name, label: it.name });
    }
    for (const r of items) {
      if (r.itemName && !map.has(r.itemName)) {
        map.set(r.itemName, { value: r.itemName, label: r.itemName });
      }
    }
    return Array.from(map.values());
  }, [itemsMaster, selectedSupplierName, items]);

  const unitSelectOptions = useMemo<SelectOptionItem[]>(() => {
    void unitsMaster;
    return RATE_ON_OPTIONS;
  }, [unitsMaster]);

  const itemColumns = useMemo<TableColumn<InvoiceItemRow>[]>(
    () => [
      { key: 'sno', header: '#', widthClass: 'w-[2.5%]', readOnly: true, tabular: true },
      { key: 'offerNo', header: 'Off#', widthClass: 'w-[4.5%]', tabular: true },
      { key: 'caseNo', header: 'Case', widthClass: 'w-[5.5%]', placeholder: 'Case' },
      {
        key: 'itemName',
        header: 'Item Name *',
        widthClass: 'w-[17.5%]',
        optionItems: itemSelectOptions,
        emptyOptionLabel: selectedSupplierName ? 'Item...' : 'Supplier',
      },
      { key: 'categoryName', header: 'Category', widthClass: 'w-[8.5%]', readOnly: true },
      { key: 'bales', header: 'Bale', widthClass: 'w-[4.2%]', align: 'right', tabular: true, placeholder: '0' },
      {
        key: 'cut',
        header: 'Cut *',
        widthClass: 'w-[9.5%]',
        emptyOptionLabel: 'Cut *',
        getOptionItems: (row) => {
          const filtered = filterCutsByCategory(cutsMaster, row.categoryName);
          const list = filtered.map((c) => ({ value: c.name, label: c.name }));
          if (row.cut && !list.some((o) => o.value === row.cut)) {
            list.unshift({ value: row.cut, label: row.cut });
          }
          return list;
        },
      },
      { key: 'pcs', header: 'Pcs', widthClass: 'w-[4.8%]', align: 'right', tabular: true, placeholder: '0' },
      { key: 'meters', header: 'Mtr', widthClass: 'w-[6%]', align: 'right', tabular: true, placeholder: '0.00' },
      { key: 'kgs', header: 'Kg', widthClass: 'w-[5.2%]', align: 'right', tabular: true, placeholder: '0.00' },
      { key: 'rate', header: 'Rate *', widthClass: 'w-[5.8%]', align: 'right', tabular: true, positiveOnly: true, placeholder: '0.00' },
      {
        key: 'rtOn',
        header: 'Rate On',
        widthClass: 'w-[7.5%]',
        optionItems: unitSelectOptions,
      },
      { key: 'cdPercent', header: 'CD%', widthClass: 'w-[4.2%]', align: 'right', tabular: true, placeholder: '0' },
      { key: 'amount', header: 'Amount', widthClass: 'w-[8.5%]', align: 'right', tabular: true, readOnly: true },
      { key: 'forceComplete', header: 'Close', widthClass: 'w-[5.8%]', options: ['NO', 'YES'] },
    ],
    [itemSelectOptions, unitSelectOptions, cutsMaster, selectedSupplierName],
  );

  const sundryColumns = useMemo<TableColumn<SundryRow>[]>(
    () => [
      { key: 'sno', header: '#', widthClass: 'w-[5%]', readOnly: true, tabular: true },
      { key: 'sundryName', header: 'Sundry Name', widthClass: 'w-[28%]', readOnly: true },
      { key: 'addLess', header: 'Add/Less', widthClass: 'w-[10%]', readOnly: true },
      {
        key: 'calcBy',
        header: 'Calc. By',
        widthClass: 'w-[14%]',
        options: ['PER(%)', 'RATE', 'AMOUNT'],
      },
      {
        key: 'calcOn',
        header: 'Calc. On',
        widthClass: 'w-[16%]',
        getOptionItems: (row) => {
          if (isGstSundryName(row.sundryName)) {
            if (row.calcBy === 'PER(%)') return [{ value: 'NET VALUE', label: 'NET VALUE' }];
            if (row.calcBy === 'RATE') {
              return [
                { value: 'METER', label: 'Meter' },
                { value: 'PCS', label: 'Pcs' },
                { value: 'KG', label: 'Kg' },
              ];
            }
            return [{ value: 'Manual', label: 'Manual' }];
          }
          if (row.calcBy === 'PER(%)') return [{ value: 'GROSS VALUE', label: 'GROSS VALUE' }];
          if (row.calcBy === 'RATE') {
            return [
              { value: 'METER', label: 'Meter' },
              { value: 'PCS', label: 'Pcs' },
              { value: 'KG', label: 'Kg' },
            ];
          }
          return [{ value: 'Manual', label: 'Manual' }];
        },
      },
      { key: 'rateAmt', header: '%/Rate/Amt', widthClass: 'w-[13%]', align: 'right', tabular: true },
      { key: 'amount', header: 'Amount', widthClass: 'w-[14%]', align: 'right', tabular: true, readOnly: true },
    ],
    [],
  );

  const handlePartyChange = (partyId: string) => {
    const selected = parties.find((p) => p.id === partyId);
    setForm((prev) => {
      const next = { ...prev, partyId };
      if (selected?.city && cities.includes(selected.city.toUpperCase())) {
        next.despatch = selected.city.toUpperCase();
      }
      if (selected?.defaultTransportId && transports.some((tr) => tr.id === selected.defaultTransportId)) {
        next.transportId = selected.defaultTransportId;
      }
      if (selected?.defaultAgentId && brokers.some((br) => br.id === selected.defaultAgentId)) {
        next.agentId = selected.defaultAgentId;
        next.subAgentId = selected.defaultAgentId;
      }
      if (selected && selected.creditDays > 0) {
        next.sideDays = String(selected.creditDays);
      }
      return next;
    });
  };

  const handleSupplierChange = (supplierId: string) => {
    const selected = suppliers.find((s) => s.id === supplierId);
    setForm((prev) => {
      const next = { ...prev, supplierId };
      if (selected?.defaultSuppAgentId && brokers.some((br) => br.id === selected.defaultSuppAgentId)) {
        next.suppAgentId = selected.defaultSuppAgentId;
      }
      return next;
    });
  };

  const computeNonGstSundryValue = (
    r: SundryRow,
    gross: number,
    totalMeters: number,
    totalPcs: number,
    totalKgs: number,
  ): number => {
    const rateVal = parseFloat(r.rateAmt) || 0;
    if (r.calcBy === 'PER(%)') {
      return (gross * rateVal) / 100;
    }
    if (r.calcBy === 'RATE') {
      const basis = (r.calcOn || '').trim().toUpperCase();
      const qtyBase =
        basis === 'PCS' || basis === 'PIECE'
          ? totalPcs
          : basis === 'KG' || basis === 'KGS'
          ? totalKgs
          : totalMeters;
      return qtyBase * rateVal;
    }
    return rateVal;
  };

  const totals = useMemo(() => {
    const pcs = items.reduce((s, r) => s + (parseFloat(r.pcs) || 0), 0);
    const meters = items.reduce((s, r) => s + (parseFloat(r.meters) || 0), 0);
    const kgs = items.reduce((s, r) => s + (parseFloat(r.kgs) || 0), 0);
    const gross = items.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);

    const nonGstSundries = sundryRows.filter((r) => !isGstSundryName(r.sundryName));
    const gstSundries = sundryRows.filter((r) => isGstSundryName(r.sundryName));

    const sundryDelta = nonGstSundries.reduce((s, r) => {
      const val = computeNonGstSundryValue(r, gross, meters, pcs, kgs);
      return r.addLess.toUpperCase() === 'LESS' ? s - val : s + val;
    }, 0);

    const taxableTotal = Number((gross + sundryDelta).toFixed(2));

    let gstRateLabel = '0';
    let gstAmount = 0;
    if (gstSundries.length > 0) {
      gstAmount = gstSundries.reduce((s, r) => {
        const rateVal = parseFloat(r.rateAmt) || 0;
        let val = rateVal;
        if (r.calcBy === 'PER(%)') {
          val = (taxableTotal * rateVal) / 100;
          gstRateLabel = String(rateVal);
        } else if (r.calcBy === 'RATE') {
          const basis = (r.calcOn || '').trim().toUpperCase();
          const qtyBase =
            basis === 'PCS' || basis === 'PIECE' ? pcs : basis === 'KG' || basis === 'KGS' ? kgs : meters;
          val = qtyBase * rateVal;
        }
        return r.addLess.toUpperCase() === 'LESS' ? s - val : s + val;
      }, 0);
      gstAmount = Number(gstAmount.toFixed(2));
    }

    const rawNet = taxableTotal + gstAmount;
    const floor = Math.floor(rawNet);
    const frac = Number((rawNet - floor).toFixed(6));
    const rounded = frac >= 0.5 ? floor + 1 : floor;
    const roundOff = Number((rounded - rawNet).toFixed(2));

    return {
      pcs: pcs.toFixed(0),
      meters: meters.toFixed(2),
      gross: gross.toFixed(2),
      totalAmount: taxableTotal.toFixed(2),
      gstRateLabel,
      gst5: gstAmount.toFixed(2),
      sundryDelta: sundryDelta.toFixed(2),
      roundOff: roundOff.toFixed(2),
      net: rounded.toFixed(2),
    };
  }, [items, sundryRows]);

  const recomputeSundryAmounts = useCallback(
    (nextItems: InvoiceItemRow[], rawSundry: SundryRow[]): SundryRow[] => {
      const nextGross = nextItems.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
      const nextMeters = nextItems.reduce((s, r) => s + (parseFloat(r.meters) || 0), 0);
      const nextPcs = nextItems.reduce((s, r) => s + (parseFloat(r.pcs) || 0), 0);
      const nextKgs = nextItems.reduce((s, r) => s + (parseFloat(r.kgs) || 0), 0);
      let nonGstDelta = 0;
      const afterNonGst = rawSundry.map((s) => {
        if (isGstSundryName(s.sundryName)) return s;
        const amtNum = computeNonGstSundryValue(s, nextGross, nextMeters, nextPcs, nextKgs);
        nonGstDelta += s.addLess.toUpperCase() === 'LESS' ? -amtNum : amtNum;
        return { ...s, amount: amtNum.toFixed(2) };
      });
      const taxableTotal = nextGross + nonGstDelta;
      return afterNonGst.map((s) => {
        if (!isGstSundryName(s.sundryName)) return s;
        const rateVal = parseFloat(s.rateAmt) || 0;
        if (s.calcBy === 'PER(%)') {
          return { ...s, amount: ((taxableTotal * rateVal) / 100).toFixed(2) };
        }
        if (s.calcBy === 'RATE') {
          const basis = (s.calcOn || '').trim().toUpperCase();
          const qtyBase =
            basis === 'PCS' || basis === 'PIECE' ? nextPcs : basis === 'KG' || basis === 'KGS' ? nextKgs : nextMeters;
          return { ...s, amount: (qtyBase * rateVal).toFixed(2) };
        }
        return { ...s, amount: rateVal.toFixed(2) };
      });
    },
    [],
  );

  const syncSundryGrossPercentages = useCallback(
    (nextItems: InvoiceItemRow[]) => {
      setSundryRows((prevSundry) => recomputeSundryAmounts(nextItems, prevSundry));
    },
    [recomputeSundryAmounts],
  );

  const buildRowFromOfferItem = (
    offerItem: PendingOfferItemDto,
    snoIndex: number,
  ): InvoiceItemRow => {
    const qty = offerItem.remainingQty;
    const rawQtyUnit = (offerItem.qtyType || '').trim().toUpperCase();
    const isQtyPcs = rawQtyUnit === 'PCS' || rawQtyUnit === 'PIECE' || rawQtyUnit === 'PIECES';
    const isQtyKg = rawQtyUnit === 'KG' || rawQtyUnit === 'KGS' || rawQtyUnit === 'KILOGRAM';
    const isQtyBale = rawQtyUnit === 'BALE' || rawQtyUnit === 'BALES';
    const isQtyMeter = rawQtyUnit === 'METER' || rawQtyUnit === 'MTR' || rawQtyUnit === 'MTRS' || rawQtyUnit === 'M';

    const rawRateUnit = (offerItem.rateOn || offerItem.qtyType || '').trim().toUpperCase();
    const normalizedRtOn =
      rawRateUnit === 'PCS' || rawRateUnit === 'PIECE' || rawRateUnit === 'PIECES'
        ? 'PCS'
        : rawRateUnit === 'KG' || rawRateUnit === 'KGS' || rawRateUnit === 'KILOGRAM'
        ? 'KG'
        : 'METER';

    // Copy remaining offer values faithfully; if cut is mathematical and meters isn't set, auto-calc meters = cut * pcs
    const balesNum = isQtyBale ? qty : 0;
    const remPcsVal =
      offerItem.remainingPcs !== undefined ? offerItem.remainingPcs : offerItem.pcs;
    const remKgsVal =
      offerItem.remainingKgs !== undefined ? offerItem.remainingKgs : (offerItem.kgs ?? 0);
    const pcsNum = isQtyPcs ? qty : remPcsVal > 0 ? remPcsVal : 0;
    const cutDisplay = offerItem.cutName || (offerItem.cut !== null ? String(offerItem.cut) : '');
    const calcMtrStr =
      !isQtyMeter && pcsNum > 0 ? computeMetersFromCutPcs(cutDisplay, String(pcsNum)) : null;
    const metersNum = isQtyMeter
      ? qty
      : calcMtrStr !== null
      ? parseFloat(calcMtrStr)
      : 0;
    const kgsNum = isQtyKg ? qty : remKgsVal > 0 ? Number(remKgsVal) : 0;

    const balesStr = balesNum > 0 ? String(balesNum) : '';
    const pcsStr = pcsNum > 0 ? String(pcsNum) : '';
    const metersStr = metersNum > 0 ? metersNum.toFixed(2) : '';
    const kgsStr = kgsNum > 0 ? String(kgsNum) : '';
    const amountStr =
      offerItem.rate > 0
        ? computeAmountByRateOn(normalizedRtOn, offerItem.rate, pcsNum, metersNum, kgsNum).toFixed(2)
        : '';

    return {
      id: `inv-offer-${offerItem.offerItemId}-${Date.now()}`,
      sno: String(snoIndex),
      offerItemId: offerItem.offerItemId,
      offerNo: offerItem.offerNo,
      suppOffN: offerItem.suppOfferNo,
      caseNo: offerItem.caseIdNo,
      itemName: offerItem.itemName,
      categoryName: (offerItem as PendingOfferItemDto & { categoryName?: string }).categoryName ?? '',
      descr: offerItem.shadeDet || offerItem.remark || '',
      bales: balesStr,
      cut: cutDisplay,
      pcs: pcsStr,
      meters: metersStr,
      kgs: kgsStr,
      rate: String(offerItem.rate),
      rtOn: normalizedRtOn,
      cdPercent: '0',
      amount: amountStr,
      forceComplete: 'NO',
    };
  };

  const applyOfferHeaderDefaults = (offerItem: PendingOfferItemDto) => {
    setForm((prev) => ({
      ...prev,
      despatch:
        offerItem.despatch && cities.includes(offerItem.despatch.toUpperCase())
          ? offerItem.despatch.toUpperCase()
          : prev.despatch,
      transportId:
        offerItem.transportId && transports.some((t) => t.id === offerItem.transportId)
          ? offerItem.transportId
          : prev.transportId,
      agentId:
        offerItem.agentId && brokers.some((b) => b.id === offerItem.agentId)
          ? offerItem.agentId
          : prev.agentId,
      suppAgentId:
        offerItem.suppAgentId && brokers.some((b) => b.id === offerItem.suppAgentId)
          ? offerItem.suppAgentId
          : prev.suppAgentId,
      subAgentId:
        offerItem.subAgentId && brokers.some((b) => b.id === offerItem.subAgentId)
          ? offerItem.subAgentId
          : prev.subAgentId,
      salesManId:
        offerItem.salesManId && brokers.some((b) => b.id === offerItem.salesManId)
          ? offerItem.salesManId
          : prev.salesManId,
    }));
  };

  const handleAddOfferItem = (offerItem: PendingOfferItemDto) => {
    setItems((prev) => {
      if (prev.some((r) => r.offerItemId === offerItem.offerItemId)) {
        return prev;
      }
      const selectedIdx = prev.findIndex((r) => r.id === selectedItemId && !r.itemName.trim() && !r.offerItemId);
      const anyBlankIdx =
        selectedIdx >= 0
          ? selectedIdx
          : prev.findIndex((r) => !r.itemName.trim() && !r.offerItemId);

      let next: InvoiceItemRow[];
      let newRow: InvoiceItemRow;
      if (anyBlankIdx >= 0) {
        newRow = buildRowFromOfferItem(offerItem, anyBlankIdx + 1);
        next = prev.map((r, idx) => (idx === anyBlankIdx ? newRow : r));
      } else {
        newRow = buildRowFromOfferItem(offerItem, prev.length + 1);
        next = [...prev, newRow];
      }
      setSelectedItemId(newRow.id);
      syncSundryGrossPercentages(next);
      return next;
    });
    applyOfferHeaderDefaults(offerItem);
  };

  const handleAddAllPendingOffers = () => {
    if (pendingOfferItems.length === 0) return;
    setItems((prev) => {
      const existingIds = new Set(prev.map((r) => r.offerItemId).filter(Boolean));
      const toAdd = pendingOfferItems.filter((p) => !existingIds.has(p.offerItemId));
      if (toAdd.length === 0) return prev;
      const hasOnlyBlankRow = prev.length === 1 && !prev[0].itemName.trim();
      const base = hasOnlyBlankRow ? [] : prev;
      const added = toAdd.map((item, idx) => buildRowFromOfferItem(item, base.length + idx + 1));
      const next = [...base, ...added];
      setSelectedItemId(added[0].id);
      syncSundryGrossPercentages(next);
      return next;
    });
    applyOfferHeaderDefaults(pendingOfferItems[0]);
    onStatusToast(`Added ${pendingOfferItems.length} pending Finish Offer order(s) to invoice.`);
  };

  const handleRemoveOfferItem = (offerItemId: string) => {
    setItems((prev) => {
      const filtered = prev.filter((r) => r.offerItemId !== offerItemId);
      const next =
        filtered.length > 0
          ? filtered.map((r, i) => ({ ...r, sno: String(i + 1) }))
          : [createEmptyItemRow(1, defaults.unitCode)];
      setSelectedItemId(next[0].id);
      syncSundryGrossPercentages(next);
      return next;
    });
  };

  const handleToggleForceCompleteInInvoice = (offerItemId: string, forceComplete: boolean) => {
    setItems((prev) =>
      prev.map((r) =>
        r.offerItemId === offerItemId
          ? { ...r, forceComplete: forceComplete ? 'YES' : 'NO' }
          : r,
      ),
    );
  };

  const handleForceCompleteDirectly = async (offerItem: PendingOfferItemDto) => {
    try {
      const res = await fetch(`/api/finish-offers/items/${offerItem.offerItemId}/force-complete`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to force complete offer order.');
      }
      handleRemoveOfferItem(offerItem.offerItemId);
      await fetchPendingOffersForSelection(form.partyId, form.supplierId, editingInvoiceId);
      onStatusToast(
        `Force completed Offer #${offerItem.offerEntryNo} (${offerItem.itemName}). Remaining ${offerItem.remainingQty.toFixed(2)} ${offerItem.qtyType} closed.`,
      );
    } catch (err) {
      onStatusToast(
        err instanceof Error ? err.message : 'Failed to force complete offer order.',
      );
    }
  };

  const handleItemChange = (rowId: string, key: keyof InvoiceItemRow, value: string) => {
    setItems((prev) => {
      const nextItems = prev.map((row) => {
        if (row.id !== rowId) return row;
        const updated = { ...row, [key]: value };
        if (key === 'itemName' && value) {
          const matched = itemsMaster.find((it) => it.name === value);
          if (matched) {
            updated.categoryName = matched.groupName || matched.category || '';
            if (matched.defaultCut !== null && !updated.cut) {
              updated.cut = String(matched.defaultCut);
            }
            if (matched.defaultRate > 0 && !updated.rate) {
              updated.rate = String(matched.defaultRate);
            }
            if (matched.defaultRateOn) {
              updated.rtOn = matched.defaultRateOn;
            }
            const allowedCuts = filterCutsByCategory(cutsMaster, updated.categoryName);
            if (updated.cut && allowedCuts.length > 0 && !allowedCuts.some((c) => c.name === updated.cut)) {
              updated.cut = '';
            }
          }
        }
        if (key === 'cut' || key === 'pcs' || key === 'itemName') {
          const calcMeters = computeMetersFromCutPcs(updated.cut, updated.pcs);
          if (calcMeters !== null) {
            updated.meters = calcMeters;
          }
        }
        if (
          key === 'itemName' ||
          key === 'cut' ||
          key === 'pcs' ||
          key === 'meters' ||
          key === 'kgs' ||
          key === 'rate' ||
          key === 'rtOn' ||
          key === 'cdPercent'
        ) {
          const rate = parseFloat(updated.rate) || 0;
          const pcs = parseFloat(updated.pcs) || 0;
          const meters = parseFloat(updated.meters) || 0;
          const kgs = parseFloat(updated.kgs) || 0;
          const cd = parseFloat(updated.cdPercent) || 0;
          const amt = computeAmountByRateOn(updated.rtOn, rate, pcs, meters, kgs, cd);
          if (amt > 0) {
            updated.amount = amt.toFixed(2);
          } else if (key !== 'itemName') {
            updated.amount = '';
          }
        }
        return updated;
      });

      syncSundryGrossPercentages(nextItems);
      return nextItems;
    });
  };

  const handleSundryChange = (rowId: string, key: keyof SundryRow, value: string) => {
    setSundryRows((prev) => {
      const updatedList = prev.map((r) => {
        if (r.id !== rowId) return r;
        const updated = { ...r, [key]: value };
        if (key === 'calcBy') {
          if (value === 'PER(%)') {
            updated.calcOn = isGstSundryName(updated.sundryName) ? 'NET VALUE' : 'GROSS VALUE';
          } else if (value === 'RATE') {
            updated.calcOn = 'METER';
          } else {
            updated.calcOn = 'Manual';
          }
        }
        return updated;
      });
      return recomputeSundryAmounts(items, updatedList);
    });
  };

  const deleteItemRow = (rowId: string) => {
    if (items.length <= 1) return;
    const remaining = items
      .filter((r) => r.id !== rowId)
      .map((r, i) => ({ ...r, sno: String(i + 1) }));
    setItems(remaining);
    setSelectedItemId(remaining[0].id);
  };

  const handleLoadSavedInvoice = (inv: SavedInvoiceDto) => {
    setEditingInvoiceId(inv.id);
    setErrorMessage(null);
    setLrDateTouched(true);
    setForm({
      entryNo: String(inv.entryNo),
      billDate: inv.billDate.slice(0, 10),
      suppBillNo: inv.suppBillNo ?? '',
      partyId: inv.partyId,
      supplierId: inv.supplierId,
      agentId: inv.agentId ?? '',
      suppAgentId: inv.suppAgentId ?? '',
      despatch: inv.despatch ?? '',
      transportId: inv.transportId ?? '',
      lrNo: inv.lrNo ?? '',
      lrDate: inv.lrDate ? inv.lrDate.slice(0, 10) : '',
      lrThrough: inv.lrThrough ?? '',
      manualNetAmount: String(Math.round(Number(inv.netAmount ?? 0))),
      totalBales: String(inv.totalBales ?? 0),
      pymtMode: inv.paymentMode || defaults.paymentMode,
      sideDays: String(inv.sideDays ?? 0),
      sampleType: inv.sampleType ?? '',
      rcptDate: inv.rcptDate ? inv.rcptDate.slice(0, 10) : '',
      remarks: inv.remarks ?? '',
      subAgentId: inv.subAgentId ?? '',
      salesManId: inv.salesManId ?? '',
    });

    if (inv.items.length > 0) {
      const mappedItems: InvoiceItemRow[] = inv.items.map((item, idx) => ({
        id: item.id || `loaded-inv-item-${idx}`,
        sno: String(item.sno),
        offerItemId: item.offerItemId ?? undefined,
        offerNo: item.offerNo ?? '',
        suppOffN: item.suppOffNo ?? '',
        caseNo: item.caseNo ?? '',
        itemName: item.itemName,
        categoryName: (item as typeof item & { categoryName?: string | null }).categoryName ?? '',
        descr: item.descr ?? '',
        bales: item.bales !== null && item.bales !== undefined ? String(item.bales) : '',
        cut: item.cut ?? '',
        pcs: String(item.pcs),
        meters: String(item.meters),
        kgs: String((item as typeof item & { kgs?: string | number | null }).kgs ?? ''),
        rate: String(item.rate),
        rtOn: item.rateOn || defaults.unitCode || 'METER',
        cdPercent: String(item.cdPercent),
        amount: String(item.amount),
        forceComplete: item.offerItem?.isCleared ? 'YES' : 'NO',
      }));
      setItems(mappedItems);
      setSelectedItemId(mappedItems[0].id);
    } else {
      const empty = createEmptyItemRow(1, defaults.unitCode);
      setItems([empty]);
      setSelectedItemId(empty.id);
    }

    if (inv.sundries.length > 0) {
      const fixedBase = buildDefaultSundryRows(sundriesMaster);
      const mergedSundry = fixedBase.map((baseRow) => {
        const baseKey = normalizeMatchKey(baseRow.sundryName);
        const matched = inv.sundries.find((s) => {
          const sKey = normalizeMatchKey(s.sundryName);
          if (baseKey === 'ADDGSTTAX') return sKey.includes('GST');
          return sKey === baseKey || sKey.includes(baseKey.replace('CHARGES', ''));
        });
        if (!matched) return baseRow;
        const rawCalcBy = String(matched.calcBy ?? 'AMOUNT').toUpperCase();
        const mappedCalcBy = rawCalcBy === 'PER' ? 'PER(%)' : rawCalcBy === 'RATE' ? 'RATE' : 'AMOUNT';
        const rawCalcOn = String(matched.calcOn ?? 'MANUAL').toUpperCase();
        const mappedCalcOn =
          rawCalcOn === 'GROSS_VALUE'
            ? 'GROSS VALUE'
            : rawCalcOn === 'NET_VALUE'
            ? 'NET VALUE'
            : rawCalcOn === 'METER' || rawCalcOn === 'PCS' || rawCalcOn === 'KG'
            ? rawCalcOn
            : 'Manual';
        return {
          ...baseRow,
          calcBy: mappedCalcBy,
          calcOn: mappedCalcOn,
          rateAmt: Number(matched.rateOrAmt).toFixed(2),
          amount: Number(matched.amount).toFixed(2),
        };
      });
      setSundryRows(mergedSundry);
      setSelectedSundryId(mergedSundry[0].id);
    } else {
      const nextSundries = buildDefaultSundryRows(sundriesMaster);
      setSundryRows(nextSundries);
      setSelectedSundryId(nextSundries[0]?.id ?? '');
    }

    setOtherCommRem(inv.otherCommRem ?? '');
    setOtherCommAmt(String(inv.otherCommAmt ?? 0));
    onStatusToast(`Loaded Finish Sales Invoice #${inv.entryNo} for editing.`);
  };

  const focusField = (fieldId: string) => {
    window.setTimeout(() => {
      const el = document.getElementById(fieldId);
      if (el && typeof el.focus === 'function') {
        el.focus();
      }
    }, 0);
  };

  const setFieldErrorAndFocus = (key: string, fieldId: string, msg: string) => {
    setFieldErrors((prev) => ({ ...prev, [key]: msg }));
    setErrorMessage(msg);
    onStatusToast(msg);
    focusField(fieldId);
  };

  useEffect(() => {
    const billNo = form.suppBillNo.trim().toUpperCase();
    // Always clear previous duplicate error when editing; only flag if confirmed in SAVED DB data
    setFieldErrors((prev) => {
      if (!prev.suppBillNo || !prev.suppBillNo.toLowerCase().includes('already exists')) return prev;
      const next = { ...prev };
      delete next.suppBillNo;
      return next;
    });
    if (!form.supplierId || !billNo) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ supplierId: form.supplierId, suppBillNo: billNo });
        if (editingInvoiceId) params.set('excludeInvoiceId', editingInvoiceId);
        const res = await fetch(`/api/finish-sales-invoices/check-unique?${params.toString()}`, {
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({ ok: true }));
        if (cancelled) return;
        if (data && data.ok === false && data.field === 'suppBillNo' && data.error) {
          setFieldErrors((prev) => ({ ...prev, suppBillNo: data.error }));
        }
      } catch {
        // Ignore transient network errors during live check
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [form.supplierId, form.suppBillNo, editingInvoiceId]);

  const checkCaseNoUnique = useCallback(
    async (rowId: string, rawCase: string): Promise<boolean> => {
      const c = rawCase.trim().toUpperCase();
      if (!c || !form.supplierId) return true;
      // Only check SAVED invoices in the DB for the same supplier (never block unsaved entries in this form)
      try {
        const params = new URLSearchParams({ supplierId: form.supplierId, caseNo: c });
        if (editingInvoiceId) params.set('excludeInvoiceId', editingInvoiceId);
        const res = await fetch(`/api/finish-sales-invoices/check-unique?${params.toString()}`, {
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({ ok: true }));
        if (data && data.ok === false && data.error) {
          setErrorMessage(data.error);
          onStatusToast(data.error);
          focusField(`cell-${rowId}-caseNo`);
          return false;
        }
      } catch {
        // Ignore transient errors; backend enforces on save
      }
      return true;
    },
    [form.supplierId, editingInvoiceId, onStatusToast],
  );

  const handleSaveEntry = async () => {
    setFieldErrors({});
    if (!form.billDate.trim()) {
      setFieldErrorAndFocus('billDate', 'inv-date', 'Bill Date is compulsory.');
      return;
    }
    if (!form.partyId) {
      setFieldErrorAndFocus('partyId', 'inv-party', 'Party Name is compulsory.');
      return;
    }
    if (!form.supplierId) {
      setFieldErrorAndFocus('supplierId', 'inv-supp', 'Supplier Name is compulsory.');
      return;
    }
    if (!form.suppBillNo.trim()) {
      setFieldErrorAndFocus('suppBillNo', 'inv-supp-bill', 'Supplier Bill No. is compulsory.');
      return;
    }
    if (!form.despatch.trim()) {
      setFieldErrorAndFocus('despatch', 'inv-despatch', 'Despatch is compulsory.');
      return;
    }
    if (!form.transportId) {
      setFieldErrorAndFocus('transportId', 'inv-transport', 'Transport is compulsory.');
      return;
    }
    if (!(parseFloat(form.totalBales) > 0)) {
      setFieldErrorAndFocus('totalBales', 'inv-bales', 'Must be greater than 0.');
      return;
    }

    const filledItems = items.filter(
      (r) =>
        r.offerNo.trim() ||
        r.caseNo.trim() ||
        r.itemName.trim() ||
        r.bales.trim() ||
        r.cut.trim() ||
        r.meters.trim() ||
        r.pcs.trim() ||
        r.kgs.trim() ||
        r.rate.trim(),
    );
    if (filledItems.length === 0) {
      const msg = 'At least one Invoice line item (with Item Name & Cut) is required.';
      setErrorMessage(msg);
      onStatusToast(msg);
      if (items[0]) {
        setSelectedItemId(items[0].id);
        focusField(`cell-${items[0].id}-itemName`);
      }
      return;
    }
    for (let i = 0; i < filledItems.length; i += 1) {
      const r = filledItems[i];
      const rowLabel = `Row #${i + 1}`;
      if (!r.itemName.trim()) {
        const msg = `${rowLabel}: Item Name is compulsory.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        setSelectedItemId(r.id);
        focusField(`cell-${r.id}-itemName`);
        return;
      }
      if (!r.cut.trim()) {
        const msg = `${rowLabel}: Cut is compulsory and cannot be skipped.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        setSelectedItemId(r.id);
        focusField(`cell-${r.id}-cut`);
        return;
      }
      if (!(parseFloat(r.rate) > 0)) {
        const msg = `${rowLabel}: Rate is compulsory and must be greater than 0.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        setSelectedItemId(r.id);
        focusField(`cell-${r.id}-rate`);
        return;
      }
    }

    const calcNetNum = parseFloat(totals.net) || 0;
    if (!(calcNetNum > 0)) {
      const msg = 'Net Amount must be greater than 0.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }

    const manualNetTrimmed = form.manualNetAmount.trim();
    const manualNetNum = parseFloat(manualNetTrimmed);
    if (!manualNetTrimmed || !Number.isFinite(manualNetNum) || !(manualNetNum > 0)) {
      setFieldErrorAndFocus('manualNetAmount', 'inv-manual-net', 'Enter Net Amount (> 0).');
      return;
    }
    if (Math.abs(manualNetNum - calcNetNum) >= 0.01) {
      setFieldErrorAndFocus(
        'manualNetAmount',
        'inv-manual-net',
        `Must equal calculated ₹${calcNetNum.toFixed(2)}.`,
      );
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const isEditing = Boolean(editingInvoiceId);
      const url = isEditing
        ? `/api/finish-sales-invoices/${editingInvoiceId}`
        : '/api/finish-sales-invoices';
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          billDate: form.billDate,
          suppBillNo: form.suppBillNo,
          partyId: form.partyId,
          supplierId: form.supplierId,
          agentId: form.agentId || null,
          suppAgentId: form.suppAgentId || null,
          despatch: form.despatch || null,
          transportId: form.transportId || null,
          lrNo: form.lrNo,
          lrDate: form.lrDate || null,
          lrThrough: form.lrThrough,
          totalBales: form.totalBales,
          paymentMode: form.pymtMode || defaults.paymentMode,
          sideDays: form.sideDays,
          sampleType: form.sampleType || null,
          rcptDate: form.rcptDate || null,
          remarks: form.remarks,
          subAgentId: form.subAgentId || null,
          salesManId: form.salesManId || null,
          otherCommRem,
          otherCommAmt,
          manualNetAmount: form.manualNetAmount,
          items,
          sundries: sundryRows,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to save Finish Sales Invoice.');
      }

      const savedEntryNo = payload.item?.entryNo ?? form.entryNo;
      onStatusToast(
        isEditing
          ? `Updated Finish Sales Invoice #${savedEntryNo} in database. Ready for new entry.`
          : `Saved Finish Sales Invoice #${savedEntryNo} to database. Ready for new entry.`,
      );

      await loadInvoiceContext(true, true);
      focusField('inv-entry');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Finish Sales Invoice.';
      const lower = msg.toLowerCase();
      if (lower.includes('supplier bill no') || lower.includes('bill no.')) {
        setFieldErrorAndFocus('suppBillNo', 'inv-supp-bill', msg);
      } else if (lower.includes('case no')) {
        const match = msg.match(/"([^"]+)"/);
        const dupVal = match ? match[1].toUpperCase() : '';
        const dupRow = dupVal
          ? items.find((r) => r.caseNo.trim().toUpperCase() === dupVal)
          : items.find((r) => r.caseNo.trim());
        setErrorMessage(msg);
        onStatusToast(msg);
        if (dupRow) {
          setSelectedItemId(dupRow.id);
          focusField(`cell-${dupRow.id}-caseNo`);
        }
      } else if (lower.includes('net amount')) {
        setFieldErrorAndFocus('manualNetAmount', 'inv-manual-net', msg);
      } else {
        setErrorMessage(msg);
        onStatusToast(msg);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (editingInvoiceId) {
      setIsSaving(true);
      setErrorMessage(null);
      try {
        const res = await fetch(`/api/finish-sales-invoices/${editingInvoiceId}`, {
          method: 'DELETE',
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.error || 'Failed to delete Finish Sales Invoice.');
        }
        onStatusToast(`Deleted Finish Sales Invoice #${form.entryNo}. Refreshed for new entry.`);
        await loadInvoiceContext(true, true);
      focusField('inv-entry');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete Finish Sales Invoice.';
        setErrorMessage(msg);
        onStatusToast(msg);
      } finally {
        setIsSaving(false);
      }
      return;
    }

    await loadInvoiceContext(true, true);
    onStatusToast('Finish Sales Invoice refreshed for new entry.');
  };

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      applyNewEntryForm(Number(form.entryNo) || 1, getLocalTodayIso(), defaults, sundriesMaster);
      onClose();
      return;
    }
    if (action === 'add') {
      const next = createEmptyItemRow(items.length + 1, defaults.unitCode);
      setItems((prev) => [...prev, next]);
      setSelectedItemId(next.id);
      onStatusToast(`Added Finish Sales Invoice row #${items.length + 1}.`);
      return;
    }
    if (action === 'new') {
      void loadInvoiceContext(true, true);
      onStatusToast('Refreshed Finish Sales Invoice for new entry.');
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
      setIsSavedInvoicesOpen(true);
      return;
    }
    if (action === 'print') {
      window.print();
      return;
    }
  };

  const selectedPartyLabel =
    parties.find((p) => p.id === form.partyId)?.name ?? 'New Invoice';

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

      {/* Single Combined Header Card */}
      <div className="shrink-0" data-f1-section="true">
        <Card>
          <CardHeader
            title="Invoice, Party, Transport & Payment Details"
            icon="storefront"
            action={
              <div className="flex items-center gap-1.5">
                {isLoadingContext && <Badge tone="neutral">Syncing...</Badge>}
                <Badge tone={editingInvoiceId ? 'brand' : 'amber'}>
                  {editingInvoiceId ? `Editing #${form.entryNo}` : `Entry #${form.entryNo}`}
                </Badge>
              </div>
            }
          />
          <div className="p-2 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-1.5">
            <FormField
              id="inv-entry"
              label="Entry No."
              value={form.entryNo}
              onChange={updateField('entryNo')}
              highlight
              tabular
              readOnly
            />
            <FormField
              id="inv-date"
              label="Bill Date *"
              type="date"
              value={form.billDate}
              onChange={updateField('billDate')}
              error={fieldErrors.billDate}
              tabular
            />
            <FormField
              id="inv-party"
              label="Party Name (F2) *"
              value={form.partyId}
              onChange={(val) => {
                clearFieldError('partyId');
                handlePartyChange(val);
              }}
              optionItems={partySelectOptions}
              emptyOptionLabel="Select Party..."
              error={fieldErrors.partyId}
              onKeyDown={openF2OnKey('party')}
              hintTitle="Press F2 to open Party Master"
              className="col-span-2"
            />
            <FormField
              id="inv-supp"
              label="Supplier Name (F2) *"
              value={form.supplierId}
              onChange={(val) => {
                clearFieldError('supplierId');
                handleSupplierChange(val);
              }}
              optionItems={supplierSelectOptions}
              emptyOptionLabel="Select Supplier..."
              error={fieldErrors.supplierId}
              onKeyDown={openF2OnKey('supplier')}
              hintTitle="Press F2 to open Supplier Master"
              className="col-span-2"
            />
            <FormField
              id="inv-supp-bill"
              label="Supp. Bill No. *"
              value={form.suppBillNo}
              onChange={updateField('suppBillNo')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Tab') {
                  const billNo = form.suppBillNo.trim().toUpperCase();
                  if (!billNo) {
                    e.preventDefault();
                    e.stopPropagation();
                    setFieldErrorAndFocus('suppBillNo', 'inv-supp-bill', 'Supplier Bill No. is compulsory.');
                    return;
                  }
                  if (form.supplierId) {
                    e.preventDefault();
                    e.stopPropagation();
                    const params = new URLSearchParams({ supplierId: form.supplierId, suppBillNo: billNo });
                    if (editingInvoiceId) params.set('excludeInvoiceId', editingInvoiceId);
                    void fetch(`/api/finish-sales-invoices/check-unique?${params.toString()}`, {
                      cache: 'no-store',
                    })
                      .then((res) => res.json().catch(() => ({ ok: true })))
                      .then((data) => {
                        if (data && data.ok === false && data.error) {
                          setFieldErrorAndFocus('suppBillNo', 'inv-supp-bill', data.error);
                        } else {
                          clearFieldError('suppBillNo');
                          document.getElementById('inv-supp-agent')?.focus();
                        }
                      })
                      .catch(() => {
                        clearFieldError('suppBillNo');
                        document.getElementById('inv-supp-agent')?.focus();
                      });
                  }
                }
              }}
              error={fieldErrors.suppBillNo}
              tabular
            />
            <FormField
              id="inv-supp-agent"
              label="Supp Agent (F2)"
              value={form.suppAgentId}
              onChange={updateField('suppAgentId')}
              optionItems={suppAgentSelectOptions}
              emptyOptionLabel="Select Agent..."
              onKeyDown={openF2OnKey('suppAgent')}
              hintTitle="Press F2 to open Agent Master"
            />
            <FormField
              id="inv-despatch"
              label="Despatch (F2) *"
              value={form.despatch}
              onChange={updateField('despatch')}
              options={citySelectOptions}
              emptyOptionLabel="Select City..."
              error={fieldErrors.despatch}
              onKeyDown={openF2OnKey('city')}
              hintTitle="Press F2 to open City Master"
            />
            <FormField
              id="inv-transport"
              label="Transport (F2) *"
              value={form.transportId}
              onChange={updateField('transportId')}
              optionItems={transportSelectOptions}
              emptyOptionLabel="Select Transport..."
              error={fieldErrors.transportId}
              onKeyDown={openF2OnKey('transport')}
              hintTitle="Press F2 to open Transport Master"
              className="col-span-2"
            />
            <FormField
              id="inv-lr-no"
              label="L.R. No."
              value={form.lrNo}
              onChange={updateField('lrNo')}
            />
            <FormField
              id="inv-lr-date"
              label="L.R. Date"
              type="date"
              value={form.lrDate}
              onChange={updateField('lrDate')}
              tabular
            />
            <FormField
              id="inv-bales"
              label="Total Bales *"
              value={form.totalBales}
              onChange={updateField('totalBales')}
              error={fieldErrors.totalBales}
              tabular
            />
            <FormField
              id="inv-manual-net"
              label="Net Amount *"
              value={form.manualNetAmount}
              onChange={updateField('manualNetAmount')}
              error={fieldErrors.manualNetAmount}
              placeholder="Enter Net Amt"
              highlight
              tabular
            />
            <FormField
              id="inv-pymt-mode"
              label="Payment Mode (F2)"
              value={form.pymtMode}
              onChange={updateField('pymtMode')}
              optionItems={paymentModeSelectOptions}
              emptyOptionLabel="Select Mode..."
              onKeyDown={openF2OnKey('paymentMode')}
              hintTitle="Press F2 to open Payment Mode Master"
            />
            <FormField
              id="inv-side-days"
              label="Due Days"
              value={form.sideDays}
              onChange={updateField('sideDays')}
              tabular
            />
            <FormField
              id="inv-rcpt-date"
              label="Rcpt Date"
              type="date"
              value={form.rcptDate}
              onChange={updateField('rcptDate')}
              tabular
            />
            <FormField
              id="inv-sample"
              label="Sample Type (F2)"
              value={form.sampleType}
              onChange={updateField('sampleType')}
              optionItems={sampleTypeSelectOptions}
              emptyOptionLabel="Select Sample..."
              onKeyDown={openF2OnKey('sampleType')}
              hintTitle="Press F2 to open Sample Type Master"
            />
            <FormField
              id="inv-sub-agent"
              label="Sub Agent (F2)"
              value={form.subAgentId}
              onChange={updateField('subAgentId')}
              optionItems={subAgentSelectOptions}
              emptyOptionLabel="Select Sub Agent..."
              onKeyDown={openF2OnKey('subAgent')}
              hintTitle="Press F2 to open Agent Master"
              className="col-span-2"
            />
            <FormField
              id="inv-remarks"
              label="Remarks"
              value={form.remarks}
              onChange={updateField('remarks')}
              className="col-span-2 sm:col-span-3"
            />
          </div>
        </Card>
      </div>

      {/* Full-Width Invoice Line Items Table */}
      <div className="flex-1 min-h-[140px] flex flex-col overflow-hidden" data-f1-section="true">
      <Card className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <CardHeader
          title="Invoice Line Items"
          icon="inventory"
          action={
            <div className="flex items-center gap-3">
              {pendingOfferItems.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  icon="local_offer"
                  onClick={() => setIsPendingOffersModalOpen(true)}
                  className="border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                >
                  Pending Offers ({pendingOfferItems.length})
                </Button>
              )}
              <div className="hidden md:flex items-center gap-3 text-xs">
                <span className="text-slate-500">
                  Pcs: <strong className="font-mono text-slate-900">{totals.pcs}</strong>
                </span>
                <span className="text-slate-500">
                  Mtr: <strong className="font-mono text-slate-900">{totals.meters}</strong>
                </span>
                <span className="text-slate-500">
                  Total Amount: <strong className="font-mono text-slate-900">₹{totals.totalAmount}</strong>
                </span>
                <span className="text-slate-500">
                  GST {totals.gstRateLabel}%: <strong className="font-mono text-emerald-700">₹{totals.gst5}</strong>
                </span>
                <span className="text-slate-500">
                  Net: <strong className="font-mono text-brand-700">₹{totals.net}</strong>
                </span>
              </div>
              <Button variant="outline" size="sm" icon="add" onClick={() => handleAction('add')}>
                Add Item
              </Button>
            </div>
          }
        />
        <DataTable
          columns={itemColumns}
          rows={items}
          selectedRowId={selectedItemId}
          onSelectRow={setSelectedItemId}
          onCellChange={handleItemChange}
          onCellClick={(rowId, key) => {
            if (key === 'offerNo' && pendingOfferItems.length > 0) {
              setSelectedItemId(rowId);
              setIsPendingOffersModalOpen(true);
            }
          }}
          onCellKeyDown={(rowId, key, e) => {
            if (key === 'caseNo' && e.key === 'Enter') {
              const curRow = items.find((r) => r.id === rowId);
              if (curRow?.caseNo.trim()) {
                void checkCaseNoUnique(rowId, curRow.caseNo);
              }
            }
            if (key === 'offerNo' && (e.key === 'F2' || e.key === 'Enter') && pendingOfferItems.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              setSelectedItemId(rowId);
              setIsPendingOffersModalOpen(true);
              return;
            }
            if (e.key === 'Enter' && key === 'forceComplete') {
              const idx = items.findIndex((r) => r.id === rowId);
              if (idx === items.length - 1) {
                e.preventDefault();
                e.stopPropagation();
                const next = createEmptyItemRow(items.length + 1, defaults.unitCode);
                setItems((prev) => [...prev, next]);
                setSelectedItemId(next.id);
                window.setTimeout(() => {
                  document.getElementById(`cell-${next.id}-offerNo`)?.focus();
                }, 20);
                return;
              }
            }
            if (e.key !== 'F2' && e.code !== 'F2') return;
            e.preventDefault();
            e.stopPropagation();
            const cellId = `cell-${rowId}-${String(key)}`;
            if (key === 'itemName') {
              e.preventDefault();
              openF2Master({
                fieldKind: 'item',
                returnFocusId: cellId,
                onSelectCreated: (rec) => applyF2Selection('item', rec, rowId),
              });
            } else if (key === 'cut') {
              e.preventDefault();
              openF2Master({
                fieldKind: 'cut',
                returnFocusId: cellId,
                onSelectCreated: (rec) => applyF2Selection('cut', rec, rowId),
              });
            } else if (key === 'rtOn') {
              e.preventDefault();
              openF2Master({
                fieldKind: 'unit',
                returnFocusId: cellId,
                onSelectCreated: (rec) => applyF2Selection('unit', rec, rowId),
              });
            }
          }}
          onDeleteRow={deleteItemRow}
        />
      </Card>
      </div>

      {/* Compact Full-Width Bottom Row: Sundry Charges & Bill Summary */}
      <div className="shrink-0 grid grid-cols-1 xl:grid-cols-12 gap-2" data-f1-section="true">
        <Card className="xl:col-span-8 flex flex-col min-h-0 overflow-hidden">
          <CardHeader
            title="Sundry Charges & Discounts (8 Fixed Rows)"
            icon="tune"
          />
          <div className="max-h-[112px] overflow-y-auto overflow-x-hidden">
            <DataTable
              columns={sundryColumns}
              rows={sundryRows}
              selectedRowId={selectedSundryId}
              onSelectRow={setSelectedSundryId}
              onCellChange={handleSundryChange}
            />
          </div>
        </Card>

        <Card className="xl:col-span-4 flex flex-col justify-between">
          <CardHeader title="Bill Summary" icon="calculate" />
          <div className="p-2 space-y-2">
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <div className="text-slate-500 truncate">Total Amt</div>
                <div className="font-mono font-semibold text-slate-900">₹{totals.totalAmount}</div>
              </div>
              <div>
                <div className="text-slate-500 truncate">Sundry +/-</div>
                <div className="font-mono font-semibold text-slate-900">₹{totals.sundryDelta}</div>
              </div>
              <div>
                <div className="text-slate-500 truncate">GST ({totals.gstRateLabel}%)</div>
                <div className="font-mono font-semibold text-emerald-700">₹{totals.gst5}</div>
              </div>
              <div>
                <div className="text-slate-500 truncate">Round Off</div>
                <div className="font-mono font-semibold text-slate-900">₹{totals.roundOff}</div>
              </div>
            </div>

            <div className="rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-1.5 flex items-center justify-between">
              <span className="font-display text-xs font-bold text-brand-900">Net Amount</span>
              <span className="font-mono text-sm font-bold text-brand-700">₹{totals.net}</span>
            </div>
          </div>
        </Card>
      </div>

      <WorkspaceActionBar
        entryLabel={`Invoice #${form.entryNo} · ${selectedPartyLabel}`}
        showPrint
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedInvoicesModal
        isOpen={isSavedInvoicesOpen}
        onClose={() => setIsSavedInvoicesOpen(false)}
        onSelectInvoice={handleLoadSavedInvoice}
        onDeletedInvoice={(nextEntryNo, deletedEntryNo) => {
          onStatusToast(`Deleted Finish Sales Invoice #${deletedEntryNo}.`);
          updateCachedEntryNumbers({ nextInvoiceEntryNo: nextEntryNo });
          if (editingInvoiceId) {
            void loadInvoiceContext(true, true);
          } else {
            setForm((prev) => ({ ...prev, entryNo: String(nextEntryNo) }));
          }
        }}
      />

      {isPendingOffersModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
          onClick={() => setIsPendingOffersModalOpen(false)}
        >
          <div
            className="w-full max-w-5xl rounded-xl border border-slate-200 bg-white shadow-elevated overflow-hidden flex flex-col max-h-[80vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-rounded text-[18px] text-amber-300">local_offer</span>
                <h3 className="font-display text-sm font-semibold">Pending Finish Offer Orders</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPendingOffersModalOpen(false)}
                className="text-slate-300 hover:text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-slate-800"
              >
                Close
              </button>
            </div>
            <div className="p-3 overflow-y-auto">
              <PendingOffersCard
                partySelected={Boolean(form.partyId)}
                supplierSelected={Boolean(form.supplierId)}
                loading={isLoadingPendingOffers}
                pendingItems={pendingOfferItems}
                completedItems={completedOfferItems}
                invoiceRows={items}
                onAddOfferItem={handleAddOfferItem}
                onRemoveOfferItem={handleRemoveOfferItem}
                onToggleForceCompleteInInvoice={handleToggleForceCompleteInInvoice}
                onForceCompleteDirectly={handleForceCompleteDirectly}
                onAddAllPending={handleAddAllPendingOffers}
                onCloseModal={() => {
                  setIsPendingOffersModalOpen(false);
                  window.setTimeout(() => {
                    const targetRow =
                      items.find((r) => r.id === selectedItemId) ??
                      items[items.length - 1] ??
                      items[0];
                    if (targetRow) {
                      document.getElementById(`cell-${targetRow.id}-caseNo`)?.focus();
                    }
                  }, 30);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
