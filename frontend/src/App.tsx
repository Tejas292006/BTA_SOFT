import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/shell/AppShell';
import { F2FieldKind, F2OpenRequest, MasterTabId, ScreenId } from './config/navigation';
import { FinishOfferWindow } from './features/finish-offer/FinishOfferWindow';
import { FinishSalesInvoiceWindow } from './features/finish-sales-invoice/FinishSalesInvoiceWindow';
import { GoodsReturnAdviseWindow } from './features/goods-return-advise/GoodsReturnAdviseWindow';
import { DashboardWorkspace } from './features/home/DashboardWorkspace';
import { AgentMasterWindow } from './features/masters/AgentMasterWindow';
import { BankMasterWindow } from './features/masters/BankMasterWindow';
import { CategoryMasterWindow } from './features/masters/CategoryMasterWindow';
import { CityMasterWindow } from './features/masters/CityMasterWindow';
import { CutMasterWindow } from './features/masters/CutMasterWindow';
import { ItemMasterWindow } from './features/masters/ItemMasterWindow';
import { MastersWorkspace } from './features/masters/MastersWorkspace';
import { PartyMasterWindow } from './features/masters/PartyMasterWindow';
import { StateMasterWindow } from './features/masters/StateMasterWindow';
import { SupplierMasterWindow } from './features/masters/SupplierMasterWindow';
import { TransportMasterWindow } from './features/masters/TransportMasterWindow';
import { PaymentAdviseWindow } from './features/payment-advise/PaymentAdviseWindow';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { F2Provider } from './lib/f2Context';
import { fetchWorkspaceContext } from './lib/workspaceStore';

interface F2StackEntry {
  id: number;
  request: F2OpenRequest;
  screen: ScreenId;
  masterTab?: MasterTabId;
  defaultAgentFor?: string;
}

function resolveF2Target(fieldKind: F2FieldKind): {
  screen: ScreenId;
  masterTab?: MasterTabId;
  defaultAgentFor?: string;
} {
  switch (fieldKind) {
    case 'party':
      return { screen: 'party-master' };
    case 'supplier':
      return { screen: 'supplier-master' };
    case 'agent':
      return { screen: 'agent-master', defaultAgentFor: 'PARTY' };
    case 'suppAgent':
      return { screen: 'agent-master', defaultAgentFor: 'SUPPLIER' };
    case 'subAgent':
      return { screen: 'agent-master', defaultAgentFor: 'SUB_AGENT' };
    case 'salesMan':
      return { screen: 'agent-master', defaultAgentFor: 'SALESMAN' };
    case 'item':
      return { screen: 'item-master' };
    case 'category':
      return { screen: 'category-master' };
    case 'cut':
      return { screen: 'cut-master' };
    case 'transport':
      return { screen: 'transport-master' };
    case 'city':
      return { screen: 'city-master' };
    case 'state':
      return { screen: 'state-master' };
    case 'bank':
      return { screen: 'bank-master' };
    case 'unit':
      return { screen: 'masters', masterTab: 'unit' };
    case 'paymentMode':
      return { screen: 'masters', masterTab: 'payment-mode' };
    case 'sampleType':
      return { screen: 'masters', masterTab: 'sample-type' };
    case 'sundry':
      return { screen: 'masters', masterTab: 'sundry' };
    case 'narration':
      return { screen: 'masters', masterTab: 'narration' };
  }
}

