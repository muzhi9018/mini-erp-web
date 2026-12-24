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
    .order-row, .order-head { display: grid; grid-template-columns: 120px minmax(190px, 1.15fr) minmax(230px, 1.35fr) 132px minmax(180px, 1fr) minmax(120px, .7fr) 56px; gap: 16px; }
    .order-head { padding: 13px 22px; background: ${token.colorFillAlter}; color: ${token.colorTextSecondary}; font-weight: 500; font-size: 12px; line-height: 18px; align-items: center; }
    .order-product-head { grid-column: 1 / 3; }
    .order-head > :last-child { text-align: right; }
    .order-row { padding: 16px 22px; border-top: 1px solid ${token.colorBorderSecondary}; align-items: start; row-gap: 8px; }
    .order-row > div { min-width: 0; }
    .order-image { grid-column: 1; grid-row: 1 / 3; align-self: stretch; }
    .order-image > div { width: 100% !important; height: auto !important; min-height: 120px; aspect-ratio: 1; }
    .order-product { grid-column: 2; display: grid; gap: 4px; }
    .order-spec { grid-column: 3; }
    .order-spec .ant-select { width: 100%; min-width: 0; }
    .order-quantity { grid-column: 4; }
    .order-price { grid-column: 5; text-align: left; }
    .order-price .ant-input-affix-wrapper { height: 36px; }
    .order-price-input button { cursor: pointer; padding: 0 4px; border: 0; background: transparent; color: ${token.colorTextSecondary}; }
    .order-price-input button:focus-visible { outline: 2px solid ${token.colorPrimary}; }
    .order-price small { margin-top: 4px; }
    .order-subtotal { grid-column: 6; text-align: right; font-variant-numeric: tabular-nums; font-size: 14px; font-weight: 600; }
    .order-remove { grid-column: 7; grid-row: 1 / 3; text-align: right; }
    .order-remark { grid-column: 2 / 6; grid-row: 2; }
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
      .order-subtotal { grid-column: 1 / -1; grid-row: 4; }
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
      .order-subtotal { grid-column: 1 / -1; grid-row: 5; }
      .order-remark { grid-column: 1 / -1; grid-row: 6; }
    }
  `,
  orderFields: css`
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px 24px; margin-top: 14px;
    @media (max-width: 800px) { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  `,
  orderWide: css`grid-column: 1 / -1; min-width: 0;`,
  orderEditor: css`width: 100%; max-width: 1760px; margin-inline: auto;`,
  orderListTable: css`
    table td { white-space: nowrap; }
    table td.whitespace-normal { white-space: normal; }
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
}));
