import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ token, css }) => ({
  page: css`
    container: workspace / inline-size;
    min-width: 0;
    background: ${token.colorBgLayout};
    color: ${token.colorText};
    font-family: ${token.fontFamily};
    font-size: 13px;
    line-height: 20px;
    h1, h2, p, dl, dd { margin: 0; }
    h2 { line-height: 24px; }
    h3 { font-size: 14px; line-height: 20px; font-weight: 600; }
  `,
  header: css`
    padding: 20px 36px 18px;
    background: ${token.colorBgContainer};
    border-bottom: 1px solid ${token.colorBorderSecondary};
    line-height: 20px;
    .erp-page-crumb { margin-bottom: 12px; }
    @media (max-width: 800px) {
      padding: 20px 16px 18px;
    }
  `,
  compactHeader: css`
    .erp-page-crumb { margin-bottom: 0; }
  `,
  headline: css`
    display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
    min-height: 56px;
    gap: 12px;
    @media (max-width: 800px) { min-height: 54px; gap: 16px; }
  `,
  titleRow: css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    min-height: 32px;
    @media (max-width: 800px) { min-height: 30px; }
  `,
  title: css`
    margin: 0;
    font-size: 24px;
    line-height: 32px;
    font-weight: 600;
    letter-spacing: -.015em;
    overflow-wrap: anywhere;
    outline: none;
    @media (max-width: 800px) { font-size: 22px; line-height: 30px; }
  `,
  subtitle: css`
    margin-top: 4px;
    color: ${token.colorTextSecondary};
    font-size: 13px;
    line-height: 20px;
    font-weight: 400;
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
    h2 { font-size: 16px; line-height: 24px; font-weight: 600; letter-spacing: -.01em; }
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
      color: ${token.colorText}; font-weight: 600;
      overflow-wrap: anywhere; text-decoration: none;
    }
    > a:hover { color: ${token.colorPrimary}; text-decoration: underline; }
    > a:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }
    > span { display: block; margin-top: 2px; font-size: 12px; line-height: 18px; letter-spacing: .012em; }
  `,
  listRows: css``,
  payoutRows: css`
    table td:first-child > a {
      white-space: nowrap;
      color: ${token.colorLink}; font-weight: 500;
    }
  `,
  protoTableRows: css``,
  paymentRows: css`
    table td:last-child .ant-btn-link {
      padding-inline: 0;
    }
    table td:last-child > div { gap: 6px; }
  `,
  reimbRows: css`
    table td:first-child > a {
      font-weight: 400;
      color: ${token.colorPrimary};
    }
    table td:first-child > a:hover { color: ${token.colorPrimary}; text-decoration: underline; }
    table td:first-child > span { margin-top: 2px; }
    table td:first-child > span > a { color: ${token.colorTextSecondary}; font-weight: 400; }
    table td:last-child .ant-btn-link { padding-inline: 3px; }
  `,
  protoProTable: css``,
  quoteProTable: css``,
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
      font-size: 24px;
      font-weight: 600;
      line-height: 28px;
      letter-spacing: -.02em;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    > small {
      display: block;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      line-height: 18px;
    }
    @media (max-width: 800px) {
      padding: 14px;
      > strong { font-size: 20px; line-height: 24px; }
    }
  `,
  queryFilters: css`
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    align-items: end;
    gap: 14px 16px;
    padding: 20px 22px;
    min-width: 0;
    .ant-form-item,
    .erp-query-field {
      min-width: 0;
      max-width: none;
      width: 100%;
      margin: 0;
    }
    .ant-form-item-label {
      padding: 0 0 5px;
      font-size: 12px;
      line-height: 18px;
    }
    .ant-form-item-label > label {
      height: auto;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      font-weight: 500;
      line-height: 18px;
      letter-spacing: 0.01em;
    }
    .ant-form-item-label > label::after { display: none; }
    .ant-form-item-control-input { min-height: 36px; }
    .erp-query-field {
      display: grid;
      align-content: start;
      gap: 5px;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      font-weight: 500;
      line-height: 18px;
    }
    .erp-query-field > span {
      font-size: 12px;
      font-weight: 500;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
    .erp-query-field > :not(span),
    .ant-form-item-control-input-content > * {
      width: 100%;
      min-width: 0;
      max-width: none;
    }
    .ant-input-affix-wrapper,
    .ant-input:not(.ant-input-affix-wrapper .ant-input),
    .ant-picker,
    .ant-select {
      width: 100%;
      min-width: 0;
      max-width: none;
      height: 36px;
      min-height: 36px;
      border-radius: 8px;
      font-size: 13px;
    }
    .ant-input-affix-wrapper .ant-input {
      height: auto;
      min-height: 0;
      border-radius: 0;
      font-size: 13px;
    }
    .ant-select .ant-select-selector {
      height: 36px;
      min-height: 36px;
      border-radius: 8px;
      font-size: 13px;
    }
    .ant-picker-input > input {
      font-size: 13px;
    }
    .erp-query-actions {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 10px;
      flex-wrap: wrap;
      min-width: 0;
    }
    .erp-query-actions .ant-btn {
      height: 36px;
      min-height: 36px;
      border-radius: 8px;
      font-size: 13px;
      white-space: nowrap;
    }
    .erp-query-actions .ant-btn-link {
      padding-inline: 4px;
    }
    @media (max-width: 1560px) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    @media (max-width: 1240px) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    @media (max-width: 800px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      padding: 16px;
      .erp-query-range,
      .ant-form-item:has(.ant-picker-range),
      .erp-query-field:has(.ant-picker-range),
      .erp-query-actions {
        grid-column: 1 / -1;
      }
    }
  `,
  evenFirst: css``,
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
    display: flex; justify-content: flex-end; align-items: center;
    gap: 6px; white-space: nowrap;
    && .ant-btn-link { height: auto; min-height: 0; padding: 0 3px; font-size: 13px; font-weight: 500; line-height: 20px; }
    && .ant-btn-link:hover:not(:disabled) { text-decoration: underline; }
  `,
  muted: css`color: ${token.colorTextSecondary}; font-size: 12px; line-height: 18px;`,
  amountCaption: css`margin-top: 2px; color: ${token.colorTextSecondary}; font-size: 12px; line-height: 18px;`,
  money: css`font-variant-numeric: tabular-nums; overflow-wrap: anywhere;`,
  prose: css`white-space: pre-wrap; overflow-wrap: anywhere;`,
}));
