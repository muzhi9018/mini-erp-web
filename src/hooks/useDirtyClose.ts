import { useIntl } from '@umijs/max';
import { App } from 'antd';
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
  const intl = useIntl();
  const { modal } = App.useApp();
  const allowNavigation = useUnsavedChanges(dirty || busy, undefined, busy);
  const text = (key: DiscardTextKey) =>
    labels?.[key] ??
    intl.formatMessage({
      id: `component.${key}`,
      defaultMessage: zh[`component.${key}`],
    });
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
          title: text('discardTitle'),
          content: text('discardDescription'),
          okText: text('confirm'),
          cancelText: text('cancel'),
          onOk: leave,
        });
      else leave();
    },
  };
}
