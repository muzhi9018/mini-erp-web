import { App } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import zh from '@/locales/zh-CN/component';
import { useUnsavedChanges } from './useUnsavedChanges';

type DiscardTextKey =
  | 'discardTitle'
  | 'discardDescription'
  | 'confirm'
  | 'cancel';

export function useDirtyClose(
  dirty: boolean,
  busy: boolean,
  onClose: () => void,
  labels?: Partial<Record<DiscardTextKey, string>>,
) {
  const t = useI18n();
  const { modal } = App.useApp();
  const allowNavigation = useUnsavedChanges(dirty || busy, undefined, busy);
  const text = (key: DiscardTextKey) =>
    labels?.[key] ?? t(`component.${key}`, zh[`component.${key}`]);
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
          centered: true,
          width: 416,
          maskClosable: false,
          autoFocusButton: 'cancel',
          title: text('discardTitle'),
          content: text('discardDescription'),
          okText:
            labels?.confirm ??
            t('component.discardConfirm', zh['component.discardConfirm']),
          cancelText:
            labels?.cancel ??
            t('component.continueEditing', zh['component.continueEditing']),
          okButtonProps: { danger: true },
          onOk: leave,
        });
      else leave();
    },
  };
}
