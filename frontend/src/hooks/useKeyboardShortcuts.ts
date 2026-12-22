import { useEffect } from 'react';
import { MasterTabId, ScreenId } from '../config/navigation';

interface UseKeyboardShortcutsOptions {
  isPaletteOpen: boolean;
  onTogglePalette: () => void;
  onClosePalette: () => void;
  onNavigate: (screen: ScreenId, masterTab?: MasterTabId) => void;
  onEscapeBack?: () => void;
  onStatusToast: (message: string) => void;
}

/**
 * Handles global Soft Tex keyboard shortcuts (Ctrl+K Command Palette, Ctrl+L/F/M/S modules, ESC back).
 */
export function useKeyboardShortcuts({
  isPaletteOpen,
  onTogglePalette,
  onClosePalette,
  onNavigate,
  onEscapeBack,
  onStatusToast,
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPaletteOpen) {
          onClosePalette();
        } else if (onEscapeBack) {
          onEscapeBack();
        } else {
          onNavigate('dashboard');
        }
        return;
      }

      if (!(e.ctrlKey || e.metaKey)) return;

      const key = e.key.toLowerCase();
      switch (key) {
        case 'k':
          e.preventDefault();
          onTogglePalette();
          break;
        case 'l':
          e.preventDefault();
          onClosePalette();
          onNavigate('finish-offer');
          break;
        case 'f':
          e.preventDefault();
          onClosePalette();
          onNavigate('finish-sales-invoice');
          break;
        case 'm':
        case 'n':
          e.preventDefault();
          onClosePalette();
          onNavigate('payment-advise');
          break;
        case 's':
          e.preventDefault();
          onClosePalette();
          onNavigate('goods-return-advise');
          break;
        case 'a':
          e.preventDefault();
          onClosePalette();
          onNavigate('party-master');
          break;
        case 'b':
          e.preventDefault();
          onClosePalette();
          onNavigate('supplier-master');
          break;
        case 'd':
          e.preventDefault();
          onClosePalette();
          onNavigate('item-master');
          break;
        case 'o':
        case 'p':
        case 'r':
        case 'x':
        case 'g':
          e.preventDefault();
          onStatusToast(`Shortcut Ctrl+${key.toUpperCase()} triggered — Report module ready for integration.`);
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPaletteOpen, onTogglePalette, onClosePalette, onNavigate, onEscapeBack, onStatusToast]);
}
