import type { RequestOptions } from '@@/plugin-request/request';
import { LinkOutlined } from '@ant-design/icons';
import type { Settings as LayoutSettings } from '@ant-design/pro-components';
import { SettingDrawer } from '@ant-design/pro-components';
import type { RequestConfig, RunTimeLayoutConfig } from '@umijs/max';
import { getIntl, getLocale, history, Link } from '@umijs/max';
import { App, ConfigProvider, type ThemeConfig, theme } from 'antd';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import React from 'react';
import {
  AvatarDropdown,
  ErrorBoundary,
  Footer,
  LangDropdown,
  OfflineBanner,
} from '@/components';
import { currentUser } from '@/services/auth/auth';
import defaultSettings from '../config/defaultSettings';
import { erpTheme, getLightLayoutToken } from '../config/erpTheme';
import { errorConfig } from './requestErrorConfig';

// Initialize dayjs plugins globally
dayjs.extend(relativeTime);

const isDev = process.env.NODE_ENV === 'development';
const loginPath = '/user/login';

const isPublicWebsitePath = (pathname: string) =>
  pathname === '/' ||
  pathname === '/products' ||
  pathname.startsWith('/products/');

interface HttpError extends Error {
  info?: any;
}

/**
 * @see https://umijs.org/docs/api/runtime-config#getinitialstate
 * */
export async function getInitialState(): Promise<{
  settings?: Partial<LayoutSettings>;
  currentUser?: Auth.CurrentUser;
  loading?: boolean;
  fetchUserInfo?: () => Promise<Auth.CurrentUser | undefined>;
  settingDrawerOpen?: boolean;
}> {
  const fetchUserInfo = async (): Promise<Auth.CurrentUser | undefined> => {
    try {
      return await currentUser({
        skipErrorHandler: true,
      });
    } catch (_error) {
      const { pathname, search, hash } = history.location;
      history.replace(
        `${loginPath}?redirect=${encodeURIComponent(pathname + search + hash)}`,
      );
    }
    return undefined;
  };
  // 企业官网页面不需要登录，也不请求后台用户信息。
  const { location } = history;
  if (
    isPublicWebsitePath(location.pathname) ||
    [loginPath, '/user/register', '/user/register-result'].includes(
      location.pathname,
    )
  ) {
    return {
      fetchUserInfo,
      settings: defaultSettings as Partial<LayoutSettings>,
      settingDrawerOpen: false,
    };
  }
  const currentUserInfo = await fetchUserInfo();
  return {
    fetchUserInfo,
    currentUser: currentUserInfo,
    settings: defaultSettings as Partial<LayoutSettings>,
    settingDrawerOpen: false,
  };
}

