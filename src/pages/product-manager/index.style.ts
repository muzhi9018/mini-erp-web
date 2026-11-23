import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ token, css }) => ({
  workspace: css`
    container-type: inline-size;
    min-width: 0;
    font: 14px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
    h2 { line-height: 1.35; }
    h3 { font-size: 15px; }
  `,
  controls: css`
    && :is(input.ant-input, .ant-input-affix-wrapper, .ant-input-number, .ant-select-single, .ant-picker) {
      box-sizing: border-box;
      height: 36px;
      min-height: 36px;
      border-width: 1px;
      border-radius: 8px;
      font-size: 13px;
    }
    && :is(input.ant-input, .ant-input-affix-wrapper, .ant-select-single, .ant-picker) {
      padding: 6px 9px;
    }
    && .ant-input-affix-wrapper { align-items: center; }
    && .ant-input-affix-wrapper > input.ant-input {
      padding: 0;
      height: auto;
      min-height: 0;
      border: 0;
    }
    && .ant-input-number { padding-inline: 9px; }
    && .ant-input-number-input { height: 34px; padding-block: 6px; }
    && .ant-input-number-actions { inset-block: 0; }
    && textarea.ant-input {
      padding: 6px 9px;
      font-size: 13px;
      line-height: 1.55;
      resize: vertical;
    }
    && .ant-select-multiple { min-height: 36px; border-radius: 8px; }
    && .ant-btn { gap: 7px; }
    && .ant-btn-primary:not(.ant-btn-sm) { padding-inline: 14px; }
    .ant-btn-icon > .anticon { font-size: 16px; }
  `,
  searchBox: css`
    &&&.ant-input-affix-wrapper {
      padding-inline-start: 10px;
      gap: 7px;
      max-width: 335px;
    }
    &&&.ant-input-affix-wrapper::before { display: none; }
    && .ant-input-prefix { margin: 0; }
    && .ant-input-prefix svg { width: 16px; height: 16px; display: block; }
    &&& input.ant-input { font-size: 14px; }
  `,
  required: css`
    &::after {
      content: '*';
      margin-inline-start: 4px;
      color: ${token.colorError};
    }
  `,
  form: css`
    .ant-form-item-label { line-height: 1.55; font-size: 13px; }
    .ant-form-item-label > label { font-weight: 590; }
    .ant-form-item-extra { min-height: 0; margin-top: 5px; font-size: 12px; }
    .ant-input-number { width: 100%; }
    .ant-input, .ant-input-number, .ant-select { min-width: 0; }
  `,
  formGrid: css`
    gap: 13px;
    > .ant-form-item { margin: 0; }
  `,
  steps: css`
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 13px 0 4px;
    list-style: none;
  `,
  step: css`
    display: flex;
    align-items: center;
    gap: 7px;
    margin-inline-end: 12px;
    color: ${token.colorTextSecondary};
    > span:first-child {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 1px solid ${token.colorBorderSecondary};
      background: ${token.colorFillAlter};
      font-size: 12px;
      font-weight: 650;
    }
    &[aria-current='step'] { color: ${token.colorPrimaryText}; font-weight: 650; }
    &[aria-current='step'] > span:first-child {
      color: ${token.colorTextLightSolid};
      background: ${token.colorPrimary};
      border-color: transparent;
    }
    &[data-complete='true'] > span:first-child {
      color: ${token.colorPrimaryText};
      background: ${token.colorPrimaryBg};
      border-color: transparent;
    }
  `,
  modalContainer: css`
    &.ant-modal-container {
      display: flex;
      flex-direction: column;
      padding: 0;
      max-height: min(90dvh, 760px);
      overflow: hidden;
      border: 1px solid ${token.colorBorderSecondary};
      border-radius: 13px;
    }
    && .ant-modal-close { width: 34px; height: 36px; top: 13px; inset-inline-end: 17px; }
  `,
  modalHeader: css`
    &.ant-modal-header {
      margin: 0;
      padding: 13px 17px;
      display: flex;
      align-items: center;
      min-height: 63px;
      border-bottom: 1px solid ${token.colorBorderSecondary};
    }
  `,
  batchModalContainer: css`
    &.ant-modal-container {
      display: flex;
      flex-direction: column;
      padding: 0;
      max-height: min(calc(100dvh - var(--product-modal-top, 16px) - 12px), 900px);
      overflow: hidden;
      border: 1px solid ${token.colorBorderSecondary};
      border-radius: 13px;
    }
    && .ant-modal-close { width: 34px; height: 36px; top: 13px; inset-inline-end: 17px; }
  `,
  batchPreview: css`
    display: grid;
    gap: 12px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    padding: 13px;
    && .ant-table-container { border: 1px solid ${token.colorBorderSecondary}; border-radius: 7px; overflow: hidden; }
    && .ant-pagination { margin: 6px 0 0; }
    &&&& .ant-table-thead > tr > th, &&&& .ant-table-tbody > tr > td {
      padding: 6px 8px;
      vertical-align: top;
      line-height: 1.4;
    }
  `,
  batchLayout: css`
    display: grid;
    grid-template-columns: repeat(2,minmax(0,1fr));
    align-items: start;
    gap: 20px;
    @media (max-width: 820px) { grid-template-columns: minmax(0,1fr); gap: 12px; }
    .ant-form-item { margin-block-end: 0; }
    fieldset { padding: 6px 8px; }
    fieldset legend { float: none; width: auto; margin: 0; border: 0; }
  `,
  batchDimensions: css`
    display: grid;
    grid-template-columns: repeat(auto-fit,minmax(min(100%,130px),1fr));
    gap: 8px;
  `,
  batchError: css`margin-top: 4px; color: ${token.colorError}; font-size: 12px;`,
  modalTitle: css`&.ant-modal-title {font-size: 19px; line-height: 1.35;font-weight: 650; padding-inline-end: 35px;}`,
  modalBody: css`
    &.ant-modal-body { padding: 17px; overflow-y: auto; min-height: 0; }
  `,
  modalFooter: css`
    &.ant-modal-footer {
      margin: 0;
      padding: 13px 17px;
      border-top: 1px solid ${token.colorBorderSecondary};
    }
  `,
  fileInput: css`
    width: 100%;
    height: 40px;
    padding: 6px 9px;
    border: 1px dashed ${token.colorBorder};
    border-radius: 8px;
    background: ${token.colorBgContainer};
    &::file-selector-button {
      margin-inline-end: 7px;
      padding: 2px 8px;
      border: 1px solid ${token.colorBorder};
      border-radius: 4px;
      color: ${token.colorText};
      background: ${token.colorFillAlter};
      cursor: pointer;
    }
    &:hover:not(:disabled) { border-color: ${token.colorPrimary}; }
    &:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }
  `,
  panel: css`
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px;
    background: ${token.colorBgContainer};
    overflow: hidden;
  `,
  specPanel: css`
    &.ant-collapse > .ant-collapse-item:last-child > .ant-collapse-header {
      align-items: center;
      padding: 14px 17px;
      background: ${token.colorBgContainer};
    }
    &.ant-collapse > .ant-collapse-item:last-child > .ant-collapse-panel {
      border-block-start: 1px solid ${token.colorBorderSecondary};
      background: ${token.colorBgContainer};
    }
  `,
  filters: css`
    padding: 14px 17px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
  `,
  muted: css`color: ${token.colorTextSecondary};`,
  mono: css`font-family: ${token.fontFamilyCode}; font-size: 12px; line-height: normal; letter-spacing: .015em; color: ${token.colorTextSecondary};`,
  thumbnail: css`
    display: grid;
    width: 42px;
    height: 42px;
    flex: none;
    place-items: center;
    overflow: hidden;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    background: ${token.colorFillAlter};
    color: ${token.colorTextTertiary};
    img { object-fit: cover; }
  `,
  skuThumbnail: css`
    width: 32px;
    height: 32px;
    border-radius: 6px;
    img { width: 100%; height: 100%; }
  `,
  catalogTable: css`
    && .ant-table-tbody > .ant-table-row > td.ant-table-row-expand-icon-cell:first-child,
    && .ant-table-thead > tr > th.ant-table-row-expand-icon-cell:first-child { padding-inline: 7px 3px; }
    &&&& .ant-table-thead > tr > th:nth-child(2),
    &&&& .ant-table-tbody > .ant-table-row > td:nth-child(2) { padding-inline-start: 12px; }
    .ant-table-thead > tr > th:last-child,
    .ant-table-tbody > .ant-table-row > td:last-child { padding-inline-end: 16px; }
    .ant-table-row-expand-icon-cell,
    .ant-table-row-expand-icon-cell + td { white-space: normal; }
  `,
  catalogExpand: css`
    &&&.ant-btn {
      width: 32px;
      min-width: 32px;
      height: 32px;
      padding: 4px;
      border: 0;
      border-radius: 8px;
      color: ${token.colorPrimaryText};
      background: transparent;
    }
    &&&.ant-btn[aria-expanded='true'], &&&.ant-btn:hover {
      color: ${token.colorPrimaryText};
      background: ${token.colorPrimaryBg};
    }
  `,
  expandedProduct: css`
    &.ant-table-row > .ant-table-cell { background: ${token.colorFillAlter}; }
  `,
  quiet: css`
    &.ant-btn { color: ${token.colorPrimaryText}; padding-inline: 6px; }
    &.ant-btn:not(:disabled):hover { background: ${token.colorPrimaryBg}; }
  `,
  recordAction: css`
    &&&.ant-btn {
      min-height: 33px;
      height: auto;
      padding: 2px 5px;
      border: 0;
      border-radius: 0;
      background: transparent;
      box-shadow: none;
      font-size: 13px;
      font-weight: 400;
      white-space: nowrap;
    }
    &&&.ant-btn:not(:disabled) { color: ${token.colorLink}; }
    &&&.ant-btn-dangerous:not(:disabled) { color: ${token.colorError}; }
    &&&.ant-btn:not(:disabled):hover {
      background: transparent;
      text-decoration: underline;
    }
  `,
  recordActions: css`
    display: flex;
    justify-content: flex-end;
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 3px;
    min-width: 0;
  `,
  galleryPlaceholder: css`
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 6px;
    min-height: 95px;
    border-radius: 8px;
    background: ${token.colorFillAlter};
    color: ${token.colorTextSecondary};
  `,
  expandedSkuRow: css`
    &.ant-table-expanded-row > td {
      padding: 0 !important;
      background: ${token.colorFillAlter};
    }
    &.ant-table-expanded-row > td .ant-table-wrapper:only-child .ant-table {
      /* The expansion column already provides the nested table's indent. */
      margin: 0 !important;
      border-radius: 0;
    }
    &&&& .ant-table-thead > tr > th:first-child,
    &&&& .ant-table-tbody > tr > td:first-child {
      padding-inline-start: 12px;
    }
  `,
  archiveInfo: css`
    @media (min-width: 768px) {
      padding-inline-start: 24px;
      border-inline-start: 1px solid ${token.colorBorderSecondary};
    }
  `,
  archivePhoto: css`
    overflow: hidden;
    border-radius: ${token.borderRadius}px;
    background: ${token.colorFillAlter};
    img { object-fit: cover; }
  `,
  archiveCover: css`border-radius: 9px;`,
  galleryItem: css`
    position: relative;
    overflow: hidden;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    background: ${token.colorBgContainer};
    &[data-cover='true'] { border-color: ${token.colorPrimaryBorder}; }
    &[data-drop='true'] { outline: 2px solid ${token.colorPrimary}; }
    .ant-image { width: 100%; }
    img { display: block; aspect-ratio: 1; object-fit: cover; }
  `,
  pageTitle: css`
    margin: 0;
    font-size: 29px;
    line-height: 1.3;
    letter-spacing: -.025em;
    font-weight: 650;
    overflow-wrap: anywhere;
  `,
  statusBar: css`
    &&& {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
      min-width: 0;
      margin: 0;
      padding: 12px 16px 0;
      border: 0;
    }
  `,
  statusFilter: css`
    &&&.ant-btn {
      min-height: 34px;
      height: 34px;
      gap: 7px;
      padding: 5px 10px;
      border: 1px solid transparent;
      border-radius: 7px;
      background: transparent;
      color: ${token.colorTextSecondary};
      font-size: 14px;
      font-weight: 400;
    }
    &&&.ant-btn[aria-pressed='true'] {
      color: ${token.colorPrimaryText};
      background: ${token.colorPrimaryBg};
      font-weight: 600;
    }
    &&&.ant-btn:hover { color: ${token.colorTextSecondary}; background: transparent; }
    &&&.ant-btn[aria-pressed='true']:hover { color: ${token.colorPrimaryText}; background: ${token.colorPrimaryBg}; }
  `,
  badge: css`
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 8px;
    border-radius: 5px;
    background: ${token.colorFillAlter};
    color: ${token.colorTextSecondary};
    font-size: 12px;
    white-space: nowrap;
  `,
  status: css`
    &::before {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
    }
    &[data-enabled='true'] {
      background: ${token.colorSuccessBg};
      color: ${token.colorSuccessText};
    }
  `,
  table: css`
    &&& .ant-table-thead > tr > th { padding-block: 10px; }
    &&& .ant-table-tbody > .ant-table-row > td { font-size: 13px; padding-block: 10px; }
    && .ant-table-thead > tr > th:first-child,
    && .ant-table-tbody > .ant-table-row > td:first-child { padding-inline-start: 16px; }
    && .ant-table-thead > tr > th:last-child,
    && .ant-table-tbody > .ant-table-row > td:last-child { padding-inline-end: 16px; }
    .ant-table-tbody > .ant-table-row > td { vertical-align: middle; }
    .ant-table { font-size: 13px; }
    .ant-table-thead > tr > th {
      font-size: 12px;
      color: ${token.colorTextSecondary};
      white-space: nowrap;
    }
    .ant-table-thead > tr > th::before { display: none; }
  `,
  draftGrid: css`
    && .ant-table-container { border-radius: 0; }
    && .ant-table-content { overflow-x: auto; }
    && table, && thead, && tbody { display: block; }
    && colgroup { display: none; }
    &&&& :is(.ant-table-thead,.ant-table-tbody) > tr > :is(th,td) {
      min-width: 0;
      padding: 0;
      border: 0;
      white-space: normal;
      background: transparent;
      overflow-wrap: anywhere;
      font-size: 14px;
      line-height: 1.55;
    }
    && .ant-table-thead > tr,
    && .ant-table-tbody > .ant-table-row {
      display: grid;
      align-items: center;
      border-top: 1px solid ${token.colorBorderSecondary};
    }
    && .ant-table-thead > tr { background: ${token.colorFillAlter}; }
    && .ant-table-tbody > .ant-table-row:hover { background: ${token.colorFillAlter}; }
    && .ant-pagination {
      gap: 4px;
      margin: 0;
      padding: 11px 15px;
    }
    && .ant-pagination-total-text { margin-inline-end: auto; }
    && .ant-table-footer { padding: 11px 15px; background: transparent; }
  `,
  draftPagination: css`
    &.ant-pagination {
      gap: 4px;
      font-size: 12px;
      color: ${token.colorTextSecondary};
    }
    && :is(.ant-pagination-prev,.ant-pagination-next,.ant-pagination-simple-pager) {
      min-width: 30px;
      height: 30px;
      line-height: 30px;
      margin-inline-end: 0;
    }
    &&.ant-pagination-simple :is(.ant-pagination-prev,.ant-pagination-next) > .ant-pagination-item-link {
      width: auto;
      height: 30px;
      padding: 4px 8px;
      line-height: 20px;
      border: 1px solid transparent;
      border-radius: 8px;
      white-space: nowrap;
      color: ${token.colorPrimary};
    }
    &&.ant-pagination-simple .ant-pagination-disabled > .ant-pagination-item-link { color: ${token.colorTextDisabled}; }
    && .ant-pagination-slash { margin-inline: 4px; }
  `,
  combinationGrid: css`
    && .ant-table-thead > tr,
    && .ant-table-tbody > .ant-table-row {
      grid-template-columns: 60px repeat(var(--product-spec-columns),minmax(0,1fr));
      gap: 10px;
      padding: 7px 16px;
    }
    && .ant-table-thead > tr { min-height: 34px; border-top: 0; }
    && .ant-table-tbody > .ant-table-row { min-height: 42px; }
    && .ant-table-tbody > .ant-table-row:first-child { border-top: 0; }
    && .ant-table-tbody > .ant-table-row[aria-selected='true'] { background: ${token.colorPrimaryBg}; }
    && .ant-table-body, && .ant-table-content { border-block: 1px solid ${token.colorBorderSecondary}; }
    && .ant-table-selection-column { text-align: start; }
    && .ant-checkbox-wrapper { margin-inline-start: 6px; }
    && .ant-checkbox { width: 17px; height: 17px; }
  `,
  draftSkuGrid: css`
    && .ant-table-thead > tr,
    && .ant-table-tbody > .ant-table-row {
      grid-template-columns: 27px minmax(0,2.7fr) minmax(0,1.35fr) minmax(0,1fr) minmax(0,1.3fr) minmax(0,.75fr) minmax(0,.65fr);
      gap: 8px 12px;
      padding: 9px 16px;
    }
    && .ant-table-tbody > .ant-table-row { min-height: 56px; border-top: 0; box-shadow: inset 0 1px ${token.colorBorderSecondary}; }
    && .ant-table-tbody > .ant-table-row[aria-expanded='true'] { background: ${token.colorPrimaryBg}; }
    && .ant-table-expanded-row { display: block; }
    && .ant-table-expanded-row > td { display: block; background: ${token.colorFillAlter}; }
    && .ant-table-expanded-row[style*='display: none'] { display: none; }
  `,
  draftCaret: css`
    &&.ant-btn { width: 25px; height: 25px; padding: 0; color: ${token.colorPrimaryText}; }
  `,
  draftEditor: css`
    display: grid;
    align-items: start;
    grid-template-columns: minmax(0,2.35fr) minmax(220px,1fr);
    gap: 17px;
    padding: 16px 16px 16px 55px;
    .ant-form-item { margin-block-end: 0; }
    @container (max-width: 800px) { grid-template-columns: minmax(0,1fr); }
  `,
  draftImages: css`
    min-width: 0;
    padding-inline-start: 17px;
    border-inline-start: 1px solid ${token.colorBorderSecondary};
    @container (max-width: 800px) {
      border-inline-start: 0;
      border-block-start: 1px solid ${token.colorBorderSecondary};
      padding: 12px 0 0;
    }
  `,
  draftHeading: css`p { margin: 0; font-size: 12px; }`,
  categoryTree: css`
    && .ant-tree-indent-unit { width: 13px; }
    && .ant-tree-treenode {
      min-height: 36px;
      padding: 0;
      margin-bottom: 2px;
      align-items: center;
      border-radius: 8px;
    }
    && .ant-tree-treenode:has(.ant-tree-node-selected) { background: ${token.colorPrimaryBg}; }
    && .ant-tree-treenode:has(.ant-tree-node-selected) .ant-tree-title { color: ${token.colorPrimary}; }
    && .ant-tree-node-content-wrapper {
      min-height: 36px;
      align-content: center;
      border-radius: 8px;
      font-weight: 560;
    }
    && .ant-tree-node-selected { color: ${token.colorPrimary}; background: transparent; }
    && .ant-tree-switcher { width: 28px; color: ${token.colorPrimary}; font-size: 16px; }
    && .ant-tree-title .anticon { font-size: 16px; }
    &&&& .ant-tree-node-content-wrapper:hover {
      color: ${token.colorPrimary};
      background: ${token.colorPrimaryBg};
    }
    &&&& .ant-tree-node-content-wrapper:hover .ant-tree-title { color: ${token.colorPrimary}; }
    &&&& .ant-tree-switcher:not(.ant-tree-switcher-noop):hover {
      background: ${token.colorPrimaryBg};
      border-radius: 8px;
    }
  `,
  productName: css`
    color: ${token.colorTextHeading};
    font-weight: 650;
    &:hover { text-decoration: underline; }
  `,
  divider: css`border-color: ${token.colorBorderSecondary};`,
  soft: css`background: ${token.colorFillAlter};`,
  modeOption: css`
    min-width: 0;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    padding: 11px;
    margin-inline-end: 0;
    align-items: flex-start;
    &:has(input:checked) {
      border-color: ${token.colorPrimary};
      background: ${token.colorPrimaryBg};
    }
  `,
  priceGroup: css`
    min-width: 0;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    margin: 0;
    padding: 8px 10px 11px;
    legend { float: none; width: auto; margin: 0; border: 0; padding-inline: 4px; color: ${token.colorText}; font-weight: 630; }
  `,
  content: css`padding: clamp(13px, 2.3vw, 22px);`,
}));
