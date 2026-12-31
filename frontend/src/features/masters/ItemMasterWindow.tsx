import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { FormField, SelectOptionItem } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';
import { F2FieldKind } from '../../config/navigation';
import { useF2Navigation } from '../../lib/f2Context';
import {
  fetchWorkspaceContext,
  getCachedWorkspaceContext,
  ItemOption,
  subscribeWorkspaceContext,
  WorkspaceContextData,
} from '../../lib/workspaceStore';
import { MasterRecordRow, SavedMasterRecordsModal } from './SavedMasterRecordsModal';

interface ItemMasterWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
  onRecordSaved?: (item: Record<string, unknown>) => void;
}

const ITEM_GROUP_OPTIONS = [
  'FINISH',
  'YARN',
  'GREY',
  'SUITING',
  'SHIRTING',
  'SAREE',
  'DRESS MATERIAL',
  'COTTON',
  'SYNTHETIC',
];

const EMPTY_FORM = {
  name: '',
  groupName: 'FINISH',
  description: '',
  hsnCode: '',
  width: '',
  lumpRate: '0.00',
  rightCutRate: '0.00',
  saffariRate: '0.00',
  weightPerMtr: '',
  wtVariance: '',
  maxShrinkPercent: '',
  millName: '',
  imageData: '',
  gstPercent: '5.00',
  thanRate: '0.00',
  tlRate: '0.00',
  greyRate: '0.00',
  yarnWastePercent: '',
  minShrinkPercent: '',
  pick: '',
};