export const App: React.FC = () => {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [activeMasterTab, setActiveMasterTab] = useState<MasterTabId>('party');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [f2Stack, setF2Stack] = useState<F2StackEntry[]>([]);
  const f2IdCounterRef = useRef(1);

  useEffect(() => {
    void fetchWorkspaceContext().catch(() => {});
  }, []);

  const handleNavigate = useCallback((screen: ScreenId, masterTab?: MasterTabId) => {
    setF2Stack([]);
    setActiveScreen(screen);
    if (masterTab) {
      setActiveMasterTab(masterTab);
    }
    setStatusMessage(null);
    window.setTimeout(() => {
      const firstFieldByScreen: Partial<Record<ScreenId, string>> = {
        'finish-offer': 'entry-no',
        'finish-sales-invoice': 'inv-entry',
        'payment-advise': 'pa-entry',
        'party-master': 'pm-name',
        'supplier-master': 'sm-name',
        'agent-master': 'am-name',
        'item-master': 'im-name',
        'category-master': 'cat-name',
        'cut-master': 'cut-name',
        'transport-master': 'tr-name',
        'city-master': 'city-name',
        'bank-master': 'bank-name',
      };
      const targetId = firstFieldByScreen[screen];
      if (targetId) {
        document.getElementById(targetId)?.focus();
      }
    }, 60);
  }, []);

  const handleStatusToast = useCallback((message: string) => {
    setStatusMessage(message);
  }, []);

  const restoreFocusById = useCallback((focusId?: string) => {
    if (!focusId) return;
    window.setTimeout(() => {
      const el = document.getElementById(focusId);
      if (el && typeof el.focus === 'function') {
        el.focus();
      }
    }, 50);
  }, []);

  const popF2Stack = useCallback(
    (savedItem?: Record<string, unknown>) => {
      setF2Stack((prev) => {
        if (prev.length === 0) return prev;
        const top = prev[prev.length - 1];
        if (savedItem && top.request.onSelectCreated) {
          window.setTimeout(() => {
            top.request.onSelectCreated?.(savedItem);
          }, 0);
        }
        restoreFocusById(top.request.returnFocusId);
        return prev.slice(0, -1);
      });
    },
    [restoreFocusById],
  );

  const openF2Master = useCallback((request: F2OpenRequest) => {
    const target = resolveF2Target(request.fieldKind);
    const id = f2IdCounterRef.current++;
    setF2Stack((prev) => [...prev, { id, request, ...target }]);
    setStatusMessage('F2 Master opened — save a record or press Esc / Close to continue where you stopped.');
  }, []);

  useKeyboardShortcuts({
    isPaletteOpen,
    onTogglePalette: () => setIsPaletteOpen((o) => !o),
    onClosePalette: () => setIsPaletteOpen(false),
    onNavigate: handleNavigate,
    onEscapeBack: f2Stack.length > 0 ? () => popF2Stack() : undefined,
    onStatusToast: handleStatusToast,
  });

  const isOverlayActive = f2Stack.length > 0;
  const visibleScreen: ScreenId = isOverlayActive ? f2Stack[f2Stack.length - 1].screen : activeScreen;

  const renderMasterScreen = (
    screen: ScreenId,
    options: {
      masterTab: MasterTabId;
      onSelectTab: (tab: MasterTabId) => void;
      onClose: () => void;
      onRecordSaved?: (item: Record<string, unknown>) => void;
      defaultAgentFor?: string;
    },
  ) => {
    switch (screen) {
      case 'party-master':
        return (
          <PartyMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'supplier-master':
        return (
          <SupplierMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'agent-master':
        return (
          <AgentMasterWindow
            defaultAgentFor={options.defaultAgentFor}
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'item-master':
        return (
          <ItemMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'category-master':
        return (
          <CategoryMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'cut-master':
        return (
          <CutMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'transport-master':
        return (
          <TransportMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'city-master':
        return (
          <CityMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'state-master':
        return (
          <StateMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'bank-master':
        return (
          <BankMasterWindow
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      case 'masters':
        return (
          <MastersWorkspace
            activeTab={options.masterTab}
            onSelectTab={options.onSelectTab}
            onClose={options.onClose}
            onStatusToast={handleStatusToast}
            onRecordSaved={options.onRecordSaved}
          />
        );
      default:
        return null;
    }
  };

  return (
    <F2Provider openF2Master={openF2Master}>
      <AppShell
        activeScreen={visibleScreen}
        isPaletteOpen={isPaletteOpen}
        statusMessage={statusMessage}
        onOpenPalette={() => setIsPaletteOpen(true)}
        onClosePalette={() => setIsPaletteOpen(false)}
        onDismissStatus={() => setStatusMessage(null)}
        onNavigate={handleNavigate}
        onStatusToast={handleStatusToast}
      >
        {/* Keep base screen mounted when F2 master stack is open so unsaved form state is preserved */}
        <div className={!isOverlayActive ? 'h-full flex flex-col min-h-0' : 'hidden'}>
          {activeScreen === 'dashboard' && (
            <DashboardWorkspace
              onNavigate={handleNavigate}
              onOpenPalette={() => setIsPaletteOpen(true)}
              onStatusToast={handleStatusToast}
            />
          )}
          {activeScreen === 'finish-offer' && (
            <FinishOfferWindow
              onClose={() => handleNavigate('dashboard')}
              onStatusToast={handleStatusToast}
            />
          )}
          {activeScreen === 'finish-sales-invoice' && (
            <FinishSalesInvoiceWindow
              onClose={() => handleNavigate('dashboard')}
              onStatusToast={handleStatusToast}
            />
          )}
          {activeScreen === 'payment-advise' && (
            <PaymentAdviseWindow
              onClose={() => handleNavigate('dashboard')}
              onStatusToast={handleStatusToast}
            />
          )}
          {activeScreen === 'goods-return-advise' && (
            <GoodsReturnAdviseWindow
              onClose={() => handleNavigate('dashboard')}
              onStatusToast={handleStatusToast}
            />
          )}
          {renderMasterScreen(activeScreen, {
            masterTab: activeMasterTab,
            onSelectTab: setActiveMasterTab,
            onClose: () => handleNavigate('dashboard'),
          })}
        </div>

        {/* Render each suspended/active F2 master overlay layer */}
        {f2Stack.map((entry, index) => {
          const isTop = index === f2Stack.length - 1;
          return (
            <div key={entry.id} className={isTop ? 'h-full flex flex-col min-h-0' : 'hidden'}>
              {isTop && (
                <div className="mb-2 shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px] text-amber-700">keyboard_return</span>
                    <span>
                      <strong>F2 Master Mode</strong> — Save a record to select it automatically, or click{' '}
                      <strong>Back to Form</strong> / press <kbd className="rounded border border-amber-300 bg-white px-1 py-0.5 text-[10px]">Esc</kbd> to resume where you stopped.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => popF2Stack()}
                    className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                    Back to Form
                  </button>
                </div>
              )}
              <div className="flex-1 min-h-0">
                {renderMasterScreen(entry.screen, {
                  masterTab: entry.masterTab ?? 'party',
                  defaultAgentFor: entry.defaultAgentFor,
                  onSelectTab: (tab) => {
                    setF2Stack((prev) =>
                      prev.map((item) => (item.id === entry.id ? { ...item, masterTab: tab } : item)),
                    );
                  },
                  onClose: () => popF2Stack(),
                  onRecordSaved: (saved) => popF2Stack(saved),
                })}
              </div>
            </div>
          );
        })}
      </AppShell>
    </F2Provider>
  );
};

export default App;
