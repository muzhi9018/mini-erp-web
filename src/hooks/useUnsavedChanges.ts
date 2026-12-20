import { history, useIntl } from '@umijs/max';
import { App } from 'antd';
import { useEffect, useRef } from 'react';
import zh from '@/locales/zh-CN/component';
import { registerDraftGuard } from '@/utils/draftGuard';

type GuardTextKey =
  | 'discardTitle'
  | 'discardDescription'
  | 'confirm'
  | 'cancel';

export function useUnsavedChanges(
  dirty: boolean,
  confirmLeave?: (proceed: () => void) => void,
  busy = false,
) {
  const intl = useIntl();
  const { modal } = App.useApp();
  const allowNavigation = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    if (!dirty) return;
    const t = (key: GuardTextKey) =>
      intl.formatMessage({
        id: `component.${key}`,
        defaultMessage: zh[`component.${key}`],
      });
    const unblock = history.block(({ retry }) => {
      if (busy) return;
      const proceed = () => {
        allowNavigation.current?.();
        retry();
      };
      if (confirmLeave) {
        confirmLeave(proceed);
        return;
      }
      modal.confirm({
        title: t('discardTitle'),
        content: t('discardDescription'),
        okText: t('confirm'),
        cancelText: t('cancel'),
        onOk: proceed,
      });
    });
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    let unregister = () => {};
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      unregister();
      unblock();
      window.removeEventListener('beforeunload', onBeforeUnload);
      allowNavigation.current = undefined;
    };
    unregister = registerDraftGuard(cleanup, busy);
    allowNavigation.current = cleanup;
    return cleanup;
  }, [dirty, confirmLeave, busy, intl, modal]);
  return () => allowNavigation.current?.();
}
