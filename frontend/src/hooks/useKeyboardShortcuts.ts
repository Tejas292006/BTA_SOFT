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

      // Replace Tab navigation with Enter key inside forms (unless handled earlier or in palette/textarea/button)
      if (
        e.key === 'Enter' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        !isPaletteOpen &&
        !e.defaultPrevented
      ) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'SELECT' ||
            target.getAttribute('data-form-select') === 'true')
        ) {
          const jumpId = target.getAttribute('data-enter-jump');
          if (jumpId) {
            const jumpEl = document.getElementById(jumpId);
            if (jumpEl && typeof jumpEl.focus === 'function') {
              e.preventDefault();
              jumpEl.focus();
              return;
            }
          }

          const focusables = Array.from(
            document.querySelectorAll<HTMLElement>(
              'input:not([type="hidden"]):not([type="file"]):not([disabled]):not([readonly]), select:not([disabled]), button[data-form-select="true"]:not([disabled]), button#workspace-save-btn:not([disabled])',
            ),
          ).filter((el) => el.offsetParent !== null && el.tabIndex !== -1);

          const currentIdx = focusables.indexOf(target);
          if (currentIdx !== -1 && currentIdx < focusables.length - 1) {
            e.preventDefault();
            focusables[currentIdx + 1].focus();
            return;
          }
        }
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
