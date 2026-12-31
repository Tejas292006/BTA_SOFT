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
  applyCreatedMasterToCache,
  BrokerOption,
  CutOption,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  getLocalTodayIso,
  ItemOption,
  NarrationOption,
  PartyOption,
  subscribeWorkspaceContext,
  SupplierOption,
  toPartyOptionFromRecord,
  toSupplierOptionFromRecord,
  TransportOption,
  UnitOption,
  updateCachedEntryNumbers,
  WorkspaceDefaults,
} from '../../lib/workspaceStore';
import { CreatedMasterRecord, MasterEntityKind, QuickMasterModal } from './QuickMasterModal';
import { SavedOfferDto, SavedOffersModal } from './SavedOffersModal';

interface FinishOfferRow {
  id: string;
  sno: string;
  itemName: string;
  categoryName: string;
  cut: string;
  shadeDet: string;
  pcs: string;
  quantity: string;
  qtyType: string;
  kgs: string;
  rate: string;
  rateOn: string;
  amount: string;
  remark: string;
}

interface FinishOfferWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

const DEFAULT_TERMS = ['', '', '', ''];

const QTY_TYPE_OPTIONS: SelectOptionItem[] = [
  { value: 'PCS', label: 'Pcs' },
  { value: 'KG', label: 'Kg' },
  { value: 'METER', label: 'Meter' },
  { value: 'BALE', label: 'Bale' },
  { value: 'BEAM', label: 'Beam' },
];

