import { createStyles } from 'antd-style';

export const useOrderStyles = createStyles(({ css, token }) => ({
  picker: css`
    .order-picker-table { min-width: 0; max-width: 100%; }
    .order-picker-table table { table-layout: fixed; }
    .order-picker-table th:nth-child(1) { width: 48px; }
    .order-picker-table th:nth-child(2) { width: 72px; }
    .order-picker-table th:nth-child(3) { width: 200px; }
    .order-picker-table th:nth-child(4) { width: 160px; }
    .order-picker-table th:nth-child(5) { width: 100px; }
    .order-picker-table th:nth-child(6) { width: 260px; }
    .order-picker-table th:nth-child(7) { width: 240px; }
    .order-picker-table td > span { max-width: 100%; }
    .order-picker-table .order-stock { font-size: 12px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .order-picker-table td { height: 76px; padding: 12px; vertical-align: middle; font-size: 13px; line-height: 20px; }
    .order-picker-table th { height: 40px; }
  `,
  goods: css`
    container-type: inline-size;
    small { display: block; color: ${token.colorTextSecondary}; font-size: 12px; overflow-wrap: anywhere; }
    .order-row, .order-head {
      display: grid;
      grid-template-columns: 108px minmax(180px, 1.05fr) minmax(190px, 1.05fr) 124px minmax(168px, .95fr) minmax(228px, 1.2fr) minmax(124px, .7fr) 52px;
      gap: 14px;
    }
    .order-head { padding: 13px 22px; background: ${token.colorFillAlter}; color: ${token.colorTextSecondary}; font-weight: 500; font-size: 12px; line-height: 18px; align-items: center; }
    .order-product-head { grid-column: 1 / 3; }
    .order-subtotal-head, .order-head > :last-child { text-align: right; }
    .order-row { padding: 16px 22px; border-top: 1px solid ${token.colorBorderSecondary}; align-items: start; row-gap: 8px; }
    .order-row > div { min-width: 0; }
    .order-image { grid-column: 1; grid-row: 1 / 3; align-self: stretch; }
    .order-image > div { width: 100% !important; height: auto !important; min-height: 108px; aspect-ratio: 1; }
    .order-product { grid-column: 2; display: grid; gap: 4px; }
    .order-spec { grid-column: 3; }
    .order-spec .ant-select { width: 100%; min-width: 0; }
    .order-quantity { grid-column: 4; }
    .order-price { grid-column: 5; text-align: left; }
    .order-price .ant-input-affix-wrapper { height: 36px; }
    .order-price .ant-input-prefix { color: ${token.colorTextSecondary}; margin-inline-end: 6px; }
    .order-price-input button { cursor: pointer; padding: 0 4px; border: 0; background: transparent; color: ${token.colorTextSecondary}; }
    .order-price-input button:focus-visible { outline: 2px solid ${token.colorPrimary}; }
    .order-price small { margin-top: 4px; }
    .order-discount { grid-column: 6; }
    .order-discount small { margin-top: 4px; }
    .order-discount-readonly { min-height: 36px; display: flex; align-items: center; color: ${token.colorTextSecondary}; font-size: 13px; }
    .order-subtotal { grid-column: 7; text-align: right; font-variant-numeric: tabular-nums; font-size: 14px; font-weight: 600; padding-top: 6px; }
    .order-orig { margin-top: 4px; font-weight: 400; text-decoration: line-through; color: ${token.colorTextSecondary}; }
    .order-remove { grid-column: 8; grid-row: 1 / 3; text-align: right; }
    .order-remark { grid-column: 2 / 7; grid-row: 2; }
    .order-label { display: none; font-size: 12px; color: ${token.colorTextSecondary}; margin-bottom: 4px; }
    small.order-error { color: ${token.colorError}; }
    @container (max-width: 1239px) {
      .order-head { display: none; }
      .order-row { grid-template-columns: 96px minmax(0, 1fr) minmax(0, 1fr) 56px; column-gap: 12px; }
      .order-label { display: block; }
      .order-image { grid-column: 1; grid-row: 1 / 3; align-self: start; width: 96px; height: 96px; }
      .order-image > div { width: 96px !important; height: 96px !important; min-height: 0 !important; aspect-ratio: auto; }
      .order-product { grid-column: 2 / 4; grid-row: 1; }
      .order-remove { grid-column: 4; grid-row: 1 / 3; }
      .order-spec { grid-column: 2 / 4; grid-row: 2; }
      .order-quantity { grid-column: 1 / 3; grid-row: 3; }
      .order-price { grid-column: 3 / 5; grid-row: 3; }
      .order-discount { grid-column: 1 / 3; grid-row: 4; }
      .order-subtotal { grid-column: 3 / 5; grid-row: 4; padding-top: 0; }
      .order-remark { grid-column: 1 / -1; grid-row: 5; }
    }
    @container (max-width: 520px) {
      .order-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); padding: 16px; gap: 12px; }
      .order-image { grid-column: 1; grid-row: 1; width: 72px; height: 72px; }
      .order-image > div { width: 72px !important; height: 72px !important; }
      .order-product { grid-column: 1 / -1; grid-row: 2; }
      .order-remove { grid-column: 2; grid-row: 1; justify-self: end; text-align: right; }
      .order-spec { grid-column: 1 / -1; grid-row: 3; }
      .order-quantity { grid-column: 1; grid-row: 4; }
      .order-price { grid-column: 2; grid-row: 4; }
      .order-discount { grid-column: 1 / -1; grid-row: 5; }
      .order-subtotal { grid-column: 1 / -1; grid-row: 6; }
      .order-remark { grid-column: 1 / -1; grid-row: 7; }
    }
  `,
  compactControl: css`
    width: 100%;
    .ant-input-prefix {
      color: ${token.colorTextSecondary};
      margin-inline-end: 6px;
      font-size: 12px;
      white-space: nowrap;
    }
    .ant-input-suffix {
      color: ${token.colorTextSecondary};
      margin-inline-start: 4px;
      font-size: 12px;
      white-space: nowrap;
    }
  `,
  orderFields: css`
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px 24px; margin-top: 14px;
    @media (max-width: 800px) { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  `,
  settlementLayout: css`
    display: grid;
    grid-template-columns: minmax(0, 1fr) 380px;
    gap: 24px 28px;
    align-items: start;
    margin-top: 14px;
    @media (max-width: 1000px) {
      grid-template-columns: minmax(0, 1fr);
      gap: 18px;
    }
  `,
  settlementFields: css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px 20px;
    min-width: 0;
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
    }
  `,
  settlementFieldsThreeTop: css`
    display: grid;
    grid-template-columns: minmax(180px, 0.85fr) minmax(240px, 1.2fr) minmax(240px, 1.2fr);
    gap: 18px 20px;
    min-width: 0;
    @media (max-width: 1360px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
    }
  `,
  summaryCard: css`
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 18px 20px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    min-width: 0;
  `,
  summaryHead: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-bottom: 12px;
    margin-bottom: 2px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
    strong {
      font-size: 14px;
      font-weight: 600;
      color: ${token.colorText};
    }
  `,
  summaryCurrency: css`
    padding: 2px 8px;
    border-radius: 5px;
    border: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorBgContainer};
    color: ${token.colorTextSecondary};
    font-family: ${token.fontFamilyCode};
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
  `,
  summaryList: css`
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    > div {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 16px;
      font-size: 13px;
      font-variant-numeric: tabular-nums;
    }
    dt {
      color: ${token.colorTextSecondary};
    }
    dd {
      margin: 0;
      text-align: right;
      font-weight: 600;
      white-space: nowrap;
    }
  `,
  summaryDiscountMinus: css`
    color: ${token.colorSuccess};
    font-variant-numeric: tabular-nums;
  `,
  summaryTotalRow: css`
    border-top: 1px solid ${token.colorBorderSecondary};
    padding-top: 12px;
    margin-top: 4px;
    dt {
      color: ${token.colorText};
      font-size: 15px;
      font-weight: 600;
    }
    dd {
      font-size: 20px;
      line-height: 26px;
      letter-spacing: -0.01em;
      color: ${token.colorPrimary};
    }
  `,
  orderWide: css`grid-column: 1 / -1; min-width: 0;`,
  orderEditor: css`width: 100%; max-width: 1760px; margin-inline: auto;`,
  rowActions: css`
    gap: inherit;
    && .ant-btn-link:not(:disabled) {
      border: 0;
      color: var(--erp-action);
      &.ant-btn-dangerous { color: var(--erp-danger); }
      &[aria-haspopup="menu"] {
        gap: 3px;
        color: ${token.colorTextSecondary};
        &:hover, &[aria-expanded="true"] { color: var(--erp-action); }
        .anticon { font-size: 12px; transition: transform 160ms ease; }
        .anticon svg { scale: 0.7; }
        &[aria-expanded="true"] .anticon { transform: rotate(180deg); }
        @media (prefers-reduced-motion: reduce) {
          &, .anticon { transition: none; }
        }
      }
    }
  `,
  rowMenu: css`
    &&.ant-dropdown-menu {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 148px;
      padding: 6px;
      border: 1px solid ${token.colorBorder};
      border-radius: 10px;
      background: ${token.colorBgElevated};
      box-shadow: 0 10px 30px light-dark(rgb(16 32 57 / 12%), rgb(0 0 0 / 42%));
    }
    &&.ant-dropdown-menu .ant-dropdown-menu-item {
      min-height: 34px;
      padding: 7px 12px;
      border-radius: 6px;
      color: ${token.colorText};
      font-size: 13px;
      line-height: 20px;
      background: transparent;
      &:hover, &:focus-visible {
        background: var(--erp-surface-muted);
        color: var(--erp-action);
      }
      &:focus-visible { outline: 2px solid var(--erp-action); outline-offset: -2px; }
      &.ant-dropdown-menu-item-danger:not(.ant-dropdown-menu-item-disabled) {
        &, &:hover, &:focus-visible { color: var(--erp-danger); }
        &:hover, &:focus-visible {
          background: color-mix(in srgb, var(--erp-danger) 8%, ${token.colorBgElevated});
        }
      }
    }
    && .ant-dropdown-menu-item-divider {
      margin: 4px 6px;
      background: ${token.colorBorder};
    }
  `,
  orderListTable: css`
    table td { white-space: nowrap; }
    table td.whitespace-normal { white-space: normal; }
    && .ant-table-pagination.ant-pagination {
      margin: 0;
      padding: 12px 16px;
      align-items: center;
      border-top: 1px solid ${token.colorBorderSecondary};
    }
    && .ant-pagination-total-text {
      margin-inline-end: auto;
      color: ${token.colorTextSecondary};
      font-size: 13px;
    }
  `,
  orderListTitle: css`
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    > a {
      display: block;
      width: fit-content;
      max-width: 100%;
      color: ${token.colorPrimary};
      font-weight: 600;
      text-decoration: none;
    }
    > a:hover {
      color: ${token.colorPrimaryHover};
      text-decoration: underline;
    }
    > a:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
    > span {
      display: block;
      margin-top: 2px;
      font-size: 12px;
      line-height: 18px;
      letter-spacing: .012em;
    }
  `,
  ownershipBand: css`
    padding: 12px 16px; border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px; background: ${token.colorFillAlter};
    font-size: 13px; line-height: 1.7; overflow-wrap: anywhere; min-width: 0;
  `,
  ownershipGrid: css`
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 22px; margin: 0;
    dt { margin: 0 0 6px; color: ${token.colorTextSecondary}; font-size: 12px; }
    dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
    @media (max-width: 1000px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @media (max-width: 800px) { gap: 18px 12px; }
  `,
  detailStats: css`
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    min-width: 0;
    @media (max-width: 800px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
  `,
  detailStat: css`
    min-width: 0;
    padding: 18px 22px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px;
    background: ${token.colorBgContainer};
    > span {
      display: block;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      line-height: 20px;
    }
    > strong {
      display: block;
      margin: 5px 0;
      color: ${token.colorText};
      font-size: 24px;
      font-weight: 600;
      line-height: 28px;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    > small {
      display: block;
      margin: 0;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      line-height: 20px;
    }
    @media (max-width: 800px) {
      padding: 14px;
      > strong {
        font-size: 20px;
      }
    }
  `,
  detailPanel: css`
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px;
    background: ${token.colorBgContainer};
    min-width: 0;
    overflow: hidden;
  `,
  detailPanelHead: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 20px 22px;
    flex-wrap: wrap;
    min-width: 0;
    h2 {
      margin: 0;
      font-size: 16px;
      line-height: 24px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: ${token.colorText};
    }
    @media (max-width: 800px) {
      padding: 16px;
    }
  `,
  detailPanelDesc: css`
    display: block;
    margin-top: 4px;
    color: ${token.colorTextSecondary};
    font-size: 12px;
    line-height: 20px;
  `,
  detailPanelBody: css`
    padding: 0 22px 22px;
    min-width: 0;
    @media (max-width: 800px) {
      padding: 0 16px 16px;
    }
  `,
  detailMetadata: css`
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 22px;
    margin: 0;
    > div {
      min-width: 0;
    }
    dt {
      margin: 0 0 6px;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      line-height: 20px;
    }
    dd {
      margin: 0;
      color: ${token.colorText};
      font-size: 13px;
      line-height: 20px;
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
    @media (max-width: 1000px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @media (max-width: 800px) {
      gap: 18px 12px;
    }
  `,
  detailTabs: css`
    && > .ant-tabs-nav {
      margin: 0 0 2px;
    }
  `,
  detailEmpty: css`
    min-height: 240px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    text-align: center;
    padding: 40px 22px;
    h3 {
      margin: 0;
      font-size: 16px;
      line-height: 24px;
      font-weight: 600;
      color: ${token.colorText};
    }
    p {
      margin: 0;
      max-width: 460px;
      color: ${token.colorTextSecondary};
      font-size: 13px;
      line-height: 20px;
    }
    @media (max-width: 800px) {
      padding: var(--order-empty-padding, 32px 16px);
    }
  `,
  detailSourceBadge: css`
    display: inline-flex;
    align-items: center;
    height: 20px;
    padding: 2px 8px;
    margin-bottom: 4px;
    border-radius: 5px;
    font-size: 12px;
    line-height: 16px;
    font-weight: 500;
    letter-spacing: 0.01em;
    white-space: nowrap;
    color: ${token.colorPrimaryText};
    background: color-mix(in srgb, ${token.colorPrimary} 8%, ${token.colorBgContainer});
  `,
  detailGoodsTable: css`
    .ant-table-tbody > tr > td.detail-goods-photo {
      width: 96px;
      text-align: center;
    }
    .ant-table-tbody > tr > td.detail-goods-photo > div {
      margin-inline: auto;
    }
    .ant-table-tbody > tr > td.detail-goods-number {
      font-size: 14px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .ant-table-tbody > tr > td.detail-goods-wrap {
      white-space: normal;
      min-width: 200px;
      overflow-wrap: anywhere;
    }
  `,
  detailSummaryBar: css`
    display: grid;
    grid-template-columns: minmax(0, 1fr) 380px;
    gap: 24px 28px;
    align-items: start;
    padding: 20px 22px;
    border-top: 1px solid ${token.colorBorderSecondary};
    @media (max-width: 1000px) {
      grid-template-columns: minmax(0, 1fr);
      gap: 18px;
    }
    @media (max-width: 800px) {
      padding: 16px;
    }
  `,
  detailSummaryMeta: css`
    display: grid;
    gap: 6px;
    align-content: start;
    padding: 14px 16px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    font-size: 13px;
    line-height: 1.65;
    color: ${token.colorTextSecondary};
    strong {
      font-size: 13px;
      font-weight: 600;
      color: ${token.colorText};
    }
    p {
      margin: 0;
    }
  `,
  detailSummaryTotalRow: css`
    border-top: 1px solid ${token.colorBorderSecondary};
    padding-top: 12px;
    margin-top: 4px;
    dt {
      color: ${token.colorText};
      font-size: 15px;
      font-weight: 600;
    }
    dd {
      font-size: 20px;
      line-height: 26px;
      letter-spacing: -0.01em;
      font-weight: 600;
      color: ${token.colorText};
    }
  `,
  detailNotice: css`
    padding: 12px 16px;
    background: ${token.colorFillAlter};
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    font-size: 13px;
    line-height: 1.7;
    color: ${token.colorText};
    overflow-wrap: anywhere;
  `,
  cancelBanner: css`
    padding: 14px 18px;
    border: 1px solid color-mix(in srgb, ${token.colorError} 35%, ${token.colorBorderSecondary});
    border-radius: 10px;
    background: color-mix(in srgb, ${token.colorError} 6%, ${token.colorBgContainer});
    display: grid;
    gap: 6px;
    font-size: 13px;
    line-height: 1.6;
    color: ${token.colorText};
    strong {
      color: ${token.colorError};
      font-size: 14px;
      font-weight: 600;
    }
    p {
      margin: 0;
    }
    small {
      display: block;
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
  `,
  noteRows: css`
    display: grid;
    gap: 12px;
  `,
  noteRow: css`
    padding: 12px 14px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    display: grid;
    gap: 8px;
  `,
  noteRowMeta: css`
    display: grid;
    gap: 2px;
    strong {
      font-size: 13px;
      font-weight: 600;
      color: ${token.colorText};
    }
    small {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
  `,
  profitResult: css`
    display:grid;
    grid-template-columns:repeat(2,minmax(0,1fr));
    gap:28px;
    padding:24px;
    margin:16px 0 20px;
    border:1px solid color-mix(in srgb, ${token.colorPrimaryText} 25%, ${token.colorBorderSecondary});
    border-radius:12px;
    background:color-mix(in srgb, ${token.colorPrimaryText} 4%, ${token.colorBgContainer});
    font-size:13px;
    line-height:20px;
    &[data-preview=true] {
      border-color:color-mix(in srgb, ${token.colorWarning} 35%, ${token.colorBorderSecondary});
      background:color-mix(in srgb, ${token.colorWarning} 5%, ${token.colorBgContainer});
    }
    >div {display:flex;flex-direction:column;gap:8px;}
    span {font-weight:500}
    strong {font-size:24px;line-height:28px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
    small {margin-top:4px;font-size:12px;color:${token.colorTextSecondary}}
    dl {display:grid;gap:10px;margin:0;align-content:center;}
    dl>div {display:flex;justify-content:space-between;gap:16px;}
    dt {font-size:12px;color:${token.colorTextSecondary};}
    dd {margin:0;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;}
    @media(max-width:800px){
      grid-template-columns:minmax(0,1fr);gap:20px;padding:18px 16px;
      strong {font-size:20px}
    }
  `,
  problemMetrics: css`
    display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 16px;
    >div {display:grid;gap:2px;min-width:0;padding:10px 12px;border:1px solid ${token.colorBorderSecondary};border-radius:9px;background:${token.colorFillAlter};}
    span, small {font-size:12px;line-height:20px;color:${token.colorTextSecondary};}
    strong {font-size:18px;line-height:1.25;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;}
    small {font-size:11px;line-height:1.4;}
    >div:last-child, [data-loss=true] {
      --accent:${token.colorPrimaryText};
      border-color:color-mix(in srgb,var(--accent) 30%,${token.colorBorderSecondary});
      background:color-mix(in srgb,var(--accent) 5%,${token.colorBgContainer});
      strong {color:var(--accent)}
    }
    [data-loss=true] {--accent:${token.colorError};border-color:color-mix(in srgb,var(--accent) 32%,${token.colorBorderSecondary});}
    @media(max-width:800px){
      grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;
      >div:last-child{grid-column:1/-1;}
    }
  `,
  record: css`
    >section {margin-bottom:16px;}
    dt {font-weight:400;}
    --order-empty-padding: 40px 22px;
    summary {cursor:pointer;color:${token.colorPrimaryText};}
    button:focus-visible,summary:focus-visible,a:focus-visible {outline:2px solid ${token.colorPrimaryText};outline-offset:2px}
    .proof {display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:16px;padding:14px 16px;background:${token.colorFillAlter};border:1px dashed ${token.colorBorderSecondary};border-radius:8px;font-size:13px;}
    .proof ul {margin:0;display:flex;flex-wrap:wrap;gap:8px;min-width:0;padding:0;list-style:none;}
    .proof .record-link {min-height:36px;}
    .record-link {color:${token.colorPrimaryText};cursor:pointer;font-weight:500;}
  `,
  recordTable: css`
    min-width:0;max-width:100%;overflow-x:auto;
    &:focus-visible {outline:2px solid ${token.colorPrimaryText};outline-offset:-2px;}
    .payment-proof {display:inline-block;margin-left:10px;vertical-align:top;}
    .payment-proof[open] {display:block;}
    &:has(> .ant-pro-table) {overflow:visible;}
    .ant-table-measure-row td {padding:0!important;border:0!important;}
    && table {width:100%;min-width:660px;border-spacing:0;border-collapse:collapse;text-align:left;}
    && table th, && table td {
      padding:13px 16px;font-size:13px;line-height:20px;color:${token.colorText};
      border:0;border-bottom:1px solid color-mix(in srgb,${token.colorBorderSecondary} 78%,transparent);overflow-wrap:anywhere;
      vertical-align:middle;font-variant-numeric:tabular-nums;
    }
    && table th {border-block:1px solid ${token.colorBorderSecondary};height:40px;letter-spacing:.01em;padding:11px 16px;background:${token.colorFillAlter};color:${token.colorTextSecondary};font-size:12px;line-height:18px;font-weight:500;white-space:nowrap;}
    && table th:before {display:none;}
    && tr>:first-child {padding-left:22px}
    && tr>:last-child {padding-right:22px}
    && td small {display:block;margin-top:2px;font-size:12px;line-height:18px;color:${token.colorTextSecondary}}
    && table:has(td.cost-value) th:nth-child(2), && td.cost-value {text-align:right;}
    && td.cost-value {font-weight:600;}
    && td .tabular-nums {white-space:nowrap;}
    && td .ant-tag {display:inline-flex;align-items:center;height:20px;padding:2px 8px;border:0;font-size:12px;font-weight:500;line-height:16px;letter-spacing:.01em;vertical-align:top;}
    && table:has(th:nth-child(5)) {min-width:840px;}
    @media(max-width:800px){
      && table th {padding:10px 12px;}
      && table td {padding:11px 12px;}
      && tr>:first-child {padding-left:16px;}
      && tr>:last-child {padding-right:16px;}
    }
  `,
  detailActions: css`
    && .ant-btn:disabled {
      opacity: 0.48;
      cursor: not-allowed;
      box-shadow:none;
      transition:none;
    }
    && .ant-btn-dangerous:not(:disabled) {color:${token.colorError};}
  `,
  paymentForm: css`
    --order-body-padding:22px;
    @media(max-width:800px){--order-body-padding:16px;}
    && {padding:0;margin:auto;}
    && .ant-modal-title {width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;}
    .ant-modal-title h2 {margin:0;font:inherit;letter-spacing:inherit;overflow-wrap:anywhere;}
    .ant-modal-title button {
      cursor:pointer;border-radius:8px;border:1px solid ${token.colorBorderSecondary};background:${token.colorBgContainer};
      padding:7px 14px;font-size:13px;line-height:20px;font-weight:500;letter-spacing:normal;
      &:hover {background:${token.colorFillAlter};}
    }
    && .ant-modal-footer {display:flex;justify-content:flex-end;flex-wrap:wrap;gap:10px;}
    && .ant-modal-footer .ant-btn {margin:0;height:36px;padding:7px 14px;line-height:20px;}
    && .ant-modal-footer .ant-btn-primary:disabled {
      background:${token.colorPrimary};border-color:${token.colorPrimary};color:${token.colorTextLightSolid};opacity:.48;
    }
    .payment-content {font-size:13px;line-height:20px;}
    .payment-notice {
      padding:12px 16px; margin-bottom:16px; border:1px solid ${token.colorBorderSecondary};
      border-radius:8px; background:${token.colorFillAlter}; line-height:1.7; overflow-wrap:anywhere;
      details:not([open]) {display:inline-block;}
      summary {cursor:pointer;color:${token.colorPrimaryText};}
    }
    .ant-alert {margin:12px 0;}
    .payment-fields {
      display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 24px;
      > div { grid-template-columns:minmax(0,1fr); min-width:0; }
      label [aria-hidden=true] {color:inherit;}
      .ant-select, input.ant-input {height:36px;}
      .ant-picker {height:38px;}
      .ant-select {min-width:0;max-width:100%;padding:7px 11px;}
      .ant-select-placeholder, .ant-select-suffix, .ant-picker-suffix {color:${token.colorText};}
      input.ant-input[readonly] {background:${token.colorFillAlter};color:${token.colorTextSecondary};}
      .account-detail {font-size:12px;line-height:20px;color:${token.colorTextSecondary};overflow-wrap:anywhere;}
      @media (max-width:800px) {grid-template-columns:minmax(0,1fr);gap:16px;}
    }
  `,
  orderModal: css`
    max-width: calc(100vw - 32px);
    --order-body-padding:22px;
    && .ant-modal-title {padding-inline-end:74px;}
    && .ant-modal-close {top:18px;inset-inline-end:22px;width:auto;min-width:60px;height:36px;padding:0 14px;border:1px solid ${token.colorBorder};border-radius:8px;color:${token.colorText};font-size:13px;}
    && .ant-modal-close-x {font:inherit;width:auto;height:auto;}
    && .ant-modal-footer {display:flex;justify-content:flex-end;flex-wrap:wrap;gap:10px;}
    && .ant-modal-footer > .ant-btn + .ant-btn {margin-inline-start:0}
    @media(max-width:800px){--order-body-padding:16px;}
  `,

  // ── 订单详情：关联采购紧凑摘要、状态点、已付拆分与行高亮 ──
  ordPoSummary: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px 16px;
    flex-wrap: wrap;
    padding: 11px 22px;
    border-top: 1px solid ${token.colorBorderSecondary};
    border-bottom: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorFillAlter};
    font-size: 12px;
    line-height: 18px;
    color: ${token.colorTextSecondary};
    font-variant-numeric: tabular-nums;
    @media (max-width: 800px) {
      padding: 10px 16px;
    }
  `,
  ordPoMetrics: css`
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
    strong {
      color: ${token.colorText};
      font-weight: 600;
    }
  `,
  ordPoSep: css`
    color: color-mix(in srgb, ${token.colorTextSecondary} 45%, transparent);
  `,
  ordPoPills: css`
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  `,
  ordPoPill: css`
    display: inline-flex;
    align-items: center;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    white-space: nowrap;
  `,
  ordPoPillWarn: css`
    color: ${token.colorWarningText};
    background: color-mix(in srgb, ${token.colorWarning} 12%, ${token.colorBgContainer});
  `,
  ordPoPillErr: css`
    color: ${token.colorError};
    background: color-mix(in srgb, ${token.colorError} 10%, ${token.colorBgContainer});
  `,
  ordPoPillOk: css`
    color: ${token.colorSuccess};
    background: color-mix(in srgb, ${token.colorSuccess} 11%, ${token.colorBgContainer});
  `,
  ordPoTable: css`
    .ant-table-thead > tr > th {
      white-space: nowrap;
    }
    .ant-table-tbody > tr.ord-po-row-muted > td {
      opacity: 0.68;
    }
    .ant-table-tbody > tr.ord-po-row-highlight > td {
      background: color-mix(in srgb, ${token.colorPrimary} 9%, ${token.colorBgContainer}) !important;
      transition: background-color 0.25s ease;
    }
    @media (prefers-reduced-motion: reduce) {
      .ant-table-tbody > tr.ord-po-row-highlight > td {
        transition: none;
      }
    }
  `,
  poBadge: css`
    display: inline-flex;
    align-items: center;
    height: 20px;
    padding: 2px 8px;
    border-radius: 5px;
    font-size: 12px;
    line-height: 16px;
    font-weight: 500;
    white-space: nowrap;
  `,
  poBadgeSuccess: css`
    color: ${token.colorSuccess};
    background: color-mix(in srgb, ${token.colorSuccess} 10%, ${token.colorBgContainer});
  `,
  poBadgeWarning: css`
    color: ${token.colorWarningText};
    background: color-mix(in srgb, ${token.colorWarning} 12%, ${token.colorBgContainer});
  `,
  poBadgeDanger: css`
    color: ${token.colorError};
    background: color-mix(in srgb, ${token.colorError} 9%, ${token.colorBgContainer});
  `,
  poBadgeNeutral: css`
    color: ${token.colorTextSecondary};
    background: ${token.colorFillAlter};
    border: 1px solid ${token.colorBorderSecondary};
  `,
  poSubOk: css`
    margin-top: 2px;
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    color: ${token.colorSuccess};
  `,
  poSubWarn: css`
    margin-top: 2px;
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    color: ${token.colorWarningText};
  `,
  poDotStatus: css`
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    line-height: 20px;
    white-space: nowrap;
    > i {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex: none;
      background: ${token.colorTextSecondary};
    }
  `,
  poDotOk: css`
    color: ${token.colorText};
    > i {
      background: ${token.colorSuccess};
    }
  `,
  poDotProgress: css`
    color: ${token.colorTextSecondary};
    > i {
      background: color-mix(in srgb, ${token.colorPrimary} 55%, ${token.colorTextSecondary});
    }
  `,
  poDotWarn: css`
    color: ${token.colorWarningText};
    font-weight: 500;
    > i {
      background: ${token.colorWarning};
    }
  `,
  poDotErr: css`
    color: ${token.colorError};
    font-weight: 500;
    > i {
      background: ${token.colorError};
    }
  `,
  poDotMuted: css`
    color: ${token.colorTextSecondary};
  `,
  poPaidSplit: css`
    display: inline-grid;
    gap: 2px;
    text-align: right;
    font-variant-numeric: tabular-nums;
    > div {
      display: flex;
      align-items: baseline;
      justify-content: flex-end;
      gap: 8px;
      font-size: 12px;
      line-height: 18px;
      white-space: nowrap;
    }
    span {
      color: ${token.colorTextSecondary};
      font-weight: 400;
    }
    b {
      color: ${token.colorText};
      font-weight: 500;
    }
  `,
  poZeroAmount: css`
    color: ${token.colorTextSecondary};
    font-weight: 500;
  `,
  poCancelledBanner: css`
    display: flex;
    align-items: baseline;
    gap: 12px;
    flex-wrap: wrap;
    padding: 12px 16px;
    border: 1px solid color-mix(in srgb, ${token.colorWarning} 35%, ${token.colorBorderSecondary});
    border-radius: 10px;
    background: color-mix(in srgb, ${token.colorWarning} 6%, ${token.colorBgContainer});
    font-size: 13px;
    line-height: 1.55;
    > span {
      display: inline-flex;
      align-items: center;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      flex: none;
      color: ${token.colorWarningText};
      background: color-mix(in srgb, ${token.colorWarning} 14%, ${token.colorBgContainer});
    }
    > p {
      margin: 0;
      min-width: 0;
      flex: 1;
      color: ${token.colorText};
    }
  `,

  // ── 订单详情：完结与入账「完结条件检查」面板与双栏数据核对 ──
  closeTitleRow: css`
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  `,
  readyPill: css`
    display: inline-flex;
    align-items: center;
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    line-height: 18px;
    white-space: nowrap;
  `,
  readyPillOk: css`
    color: ${token.colorSuccess};
    background: color-mix(in srgb, ${token.colorSuccess} 11%, ${token.colorBgContainer});
  `,
  readyPillPending: css`
    color: ${token.colorTextSecondary};
    background: ${token.colorFillAlter};
    border: 1px solid ${token.colorBorderSecondary};
  `,
  checkList: css`
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 1px solid ${token.colorBorderSecondary};
  `,
  checkItem: css`
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px 20px;
    padding: 15px 22px;
    border-bottom: 1px solid color-mix(in srgb, ${token.colorBorderSecondary} 78%, transparent);
    &:last-child {
      border-bottom: 0;
    }
    @media (max-width: 800px) {
      flex-direction: column;
      gap: 10px;
      padding: 14px 16px;
    }
  `,
  checkMain: css`
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-width: 0;
    flex: 1;
    width: 100%;
  `,
  checkIcon: css`
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    margin-top: 1px;
    border-radius: 50%;
    flex: none;
    font-size: 12px;
  `,
  checkIconOk: css`
    color: ${token.colorSuccess};
    background: color-mix(in srgb, ${token.colorSuccess} 12%, ${token.colorBgContainer});
  `,
  checkIconWarn: css`
    color: ${token.colorWarningText};
    background: color-mix(in srgb, ${token.colorWarning} 14%, ${token.colorBgContainer});
  `,
  checkIconPending: css`
    color: ${token.colorTextSecondary};
    background: ${token.colorFillAlter};
  `,
  checkCopy: css`
    display: grid;
    gap: 4px;
    min-width: 0;
    flex: 1;
    > p {
      margin: 0;
      font-size: 13px;
      line-height: 20px;
      color: ${token.colorTextSecondary};
      overflow-wrap: anywhere;
    }
  `,
  checkHead: css`
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    strong {
      font-size: 14px;
      line-height: 20px;
      font-weight: 600;
      color: ${token.colorText};
    }
  `,
  checkState: css`
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
  `,
  checkStateOk: css`
    color: ${token.colorSuccess};
  `,
  checkStateWarn: css`
    color: ${token.colorWarningText};
  `,
  checkStatePending: css`
    color: ${token.colorTextSecondary};
  `,
  checkAct: css`
    flex: none;
    padding-top: 1px;
    .ant-btn-link {
      height: auto;
      padding: 0;
      font-size: 13px;
    }
    @media (max-width: 800px) {
      padding-left: 32px;
    }
  `,
  closePoList: css`
    margin-top: 8px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 9px;
    background: ${token.colorFillAlter};
    overflow: hidden;
  `,
  closePoRow: css`
    display: grid;
    grid-template-columns: minmax(220px, auto) minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px 14px;
    padding: 9px 14px;
    border-bottom: 1px solid color-mix(in srgb, ${token.colorBorderSecondary} 75%, transparent);
    font-size: 13px;
    &:last-child {
      border-bottom: 0;
    }
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr) auto;
      padding: 10px 12px;
    }
  `,
  closePoId: css`
    display: flex;
    align-items: baseline;
    gap: 10px;
    min-width: 0;
    flex-wrap: wrap;
  `,
  closePoNum: css`
    font-family: ${token.fontFamilyCode};
    font-size: 12px;
    line-height: 18px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.01em;
    color: ${token.colorPrimary};
    text-decoration: none;
    &:hover {
      text-decoration: underline;
    }
  `,
  closePoNumText: css`
    font-family: ${token.fontFamilyCode};
    font-size: 12px;
    line-height: 18px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: ${token.colorText};
  `,
  closePoSup: css`
    font-size: 12px;
    color: ${token.colorTextSecondary};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 168px;
  `,
  closePoTags: css`
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    @media (max-width: 800px) {
      grid-column: 1 / -1;
    }
  `,
  closeTag: css`
    display: inline-flex;
    align-items: center;
    padding: 1px 8px;
    border-radius: 5px;
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    white-space: nowrap;
  `,
  closeTagNeutral: css`
    background: ${token.colorBgContainer};
    border: 1px solid ${token.colorBorderSecondary};
    color: ${token.colorTextSecondary};
  `,
  closeTagWarn: css`
    background: color-mix(in srgb, ${token.colorWarning} 12%, ${token.colorBgContainer});
    color: ${token.colorWarningText};
  `,
  closeTagErr: css`
    background: color-mix(in srgb, ${token.colorError} 9%, ${token.colorBgContainer});
    color: ${token.colorError};
  `,
  closePoAct: css`
    .ant-btn-link {
      height: auto;
      padding: 0;
      font-size: 12px;
    }
    @media (max-width: 800px) {
      grid-row: 1;
      grid-column: 2;
    }
  `,
  closePoMore: css`
    padding: 8px 14px;
    border-top: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorBgContainer};
    .ant-btn-link {
      height: auto;
      padding: 0;
      font-size: 12px;
    }
  `,
  closeDataGrid: css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  closeDataCard: css`
    padding: 16px 18px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    display: grid;
    gap: 12px;
    align-content: start;
    min-width: 0;
  `,
  closeDataHead: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    h3 {
      margin: 0;
      font-size: 14px;
      line-height: 20px;
      font-weight: 600;
      color: ${token.colorText};
    }
    .ant-btn-link {
      height: auto;
      padding: 0;
      font-size: 12px;
    }
  `,
  closeKv: css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px 18px;
    margin: 0;
    > div {
      display: grid;
      gap: 3px;
      min-width: 0;
      align-content: start;
    }
    dt {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
    dd {
      margin: 0;
      font-size: 14px;
      line-height: 20px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: ${token.colorText};
      overflow-wrap: anywhere;
      small {
        display: block;
        margin-top: 2px;
        font-size: 12px;
        line-height: 18px;
        font-weight: 400;
        color: ${token.colorTextSecondary};
      }
    }
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  closeTextOk: css`
    color: ${token.colorSuccess} !important;
  `,
  closeTextWarn: css`
    color: ${token.colorWarningText} !important;
  `,
  closeTextMuted: css`
    font-size: 13px !important;
    font-weight: 400 !important;
    color: ${token.colorTextSecondary} !important;
  `,
}));

export const orderModalStyles = {
  container: { borderRadius: 14, maxHeight: 'calc(100dvh - 48px)' },
  header: {
    padding: '18px 22px',
    paddingInlineEnd: 22,
    minHeight: 73,
    display: 'flex',
    alignItems: 'center',
  },
  body: { padding: 'var(--order-body-padding)' },
  footer: { padding: '16px 22px' },
};
