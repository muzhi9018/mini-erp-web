import { type ThemeConfig, theme } from 'antd';
import { erpTheme } from '../config/erpTheme';

export const systemFontFamily = erpTheme.fontFamily;
export const monoFontFamily = erpTheme.fontFamilyCode;

export type ErpThemePreference = 'system' | 'light' | 'dark';

export function systemPrefersDark() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  );
}

export function effectiveThemeIsDark(
  preference: ErpThemePreference | undefined,
  systemDark: boolean,
) {
  return (
    preference === 'dark' ||
    ((!preference || preference === 'system') && systemDark)
  );
}

export function buildErpTheme(
  isDark: boolean,
  colorPrimary: string,
  fontFamily = systemFontFamily,
  useActionPrimary = false,
): ThemeConfig {
  const isPrototypeBlue = colorPrimary === erpTheme.prototypeBlue.color;
  const accent = isDark ? '#A6C4FF' : '#2057C9';
  const primary = useActionPrimary
    ? accent
    : isDark && isPrototypeBlue
      ? '#285CC9'
      : colorPrimary;
  const tokens = isDark ? erpTheme.darkTokens : erpTheme.lightTokens;
  const palette = isDark ? erpSurface.dark : erpSurface.light;
  return {
    ...(isDark ? { algorithm: theme.darkAlgorithm } : {}),
    token: {
      ...erpTheme.tokens,
      ...tokens,
      colorPrimary: primary,
      fontFamily,
      ...(isPrototypeBlue
        ? {
            colorLink: accent,
            colorPrimaryText: accent,
          }
        : { colorLink: colorPrimary }),
      ...(useActionPrimary
        ? { colorTextLightSolid: isDark ? '#172133' : '#FFFFFF' }
        : {}),
    },
    components: {
      ...erpTheme.components,
      Table: {
        ...erpTheme.components.Table,
        headerBg: palette.surfaceMuted,
        headerColor: palette.textSecondary,
        headerSplitColor: 'transparent',
        headerBorderRadius: 0,
        borderColor: palette.border,
        rowHoverBg: isDark ? '#1E2839' : '#F7F8F9',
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
      ...(isPrototypeBlue
        ? {
            Menu: {
              ...erpTheme.components.Menu,
              itemSelectedColor: accent,
              horizontalItemSelectedColor: accent,
            },
            Select: {
              ...erpTheme.components.Select,
              optionSelectedColor: accent,
            },
            Tabs: {
              ...erpTheme.components.Tabs,
              itemSelectedColor: accent,
            },
          }
        : {}),
    },
  };
}

export function usesActionPrimary(pathname?: string) {
  if (!pathname) return false;
  return [
    '/sales-manager/sales-order',
    '/sales-manager/problem-order',
    '/purchase-manager',
    '/finance-manager',
    '/team-manager',
  ].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export const erpSurface = {
  light: {
    brand: '#1D7559',
    action: '#2057C9',
    background: '#F5F7FB',
    surface: '#FFFFFF',
    surfaceMuted: '#F7F9FD',
    text: '#14243D',
    textSecondary: '#53647B',
    border: '#DEE6F0',
    success: '#17674E',
    warning: '#885721',
    danger: '#AC283C',
    selected: '#EAF1FF',
  },
  dark: {
    brand: '#78D6AF',
    action: '#A6C4FF',
    background: '#101827',
    surface: '#172133',
    surfaceMuted: '#1B293D',
    text: '#EBF2FD',
    textSecondary: '#A8B8CF',
    border: '#314057',
    success: '#8DE3BD',
    warning: '#F8D09A',
    danger: '#FFADBA',
    selected: '#223A61',
  },
} as const;

export function getErpLayoutToken(isDark: boolean) {
  const palette = isDark ? erpSurface.dark : erpSurface.light;
  return {
    bgLayout: palette.background,
    header: {
      colorBgHeader: palette.surface,
      colorBgScrollHeader: palette.surface,
      colorHeaderTitle: palette.text,
      colorTextRightActionsItem: palette.textSecondary,
      colorBgRightActionsItemHover: palette.surfaceMuted,
      heightLayoutHeader: 64,
    },
    sider: {
      colorMenuBackground: 'transparent',
      menuHeight: 44,
      colorBgMenuItemHover: palette.surfaceMuted,
      colorBgMenuItemSelected: palette.selected,
      colorBgMenuItemActive: palette.selected,
      colorTextMenu: palette.textSecondary,
      colorTextMenuItemHover: palette.text,
      colorTextMenuActive: palette.text,
      colorTextMenuSelected: palette.action,
      colorTextSubMenuSelected: palette.action,
      colorTextMenuTitle: palette.text,
      colorTextMenuSecondary: palette.textSecondary,
      colorBgCollapsedButton: palette.surface,
      colorTextCollapsedButton: palette.textSecondary,
      colorTextCollapsedButtonHover: palette.action,
      paddingInlineLayoutMenu: 12,
      paddingBlockLayoutMenu: 18,
    },
    pageContainer: {
      colorBgPageContainer: 'transparent',
      paddingInlinePageContainerContent: 0,
      paddingBlockPageContainerContent: 0,
    },
  };
}
