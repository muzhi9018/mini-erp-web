import { createStyles } from 'antd-style';

export const useGridTableStyles = createStyles(({ css, token }) => ({
  tableScroll: css`overflow-x: auto; max-width: 100%; min-width: 0;`,
  table: css`
    width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px; line-height: 20px;
    th, td { text-align: left; overflow-wrap: anywhere; }
    .quote-right { text-align: right; font-variant-numeric: tabular-nums; }
    .quote-line-amount { height: 64px; }
  `,
  editTable: css`
    table-layout: fixed; min-width: 1120px;
    th, td { padding: 10px 12px; vertical-align: top; border-bottom: 1px solid ${token.colorBorderSecondary}; }
    tr > :first-child { padding-left: 16px; }
    tr > :last-child { padding-right: 16px; }
    th { padding-block: 0; vertical-align: middle; background: ${token.colorFillAlter}; color: ${token.colorTextSecondary};
      font-size: 12px; height: 39px; font-weight: 640; white-space: nowrap; }
    td { height: 64px; }
    :is(.quote-line-price, .quote-line-amount) > :first-child { padding-top: 8px; }
    && textarea.ant-input { min-height: 36px; height: 36px; width: 100%; }
    .ant-select { width: 128px; }
  `,
}));
