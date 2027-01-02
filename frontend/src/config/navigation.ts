export type ScreenId =
  | 'dashboard'
  | 'finish-offer'
  | 'finish-sales-invoice'
  | 'party-master'
  | 'supplier-master'
  | 'agent-master'
  | 'item-master'
  | 'category-master'
  | 'cut-master'
  | 'transport-master'
  | 'city-master'
  | 'state-master'
  | 'bank-master'
  | 'masters'
  | 'payment-advise'
  | 'goods-return-advise';

export type MasterTabId =
  | 'party'
  | 'supplier'
  | 'item'
  | 'category'
  | 'cut'
  | 'city'
  | 'state'
  | 'unit'
  | 'transport'
  | 'broker'
  | 'payment-mode'
  | 'bank'
  | 'sample-type'
  | 'sundry'
  | 'narration';

export type F2FieldKind =
  | 'party'
  | 'supplier'
  | 'agent'
  | 'suppAgent'
  | 'subAgent'
  | 'salesMan'
  | 'transport'
  | 'city'
  | 'state'
  | 'item'
  | 'category'
  | 'cut'
  | 'unit'
  | 'paymentMode'
  | 'bank'
  | 'sampleType'
  | 'sundry'
  | 'narration';

export interface F2OpenRequest {
  fieldKind: F2FieldKind;
  returnFocusId?: string;
  onSelectCreated?: (item: Record<string, unknown>) => void;
}

export interface NavEntryItem {
  id: string;
  label: string;
  description?: string;
  icon: string;
  shortcut?: string;
  category: 'Overview' | 'Data Entry' | 'Masters' | 'Reports & Utilities';
  targetScreen?: ScreenId;
  masterTab?: MasterTabId;
}

export const SCREEN_META: Record<
  ScreenId,
  { title: string; subtitle: string; icon: string; badge: string }
> = {
  dashboard: {
    title: 'Workspace Overview',
    subtitle: 'Bhavesh Textile Agency · FY 01/04/2026 – 31/03/2027',
    icon: 'space_dashboard',
    badge: 'PRO+ v15.5.1',
  },
  'finish-offer': {
    title: 'Finish Offer',
    subtitle: 'Create and manage finished fabric offers & shade instructions',
    icon: 'local_offer',
    badge: 'Ctrl+L',
  },
  'finish-sales-invoice': {
    title: 'Finish Sales Invoice',
    subtitle: 'Bill dispatch items, bales, sundry charges & net receivables',
    icon: 'receipt_long',
    badge: 'Ctrl+F',
  },
  masters: {
    title: 'Master Registers',
    subtitle: 'Manage interconnected database masters for orders, billing, units & parties',
    icon: 'database',
    badge: 'Masters',
  },
  'party-master': {
    title: 'Party Master',
    subtitle: 'Manage party accounts, bank details, limits, terms & defaults',
    icon: 'person',
    badge: 'Ctrl+A',
  },
  'supplier-master': {
    title: 'Supplier Master',
    subtitle: 'Manage supplier / mill accounts, agents, transport & bank details',
    icon: 'badge',
    badge: 'Ctrl+B',
  },
  'agent-master': {
    title: 'Agent Master',
    subtitle: 'Manage agents, sub-agents, mill agents, commission & tax details',
    icon: 'handshake',
    badge: 'Agent',
  },
  'item-master': {
    title: 'Item Master',
    subtitle: 'Manage fabric qualities, rate slabs, shrink/weight specs & images',
    icon: 'inventory_2',
    badge: 'Ctrl+D',
  },
  'category-master': {
    title: 'Category Master',
    subtitle: 'Manage item & cut categories (Group Name in Item Master)',
    icon: 'category',
    badge: 'Category',
  },
  'cut-master': {
    title: 'Cut Master',
    subtitle: 'Manage fabric cut names, units, cut types & display order',
    icon: 'content_cut',
    badge: 'Cut',
  },
  'transport-master': {
    title: 'Transport Master',
    subtitle: 'Manage transporters, routes, GSTIN & contact details',
    icon: 'local_shipping',
    badge: 'Transport',
  },
  'city-master': {
    title: 'City Master',
    subtitle: 'Manage cities linked to State Master with STD & PIN codes',
    icon: 'location_city',
    badge: 'City',
  },
  'state-master': {
    title: 'State Master',
    subtitle: 'Manage states, countries & GST state codes',
    icon: 'map',
    badge: 'State',
  },
  'bank-master': {
    title: 'Bank Master',
    subtitle: 'Manage bank names & branches linked to Payment Advise',
    icon: 'account_balance',
    badge: 'Bank',
  },
  'payment-advise': {
    title: 'Payment Advise',
    subtitle: 'Reconcile party bills, sundry deductions & payment modes',
    icon: 'payments',
    badge: 'Ctrl+M',
  },
  'goods-return-advise': {
    title: 'Goods Return Advise',
    subtitle: 'Record returned lots, GST adjustments & bill settlements',
    icon: 'assignment_return',
    badge: 'Ctrl+S',
  },
};

