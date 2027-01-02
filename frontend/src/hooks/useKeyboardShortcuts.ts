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

      // F1 jumps directly to the next major section (Header -> Line Items -> Sundry/Terms -> Save button)
      if ((e.key === 'F1' || e.code === 'F1') && !isPaletteOpen) {
        e.preventDefault();
        const sections = Array.from(
          document.querySelectorAll<HTMLElement>('[data-f1-section="true"]'),
        ).filter((el) => el.offsetParent !== null);
        const saveBtn = document.getElementById('workspace-save-btn');
        if (saveBtn && saveBtn.offsetParent !== null) {
          sections.push(saveBtn);
        }
        if (sections.length === 0) return;

        const active = document.activeElement as HTMLElement | null;
        let currentIdx = -1;
        if (active) {
          const exactIdx = sections.indexOf(active);
          if (exactIdx !== -1) {
            currentIdx = exactIdx;
          } else {
            for (let i = sections.length - 1; i >= 0; i -= 1) {
              if (sections[i].contains(active)) {
                currentIdx = i;
                break;
              }
            }
          }
        }
        const nextSection = sections[(currentIdx + 1) % sections.length];
        const targetEl =
          nextSection.matches('button, input, select')
            ? nextSection
            : nextSection.querySelector<HTMLElement>(
                'input:not([type="hidden"]):not([type="file"]):not([disabled]):not([readonly]), select:not([disabled]), button[data-form-select="true"]:not([disabled]), button#workspace-save-btn:not([disabled])',
              );
        targetEl?.focus();
        return;
      }

      // Disable Tab key navigation everywhere — only Enter should advance between fields
      if (e.key === 'Tab' && !isPaletteOpen) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'SELECT' ||
            target.tagName === 'TEXTAREA' ||
            target.getAttribute('data-form-select') === 'true')
        ) {
          e.preventDefault();
          return;
        }
      }

      // Block leaving a field that currently has a validation error (Enter / Arrows)
      if (
        (e.key === 'Tab' ||
          e.key === 'Enter' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowUp') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isPaletteOpen &&
        !e.defaultPrevented
      ) {
        const target = e.target as HTMLElement | null;
        if (target && target.getAttribute('data-error') === 'true') {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            const isText =
              target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'text';
            if (isText) {
              // Allow moving cursor inside the field to fix the error
              const inp = target as HTMLInputElement;
              const atStart = (inp.selectionStart ?? 0) === 0 && (inp.selectionEnd ?? 0) === 0;
              const atEnd =
                (inp.selectionStart ?? 0) === inp.value.length &&
                (inp.selectionEnd ?? 0) === inp.value.length;
              if ((e.key === 'ArrowLeft' && !atStart) || (e.key === 'ArrowRight' && !atEnd)) {
                return;
              }
            }
          }
          e.preventDefault();
          onStatusToast('Please fix the error in this field before moving to the next column.');
          return;
        }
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
          // Only open native <select> on Enter if it currently has NO value; otherwise advance to next column
          if (target.tagName === 'SELECT') {
            const sel = target as HTMLSelectElement;
            if (!sel.value.trim() && sel.dataset.enterOpened !== 'true') {
              try {
                (sel as HTMLSelectElement & { showPicker?: () => void }).showPicker?.();
                sel.dataset.enterOpened = 'true';
                e.preventDefault();
                return;
              } catch {
                // Browser blocked showPicker; fall through to compulsory check / advance
              }
            }
            delete sel.dataset.enterOpened;
          }

          const jumpId = target.getAttribute('data-enter-jump');
          if (target.getAttribute('data-required') === 'true') {
            const rawVal =
              target.getAttribute('data-form-select') === 'true'
                ? (target.getAttribute('data-value') ?? '').trim()
                : ((target as HTMLInputElement | HTMLSelectElement).value ?? '').trim();
            if (!rawVal) {
              e.preventDefault();
              onStatusToast('This field is compulsory — please fill or select a value first.');
              return;
            }
            if (target.getAttribute('data-positive') === 'true' && !(parseFloat(rawVal) > 0)) {
              e.preventDefault();
              onStatusToast('Please enter a value greater than 0 before moving ahead.');
              return;
            }
          }
          if (jumpId) {
            const jumpEl = document.getElementById(jumpId);
            if (jumpEl && typeof jumpEl.focus === 'function') {
              e.preventDefault();
              jumpEl.focus();
              return;
            }
          }

          // Include readonly inputs when locating current index so Enter works from Entry No.
          const allControls = Array.from(
            document.querySelectorAll<HTMLElement>(
              'input:not([type="hidden"]):not([type="file"]):not([disabled]), select:not([disabled]), button[data-form-select="true"]:not([disabled]), button#workspace-save-btn:not([disabled])',
            ),
          ).filter((el) => el.offsetParent !== null && el.tabIndex !== -1);

          const currentIdx = allControls.indexOf(target);
          if (currentIdx !== -1) {
            for (let i = currentIdx + 1; i < allControls.length; i += 1) {
              const candidate = allControls[i];
              if (candidate.tagName === 'INPUT' && (candidate as HTMLInputElement).readOnly) {
                continue;
              }
              e.preventDefault();
              candidate.focus();
              return;
            }
          }
        }
      }

      // Arrow key navigation (Up/Down/Left/Right) across form fields and DataTable grid cells
      if (
        (e.key === 'ArrowRight' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowUp') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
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
          const isTextInput =
            target.tagName === 'INPUT' &&
            ((target as HTMLInputElement).type === 'text' ||
              (target as HTMLInputElement).type === 'search' ||
              (target as HTMLInputElement).type === 'email' ||
              (target as HTMLInputElement).type === 'tel');
          const isDateInput =
            target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'date';
          const isSelect =
            target.tagName === 'SELECT' || target.getAttribute('data-form-select') === 'true';

          // Don't hijack cursor movement inside non-empty text unless at start/end edge
          if (isTextInput && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
            const inp = target as HTMLInputElement;
            const start = inp.selectionStart ?? 0;
            const end = inp.selectionEnd ?? 0;
            const atStart = start === 0 && end === 0;
            const atEnd = start === inp.value.length && end === inp.value.length;
            if (e.key === 'ArrowLeft' && !atStart) return;
            if (e.key === 'ArrowRight' && !atEnd) return;
          }

          if (isDateInput && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
            return;
          }

          // Vertical arrows inside a DataTable row jump to the same column in next/previous row
          const cellTd = target.closest('td');
          const cellTr = target.closest('tr');
          if (cellTd && cellTr && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && !isSelect) {
            const colIndex = Array.from(cellTr.children).indexOf(cellTd);
            const nextTr =
              e.key === 'ArrowDown'
                ? (cellTr.nextElementSibling as HTMLElement | null)
                : (cellTr.previousElementSibling as HTMLElement | null);
            if (nextTr && colIndex >= 0 && nextTr.children[colIndex]) {
              const targetCtrl = nextTr.children[colIndex].querySelector<HTMLElement>(
                'input:not([disabled]):not([readonly]), select:not([disabled])',
              );
              if (targetCtrl) {
                e.preventDefault();
                targetCtrl.focus();
                return;
              }
            }
          }

          // Don't hijack Up/Down inside <select> so option selection keeps working naturally
          if (isSelect && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            return;
          }

          // Horizontal (Left/Right) or vertical (non-table Up/Down) movement between focusable fields
          const focusables = Array.from(
            document.querySelectorAll<HTMLElement>(
              'input:not([type="hidden"]):not([type="file"]):not([disabled]):not([readonly]), select:not([disabled]), button[data-form-select="true"]:not([disabled]), button#workspace-save-btn:not([disabled])',
            ),
          ).filter((el) => el.offsetParent !== null && el.tabIndex !== -1);

          const currentIdx = focusables.indexOf(target);
          if (currentIdx !== -1) {
            const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
            const nextIdx = currentIdx + delta;
            if (nextIdx >= 0 && nextIdx < focusables.length) {
              e.preventDefault();
              focusables[nextIdx].focus();
              return;
            }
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
