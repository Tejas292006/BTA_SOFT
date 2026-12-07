import React, { useMemo, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DataTable, TableColumn } from '../../components/ui/DataTable';
import { FormField } from '../../components/ui/FormField';
import { WorkspaceActionBar, WorkspaceActionId } from '../../components/ui/WorkspaceActionBar';

interface PaymentAdjustmentRow {
  id: string;
  srNo: string;
  adjustmentType: string;
  billNo: string;
  billDate: string;
  adjAmount: string;
  billBalance: string;
  remark: string;
}

interface PaymentAdviseWindowProps {
  onClose: () => void;
  onStatusToast: (message: string) => void;
}

const COLUMNS: TableColumn<PaymentAdjustmentRow>[] = [
  { key: 'srNo', header: 'Sr No', widthClass: 'w-14', readOnly: true, tabular: true },
  { key: 'adjustmentType', header: 'Adjustment Type / Name', widthClass: 'min-w-[170px]', options: ['AGAINST BILL', 'ON ACCOUNT', 'ADVANCE', 'CREDIT NOTE'] },
  { key: 'billNo', header: 'Bill No.', widthClass: 'w-28', tabular: true },
  { key: 'billDate', header: 'Bill Date', widthClass: 'w-28', tabular: true },
  { key: 'adjAmount', header: 'Adj. Amount', widthClass: 'w-28', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'billBalance', header: 'Bill Balance', widthClass: 'w-28', align: 'right', tabular: true, placeholder: '0.00' },
  { key: 'remark', header: 'Remark / Narration', widthClass: 'min-w-[160px]' },
];

const SUNDRY_FIELDS = [
  'RD Amount',
  'CD Amount',
  'GR Amount',
  'Ag. Comm.',
  'DD Comm.',
  'Freight',
  'Insurance',
  'Claim/Short',
  'TDS Amount',
  'TDS On Int.',
  'Interest',
  'DD/Chq Amt',
  'On A/c Amt',
  'Already Paid',
];

const createRow = (index: number): PaymentAdjustmentRow => ({
  id: `pa-row-${Date.now()}-${index}`,
  srNo: String(index),
  adjustmentType: 'AGAINST BILL',
  billNo: '',
  billDate: '',
  adjAmount: '',
  billBalance: '',
  remark: '',
});

