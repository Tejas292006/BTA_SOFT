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
  BrokerOption,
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
  cut: string;
  shadeDet: string;
  pcs: string;
  quantity: string;
  qtyType: string;
  rate: string;
  cancelQty: string;
  remark: string;
  clear: string;
}

interface FinishOfferWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

const DEFAULT_TERMS = ['', '', '', ''];

const createEmptyRow = (index: number, defaultUnit = ''): FinishOfferRow => ({
  id: `offer-row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
  sno: String(index),
  itemName: '',
  cut: '',
  shadeDet: '',
  pcs: '',
  quantity: '',
  qtyType: defaultUnit,
  rate: '',
  cancelQty: '',
  remark: '',
  clear: 'NO',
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
          setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, qtyType: code } : r)));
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
    offerNo: '',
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
        offerNo: '',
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

  const agentSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      brokers
        .filter((b) => b.role === 'AGENT')
        .map((b) => ({ value: b.id, label: b.city ? `${b.name} (${b.city})` : b.name })),
    [brokers],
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

  const salesManSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      brokers
        .filter((b) => b.role === 'SALESMAN')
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

  const itemSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const map = new Map<string, SelectOptionItem>();
    for (const it of itemsMaster) {
      map.set(it.name, { value: it.name, label: it.name });
    }
    for (const r of rows) {
      if (r.itemName && !map.has(r.itemName)) {
        map.set(r.itemName, { value: r.itemName, label: r.itemName });
      }
    }
    return Array.from(map.values());
  }, [itemsMaster, rows]);

  const unitSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const map = new Map<string, SelectOptionItem>();
    for (const u of unitsMaster) {
      map.set(u.code, { value: u.code, label: `${u.code} (${u.name})` });
    }
    for (const r of rows) {
      if (r.qtyType && !map.has(r.qtyType)) {
        map.set(r.qtyType, { value: r.qtyType, label: r.qtyType });
      }
    }
    return Array.from(map.values());
  }, [unitsMaster, rows]);

  const narrationSelectOptions = useMemo<SelectOptionItem[]>(() => {
    const filtered = narrationsMaster.filter(
      (n) => !n.moduleHint || n.moduleHint === 'FINISH_OFFER' || n.moduleHint === 'ALL',
    );
    return filtered.map((n) => ({ value: n.body, label: n.title }));
  }, [narrationsMaster]);

  const columns = useMemo<TableColumn<FinishOfferRow>[]>(
    () => [
      { key: 'sno', header: 'S.No', widthClass: 'w-12', readOnly: true, tabular: true },
      {
        key: 'itemName',
        header: 'Item Name',
        widthClass: 'min-w-[200px]',
        optionItems: itemSelectOptions,
        emptyOptionLabel: 'Select Item...',
      },
      { key: 'cut', header: 'Cut', widthClass: 'w-24', align: 'right', tabular: true, placeholder: '0.00' },
      { key: 'shadeDet', header: 'Shade Det.', widthClass: 'w-32', placeholder: 'Shade' },
      { key: 'pcs', header: 'Pcs', widthClass: 'w-20', align: 'right', tabular: true, placeholder: '0' },
      { key: 'quantity', header: 'Quantity', widthClass: 'w-24', align: 'right', tabular: true, placeholder: '0.00' },
      {
        key: 'qtyType',
        header: 'Qty Type',
        widthClass: 'w-32',
        optionItems: unitSelectOptions,
        emptyOptionLabel: 'Unit...',
      },
      { key: 'rate', header: 'Rate', widthClass: 'w-24', align: 'right', tabular: true, placeholder: '0.00' },
      { key: 'cancelQty', header: 'Cancel Qty', widthClass: 'w-24', align: 'right', tabular: true, placeholder: '0.00' },
      { key: 'remark', header: 'Remark', widthClass: 'min-w-[120px]' },
      { key: 'clear', header: 'Clear', widthClass: 'w-20', options: ['NO', 'YES'] },
    ],
    [itemSelectOptions, unitSelectOptions],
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
            if (matched.defaultCut !== null && !updated.cut) {
              updated.cut = String(matched.defaultCut);
            }
            if (matched.defaultRate > 0 && !updated.rate) {
              updated.rate = String(matched.defaultRate);
            }
            if (
              matched.defaultRateOn &&
              unitsMaster.some((u) => u.code === matched.defaultRateOn)
            ) {
              updated.qtyType = matched.defaultRateOn;
            }
          }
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
      const mappedRows: FinishOfferRow[] = offer.items.map((item, idx) => ({
        id: item.id || `loaded-row-${idx}`,
        sno: String(item.sno),
        itemName: item.itemName,
        cut: item.cut !== null && item.cut !== undefined ? String(item.cut) : '',
        shadeDet: item.shadeDet ?? '',
        pcs: String(item.pcs),
        quantity: String(item.quantity),
        qtyType: item.qtyType || defaults.unitCode,
        rate: String(item.rate),
        cancelQty: String(item.cancelQty),
        remark: item.remark ?? '',
        clear: item.isCleared ? 'YES' : 'NO',
      }));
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
      const msg = 'Please select a Party Name before saving.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.supplierId) {
      const msg = 'Please select a Supplier before saving.';
      setErrorMessage(msg);
      onStatusToast(msg);
      return;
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
          items: rows,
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
      className="h-[34px] w-[34px] rounded-md border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 hover:border-brand-300 inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20"
    >
      <span className="material-symbols-rounded text-[16px]" aria-hidden="true">
        add
      </span>
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      {errorMessage && (
        <div className="shrink-0 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-3">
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
      <div className="shrink-0 grid grid-cols-1 xl:grid-cols-2 gap-2.5">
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
          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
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
              label="Party Name (F2)"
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
              label="Supplier (F2)"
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
          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <FormField
              id="transport"
              label="Transport (F2)"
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
              label="Despatch (F2)"
              value={form.despatch}
              onChange={updateField('despatch')}
              options={citySelectOptions}
              emptyOptionLabel="Select City..."
              onKeyDown={openF2OnKey('city')}
              hintTitle="Press F2 to open City Master"
            />
            <FormField
              id="agent"
              label="Agent (F2)"
              value={form.agentId}
              onChange={updateField('agentId')}
              optionItems={agentSelectOptions}
              emptyOptionLabel="Select Agent..."
              onKeyDown={openF2OnKey('agent')}
              hintTitle="Press F2 to open Agent Master"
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
              id="sales-man"
              label="Sales Man (F2)"
              value={form.salesManId}
              onChange={updateField('salesManId')}
              optionItems={salesManSelectOptions}
              emptyOptionLabel="Select Sales Man..."
              onKeyDown={openF2OnKey('salesMan')}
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
      <Card className="min-h-[260px] flex flex-col">
        <CardHeader
          title="Offer Line Items"
          subtitle="Items and Units strictly loaded from Item Master & Unit Master"
          icon="table_rows"
          action={
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-3 text-xs">
                <span className="text-slate-500">
                  Total Pcs: <strong className="font-mono text-slate-900">{totals.pcs}</strong>
                </span>
                <span className="text-slate-500">
                  Total Qty: <strong className="font-mono text-slate-900">{totals.qty}</strong>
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
        <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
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
