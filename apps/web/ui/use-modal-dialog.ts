'use client';

import { useEffect, type RefObject } from 'react';

export function useModalDialog(dialog: RefObject<HTMLElement | null>, onClose: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const element = dialog.current;
    if (!element) return;
    const oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const focusable = () => Array.from(element.querySelectorAll<HTMLElement>(
      'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex]:not([tabindex="-1"])',
    )).filter(item => item.getClientRects().length > 0);
    (focusable()[0] ?? element).focus();

    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      const focused = document.activeElement;
      if (!items.length || !items.some(item => item === focused) || focused === items[event.shiftKey ? 0 : items.length - 1]) {
        event.preventDefault();
        ((event.shiftKey ? items.at(-1) : items[0]) ?? element)?.focus();
      }
    }
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.documentElement.style.overflow = oldOverflow;
    };
  }, [active, dialog, onClose]);
}
