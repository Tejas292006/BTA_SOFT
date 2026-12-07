import React from 'react';
import { SCREEN_META, ScreenId } from '../../config/navigation';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface TopHeaderProps {
  activeScreen: ScreenId;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onOpenPalette: () => void;
}

/**
 * Clean top application bar with module breadcrumb, command search, and financial year status.
 */
export const TopHeader: React.FC<TopHeaderProps> = ({
  activeScreen,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
  onOpenPalette,
}) => {
  const meta = SCREEN_META[activeScreen];

  return (
    <header className="h-14 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={onOpenMobileMenu}
          className="lg:hidden w-9 h-9 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-50"
        >
          <span className="material-symbols-rounded text-[20px]">menu</span>
        </button>

        <button
          type="button"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={onToggleSidebar}
          className="hidden lg:inline-flex w-8 h-8 rounded-lg border border-slate-200 items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
        >
          <span className="material-symbols-rounded text-[18px]">
            {sidebarCollapsed ? 'dock_to_right' : 'dock_to_left'}
          </span>
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 hidden sm:inline-flex items-center justify-center shrink-0">
            <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
              {meta.icon}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                {meta.title}
              </h1>
              <Badge tone="brand" className="hidden sm:inline-flex">
                {meta.badge}
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500 truncate hidden md:block">{meta.subtitle}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
          <span className="material-symbols-rounded text-[15px] text-teal-600" aria-hidden="true">
            calendar_month
          </span>
          <span className="font-medium text-slate-800">BHAVESH TEXTILE AGENCY</span>
          <span className="text-slate-300">|</span>
          <span className="font-mono text-[11px]">FY 2026–27</span>
        </div>

        <Button variant="outline" size="sm" icon="search" onClick={onOpenPalette}>
          <span className="hidden sm:inline">Search</span>
          <kbd className="hidden md:inline-block ml-1 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-500">
            Ctrl+K
          </kbd>
        </Button>
      </div>
    </header>
  );
};
