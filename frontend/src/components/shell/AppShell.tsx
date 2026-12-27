import React, { useState } from 'react';
import { MasterTabId, ScreenId } from '../../config/navigation';
import { CommandPalette } from './CommandPalette';
import { SidebarNav } from './SidebarNav';
import { TopHeader } from './TopHeader';

interface AppShellProps {
  activeScreen: ScreenId;
  isPaletteOpen: boolean;
  statusMessage: string | null;
  onOpenPalette: () => void;
  onClosePalette: () => void;
  onDismissStatus: () => void;
  onNavigate: (screen: ScreenId, masterTab?: MasterTabId) => void;
  onStatusToast: (message: string) => void;
  children: React.ReactNode;
}

/**
 * Modern responsive application shell featuring collapsible sidebar, mobile drawer,
 * top bar, Ctrl+K command palette, and toast notifications.
 */
export const AppShell: React.FC<AppShellProps> = ({
  activeScreen,
  isPaletteOpen,
  statusMessage,
  onOpenPalette,
  onClosePalette,
  onDismissStatus,
  onNavigate,
  onStatusToast,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        } sticky top-0 h-screen`}
      >
        <SidebarNav
          activeScreen={activeScreen}
          collapsed={sidebarCollapsed}
          onNavigate={onNavigate}
          onOpenPalette={onOpenPalette}
          onStatusToast={onStatusToast}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]" />
          <div
            className="relative w-64 max-w-[80vw] h-full z-50"
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarNav
              activeScreen={activeScreen}
              collapsed={false}
              onNavigate={(screen, masterTab) => {
                setMobileMenuOpen(false);
                onNavigate(screen, masterTab);
              }}
              onOpenPalette={() => {
                setMobileMenuOpen(false);
                onOpenPalette();
              }}
              onStatusToast={(msg) => {
                setMobileMenuOpen(false);
                onStatusToast(msg);
              }}
            />
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 lg:overflow-hidden">
        <TopHeader
          activeScreen={activeScreen}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenPalette={onOpenPalette}
        />

        <main className="flex-1 min-h-0 p-2 w-full flex flex-col overflow-visible lg:overflow-hidden">
          {children}
        </main>
      </div>

      <CommandPalette
        open={isPaletteOpen}
        onClose={onClosePalette}
        onNavigate={onNavigate}
        onStatusToast={onStatusToast}
      />

      {statusMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-md bg-slate-900 text-white rounded-xl border border-slate-700 px-4 py-3 shadow-elevated flex items-center gap-3 text-xs"
        >
          <span className="material-symbols-rounded text-[18px] text-emerald-400 shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="flex-1">{statusMessage}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={onDismissStatus}
            className="text-slate-400 hover:text-white"
          >
            <span className="material-symbols-rounded text-[16px]">close</span>
          </button>
        </div>
      )}
    </div>
  );
};
