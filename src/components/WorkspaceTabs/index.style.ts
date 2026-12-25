import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ css, token }) => ({
  root: css`
    min-width: 0;

    > .ant-tabs-nav {
      margin: 0 0 18px;
      padding: 0;
    }

    > .ant-tabs-nav::before {
      border-bottom: 1px solid ${token.colorBorderSecondary};
    }

    > .ant-tabs-nav .ant-tabs-nav-wrap {
      overflow-y: hidden;
    }

    > .ant-tabs-nav .ant-tabs-nav-list {
      gap: 24px;
    }

    > .ant-tabs-nav .ant-tabs-tab {
      min-height: 42px;
      margin: 0;
      padding: 10px 0;
      border: 0;
      border-radius: 0;
      background: transparent;
      color: ${token.colorTextSecondary};
      font-size: 13px;
      font-weight: 400;
      line-height: 20px;
      transition: color 0.15s ease;
    }

    > .ant-tabs-nav .ant-tabs-tab + .ant-tabs-tab {
      margin: 0;
    }

    > .ant-tabs-nav .ant-tabs-tab .ant-tabs-tab-btn {
      display: inline-flex;
      align-items: center;
      color: inherit;
      white-space: nowrap;
      text-shadow: none;
    }

    > .ant-tabs-nav .ant-tabs-tab:not(.ant-tabs-tab-disabled):hover {
      background: transparent;
      color: ${token.colorPrimary};
    }

    > .ant-tabs-nav .ant-tabs-tab.ant-tabs-tab-active {
      background: transparent;
      color: ${token.colorPrimary};
    }

    > .ant-tabs-nav .ant-tabs-tab.ant-tabs-tab-active .ant-tabs-tab-btn {
      color: ${token.colorPrimary};
      font-weight: 600;
      text-shadow: none;
    }

    > .ant-tabs-nav .ant-tabs-tab .ant-tabs-tab-btn:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: -2px;
      border-radius: 4px;
    }

    > .ant-tabs-nav .ant-tabs-ink-bar {
      height: 2px;
      border-radius: 0;
      background: ${token.colorPrimary};
    }

    > .ant-tabs-nav .ant-tabs-extra-content {
      display: flex;
      align-items: center;
    }

    > .ant-tabs-content-holder {
      min-width: 0;
    }

    @media (max-width: 800px) {
      > .ant-tabs-nav .ant-tabs-nav-list {
        gap: 16px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      > .ant-tabs-nav .ant-tabs-tab,
      > .ant-tabs-nav .ant-tabs-ink-bar {
        transition: none;
      }
    }
  `,
  inset: css`
    > .ant-tabs-nav {
      margin-bottom: 0;
      padding: 0 18px;
    }

    @media (max-width: 800px) {
      > .ant-tabs-nav {
        padding-inline: 14px;
      }
    }
  `,
  tabLabel: css`
    display: inline-flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  `,
  badge: css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 6px;
    border: 0;
    border-radius: 999px;
    background: color-mix(in srgb, ${token.colorTextSecondary} 11%, transparent);
    color: ${token.colorTextSecondary};
    font-size: 11px;
    font-weight: 600;
    line-height: 16px;
    letter-spacing: 0.01em;
    font-variant-numeric: tabular-nums;
    transition: background-color 0.15s ease, color 0.15s ease;

    .ant-tabs-tab:not(.ant-tabs-tab-disabled):hover & {
      color: ${token.colorPrimary};
    }

    .ant-tabs-tab-active & {
      background: color-mix(in srgb, ${token.colorPrimary} 13%, transparent);
      color: ${token.colorPrimary};
    }

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
}));
