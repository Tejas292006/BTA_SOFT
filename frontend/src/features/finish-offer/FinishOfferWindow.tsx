import React, { useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DataTable, TableColumn } from '../../components/ui/DataTable';
import { FormField } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';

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

const createEmptyRow = (index: number): FinishOfferRow => ({
  id: `offer-row-${Date.now()}-${index}`,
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
  const [form, setForm] = useState({
    entryNo: '4',
    offerNo: '',
    offerDate: '07/11/2026',
    suppOfNo: '',
    agentOfNo: '',
    partyName: 'KK',
    supplierName: 'CHOTHMATA SYNTHETICS',
    suppAgent: '',
    transport: 'DEFAULT TRANSPORT',
    despatch: 'AHMDABAD',
    agent: 'DEFAULT AGENT',
    salesMan: '',
    remarks: '',
    caseId: '',
    subAgent: 'DEFAULT AGENT',
    shadeDetail: '',
  });

  const [terms, setTerms] = useState(['REMARK NAME', 'REMARK NAME', 'REMARK NAME', 'REMARK NAME']);
  const [rows, setRows] = useState<FinishOfferRow[]>([createEmptyRow(1)]);
  const [selectedRowId, setSelectedRowId] = useState<string>(rows[0].id);

  const totals = useMemo(() => {
    const totalPcs = rows.reduce((sum, r) => sum + (parseFloat(r.pcs) || 0), 0);
    const totalQty = rows.reduce((sum, r) => sum + (parseFloat(r.quantity) || 0), 0);
    return {
      pcs: totalPcs.toFixed(2),
      qty: totalQty.toFixed(2),
    };
  }, [rows]);

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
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

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      onClose();
      return;
    }
    if (action === 'add' || action === 'new') {
      const next = createEmptyRow(rows.length + 1);
      setRows((prev) => [...prev, next]);
      setSelectedRowId(next.id);
      onStatusToast(`Added Finish Offer row #${rows.length + 1}.`);
      return;
    }
    if (action === 'delete') {
      deleteRow(selectedRowId);
      onStatusToast('Removed selected Finish Offer row.');
      return;
    }
    onStatusToast(`Finish Offer #${form.entryNo}: ${action.toUpperCase()} executed.`);
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Header Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader
            title="Offer & Party Details"
            subtitle="Order references, customer & supplier"
            icon="assignment"
            action={<Badge tone="amber">Entry #{form.entryNo}</Badge>}
          />
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField id="entry-no" label="Entry No." value={form.entryNo} onChange={updateField('entryNo')} highlight tabular />
            <FormField id="offer-date" label="Date" value={form.offerDate} onChange={updateField('offerDate')} tabular />
            <FormField id="offer-no" label="Offer No." value={form.offerNo} onChange={updateField('offerNo')} placeholder="Auto / Manual" />
            <FormField id="supp-of-no" label="Supp. Of. No." value={form.suppOfNo} onChange={updateField('suppOfNo')} />
            <FormField id="agent-of-no" label="Agent Of. No." value={form.agentOfNo} onChange={updateField('agentOfNo')} />
            <FormField id="party-name" label="Party Name" value={form.partyName} onChange={updateField('partyName')} />
            <FormField id="supplier-name" label="Supplier" value={form.supplierName} onChange={updateField('supplierName')} />
            <FormField id="supp-agent" label="Supp Agent" value={form.suppAgent} onChange={updateField('suppAgent')} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Dispatch & Agent Details"
            subtitle="Transport route, broker & shade instructions"
            icon="local_shipping"
          />
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField id="transport" label="Transport" value={form.transport} onChange={updateField('transport')} />
            <FormField id="despatch" label="Despatch" value={form.despatch} onChange={updateField('despatch')} />
            <FormField id="agent" label="Agent" value={form.agent} onChange={updateField('agent')} />
            <FormField id="sub-agent" label="Sub Agent" value={form.subAgent} onChange={updateField('subAgent')} />
            <FormField id="sales-man" label="Sales Man" value={form.salesMan} onChange={updateField('salesMan')} />
            <FormField id="case-id" label="Case ID No" value={form.caseId} onChange={updateField('caseId')} />
            <FormField id="shade-detail" label="Shade Detail" value={form.shadeDetail} onChange={updateField('shadeDetail')} />
            <FormField id="remarks" label="Remarks" value={form.remarks} onChange={updateField('remarks')} />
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
        onAction={handleAction}
      />
    </div>
  );
};