const createEmptyRow = (index: number, _defaultUnit = 'METER'): FinishOfferRow => ({
  id: `offer-row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
  sno: String(index),
  itemName: '',
  categoryName: '',
  cut: '',
  shadeDet: '',
  pcs: '',
  quantity: '',
  qtyType: 'METER',
  kgs: '',
  rate: '',
  rateOn: 'METER',
  amount: '',
  remark: '',
});

export const FinishOfferWindow: React.FC<FinishOfferWindowProps> = ({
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
  const [narrationsMaster, setNarrationsMaster] = useState<NarrationOption[]>(
    () => initialCache?.narrations ?? [],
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

  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(!initialCache);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [quickModalKind, setQuickModalKind] = useState<MasterEntityKind | null>(null);
  const [isSavedOffersOpen, setIsSavedOffersOpen] = useState(false);
  const { openF2Master } = useF2Navigation();

  const applyF2Selection = (
    kind: F2FieldKind,
    rec: Record<string, unknown>,
    rowId?: string,
    termIdx?: number,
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
      case 'item':
        if (rowId) {
          setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, itemName: name } : r)));
        }
        break;
      case 'cut':
        if (rowId) {
          setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, cut: name } : r)));
        }
        break;
      case 'unit':
        if (rowId) {
          const code = String(rec.code ?? name);
          setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, rateOn: code } : r)));
        }
        break;
      case 'narration':
        if (termIdx !== undefined) {
          const text = String(rec.body ?? rec.title ?? '');
          setTerms((prev) => prev.map((t, i) => (i === termIdx ? text : t)));
        }
        break;
      default:
        break;
    }
    onStatusToast(`Saved ${kind} in Master and resumed Finish Offer.`);
  };

  const openF2OnKey = (kind: F2FieldKind, rowId?: string, termIdx?: number) =>
    (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (e.key === 'F2') {
        e.preventDefault();
        openF2Master({
          fieldKind: kind,
          returnFocusId: e.currentTarget.id || undefined,
          onSelectCreated: (rec) => applyF2Selection(kind, rec, rowId, termIdx),
        });
      }
    };

  const [form, setForm] = useState(() => ({
    entryNo: String(initialCache?.nextOfferEntryNo ?? 1),
    offerNo: String(initialCache?.nextOfferEntryNo ?? 1),
    offerDate: initialCache?.serverDate ?? getLocalTodayIso(),
    suppOfNo: '',
    agentOfNo: '',
    partyId: '',
    supplierId: '',
    suppAgentId: '',
    transportId: initialCache?.defaults.transportId ?? '',
    despatch: initialCache?.defaults.despatch ?? '',
    agentId: initialCache?.defaults.agentId ?? '',
    subAgentId: initialCache?.defaults.subAgentId ?? '',
    salesManId: '',
    remarks: '',
    caseId: '',
    shadeDetail: '',
  }));

  const [terms, setTerms] = useState<string[]>(DEFAULT_TERMS);
  const [rows, setRows] = useState<FinishOfferRow[]>(() => [
    createEmptyRow(1, initialCache?.defaults.unitCode ?? ''),
  ]);
  const [selectedRowId, setSelectedRowId] = useState<string>(rows[0].id);

  const applyNewEntryForm = useCallback(
    (
      nextEntryNo: number,
      offerDate: string,
      resolvedDefaults: WorkspaceDefaults,
    ) => {
      const firstRow = createEmptyRow(1, resolvedDefaults.unitCode);
      setEditingOfferId(null);
      setErrorMessage(null);
      setForm({
        entryNo: String(nextEntryNo),
        offerNo: String(nextEntryNo),
        offerDate,
        suppOfNo: '',
        agentOfNo: '',
        partyId: '',
        supplierId: '',
        suppAgentId: '',
        transportId: resolvedDefaults.transportId,
        despatch: resolvedDefaults.despatch,
        agentId: resolvedDefaults.agentId,
        subAgentId: resolvedDefaults.subAgentId,
        salesManId: '',
        remarks: '',
        caseId: '',
        shadeDetail: '',
      });
      setTerms([...DEFAULT_TERMS]);
      setRows([firstRow]);
      setSelectedRowId(firstRow.id);
    },
    [],
  );

  const loadFinishOfferContext = useCallback(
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
        setNarrationsMaster(data.narrations);
        setCities(data.cities);
        setDefaults(data.defaults);

        if (resetForm) {
          applyNewEntryForm(data.nextOfferEntryNo, data.serverDate, data.defaults);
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
    void loadFinishOfferContext(true, !getCachedWorkspaceContext());
  }, [loadFinishOfferContext]);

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
        setNarrationsMaster(data.narrations);
        setCities(data.cities);
        setDefaults(data.defaults);
      }),
    [],
  );

  const totals = useMemo(() => {
    const totalPcs = rows.reduce((sum, r) => sum + (parseFloat(r.pcs) || 0), 0);
    const totalQty = rows.reduce((sum, r) => sum + (parseFloat(r.quantity) || 0), 0);
    return {
      pcs: totalPcs.toFixed(2),
      qty: totalQty.toFixed(2),
    };
  }, [rows]);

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
    for (const r of rows) {
      if (r.itemName && !map.has(r.itemName)) {
        map.set(r.itemName, { value: r.itemName, label: r.itemName });
      }
    }
    return Array.from(map.values());
  }, [itemsMaster, selectedSupplierName, rows]);

  const unitSelectOptions = useMemo<SelectOptionItem[]>(() => {
    void unitsMaster;
    return RATE_ON_OPTIONS;
  }, [unitsMaster]);

  const qtyTypeSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const map = new Map<string, SelectOptionItem>();
    for (const opt of QTY_TYPE_OPTIONS) {
      map.set(opt.value, opt);
    }
    for (const r of rows) {
      if (r.qtyType && !map.has(r.qtyType.toUpperCase())) {
        map.set(r.qtyType.toUpperCase(), { value: r.qtyType, label: r.qtyType });
      }
    }
    return Array.from(map.values());
  }, [rows]);

  const narrationSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const filtered = narrationsMaster.filter(
      (n) => !n.moduleHint || n.moduleHint === 'FINISH_OFFER' || n.moduleHint === 'ALL',
    );
    return filtered.map((n) => ({ value: n.body, label: n.title }));
  }, [narrationsMaster]);

  const columns = useMemo<TableColumn<FinishOfferRow>[]>(
    () => [
      { key: 'sno', header: '#', widthClass: 'w-[3%]', readOnly: true, tabular: true },
      {
        key: 'itemName',
        header: 'Item Name',
        widthClass: 'w-[21%]',
        optionItems: itemSelectOptions,
        emptyOptionLabel: selectedSupplierName ? 'Item...' : 'Supplier',
      },
      { key: 'categoryName', header: 'Category', widthClass: 'w-[10%]', readOnly: true },
      {
        key: 'cut',
        header: 'Cut',
        widthClass: 'w-[10%]',
        emptyOptionLabel: 'Cut...',
        getOptionItems: (row) => {
          const filtered = filterCutsByCategory(cutsMaster, row.categoryName);
          const list = filtered.map((c) => ({ value: c.name, label: c.name }));
          if (row.cut && !list.some((o) => o.value === row.cut)) {
            list.unshift({ value: row.cut, label: row.cut });
          }
          return list;
        },
      },
      { key: 'shadeDet', header: 'Shade', widthClass: 'w-[9%]', placeholder: 'Shade' },
      { key: 'pcs', header: 'Pcs', widthClass: 'w-[6%]', align: 'right', tabular: true, placeholder: '0' },
      { key: 'quantity', header: 'Qty', widthClass: 'w-[8%]', align: 'right', tabular: true, placeholder: '0.00' },
      {
        key: 'qtyType',
        header: 'Qty Type',
        widthClass: 'w-[8.5%]',
        optionItems: qtyTypeSelectOptions,
        emptyOptionLabel: 'Type',
      },
      { key: 'rate', header: 'Rate', widthClass: 'w-[7.5%]', align: 'right', tabular: true, placeholder: '0.00' },
      {
        key: 'rateOn',
        header: 'Rate On',
        widthClass: 'w-[8%]',
        optionItems: unitSelectOptions,
        emptyOptionLabel: 'Unit',
      },
      { key: 'remark', header: 'Remark', widthClass: 'w-[9%]', placeholder: 'Note' },
    ],
    [itemSelectOptions, unitSelectOptions, qtyTypeSelectOptions, cutsMaster, selectedSupplierName],
  );

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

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

  const handleMasterCreated = (kind: MasterEntityKind, record: CreatedMasterRecord) => {
    applyCreatedMasterToCache(kind, record);
    const cityUpper = record.city ? record.city.toUpperCase() : null;
    if (cityUpper) {
      setCities((prev) =>
        prev.includes(cityUpper) ? prev : [...prev, cityUpper].sort((a, b) => a.localeCompare(b)),
      );
    }

    if (kind === 'party') {
      const newParty = toPartyOptionFromRecord(record);
      setParties((prev) => [...prev, newParty].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((prev) => ({
        ...prev,
        partyId: record.id,
        despatch: cityUpper ?? prev.despatch,
        transportId: record.defaultTransportId ?? prev.transportId,
        agentId: record.defaultAgentId ?? prev.agentId,
      }));
      onStatusToast(`Party "${record.name}" created and selected.`);
    } else {
      const newSupplier = toSupplierOptionFromRecord(record);
      setSuppliers((prev) => [...prev, newSupplier].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((prev) => ({
        ...prev,
        supplierId: record.id,
        suppAgentId: record.defaultSuppAgentId ?? prev.suppAgentId,
      }));
      onStatusToast(`Supplier "${record.name}" created and selected.`);
    }
  };

  const handleCellChange = (rowId: string, key: keyof FinishOfferRow, value: string) => {
    setRows((prev) =>
      prev.map((row) => {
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
              updated.rateOn = matched.defaultRateOn;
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
            updated.quantity = calcMeters;
          }
        }
        if (key === 'qtyType' && ['METER', 'PCS', 'KG'].includes(value.toUpperCase())) {
          updated.rateOn = value.toUpperCase();
        }
        if (
          key === 'itemName' ||
          key === 'cut' ||
          key === 'pcs' ||
          key === 'quantity' ||
          key === 'qtyType' ||
          key === 'rateOn' ||
          key === 'rate'
        ) {
          const rate = parseFloat(updated.rate) || 0;
          const pcs = parseFloat(updated.pcs) || 0;
          const qty = parseFloat(updated.quantity) || 0;
          updated.amount =
            rate > 0 ? computeAmountByRateOn(updated.rateOn, rate, pcs, qty, qty).toFixed(2) : '';
        }
        return updated;
      }),
    );
  };

  const deleteRow = (rowId: string) => {
    if (rows.length <= 1) return;
    const remaining = rows
      .filter((r) => r.id !== rowId)
      .map((r, i) => ({ ...r, sno: String(i + 1) }));
    setRows(remaining);
    setSelectedRowId(remaining[0].id);
  };

  const handleLoadSavedOffer = (offer: SavedOfferDto) => {
    setEditingOfferId(offer.id);
    setErrorMessage(null);
    setForm({
      entryNo: String(offer.entryNo),
      offerNo: offer.offerNo ?? '',
      offerDate: offer.offerDate.slice(0, 10),
      suppOfNo: offer.suppOfferNo ?? '',
      agentOfNo: offer.agentOfferNo ?? '',
      partyId: offer.partyId,
      supplierId: offer.supplierId,
      suppAgentId: offer.suppAgentId ?? '',
      transportId: offer.transportId ?? '',
      despatch: offer.despatch ?? '',
      agentId: offer.agentId ?? '',
      subAgentId: offer.subAgentId ?? '',
      salesManId: offer.salesManId ?? '',
      remarks: offer.remarks ?? '',
      caseId: offer.caseIdNo ?? '',
      shadeDetail: offer.shadeDetail ?? '',
    });

    if (offer.items.length > 0) {
      const mappedRows: FinishOfferRow[] = offer.items.map((item, idx) => {
        const itObj = item as typeof item & {
          categoryName?: string | null;
          cutName?: string | null;
          kgs?: string | number | null;
          rateOn?: string | null;
          amount?: string | number | null;
        };
        const pcs = String(item.pcs ?? '');
        const quantity = String(item.quantity ?? '');
        const kgs = String(itObj.kgs ?? '0');
        const qtyType = item.qtyType || defaults.unitCode || 'METER';
        const rateOn = itObj.rateOn || qtyType;
        const rate = String(item.rate ?? '');
        const amount =
          itObj.amount !== undefined && itObj.amount !== null
            ? String(itObj.amount)
            : computeAmountByRateOn(
                rateOn,
                parseFloat(rate) || 0,
                parseFloat(pcs) || 0,
                parseFloat(quantity) || 0,
                parseFloat(kgs) || 0,
              ).toFixed(2);
        return {
          id: item.id || `loaded-row-${idx}`,
          sno: String(item.sno),
          itemName: item.itemName,
          categoryName: itObj.categoryName ?? '',
          cut: itObj.cutName ?? (item.cut !== null && item.cut !== undefined ? String(item.cut) : ''),
          shadeDet: item.shadeDet ?? '',
          pcs,
          quantity,
          qtyType,
          kgs,
          rate,
          rateOn,
          amount,
          remark: item.remark ?? '',
        };
      });
      setRows(mappedRows);
      setSelectedRowId(mappedRows[0].id);
    } else {
      const empty = createEmptyRow(1, defaults.unitCode);
      setRows([empty]);
      setSelectedRowId(empty.id);
    }

    const loadedTerms = [...DEFAULT_TERMS];
    offer.terms.forEach((t, idx) => {
      if (idx < 4) loadedTerms[idx] = t.remarkText;
    });
    setTerms(loadedTerms);

    onStatusToast(`Loaded Finish Offer #${offer.entryNo} for editing.`);
  };

  const handleSaveEntry = async () => {
    if (!form.partyId) {
      const msg = 'Party Name is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.supplierId) {
      const msg = 'Supplier Name is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.transportId) {
      const msg = 'Transport is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.despatch.trim()) {
      const msg = 'Despatch is compulsory.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }

    const filledRows = rows.filter(
      (r) =>
        r.itemName.trim() ||
        r.cut.trim() ||
        r.quantity.trim() ||
        r.rate.trim() ||
        r.pcs.trim(),
    );
    if (filledRows.length === 0) {
      const msg = 'At least one Order line item is required.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }
    for (let i = 0; i < filledRows.length; i += 1) {
      const r = filledRows[i];
      const rowLabel = `Row #${i + 1}`;
      if (!r.itemName.trim()) {
        const msg = `${rowLabel}: Item Name is compulsory.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        return;
      }
      if (!r.cut.trim()) {
        const msg = `${rowLabel}: Cut is compulsory.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        return;
      }
      if (!(parseFloat(r.quantity) > 0)) {
        const msg = `${rowLabel}: Quantity must be greater than 0.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        return;
      }
      if (!r.qtyType.trim()) {
        const msg = `${rowLabel}: Quantity Type is compulsory.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        return;
      }
      if (!(parseFloat(r.rate) > 0)) {
        const msg = `${rowLabel}: Rate must be greater than 0.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        return;
      }
      if (!r.rateOn.trim()) {
        const msg = `${rowLabel}: Rate On is compulsory.`;
        setErrorMessage(msg);
        onStatusToast(msg);
        return;
      }
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const isEditing = Boolean(editingOfferId);
      const url = isEditing ? `/api/finish-offers/${editingOfferId}` : '/api/finish-offers';
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offerNo: form.offerNo,
          offerDate: form.offerDate,
          suppOfferNo: form.suppOfNo,
          agentOfferNo: form.agentOfNo,
          partyId: form.partyId,
          supplierId: form.supplierId,
          suppAgentId: form.suppAgentId || null,
          transportId: form.transportId || null,
          despatch: form.despatch || null,
          agentId: form.agentId || null,
          subAgentId: form.subAgentId || null,
          salesManId: form.salesManId || null,
          caseIdNo: form.caseId,
          shadeDetail: form.shadeDetail,
          remarks: form.remarks,
          items: rows.map((r) => ({
            ...r,
            cutName: r.cut,
            qtyType: r.qtyType || r.rateOn,
            rateOn: r.rateOn || r.qtyType,
          })),
          terms,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to save Finish Offer.');
      }

      const savedEntryNo = payload.item?.entryNo ?? form.entryNo;
      onStatusToast(
        isEditing
          ? `Updated Finish Offer #${savedEntryNo} in database. Ready for new entry.`
          : `Saved Finish Offer #${savedEntryNo} to database. Ready for new entry.`,
      );

      await loadFinishOfferContext(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Finish Offer.';
      setErrorMessage(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (editingOfferId) {
      setIsSaving(true);
      setErrorMessage(null);
      try {
        const res = await fetch(`/api/finish-offers/${editingOfferId}`, { method: 'DELETE' });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.error || 'Failed to delete Finish Offer.');
        }
        onStatusToast(`Deleted Finish Offer #${form.entryNo}. Refreshed for new entry.`);
        await loadFinishOfferContext(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete Finish Offer.';
        setErrorMessage(msg);
        onStatusToast(msg);
      } finally {
        setIsSaving(false);
      }
      return;
    }

    await loadFinishOfferContext(true);
    onStatusToast('Finish Offer refreshed for new entry.');
  };

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      applyNewEntryForm(Number(form.entryNo) || 1, getLocalTodayIso(), defaults);
      onClose();
      return;
    }
    if (action === 'add') {
      const next = createEmptyRow(rows.length + 1, defaults.unitCode);
      setRows((prev) => [...prev, next]);
      setSelectedRowId(next.id);
      onStatusToast(`Added Finish Offer row #${rows.length + 1}.`);
      return;
    }
    if (action === 'new') {
      void loadFinishOfferContext(true);
      onStatusToast('Refreshed Finish Offer for new entry.');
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
      setIsSavedOffersOpen(true);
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
      className="h-7 w-7 rounded border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 hover:border-brand-300 inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20"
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

      {/* Header Forms */}
      <div className="shrink-0 grid grid-cols-1 xl:grid-cols-2 gap-2">
        <Card>
          <CardHeader
            title="Offer & Party Details"
            subtitle={
              editingOfferId
                ? `Editing saved Entry #${form.entryNo}`
                : 'All dropdowns strictly loaded from database masters'
            }
            icon="assignment"
            action={
              <div className="flex items-center gap-2">
                {isLoadingContext && <Badge tone="neutral">Syncing...</Badge>}
                <Badge tone={editingOfferId ? 'brand' : 'amber'}>
                  {editingOfferId ? `Editing #${form.entryNo}` : `Entry #${form.entryNo}`}
                </Badge>
              </div>
            }
          />
          <div className="p-1.5 grid grid-cols-2 lg:grid-cols-4 gap-1">
            <FormField
              id="entry-no"
              label="Entry No."
              value={form.entryNo}
              onChange={updateField('entryNo')}
              highlight
              tabular
              readOnly
            />
            <FormField
              id="offer-date"
              label="Date"
              type="date"
              value={form.offerDate}
              onChange={updateField('offerDate')}
              tabular
            />
            <FormField
              id="offer-no"
              label="Offer No."
              value={form.offerNo}
              onChange={updateField('offerNo')}
              placeholder="Auto / Manual"
            />
            <FormField
              id="supp-of-no"
              label="Supp. Of. No."
              value={form.suppOfNo}
              onChange={updateField('suppOfNo')}
            />
            <FormField
              id="agent-of-no"
              label="Agent Of. No."
              value={form.agentOfNo}
              onChange={updateField('agentOfNo')}
            />
            <FormField
              id="party-name"
              label="Party Name (F2) *"
              value={form.partyId}
              onChange={handlePartyChange}
              optionItems={partySelectOptions}
              emptyOptionLabel="Select Party..."
              actionSlot={createPlusButton('party', 'Party')}
              onKeyDown={openF2OnKey('party')}
              hintTitle="Press F2 to open Party Master"
              className="sm:col-span-2"
            />
            <FormField
              id="supplier-name"
              label="Supplier (F2) *"
              value={form.supplierId}
              onChange={handleSupplierChange}
              optionItems={supplierSelectOptions}
              emptyOptionLabel="Select Supplier..."
              actionSlot={createPlusButton('supplier', 'Supplier')}
              onKeyDown={openF2OnKey('supplier')}
              hintTitle="Press F2 to open Supplier Master"
              className="sm:col-span-2"
            />
            <FormField
              id="supp-agent"
              label="Supp Agent (F2)"
              value={form.suppAgentId}
              onChange={updateField('suppAgentId')}
              optionItems={suppAgentSelectOptions}
              emptyOptionLabel="Select Supp Agent..."
              onKeyDown={openF2OnKey('suppAgent')}
              hintTitle="Press F2 to open Agent Master"
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Dispatch & Agent Details"
            subtitle="Transport route, broker & shade instructions"
            icon="local_shipping"
          />
          <div className="p-1.5 grid grid-cols-2 lg:grid-cols-4 gap-1">
            <FormField
              id="transport"
              label="Transport (F2) *"
              value={form.transportId}
              onChange={updateField('transportId')}
              optionItems={transportSelectOptions}
              emptyOptionLabel="Select Transport..."
              onKeyDown={openF2OnKey('transport')}
              hintTitle="Press F2 to open Transport Master"
              className="sm:col-span-2"
            />
            <FormField
              id="despatch"
              label="Despatch (F2) *"
              value={form.despatch}
              onChange={updateField('despatch')}
              options={citySelectOptions}
              emptyOptionLabel="Select City..."
              onKeyDown={openF2OnKey('city')}
              hintTitle="Press F2 to open City Master"
            />
            <FormField
              id="sub-agent"
              label="Sub Agent (F2)"
              value={form.subAgentId}
              onChange={updateField('subAgentId')}
              optionItems={subAgentSelectOptions}
              emptyOptionLabel="Select Sub Agent..."
              onKeyDown={openF2OnKey('subAgent')}
              hintTitle="Press F2 to open Agent Master"
            />
            <FormField
              id="case-id"
              label="Case ID No"
              value={form.caseId}
              onChange={updateField('caseId')}
            />
            <FormField
              id="shade-detail"
              label="Shade Detail"
              value={form.shadeDetail}
              onChange={updateField('shadeDetail')}
            />
            <FormField
              id="remarks"
              label="Remarks"
              value={form.remarks}
              onChange={updateField('remarks')}
              className="sm:col-span-2 lg:col-span-4"
            />
          </div>
        </Card>
      </div>

      {/* Item Entry Table */}
      <Card className="flex-1 min-h-[160px] flex flex-col overflow-hidden">
        <CardHeader
          title="Offer Line Items"
          icon="table_rows"
          action={
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-3 text-xs">
                <span className="text-slate-500">
                  Pcs: <strong className="font-mono text-slate-900">{totals.pcs}</strong>
                </span>
                <span className="text-slate-500">
                  Qty: <strong className="font-mono text-slate-900">{totals.qty}</strong>
                </span>
              </div>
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
            if (e.key !== 'F2') return;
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
            } else if (key === 'qtyType') {
              e.preventDefault();
              openF2Master({
                fieldKind: 'unit',
                returnFocusId: cellId,
                onSelectCreated: (rec) => {
                  const code = String(rec.code ?? rec.name ?? '');
                  if (code) {
                    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, qtyType: code } : r)));
                  }
                  onStatusToast('Saved unit in Master and resumed Finish Offer.');
                },
              });
            } else if (key === 'rateOn') {
              e.preventDefault();
              openF2Master({
                fieldKind: 'unit',
                returnFocusId: cellId,
                onSelectCreated: (rec) => applyF2Selection('unit', rec, rowId),
              });
            }
          }}
          onDeleteRow={deleteRow}
        />
      </Card>

      {/* Terms & Conditions */}
      <Card className="shrink-0">
        <CardHeader
          title="Terms & Conditions"
          subtitle="Select saved remarks from Terms & Narration Master"
          icon="gavel"
        />
        <div className="p-2 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-1.5">
          {terms.map((term, idx) => {
            const opts =
              term && !narrationSelectOptions.some((o) => o.value === term)
                ? [{ value: term, label: term }, ...narrationSelectOptions]
                : narrationSelectOptions;
            return (
              <FormField
                key={idx}
                id={`term-${idx + 1}`}
                label={`Condition ${idx + 1} (F2)`}
                value={term}
                optionItems={opts}
                emptyOptionLabel="Select Term / Condition..."
                onChange={(val) =>
                  setTerms((prev) => prev.map((t, i) => (i === idx ? val : t)))
                }
                onKeyDown={openF2OnKey('narration', undefined, idx)}
                hintTitle="Press F2 to quick-add Term / Narration"
              />
            );
          })}
        </div>
      </Card>

      <WorkspaceActionBar
        entryLabel={`Finish Offer #${form.entryNo}`}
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

      <SavedOffersModal
        isOpen={isSavedOffersOpen}
        onClose={() => setIsSavedOffersOpen(false)}
        onSelectOffer={handleLoadSavedOffer}
        onDeletedOffer={(nextEntryNo, deletedEntryNo) => {
          onStatusToast(`Deleted Finish Offer #${deletedEntryNo}.`);
          updateCachedEntryNumbers({ nextOfferEntryNo: nextEntryNo });
          if (editingOfferId) {
            void loadFinishOfferContext(true);
          } else {
            setForm((prev) => ({ ...prev, entryNo: String(nextEntryNo) }));
          }
        }}
      />
    </div>
  );
};
