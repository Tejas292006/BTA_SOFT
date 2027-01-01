import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { F2FieldKind } from '../../config/navigation';
import { useF2Navigation } from '../../lib/f2Context';
import {
  CutOption,
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface CutMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

export const CUT_UNIT_OPTIONS = ['Mtr', 'Pcs', 'Kgs'];
export const CUT_TYPE_OPTIONS = ['Lump', 'Than', 'T/L', 'Fent', 'Pcs', 'Sample'];

const EMPTY_FORM = {
  name: '',
  categoryId: '',
  categoryName: '',
  unit: 'Mtr',
  cutType: 'Lump',
  orderNo: '0',
};

function normalizeOptionMatch(value: string, options: string[], fallback: string): string {
  const upper = value.trim().toUpperCase();
  return options.find((o) => o.toUpperCase() === upper) ?? fallback;
}

export const CutMasterWindow: React.FC<CutMasterWindowProps> = ({
  onClose,
  onStatusToast,
  onRecordSaved,
}) => {
  const [ctx, setCtx] = useState<WorkspaceContextData | null>(() => getCachedWorkspaceContext());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSavedOpen, setIsSavedOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const { openF2Master } = useF2Navigation();

  const openF2OnKey = (kind: F2FieldKind) => (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key !== 'F2' && e.code !== 'F2') return;
    e.preventDefault();
    e.stopPropagation();
    openF2Master({
      fieldKind: kind,
      returnFocusId: e.currentTarget.id || undefined,
      onSelectCreated: (rec) => {
        if (kind === 'category') {
          setForm((prev) => ({
            ...prev,
            categoryId: String(rec.id ?? prev.categoryId),
            categoryName: String(rec.name ?? prev.categoryName),
          }));
        } else if (kind === 'unit') {
          const code = String(rec.code ?? rec.name ?? '');
          if (code) setForm((prev) => ({ ...prev, unit: code }));
        }
        onStatusToast(`Saved ${kind} in Master and resumed Cut Master.`);
      },
    });
  };

  useEffect(() => {
    const unsub = subscribeWorkspaceContext(setCtx);
    void fetchWorkspaceContext(!getCachedWorkspaceContext()).catch(() => {});
    return unsub;
  }, []);

  const update = (key: keyof typeof form) => (val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const resetForm = () => {
    setEditingId(null);
    setErrorMsg(null);
    setForm({ ...EMPTY_FORM });
  };

  const categoryOptions = useMemo<SelectOptionItem[]>(() => {
    const list = (ctx?.categories ?? []).map((cat) => ({ value: cat.id, label: cat.name }));
    if (form.categoryName && !list.some((o) => o.value === form.categoryId)) {
      list.unshift({ value: form.categoryId || form.categoryName, label: form.categoryName });
    }
    return list;
  }, [ctx, form.categoryId, form.categoryName]);

  const handleCategoryChange = (val: string) => {
    const matched = ctx?.categories.find((c) => c.id === val || c.name === val);
    setForm((prev) => ({
      ...prev,
      categoryId: matched?.id ?? '',
      categoryName: matched?.name ?? val,
    }));
  };

  const savedRows = useMemo<MasterRecordRow[]>(
    () =>
      (ctx?.cuts ?? []).map((c) => ({
        id: c.id,
        title: c.name,
        badges: [
          c.categoryName ? `Category: ${c.categoryName}` : '',
          `Unit: ${c.unit}`,
          `Type: ${c.cutType}`,
          `Order No: ${c.orderNo}`,
        ],
        raw: c as unknown as Record<string, unknown>,
      })),
    [ctx],
  );

  const loadCut = (raw: Record<string, unknown>) => {
    const c = raw as unknown as CutOption;
    setEditingId(c.id);
    setErrorMsg(null);
    setForm({
      name: c.name ?? '',
      categoryId: c.categoryId ?? '',
      categoryName: c.categoryName ?? '',
      unit: normalizeOptionMatch(c.unit ?? '', CUT_UNIT_OPTIONS, 'Mtr'),
      cutType: normalizeOptionMatch(c.cutType ?? '', CUT_TYPE_OPTIONS, 'Lump'),
      orderNo: String(c.orderNo ?? 0),
    });
    onStatusToast(`Loaded Cut "${c.name}" for editing.`);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'Cut Name is compulsory.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.unit.trim()) {
      const msg = 'Unit is compulsory in Cut Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.cutType.trim()) {
      const msg = 'Cut Type is compulsory in Cut Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/cuts/${editingId}` : '/api/masters/cuts';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          categoryId: form.categoryId || null,
          categoryName: form.categoryName.trim() || null,
          unit: form.unit.trim(),
          cutType: form.cutType.trim(),
          orderNo: form.orderNo || 0,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Cut.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated Cut "${form.name.trim().toUpperCase()}" in database.`
          : `Saved Cut "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Cut.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('Cut Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/cuts/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete Cut.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted Cut "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete Cut.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      onClose();
    } else if (action === 'add' || action === 'new') {
      resetForm();
      onStatusToast('Ready for new Cut entry.');
    } else if (action === 'save') {
      void handleSave();
    } else if (action === 'delete') {
      void handleDelete();
    } else if (action === 'view' || action === 'modify') {
      setIsSavedOpen(true);
    }
  };

  return (
    <div className="h-full flex flex-col gap-2.5 min-h-0">
      {errorMsg && (
        <div className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      <Card className="flex-1 min-h-0 flex flex-col">
        <CardHeader
          title="Cut Information"
          subtitle="Fields marked with * (Cut Name, Unit, Cut Type) are compulsory"
          icon="content_cut"
          action={
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{savedRows.length} Saved</Badge>
              <Badge tone={editingId ? 'brand' : 'emerald'}>
                {editingId ? 'Editing Cut' : 'New Cut'}
              </Badge>
            </div>
          }
        />
        <div className="p-4 flex-1 min-h-0 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 max-w-5xl">
            <FormField
              id="cut-name"
              label="Cut Name *"
              value={form.name}
              onChange={update('name')}
              placeholder="e.g. 1.20 or LUMP"
              highlight
              className="sm:col-span-2"
            />
            <FormField
              id="cut-category"
              label="Category Master (F2)"
              value={form.categoryId || form.categoryName}
              onChange={handleCategoryChange}
              optionItems={categoryOptions}
              emptyOptionLabel="Select Category..."
              onKeyDown={openF2OnKey('category')}
              hintTitle="Press F2 to open Category Master"
              className="sm:col-span-2"
            />
            <FormField
              id="cut-unit"
              label="Unit (F2) *"
              value={form.unit}
              onChange={update('unit')}
              options={CUT_UNIT_OPTIONS}
              emptyOptionLabel="Select Unit..."
              onKeyDown={openF2OnKey('unit')}
              hintTitle="Press F2 to open Unit Master"
            />
            <FormField
              id="cut-type"
              label="Cut Type *"
              value={form.cutType}
              onChange={update('cutType')}
              options={CUT_TYPE_OPTIONS}
              emptyOptionLabel="Select Cut Type..."
            />
            <FormField
              id="cut-order"
              label="Order No"
              type="number"
              value={form.orderNo}
              onChange={update('orderNo')}
              tabular
            />
          </div>
        </div>
      </Card>

      <WorkspaceActionBar
        entryLabel={editingId ? `Cut: ${form.name}` : 'Cut Master'}
        hints={['New Entry', 'View/Modify Saved', 'Compulsory: Cut Name, Unit, Cut Type', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved Cut Master Records"
        subtitle="Load a cut to modify or delete from database"
        icon="content_cut"
        records={savedRows}
        endpoint="/api/masters/cuts"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadCut}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted Cut "${label}" from database.`);
        }}
      />
    </div>
  );
};
