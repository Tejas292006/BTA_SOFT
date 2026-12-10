import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DataTable, TableColumn } from '../../components/ui/DataTable';
import { ComboboxOption, EditableCombobox } from '../../components/ui/EditableCombobox';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import {
  applyCreatedMasterToCache,
  BrokerOption,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  getLocalTodayIso,
  PartyOption,
  SupplierOption,
  TransportOption,
  updateCachedEntryNumbers,
  WorkspaceDefaults,
} from '../../lib/workspaceStore';
import { CreatedMasterRecord, MasterEntityKind, QuickMasterModal } from '../finish-offer/QuickMasterModal';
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
  descr: string;
  bales: string;
  cut: string;
  pcs: string;
  meters: string;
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

const ITEM_COLUMNS: TableColumn<InvoiceItemRow>[] = [
  { key: 'sno', header: 'S.No', widthClass: 'w-12', readOnly: true, tabular: true },
  { key: 'offerNo', header: 'Offer No', widthClass: 'w-20', tabular: true },
  { key: 'suppOffN', header: 'Supp Off', widthClass: 'w-20', tabular: true },
  { key: 'caseNo', header: 'Case No', widthClass: 'w-20', tabular: true },
  { key: 'itemName', header: 'Item Name', widthClass: 'min-w-[150px]', placeholder: 'Fabric / Quality' },
  { key: 'descr', header: 'Descr.', widthClass: 'w-24' },
  { key: 'bales', header: 'Bales', widthClass: 'w-16', align: 'right', tabular: true, placeholder: '0' },
  { key: 'cut', header: 'Cut', widthClass: 'w-20', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'pcs', header: 'Pcs', widthClass: 'w-16', align: 'right', tabular: true, placeholder: '0' },
  { key: 'meters', header: 'Meters', widthClass: 'w-20', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'rate', header: 'Rate', widthClass: 'w-24', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'rtOn', header: 'RtOn', widthClass: 'w-20', options: ['MTR', 'PCS', 'KGS'] },
  { key: 'cdPercent', header: 'CD%', widthClass: 'w-16', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'amount', header: 'Amount', widthClass: 'w-28', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'forceComplete', header: 'Force Comp.', widthClass: 'w-24', options: ['NO', 'YES'] },
];

const SUNDRY_COLUMNS: TableColumn<SundryRow>[] = [
  { key: 'sno', header: 'S.No', widthClass: 'w-12', readOnly: true, tabular: true },
  { key: 'sundryName', header: 'Sundry Name', widthClass: 'min-w-[140px]' },
  { key: 'addLess', header: 'Add/Less', widthClass: 'w-24', options: ['ADD', 'LESS'] },
  { key: 'calcBy', header: 'Calc. By', widthClass: 'w-28', options: ['AMOUNT', 'PER(%)'] },
  { key: 'calcOn', header: 'Calc. On', widthClass: 'w-28', options: ['Manual', 'GROSS VALUE'] },
  { key: 'rateAmt', header: '%/Rate/Amt', widthClass: 'w-24', align: 'right', tabular: true },
  { key: 'amount', header: 'Amount', widthClass: 'w-24', align: 'right', tabular: true },
];

const PAYMENT_MODE_OPTIONS: SelectOptionItem[] = [
  { value: 'CREDIT', label: 'CREDIT' },
  { value: 'CASH', label: 'CASH' },
  { value: 'CHEQUE', label: 'CHEQUE' },
  { value: 'DD', label: 'DD' },
  { value: 'NEFT_RTGS', label: 'NEFT/RTGS' },
  { value: 'UPI', label: 'UPI' },
];

