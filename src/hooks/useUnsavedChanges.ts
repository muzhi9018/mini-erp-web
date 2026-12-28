import { history } from '@umijs/max';
import { App } from 'antd';
import { useEffect, useRef } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { registerDraftGuard } from '@/utils/draftGuard';

export function useUnsavedChanges(
  dirty: boolean,
  confirmLeave?: (proceed: () => void) => void,
  busy = false,
) {
  const t = useI18n();
  const { modal } = App.useApp();
  const allowNavigation = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    if (!dirty) return;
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
        centered: true,
        width: 416,
        maskClosable: false,
        autoFocusButton: 'cancel',
        title: t('component.discardTitle', '放弃未保存的修改？'),
        content: t('component.discardDescription', '当前填写的内容尚未保存。'),
        okText: t('component.discardConfirm', '放弃并离开'),
        cancelText: t('component.continueEditing', '继续填写'),
        okButtonProps: { danger: true },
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
  }, [dirty, confirmLeave, busy, t, modal]);
  return () => allowNavigation.current?.();
}
