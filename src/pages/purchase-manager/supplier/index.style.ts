import { createStyles } from 'antd-style';

export const useSupplierStyles = createStyles(({ token, css }) => ({
  listPanel: css`
    background: ${token.colorBgContainer};
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
  `,
  filterBar: css`
    border-bottom: 1px solid ${token.colorBorderSecondary};
  `,
  tableWrap: css`
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    .ant-pro-card {
      background: transparent;
      border-radius: 0;
    }
    .ant-pro-card-body {
      padding: 0 !important;
    }
    .ant-table-wrapper {
      min-width: 0;
      max-width: 100%;
    }
    .ant-table-pagination.ant-pagination {
      margin: 0 !important;
      padding: 12px 16px;
      border-top: 1px solid ${token.colorBorderSecondary};
    }
  `,
  supplierNameCell: css`
    font-weight: 600;
    color: ${token.colorText};
    overflow-wrap: anywhere;
    min-width: 160px;
  `,
  cellPrimary: css`
    color: ${token.colorText};
    overflow-wrap: anywhere;
  `,
  cellSecondary: css`
    margin-top: 2px;
    color: ${token.colorTextSecondary};
    font-size: 12px;
    line-height: 18px;
    overflow-wrap: anywhere;
  `,
  monoAccount: css`
    display: inline-block;
    vertical-align: top;
    font-family: ${token.fontFamilyCode};
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  `,
  rowActionsLeft: css`
    display: flex;
    justify-content: flex-start;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    && .ant-btn-link {
      height: auto;
      min-height: 0;
      padding: 0 4px;
      font-size: 13px;
      font-weight: 400;
      line-height: 20px;
    }
    && .ant-btn-link:hover:not(:disabled) {
      text-decoration: underline;
    }
  `,
  emptyBox: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 28px 16px;
    color: ${token.colorTextSecondary};
    font-size: 13px;
  `,
  formModal: css`
    max-width: calc(100vw - 32px);
    .ant-modal-content {
      display: flex;
      flex-direction: column;
      max-height: calc(100dvh - 40px);
      overflow: hidden;
    }
    .ant-modal-body {
      overflow-y: auto;
      min-height: 0;
    }
    @media (max-width: 600px) {
      max-width: calc(100vw - 20px) !important;
      width: calc(100vw - 20px) !important;
      .ant-modal-content {
        max-height: calc(100dvh - 20px);
      }
      .ant-modal-header,
      .ant-modal-footer {
        padding: 12px 16px;
      }
      .ant-modal-body {
        padding: 14px;
      }
    }
  `,
  editMetaGrid: css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px 16px;
    padding: 12px 14px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    > div {
      display: grid;
      gap: 4px;
      min-width: 0;
      align-content: start;
    }
    dt {
      margin: 0;
      font-size: 12px;
      color: ${token.colorTextSecondary};
    }
    dd {
      margin: 0;
      font-size: 13px;
      line-height: 1.5;
      color: ${token.colorText};
      overflow-wrap: anywhere;
    }
    @media (max-width: 600px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  syncModal: css`
    max-width: calc(100vw - 32px);
    .ant-modal-content {
      display: flex;
      flex-direction: column;
      max-height: calc(100dvh - 40px);
      overflow: hidden;
    }
    .ant-modal-header,
    .ant-modal-footer {
      flex: none;
    }
    .ant-modal-body {
      display: grid;
      gap: 14px;
      overflow-y: auto;
      min-height: 0;
    }
    @media (max-width: 600px) {
      max-width: calc(100vw - 20px) !important;
      width: calc(100vw - 20px) !important;
      .ant-modal-content {
        max-height: calc(100dvh - 20px);
      }
      .ant-modal-header,
      .ant-modal-footer {
        padding: 12px 16px;
      }
      .ant-modal-body {
        padding: 14px;
      }
    }
  `,
  syncSubtitle: css`
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: ${token.colorTextSecondary};
    overflow-wrap: anywhere;
  `,
  syncDiffGrid: css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    @media (max-width: 600px) {
      grid-template-columns: minmax(0, 1fr);
      gap: 10px;
    }
  `,
  syncDiffCard: css`
    display: grid;
    gap: 3px;
    min-width: 0;
    padding: 12px 14px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    > span {
      font-size: 12px;
      color: ${token.colorTextSecondary};
    }
    > strong {
      font-size: 14px;
      font-weight: 600;
      color: ${token.colorText};
      overflow-wrap: anywhere;
    }
    > small {
      font-size: 12px;
      line-height: 1.45;
      color: ${token.colorTextSecondary};
      overflow-wrap: anywhere;
    }
  `,
  syncDiffCardNew: css`
    border-color: color-mix(in srgb, ${token.colorPrimary} 30%, ${token.colorBorderSecondary});
    background: color-mix(in srgb, ${token.colorPrimary} 5%, ${token.colorBgContainer});
    > span {
      color: ${token.colorPrimaryText};
      font-weight: 600;
    }
  `,
  syncNote: css`
    padding: 10px 12px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    background: ${token.colorFillAlter};
    font-size: 12px;
    line-height: 1.55;
    color: ${token.colorTextSecondary};
    overflow-wrap: anywhere;
  `,
  confirmMeta: css`
    display: grid;
    gap: 8px;
    margin-top: 8px;
    font-size: 13px;
    line-height: 1.55;
  `,
  confirmMetaBox: css`
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px 12px;
    padding: 10px 12px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    background: ${token.colorFillAlter};
    > div {
      display: grid;
      gap: 2px;
      min-width: 0;
    }
    dt {
      margin: 0;
      font-size: 12px;
      color: ${token.colorTextSecondary};
    }
    dd {
      margin: 0;
      font-size: 13px;
      font-weight: 500;
      overflow-wrap: anywhere;
    }
  `,
}));
