/**
 * Dialogs return focus to the button that opened them (A11Y-2). When a dialog is opened
 * from a menu item, that button is the menu's trigger, since the item is gone.
 */

import { useCallback, useLayoutEffect, useRef } from "react";

function opener(): HTMLElement | null {
  const active = document.activeElement as HTMLElement | null;
  if (!active || active === document.body) return null;
  const menu = active.closest('[role="menu"]');
  if (menu) {
    const triggerId = menu.getAttribute("aria-labelledby");
    return triggerId ? document.getElementById(triggerId) : null;
  }
  return active;
}

export function useReturnFocus(open: boolean) {
  const target = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (open) target.current = opener();
  }, [open]);
  return useCallback((event: Event) => {
    const element = target.current;
    if (element && element.isConnected) {
      event.preventDefault();
      element.focus();
    }
  }, []);
}
