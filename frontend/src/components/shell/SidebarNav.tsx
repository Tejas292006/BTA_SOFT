import React from 'react';
import {
  COMMAND_PALETTE_ITEMS,
  MASTER_NAV_ITEMS,
  MasterTabId,
  PRIMARY_NAV_ITEMS,
  ScreenId,
} from '../../config/navigation';

interface SidebarNavProps {
  activeScreen: ScreenId;
  collapsed: boolean;
  onNavigate: (screen: ScreenId, masterTab?: MasterTabId) => void;
  onOpenPalette: () => void;
  onStatusToast: (message: string) => void;
}

/**
 * Modern collapsible SaaS sidebar grouping Overview, Data Entry modules, and quick Masters/Reports.
 */
export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeScreen,
  collapsed,
  onNavigate,
  onOpenPalette,
  onStatusToast,
}) => {
  const quickMasters = [
    ...PRIMARY_NAV_ITEMS.filter((i) => i.id === 'masters'),
    ...MASTER_NAV_ITEMS,
  ];
  const workspaceItems = PRIMARY_NAV_ITEMS.filter((i) => i.id !== 'masters');
  const quickReports = COMMAND_PALETTE_ITEMS.filter((i) => i.category === 'Reports & Utilities').slice(0, 3);

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 select-none">
      {/* Brand header */}
      <div className="h-14 px-3.5 flex items-center gap-2.5 border-b border-slate-800 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
          <span className="material-symbols-rounded text-[19px]" aria-hidden="true">
            texture
          </span>
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-white leading-tight truncate">
              Soft Tex <span className="text-emerald-400">PRO+</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">Bhavesh Textile Agency</div>
          </div>
        )}
      </div>

      {/* Quick Search Trigger */}
      {!collapsed && (
        <div className="px-3 pt-3 pb-1">
          <button
            type="button"
            onClick={onOpenPalette}
            className="w-full h-9 px-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 flex items-center justify-between text-xs text-slate-400 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-rounded text-[16px]" aria-hidden="true">
                search
              </span>
              <span>Quick jump...</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-900 text-[10px] font-mono text-slate-400 border border-slate-700">
              Ctrl+K
            </kbd>
          </button>
        </div>
      )}

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        <div>
          {!collapsed && (
            <div className="px-2 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Workspace
            </div>
          )}
          <div className="space-y-1">
            {workspaceItems.map((item) => {
              const isActive = item.targetScreen === activeScreen;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  onClick={() => item.targetScreen && onNavigate(item.targetScreen, item.masterTab)}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`material-symbols-rounded text-[18px] shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.shortcut && (
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {item.shortcut}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {!collapsed && (
          <>
            <div>
              <div className="px-2 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Masters
              </div>
              <div className="space-y-0.5">
                {quickMasters.map((item) => {
                  const isActive = item.targetScreen === activeScreen && item.targetScreen !== 'masters';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        item.targetScreen
                          ? onNavigate(item.targetScreen, item.masterTab)
                          : onStatusToast(`Opened ${item.label} preview (${item.shortcut ?? 'Menu'}).`)
                      }
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                        isActive
                          ? 'bg-brand-700 text-white font-medium shadow-sm'
                          : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span className="material-symbols-rounded text-[16px]" aria-hidden="true">
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.shortcut && (
                        <span className={`font-mono text-[10px] ${isActive ? 'text-white/80' : 'text-slate-500'}`}>
                          {item.shortcut}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="px-2 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Reports
              </div>
              <div className="space-y-0.5">
                {quickReports.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      item.targetScreen
                        ? onNavigate(item.targetScreen, item.masterTab)
                        : onStatusToast(`Opened ${item.label} preview (${item.shortcut ?? 'Menu'}).`)
                    }
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span className="material-symbols-rounded text-[16px]" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.shortcut && (
                      <span className="font-mono text-[10px] text-slate-500">{item.shortcut}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* System Status Footer */}
      <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400 shrink-0">
        {!collapsed ? (
          <div className="rounded-lg bg-slate-800/60 p-2.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">License Active</span>
              <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                User 1
              </span>
            </div>
            <div className="font-mono text-[10px] text-slate-400 truncate">
              DB: Agency_3_15420261639
            </div>
          </div>
        ) : (
          <div className="flex justify-center" title="License Active · User 1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          </div>
        )}
      </div>
    </div>
  );
};