// ProLayout 支持的api https://procomponents.ant.design/components/layout
export const layout: RunTimeLayoutConfig = ({
  initialState,
  setInitialState,
}) => {
  const settings = initialState?.settings;
  const colorPrimary = settings?.colorPrimary ?? erpTheme.prototypeBlue.color;
  const isDark = settings?.navTheme === 'realDark';
  const isPrototypeBlue = colorPrimary === erpTheme.prototypeBlue.color;
  const lightTheme: ThemeConfig = isDark
    ? { token: erpTheme.tokens, components: erpTheme.components }
    : {
        token: {
          ...erpTheme.tokens,
          ...erpTheme.lightTokens,
          colorPrimary,
          ...(isPrototypeBlue
            ? erpTheme.prototypeTokens
            : { colorLink: colorPrimary }),
        },
        components: {
          ...erpTheme.components,
          ...(isPrototypeBlue ? erpTheme.prototypeComponents : {}),
        },
      };

  return {
    menuItemRender: (item, dom) => {
      if (item.path) {
        return (
          <Link to={item.path} prefetch>
            {dom}
          </Link>
        );
      }
      return dom;
    },
    actionsRender: () => {
      // `locale: false` opts out of the language switcher. ProLayout's own
      // `locale` prop is a locale string, so narrow to the boolean toggle here.
      const localeEnabled =
        (initialState?.settings as { locale?: boolean })?.locale !== false;
      return [
        localeEnabled && (
          <ConfigProvider key="lang" theme={lightTheme}>
            <LangDropdown />
          </ConfigProvider>
        ),
      ].filter(Boolean);
    },
    avatarProps: {
      // src: initialState?.currentUser?.avatar,
      src: 'https://gips3.baidu.com/it/u=2049508365,3966261261&fm=3074&app=3074&f=PNG?w=2048&h=2048',
      title:
        initialState?.currentUser?.realName ||
        initialState?.currentUser?.username,
      render: (_, avatarChildren) => (
        <ConfigProvider theme={lightTheme}>
          <App>
            <AvatarDropdown>{avatarChildren}</AvatarDropdown>
          </App>
        </ConfigProvider>
      ),
    },
    // waterMarkProps: {
    //   content: initialState?.currentUser?.name,
    // },
    footerRender: () => (
      <ConfigProvider theme={lightTheme}>
        <Footer />
      </ConfigProvider>
    ),
    onPageChange: () => {
      const { location } = history;
      // 如果没有登录，重定向到 login
      if (
        !initialState?.currentUser &&
        location.pathname !== loginPath &&
        !isPublicWebsitePath(location.pathname)
      ) {
        history.replace(
          `${loginPath}?redirect=${encodeURIComponent(location.pathname + location.search + location.hash)}`,
        );
      }
    },
    bgLayoutImgList: isDark
      ? [
          {
            src: 'https://mdn.alipayobjects.com/yuyan_qk0oxh/afts/img/D2LWSqNny4sAAAAAAAAAAAAAFl94AQBr',
            left: 85,
            bottom: 100,
            height: '303px',
          },
          {
            src: 'https://mdn.alipayobjects.com/yuyan_qk0oxh/afts/img/C2TWRpJpiC0AAAAAAAAAAAAAFl94AQBr',
            bottom: -68,
            right: -45,
            height: '303px',
          },
          {
            src: 'https://mdn.alipayobjects.com/yuyan_qk0oxh/afts/img/F6vSTbj8KpYAAAAAAAAAAAAAFl94AQBr',
            bottom: 0,
            left: 0,
            width: '331px',
          },
        ]
      : undefined,
    links: isDev
      ? [
          <Link key="openapi" to="/umi/plugin/openapi" target="_blank">
            <LinkOutlined />
            <span>OpenAPI 文档</span>
          </Link>,
        ]
      : [],
    // Replace ProLayout's default ErrorBoundary with our offline-aware version,
    // so chunk load errors show friendly messages instead of "Something went wrong."
    ErrorBoundary,
    menuHeaderRender: undefined,
    // 自定义 403 页面
    // unAccessible: <div>unAccessible</div>,
    // 增加一个 loading 的状态
    childrenRender: (children) => (
      <ConfigProvider
        theme={lightTheme}
        variant="outlined"
        button={erpTheme.button}
        modal={erpTheme.modal}
        select={{ styles: { root: { fontSize: 13 } } }}
        textArea={{
          styles: {
            textarea: { minHeight: 75, paddingBlock: 6, resize: 'vertical' },
          },
        }}
        form={{
          requiredMark: (label, { required }) => (
            <>
              {label}
              {required && (
                <span
                  className="ms-1 text-[var(--ant-color-error)]"
                  aria-hidden="true"
                >
                  *
                </span>
              )}
            </>
          ),
        }}
      >
        <App className="flex min-h-0 flex-1 flex-col">
          {children}
          <SettingDrawer
            disableUrlParams
            enableDarkTheme
            colorList={erpTheme.colorPresets.map((preset) => ({
              ...preset,
              title: getIntl().formatMessage({
                id: `app.setting.themecolor.${preset.key}`,
              }),
            }))}
            collapse={initialState?.settingDrawerOpen}
            onCollapseChange={(open) => {
              setInitialState((s) => ({
                ...s,
                settingDrawerOpen: open,
              }));
            }}
            settings={{ ...settings, colorPrimary }}
            onSettingChange={(settings) => {
              setInitialState((s) => ({
                ...s,
                settings,
              }));
            }}
          />
        </App>
      </ConfigProvider>
    ),
    ...settings,
    colorPrimary,
    token: isDark
      ? undefined
      : getLightLayoutToken(
          isPrototypeBlue
            ? erpTheme.prototypeTokens
            : theme.getDesignToken({ token: { colorPrimary } }),
        ),
  };
};

/**
 * @name request 配置，可以配置错误处理
 * 它基于 axios 提供了一套统一的网络请求和错误处理方案。
 * @doc https://umijs.org/docs/max/request#配置
 */
export const request: RequestConfig = {
  ...errorConfig,
  baseURL: BASE_URL,
  // 请求拦截器
  requestInterceptors: [
    (config: RequestOptions) => {
      // 拦截请求配置，进行个性化处理。
      const localToken = localStorage.getItem(LOCAL_TOKEN);
      const currentUser: Auth.CurrentUser = JSON.parse(localToken ?? '{}');
      let headers: RequestOptions['headers'] = {
        ...config.headers,
        'Accept-Language': getLocale(),
      };
      if (currentUser.accessToken && currentUser.tokenType) {
        headers = {
          ...headers,
          Authorization: currentUser.tokenType.concat(
            ' ',
            currentUser.accessToken,
          ),
        };
        const OssStorageId = localStorage.getItem(LOCAL_OSS_STORAGE_ID);
        if (OssStorageId) {
          headers['Oss-Storage'] = OssStorageId;
        }
      }
      return {
        ...config,
        headers,
      };
    },
  ],
  // 响应拦截器
  responseInterceptors: [
    (response) => {
      // 拦截响应数据，进行个性化处理
      const { data } = response as unknown as Common.JsonResult;
      if (data?.success === false) {
        const error: HttpError = Error();
        error.name = 'BusinessError';
        error.info = { code: data.code, message: data.message };
        return Promise.reject(error);
      }
      return data;
    },
  ],
};

export function rootContainer(container: React.ReactNode) {
  return (
    <>
      <OfflineBanner />
      <ErrorBoundary>{container}</ErrorBoundary>
    </>
  );
}
