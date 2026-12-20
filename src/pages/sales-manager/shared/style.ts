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
    @container workspace (max-width: 880px) {
      && { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @container workspace (max-width: 400px) {
      && { grid-template-columns: minmax(0, 1fr); }
    }
  `,
  templateFacts: css`
    column-gap: 20px;
    dt { margin-bottom: 3px; }
  `,
  templateFactNotes: css`
    grid-column: span 2;
    @container workspace (max-width: 400px) { grid-column: auto; }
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