export const PaymentAdviseWindow: React.FC<PaymentAdviseWindowProps> = ({
  onClose,
  onStatusToast,
}) => {
  const [form, setForm] = useState({
    entryNo: '1529',
    adviseNo: '',
    adviseDate: '23/11/2026',
    partyName: 'SUNDRAM FABRICS',
    supplierName: 'BALAJI FABRICS',
    paymentMode: 'NEFT/RTGS',
    chqNo: '',
    chqDate: '',
    bankBranch: '',
    narrRemark: '',
    calcIn: 'NET AMT',
    commPercent: '',
    commAmt: '',
    postAccount: 'SUPPLIER',
    postLedger: 'NO',
    longNarration: '',
  });

  const [rows, setRows] = useState<PaymentAdjustmentRow[]>([createRow(1)]);
  const [selectedRowId, setSelectedRowId] = useState(rows[0].id);
  const [sundries, setSundries] = useState<Record<string, string>>(() =>
    Object.fromEntries(SUNDRY_FIELDS.map((f) => [f, '0.00'])),
  );

  const totals = useMemo(() => {
    const totalAdj = rows.reduce((s, r) => s + (parseFloat(r.adjAmount) || 0), 0);
    const totalBal = rows.reduce((s, r) => s + (parseFloat(r.billBalance) || 0), 0);
    return {
      adj: totalAdj.toFixed(2),
      bal: totalBal.toFixed(2),
    };
  }, [rows]);

  const updateField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleCellChange = (rowId: string, key: keyof PaymentAdjustmentRow, value: string) => {
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [key]: value } : r)));
  };

  const deleteRow = (rowId: string) => {
    if (rows.length <= 1) return;
    const remaining = rows
      .filter((r) => r.id !== rowId)
      .map((r, i) => ({ ...r, srNo: String(i + 1) }));
    setRows(remaining);
    setSelectedRowId(remaining[0].id);
  };

  const handleAction = (action: WorkspaceActionId) => {
    if (action === 'close') {
      onClose();
      return;
    }
    if (action === 'add' || action === 'new') {
      const next = createRow(rows.length + 1);
      setRows((prev) => [...prev, next]);
      setSelectedRowId(next.id);
      onStatusToast(`Added Payment Advise row #${rows.length + 1}.`);
      return;
    }
    if (action === 'delete') {
      deleteRow(selectedRowId);
      onStatusToast('Removed selected Payment Advise row.');
      return;
    }
    onStatusToast(`Payment Advise #${form.entryNo}: ${action.toUpperCase()} executed.`);
  };

  return (
    <div className="space-y-5 pb-4">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card>
          <CardHeader
            title="Party & Advise Info"
            icon="account_balance_wallet"
            action={<Badge tone="amber">Entry #{form.entryNo}</Badge>}
          />
          <div className="p-4 grid grid-cols-2 gap-3">
            <FormField id="pa-entry" label="Entry No." value={form.entryNo} onChange={updateField('entryNo')} highlight tabular />
            <FormField id="pa-date" label="Advise Date" value={form.adviseDate} onChange={updateField('adviseDate')} tabular />
            <FormField id="pa-no" label="Advise No." value={form.adviseNo} onChange={updateField('adviseNo')} />
            <FormField id="pa-mode" label="Payment Mode" value={form.paymentMode} onChange={updateField('paymentMode')} options={['NEFT/RTGS', 'CHEQUE', 'DD', 'CASH', 'UPI']} />
            <FormField id="pa-party" label="Party Name" value={form.partyName} onChange={updateField('partyName')} className="col-span-2" />
            <FormField id="pa-supp" label="Supplier Name" value={form.supplierName} onChange={updateField('supplierName')} className="col-span-2" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Instrument & Bank Details" icon="account_balance" />
          <div className="p-4 grid grid-cols-2 gap-3">
            <FormField id="pa-net" label="Net Amount" value={totals.adj} onChange={() => {}} readOnly tabular />
            <FormField id="pa-chq-no" label="Chq / DD No" value={form.chqNo} onChange={updateField('chqNo')} tabular />
            <FormField id="pa-chq-date" label="Chq / DD Date" value={form.chqDate} onChange={updateField('chqDate')} placeholder="DD/MM/YYYY" tabular />
            <FormField id="pa-bank" label="Bank / Branch" value={form.bankBranch} onChange={updateField('bankBranch')} />
            <FormField id="pa-remark" label="Narr / Remark" value={form.narrRemark} onChange={updateField('narrRemark')} className="col-span-2" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Commission & Ledger Posting" icon="settings_suggest" />
          <div className="p-4 grid grid-cols-2 gap-3">
            <FormField id="pa-calc-in" label="Calculation In" value={form.calcIn} onChange={updateField('calcIn')} options={['NET AMT', 'GROSS AMT']} />
            <FormField id="pa-comm-pct" label="Comm %" value={form.commPercent} onChange={updateField('commPercent')} tabular />
            <FormField id="pa-comm-amt" label="Comm. Amt" value={form.commAmt} onChange={updateField('commAmt')} tabular />
            <FormField id="pa-post-acc" label="Post Account" value={form.postAccount} onChange={updateField('postAccount')} options={['SUPPLIER', 'PARTY']} />
            <FormField id="pa-post-ldg" label="Post Ledger" value={form.postLedger} onChange={updateField('postLedger')} options={['NO', 'YES']} />
          </div>
        </Card>
      </div>

      {/* Main Adjustment Table + Sundry Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 flex flex-col">
          <CardHeader
            title="Bill Adjustment Grid"
            subtitle="Match against pending invoices or on-account advances"
            icon="receipt"
            action={
              <Button variant="outline" size="sm" icon="add" onClick={() => handleAction('add')}>
                Add Bill
              </Button>
            }
          />
          <div className="flex-1">
            <DataTable
              columns={COLUMNS}
              rows={rows}
              selectedRowId={selectedRowId}
              onSelectRow={setSelectedRowId}
              onCellChange={handleCellChange}
              onDeleteRow={deleteRow}
            />
          </div>
          <div className="p-4 border-t border-slate-100 bg-slate-50/70 space-y-3">
            <div className="flex flex-wrap items-center gap-6 text-xs">
              <span className="text-slate-600">
                Balance Amount: <strong className="font-mono text-slate-900">₹{totals.bal}</strong>
              </span>
              <span className="text-slate-600">
                Total Adjusted: <strong className="font-mono text-brand-700">₹{totals.adj}</strong>
              </span>
            </div>
            <FormField
              id="long-narration"
              label="Long Narration"
              value={form.longNarration}
              onChange={updateField('longNarration')}
              placeholder="Enter detailed payment narration for ledger voucher..."
            />
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader title="Add / Less Sundry Breakdown" subtitle="Deductions, TDS & claims" icon="list_alt" />
          <div className="p-4 grid grid-cols-2 gap-x-3 gap-y-2.5">
            {SUNDRY_FIELDS.map((field) => (
              <div key={field} className="flex flex-col gap-0.5">
                <label className="text-[11px] font-medium text-slate-500">{field}</label>
                <input
                  type="text"
                  value={sundries[field]}
                  onChange={(e) => setSundries((prev) => ({ ...prev, [field]: e.target.value }))}
                  className="h-8 rounded-lg border border-slate-200 px-2 text-right font-mono text-xs tabular-nums focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <WorkspaceActionBar
        entryLabel={`Payment Advise #${form.entryNo}`}
        hints={['F1 Next Step', 'F2 On A/c Detail', 'F6 On A/c List', 'F7 Item Detail']}
        onAction={handleAction}
      />
    </div>
  );
};
