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
    .order-row, .order-head { display: grid; grid-template-columns: 120px minmax(160px, 1fr) minmax(170px, 1fr) minmax(130px, .7fr) minmax(160px, .8fr) minmax(100px, .6fr) 64px; gap: 8px 12px; }
    .order-head { padding: 12px 16px; background: ${token.colorFillAlter}; font-weight: 600; font-size: 12px; }
    .order-product-head { grid-column: 1 / 3; }
    .order-row { padding: 16px; border-top: 1px solid ${token.colorBorderSecondary}; align-items: start; }
    .order-row > div { min-width: 0; }
    .order-image { grid-column: 1; grid-row: 1 / 3; align-self: stretch; }
    .order-image > div { width: 100% !important; height: 100% !important; min-height: 120px; }
    .order-product { grid-column: 2; display: grid; gap: 4px; }
    .order-spec { grid-column: 3; }
    .order-spec .ant-select { width: 100%; min-width: 0; }
    .order-quantity { grid-column: 4; }
    .order-price { grid-column: 5; text-align: left; }
    .order-price .ant-input-affix-wrapper { height: 36px; }
    .order-price-input button { cursor: pointer; padding: 0 4px; border: 0; background: transparent; color: ${token.colorTextSecondary}; }
    .order-price-input button:focus-visible { outline: 2px solid ${token.colorPrimary}; }
    .order-price small { margin-top: 4px; }
    .order-subtotal { grid-column: 6; text-align: right; font-variant-numeric: tabular-nums; }
    .order-remove { grid-column: 7; }
    .order-remark { grid-column: 2 / 6; }
    .order-label { display: none; font-size: 12px; color: ${token.colorTextSecondary}; margin-bottom: 4px; }
    small.order-error { color: ${token.colorError}; }
    @container (max-width: 1239px) {
      .order-head { display: none; }
      .order-row { grid-template-columns: 120px minmax(0, 1fr) minmax(0, 1fr) 64px; }
      .order-label { display: block; }
      .order-image { grid-column: 1; grid-row: 1 / 4; }
      .order-product { grid-column: 2 / 4; }
      .order-remove { grid-column: 4; grid-row: 1; }
      .order-spec { grid-column: 2; }
      .order-quantity { grid-column: 3 / 5; }
      .order-price { grid-column: 2; }
      .order-subtotal { grid-column: 3 / 5; }
      .order-remark { grid-column: 2 / 5; }
    }
    @container (max-width: 520px) {
      .order-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); padding: 12px; gap: 10px; position: relative; }
      .order-image { grid-column: 1; grid-row: 1; width: 72px; height: 72px; }
      .order-image > div { min-height: 72px; }
      .order-product { grid-column: 1 / 3; grid-row: 2; }
      .order-remove { grid-column: 2; grid-row: 1; justify-self: end; }
      .order-spec { grid-column: 1 / 3; }
      .order-quantity { grid-column: 1 / 3; }
      .order-price { grid-column: 1; }
      .order-subtotal { grid-column: 2; }
      .order-remark { grid-column: 1 / 3; }
    }
  `,
}));
