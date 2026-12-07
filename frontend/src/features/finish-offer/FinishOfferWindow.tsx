import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DataTable, TableColumn } from '../../components/ui/DataTable';
import { ComboboxOption, EditableCombobox } from '../../components/ui/EditableCombobox';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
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

interface PartyOption {
  id: string;
  name: string;
  city: string | null;
  defaultTransportId: string | null;
  defaultAgentId: string | null;
}

interface SupplierOption {
  id: string;
  name: string;
  city: string | null;
  defaultSuppAgentId: string | null;
}

interface TransportOption {
  id: string;
  name: string;
  city: string | null;
}

interface BrokerOption {
  id: string;
  name: string;
  role: 'AGENT' | 'SUPP_AGENT' | 'SUB_AGENT' | 'SALESMAN';
  city: string | null;
}

interface ContextDefaults {
  transportId: string;
  transportName: string;
  agentId: string;
  agentName: string;
  subAgentId: string;
  subAgentName: string;
  despatch: string;
}

interface FinishOfferWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

const DEFAULT_TERMS = ['', '', '', ''];

const COLUMNS: TableColumn<FinishOfferRow>[] = [
  { key: 'sno', header: 'S.No', widthClass: 'w-12', readOnly: true, tabular: true },
  { key: 'itemName', header: 'Item Name', widthClass: 'min-w-[160px]', placeholder: 'Fabric / Quality' },
  { key: 'cut', header: 'Cut', widthClass: 'w-20', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'shadeDet', header: 'Shade Det.', widthClass: 'w-28', placeholder: 'Shade' },
  { key: 'pcs', header: 'Pcs', widthClass: 'w-20', align: 'right', tabular: true, placeholder: '0' },
  { key: 'quantity', header: 'Quantity', widthClass: 'w-24', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'qtyType', header: 'Qty Type', widthClass: 'w-24', options: ['MTR', 'PCS', 'KGS'] },
  { key: 'rate', header: 'Rate', widthClass: 'w-24', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'cancelQty', header: 'Cancel Qty', widthClass: 'w-24', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'remark', header: 'Remark', widthClass: 'min-w-[120px]' },
  { key: 'clear', header: 'Clear', widthClass: 'w-20', options: ['NO', 'YES'] },
];

const getLocalTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const createEmptyRow = (index: number): FinishOfferRow => ({
  id: `offer-row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
  sno: String(index),
  itemName: '',
  cut: '',
  shadeDet: '',
  pcs: '',
  quantity: '',
  qtyType: 'MTR',
  rate: '',
  cancelQty: '',
  remark: '',
  clear: 'NO',
});

export const FinishOfferWindow: React.FC<FinishOfferWindowProps> = ({
  onClose,
  onStatusToast,
}) => {
  const [parties, setParties] = useState<PartyOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [transports, setTransports] = useState<TransportOption[]>([]);
  const [brokers, setBrokers] = useState<BrokerOption[]>([]);
  const [cities, setCities] = useState<string[]>(['AHMDABAD']);
  const [defaults, setDefaults] = useState<ContextDefaults>({
    transportId: '',
    transportName: 'DEFAULT TRANSPORT',
    agentId: '',
    agentName: 'DEFAULT AGENT',
    subAgentId: '',
    subAgentName: 'DEFAULT AGENT',
    despatch: 'AHMDABAD',
  });

  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [quickModalKind, setQuickModalKind] = useState<MasterEntityKind | null>(null);
  const [isSavedOffersOpen, setIsSavedOffersOpen] = useState(false);

  const [form, setForm] = useState({
    entryNo: '1',
    offerNo: '',
    offerDate: getLocalTodayIso(),
    suppOfNo: '',
    agentOfNo: '',
    partyId: '',
    supplierId: '',
    suppAgentId: '',
    suppAgentName: '',
    transportId: '',
    transportName: 'DEFAULT TRANSPORT',
    despatch: 'AHMDABAD',
    agentId: '',
    agentName: 'DEFAULT AGENT',
    subAgentId: '',
    subAgentName: 'DEFAULT AGENT',
    salesManId: '',
    salesManName: '',
    remarks: '',
    caseId: '',
    shadeDetail: '',
  });

  const [terms, setTerms] = useState<string[]>(DEFAULT_TERMS);
  const [rows, setRows] = useState<FinishOfferRow[]>(() => [createEmptyRow(1)]);
  const [selectedRowId, setSelectedRowId] = useState<string>(rows[0].id);

  const applyNewEntryForm = useCallback(
    (
      nextEntryNo: number,
      offerDate: string,
      resolvedDefaults: ContextDefaults,
    ) => {
      const firstRow = createEmptyRow(1);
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
        suppAgentName: '',
        transportId: resolvedDefaults.transportId,
        transportName: resolvedDefaults.transportName,
        despatch: resolvedDefaults.despatch,
        agentId: resolvedDefaults.agentId,
        agentName: resolvedDefaults.agentName,
        subAgentId: resolvedDefaults.subAgentId,
        subAgentName: resolvedDefaults.subAgentName,
        salesManId: '',
        salesManName: '',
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
    async (resetForm: boolean) => {
      setIsLoadingContext(true);
      try {
        const res = await fetch('/api/masters/finish-offer-context');
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load Finish Offer masters.');
        }

        const loadedDefaults: ContextDefaults = {
          transportId: data.defaults?.transportId ?? '',
          transportName: data.defaults?.transportName ?? 'DEFAULT TRANSPORT',
          agentId: data.defaults?.agentId ?? '',
          agentName: data.defaults?.agentName ?? 'DEFAULT AGENT',
          subAgentId: data.defaults?.subAgentId ?? '',
          subAgentName: data.defaults?.subAgentName ?? 'DEFAULT AGENT',
          despatch: data.defaults?.despatch ?? 'AHMDABAD',
        };

        setParties(data.parties ?? []);
        setSuppliers(data.suppliers ?? []);
        setTransports(data.transports ?? []);
        setBrokers(data.brokers ?? []);
        setCities(
          Array.isArray(data.cities) && data.cities.length > 0
            ? data.cities
            : [loadedDefaults.despatch],
        );
        setDefaults(loadedDefaults);

        if (resetForm) {
          applyNewEntryForm(
            Number(data.nextEntryNo) || 1,
            data.serverDate || getLocalTodayIso(),
            loadedDefaults,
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
    void loadFinishOfferContext(true);
  }, [loadFinishOfferContext]);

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

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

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

  const handleCellChange = (rowId: string, key: keyof FinishOfferRow, value: string) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, [key]: value } : row)));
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
      suppAgentName: offer.suppAgent?.name ?? '',
      transportId: offer.transportId ?? '',
      transportName: offer.transport?.name ?? defaults.transportName,
      despatch: offer.despatch ?? defaults.despatch,
      agentId: offer.agentId ?? '',
      agentName: offer.agent?.name ?? defaults.agentName,
      subAgentId: offer.subAgentId ?? '',
      subAgentName: offer.subAgent?.name ?? defaults.subAgentName,
      salesManId: offer.salesManId ?? '',
      salesManName: offer.salesMan?.name ?? '',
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
        qtyType: item.qtyType || 'MTR',
        rate: String(item.rate),
        cancelQty: String(item.cancelQty),
        remark: item.remark ?? '',
        clear: item.isCleared ? 'YES' : 'NO',
      }));
      setRows(mappedRows);
      setSelectedRowId(mappedRows[0].id);
    } else {
      const empty = createEmptyRow(1);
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
          suppAgentName: form.suppAgentName,
          transportId: form.transportId || null,
          transportName: form.transportName,
          despatch: form.despatch,
          agentId: form.agentId || null,
          agentName: form.agentName,
          subAgentId: form.subAgentId || null,
          subAgentName: form.subAgentName,
          salesManId: form.salesManId || null,
          salesManName: form.salesManName,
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

      // Refresh masters & reset form for next sequential entry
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

    // New unsaved entry: refresh form cleanly for a new entry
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
      const next = createEmptyRow(rows.length + 1);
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
      className="h-9 w-9 rounded-lg border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 hover:border-brand-300 inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20"
    >
      <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
        add
      </span>
    </button>
  );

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

      {/* Header Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader
            title="Offer & Party Details"
            subtitle={
              editingOfferId
                ? `Editing saved Entry #${form.entryNo}`
                : 'Order references, customer & supplier'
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
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
              label="Party Name"
              value={form.partyId}
              onChange={handlePartyChange}
              optionItems={partySelectOptions}
              emptyOptionLabel="Select Party..."
              actionSlot={createPlusButton('party', 'Party')}
            />
            <FormField
              id="supplier-name"
              label="Supplier"
              value={form.supplierId}
              onChange={handleSupplierChange}
              optionItems={supplierSelectOptions}
              emptyOptionLabel="Select Supplier..."
              actionSlot={createPlusButton('supplier', 'Supplier')}
            />
            <EditableCombobox
              id="supp-agent"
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
          <CardHeader
            title="Dispatch & Agent Details"
            subtitle="Transport route, broker & shade instructions"
            icon="local_shipping"
          />
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <EditableCombobox
              id="transport"
              label="Transport"
              value={form.transportName}
              options={transportComboOptions}
              placeholder="Select or edit transport"
              onChange={(val, opt) =>
                setForm((prev) => ({
                  ...prev,
                  transportName: val,
                  transportId: opt ? opt.id : '',
                }))
              }
            />
            <FormField
              id="despatch"
              label="Despatch"
              value={form.despatch}
              onChange={updateField('despatch')}
              options={citySelectOptions}
            />
            <EditableCombobox
              id="agent"
              label="Agent"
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
              id="sub-agent"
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
              id="sales-man"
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
            />
          </div>
        </Card>
      </div>

      {/* Item Entry Table */}
      <Card>
        <CardHeader
          title="Offer Line Items"
          subtitle="Enter fabric quality, cut, shade, pieces, quantity & rate"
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
          columns={COLUMNS}
          rows={rows}
          selectedRowId={selectedRowId}
          onSelectRow={setSelectedRowId}
          onCellChange={handleCellChange}
          onDeleteRow={deleteRow}
        />
      </Card>

      {/* Terms & Conditions */}
      <Card>
        <CardHeader title="Terms & Conditions" subtitle="Printed remarks on offer slip" icon="gavel" />
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {terms.map((term, idx) => (
            <FormField
              key={idx}
              id={`term-${idx + 1}`}
              label={`Condition ${idx + 1}`}
              value={term}
              placeholder="REMARK NAME"
              onChange={(val) =>
                setTerms((prev) => prev.map((t, i) => (i === idx ? val : t)))
              }
            />
          ))}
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
