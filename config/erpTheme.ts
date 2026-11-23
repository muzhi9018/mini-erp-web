import type { ProLayoutProps } from '@ant-design/pro-components';
import type { ThemeConfig } from 'antd';

const prototypeBlue = {
  key: 'prototypeBlue',
  color: '#245BD1',
};
const surface = '#FFFFFF';
const accentText = '#2057C9';

export const erpTheme = {
  prototypeBlue,
  colorPresets: [
    prototypeBlue,
    { key: 'techBlue', color: '#1677FF' },
    { key: 'daybreak', color: '#1890ff' },
    { key: 'dust', color: '#F5222D' },
    { key: 'volcano', color: '#FA541C' },
    { key: 'sunset', color: '#FAAD14' },
    { key: 'cyan', color: '#13C2C2' },
    { key: 'green', color: '#52C41A' },
    { key: 'geekblue', color: '#2F54EB' },
    { key: 'purple', color: '#722ED1' },
  ],
  lightTokens: {
    colorBgLayout: '#F5F7FB',
    colorBgContainer: surface,
    colorBgElevated: surface,
    colorFillAlter: '#F7F9FD',
    colorTextSecondary: '#53647B',
    colorBorderSecondary: '#DEE6F0',
  },
  components: {
    Card: { borderRadiusLG: 12 },
  } satisfies ThemeConfig['components'],
  prototypeTokens: {
    colorLink: accentText,
    colorPrimaryText: accentText,
    colorPrimaryBg: '#EAF1FF',
  },
  prototypeComponents: {
    Menu: {
      itemSelectedColor: accentText,
      horizontalItemSelectedColor: accentText,
    },
    Select: { optionSelectedColor: accentText },
    Tabs: { itemSelectedColor: accentText },
  } satisfies ThemeConfig['components'],
};

export function getLightLayoutToken({
  colorPrimaryBg,
  colorPrimaryText,
}: {
  colorPrimaryBg: string;
  colorPrimaryText: string;
}): ProLayoutProps['token'] {
  const selectedMenu = {
    colorBgMenuItemSelected: colorPrimaryBg,
    colorTextMenuSelected: colorPrimaryText,
  };

  return {
    bgLayout: erpTheme.lightTokens.colorBgLayout,
    header: selectedMenu,
    sider: { ...selectedMenu, colorTextSubMenuSelected: colorPrimaryText },
  };
}