const createEmptyItemRow = (index: number): InvoiceItemRow => ({
  id: `inv-row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
  sno: String(index),
  offerItemId: undefined,
  offerNo: '',
  suppOffN: '',
  caseNo: '',
  itemName: '',
  descr: '',
  bales: '',
  cut: '',
  pcs: '',
  meters: '',
  rate: '',
  rtOn: 'MTR',
  cdPercent: '',
  amount: '',
  forceComplete: 'NO',
});

const createDefaultSundryRows = (): SundryRow[] => [
  { id: 'sun-1', sno: '1', sundryName: 'C.D.', addLess: 'LESS', calcBy: 'PER(%)', calcOn: 'GROSS VALUE', rateAmt: '0.00', amount: '0.00' },
  { id: 'sun-2', sno: '2', sundryName: 'R.D.', addLess: 'LESS', calcBy: 'AMOUNT', calcOn: 'Manual', rateAmt: '0.00', amount: '0.00' },
  { id: 'sun-3', sno: '3', sundryName: 'PACKING CHARGES', addLess: 'ADD', calcBy: 'AMOUNT', calcOn: 'Manual', rateAmt: '0.00', amount: '0.00' },
  { id: 'sun-4', sno: '4', sundryName: 'FREIGHT', addLess: 'ADD', calcBy: 'AMOUNT', calcOn: 'Manual', rateAmt: '0.00', amount: '0.00' },
];

export const FinishSalesInvoiceWindow: React.FC<FinishSalesInvoiceWindowProps> = ({
  onClose,
  onStatusToast,
}) => {
  const initialCache = getCachedWorkspaceContext();

  const [parties, setParties] = useState<PartyOption[]>(() => initialCache?.parties ?? []);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>(() => initialCache?.suppliers ?? []);
  const [transports, setTransports] = useState<TransportOption[]>(() => initialCache?.transports ?? []);
  const [brokers, setBrokers] = useState<BrokerOption[]>(() => initialCache?.brokers ?? []);
  const [cities, setCities] = useState<string[]>(() => initialCache?.cities ?? ['AHMDABAD']);
  const [defaults, setDefaults] = useState<WorkspaceDefaults>(
    () =>
      initialCache?.defaults ?? {
        transportId: '',
        transportName: 'DEFAULT TRANSPORT',
        agentId: '',
        agentName: 'DEFAULT AGENT',
        subAgentId: '',
        subAgentName: 'DEFAULT AGENT',
        despatch: 'AHMDABAD',
      },
  );

  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(!initialCache);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [quickModalKind, setQuickModalKind] = useState<MasterEntityKind | null>(null);
  const [isSavedInvoicesOpen, setIsSavedInvoicesOpen] = useState(false);

  const [pendingOfferItems, setPendingOfferItems] = useState<PendingOfferItemDto[]>([]);
  const [completedOfferItems, setCompletedOfferItems] = useState<PendingOfferItemDto[]>([]);
  const [isLoadingPendingOffers, setIsLoadingPendingOffers] = useState(false);

  const [form, setForm] = useState(() => ({
    entryNo: String(initialCache?.nextInvoiceEntryNo ?? 1),
    billDate: initialCache?.serverDate ?? getLocalTodayIso(),
    suppBillNo: '',
    partyId: '',
    supplierId: '',
    agentId: initialCache?.defaults.agentId ?? '',
    agentName: initialCache?.defaults.agentName ?? 'DEFAULT AGENT',
    suppAgentId: '',
    suppAgentName: '',
    despatch: initialCache?.defaults.despatch ?? 'AHMDABAD',
    transportId: initialCache?.defaults.transportId ?? '',
    transportName: initialCache?.defaults.transportName ?? 'DEFAULT TRANSPORT',
    lrNo: '',
    lrDate: '',
    lrThrough: '',
    totalBales: '0',
    pymtMode: 'CREDIT',
    sideDays: '0',
    sampleType: '',
    rcptDate: '',
    remarks: '',
    subAgentId: initialCache?.defaults.subAgentId ?? '',
    subAgentName: initialCache?.defaults.subAgentName ?? 'DEFAULT AGENT',
    salesManId: '',
    salesManName: '',
  }));

  const [items, setItems] = useState<InvoiceItemRow[]>(() => [createEmptyItemRow(1)]);
  const [selectedItemId, setSelectedItemId] = useState<string>(items[0].id);
  const [sundryRows, setSundryRows] = useState<SundryRow[]>(() => createDefaultSundryRows());
  const [selectedSundryId, setSelectedSundryId] = useState<string>('sun-1');
  const [otherCommRem, setOtherCommRem] = useState('');
  const [otherCommAmt, setOtherCommAmt] = useState('0');

  const applyNewEntryForm = useCallback(
    (nextEntryNo: number, billDate: string, resolvedDefaults: WorkspaceDefaults) => {
      const firstRow = createEmptyItemRow(1);
      setEditingInvoiceId(null);
      setErrorMessage(null);
      setForm({
        entryNo: String(nextEntryNo),
        billDate,
        suppBillNo: '',
        partyId: '',
        supplierId: '',
        agentId: resolvedDefaults.agentId,
        agentName: resolvedDefaults.agentName,
        suppAgentId: '',
        suppAgentName: '',
        despatch: resolvedDefaults.despatch,
        transportId: resolvedDefaults.transportId,
        transportName: resolvedDefaults.transportName,
        lrNo: '',
        lrDate: '',
        lrThrough: '',
        totalBales: '0',
        pymtMode: 'CREDIT',
        sideDays: '0',
        sampleType: '',
        rcptDate: '',
        remarks: '',
        subAgentId: resolvedDefaults.subAgentId,
        subAgentName: resolvedDefaults.subAgentName,
        salesManId: '',
        salesManName: '',
      });
      setItems([firstRow]);
      setSelectedItemId(firstRow.id);
      setSundryRows(createDefaultSundryRows());
      setSelectedSundryId('sun-1');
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
        setCities(data.cities);
        setDefaults(data.defaults);

        if (resetForm) {
          applyNewEntryForm(data.nextInvoiceEntryNo, data.serverDate, data.defaults);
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

  const transportComboOptions = useMemo<ComboboxOption[]>(
    () =>
      transports.map((t) => ({
        id: t.id,
        label: t.name,
        sublabel: t.city ?? undefined,
      })),
    [transports],
  );

  const agentComboOptions = useMemo<ComboboxOption[]>(
    () =>
      brokers
        .filter((b) => b.role === 'AGENT')
        .map((b) => ({ id: b.id, label: b.name, sublabel: b.city ?? undefined })),
    [brokers],
  );

  const subAgentComboOptions = useMemo<ComboboxOption[]>(
    () =>
      brokers
        .filter((b) => b.role === 'SUB_AGENT' || b.role === 'AGENT')
        .map((b) => ({
          id: b.id,
          label: b.name,
          sublabel: b.role === 'SUB_AGENT' ? 'Sub Agent' : 'Agent',
        })),
    [brokers],
  );

  const suppAgentComboOptions = useMemo<ComboboxOption[]>(
    () =>
      brokers
        .filter((b) => b.role === 'SUPP_AGENT')
        .map((b) => ({ id: b.id, label: b.name, sublabel: b.city ?? undefined })),
    [brokers],
  );

  const salesManComboOptions = useMemo<ComboboxOption[]>(
    () =>
      brokers
        .filter((b) => b.role === 'SALESMAN')
        .map((b) => ({ id: b.id, label: b.name, sublabel: b.city ?? undefined })),
    [brokers],
  );

  const citySelectOptions = useMemo<string[]>(() => {
    const current = form.despatch.trim().toUpperCase();
    if (current && !cities.includes(current)) {
      return [...cities, current].sort((a, b) => a.localeCompare(b));
    }
    return cities;
  }, [cities, form.despatch]);

  const handlePartyChange = (partyId: string) => {
    const selected = parties.find((p) => p.id === partyId);
    setForm((prev) => {
      const next = { ...prev, partyId };
      if (selected?.city) {
        next.despatch = selected.city.toUpperCase();
      }
      if (selected?.defaultTransportId) {
        const t = transports.find((tr) => tr.id === selected.defaultTransportId);
        if (t) {
          next.transportId = t.id;
          next.transportName = t.name;
        }
      }
      if (selected?.defaultAgentId) {
        const a = brokers.find((br) => br.id === selected.defaultAgentId);
        if (a) {
          next.agentId = a.id;
          next.agentName = a.name;
        }
      }
      return next;
    });
    if (selected?.city) {
      const upperCity = selected.city.toUpperCase();
      setCities((prev) =>
        prev.includes(upperCity) ? prev : [...prev, upperCity].sort((a, b) => a.localeCompare(b)),
      );
    }
  };

  const handleSupplierChange = (supplierId: string) => {
    const selected = suppliers.find((s) => s.id === supplierId);
    setForm((prev) => {
      const next = { ...prev, supplierId };
      if (selected?.defaultSuppAgentId) {
        const sa = brokers.find((br) => br.id === selected.defaultSuppAgentId);
        if (sa) {
          next.suppAgentId = sa.id;
          next.suppAgentName = sa.name;
        }
      }
      return next;
    });
  };

  const handleMasterCreated = (kind: MasterEntityKind, record: CreatedMasterRecord) => {
    applyCreatedMasterToCache(kind, record);
    const cityUpper = record.city ? record.city.toUpperCase() : null;
    if (cityUpper) {
      setCities((prev) =>
        prev.includes(cityUpper) ? prev : [...prev, cityUpper].sort((a, b) => a.localeCompare(b)),
      );
    }

    if (kind === 'party') {
      const newParty: PartyOption = {
        id: record.id,
        name: record.name,
        city: record.city,
        defaultTransportId: null,
        defaultAgentId: null,
      };
      setParties((prev) => [...prev, newParty].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((prev) => ({
        ...prev,
        partyId: record.id,
        despatch: cityUpper ?? prev.despatch,
      }));
      onStatusToast(`Party "${record.name}" created and selected.`);
    } else {
      const newSupplier: SupplierOption = {
        id: record.id,
        name: record.name,
        city: record.city,
        defaultSuppAgentId: null,
      };
      setSuppliers((prev) => [...prev, newSupplier].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((prev) => ({ ...prev, supplierId: record.id }));
      onStatusToast(`Supplier "${record.name}" created and selected.`);
    }
  };

  const totals = useMemo(() => {
    const pcs = items.reduce((s, r) => s + (parseFloat(r.pcs) || 0), 0);
    const meters = items.reduce((s, r) => s + (parseFloat(r.meters) || 0), 0);
    const gross = items.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
    const sundryDelta = sundryRows.reduce((s, r) => {
      const val = parseFloat(r.amount) || 0;
      return r.addLess.toUpperCase() === 'LESS' ? s - val : s + val;
    }, 0);
    const comm = parseFloat(otherCommAmt) || 0;
    const rawNet = gross + sundryDelta + comm;
    const rounded = Math.round(rawNet);
    const roundOff = rounded - rawNet;

    return {
      pcs: pcs.toFixed(0),
      meters: meters.toFixed(2),
      gross: gross.toFixed(2),
      sundryDelta: sundryDelta.toFixed(2),
      roundOff: roundOff.toFixed(2),
      net: rounded.toFixed(2),
    };
  }, [items, sundryRows, otherCommAmt]);

  const syncSundryGrossPercentages = useCallback((nextItems: InvoiceItemRow[]) => {
    const nextGross = nextItems.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
    setSundryRows((prevSundry) =>
      prevSundry.map((s) => {
        if (s.calcBy === 'PER(%)' && s.calcOn.toUpperCase() === 'GROSS VALUE') {
          const pct = parseFloat(s.rateAmt) || 0;
          return { ...s, amount: ((nextGross * pct) / 100).toFixed(2) };
        }
        return s;
      }),
    );
  }, []);

  const buildRowFromOfferItem = (
    offerItem: PendingOfferItemDto,
    snoIndex: number,
  ): InvoiceItemRow => {
    const qty = offerItem.remainingQty;
    const isPcs = offerItem.qtyType === 'PCS';
    const cutNum = offerItem.cut ?? 0;
    const pcsStr = isPcs
      ? String(qty)
      : cutNum > 0
      ? String(Math.round(qty / cutNum))
      : offerItem.billedQty === 0 && offerItem.pcs > 0
      ? String(offerItem.pcs)
      : '';
    const metersStr = isPcs
      ? cutNum > 0
        ? (qty * cutNum).toFixed(2)
        : ''
      : qty.toFixed(2);
    const amountStr = offerItem.rate > 0 ? (qty * offerItem.rate).toFixed(2) : '';

    return {
      id: `inv-offer-${offerItem.offerItemId}-${Date.now()}`,
      sno: String(snoIndex),
      offerItemId: offerItem.offerItemId,
      offerNo: offerItem.offerNo,
      suppOffN: offerItem.suppOfferNo,
      caseNo: offerItem.caseIdNo,
      itemName: offerItem.itemName,
      descr: offerItem.shadeDet || offerItem.remark || '',
      bales: '',
      cut: offerItem.cut !== null ? String(offerItem.cut) : '',
      pcs: pcsStr,
      meters: metersStr,
      rate: String(offerItem.rate),
      rtOn: offerItem.qtyType || 'MTR',
      cdPercent: '0',
      amount: amountStr,
      forceComplete: 'NO',
    };
  };

  const applyOfferHeaderDefaults = (offerItem: PendingOfferItemDto) => {
    setForm((prev) => ({
      ...prev,
      despatch: offerItem.despatch || prev.despatch,
      transportId: offerItem.transportId || prev.transportId,
      transportName: offerItem.transportName || prev.transportName,
      agentId: offerItem.agentId || prev.agentId,
      agentName: offerItem.agentName || prev.agentName,
      suppAgentId: offerItem.suppAgentId || prev.suppAgentId,
      suppAgentName: offerItem.suppAgentName || prev.suppAgentName,
      subAgentId: offerItem.subAgentId || prev.subAgentId,
      subAgentName: offerItem.subAgentName || prev.subAgentName,
      salesManId: offerItem.salesManId || prev.salesManId,
      salesManName: offerItem.salesManName || prev.salesManName,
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
          : [createEmptyItemRow(1)];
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
        if (key === 'pcs' || key === 'meters' || key === 'rate' || key === 'rtOn' || key === 'cdPercent') {
          const qty = updated.rtOn === 'PCS' ? parseFloat(updated.pcs) || 0 : parseFloat(updated.meters) || 0;
          const rate = parseFloat(updated.rate) || 0;
          const cd = parseFloat(updated.cdPercent) || 0;
          const raw = qty * rate * (1 - cd / 100);
          if (qty > 0 && rate > 0) {
            updated.amount = raw.toFixed(2);
          } else {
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
    setSundryRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const updated = { ...r, [key]: value };
        if (key === 'rateAmt' || key === 'calcBy' || key === 'calcOn') {
          const rateVal = parseFloat(updated.rateAmt) || 0;
          if (updated.calcBy === 'PER(%)' && updated.calcOn.toUpperCase() === 'GROSS VALUE') {
            updated.amount = ((currentGross * rateVal) / 100).toFixed(2);
          } else if (updated.calcBy === 'AMOUNT' && key === 'rateAmt') {
            updated.amount = rateVal.toFixed(2);
          }
        }
        return updated;
      }),
    );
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
    setForm({
      entryNo: String(inv.entryNo),
      billDate: inv.billDate.slice(0, 10),
      suppBillNo: inv.suppBillNo ?? '',
      partyId: inv.partyId,
      supplierId: inv.supplierId,
      agentId: inv.agentId ?? '',
      agentName: inv.agent?.name ?? defaults.agentName,
      suppAgentId: inv.suppAgentId ?? '',
      suppAgentName: inv.suppAgent?.name ?? '',
      despatch: inv.despatch ?? defaults.despatch,
      transportId: inv.transportId ?? '',
      transportName: inv.transport?.name ?? defaults.transportName,
      lrNo: inv.lrNo ?? '',
      lrDate: inv.lrDate ? inv.lrDate.slice(0, 10) : '',
      lrThrough: inv.lrThrough ?? '',
      totalBales: String(inv.totalBales ?? 0),
      pymtMode: inv.paymentMode || 'CREDIT',
      sideDays: String(inv.sideDays ?? 0),
      sampleType: inv.sampleType ?? '',
      rcptDate: inv.rcptDate ? inv.rcptDate.slice(0, 10) : '',
      remarks: inv.remarks ?? '',
      subAgentId: inv.subAgentId ?? '',
      subAgentName: inv.subAgent?.name ?? defaults.subAgentName,
      salesManId: inv.salesManId ?? '',
      salesManName: inv.salesMan?.name ?? '',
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
        descr: item.descr ?? '',
        bales: item.bales !== null && item.bales !== undefined ? String(item.bales) : '',
        cut: item.cut ?? '',
        pcs: String(item.pcs),
        meters: String(item.meters),
        rate: String(item.rate),
        rtOn: item.rateOn || 'MTR',
        cdPercent: String(item.cdPercent),
        amount: String(item.amount),
        forceComplete: item.offerItem?.isCleared ? 'YES' : 'NO',
      }));
      setItems(mappedItems);
      setSelectedItemId(mappedItems[0].id);
    } else {
      const empty = createEmptyItemRow(1);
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
      setSundryRows(createDefaultSundryRows());
      setSelectedSundryId('sun-1');
    }

    setOtherCommRem(inv.otherCommRem ?? '');
    setOtherCommAmt(String(inv.otherCommAmt ?? 0));
    onStatusToast(`Loaded Finish Sales Invoice #${inv.entryNo} for editing.`);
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
          agentName: form.agentName,
          suppAgentId: form.suppAgentId || null,
          suppAgentName: form.suppAgentName,
          despatch: form.despatch,
          transportId: form.transportId || null,
          transportName: form.transportName,
          lrNo: form.lrNo,
          lrDate: form.lrDate || null,
          lrThrough: form.lrThrough,
          totalBales: form.totalBales,
          paymentMode: form.pymtMode,
          sideDays: form.sideDays,
          sampleType: form.sampleType,
          rcptDate: form.rcptDate || null,
          remarks: form.remarks,
          subAgentId: form.subAgentId || null,
          subAgentName: form.subAgentName,
          salesManId: form.salesManId || null,
          salesManName: form.salesManName,
          otherCommRem,
          otherCommAmt,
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
      applyNewEntryForm(Number(form.entryNo) || 1, getLocalTodayIso(), defaults);
      onClose();
      return;
    }
    if (action === 'add') {
      const next = createEmptyItemRow(items.length + 1);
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

  const createPlusButton = (kind: MasterEntityKind, label: string) => (
    <button
      type="button"
      title={`Create new ${label}`}
      aria-label={`Create new ${label}`}
      onClick={() => setQuickModalKind(kind)}
      className="h-9 w-9 rounded-lg border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 hover:border-brand-300 inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20"
    >
      <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
        add
      </span>
    </button>
  );

  const selectedPartyLabel =
    parties.find((p) => p.id === form.partyId)?.name ?? 'New Invoice';

  return (
    <div className="space-y-5 pb-4">
      {errorMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-3">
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
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card>
          <CardHeader
            title="Party & Supplier"
            icon="storefront"
            action={
              <div className="flex items-center gap-2">
                {isLoadingContext && <Badge tone="neutral">Syncing...</Badge>}
                <Badge tone={editingInvoiceId ? 'brand' : 'amber'}>
                  {editingInvoiceId ? `Editing #${form.entryNo}` : `Entry #${form.entryNo}`}
                </Badge>
              </div>
            }
          />
          <div className="p-4 grid grid-cols-2 gap-3">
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
              label="Bill Date"
              type="date"
              value={form.billDate}
              onChange={updateField('billDate')}
              tabular
            />
            <FormField
              id="inv-supp-bill"
              label="Supp. Bill No."
              value={form.suppBillNo}
              onChange={updateField('suppBillNo')}
              tabular
              className="col-span-2"
            />
            <FormField
              id="inv-party"
              label="Party Name"
              value={form.partyId}
              onChange={handlePartyChange}
              optionItems={partySelectOptions}
              emptyOptionLabel="Select Party..."
              actionSlot={createPlusButton('party', 'Party')}
              className="col-span-2"
            />
            <FormField
              id="inv-supp"
              label="Supplier Name"
              value={form.supplierId}
              onChange={handleSupplierChange}
              optionItems={supplierSelectOptions}
              emptyOptionLabel="Select Supplier..."
              actionSlot={createPlusButton('supplier', 'Supplier')}
              className="col-span-2"
            />
            <EditableCombobox
              id="inv-agent"
              label="Agent Name"
              value={form.agentName}
              options={agentComboOptions}
              placeholder="Select or edit agent"
              onChange={(val, opt) =>
                setForm((prev) => ({
                  ...prev,
                  agentName: val,
                  agentId: opt ? opt.id : '',
                }))
              }
            />
            <EditableCombobox
              id="inv-supp-agent"
              label="Supp Agent"
              value={form.suppAgentName}
              options={suppAgentComboOptions}
              placeholder="Optional"
              onChange={(val, opt) =>
                setForm((prev) => ({
                  ...prev,
                  suppAgentName: val,
                  suppAgentId: opt ? opt.id : '',
                }))
              }
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Transport & Dispatch" icon="local_shipping" />
          <div className="p-4 grid grid-cols-2 gap-3">
            <FormField
              id="inv-despatch"
              label="Despatch"
              value={form.despatch}
              onChange={updateField('despatch')}
              options={citySelectOptions}
            />
            <FormField
              id="inv-bales"
              label="Total Bales"
              value={form.totalBales}
              onChange={updateField('totalBales')}
              tabular
            />
            <EditableCombobox
              id="inv-transport"
              label="Transport"
              value={form.transportName}
              options={transportComboOptions}
              placeholder="Select or edit transport"
              className="col-span-2"
              onChange={(val, opt) =>
                setForm((prev) => ({
                  ...prev,
                  transportName: val,
                  transportId: opt ? opt.id : '',
                }))
              }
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
              id="inv-lr-thru"
              label="L.R. Through"
              value={form.lrThrough}
              onChange={updateField('lrThrough')}
              className="col-span-2"
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Payment & Salesman" icon="payments" />
          <div className="p-4 grid grid-cols-2 gap-3">
            <FormField
              id="inv-pymt-mode"
              label="Payment Mode"
              value={form.pymtMode}
              onChange={updateField('pymtMode')}
              optionItems={PAYMENT_MODE_OPTIONS}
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
              label="Sample Type"
              value={form.sampleType}
              onChange={updateField('sampleType')}
            />
            <EditableCombobox
              id="inv-sub-agent"
              label="Sub Agent"
              value={form.subAgentName}
              options={subAgentComboOptions}
              placeholder="Select or edit sub agent"
              onChange={(val, opt) =>
                setForm((prev) => ({
                  ...prev,
                  subAgentName: val,
                  subAgentId: opt ? opt.id : '',
                }))
              }
            />
            <EditableCombobox
              id="inv-salesman"
              label="Sales Man"
              value={form.salesManName}
              options={salesManComboOptions}
              placeholder="Optional"
              onChange={(val, opt) =>
                setForm((prev) => ({
                  ...prev,
                  salesManName: val,
                  salesManId: opt ? opt.id : '',
                }))
              }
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

      {/* Pending Finish Offer Orders for Selected Party + Supplier */}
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

      {/* Main Invoice Items Table */}
      <Card>
        <CardHeader
          title="Invoice Line Items"
          subtitle="Amounts auto-calculate from Rate × Pcs/Meters minus CD%"
          icon="inventory"
          action={
            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-4 text-xs">
                <span className="text-slate-500">
                  Pcs: <strong className="font-mono text-slate-900">{totals.pcs}</strong>
                </span>
                <span className="text-slate-500">
                  Meters: <strong className="font-mono text-slate-900">{totals.meters}</strong>
                </span>
                <span className="text-slate-500">
                  Gross: <strong className="font-mono text-brand-700">₹{totals.gross}</strong>
                </span>
              </div>
              <Button variant="outline" size="sm" icon="add" onClick={() => handleAction('add')}>
                Add Item
              </Button>
            </div>
          }
        />
        <DataTable
          columns={ITEM_COLUMNS}
          rows={items}
          selectedRowId={selectedItemId}
          onSelectRow={setSelectedItemId}
          onCellChange={handleItemChange}
          onDeleteRow={deleteItemRow}
        />
      </Card>

      {/* Sundry Charges + Net Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader title="Sundry Charges & Discounts" subtitle="C.D., R.D., Packing & Freight adjustments" icon="tune" />
          <DataTable
            columns={SUNDRY_COLUMNS}
            rows={sundryRows}
            selectedRowId={selectedSundryId}
            onSelectRow={setSelectedSundryId}
            onCellChange={handleSundryChange}
          />
        </Card>

        <Card className="lg:col-span-4 flex flex-col justify-between">
          <CardHeader title="Bill Summary" icon="calculate" />
          <div className="p-4 sm:p-5 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <FormField id="comm-rem" label="Other Comm. Rem." value={otherCommRem} onChange={setOtherCommRem} placeholder="Note" />
              <FormField id="comm-amt" label="Other Comm. Amt" value={otherCommAmt} onChange={setOtherCommAmt} tabular />
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Gross Amount</span>
                <span className="font-mono font-medium text-slate-900">₹{totals.gross}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sundry Add / Less</span>
                <span className="font-mono font-medium text-slate-900">₹{totals.sundryDelta}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Round Off (+/-)</span>
                <span className="font-mono font-medium text-slate-900">₹{totals.roundOff}</span>
              </div>
            </div>

            <div className="rounded-xl bg-brand-50 border border-brand-200 px-4 py-3 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-brand-900">Net Amount</span>
              <span className="font-mono text-lg font-bold text-brand-700">₹{totals.net}</span>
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

      <QuickMasterModal
        kind={quickModalKind}
        existingCities={cities}
        onClose={() => setQuickModalKind(null)}
        onCreated={handleMasterCreated}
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
