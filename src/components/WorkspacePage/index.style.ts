import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ token, css }) => ({
  page: css`
    &.ant-pro-page-container .ant-pro-page-container-children-container { padding: 0; }
    && .ant-pro-page-container-warp-page-header {
      padding: 19px clamp(14px, 3.2vw, 36px);
      background: ${token.colorBgContainer};
      border-bottom: 1px solid ${token.colorBorderSecondary};
      line-height: 1.55;
      .ant-page-header-breadcrumb { padding-top: 0; font-size: 12px; line-height: 20px; }
      .ant-page-header-content { padding-top: 16px; }
    }
    container: workspace / inline-size;
    min-width: 0;
    background: ${token.colorBgLayout};
    color: ${token.colorText};
    font-family: ${token.fontFamily};
    font-size: 14px;
    line-height: 1.55;
    h1, h2, p, dl, dd { margin: 0; }
    h2 { line-height: 1.35; }
    h3 { font-size: 15px; }
  `,
  headline: css`
    display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
    gap: 12px;
  `,
  title: css`font-size: 29px; line-height: 1.3; font-weight: 720; overflow-wrap: anywhere;`,
  subtitle: css`margin-top: 4px; color: ${token.colorTextSecondary}; font-size: 12px; line-height: 1.55;`,
  content: css`
    display: grid; gap: 16px; min-width: 0;
    padding: 22px clamp(14px, 3.2vw, 36px) 28px;
  `,

  panel: css`
    background: ${token.colorBgContainer}; border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px; min-width: 0;
    h2 { font-size: 19px; line-height: 1.35; font-weight: 670; }
  `,
  padded: css`padding: 22px;`,
  stack: css`display: grid; min-width: 0; gap: 16px;`,
  columns: css`
    display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start;
    @container workspace (max-width: 1080px) { grid-template-columns: minmax(0, 1fr); }
  `,
  fields: css`
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; margin-top: 14px;
    > .col-span-2 { grid-column: 1 / -1; }
    @media (max-width: 575px) { grid-template-columns: minmax(0, 1fr); }
    @container workspace (max-width: 400px) { grid-template-columns: minmax(0, 1fr); }
  `,
  customers: css`
    grid-template-columns: repeat(4, minmax(0, 1fr));
    @container workspace (max-width: 880px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    > .col-span-2 { grid-column: 1 / -1; }
    @media (max-width: 575px) { grid-template-columns: minmax(0, 1fr); }
    @container workspace (max-width: 400px) { grid-template-columns: minmax(0, 1fr); }
  `,
  section: css`
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
    padding: 14px 16px; gap: 12px;
  `,
  filters: css`
    display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
    padding: 14px 17px; border-bottom: 1px solid ${token.colorBorderSecondary};
  `,
  search: css`
    &&.ant-input-affix-wrapper { width: 335px; max-width: 100%; padding-inline-start: 10px; gap: 7px; }
    .ant-input-prefix { margin: 0; }
    .ant-input-prefix svg { width: 16px; height: 16px; }
  `,
  listTitle: css`
    && { vertical-align: middle; }
    > a {
      display: block; width: fit-content; max-width: 100%;
      color: ${token.colorText}; font-weight: 650;
      overflow-wrap: anywhere; text-decoration: none;
    }
    > a:hover { color: ${token.colorPrimary}; text-decoration: underline; }
    > a:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }
    > span { display: block; margin-top: 3px; letter-spacing: .012em; }
  `,
  listRows: css`
    tbody td { vertical-align: middle; }
    tbody tr:last-child td { border-bottom: 0; }
  `,
  listPager: css`
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: 10px; padding: 10px 16px; border-top: 1px solid ${token.colorBorderSecondary};
    && .ant-select-single { height: 30px; min-height: 30px; }
    .ant-pagination { margin: 0; font-variant-numeric: tabular-nums; }
    && :is(.ant-pagination-prev, .ant-pagination-next) { width: 30px; height: 30px; }
    && .ant-pagination-item-link {
      border: 1px solid ${token.colorBorderSecondary}; border-radius: 8px;
    }
  `,
  rowActions: css`
    display: flex; justify-content: flex-end; align-items: flex-start;
    gap: 3px; white-space: nowrap;
    && .ant-btn-link { min-height: 33px; padding: 2px 5px; font-size: 13px; font-weight: 400; }
    && .ant-btn-link:hover:not(:disabled) { text-decoration: underline; }
  `,
  muted: css`color: ${token.colorTextSecondary}; font-size: 12px;`,
  amountCaption: css`margin-top: 3px; color: ${token.colorTextSecondary}; font-size: 12px;`,
  money: css`font-variant-numeric: tabular-nums; overflow-wrap: anywhere;`,
  prose: css`white-space: pre-wrap; overflow-wrap: anywhere;`,
  tabs: css`
    > .ant-tabs-nav { padding-inline: 16px; margin-bottom: 0; }
    > .ant-tabs-nav .ant-tabs-tab { min-height: 44px; padding: 8px 14px; }
    > .ant-tabs-nav .ant-tabs-tab + .ant-tabs-tab { margin-left: 12px; }
    > .ant-tabs-nav .ant-tabs-ink-bar { height: 2px; }
  `,
  wrapTabs: css`
    min-width: 0;
    > .ant-tabs-nav { padding-inline: 16px; margin-bottom: 0; }
    > .ant-tabs-nav .ant-tabs-nav-wrap { overflow: visible; white-space: normal; }
    > .ant-tabs-nav .ant-tabs-nav-list {
      flex-wrap: wrap; transform: none !important; row-gap: 4px;
    }
    > .ant-tabs-nav .ant-tabs-nav-operations { display: none; }
    > .ant-tabs-nav .ant-tabs-tab { min-height: 44px; padding: 8px 14px; margin: 0; }
    > .ant-tabs-nav .ant-tabs-tab + .ant-tabs-tab { margin-left: 12px; }
    > .ant-tabs-nav .ant-tabs-ink-bar { height: 2px; }
    > .ant-tabs-content-holder { min-width: 0; }
    @media (max-width: 640px) {
      > .ant-tabs-nav { padding-inline: 8px; }
      > .ant-tabs-nav .ant-tabs-tab { padding: 8px 10px; }
      > .ant-tabs-nav .ant-tabs-tab + .ant-tabs-tab { margin-left: 4px; }
      > .ant-tabs-nav .ant-tabs-ink-bar { display: none; }
    }
  `,
}));
