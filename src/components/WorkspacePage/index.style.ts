import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ token, css }) => ({
  page: css`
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
  header: css`
    padding: 22px 36px 18px;
    background: ${token.colorBgContainer};
    border-bottom: 1px solid ${token.colorBorderSecondary};
    line-height: 1.55;
    .erp-page-crumb { margin-bottom: 16px; }
    @media (max-width: 800px) {
      padding: 22px 16px 18px;
    }
  `,
  compactHeader: css`
    .erp-page-crumb { margin-bottom: 0; }
  `,
  headline: css`
    display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
    min-height: 63px;
    gap: 12px;
    @media (max-width: 800px) { min-height: 59px; gap: 16px; }
  `,
  titleRow: css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    min-height: 38px;
    @media (max-width: 800px) { min-height: 34px; }
  `,
  title: css`
    margin: 0;
    font-size: 29px;
    line-height: 38px;
    font-weight: 700;
    letter-spacing: -.025em;
    overflow-wrap: anywhere;
    outline: none;
    @media (max-width: 800px) { font-size: 26px; line-height: 34px; }
  `,
  subtitle: css`
    margin-top: 5px;
    color: ${token.colorTextSecondary};
    font-size: 13px;
    line-height: 20px;
    overflow-wrap: anywhere;
  `,
  actions: css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    max-width: 100%;
  `,
  extra: css`
    margin-top: 16px;
  `,
  content: css`
    display: grid; gap: 16px; min-width: 0;
    padding: 22px 36px 28px;
    @media (max-width: 800px) { padding: 18px 16px 24px; }
  `,

  panel: css`
    background: ${token.colorBgContainer}; border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px; min-width: 0;
    h2 { font-size: 19px; line-height: 1.35; font-weight: 670; }
  `,
  padded: css`padding: 22px;`,
  stack: css`display: grid; min-width: 0; gap: 16px;`,
  dualAt1100: css`
    display: grid; gap: 16px; min-width: 0;
    @media (min-width: 1101px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  `,
  flowBar: css`
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px;
    min-width: 0; padding: 18px 22px; border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px; background: ${token.colorBgContainer};
    @media (max-width: 1100px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @media (max-width: 800px) { gap: 16px 12px; padding: 16px; }
  `,
  flowStep: css`
    display: flex; align-items: center; gap: 12px; min-width: 0;
    @media (max-width: 800px) { align-items: flex-start; gap: 8px; }
  `,
  flowStepNumber: css`
    display: grid; place-items: center; flex: none; width: 28px; height: 28px;
    border-radius: 50%; font-size: 12px; font-weight: 600;
    color: ${token.colorPrimary};
    background: color-mix(in srgb, ${token.colorPrimary} 8%, ${token.colorBgContainer});
  `,
  paymentTabs: css`
    min-width: 0;
    > .ant-tabs-nav { margin: 0; }
    > .ant-tabs-nav::before { border-bottom: 1px solid ${token.colorBorderSecondary}; }
    > .ant-tabs-nav .ant-tabs-nav-wrap { overflow: visible; white-space: normal; }
    > .ant-tabs-nav .ant-tabs-nav-list {
      flex-wrap: wrap; transform: none !important; gap: 24px;
    }
    > .ant-tabs-nav .ant-tabs-nav-operations { display: none; }
    > .ant-tabs-nav .ant-tabs-tab {
      margin: 0 !important; padding: 12px 0; min-height: 44px;
      color: ${token.colorTextSecondary}; font-size: 13px;
    }
    > .ant-tabs-nav .ant-tabs-tab .ant-tabs-tab-btn {
      display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;
    }
    > .ant-tabs-nav .ant-tabs-tab-active .ant-tabs-tab-btn {
      color: ${token.colorPrimary}; font-weight: 600;
    }
    > .ant-tabs-nav .ant-tabs-ink-bar { height: 2px; background: ${token.colorPrimary}; }
    > .ant-tabs-content-holder { min-width: 0; }
    [data-pay-badge] {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
      background: ${token.colorFillTertiary}; border: 1px solid ${token.colorBorderSecondary};
      color: ${token.colorTextSecondary}; font-size: 11px; font-weight: 600;
      line-height: 1; font-variant-numeric: tabular-nums;
    }
    .ant-tabs-tab-active [data-pay-badge] {
      background: color-mix(in srgb, ${token.colorPrimary} 12%, ${token.colorBgContainer});
      border-color: color-mix(in srgb, ${token.colorPrimary} 28%, ${token.colorBorderSecondary});
      color: ${token.colorPrimary};
    }
    @media (max-width: 640px) {
      > .ant-tabs-nav .ant-tabs-nav-list { gap: 16px; }
    }
  `,
  groupHint: css`
    padding: 12px 16px; margin-bottom: 16px;
    border: 1px solid ${token.colorBorderSecondary}; border-radius: 8px;
    background: ${token.colorFillAlter}; color: ${token.colorText};
    font-size: 13px; line-height: 1.7; overflow-wrap: anywhere;
  `,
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
  payoutRows: css`
    table th { padding: 12px 16px; height: auto; }
    table td { padding: 17px 16px; }
    table tbody td { height: 92px; }
    table td:first-child > a {
      min-height: 36px; line-height: 36px; white-space: nowrap;
      color: ${token.colorLink}; font-weight: 500;
    }
  `,
  protoTableRows: css`
    table th { padding: 12px 16px; height: auto; font-weight: 500; }
    table td { padding: 17px 16px; }
  `,
  paymentRows: css`
    table td:first-child > a { min-height: 36px; line-height: 36px; }
    table td:last-child .ant-btn-link {
      padding-inline: 0; font-size: 12px; min-height: 28px;
    }
    table td:last-child > div { gap: 6px; }
  `,
  reimbRows: css`
    table th { padding: 12px 16px; height: auto; font-weight: 500; }
    table td { padding: 17px 16px; }
    table td:first-child > a {
      min-height: 36px; line-height: 36px; font-weight: 400;
      color: ${token.colorPrimary};
    }
    table td:first-child > a:hover { color: ${token.colorPrimary}; text-decoration: underline; }
    table td:first-child > span { margin-top: 4px; }
    table td:first-child > span > a { color: ${token.colorTextSecondary}; font-weight: 400; }
    table td:last-child .ant-btn-link { padding-inline: 3px; }
  `,
  protoProTable: css`
    &&& .ant-table-thead > tr > th {
      padding: 12px 16px; font-size: 12px; font-weight: 500; line-height: 18.6px;
    }
    &&& .ant-table-tbody > tr > td { padding: 17px 16px; }
  `,
  quoteProTable: css`
    &&& .ant-table-thead > tr > th {
      padding: 10px 12px; font-size: 12px; font-weight: 600; line-height: 18px; white-space: nowrap;
    }
    &&& .ant-table-thead > tr > th:first-child { padding-left: 16px; }
    &&& .ant-table-thead > tr > th:last-child { padding-right: 16px; }
    &&& .ant-table-tbody > tr > td { padding: 10px 12px; }
    &&& .ant-table-tbody > tr > td:first-child { padding-left: 16px; }
    &&& .ant-table-tbody > tr > td:last-child { padding-right: 16px; }
  `,
  stats: css`
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    min-width: 0;
    @media (max-width: 800px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
  `,
  stat: css`
    min-width: 0;
    padding: 18px 22px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px;
    background: ${token.colorBgContainer};
    > span {
      display: block;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      line-height: 18.6px;
    }
    > strong {
      display: block;
      margin: 5px 0;
      color: ${token.colorText};
      font-size: 25px;
      font-weight: 600;
      line-height: 1.55;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    > small {
      display: block;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      line-height: 18.6px;
    }
    @media (max-width: 800px) {
      padding: 14px;
      > strong { font-size: 20px; }
    }
  `,
  queryFilters: css`
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 16px;
    padding: 20px 22px;
    min-width: 0;
    .ant-form-item {
      flex: 1;
      min-width: 125px;
      max-width: 200px;
      margin: 0;
    }
    .ant-form-item:first-child {
      flex: 1.6;
      min-width: 220px;
      max-width: 320px;
    }
    .ant-form-item-label {
      padding: 0 0 5px;
      font-size: 12px;
      line-height: 18.6px;
    }
    .ant-form-item-label > label {
      height: auto;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      font-weight: 400;
      line-height: 18.6px;
    }
    .ant-form-item-label > label::after { display: none; }
    .ant-form-item-control-input { min-height: 36px; }
    .erp-query-field {
      display: grid;
      flex: 1;
      align-content: start;
      gap: 5px;
      min-width: 125px;
      max-width: 200px;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      line-height: 18.6px;
    }
    .erp-query-field:first-child {
      flex: 1.6;
      min-width: 220px;
      max-width: 320px;
    }
    .erp-query-field > :not(span) { width: 100%; min-width: 0; }
    .erp-query-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: none;
      flex-wrap: wrap;
    }
    @media (max-width: 800px) {
      gap: 12px;
      padding: 16px;
      .ant-form-item,
      .erp-query-field { flex: 1 1 calc(50% - 8px); min-width: 0; max-width: none; }
      .ant-form-item:first-child,
      .erp-query-field:first-child { flex-basis: 100%; min-width: 0; max-width: none; }
      .erp-query-actions { width: 100%; }
    }
  `,
  evenFirst: css`
    .ant-form-item:first-child,
    .erp-query-field:first-child {
      flex: 1;
      min-width: 150px;
      max-width: 200px;
    }
    @media (max-width: 800px) {
      .ant-form-item:first-child,
      .erp-query-field:first-child {
        flex: 1 1 100%;
        min-width: 0;
        max-width: none;
      }
    }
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
