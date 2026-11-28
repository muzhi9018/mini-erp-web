import type { ProLayoutProps } from '@ant-design/pro-components';
import type { ConfigProviderProps, ThemeConfig } from 'antd';

const prototypeBlue = {
  key: 'prototypeBlue',
  color: '#245BD1',
};
const surface = '#FFFFFF';
const accentText = '#2057C9';

export const erpTheme = {
  prototypeBlue,
  tokens: {
    controlHeight: 36,
    borderRadius: 8,
    fontSize: 14,
    lineHeight: 1.55,
  },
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
    Button: {
      fontWeight: 550,
      iconGap: 7,
      paddingInline: 11,
      contentFontSizeSM: 13,
      paddingInlineSM: 6,
    },
    Form: {
      itemMarginBottom: 13,
      verticalLabelPadding: '0 0 5px',
      labelFontSize: 13,
    },
    Table: {
      cellPaddingBlock: 10,
      cellPaddingInline: 12,
      cellPaddingBlockSM: 10,
      cellPaddingInlineSM: 8,
    },
    Input: { inputFontSize: 13, paddingInline: 9 },
    InputNumber: { inputFontSize: 13, paddingInline: 9 },
    DatePicker: { inputFontSize: 13, paddingInline: 9 },
    Modal: { titleFontSize: 19, titleLineHeight: 1.35, fontWeightStrong: 650 },
  } satisfies ThemeConfig['components'],
  button: {
    autoInsertSpace: false,
    styles: ({ props }) => ({
      root:
        props.type === 'primary' && props.size !== 'small'
          ? { paddingInline: 14 }
          : {},
      icon: { fontSize: 16 },
    }),
  } satisfies ConfigProviderProps['button'],
  modal: {
    centered: true,
    styles: {
      container: {
        display: 'flex',
        flexDirection: 'column',
        padding: 0,
        maxHeight: '90dvh',
        overflow: 'hidden',
        border: '1px solid var(--ant-color-border-secondary)',
        borderRadius: 13,
      },
      header: {
        margin: 0,
        padding: '13px 17px',
        paddingInlineEnd: 56,
        borderBottom: '1px solid var(--ant-color-border-secondary)',
      },
      body: { padding: 17, overflowY: 'auto', minHeight: 0 },
      footer: {
        margin: 0,
        padding: '13px 17px',
        borderTop: '1px solid var(--ant-color-border-secondary)',
      },
    },
  } satisfies ConfigProviderProps['modal'],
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
