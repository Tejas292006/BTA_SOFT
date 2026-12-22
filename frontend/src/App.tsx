import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/shell/AppShell';
import { MasterTabId, ScreenId } from './config/navigation';
import { FinishOfferWindow } from './features/finish-offer/FinishOfferWindow';
import { FinishSalesInvoiceWindow } from './features/finish-sales-invoice/FinishSalesInvoiceWindow';
import { GoodsReturnAdviseWindow } from './features/goods-return-advise/GoodsReturnAdviseWindow';
import { DashboardWorkspace } from './features/home/DashboardWorkspace';
import { AgentMasterWindow } from './features/masters/AgentMasterWindow';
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
import { fetchWorkspaceContext } from './lib/workspaceStore';

export const App: React.FC = () => {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [activeMasterTab, setActiveMasterTab] = useState<MasterTabId>('party');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetchWorkspaceContext().catch(() => {});
  }, []);

  const handleNavigate = useCallback((screen: ScreenId, masterTab?: MasterTabId) => {
    setActiveScreen(screen);
    if (masterTab) {
      setActiveMasterTab(masterTab);
    }
    setStatusMessage(null);
  }, []);

  const handleStatusToast = useCallback((message: string) => {
    setStatusMessage(message);
  }, []);

  useKeyboardShortcuts({
    isPaletteOpen,
    onTogglePalette: () => setIsPaletteOpen((o) => !o),
    onClosePalette: () => setIsPaletteOpen(false),
    onNavigate: handleNavigate,
    onStatusToast: handleStatusToast,
  });

  return (
    <AppShell
      activeScreen={activeScreen}
      isPaletteOpen={isPaletteOpen}
      statusMessage={statusMessage}
      onOpenPalette={() => setIsPaletteOpen(true)}
      onClosePalette={() => setIsPaletteOpen(false)}
      onDismissStatus={() => setStatusMessage(null)}
      onNavigate={handleNavigate}
      onStatusToast={handleStatusToast}
    >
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
      {activeScreen === 'party-master' && (
        <PartyMasterWindow
          onClose={() => handleNavigate('dashboard')}
          onStatusToast={handleStatusToast}
        />
      )}
      {activeScreen === 'supplier-master' && (
        <SupplierMasterWindow
          onClose={() => handleNavigate('dashboard')}
          onStatusToast={handleStatusToast}
        />
      )}
      {activeScreen === 'agent-master' && (
        <AgentMasterWindow
          onClose={() => handleNavigate('dashboard')}
          onStatusToast={handleStatusToast}
        />
      )}
      {activeScreen === 'item-master' && (
        <ItemMasterWindow
          onClose={() => handleNavigate('dashboard')}
          onStatusToast={handleStatusToast}
        />
      )}
      {activeScreen === 'cut-master' && (
        <CutMasterWindow
          onClose={() => handleNavigate('dashboard')}
          onStatusToast={handleStatusToast}
        />
      )}
      {activeScreen === 'transport-master' && (
        <TransportMasterWindow
          onClose={() => handleNavigate('dashboard')}
          onStatusToast={handleStatusToast}
        />
      )}
      {activeScreen === 'city-master' && (
        <CityMasterWindow
          onClose={() => handleNavigate('dashboard')}
          onStatusToast={handleStatusToast}
        />
      )}
      {activeScreen === 'state-master' && (
        <StateMasterWindow
          onClose={() => handleNavigate('dashboard')}
          onStatusToast={handleStatusToast}
        />
      )}
      {activeScreen === 'masters' && (
        <MastersWorkspace
          activeTab={activeMasterTab}
          onSelectTab={setActiveMasterTab}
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
    </AppShell>
  );
};

export default App;
