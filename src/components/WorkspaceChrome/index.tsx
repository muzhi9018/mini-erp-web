import { getIntl, Link, useLocation, useModel } from '@umijs/max';
import { ConfigProvider } from 'antd';
import { ChevronLeft, Menu as MenuIcon } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AvatarDropdown, LangDropdown } from '@/components';
import Footer from '@/components/Footer';
import ThemeSettingDrawer from '@/components/ThemeSettingDrawer';
import { useI18n } from '@/hooks/useI18n';
import {
  buildErpTheme,
  effectiveThemeIsDark,
  erpSurface,
  systemFontFamily,
  systemPrefersDark,
  usesActionPrimary,
} from '@/theme';
import { erpTheme } from '../../../config/erpTheme';
import styles from './index.module.css';
import './layout.css';

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(query);
    const sync = () => setMatches(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [query]);
  return matches;
}

function BrandMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 21h18M4 20v-7l5-4 5 4v7M14 12V4l5-2v18M7 20v-5h4v5M16 6h1m-1 3h1" />
    </svg>
  );
}

function ThemeGlyph({ isDark }: { isDark: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path
        d={isDark ? 'M12 3a9 9 0 0 0 0 18Z' : 'M12 3a9 9 0 0 1 0 18Z'}
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

function useSystemDark() {
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setSystemDark(media.matches);
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  return systemDark;
}

type HeaderProps = {
  collapsed?: boolean;
  onCollapse?: (collapsed: boolean) => void;
};

export function WorkspaceHeader({ collapsed = false }: HeaderProps) {
  const t = useI18n();
  const { initialState, setInitialState } = useModel('@@initialState');
  const location = useLocation();
  const isMobile = useMediaQuery('(max-width: 800px)');
  const user = initialState?.currentUser;
  const systemDark = useSystemDark();
  const preference = initialState?.themePreference ?? 'system';
  const isDark = effectiveThemeIsDark(preference, systemDark);
  const settings = initialState?.settings;
  const colorPrimary = settings?.colorPrimary ?? erpTheme.prototypeBlue.color;
  const actionPrimary = usesActionPrimary(location.pathname);
  const themeConfig = useMemo(
    () => buildErpTheme(isDark, colorPrimary, systemFontFamily, actionPrimary),
    [actionPrimary, isDark, colorPrimary],
  );
  const mobileOpen = isMobile && Boolean(initialState?.mobileMenuOpen);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const previousPath = useRef<string | undefined>(undefined);

  useEffect(() => {
    const palette = isDark ? erpSurface.dark : erpSurface.light;
    const variables: Record<string, string> = {
      '--erp-brand': palette.brand,
      '--erp-action': palette.action,
      '--erp-background': palette.background,
      '--erp-surface': palette.surface,
      '--erp-surface-muted': palette.surfaceMuted,
      '--erp-text': palette.text,
      '--erp-text-secondary': palette.textSecondary,
      '--erp-border': palette.border,
      '--erp-success': palette.success,
      '--erp-warning': palette.warning,
      '--erp-danger': palette.danger,
      '--erp-selected': palette.selected,
    };
    const root = document.documentElement;
    for (const [key, value] of Object.entries(variables)) {
      root.style.setProperty(key, value);
    }
    root.dataset.theme = isDark ? 'dark' : 'light';
    root.style.colorScheme = isDark ? 'dark' : 'light';
    return () => {
      for (const key of Object.keys(variables)) root.style.removeProperty(key);
      delete root.dataset.theme;
      root.style.colorScheme = '';
    };
  }, [isDark]);

  useEffect(() => {
    const target = isDark ? 'realDark' : 'light';
    if (initialState?.settings?.navTheme !== target) {
      setInitialState((state) => ({
        ...state,
        settings: { ...state?.settings, navTheme: target },
      }));
    }
  }, [isDark, initialState?.settings?.navTheme, setInitialState]);

  useEffect(() => {
    if (!isMobile && initialState?.mobileMenuOpen) {
      setInitialState((state) => ({ ...state, mobileMenuOpen: false }));
    }
  }, [isMobile, initialState?.mobileMenuOpen, setInitialState]);

  useEffect(() => {
    const root = document.documentElement;
    if (mobileOpen) root.dataset.erpMobileOpen = 'true';
    else delete root.dataset.erpMobileOpen;
    const content = document.querySelector<HTMLElement>(
      '.erp-workspace-layout .ant-pro-layout-content',
    );
    if (content) {
      if (mobileOpen) content.setAttribute('inert', '');
      else content.removeAttribute('inert');
    }
    return () => {
      delete root.dataset.erpMobileOpen;
      content?.removeAttribute('inert');
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const sidebar = document.querySelector<HTMLElement>(
      '.erp-workspace-layout .ant-pro-sider',
    );
    const activeLink =
      sidebar?.querySelector<HTMLElement>(
        '.ant-menu-item-selected a, a[aria-current="page"]',
      ) ?? sidebar?.querySelector<HTMLElement>('a, button, [role="menuitem"]');
    const timer = window.setTimeout(
      () => activeLink?.focus({ preventScroll: true }),
      0,
    );
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setInitialState((state) => ({ ...state, mobileMenuOpen: false }));
        window.setTimeout(
          () => mobileToggleRef.current?.focus({ preventScroll: true }),
          0,
        );
        return;
      }
      if (event.key !== 'Tab' || !sidebar) return;
      const controls = [
        mobileToggleRef.current,
        ...sidebar.querySelectorAll<HTMLElement>(
          'button, a, .ant-menu-submenu-title',
        ),
      ].filter(
        (node): node is HTMLElement =>
          Boolean(node) &&
          !(node as HTMLButtonElement).disabled &&
          Boolean(node?.getClientRects().length),
      );
      if (!controls.length) return;
      const index = controls.indexOf(document.activeElement as HTMLElement);
      event.preventDefault();
      const nextIndex = event.shiftKey
        ? index <= 0
          ? controls.length - 1
          : index - 1
        : index < 0 || index >= controls.length - 1
          ? 0
          : index + 1;
      controls[nextIndex]?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, setInitialState]);

  useEffect(() => {
    const path = location.pathname;
    if (previousPath.current !== undefined && previousPath.current !== path) {
      if (initialState?.mobileMenuOpen) {
        setInitialState((state) => ({ ...state, mobileMenuOpen: false }));
      }
      window.scrollTo({ top: 0 });
      const content = document.querySelector<HTMLElement>(
        '.erp-workspace-layout .ant-pro-layout-content',
      );
      if (content) content.scrollTop = 0;
      window.requestAnimationFrame(() => {
        const heading = content?.querySelector<HTMLElement>('h1');
        heading?.focus({ preventScroll: true });
      });
    }
    previousPath.current = path;
  }, [initialState?.mobileMenuOpen, location.pathname, setInitialState]);

  const closeMobile = (restoreFocus = true) => {
    setInitialState((state) => ({ ...state, mobileMenuOpen: false }));
    if (restoreFocus) {
      window.setTimeout(
        () => mobileToggleRef.current?.focus({ preventScroll: true }),
        0,
      );
    }
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    setInitialState((state) => ({
      ...state,
      themePreference: nextDark ? 'dark' : 'light',
      settings: {
        ...state?.settings,
        navTheme: nextDark ? 'realDark' : 'light',
      },
    }));
  };

  const userInitial = Array.from(user?.realName || user?.username || 'U')
    .slice(-1)
    .join('');
  const userName = user?.realName || user?.username || '';
  const mobileInert = mobileOpen ? true : undefined;
  const collapsedButton = (
    <WorkspaceSidebarToggle collapsed={Boolean(collapsed)} />
  );
  void collapsedButton;

  return (
    <ConfigProvider theme={themeConfig} variant="outlined">
      <a
        className={styles.skipLink}
        href="#main-content"
        inert={mobileInert}
        onClick={(event) => {
          event.preventDefault();
          if (mobileOpen) closeMobile(false);
          document
            .getElementById('main-content')
            ?.focus({ preventScroll: true });
        }}
      >
        {t('shell.skip', '跳到主要内容')}
      </a>
      <div className={`${styles.header} erp-header`}>
        <button
          ref={mobileToggleRef}
          type="button"
          className={`${styles.mobileToggle} erp-mobile-toggle`}
          aria-label={t(
            mobileOpen ? 'shell.collapseMenu' : 'shell.expandMenu',
            mobileOpen ? '收起菜单' : '展开菜单',
          )}
          aria-expanded={isMobile && mobileOpen}
          onClick={() => {
            if (mobileOpen) closeMobile();
            else
              setInitialState((state) => ({ ...state, mobileMenuOpen: true }));
          }}
        >
          <MenuIcon size={20} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <Link
          to="/welcome"
          className={`${styles.brand} app-brand`}
          inert={mobileInert}
        >
          <BrandMark />
          <span>MINI-ERP</span>
        </Link>
        <div
          className={`${styles.headerActions} app-header-actions`}
          inert={mobileInert}
        >
          <button
            type="button"
            id="theme-toggle"
            className={`${styles.themeToggle} app-theme-toggle`}
            aria-label={t(
              isDark ? 'shell.switchToLight' : 'shell.switchToDark',
              isDark ? '切换到浅色模式' : '切换到深色模式',
            )}
            title={t(
              isDark ? 'shell.switchToLight' : 'shell.switchToDark',
              isDark ? '切换到浅色模式' : '切换到深色模式',
            )}
            onClick={toggleTheme}
          >
            <ThemeGlyph isDark={isDark} />
            <span className={styles.themeLabel}>
              {t(
                isDark ? 'shell.lightMode' : 'shell.darkMode',
                isDark ? '浅色模式' : '深色模式',
              )}
            </span>
          </button>
          <LangDropdown />
          <ThemeSettingDrawer
            docked
            open={Boolean(initialState?.settingDrawerOpen)}
            onOpenChange={(open) => {
              setInitialState((state) => ({
                ...state,
                settingDrawerOpen: open,
              }));
            }}
            disableUrlParams
            enableDarkTheme
            colorList={erpTheme.colorPresets.map((preset) => ({
              ...preset,
              title: getIntl().formatMessage({
                id: `app.setting.themecolor.${preset.key}`,
              }),
            }))}
            settings={{ ...settings, colorPrimary }}
            onSettingChange={(nextSettings) => {
              setInitialState((state) => ({
                ...state,
                settings: nextSettings,
                themePreference:
                  nextSettings.navTheme !== state?.settings?.navTheme
                    ? nextSettings.navTheme === 'realDark'
                      ? 'dark'
                      : 'light'
                    : state?.themePreference,
              }));
            }}
          />
          <AvatarDropdown>
            <button
              type="button"
              className={styles.userButton}
              aria-label={`${t('shell.userMenu', '当前用户菜单')}：${userName}`}
            >
              <span className={styles.avatar} aria-hidden="true">
                {userInitial}
              </span>
              <span className={`${styles.userName} app-user-name`}>
                {userName}
              </span>
            </button>
          </AvatarDropdown>
        </div>
      </div>
      {mobileOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <button
            type="button"
            className={styles.backdrop}
            data-open="true"
            tabIndex={-1}
            aria-label={t('shell.closeMenu', '关闭菜单')}
            onClick={() => closeMobile()}
          />,
          document.body,
        )}
    </ConfigProvider>
  );
}

export function WorkspaceSidebarToggle({ collapsed }: { collapsed: boolean }) {
  const t = useI18n();
  const { setInitialState } = useModel('@@initialState');
  const label = t(
    collapsed ? 'shell.expandMenu' : 'shell.collapseMenu',
    collapsed ? '展开菜单' : '收起菜单',
  );
  return (
    <button
      type="button"
      className={`${styles.sidebarToggle} ${
        collapsed ? styles.sidebarToggleCollapsed : ''
      } erp-sidebar-toggle`}
      aria-label={label}
      title={label}
      aria-expanded={!collapsed}
      onClick={() =>
        setInitialState((state) => ({
          ...state,
          siderCollapsed: !state?.siderCollapsed,
        }))
      }
    >
      <ChevronLeft strokeWidth={1.7} aria-hidden="true" />
    </button>
  );
}

export function BusinessContent({ children }: { children: ReactNode }) {
  return (
    <div className={styles.businessChildren}>
      <div id="main-content" tabIndex={-1} className={styles.businessOutlet}>
        {children}
      </div>
      <Footer className="app-footer" />
    </div>
  );
}
