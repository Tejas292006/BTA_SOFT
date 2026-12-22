import React, { useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DataTable, TableColumn } from '../../components/ui/DataTable';
import { FormField } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';

interface QualityItemRow {
  id: string;
  srNo: string;
  itemName: string;
  cut: string;
  pcs: string;
  quantity: string;
  rate: string;
  rateOn: string;
  amount: string;
}

interface BillAdjustmentRow {
  id: string;
  srNo: string;
  adjustmentType: string;
  billRefNo: string;
  adjustmentAmount: string;
  remark: string;
}

interface GoodsReturnAdviseWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

const QUALITY_COLUMNS: TableColumn<QualityItemRow>[] = [
  { key: 'srNo', header: 'SR No', widthClass: 'w-14', readOnly: true, tabular: true },
  { key: 'itemName', header: 'Item Name', widthClass: 'min-w-[160px]', placeholder: 'Fabric / Yarn' },
  { key: 'cut', header: 'Cut', widthClass: 'w-20', align: 'right', tabular: true },
  { key: 'pcs', header: 'Pcs', widthClass: 'w-20', align: 'right', tabular: true },
  { key: 'quantity', header: 'Quantity', widthClass: 'w-24', align: 'right', tabular: true },
  { key: 'rate', header: 'Rate', widthClass: 'w-24', align: 'right', tabular: true },
  { key: 'rateOn', header: 'Rate On', widthClass: 'w-24', options: ['MTR', 'PCS', 'KGS'] },
  { key: 'amount', header: 'Amount', widthClass: 'w-28', align: 'right', tabular: true },
];

const ADJUSTMENT_COLUMNS: TableColumn<BillAdjustmentRow>[] = [
  { key: 'srNo', header: 'SR No', widthClass: 'w-14', readOnly: true, tabular: true },
  { key: 'adjustmentType', header: 'Adjustment Type / Name', widthClass: 'min-w-[180px]', options: ['AGAINST BILL', 'CREDIT NOTE', 'ON ACCOUNT'] },
  { key: 'billRefNo', header: 'Bill / Ref. No.', widthClass: 'w-32', tabular: true },
  { key: 'adjustmentAmount', header: 'Adjustment Amount', widthClass: 'w-36', align: 'right', tabular: true },
  { key: 'remark', header: 'Remark / Narration', widthClass: 'min-w-[200px]' },
];

const createQualityRow = (index: number): QualityItemRow => ({
  id: `gr-q-${Date.now()}-${index}`,
  srNo: String(index),
  itemName: '',
  cut: '',
  pcs: '',
  quantity: '',
  rate: '',
  rateOn: 'MTR',
  amount: '',
});

const createAdjRow = (index: number): BillAdjustmentRow => ({
  id: `gr-a-${Date.now()}-${index}`,
  srNo: String(index),
  adjustmentType: 'AGAINST BILL',
  billRefNo: '',
  adjustmentAmount: '',
  remark: '',
});

