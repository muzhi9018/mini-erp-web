import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ css, token }) => ({
  page: css`
    &.ant-pro-page-container .ant-pro-page-container-children-container { padding: 0; }
  `,
  controls: css`
    && :is(.ant-input, .ant-input-affix-wrapper, .ant-select-single, .ant-picker) { font-size: 13px; }
    && :is(input.ant-input, .ant-input-affix-wrapper, .ant-picker) { padding: 6px 9px; }
    && input.ant-input:not(.ant-input-affix-wrapper input), && :is(.ant-input-affix-wrapper, .ant-select-single, .ant-picker) {
      height: 36px; min-height: 36px; border-radius: 8px;
    }
    && .ant-input-affix-wrapper > input.ant-input { padding: 0; min-height: 0; height: auto; }
    && .ant-select-single { padding-inline: 9px; }
    && .ant-picker-input input { font-size: 13px; }
    && textarea.ant-input { min-height: 75px; resize: vertical; padding: 6px 9px; line-height: 1.55; }
    && .ant-btn { gap: 7px; }
    && .ant-btn-primary { padding-inline: 14px; }
    && .ant-btn-icon .anticon { font-size: 16px; }
  `,
  workArea: css`
    background: ${token.colorBgLayout}; color: ${token.colorText}; min-width: 0;
    container: quotation / inline-size; font-size: 14px; line-height: 1.55;
    h1, h2, p, dl, dd { margin: 0; }
  `,
  header: css`
    background: ${token.colorBgContainer}; border-bottom: 1px solid ${token.colorBorderSecondary};
    padding: 19px clamp(14px, 3.2vw, 36px) 19px;
    > .ant-breadcrumb { font-size: 12px; }
    h1 { font-size: 29px; line-height: 1.3; font-weight: 720; overflow-wrap: anywhere; }
  `,
  headline: css`
    display: flex; justify-content: space-between; flex-wrap: wrap; align-items: flex-end; gap: 12px;
    padding-top: 16px;
  `,
  work: css`padding: 22px clamp(14px, 3.2vw, 36px) 28px;`,
  panel: css`
    background: ${token.colorBgContainer}; border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px; min-width: 0;
    h2 { font-size: 19px; line-height: 1.35; font-weight: 670; }
  `,
  padded: css`padding: 22px;`,
  stack: css`display: grid; min-width: 0; gap: 16px;`,
  columns: css`
    display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start;
    @container quotation (max-width: 1080px) { grid-template-columns: minmax(0, 1fr); }
  `,
  fields: css`
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; margin-top: 14px;
    @container quotation (max-width: 400px) { grid-template-columns: minmax(0, 1fr); }
  `,
  customers: css`
    grid-template-columns: repeat(4, minmax(0, 1fr));
    @container quotation (max-width: 880px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @container quotation (max-width: 400px) { grid-template-columns: minmax(0, 1fr); }
  `,
  field: css`
    display: grid; gap: 5px; min-width: 0; align-content: start; font-size: 13px;
    label { font-weight: 570; }
    [aria-hidden=true] { color: ${token.colorError}; }
    .ant-picker, .ant-select { width: 100%; }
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
  tableScroll: css`overflow-x: auto; max-width: 100%;`,
  table: css`
    width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px;
    th, td { padding: 10px 12px; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
    tr > :first-child { padding-left: 16px; }
    tr > :last-child { padding-right: 16px; }
    th { padding-block: 0; vertical-align: middle; background: ${token.colorFillAlter}; color: ${token.colorTextSecondary};
      font-size: 12px; height: 39px; font-weight: 640; white-space: nowrap; }
    td, th { border-bottom: 1px solid ${token.colorBorderSecondary}; }
    tbody tr:hover { background: ${token.colorFillAlter}; }
    .quote-right { text-align: right; font-variant-numeric: tabular-nums; }
    .quote-line-amount { height: 64px; }
  `,
  editTable: css`
    table-layout: fixed; min-width: 1120px;
    td { height: 64px; }
    :is(.quote-line-price, .quote-line-amount) > :first-child { padding-top: 8px; }
    && textarea.ant-input { min-height: 36px; height: 36px; width: 100%; }
    .ant-select { width: 128px; }
  `,
  index: css`font-variant-numeric: tabular-nums; font-size: 12px; color: ${token.colorTextSecondary};`,
  muted: css`color: ${token.colorTextSecondary}; font-size: 12px;`,
  amountCaption: css`margin-top: 3px; color: ${token.colorTextSecondary}; font-size: 12px;`,
  money: css`font-variant-numeric: tabular-nums; overflow-wrap: anywhere;`,
  prose: css`white-space: pre-wrap; overflow-wrap: anywhere;`,
  error: css`color: ${token.colorError}; font-size: 12px;`,
  lineAction: css`
    && > .ant-btn { width: 32px; height: 32px; padding: 0; }
    display: flex; gap: 4px; justify-content: flex-end;
  `,
  discount: css`
    display: flex; align-items: flex-start; gap: 8px; min-width: 0;
    > .ant-select { flex: 0 0 auto; width: 128px; }
    > .ant-input-affix-wrapper { min-width: 0; flex: 1; }
    :is(.ant-input-prefix, .ant-input-suffix) { color: ${token.colorTextSecondary}; font-size: 11px; }
  `,
  total: css`
    display: grid; gap: 10px; margin-top: 16px !important; font-size: 13px;
    > div { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
    dt { color: ${token.colorTextSecondary}; }
    dd { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
    > div:last-child { border-top: 1px solid ${token.colorBorderSecondary}; margin-top: 3px; padding-top: 12px; }
    > div:last-child dt { color: ${token.colorText}; font-weight: 650; }
    strong { color: ${token.colorPrimary}; font-size: 24px; line-height: 1.15; letter-spacing: -.03em; }
    small { font-size: .85em; letter-spacing: 0; }
  `,
  longTotal: css`&& { font-size: 18px; }`,
  tabs: css`
    > .ant-tabs-nav { padding-inline: 16px; margin-bottom: 0; }
    > .ant-tabs-nav .ant-tabs-tab { min-height: 44px; padding: 8px 14px; }
    > .ant-tabs-nav .ant-tabs-tab + .ant-tabs-tab { margin-left: 12px; }
    > .ant-tabs-nav .ant-tabs-ink-bar { height: 2px; }
  `,
  pagination: css`
    padding: 12px 16px; justify-content: flex-end;
    && .ant-pagination-item, && :is(.ant-pagination-prev, .ant-pagination-next) {
      min-width: 30px; height: 30px; line-height: 28px;
    }
  `,
  modal: css`
    && { padding: 0; border: 1px solid ${token.colorBorderSecondary}; border-radius: 13px; }
  `,
  modalHeader: css`
    && { margin: 0; padding: 13px 17px; border-bottom: 1px solid ${token.colorBorderSecondary}; }
  `,
  modalTitle: css`&& { font-size: 19px; line-height: 1.35; }`,
  modalBody: css`&& { padding: 17px; max-height: calc(100dvh - 190px); overflow: auto; }`,
  modalFooter: css`
    && { margin: 0; padding: 13px 17px; border-top: 1px solid ${token.colorBorderSecondary}; }
  `,
  templateConfirm: css`
    && .ant-modal-header {
      display: flex; align-items: center; min-height: 59px; padding-inline-end: 57px;
    }
    && .ant-modal-close {
      top: 13px; inset-inline-end: 17px; width: 32px; height: 32px;
      display: grid; place-items: center;
      border: 1px solid ${token.colorBorderSecondary}; border-radius: 8px;
      color: ${token.colorText};
    }
    && .ant-modal-close-x { line-height: 1; }
    && .ant-modal-footer > .ant-btn + .ant-btn { margin-inline-start: 9px; }
  `,
}));
