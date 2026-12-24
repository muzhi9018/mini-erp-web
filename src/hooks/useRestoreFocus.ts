import { useEffect, useRef } from 'react';

/**
 * Restores keyboard focus to the triggering element (or optional fallback)
 * when a conditionally mounted modal/dialog unmounts.
 * Captures `document.activeElement` synchronously on initial render before
 * child modal effects move focus inside the dialog.
 */
export function useRestoreFocus(
  fallback?: () => HTMLElement | null | undefined,
  explicitTrigger?: HTMLElement | null,
) {
  const triggerRef = useRef<HTMLElement | null>(null);
  const capturedRef = useRef(false);
  if (!capturedRef.current) {
    capturedRef.current = true;
    if (explicitTrigger) {
      triggerRef.current = explicitTrigger;
    } else if (
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
    ) {
      triggerRef.current = document.activeElement;
    }
  }
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;

  useEffect(() => {
    return () => {
      const restore = () => {
        const active = document.activeElement;
        const insideDialog = active?.closest?.(
          '.ant-modal, .ant-modal-root, .ant-modal-confirm, [role="dialog"]',
        );
        if (
          active &&
          active !== document.body &&
          active !== document.documentElement &&
          active.isConnected &&
          !insideDialog
        ) {
          return;
        }
        const target = triggerRef.current;
        if (target?.isConnected) {
          target.focus({ preventScroll: true });
          return;
        }
        const next = fallbackRef.current?.();
        if (next?.isConnected) {
          next.focus({ preventScroll: true });
        }
      };
      // 等关闭动画与组件级焦点管理结束后再兜底一次，避免焦点落到 body。
      window.setTimeout(restore, 0);
      window.setTimeout(restore, 360);
    };
  }, []);
}