export const ItemMasterWindow: React.FC<ItemMasterWindowProps> = ({
  onClose,
  onStatusToast,
  onRecordSaved,
}) => {
  const [ctx, setCtx] = useState<WorkspaceContextData | null>(() => getCachedWorkspaceContext());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSavedOpen, setIsSavedOpen] = useState(false);
  const [addingMill, setAddingMill] = useState(false);
  const [customMillInput, setCustomMillInput] = useState('');
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { openF2Master } = useF2Navigation();

  const openF2OnKey = (kind: F2FieldKind) => (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key !== 'F2') return;
    e.preventDefault();
    openF2Master({
      fieldKind: kind,
      returnFocusId: e.currentTarget.id || undefined,
      onSelectCreated: (rec) => {
        if (kind === 'category') {
          const name = String(rec.name ?? '');
          if (name) setForm((prev) => ({ ...prev, groupName: name }));
        } else if (kind === 'supplier') {
          const name = String(rec.name ?? '');
          if (name) setForm((prev) => ({ ...prev, millName: name }));
        }
        onStatusToast(`Saved ${kind} in Master and resumed Item Master.`);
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
    setAddingMill(false);
    setCustomMillInput('');
    setForm({ ...EMPTY_FORM });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const groupOptions = useMemo<SelectOptionItem[]>(() => {
    const names = new Set<string>(ITEM_GROUP_OPTIONS);
    for (const cat of ctx?.categories ?? []) {
      names.add(cat.name);
    }
    if (form.groupName) names.add(form.groupName);
    return Array.from(names)
      .sort((a, b) => a.localeCompare(b))
      .map((g) => ({ value: g, label: g }));
  }, [ctx, form.groupName]);

  const millOptions = useMemo<SelectOptionItem[]>(() => {
    const names = new Set<string>();
    for (const m of ctx?.mills ?? []) names.add(m.name);
    for (const s of ctx?.suppliers ?? []) names.add(s.name);
    for (const it of ctx?.items ?? []) {
      if (it.millName) names.add(it.millName);
    }
    if (form.millName) names.add(form.millName);
    return Array.from(names)
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: name }));
  }, [ctx, form.millName]);

  const savedRows = useMemo<MasterRecordRow[]>(
    () =>
      (ctx?.items ?? []).map((it) => ({
        id: it.id,
        title: it.name,
        badges: [
          it.groupName || it.category,
          it.millName ? `Mill: ${it.millName}` : '',
          it.hsnCode ? `HSN: ${it.hsnCode}` : '',
          `GST: ${it.gstPercent}%`,
          it.rightCutRate > 0 ? `R.Cut: ₹${it.rightCutRate}` : '',
          it.lumpRate > 0 ? `Lump: ₹${it.lumpRate}` : '',
        ],
        raw: it as unknown as Record<string, unknown>,
      })),
    [ctx],
  );

  const loadItem = (raw: Record<string, unknown>) => {
    const it = raw as unknown as ItemOption;
    setEditingId(it.id);
    setErrorMsg(null);
    setAddingMill(false);
    setForm({
      name: it.name ?? '',
      groupName: it.groupName || it.category || 'FINISH',
      description: it.description ?? '',
      hsnCode: it.hsnCode ?? '',
      width: it.width ?? '',
      lumpRate: String(it.lumpRate ?? 0),
      rightCutRate: String(it.rightCutRate ?? 0),
      saffariRate: String(it.saffariRate ?? 0),
      weightPerMtr: it.weightPerMtr !== null && it.weightPerMtr !== undefined ? String(it.weightPerMtr) : '',
      wtVariance: it.wtVariance !== null && it.wtVariance !== undefined ? String(it.wtVariance) : '',
      maxShrinkPercent:
        it.maxShrinkPercent !== null && it.maxShrinkPercent !== undefined ? String(it.maxShrinkPercent) : '',
      millName: it.millName ?? '',
      imageData: it.imageData ?? '',
      gstPercent: String(it.gstPercent ?? 5),
      thanRate: String(it.thanRate ?? 0),
      tlRate: String(it.tlRate ?? 0),
      greyRate: String(it.greyRate ?? 0),
      yarnWastePercent:
        it.yarnWastePercent !== null && it.yarnWastePercent !== undefined ? String(it.yarnWastePercent) : '',
      minShrinkPercent:
        it.minShrinkPercent !== null && it.minShrinkPercent !== undefined ? String(it.minShrinkPercent) : '',
      pick: it.pick ?? '',
    });
    onStatusToast(`Loaded Item "${it.name}" for editing.`);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      const msg = 'Image file size must be 2 MB or less.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, imageData: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      const msg = 'Item Name is compulsory.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.groupName.trim()) {
      const msg = 'Group Name is compulsory in Item Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }
    if (!form.millName.trim()) {
      const msg = 'Mill Name is compulsory in Item Master.';
      setErrorMsg(msg);
      onStatusToast(msg);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const url = editingId ? `/api/masters/items/${editingId}` : '/api/masters/items';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Item.');
      }

      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(
        editingId
          ? `Updated Item "${form.name.trim().toUpperCase()}" in database.`
          : `Saved Item "${form.name.trim().toUpperCase()}" to database.`,
      );
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Item.';
      setErrorMsg(msg);
      onStatusToast(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId) {
      resetForm();
      onStatusToast('Item Master form cleared.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/masters/items/${editingId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete Item.');
      }
      await fetchWorkspaceContext(true);
      onRecordSaved?.(data.item as Record<string, unknown>);
      onStatusToast(`Deleted Item "${form.name}" from database.`);
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete Item.';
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
      onStatusToast('Ready for new Item entry.');
    } else if (action === 'save') {
      void handleSave();
    } else if (action === 'delete') {
      void handleDelete();
    } else if (action === 'view' || action === 'modify') {
      setIsSavedOpen(true);
    }
  };

  const applyCustomMill = () => {
    const trimmed = customMillInput.trim().toUpperCase();
    if (!trimmed) return;
    setForm((prev) => ({ ...prev, millName: trimmed }));
    setAddingMill(false);
    setCustomMillInput('');
  };

  return (
    <div className="h-full flex flex-col gap-2 min-h-0">
      {errorMsg && (
        <div className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Single Complete-Screen Form */}
      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 gap-2.5">
        <div className="xl:col-span-9 flex flex-col gap-2 min-h-0">
          <Card className="shrink-0">
            <CardHeader
              title="Item Information & Specifications"
              subtitle="Fields marked with * (Item Name, Group Name, Mill Name) are compulsory"
              icon="inventory_2"
              action={
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{savedRows.length} Saved</Badge>
                  <Badge tone={editingId ? 'brand' : 'emerald'}>
                    {editingId ? 'Editing Item' : 'New Item'}
                  </Badge>
                </div>
              }
            />
            <div className="p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <FormField id="im-name" label="Item Name *" value={form.name} onChange={update('name')} highlight className="col-span-2" />
              <FormField
                id="im-group"
                label="Category (Group Name) (F2) *"
                value={form.groupName}
                onChange={update('groupName')}
                optionItems={groupOptions}
                emptyOptionLabel="Select Category..."
                onKeyDown={openF2OnKey('category')}
                hintTitle="Press F2 to open Category Master"
              />
              <div className="flex flex-col gap-1 min-w-0">
                {addingMill ? (
                  <>
                    <label htmlFor="im-mill-custom" className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 leading-tight truncate">
                      New Mill Name *
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id="im-mill-custom"
                        type="text"
                        value={customMillInput}
                        onChange={(e) => setCustomMillInput(e.target.value)}
                        placeholder="Enter Mill Name"
                        className="w-full h-[34px] rounded-md border border-slate-200 px-2.5 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                      />
                      <button
                        type="button"
                        onClick={applyCustomMill}
                        className="h-[34px] px-2.5 rounded-md bg-brand-700 text-white text-xs font-medium shrink-0"
                      >
                        OK
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingMill(false)}
                        className="h-[34px] px-2 rounded-md border border-slate-200 text-slate-500 text-xs shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                  </>
                ) : (
                  <FormField
                    id="im-mill"
                    label="Mill Name (F2) *"
                    value={form.millName}
                    onChange={update('millName')}
                    optionItems={millOptions}
                    emptyOptionLabel="Select Mill..."
                    onKeyDown={openF2OnKey('supplier')}
                    hintTitle="Press F2 to open Supplier Master"
                    actionSlot={
                      <button
                        type="button"
                        title="Add new Mill Name"
                        onClick={() => setAddingMill(true)}
                        className="h-[34px] px-2.5 rounded-md border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-medium whitespace-nowrap"
                      >
                        + Mill
                      </button>
                    }
                  />
                )}
              </div>

              <FormField id="im-desc" label="Description" value={form.description} onChange={update('description')} className="col-span-2" />
              <FormField id="im-hsn" label="HSN Code" value={form.hsnCode} onChange={update('hsnCode')} tabular />
              <FormField id="im-gst" label="GST Tax Rate (%)" type="number" value={form.gstPercent} onChange={update('gstPercent')} tabular />

              <FormField id="im-width" label="Width" value={form.width} onChange={update('width')} tabular />
              <FormField id="im-pick" label="Pick" value={form.pick} onChange={update('pick')} tabular />
              <FormField id="im-wt" label="Weight Per Mtr" type="number" value={form.weightPerMtr} onChange={update('weightPerMtr')} tabular />
              <FormField id="im-wtvar" label="Wt. Variance" type="number" value={form.wtVariance} onChange={update('wtVariance')} tabular />
            </div>
          </Card>

          <Card className="flex-1 min-h-0 flex flex-col">
            <CardHeader
              title="Rate Slabs, Shrinkage & Yarn Waste"
              subtitle="Pricing per cut/lump/than/grey and technical tolerance percentages"
              icon="tune"
            />
            <div className="p-2.5 flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2 content-start">
              <FormField id="im-lump" label="Lump Rate" type="number" value={form.lumpRate} onChange={update('lumpRate')} tabular />
              <FormField id="im-rcut" label="Right Cut Rate" type="number" value={form.rightCutRate} onChange={update('rightCutRate')} tabular />
              <FormField id="im-saf" label="Saffari Rate" type="number" value={form.saffariRate} onChange={update('saffariRate')} tabular />
              <FormField id="im-than" label="Than Rate" type="number" value={form.thanRate} onChange={update('thanRate')} tabular />
              <FormField id="im-tl" label="T/L Rate" type="number" value={form.tlRate} onChange={update('tlRate')} tabular />

              <FormField id="im-grey" label="Grey Rate" type="number" value={form.greyRate} onChange={update('greyRate')} tabular />
              <FormField id="im-minsh" label="Min. Shrink %" type="number" value={form.minShrinkPercent} onChange={update('minShrinkPercent')} tabular />
              <FormField id="im-maxsh" label="Max. Shrink %" type="number" value={form.maxShrinkPercent} onChange={update('maxShrinkPercent')} tabular />
              <FormField id="im-waste" label="Yarn Waste %" type="number" value={form.yarnWastePercent} onChange={update('yarnWastePercent')} tabular />
            </div>
          </Card>
        </div>

        {/* Attach Image Panel */}
        <Card className="xl:col-span-3 flex flex-col min-h-0">
          <CardHeader title="Attach Image" subtitle="Swatch / fabric preview (max 2 MB)" icon="image" />
          <div className="p-3 flex-1 min-h-0 flex flex-col justify-between gap-3">
            <div className="flex-1 min-h-[160px] rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center p-3 overflow-hidden">
              {form.imageData ? (
                <img
                  src={form.imageData}
                  alt={form.name || 'Item preview'}
                  className="max-h-full max-w-full object-contain rounded-lg"
                />
              ) : (
                <div className="text-center space-y-1.5 text-slate-400">
                  <span className="material-symbols-rounded text-[36px]" aria-hidden="true">
                    add_photo_alternate
                  </span>
                  <p className="text-xs font-medium text-slate-500">No image attached</p>
                  <p className="text-[11px]">Upload JPG, PNG, or WEBP swatch</p>
                </div>
              )}
            </div>

            <div className="space-y-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon="upload"
                  className="flex-1"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {form.imageData ? 'Change Image' : 'Attach Image'}
                </Button>
                {form.imageData && (
                  <Button
                    variant="danger"
                    size="sm"
                    icon="delete"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, imageData: '' }));
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>

      <WorkspaceActionBar
        entryLabel={editingId ? `Item: ${form.name}` : 'Item Master (Ctrl+D)'}
        hints={['New Entry', 'View/Modify Saved', 'Compulsory: Name, Group, Mill', 'ESC Close']}
        isBusy={isSaving}
        onAction={handleAction}
      />

      <SavedMasterRecordsModal
        isOpen={isSavedOpen}
        title="Saved Item Master Records"
        subtitle="Load an item to modify or delete from database"
        icon="inventory_2"
        records={savedRows}
        endpoint="/api/masters/items"
        onClose={() => setIsSavedOpen(false)}
        onSelectRecord={loadItem}
        onDeletedRecord={async (id, label) => {
          await fetchWorkspaceContext(true);
          if (editingId === id) resetForm();
          onStatusToast(`Deleted Item "${label}" from database.`);
        }}
      />
    </div>
  );
};
