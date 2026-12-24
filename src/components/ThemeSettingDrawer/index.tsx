import { SettingDrawer } from '@ant-design/pro-components';
import { getIntl } from '@umijs/max';
import React from 'react';

type ThemeSettingDrawerProps = Omit<
  React.ComponentProps<typeof SettingDrawer>,
  'collapse' | 'onCollapseChange' | 'drawerProps'
> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  docked?: boolean;
};

/** 保留现有主题设置抽屉，并让可访问触发器可在恢复后归还焦点。 */
export default function ThemeSettingDrawer({
  open,
  onOpenChange,
  docked = false,
  ...props
}: ThemeSettingDrawerProps) {
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const pendingRestoreRef = React.useRef(false);

  const restoreTriggerFocus = () => {
    const target = triggerRef.current;
    if (target?.isConnected) {
      window.setTimeout(() => target.focus({ preventScroll: true }), 0);
    }
  };

  // SettingDrawer 自带的手柄是 div 且层级为 0，打开后被抽屉遮住；补成可访问开关并置于抽屉之上。
  React.useEffect(() => {
    const handle = document.querySelector<HTMLElement>(
      '.ant-pro-setting-drawer-handle',
    );
    if (!handle) return;
    triggerRef.current = handle;
    handle.classList.toggle('erp-docked-settings-handle', docked);
    handle.style.zIndex = '1001';
    handle.setAttribute('role', 'button');
    handle.setAttribute('tabindex', '0');
    handle.setAttribute(
      'aria-label',
      getIntl().formatMessage({
        id: 'component.globalHeader.themeSettings',
        defaultMessage: '主题设置',
      }),
    );
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handle.click();
      }
    };
    handle.addEventListener('keydown', onKeyDown);
    return () => {
      handle.removeEventListener('keydown', onKeyDown);
      handle.classList.remove('erp-docked-settings-handle');
    };
  }, [docked]);

  React.useEffect(() => {
    if (open) {
      pendingRestoreRef.current = true;
      return;
    }
    if (!pendingRestoreRef.current) return;
    const timer = window.setTimeout(() => {
      if (!pendingRestoreRef.current) return;
      pendingRestoreRef.current = false;
      restoreTriggerFocus();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <SettingDrawer
      {...props}
      collapse={open}
      onCollapseChange={onOpenChange}
      drawerProps={{
        closable: true,
        keyboard: true,
        onClose: () => onOpenChange(false),
        afterOpenChange: (visible) => {
          if (visible || !pendingRestoreRef.current) return;
          pendingRestoreRef.current = false;
          restoreTriggerFocus();
        },
      }}
    />
  );
}
