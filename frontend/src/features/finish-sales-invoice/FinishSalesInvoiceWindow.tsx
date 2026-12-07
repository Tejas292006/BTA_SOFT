import React, { useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DataTable, TableColumn } from '../../components/ui/DataTable';
import { FormField } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';

interface InvoiceItemRow {
  id: string;
  sno: string;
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
  { key: 'itemName', header: 'Item Name', widthClass: 'min-w-[150px]' },
  { key: 'descr', header: 'Descr.', widthClass: 'w-24' },
  { key: 'bales', header: 'Bales', widthClass: 'w-16', align: 'right', tabular: true },
  { key: 'cut', header: 'Cut', widthClass: 'w-20', align: 'right', tabular: true },
  { key: 'pcs', header: 'Pcs', widthClass: 'w-16', align: 'right', tabular: true },
  { key: 'meters', header: 'Meters', widthClass: 'w-20', align: 'right', tabular: true },
  { key: 'rate', header: 'Rate', widthClass: 'w-24', align: 'right', tabular: true },
  { key: 'rtOn', header: 'RtOn', widthClass: 'w-20', options: ['MTR', 'PCS', 'KGS'] },
  { key: 'cdPercent', header: 'CD%', widthClass: 'w-16', align: 'right', tabular: true },
  { key: 'amount', header: 'Amount', widthClass: 'w-28', align: 'right', tabular: true },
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

const INITIAL_ITEMS: InvoiceItemRow[] = [
  {
    id: 'inv-1',
    sno: '1',
    offerNo: '',
    suppOffN: '',
    caseNo: '',
    itemName: 'DEFAULT FABRIC',
    descr: '',
    bales: '',
    cut: '1.20',
    pcs: '111',
    meters: '133.20',
    rate: '11.0000',
    rtOn: 'PCS',
    cdPercent: '',
    amount: '1221.00',
  },
  {
    id: 'inv-2',
    sno: '2',
    offerNo: '2',
    suppOffN: '',
    caseNo: '1',
    itemName: 'MINISTER',
    descr: '',
    bales: '',
    cut: 'LUMP',
    pcs: '1',
    meters: '20.00',
    rate: '50.0000',
    rtOn: 'MTR',
    cdPercent: '0.00',
    amount: '1000.00',
  },
  {
    id: 'inv-3',
    sno: '3',
    offerNo: '',
    suppOffN: '',
    caseNo: '2',
    itemName: 'MINISTER',
    descr: '',
    bales: '',
    cut: 'LUMP',
    pcs: '',
    meters: '',
    rate: '',
    rtOn: 'MTR',
    cdPercent: '',
    amount: '',
  },
];

const INITIAL_SUNDRY: SundryRow[] = [
  { id: 'sun-1', sno: '1', sundryName: 'C.D.', addLess: 'LESS', calcBy: 'PER(%)', calcOn: 'GROSS VALUE', rateAmt: '0.00', amount: '0.00' },
  { id: 'sun-2', sno: '2', sundryName: 'R.D.', addLess: 'LESS', calcBy: 'AMOUNT', calcOn: 'Manual', rateAmt: '0.00', amount: '0.00' },
  { id: 'sun-3', sno: '3', sundryName: 'PACKING CHARGES', addLess: 'ADD', calcBy: 'AMOUNT', calcOn: 'Manual', rateAmt: '0.00', amount: '0.00' },
  { id: 'sun-4', sno: '4', sundryName: 'FREIGHT', addLess: 'ADD', calcBy: 'AMOUNT', calcOn: 'Manual', rateAmt: '0.00', amount: '0.00' },
];

export const FinishSalesInvoiceWindow: React.FC<FinishSalesInvoiceWindowProps> = ({
  onClose,
  onStatusToast,
}) => {
  const [form, setForm] = useState({
    entryNo: '4',
    billDate: '05/11/2026',
    suppName: 'CHOTHMATA SYNTHETICS',
    suppBillNo: '110',
    partyName: 'KK',
    agentName: 'DEFAULT AGENT',
    suppAgent: 'PARAS SYNTEX',
    despatch: 'AHMDABAD',
    transport: 'DEFAULT TRANSPORT',
    lrNo: '',
    lrDate: '05/11/2026',
    lrThrough: '',
    totalBales: '2',
    pymtMode: 'CREDIT',
    sideDays: '0',
    sampleType: '',
    rcptDate: '07/11/2026',
    remarks: '',
    subAgent: 'DEFAULT AGENT',
    salesMan: 'DIRECT S/M',
  });

  const [items, setItems] = useState<InvoiceItemRow[]>(INITIAL_ITEMS);
  const [selectedItemId, setSelectedItemId] = useState<string>('inv-1');
  const [sundryRows, setSundryRows] = useState<SundryRow[]>(INITIAL_SUNDRY);
  const [selectedSundryId, setSelectedSundryId] = useState<string>('sun-1');
  const [otherCommRem, setOtherCommRem] = useState('');
  const [otherCommAmt, setOtherCommAmt] = useState('0');

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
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

  const handleItemChange = (rowId: string, key: keyof InvoiceItemRow, value: string) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const updated = { ...row, [key]: value };
        if (key === 'pcs' || key === 'meters' || key === 'rate' || key === 'rtOn' || key === 'cdPercent') {
          const qty = updated.rtOn === 'PCS' ? parseFloat(updated.pcs) || 0 : parseFloat(updated.meters) || 0;
          const rate = parseFloat(updated.rate) || 0;
          const cd = parseFloat(updated.cdPercent) || 0;
          const raw = qty * rate * (1 - cd / 100);
          if (qty > 0 && rate > 0) {
            updated.amount = raw.toFixed(2);
          }
        }
        return updated;
      }),
    );
  };

  const handleSundryChange = (rowId: string, key: keyof SundryRow, value: string) => {
    setSundryRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [key]: value } : r)));
  };

  const deleteItemRow = (rowId: string) => {
    if (items.length <= 1) return;
    const remaining = items
      .filter((r) => r.id !== rowId)
      .map((r, i) => ({ ...r, sno: String(i + 1) }));
    setItems(remaining);
    setSelectedItemId(remaining[0].id);
  };

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      onClose();
      return;
    }
    if (action === 'add' || action === 'new') {
      const nextId = `inv-${Date.now()}`;
      setItems((prev) => [
        ...prev,
        {
          id: nextId,
          sno: String(prev.length + 1),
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
        },
      ]);
      setSelectedItemId(nextId);
      onStatusToast('Added new Finish Sales Invoice line item.');
      return;
    }
    if (action === 'delete') {
      deleteItemRow(selectedItemId);
      onStatusToast('Deleted selected invoice item row.');
      return;
    }
    onStatusToast(`Finish Sales Invoice #${form.entryNo}: ${action.toUpperCase()} executed.`);
  };

  return (
    <div className="space-y-5 pb-4">
      {/* 3-Card Header */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card>
          <CardHeader
            title="Party & Supplier"
            icon="storefront"
            action={<Badge tone="amber">Entry #{form.entryNo}</Badge>}
          />
          <div className="p-4 grid grid-cols-2 gap-3">
            <FormField id="inv-entry" label="Entry No." value={form.entryNo} onChange={updateField('entryNo')} highlight tabular />
            <FormField id="inv-date" label="Bill Date" value={form.billDate} onChange={updateField('billDate')} tabular />
            <FormField id="inv-supp-bill" label="Supp. Bill No." value={form.suppBillNo} onChange={updateField('suppBillNo')} tabular />
            <FormField id="inv-party" label="Party Name" value={form.partyName} onChange={updateField('partyName')} />
            <FormField id="inv-supp" label="Supplier Name" value={form.suppName} onChange={updateField('suppName')} className="col-span-2" />
            <FormField id="inv-agent" label="Agent Name" value={form.agentName} onChange={updateField('agentName')} />
            <FormField id="inv-supp-agent" label="Supp Agent" value={form.suppAgent} onChange={updateField('suppAgent')} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Transport & Dispatch" icon="local_shipping" />
          <div className="p-4 grid grid-cols-2 gap-3">
            <FormField id="inv-despatch" label="Despatch" value={form.despatch} onChange={updateField('despatch')} />
            <FormField id="inv-bales" label="Total Bales" value={form.totalBales} onChange={updateField('totalBales')} tabular />
            <FormField id="inv-transport" label="Transport" value={form.transport} onChange={updateField('transport')} className="col-span-2" />
            <FormField id="inv-lr-no" label="L.R. No." value={form.lrNo} onChange={updateField('lrNo')} />
            <FormField id="inv-lr-date" label="L.R. Date" value={form.lrDate} onChange={updateField('lrDate')} tabular />
            <FormField id="inv-lr-thru" label="L.R. Through" value={form.lrThrough} onChange={updateField('lrThrough')} className="col-span-2" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Payment & Salesman" icon="payments" />
          <div className="p-4 grid grid-cols-2 gap-3">
            <FormField id="inv-pymt-mode" label="Payment Mode" value={form.pymtMode} onChange={updateField('pymtMode')} options={['CREDIT', 'CASH', 'CHEQUE', 'NEFT/RTGS']} />
            <FormField id="inv-side-days" label="Due Days" value={form.sideDays} onChange={updateField('sideDays')} tabular />
            <FormField id="inv-rcpt-date" label="Rcpt Date" value={form.rcptDate} onChange={updateField('rcptDate')} tabular />
            <FormField id="inv-sample" label="Sample Type" value={form.sampleType} onChange={updateField('sampleType')} />
            <FormField id="inv-sub-agent" label="Sub Agent" value={form.subAgent} onChange={updateField('subAgent')} />
            <FormField id="inv-salesman" label="Sales Man" value={form.salesMan} onChange={updateField('salesMan')} />
            <FormField id="inv-remarks" label="Remarks" value={form.remarks} onChange={updateField('remarks')} className="col-span-2" />
          </div>
        </Card>
      </div>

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
        entryLabel={`Invoice #${form.entryNo} · ${form.partyName}`}
        showPrint
        onAction={handleAction}
      />
    </div>
  );
};
