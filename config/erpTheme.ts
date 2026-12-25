import type { ProLayoutProps } from '@ant-design/pro-components';
import type { ConfigProviderProps, ThemeConfig } from 'antd';

const prototypeBlue = {
  key: 'prototypeBlue',
  color: '#245BD1',
};
const surface = '#FFFFFF';
const accentText = '#2057C9';
const fontFamily =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "PingFang TC", "Microsoft YaHei", system-ui, sans-serif';
const fontFamilyCode =
  'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace';

export const erpTheme = {
  prototypeBlue,
  fontFamily,
  fontFamilyCode,
  tokens: {
    controlHeight: 36,
    borderRadius: 8,
    fontFamily,
    fontFamilyCode,
    fontSize: 13,
    lineHeight: 20 / 13,
    fontSizeSM: 12,
    lineHeightSM: 18 / 12,
    fontSizeLG: 14,
    lineHeightLG: 20 / 14,
    fontSizeHeading1: 24,
    lineHeightHeading1: 32 / 24,
    fontSizeHeading2: 16,
    lineHeightHeading2: 24 / 16,
    fontSizeHeading3: 14,
    lineHeightHeading3: 20 / 14,
    fontWeightStrong: 600,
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
    colorText: '#14243D',
    colorTextHeading: '#14243D',
    colorTextSecondary: '#53647B',
    colorTextTertiary: '#53647B',
    colorTextDescription: '#53647B',
    colorBorder: '#DEE6F0',
    colorBorderSecondary: '#DEE6F0',
    colorLink: accentText,
    colorSuccess: '#17674E',
    colorSuccessText: '#17674E',
    colorSuccessBg: '#E8F6EF',
    colorWarning: '#885721',
    colorWarningText: '#885721',
    colorWarningBg: '#FFF4E5',
    colorError: '#AC283C',
    colorErrorText: '#AC283C',
    colorErrorBg: '#FFF0F2',
    colorPrimaryText: accentText,
    colorPrimaryBg: '#EAF1FF',
    colorPrimaryBorder: '#D7E4FF',
    colorTextLightSolid: '#FFFFFF',
  },
  darkTokens: {
    colorBgBase: '#101827',
    colorBgLayout: '#101827',
    colorBgContainer: '#172133',
    colorBgElevated: '#172133',
    colorFillAlter: '#1B293D',
    colorFillSecondary: '#22334B',
    colorFillTertiary: '#1B293D',
    colorText: '#EBF2FD',
    colorTextHeading: '#EBF2FD',
    colorTextSecondary: '#A8B8CF',
    colorTextTertiary: '#A8B8CF',
    colorTextDescription: '#A8B8CF',
    colorBorder: '#314057',
    colorBorderSecondary: '#314057',
    colorLink: '#A6C4FF',
    colorSuccess: '#8DE3BD',
    colorSuccessText: '#8DE3BD',
    colorSuccessBg: '#1B3A33',
    colorWarning: '#F8D09A',
    colorWarningText: '#F8D09A',
    colorWarningBg: '#453421',
    colorError: '#FFADBA',
    colorErrorText: '#FFADBA',
    colorErrorBg: '#502A38',
    colorPrimaryText: '#A6C4FF',
    colorPrimaryBg: '#223A61',
    colorPrimaryBorder: '#314F7C',
    colorTextLightSolid: '#FFFFFF',
  },
  components: {
    Card: { borderRadiusLG: 12 },
    Breadcrumb: { fontSize: 12 },
    Menu: { fontSize: 13, itemHeight: 44 },
    Button: {
      fontWeight: 500,
      contentFontSize: 13,
      contentFontSizeSM: 12,
      iconGap: 7,
      paddingInline: 14,
      paddingInlineSM: 10,
    },
    Form: {
      itemMarginBottom: 13,
      verticalLabelPadding: '0 0 5px',
      labelFontSize: 12,
    },
    Table: {
      headerSplitColor: 'transparent',
      headerBorderRadius: 0,
      cellFontSize: 13,
      cellFontSizeMD: 13,
      cellFontSizeSM: 13,
      cellPaddingBlock: 13,
      cellPaddingInline: 16,
      cellPaddingBlockMD: 13,
      cellPaddingInlineMD: 16,
      cellPaddingBlockSM: 9,
      cellPaddingInlineSM: 12,
    },
    Tag: { fontSizeSM: 12 },
    Pagination: { fontSize: 12 },
    Input: { inputFontSize: 13, paddingInline: 11 },
    InputNumber: { inputFontSize: 13, paddingInline: 11 },
    Select: {
      optionFontSize: 13,
      optionLineHeight: '20px',
      optionSelectedFontWeight: 600,
    },
    DatePicker: { inputFontSize: 13, paddingInline: 11 },
    Tabs: { titleFontSize: 13, horizontalItemPadding: '10px 0' },
    Modal: { titleFontSize: 16, titleLineHeight: 1.5, fontWeightStrong: 600 },
    Drawer: { fontSizeLG: 16, lineHeightLG: 1.5, fontWeightStrong: 600 },
  } satisfies ThemeConfig['components'],
  button: {
    autoInsertSpace: false,
    styles: ({ props }) => ({
      root:
        props.type === 'primary'
          ? {
              fontWeight: 600,
              ...(props.size !== 'small' ? { paddingInline: 14 } : {}),
            }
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
