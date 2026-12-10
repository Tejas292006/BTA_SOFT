import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/shell/AppShell';
import { ScreenId } from './config/navigation';
import { FinishOfferWindow } from './features/finish-offer/FinishOfferWindow';
import { FinishSalesInvoiceWindow } from './features/finish-sales-invoice/FinishSalesInvoiceWindow';
import { GoodsReturnAdviseWindow } from './features/goods-return-advise/GoodsReturnAdviseWindow';
import { DashboardWorkspace } from './features/home/DashboardWorkspace';
import { PaymentAdviseWindow } from './features/payment-advise/PaymentAdviseWindow';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { fetchWorkspaceContext } from './lib/workspaceStore';

export const App: React.FC = () => {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetchWorkspaceContext().catch(() => {});
  }, []);

  const handleNavigate = useCallback((screen: ScreenId) => {
    setActiveScreen(screen);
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
