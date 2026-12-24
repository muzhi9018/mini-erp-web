import { createStyles } from 'antd-style';
import { useStyles as useWorkspaceStyles } from '@/components/WorkspacePage/index.style';

const useSalesStyles = createStyles(({ css, token }) => ({
  templateList: css`
    && .ant-tabs-nav {
      margin: 0; padding: 12px 16px 0;
    }
    && .ant-tabs-nav::before { border-bottom: 0; }
    && .ant-tabs-tab {
      min-height: 34px; margin: 0; padding: 5px 10px;
      border: 1px solid transparent; border-radius: 7px;
      background: transparent;
    }
    && .ant-tabs-tab + .ant-tabs-tab { margin-left: 4px; }
    && .ant-tabs-tab.ant-tabs-tab-active { background: ${token.colorPrimaryBg}; }
    && .ant-tabs-ink-bar { display: none; }
    .ant-tabs-tab:not(.ant-tabs-tab-active) .ant-tabs-tab-btn {
      color: ${token.colorTextSecondary};
    }
    && .ant-tabs-tab:hover .ant-tabs-tab-btn { color: ${token.colorPrimaryText}; }
    && .ant-tabs-tab-active .ant-tabs-tab-btn {
      color: ${token.colorPrimaryText}; font-weight: 600;
    }
    tbody td { vertical-align: middle; }
    tbody tr:last-child td { border-bottom: 0; }
  `,
  templateChooserTabs: css`
    && .ant-tabs-nav { margin: 0 0 16px; padding: 0; }
    && .ant-tabs-nav::before { border-bottom: 0; }
    && .ant-tabs-nav .ant-tabs-nav-list { gap: 9px; }
    && .ant-tabs-tab {
      min-height: 36px; margin: 0; padding: 5px 11px;
      border: 1px solid ${token.colorBorderSecondary}; border-radius: 8px;
      background: ${token.colorBgContainer};
    }
    && .ant-tabs-tab + .ant-tabs-tab { margin-left: 0; }
    && .ant-tabs-tab:hover { background: ${token.colorPrimaryBg}; }
    && .ant-tabs-tab-active { background: ${token.colorPrimary}; border-color: ${token.colorPrimary}; }
    && .ant-tabs-tab-active:hover { background: ${token.colorPrimary}; }
    .ant-tabs-tab:not(.ant-tabs-tab-active) .ant-tabs-tab-btn {
      color: ${token.colorText};
    }
    && .ant-tabs-tab-active .ant-tabs-tab-btn { color: #fff; font-weight: 500; }
    && .ant-tabs-ink-bar { display: none; }
  `,
  templateChooserTable: css`
    && .ant-table { font-size: 13px; }
    && .ant-table-thead > tr > th {
      padding: 10px 12px; font-size: 12px; font-weight: 600;
      background: ${token.colorFillAlter};
      color: ${token.colorTextSecondary};
      border-bottom: 1px solid ${token.colorBorderSecondary};
    }
    && .ant-table-tbody > tr > td {
      padding: 12px; white-space: normal; overflow-wrap: anywhere;
      border-bottom: 1px solid ${token.colorBorderSecondary};
    }
    && .ant-table-tbody > tr > td:nth-child(2),
    && .ant-table-tbody > tr > td:last-child,
    && .ant-table-thead > tr > th:last-child { white-space: nowrap; }
    && .ant-table-tbody > tr > td:nth-child(2) { width: 108px; }
    && .ant-table-tbody > tr > td:last-child { width: 76px; }
    @media (max-width: 520px) {
      && .ant-table-thead > tr > th { padding: 8px 6px; white-space: normal; }
      && .ant-table-tbody > tr > td { padding: 10px 6px; }
      && .ant-table-tbody > tr > td:nth-child(2) { width: 88px; }
      && .ant-table-tbody > tr > td:last-child { width: 58px; }
    }
  `,
  templateStatus: css`
    && {
      display: inline-flex; align-items: center; gap: 6px;
      margin-inline-end: 0; border: 0; border-radius: 5px;
      padding: 3px 8px; font-size: 12px; line-height: 1.3; white-space: nowrap;
    }
    &::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  `,
  templateEmpty: css`
    display: grid; justify-items: center; gap: 8px;
    padding: 38px 15px; text-align: center; color: ${token.colorTextSecondary};
    > span {
      display: grid; place-items: center; width: 40px; height: 40px; border-radius: 10px;
      background: ${token.colorPrimaryBg}; color: ${token.colorPrimary}; font-size: 20px;
    }
    > h3 { margin: 0; font-size: 15px; font-weight: 650; color: ${token.colorText}; }
  `,
  templateFields: css`
    && { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    @container workspace (max-width: 680px) {
      && { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @container workspace (max-width: 400px) {
      && { grid-template-columns: minmax(0, 1fr); }
    }
  `,
  templateFacts: css`
    && { margin-top: 15px; }
    column-gap: 20px;
    dt { margin-bottom: 3px; }
  `,
  templateOrderRemark: css`
    && { margin-top: 13px; }
    dt { color: ${token.colorTextSecondary}; font-size: 12px; margin-bottom: 3px; }
    dd { white-space: pre-wrap; overflow-wrap: anywhere; }
  `,
  templateLineRemark: css`
    margin-top: 4px; color: ${token.colorTextSecondary};
    font-size: 12px; line-height: 18px;
    white-space: pre-wrap; overflow-wrap: anywhere;
  `,
  templateRate: css`max-width: 128px;`,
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
  index: css`font-variant-numeric: tabular-nums; font-size: 12px; color: ${token.colorTextSecondary};`,
  detailFacts: css`
    column-gap: 20px;
    dt { margin-bottom: 3px; font-weight: 400; }
  `,
  detailLineRemark: css`
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
    overflow: hidden; white-space: pre-wrap; overflow-wrap: anywhere;
  `,
  detailSummary: css`
    > section > dl { margin-top: 0 !important; }
  `,
  detailDiscount: css`
    display: grid; gap: 6px; margin-block: 14px; padding-block: 13px;
    border-block: 1px solid ${token.colorBorderSecondary};
  `,
  lineAction: css`
    && > .ant-btn { width: 32px; height: 32px; padding: 0; }
    display: flex; gap: 4px; justify-content: flex-end;
  `,
  discount: css`
    display: grid; grid-template-columns: minmax(118px, 1fr) minmax(74px, .87fr);
    align-items: flex-start; gap: 8px; min-width: 0;
    > .ant-select { width: 100%; min-width: 0; }
    > .ant-input-affix-wrapper { min-width: 0; width: 100%; }
    :is(.ant-input-prefix, .ant-input-suffix) { color: ${token.colorTextSecondary}; font-size: 11px; }
  `,
  quoteColumns: css`
    display: grid; grid-template-columns: minmax(0, 1fr) 400px;
    gap: 16px; align-items: start;
    @container workspace (max-width: 1080px) { grid-template-columns: minmax(0, 1fr); }
  `,
  quoteSummary: css`
    align-self: start; position: sticky; top: 80px;
    @container workspace (max-width: 1080px) { position: static; }
  `,
  quoteLines: css`
    container: quote-lines / inline-size;
    min-width: 0;
  `,
  quoteEditHead: css`
    display: grid; grid-template-columns: 2% 35% 5% 13% 30% 10% 5%;
    align-items: start; row-gap: 12px; padding: 10px 16px; text-align: left;
    border-top: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorFillAlter}; color: ${token.colorTextSecondary};
    font-size: 12px; line-height: 18px;
    > * { min-width: 0; padding-right: 12px; }
    > :last-child { padding-right: 0; }
    @container quote-lines (max-width: 1100px) { display: none; }
  `,
  quoteEditLine: css`
    display: grid; grid-template-columns: 2% 35% 5% 13% 30% 10% 5%;
    align-items: start; row-gap: 12px; padding: 16px; text-align: left;
    margin: 0; border: 0; border-top: 1px solid ${token.colorBorderSecondary};
    > * { min-width: 0; padding-right: 12px; }
    > :last-child { padding-right: 0; }
    @container quote-lines (max-width: 1100px) {
      grid-template-columns: 24px 64px minmax(0, 1fr) minmax(0, 1fr) 64px;
      column-gap: 12px;
      > * { padding-right: 0; }
    }
    @container quote-lines (max-width: 520px) {
      grid-template-columns: 24px 64px minmax(0, 1fr) 64px;
      column-gap: 8px; padding: 12px;
    }
  `,
  quoteEditIndex: css`
    && { padding-top: 8px; padding-right: 4px; }
    grid-column: 1; grid-row: 1 / 3;
    color: ${token.colorTextSecondary}; font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    @container quote-lines (max-width: 520px) { && { padding-top: 0; } }
  `,
  quoteEditInfo: css`
    grid-column: 2; grid-row: 1 / 3; align-self: stretch;
    display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px;
    > * { min-width: 0; }
    @container quote-lines (max-width: 1100px) { display: contents; }
  `,
  quoteEditImage: css`
    grid-column: 1; grid-row: 1 / 3; align-self: stretch; min-height: 96px;
    display: grid; place-items: center; overflow: hidden; min-width: 0;
    border: 1px solid ${token.colorBorderSecondary}; border-radius: 7px;
    background: ${token.colorFillAlter}; color: ${token.colorTextSecondary};
    img { display: block; width: 100%; height: 100%; object-fit: contain; }
    > span { display: grid; justify-items: center; gap: 2px; font-size: 9px; line-height: 12px; white-space: nowrap; }
    > span svg { width: 20px; height: 20px; }
    @container quote-lines (max-width: 1100px) {
      grid-column: 2; grid-row: 1; min-height: 64px; height: 64px; width: 64px;
      align-self: start;
    }
  `,
  quoteEditProduct: css`
    grid-column: 2; grid-row: 1; display: grid; align-content: start; gap: 2px;
    min-width: 0; overflow-wrap: anywhere;
    > strong { display: block; font-weight: 650; overflow-wrap: anywhere; }
    > span { display: block; overflow-wrap: anywhere; }
    @container quote-lines (max-width: 1100px) { grid-column: 3 / 5; grid-row: 1; }
    @container quote-lines (max-width: 520px) { grid-column: 3 / -1; grid-row: 1; }
  `,
  quoteEditPrice: css`
    && { padding-top: 6px; padding-right: 4px; }
    grid-column: 3; grid-row: 1; min-width: 0;
    font-size: 13px; line-height: 20px;
    font-variant-numeric: tabular-nums; white-space: normal; overflow-wrap: break-word;
    @container quote-lines (max-width: 1100px) {
      && { padding-top: 0; padding-right: 0; }
      grid-column: 1 / 4; grid-row: 2; text-align: left; white-space: normal;
    }
    @container quote-lines (max-width: 520px) { grid-column: 1 / 3; grid-row: 3; }
  `,
  quoteEditQuantity: css`
    grid-column: 4; grid-row: 1; min-width: 0;
    @container quote-lines (max-width: 1100px) { grid-column: 4 / -1; grid-row: 2; }
    @container quote-lines (max-width: 520px) { grid-column: 3 / -1; grid-row: 3; }
  `,
  quoteQtyControl: css`
    display: flex; min-width: 0; height: 36px;
    border: 1px solid ${token.colorBorderSecondary}; border-radius: 8px;
    background: ${token.colorBgContainer};
    &:focus-within { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }
    &[data-invalid='true'] { border-color: ${token.colorError}; }
    .ant-input { flex: 1; width: 0; min-width: 0; height: 34px; border: 0; border-radius: 7px 0 0 7px; box-shadow: none; }
    .ant-input:focus { box-shadow: none; }
  `,
  quoteQtyUnit: css`
    flex: none; display: flex; align-items: center; padding: 6px 8px;
    border-left: 1px solid ${token.colorBorderSecondary}; border-radius: 0 7px 7px 0;
    background: ${token.colorFillAlter}; color: ${token.colorTextSecondary};
    font-weight: 400; font-size: 13px; line-height: 20px; white-space: nowrap;
  `,
  quoteEditDiscount: css`
    grid-column: 5; grid-row: 1; min-width: 0;
    @container quote-lines (max-width: 1100px) { grid-column: 1 / 4; grid-row: 3; text-align: left; }
    @container quote-lines (max-width: 520px) { grid-column: 1 / -1; grid-row: 4; }
  `,
  quoteEditAmount: css`
    && { padding-top: 6px; }
    grid-column: 6; grid-row: 1; min-width: 0;
    font-variant-numeric: tabular-nums; overflow-wrap: anywhere;
    strong { display: block; }
    @container quote-lines (max-width: 1100px) {
      && { padding-top: 0; }
      grid-column: 4 / -1; grid-row: 3; text-align: left;
    }
    @container quote-lines (max-width: 520px) { grid-column: 1 / -1; grid-row: 5; }
  `,
  quoteEditActions: css`
    grid-column: 7; grid-row: 1; display: flex; flex-wrap: wrap;
    justify-content: flex-start; gap: 2px; min-width: 0;
    > .ant-btn {
      width: 32px; min-width: 32px; height: 32px; padding: 0;
      border: 0; border-radius: 8px; background: transparent;
      color: ${token.colorTextSecondary}; box-shadow: none;
    }
    > .ant-btn:not(:disabled):hover { background: ${token.colorFillAlter}; color: ${token.colorText}; }
    > .ant-btn.ant-btn-dangerous { color: ${token.colorError}; }
    @container quote-lines (max-width: 1100px) { grid-column: 5; grid-row: 1; }
    @container quote-lines (max-width: 520px) { grid-column: 3 / -1; grid-row: 2; align-self: start; }
  `,
  quoteEditNote: css`
    grid-column: 3 / 6; grid-row: 2; align-items: start; font-size: 13px;
    display: grid; grid-template-columns: subgrid; column-gap: 0;
    > span { line-height: 36px; white-space: nowrap; }
    textarea.ant-input {
      grid-column: 2 / -1; display: block; width: 100%;
      height: 36px; min-height: 36px; resize: vertical;
    }
    @container quote-lines (max-width: 1100px) {
      grid-column: 1 / -1; grid-row: 4;
      grid-template-columns: 64px minmax(0, 1fr); column-gap: 12px;
    }
    @container quote-lines (max-width: 520px) { grid-row: 6; }
  `,
  quoteEditConflict: css`
    grid-column: 3 / -1;
    @container quote-lines (max-width: 1100px) { grid-column: 1 / -1; }
  `,
  quoteEditLabel: css`
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip-path: inset(50%); white-space: nowrap;
    @container quote-lines (max-width: 1100px) {
      position: static; width: auto; height: auto; margin: 0; overflow: visible;
      clip-path: none; white-space: normal; display: block;
      color: ${token.colorTextSecondary}; font-size: 12px; line-height: 18px;
      margin-bottom: 4px;
    }
  `,
  quoteAmountSub: css`
    display: block; margin-top: 3px; color: ${token.colorTextSecondary};
    font-size: 12px; line-height: 18px;
  `,
  pickerContent: css`display: grid; gap: 16px; min-width: 0;`,
  pickerFilters: css`
    display: grid; grid-template-columns: 180px minmax(0, 1fr) minmax(0, 1fr) auto;
    gap: 12px; align-items: end; min-width: 0;
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
      > button { justify-self: start; }
    }
  `,
  pickerField: css`
    display: grid; align-content: start; gap: 5px; min-width: 0;
    font-size: 13px; line-height: 20px;
    > span { display: block; }
    > :not(span) { width: 100%; min-width: 0; }
  `,
  pickerTableWrap: css`overflow-x: auto; max-width: 100%; min-width: 0;`,
  pickerTable: css`
    width: 100%; min-width: 1060px; table-layout: fixed; border-collapse: collapse;
    text-align: left; font-size: 13px; line-height: 20px;
    th, td {
      padding: 12px; border-bottom: 1px solid ${token.colorBorderSecondary};
      vertical-align: middle; text-align: left;
    }
    th {
      height: 40px; padding-block: 10px; background: ${token.colorFillAlter};
      color: ${token.colorTextSecondary}; font-size: 12px; font-weight: 500;
      line-height: 18px; border-block: 1px solid ${token.colorBorderSecondary};
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    td { height: 76px; overflow-wrap: anywhere; }
    td:nth-child(4) { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px; }
    tbody tr:last-child td { border-bottom: 0; }
    tbody tr:hover td { background: ${token.colorFillAlter}; }
    th:nth-child(1) { width: 54px; }
    th:nth-child(2) { width: 76px; }
    th:nth-child(3) { width: 200px; }
    th:nth-child(4) { width: 170px; }
    th:nth-child(5) { width: 110px; }
    th:nth-child(7) { width: 220px; }
  `,
  pickerChoice: css`
    display: flex; align-items: center; justify-content: center; min-height: 36px;
    input[type='checkbox'], input[type='radio'] {
      display: block; width: 17px; height: 17px; min-width: 17px; margin: 0;
      padding: 0; accent-color: ${token.colorPrimary}; cursor: pointer;
    }
    input:disabled { cursor: not-allowed; }
    input:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }
  `,
  pickerThumb: css`
    position: relative; display: grid; place-items: center; flex: none;
    width: 48px; height: 48px; overflow: hidden; border-radius: 7px;
    border: 1px solid ${token.colorBorderSecondary}; background: ${token.colorFillAlter};
    color: ${token.colorTextSecondary};
    img { display: block; width: 100%; height: 100%; object-fit: contain; background: ${token.colorFillAlter}; }
    > span { display: grid; justify-items: center; gap: 2px; font-size: 9px; line-height: 12px; white-space: nowrap; }
  `,
  pickerMeta: css`
    display: block; margin: 0; color: ${token.colorTextSecondary};
    font-size: 12px; line-height: 18px;
  `,
  pickerCount: css`color: ${token.colorTextSecondary}; font-size: 13px;`,
  pickerUnavailable: css`
    color: ${token.colorError}; font-size: 12px; margin-left: 6px;
  `,
  pickerModal: css`
    && .ant-modal-header { padding: 18px 22px !important; }
    && .ant-modal-title { padding-inline-end: 40px; }
    @media (max-width: 800px) {
      && .ant-modal-body { padding: 16px !important; }
    }
  `,
  quoteFilters: css`
    display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px;
    padding: 14px 17px; border-bottom: 1px solid ${token.colorBorderSecondary};
  `,
  quoteTable: css`
    && .ant-table-thead > tr > th {
      padding: 10px 12px !important; font-size: 12px; line-height: 18px;
    }
    && .ant-table-tbody > tr:not(.ant-table-measure-row) > td {
      padding: 10px 12px !important; font-size: 13px; line-height: 20px;
    }
    && .ant-table-pagination.ant-pagination {
      margin: 0; padding: 12px 16px; align-items: center;
      border-top: 1px solid ${token.colorBorderSecondary};
    }
    && .ant-pagination-total-text {
      margin-inline-end: auto; color: ${token.colorTextSecondary}; font-size: 13px;
    }
  `,
  copyOption: css`
    display: flex; width: 100%; align-items: flex-start; gap: 12px;
    margin-inline-end: 0 !important; padding: 12px 14px;
    border: 1px solid ${token.colorBorderSecondary}; border-radius: 10px;
    background: ${token.colorBgContainer}; transition: border-color .15s ease, background .15s ease;
    &:hover { border-color: ${token.colorPrimaryBorderHover}; }
  `,
  copyOptionSelected: css`
    border-color: ${token.colorPrimary};
    background: ${token.colorPrimaryBg};
  `,
  saveScopeChoice: css`
    && {
      display: inline-flex; align-items: center; gap: 8px; margin: 0;
      padding: 5px 11px; border: 1px solid ${token.colorBorderSecondary};
      border-radius: 8px; background: ${token.colorBgContainer};
    }
    &&:hover { border-color: ${token.colorPrimaryBorderHover}; }
    > span:last-child { padding-inline-end: 0; }
  `,
  saveScopeChoiceSelected: css`
    && { border-color: ${token.colorPrimary}; background: ${token.colorPrimaryBg}; }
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
  orderTabs: css`
    display: flex; gap: 24px; margin-bottom: 20px; overflow-x: auto;
    border-bottom: 1px solid ${token.colorBorderSecondary};
    overscroll-behavior-x: contain;
    > button {
      flex-shrink: 0; padding: 12px 0; border: 0; border-bottom: 2px solid transparent;
      background: none; color: ${token.colorTextSecondary}; font-size: 13px; line-height: 20px;
      cursor: pointer; white-space: nowrap;
    }
    > button:hover { color: ${token.colorPrimary}; }
    > button:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }
    > button[aria-selected='true'] {
      border-bottom-color: ${token.colorPrimary}; color: ${token.colorPrimary}; font-weight: 600;
    }
    @media (max-width: 800px) { gap: 20px; }
  `,
  progress: css`
    display: block; width: 150px; max-width: 100%; height: 4px; margin-top: 8px;
    border-radius: 4px; background: ${token.colorBorderSecondary}; overflow: hidden;
    > i { display: block; height: 100%; background: ${token.colorPrimary}; }
  `,
  filterHint: css`
    display: block; margin-top: 4px; color: ${token.colorTextSecondary};
    font-size: 12px; line-height: 18px;
  `,
  problemModal: css`
    max-width: calc(100vw - 32px);
    && .ant-modal-body {
      max-height: min(760px, calc(100dvh - 170px));
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    @media (max-width: 800px) {
      max-width: calc(100vw - 24px);
      && .ant-modal-header { padding: 14px 16px !important; }
      && .ant-modal-body {
        padding: 14px 16px !important;
        max-height: calc(100dvh - 150px);
      }
    }
  `,
  problemNotice: css`
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: 8px 16px;
  `,
  problemOrigTags: css`
    display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px;
    flex-shrink: 0;
  `,
  problemFormCard: css`
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px;
    background: ${token.colorBgContainer};
    overflow: hidden;
  `,
  problemFormCardHead: css`
    display: flex; align-items: flex-start; gap: 12px;
    padding: 15px 20px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorFillAlter};
    h3 { margin: 0; font-size: 14px; font-weight: 600; line-height: 20px; color: ${token.colorText}; }
    p { margin: 2px 0 0; font-size: 12px; line-height: 18px; color: ${token.colorTextSecondary}; }
    @media (max-width: 600px) { padding: 12px 14px; }
  `,
  problemFormStep: css`
    display: grid; place-items: center; flex: none;
    width: 24px; height: 24px; border-radius: 999px;
    background: ${token.colorPrimary}; color: #fff;
    font-size: 12px; font-weight: 600; line-height: 1;
  `,
  problemFormCardBody: css`
    padding: 16px 20px;
    display: grid; gap: 14px;
    @media (max-width: 600px) { padding: 14px; }
  `,
}));

/** 兼容旧销售样式入口：通用定义分别来自其公共归属，本文件只保留销售专属样式。 */
export function useStyles() {
  const workspace = useWorkspaceStyles();
  const sales = useSalesStyles();
  return {
    ...workspace,
    ...sales,
    styles: {
      ...workspace.styles,
      ...sales.styles,
      quoteList: workspace.styles.listRows,
      templatePager: workspace.styles.listPager,
      templateActions: workspace.styles.rowActions,
    },
  };
}
