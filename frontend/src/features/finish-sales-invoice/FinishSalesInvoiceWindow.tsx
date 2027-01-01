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

const REQUIRED_SUNDRY_NAMES = [
  'CD',
  'RD',
  'INSURANCE CHARGES',
  'OTHER ADD',
  'OTHER LESS',
  'ADD GST TAX',
];

const buildDefaultSundryRows = (sundryMasters: SundryMasterOption[]): SundryRow[] => {
  const rows: SundryRow[] = [];
  const usedNames = new Set<string>();

  const pushFromMaster = (s: SundryMasterOption) => {
    const key = s.name.trim().toUpperCase();
    if (usedNames.has(key)) return;
    usedNames.add(key);
    rows.push({
      id: `sun-${s.id}-${rows.length}`,
      sno: String(rows.length + 1),
      sundryName: s.name,
      addLess: s.addLess,
      calcBy: s.calcBy === 'PER' ? 'PER(%)' : 'AMOUNT',
      calcOn: isGstSundryName(s.name)
        ? 'NET VALUE'
        : s.calcOn === 'GROSS_VALUE'
        ? 'GROSS VALUE'
        : 'Manual',
      rateAmt: isGstSundryName(s.name) && Number(s.defaultRateOrAmt) === 0
        ? '5.00'
        : Number(s.defaultRateOrAmt).toFixed(2),
      amount: s.calcBy === 'AMOUNT' ? Number(s.defaultRateOrAmt).toFixed(2) : '0.00',
    });
  };

  const pushCustom = (
    name: string,
    addLess: 'ADD' | 'LESS',
    calcBy: 'AMOUNT' | 'PER(%)',
    calcOn: string,
    rateAmt: string,
  ) => {
    const key = name.trim().toUpperCase();
    if (usedNames.has(key)) return;
    usedNames.add(key);
    rows.push({
      id: `sun-def-${key.replace(/\s+/g, '-')}-${rows.length}`,
      sno: String(rows.length + 1),
      sundryName: name,
      addLess,
      calcBy,
      calcOn,
      rateAmt,
      amount: '0.00',
    });
  };

  // Start with default masters (CD first if present)
  const defaults = sundryMasters.filter((s) => s.isDefault);
  const cdMasters = defaults.filter((s) => s.name.trim().toUpperCase().includes('CD'));
  cdMasters.forEach(pushFromMaster);
  if (cdMasters.length === 0) {
    const anyCd = sundryMasters.find((s) => s.name.trim().toUpperCase().includes('CD'));
    if (anyCd) {
      pushFromMaster(anyCd);
    } else {
      pushCustom('CD', 'LESS', 'AMOUNT', 'Manual', '0.00');
    }
  }

  // Place RD immediately below CD
  const rdMaster = sundryMasters.find((s) => s.name.trim().toUpperCase().includes('RD'));
  if (rdMaster) {
    pushFromMaster(rdMaster);
  } else {
    pushCustom('RD', 'LESS', 'AMOUNT', 'Manual', '0.00');
  }

  // Include remaining non-GST default masters
  defaults
    .filter((s) => !isGstSundryName(s.name))
    .forEach(pushFromMaster);

  // Ensure Insurance Charges, Other Add, Other Less
  pushCustom('INSURANCE CHARGES', 'ADD', 'AMOUNT', 'Manual', '0.00');
  pushCustom('OTHER ADD', 'ADD', 'AMOUNT', 'Manual', '0.00');
  pushCustom('OTHER LESS', 'LESS', 'AMOUNT', 'Manual', '0.00');

  // Add changeable GST row defaulting to 5%
  const gstMaster = sundryMasters.find((s) => isGstSundryName(s.name));
  if (gstMaster) {
    pushFromMaster(gstMaster);
  } else {
    pushCustom('ADD GST TAX', 'ADD', 'PER(%)', 'NET VALUE', '5.00');
  }

  return rows.map((r, i) => ({ ...r, sno: String(i + 1) }));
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

  const transportSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      transports.map((t) => ({
        value: t.id,
        label: t.city ? `${t.name} (${t.city})` : t.name,
      })),
    [transports],
  );

  const subAgentSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      brokers
        .filter((b) => b.role === 'SUB_AGENT' || b.role === 'AGENT')
        .map((b) => ({
          value: b.id,
          label: b.role === 'SUB_AGENT' ? b.name : `${b.name} (Agent)`,
        })),
    [brokers],
  );

  const suppAgentSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      brokers
        .filter((b) => b.role === 'SUPP_AGENT')
        .map((b) => ({ value: b.id, label: b.name })),
    [brokers],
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

  const sundrySelectOptions = useMemo<SelectOptionItem[]>(() => {
    const map = new Map<string, SelectOptionItem>();
    for (const name of REQUIRED_SUNDRY_NAMES) {
      map.set(name, { value: name, label: name });
    }
    for (const s of sundriesMaster) {
      if (!map.has(s.name)) {
        map.set(s.name, { value: s.name, label: s.name });
      }
    }
    for (const r of sundryRows) {
      if (r.sundryName && !map.has(r.sundryName)) {
        map.set(r.sundryName, { value: r.sundryName, label: r.sundryName });
      }
    }
    return Array.from(map.values());
  }, [sundriesMaster, sundryRows]);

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
      { key: 'rate', header: 'Rate', widthClass: 'w-[5.8%]', align: 'right', tabular: true, placeholder: '0.00' },
      {
        key: 'rtOn',
        header: 'Rate On',
        widthClass: 'w-[7.5%]',
        optionItems: unitSelectOptions,
        emptyOptionLabel: 'Unit',
      },
      { key: 'cdPercent', header: 'CD%', widthClass: 'w-[4.2%]', align: 'right', tabular: true, placeholder: '0' },
      { key: 'amount', header: 'Amount', widthClass: 'w-[8.5%]', align: 'right', tabular: true, readOnly: true },
      { key: 'forceComplete', header: 'Close', widthClass: 'w-[5.8%]', options: ['NO', 'YES'] },
    ],
    [itemSelectOptions, unitSelectOptions, cutsMaster, selectedSupplierName],
  );

  const sundryColumns = useMemo<TableColumn<SundryRow>[]>(
    () => [
      { key: 'sno', header: 'S.No', widthClass: 'w-12', readOnly: true, tabular: true },
      {
        key: 'sundryName',
        header: 'Sundry Name',
        widthClass: 'min-w-[160px]',
        optionItems: sundrySelectOptions,
        emptyOptionLabel: 'Select Sundry...',
      },
      { key: 'addLess', header: 'Add/Less', widthClass: 'w-24', options: ['ADD', 'LESS'] },
      { key: 'calcBy', header: 'Calc. By', widthClass: 'w-28', options: ['AMOUNT', 'PER(%)'] },
      { key: 'calcOn', header: 'Calc. On', widthClass: 'w-28', options: ['Manual', 'GROSS VALUE', 'NET VALUE'] },
      { key: 'rateAmt', header: '%/Rate/Amt', widthClass: 'w-24', align: 'right', tabular: true },
      { key: 'amount', header: 'Amount', widthClass: 'w-24', align: 'right', tabular: true },
    ],
    [sundrySelectOptions],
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

  const totals = useMemo(() => {
    const pcs = items.reduce((s, r) => s + (parseFloat(r.pcs) || 0), 0);
    const meters = items.reduce((s, r) => s + (parseFloat(r.meters) || 0), 0);
    const gross = items.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);

    const nonGstSundries = sundryRows.filter((r) => !isGstSundryName(r.sundryName));
    const gstSundries = sundryRows.filter((r) => isGstSundryName(r.sundryName));

    const sundryDelta = nonGstSundries.reduce((s, r) => {
      const val =
        r.calcBy === 'PER(%)' && r.calcOn.toUpperCase() === 'GROSS VALUE'
          ? (gross * (parseFloat(r.rateAmt) || 0)) / 100
          : parseFloat(r.amount) || 0;
      return r.addLess.toUpperCase() === 'LESS' ? s - val : s + val;
    }, 0);

    const taxableTotal = Number((gross + sundryDelta).toFixed(2));

    let gstRateLabel = '0';
    let gstAmount = 0;
    if (gstSundries.length > 0) {
      gstAmount = gstSundries.reduce((s, r) => {
        const val =
          r.calcBy === 'PER(%)'
            ? (taxableTotal * (parseFloat(r.rateAmt) || 0)) / 100
            : parseFloat(r.amount) || 0;
        if (r.calcBy === 'PER(%)') {
          gstRateLabel = String(parseFloat(r.rateAmt) || 0);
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
      let nonGstDelta = 0;
      const afterNonGst = rawSundry.map((s) => {
        if (isGstSundryName(s.sundryName)) return s;
        let amtNum = parseFloat(s.amount) || 0;
        if (s.calcBy === 'PER(%)' && s.calcOn.toUpperCase() === 'GROSS VALUE') {
          amtNum = (nextGross * (parseFloat(s.rateAmt) || 0)) / 100;
        }
        nonGstDelta += s.addLess.toUpperCase() === 'LESS' ? -amtNum : amtNum;
        return { ...s, amount: amtNum.toFixed(2) };
      });
      const taxableTotal = nextGross + nonGstDelta;
      return afterNonGst.map((s) => {
        if (!isGstSundryName(s.sundryName)) return s;
        if (s.calcBy === 'PER(%)') {
          const pct = parseFloat(s.rateAmt) || 0;
          return { ...s, amount: ((taxableTotal * pct) / 100).toFixed(2) };
        }
        return s;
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

    const rawRateUnit = (offerItem.rateOn || offerItem.qtyType || '').trim().toUpperCase();
    const normalizedRtOn =
      rawRateUnit === 'PCS' || rawRateUnit === 'PIECE' || rawRateUnit === 'PIECES'
        ? 'PCS'
        : rawRateUnit === 'KG' || rawRateUnit === 'KGS' || rawRateUnit === 'KILOGRAM'
        ? 'KG'
        : 'METER';

    // Copy original offer values faithfully using qtyType (never multiply qty * cut)
    const pcsNum = isQtyPcs ? qty : offerItem.pcs > 0 ? offerItem.pcs : 0;
    const metersNum = !isQtyPcs && !isQtyKg ? qty : 0;
    const kgsNum = isQtyKg ? qty : (offerItem.kgs ?? 0) > 0 ? Number(offerItem.kgs) : 0;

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
      bales: '',
      cut: offerItem.cutName || (offerItem.cut !== null ? String(offerItem.cut) : ''),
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
      const hasOnlyBlankRow = prev.length === 1 && !prev[0].itemName.trim();
      const base = hasOnlyBlankRow ? [] : prev;
      const newRow = buildRowFromOfferItem(offerItem, base.length + 1);
      const next = [...base, newRow];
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
        if (key === 'cut' || key === 'pcs') {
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
    const currentGross = items.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
    setSundryRows((prev) => {
      const updatedList = prev.map((r) => {
        if (r.id !== rowId) return r;
        const updated = { ...r, [key]: value };
        if (key === 'sundryName' && value) {
          const matched = sundriesMaster.find((s) => s.name === value);
          if (matched) {
            updated.addLess = matched.addLess;
            updated.calcBy = matched.calcBy === 'PER' ? 'PER(%)' : 'AMOUNT';
            updated.calcOn = isGstSundryName(value)
              ? 'NET VALUE'
              : matched.calcOn === 'GROSS_VALUE'
              ? 'GROSS VALUE'
              : 'Manual';
            updated.rateAmt =
              isGstSundryName(value) && Number(matched.defaultRateOrAmt) === 0
                ? '5.00'
                : Number(matched.defaultRateOrAmt).toFixed(2);
          } else if (isGstSundryName(value)) {
            updated.addLess = 'ADD';
            updated.calcBy = 'PER(%)';
            updated.calcOn = 'NET VALUE';
            updated.rateAmt = '5.00';
          }
        }
        if (key === 'sundryName' || key === 'rateAmt' || key === 'calcBy' || key === 'calcOn') {
          const rateVal = parseFloat(updated.rateAmt) || 0;
          if (updated.calcBy === 'PER(%)' && updated.calcOn.toUpperCase() === 'GROSS VALUE') {
            updated.amount = ((currentGross * rateVal) / 100).toFixed(2);
          } else if (updated.calcBy === 'AMOUNT' && (key === 'rateAmt' || key === 'sundryName')) {
            updated.amount = rateVal.toFixed(2);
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
      const mappedSundry: SundryRow[] = inv.sundries.map((s, idx) => ({
        id: s.id || `loaded-sun-${idx}`,
        sno: String(s.sno),
        sundryName: s.sundryName,
        addLess: s.addLess,
        calcBy: s.calcBy === 'PER' ? 'PER(%)' : 'AMOUNT',
        calcOn: s.calcOn === 'GROSS_VALUE' ? 'GROSS VALUE' : 'Manual',
        rateAmt: Number(s.rateOrAmt).toFixed(2),
        amount: Number(s.amount).toFixed(2),
      }));
      setSundryRows(mappedSundry);
      setSelectedSundryId(mappedSundry[0].id);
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

  const handleSaveEntry = async () => {
    if (!form.billDate.trim()) {
      const msg = 'Bill Date is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-date');
      return;
    }
    if (!form.partyId) {
      const msg = 'Party Name is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-party');
      return;
    }
    if (!form.supplierId) {
      const msg = 'Supplier Name is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-supp');
      return;
    }
    if (!form.suppBillNo.trim()) {
      const msg = 'Supplier Bill No. is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-supp-bill');
      return;
    }
    if (!form.despatch.trim()) {
      const msg = 'Despatch is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-despatch');
      return;
    }
    if (!form.transportId) {
      const msg = 'Transport is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-transport');
      return;
    }
    if (!(parseFloat(form.totalBales) > 0)) {
      const msg = 'Total Bales is compulsory and must be greater than 0.';
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-bales');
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
      const msg = 'Manual Net Amount is compulsory and must be greater than 0.';
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-manual-net');
      return;
    }
    if (Math.abs(manualNetNum - calcNetNum) >= 0.01) {
      const msg = `Net Amount mismatch: Manual ₹${manualNetNum.toFixed(2)} must equal calculated Net Amount ₹${calcNetNum.toFixed(2)}.`;
      setErrorMessage(msg);
      onStatusToast(msg);
      focusField('inv-manual-net');
      return;
    }

    const seenCases = new Set<string>();
    for (const row of items) {
      const c = row.caseNo.trim();
      if (!c) continue;
      const upper = c.toUpperCase();
      if (seenCases.has(upper)) {
        const msg = `Duplicate Case No. "${c}" in Invoice Line Items. Each item must have a unique Case No.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        return;
      }
      seenCases.add(upper);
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
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Finish Sales Invoice.';
      setErrorMessage(msg);
      onStatusToast(msg);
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

      {/* 3-Card Header */}
      <div className="shrink-0 grid grid-cols-1 xl:grid-cols-12 gap-2">
        <Card className="xl:col-span-4">
          <CardHeader
            title="Party & Supplier"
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
          <div className="p-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1">
            <FormField
              id="inv-entry"
              label="Entry No."
              value={form.entryNo}
              onChange={updateField('entryNo')}
              highlight
              tabular
              readOnly
              className="col-span-2"
            />
            <FormField
              id="inv-date"
              label="Bill Date *"
              type="date"
              value={form.billDate}
              onChange={updateField('billDate')}
              tabular
              className="col-span-2"
            />
            <FormField
              id="inv-party"
              label="Party Name (F2) *"
              value={form.partyId}
              onChange={handlePartyChange}
              optionItems={partySelectOptions}
              emptyOptionLabel="Select Party..."
              onKeyDown={openF2OnKey('party')}
              hintTitle="Press F2 to open Party Master"
              className="col-span-2"
            />
            <FormField
              id="inv-supp"
              label="Supplier Name (F2) *"
              value={form.supplierId}
              onChange={handleSupplierChange}
              optionItems={supplierSelectOptions}
              emptyOptionLabel="Select Supplier..."
              onKeyDown={openF2OnKey('supplier')}
              hintTitle="Press F2 to open Supplier Master"
              className="col-span-2"
            />
            <FormField
              id="inv-supp-bill"
              label="Supp. Bill No. *"
              value={form.suppBillNo}
              onChange={updateField('suppBillNo')}
              tabular
              className="col-span-2"
            />
            <FormField
              id="inv-supp-agent"
              label="Supp Agent (F2)"
              value={form.suppAgentId}
              onChange={updateField('suppAgentId')}
              optionItems={suppAgentSelectOptions}
              emptyOptionLabel="Select Supp Agent..."
              onKeyDown={openF2OnKey('suppAgent')}
              hintTitle="Press F2 to open Agent Master"
              className="col-span-2"
            />
          </div>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Transport & Dispatch" icon="local_shipping" />
          <div className="p-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1">
            <FormField
              id="inv-despatch"
              label="Despatch (F2) *"
              value={form.despatch}
              onChange={updateField('despatch')}
              options={citySelectOptions}
              emptyOptionLabel="Select City..."
              onKeyDown={openF2OnKey('city')}
              hintTitle="Press F2 to open City Master"
              className="col-span-2"
            />
            <FormField
              id="inv-transport"
              label="Transport (F2) *"
              value={form.transportId}
              onChange={updateField('transportId')}
              optionItems={transportSelectOptions}
              emptyOptionLabel="Select Transport..."
              onKeyDown={openF2OnKey('transport')}
              hintTitle="Press F2 to open Transport Master"
              className="col-span-2"
            />
            <FormField
              id="inv-lr-no"
              label="L.R. No."
              value={form.lrNo}
              onChange={updateField('lrNo')}
              className="col-span-2"
            />
            <FormField
              id="inv-lr-date"
              label="L.R. Date"
              type="date"
              value={form.lrDate}
              onChange={updateField('lrDate')}
              tabular
              className="col-span-2"
            />
            <FormField
              id="inv-bales"
              label="Total Bales *"
              value={form.totalBales}
              onChange={updateField('totalBales')}
              tabular
              className="col-span-2"
            />
            <FormField
              id="inv-manual-net"
              label="Net Amount *"
              value={form.manualNetAmount}
              onChange={updateField('manualNetAmount')}
              placeholder="Enter Net Amt"
              highlight
              tabular
              className="col-span-2"
            />
          </div>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Payment & Salesman" icon="payments" />
          <div className="p-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1">
            <FormField
              id="inv-pymt-mode"
              label="Payment Mode (F2)"
              value={form.pymtMode}
              onChange={updateField('pymtMode')}
              optionItems={paymentModeSelectOptions}
              emptyOptionLabel="Select Mode..."
              onKeyDown={openF2OnKey('paymentMode')}
              hintTitle="Press F2 to open Payment Mode Master"
              className="col-span-2"
            />
            <FormField
              id="inv-side-days"
              label="Due Days"
              value={form.sideDays}
              onChange={updateField('sideDays')}
              tabular
              className="col-span-2"
            />
            <FormField
              id="inv-rcpt-date"
              label="Rcpt Date"
              type="date"
              value={form.rcptDate}
              onChange={updateField('rcptDate')}
              tabular
              className="col-span-2"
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
              className="col-span-2"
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
              className="col-span-2"
            />
          </div>
        </Card>
      </div>

      {/* Full-Width Finish Offer Orders Panel */}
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
      />

      {/* Full-Width Invoice Line Items Table */}
      <Card className="flex-1 min-h-[140px] flex flex-col overflow-hidden">
        <CardHeader
          title="Invoice Line Items"
          icon="inventory"
          action={
            <div className="flex items-center gap-3">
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
          onCellKeyDown={(rowId, key, e) => {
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

      {/* Compact Full-Width Bottom Row: Sundry Charges & Bill Summary */}
      <div className="shrink-0 grid grid-cols-1 xl:grid-cols-12 gap-2">
        <Card className="xl:col-span-8 flex flex-col min-h-0 overflow-hidden">
          <CardHeader
            title="Sundry Charges & Discounts"
            icon="tune"
            action={
              <Button
                variant="outline"
                size="sm"
                icon="add"
                onClick={() => {
                  const nextId = `sun-${Date.now()}`;
                  setSundryRows((prev) => [
                    ...prev,
                    {
                      id: nextId,
                      sno: String(prev.length + 1),
                      sundryName: '',
                      addLess: 'ADD',
                      calcBy: 'AMOUNT',
                      calcOn: 'Manual',
                      rateAmt: '0.00',
                      amount: '0.00',
                    },
                  ]);
                  setSelectedSundryId(nextId);
                }}
              >
                Add Sundry
              </Button>
            }
          />
          <div className="max-h-[88px] overflow-auto">
            <DataTable
              columns={sundryColumns}
              rows={sundryRows}
              selectedRowId={selectedSundryId}
              onSelectRow={setSelectedSundryId}
              onCellChange={handleSundryChange}
              onCellKeyDown={(rowId, key, e) => {
                if ((e.key === 'F2' || e.code === 'F2') && key === 'sundryName') {
                  e.preventDefault();
                  e.stopPropagation();
                  openF2Master({
                    fieldKind: 'sundry',
                    returnFocusId: `cell-${rowId}-${String(key)}`,
                    onSelectCreated: (rec) => applyF2Selection('sundry', rec, rowId),
                  });
                }
              }}
              onDeleteRow={(rowId) => {
                if (sundryRows.length <= 1) return;
                const remaining = sundryRows
                  .filter((r) => r.id !== rowId)
                  .map((r, i) => ({ ...r, sno: String(i + 1) }));
                setSundryRows(remaining);
                setSelectedSundryId(remaining[0].id);
              }}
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
    </div>
  );
};
