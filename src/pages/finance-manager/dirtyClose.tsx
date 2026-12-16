import { App } from 'antd';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { useFinanceText } from './shared';

export function useDirtyClose(
  dirty: boolean,
  busy: boolean,
  onClose: () => void,
) {
  const f = useFinanceText();
  const { modal } = App.useApp();
  const allowNavigation = useUnsavedChanges(dirty || busy, undefined, busy);
  return {
    allowNavigation,
    close: () => {
      if (busy) return;
      const leave = () => {
        allowNavigation();
        onClose();
      };
      if (dirty)
        modal.confirm({
          title: f('discardDraft'),
          content: f('discardDraftHint'),
          okText: f('confirm'),
          cancelText: f('cancel'),
          onOk: leave,
        });
      else leave();
    },
  };
}