export const PRIMARY_NAV_ITEMS: NavEntryItem[] = [
  {
    id: 'overview',
    label: 'Dashboard',
    description: 'Overview & system status',
    icon: 'space_dashboard',
    shortcut: 'ESC',
    category: 'Overview',
    targetScreen: 'dashboard',
  },
  {
    id: 'finish-offer',
    label: 'Finish Offer',
    description: 'Order & shade entry',
    icon: 'local_offer',
    shortcut: 'Ctrl+L',
    category: 'Data Entry',
    targetScreen: 'finish-offer',
  },
  {
    id: 'finish-sales-invoice',
    label: 'Finish Sales Invoice',
    description: 'Sales billing & sundry',
    icon: 'receipt_long',
    shortcut: 'Ctrl+F',
    category: 'Data Entry',
    targetScreen: 'finish-sales-invoice',
  },
  {
    id: 'masters',
    label: 'All Masters',
    description: 'Feed parties, items, units, cities & more',
    icon: 'database',
    category: 'Masters',
    targetScreen: 'masters',
    masterTab: 'party',
  },
  {
    id: 'payment-advise',
    label: 'Payment Advise',
    description: 'Bill adjustments & mode',
    icon: 'payments',
    shortcut: 'Ctrl+M',
    category: 'Data Entry',
    targetScreen: 'payment-advise',
  },
  {
    id: 'goods-return-advise',
    label: 'Goods Return Advise',
    description: 'Returns & GST credits',
    icon: 'assignment_return',
    shortcut: 'Ctrl+S',
    category: 'Data Entry',
    targetScreen: 'goods-return-advise',
  },
];

export const MASTER_NAV_ITEMS: NavEntryItem[] = [
  { id: 'party-master', label: 'Party Master', icon: 'person', shortcut: 'Ctrl+A', category: 'Masters', targetScreen: 'party-master' },
  { id: 'supp-master', label: 'Supplier Master', icon: 'badge', shortcut: 'Ctrl+B', category: 'Masters', targetScreen: 'supplier-master' },
  { id: 'agent-master', label: 'Agent Master', icon: 'handshake', category: 'Masters', targetScreen: 'agent-master' },
  { id: 'item-master', label: 'Item Master', icon: 'inventory_2', shortcut: 'Ctrl+D', category: 'Masters', targetScreen: 'item-master' },
  { id: 'category-master', label: 'Category Master', icon: 'category', category: 'Masters', targetScreen: 'category-master' },
  { id: 'cut-master', label: 'Cut Master', icon: 'content_cut', category: 'Masters', targetScreen: 'cut-master' },
  { id: 'transport-master', label: 'Transport Master', icon: 'local_shipping', category: 'Masters', targetScreen: 'transport-master' },
  { id: 'city-master', label: 'City Master', icon: 'location_city', category: 'Masters', targetScreen: 'city-master' },
  { id: 'state-master', label: 'State Master', icon: 'map', category: 'Masters', targetScreen: 'state-master' },
  { id: 'unit-master', label: 'Unit Master (cm, m, mtr)', icon: 'straighten', category: 'Masters', targetScreen: 'masters', masterTab: 'unit' },
  { id: 'payment-mode-master', label: 'Payment Mode Master', icon: 'credit_card', category: 'Masters', targetScreen: 'masters', masterTab: 'payment-mode' },
  { id: 'bank-master', label: 'Bank Master', icon: 'account_balance', category: 'Masters', targetScreen: 'bank-master' },
  { id: 'sample-type-master', label: 'Sample Type Master', icon: 'style', category: 'Masters', targetScreen: 'masters', masterTab: 'sample-type' },
  { id: 'sundry-master', label: 'Sundry Charge Master', icon: 'tune', category: 'Masters', targetScreen: 'masters', masterTab: 'sundry' },
  { id: 'narration-master', label: 'Terms & Narration Master', icon: 'notes', category: 'Masters', targetScreen: 'masters', masterTab: 'narration' },
];

export const COMMAND_PALETTE_ITEMS: NavEntryItem[] = [
  ...PRIMARY_NAV_ITEMS,
  ...MASTER_NAV_ITEMS,
  { id: 'mill-master', label: 'Mill / Weaver Master', icon: 'factory', category: 'Masters' },
  { id: 'account-master', label: 'Account / Ledger Master', icon: 'account_balance', category: 'Masters' },
  { id: 'opening-balance', label: 'Opening Balance', icon: 'balance', category: 'Masters' },
  { id: 'company-profile', label: 'Company Profile', icon: 'domain', category: 'Masters' },
  { id: 'yarn-order', label: 'Yarn Order', icon: 'gesture', category: 'Data Entry' },
  { id: 'yarn-sales-invoice', label: 'Yarn Sales Invoice', icon: 'description', category: 'Data Entry' },
  { id: 'grey-bill', label: 'Grey Bill', icon: 'article', shortcut: 'Ctrl+G', category: 'Data Entry' },
  { id: 'desp-advise-party', label: 'Despatch Advise (Party)', icon: 'send', category: 'Data Entry' },
  { id: 'desp-advise-agent', label: 'Despatch Advise (Agent)', icon: 'forward_to_inbox', category: 'Data Entry' },
  { id: 'jv-entry', label: 'JV Entry', icon: 'swap_horiz', category: 'Data Entry' },
  { id: 'gst-dr-cr-note', label: 'GST Dr Note / Cr Note', icon: 'request_quote', category: 'Data Entry' },
  { id: 'ledger-display', label: 'Ledger Display', icon: 'menu_book', shortcut: 'Ctrl+X', category: 'Reports & Utilities' },
  { id: 'outstanding', label: 'Outstanding', icon: 'account_balance_wallet', shortcut: 'Ctrl+O', category: 'Reports & Utilities' },
  { id: 'sales-reports', label: 'Sales Reports', icon: 'analytics', shortcut: 'Ctrl+P', category: 'Reports & Utilities' },
  { id: 'daily-summary', label: 'Daily Summary', icon: 'summarize', shortcut: 'Ctrl+R', category: 'Reports & Utilities' },
  { id: 'backup-data', label: 'Backup Database', icon: 'cloud_upload', category: 'Reports & Utilities' },
];