export const GoodsReturnAdviseWindow: React.FC<GoodsReturnAdviseWindowProps> = ({
  onClose,
  onStatusToast,
}) => {
  const [form, setForm] = useState({
    entryNo: '31',
    adviseNo: '',
    adviseDate: '21/11/2026',
    partyName: 'V.P TEXTILES  MANDSAUR',
    supplierName: 'AMRIT SPINNERS PVT LTD',
    transport: '',
    lrNo: '',
    lrDate: '',
    remarks: '',
  });

  const [gstPercent, setGstPercent] = useState('5.00');
  const [amountAdd, setAmountAdd] = useState('0.00');
  const [amountLess, setAmountLess] = useState('0.00');

  const [qualityRows, setQualityRows] = useState<QualityItemRow[]>([createQualityRow(1)]);
  const [selectedQualityId, setSelectedQualityId] = useState(qualityRows[0].id);

  const [adjRows, setAdjRows] = useState<BillAdjustmentRow[]>([createAdjRow(1)]);
  const [selectedAdjId, setSelectedAdjId] = useState(adjRows[0].id);

  const totals = useMemo(() => {
    const totalPcs = qualityRows.reduce((s, r) => s + (parseFloat(r.pcs) || 0), 0);
    const totalQty = qualityRows.reduce((s, r) => s + (parseFloat(r.quantity) || 0), 0);
    const gross = qualityRows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
    const add = parseFloat(amountAdd) || 0;
    const less = parseFloat(amountLess) || 0;
    const gstRate = parseFloat(gstPercent) || 0;
    const taxable = gross + add - less;
    const gst = (taxable * gstRate) / 100;
    const rawNet = taxable + gst;
    const rounded = Math.round(rawNet);
    const roundOff = rounded - rawNet;
    const totalAdj = adjRows.reduce((s, r) => s + (parseFloat(r.adjustmentAmount) || 0), 0);

    return {
      pcs: totalPcs.toFixed(0),
      qty: totalQty.toFixed(2),
      gross: gross.toFixed(2),
      gst: gst.toFixed(2),
      roundOff: roundOff.toFixed(2),
      net: rounded.toFixed(2),
      totalAdj: totalAdj.toFixed(2),
      balance: Math.max(0, rounded - totalAdj).toFixed(2),
    };
  }, [qualityRows, adjRows, gstPercent, amountAdd, amountLess]);

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleQualityChange = (rowId: string, key: keyof QualityItemRow, value: string) => {
    setQualityRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const updated = { ...row, [key]: value };
        if (key === 'pcs' || key === 'quantity' || key === 'rate' || key === 'rateOn') {
          const qty = updated.rateOn === 'PCS' ? parseFloat(updated.pcs) || 0 : parseFloat(updated.quantity) || 0;
          const rate = parseFloat(updated.rate) || 0;
          if (qty > 0 && rate > 0) {
            updated.amount = (qty * rate).toFixed(2);
          }
        }
        return updated;
      }),
    );
  };

  const handleAdjChange = (rowId: string, key: keyof BillAdjustmentRow, value: string) => {
    setAdjRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [key]: value } : r)));
  };

  const deleteQualityRow = (rowId: string) => {
    if (qualityRows.length <= 1) return;
    const remaining = qualityRows
      .filter((r) => r.id !== rowId)
      .map((r, i) => ({ ...r, srNo: String(i + 1) }));
    setQualityRows(remaining);
    setSelectedQualityId(remaining[0].id);
  };

  const deleteAdjRow = (rowId: string) => {
    if (adjRows.length <= 1) return;
    const remaining = adjRows
      .filter((r) => r.id !== rowId)
      .map((r, i) => ({ ...r, srNo: String(i + 1) }));
    setAdjRows(remaining);
    setSelectedAdjId(remaining[0].id);
  };

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      onClose();
      return;
    }
    if (action === 'add' || action === 'new') {
      const next = createQualityRow(qualityRows.length + 1);
      setQualityRows((prev) => [...prev, next]);
      setSelectedQualityId(next.id);
      onStatusToast(`Added Quality/Item row #${qualityRows.length + 1}.`);
      return;
    }
    if (action === 'delete') {
      deleteQualityRow(selectedQualityId);
      onStatusToast('Removed selected Quality/Item row.');
      return;
    }
    onStatusToast(`Goods Return Advise #${form.entryNo}: ${action.toUpperCase()} executed.`);
  };

  return (
    <div className="h-full flex flex-col gap-2.5 min-h-0">
      <Card className="shrink-0">
        <CardHeader
          title="Goods Return & Dispatch Info"
          icon="assignment_return"
          action={<Badge tone="rose">Return #{form.entryNo}</Badge>}
        />
        <div className="p-2.5 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-9 gap-2">
          <FormField id="gr-entry" label="Entry No." value={form.entryNo} onChange={updateField('entryNo')} highlight tabular />
          <FormField id="gr-no" label="Advise No." value={form.adviseNo} onChange={updateField('adviseNo')} />
          <FormField id="gr-date" label="Advise Date" value={form.adviseDate} onChange={updateField('adviseDate')} tabular />
          <FormField id="gr-party" label="Party Name" value={form.partyName} onChange={updateField('partyName')} className="col-span-2 xl:col-span-1" />
          <FormField id="gr-supp" label="Supplier Name" value={form.supplierName} onChange={updateField('supplierName')} className="col-span-2 xl:col-span-1" />
          <FormField id="gr-transport" label="Transport" value={form.transport} onChange={updateField('transport')} />
          <FormField id="gr-lr-no" label="L.R. No." value={form.lrNo} onChange={updateField('lrNo')} />
          <FormField id="gr-lr-date" label="L.R. Date" value={form.lrDate} onChange={updateField('lrDate')} placeholder="DD/MM/YYYY" tabular />
          <FormField id="gr-remarks" label="Remarks" value={form.remarks} onChange={updateField('remarks')} />
        </div>
      </Card>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Left 8/12: Quality/Item Detail + Bill Adjustment Detail */}
        <div className="lg:col-span-8 flex flex-col gap-2.5 min-h-0">
          <Card className="flex-1 min-h-0 flex flex-col">
            <CardHeader
              title="Quality / Item Detail"
              subtitle="Returned goods quantities and rate calculation"
              icon="inventory_2"
              action={
                <Button variant="outline" size="sm" icon="add" onClick={() => handleAction('add')}>
                  Add Item
                </Button>
              }
            />
            <DataTable
              columns={QUALITY_COLUMNS}
              rows={qualityRows}
              selectedRowId={selectedQualityId}
              onSelectRow={setSelectedQualityId}
              onCellChange={handleQualityChange}
              onDeleteRow={deleteQualityRow}
            />
          </Card>

          <Card className="flex-1 min-h-0 flex flex-col">
            <CardHeader
              title="Bill Adjustment Detail"
              subtitle="Apply credit against outstanding bills"
              icon="receipt_long"
              action={
                <div className="flex items-center gap-3">
                  <div className="hidden sm:flex items-center gap-4 text-xs">
                    <span className="text-slate-500">
                      Balance: <strong className="font-mono text-slate-900">₹{totals.balance}</strong>
                    </span>
                    <span className="text-slate-500">
                      Total Adj: <strong className="font-mono text-brand-700">₹{totals.totalAdj}</strong>
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    icon="add"
                    onClick={() => {
                      const next = createAdjRow(adjRows.length + 1);
                      setAdjRows((prev) => [...prev, next]);
                      setSelectedAdjId(next.id);
                    }}
                  >
                    Add Adjustment
                  </Button>
                </div>
              }
            />
            <DataTable
              columns={ADJUSTMENT_COLUMNS}
              rows={adjRows}
              selectedRowId={selectedAdjId}
              onSelectRow={setSelectedAdjId}
              onCellChange={handleAdjChange}
              onDeleteRow={deleteAdjRow}
            />
          </Card>
        </div>

        {/* Right 4/12: Add/Less Detail Information */}
        <Card className="lg:col-span-4 flex flex-col min-h-0">
          <CardHeader title="Add / Less Detail Information" subtitle="Tax & net return summary" icon="calculate" />
          <div className="p-3 flex-1 overflow-y-auto space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2.5 pb-2 border-b border-slate-100">
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">Total Pcs</div>
                <div className="font-mono text-sm font-bold text-slate-900">{totals.pcs}</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">Total Mtrs / Kgs</div>
                <div className="font-mono text-sm font-bold text-slate-900">{totals.qty}</div>
              </div>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-600">Gross Amount</span>
              <span className="font-mono font-semibold text-slate-900">₹{totals.gross}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <FormField id="gr-add" label="Amount Add" value={amountAdd} onChange={setAmountAdd} tabular />
              <FormField id="gr-less" label="Amount Less" value={amountLess} onChange={setAmountLess} tabular />
            </div>

            <div className="grid grid-cols-2 gap-2.5 items-end">
              <FormField id="gr-gst" label="GST %" value={gstPercent} onChange={setGstPercent} tabular />
              <div className="h-7 px-2 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-[10px] text-slate-500">GST Amt</span>
                <span className="font-mono font-semibold text-slate-900">₹{totals.gst}</span>
              </div>
            </div>

            <div className="flex justify-between items-center pt-1">
              <span className="text-slate-600">Round Off (+/-)</span>
              <span className="font-mono text-slate-900">₹{totals.roundOff}</span>
            </div>

            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2.5 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-rose-900">Net Amount</span>
              <span className="font-mono text-base font-bold text-rose-700">₹{totals.net}</span>
            </div>
          </div>
        </Card>
      </div>

      <WorkspaceActionBar
        entryLabel={`Goods Return #${form.entryNo}`}
        showPrint
        onAction={handleAction}
      />
    </div>
  );
};
