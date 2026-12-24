import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ token, css }) => ({
  productWorkspace: css`
    @media (max-width: 480px) {
      > main { padding-inline: 14px; }
    }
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
    padding: 0;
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
    @media (max-width: 490px) {
      padding: 12px 10px;
    }
  `,
  unitFilters: css`
    padding: 14px 17px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
    @container workspace (max-width: 490px) {
      padding: 14px 10px;
    }
  `,
  unitTable: css`
    && .ant-table-content { overflow-x: auto; }
    && table { width: 100%; table-layout: auto; }
    .unit-name-cell { overflow-wrap: anywhere; }
    .unit-code-cell {
      color: ${token.colorText};
      overflow-wrap: anywhere;
    }
    .unit-sort-cell,
    .unit-usage-cell { white-space: nowrap; }
    @container workspace (max-width: 650px) {
      .unit-usage-col { display: none; }
    }
    @container workspace (max-width: 490px) {
      &&&& .ant-table-thead > tr > th,
      &&&& .ant-table-tbody > .ant-table-row > td {
        padding-inline: 7px;
      }
      &&&& .ant-table-thead > tr > th:first-child,
      &&&& .ant-table-tbody > .ant-table-row > td:first-child {
        padding-inline-start: 9px;
      }
      &&&& .ant-table-thead > tr > th:last-child,
      &&&& .ant-table-tbody > .ant-table-row > td:last-child {
        padding-inline-end: 9px;
      }
    }
  `,
  unitEmpty: css`
    padding: 40px 13px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
  `,
  unitFooter: css`
    padding: 11px 15px;
    font-size: 12px;
    line-height: 1.55;
    color: ${token.colorTextSecondary};
  `,
  muted: css`color: ${token.colorTextSecondary};`,
  mono: css`font-family: ${token.fontFamilyCode}; font-size: 12px; line-height: normal; letter-spacing: .015em; color: ${token.colorTextSecondary};`,
  skuCode: css`
    font-family: ${token.fontFamilyCode};
    font-size: 12px;
    line-height: 1.45;
    letter-spacing: .015em;
    font-weight: 650;
    color: ${token.colorText};
    overflow-wrap: anywhere;
  `,
  note: css`
    padding: 10px 12px;
    border-radius: 8px;
    background: ${token.colorPrimaryBg};
    color: ${token.colorPrimaryText};
    font-size: 13px;
    line-height: 1.55;
    overflow-wrap: anywhere;
  `,
  warn: css`
    padding: 10px 12px;
    border-radius: 8px;
    background: ${token.colorWarningBg};
    color: ${token.colorWarningText};
    font-size: 13px;
    line-height: 1.55;
    overflow-wrap: anywhere;
  `,
  countBadge: css`
    background: ${token.colorPrimaryBg};
    color: ${token.colorPrimaryText};
    font-weight: 600;
  `,
  coverBadge: css`
    position: absolute;
    top: 6px;
    inset-inline-start: 6px;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 5px;
    background: ${token.colorPrimaryBg};
    color: ${token.colorPrimaryText};
    font-size: 12px;
    line-height: 1.45;
    white-space: nowrap;
    pointer-events: none;
  `,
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
    @media (max-width: 860px) {
      &&&& .ant-table-thead > tr > th,
      &&&& .ant-table-tbody > .ant-table-row > td {
        padding-inline: 8px;
      }
      &&&& .ant-table-thead > tr > th:last-child,
      &&&& .ant-table-tbody > .ant-table-row > td:last-child {
        padding-inline-end: 12px;
      }
    }
    @media (max-width: 490px) {
      && .ant-table-tbody > .ant-table-row > td.ant-table-row-expand-icon-cell:first-child,
      && .ant-table-thead > tr > th.ant-table-row-expand-icon-cell:first-child {
        width: 36px;
        padding-inline: 2px;
      }
      &&&& .ant-table-thead > tr > th,
      &&&& .ant-table-tbody > .ant-table-row > td {
        padding-inline: 7px;
      }
      &&&& .ant-table-thead > tr > th:last-child,
      &&&& .ant-table-tbody > .ant-table-row > td:last-child {
        padding-inline-end: 9px;
      }
    }
  `,
  productIdentity: css`
    display: flex;
    align-items: center;
    gap: 11px;
    min-width: 175px;
    @media (max-width: 860px) {
      gap: 9px;
      min-width: 150px;
    }
    @media (max-width: 490px) {
      gap: 7px;
      min-width: 176px;
    }
  `,
  catalogThumb: css`
    @media (max-width: 490px) {
      width: 32px;
      height: 32px;
      img {
        width: 32px !important;
        height: 32px !important;
      }
    }
  `,
  catalogCategory: css`
    min-width: 140px;
    max-width: 280px;
    overflow-wrap: break-word;
    @media (max-width: 860px) {
      min-width: 115px;
      max-width: 175px;
    }
    @media (max-width: 490px) {
      min-width: 140px;
      max-width: 200px;
    }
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
    svg {
      transition: transform 0.16s ease;
    }
    &&&.ant-btn[aria-expanded='true'] svg {
      transform: rotate(90deg);
    }
    @media (prefers-reduced-motion: reduce) {
      svg { transition: none; }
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
    &.ant-table-expanded-row > td .ant-table-expanded-row-fixed {
      margin: 0 !important;
      padding: 0 !important;
    }
    &.ant-table-expanded-row > td .ant-table-wrapper:only-child .ant-table {
      /* The expansion column already provides the nested table's indent. */
      margin: 0 !important;
      border-radius: 0;
    }
    &&&& .ant-table-thead > tr > th {
      background: ${token.colorBgLayout};
    }
    &&&& .ant-table-thead > tr > th:first-child,
    &&&& .ant-table-tbody > tr > td:first-child {
      padding-inline-start: 12px;
    }
    &&&& .ant-table-tbody > tr:last-child > td {
      border-bottom: 0;
    }
  `,
  inlineSkuWrap: css`
    margin-inline-start: 45px;
    .sku-stock-label {
      display: none;
    }
    @container workspace (max-width: 640px) {
      margin-inline-start: 0;
      position: sticky;
      inset-inline-start: 0;
      width: calc(100cqw - 30px);
      max-width: calc(100vw - 30px);
    }
  `,
  skuTable: css`
    .sku-price-line {
      display: grid;
      grid-template-columns: min-content 1fr;
      align-items: baseline;
      gap: 6px;
      font-size: 13px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .sku-price-line + .sku-price-line {
      margin-top: 3px;
    }
    .sku-price-label {
      font-size: 12px;
      color: ${token.colorTextSecondary};
      white-space: nowrap;
    }
    .sku-stock-label {
      display: none;
    }
    @container workspace (max-width: 640px) {
      && .ant-table-content { overflow-x: visible !important; }
      && table { width: 100% !important; min-width: 0 !important; display: block; }
      && colgroup { display: none; }
      && tbody { display: block; }
      && thead {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      && tbody > tr.ant-table-measure-row { display: none; }
      && tbody > tr.ant-table-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 8px 10px;
        padding: 11px 12px;
        border-bottom: 1px solid ${token.colorBorderSecondary};
      }
      && tbody > tr.ant-table-row:last-child { border-bottom: 0; }
      &&&& tbody > tr.ant-table-row > td {
        display: block;
        border: 0;
        padding: 0;
        min-width: 0;
        width: auto;
      }
      && tbody > tr.ant-table-row > td.sku-col-id { grid-area: 1 / 1; }
      && tbody > tr.ant-table-row > td.sku-col-state {
        grid-area: 1 / 2;
        justify-self: end;
        align-self: start;
      }
      && tbody > tr.ant-table-row > td.sku-col-spec { grid-area: 2 / 1 / 3 / -1; }
      && tbody > tr.ant-table-row > td.sku-col-price { grid-area: 3 / 1 / 4 / -1; }
      &&&& tbody > tr.ant-table-row > td.sku-col-stock {
        grid-area: 4 / 1 / 5 / -1;
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: 6px;
      }
      && tbody > tr.ant-table-row > td.sku-col-stock .sku-stock-label {
        display: inline;
        color: ${token.colorTextSecondary};
        font-size: 12px;
      }
      && tbody > tr.ant-table-row > td.sku-col-stock small {
        flex-basis: 100%;
      }
      && tbody > tr.ant-table-row > td.sku-col-actions { grid-area: 5 / 1 / 6 / -1; }
      && tbody > tr.ant-table-row > td.sku-col-actions > div { justify-content: flex-start; }
    }
  `,
  archiveTitle: css`
    margin: 5px 0 0;
    font-size: 29px;
    line-height: 1.3;
    font-weight: 700;
    letter-spacing: -0.025em;
    color: ${token.colorTextHeading};
    overflow-wrap: anywhere;
    @media (max-width: 500px) {
      font-size: 23px;
    }
  `,
  archiveBody: css`
    display: grid;
    grid-template-columns: minmax(0, min(37%, 410px)) minmax(0, 1fr);
    align-items: start;
    gap: clamp(14px, 2.5vw, 24px);
    padding-top: 16px;
    border-top: 1px solid ${token.colorBorderSecondary};
    @media (max-width: 767px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  archiveInfo: css`
    display: grid;
    align-content: start;
    gap: 12px;
    min-width: 0;
    padding-inline-start: clamp(14px, 2.5vw, 24px);
    border-inline-start: 1px solid ${token.colorBorderSecondary};
    @media (max-width: 767px) {
      padding-inline-start: 0;
      border-inline-start: 0;
      padding-top: 12px;
      border-top: 1px solid ${token.colorBorderSecondary};
    }
  `,
  archivePhoto: css`
    overflow: hidden;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    background: ${token.colorFillAlter};
    .ant-image {
      display: block;
      width: 100%;
      height: 100%;
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  archiveCover: css`
    width: min(100%, clamp(168px, 13cqw, 232px));
    border-radius: 9px;
    @media (max-width: 500px) {
      width: min(100%, 126px);
    }
  `,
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
    &&& .ant-table-thead > tr > th { padding: 10px 12px; }
    &&& .ant-table-tbody > .ant-table-row > td { font-size: 13px; padding: 10px 12px; }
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
    @container workspace (max-width: 615px) {
      && .ant-table-thead > tr,
      && .ant-table-tbody > .ant-table-row {
        grid-template-columns: 28px repeat(var(--product-spec-columns),minmax(0,1fr));
        padding-inline: 8px;
        gap: 5px;
      }
      && .ant-checkbox-wrapper { margin-inline-start: 2px; }
    }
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
    &&&& .ant-table-expanded-row > td { display: block; background: ${token.colorFillAlter}; }
    && .ant-table-expanded-row[style*='display: none'] { display: none; }
    @container workspace (max-width: 615px) {
      && .ant-table-thead { display: none; }
      && .ant-table-tbody > .ant-table-row {
        grid-template-columns: 25px minmax(0,1fr) minmax(0,1fr);
        gap: 5px 8px;
        padding: 9px;
      }
      && .ant-table-tbody > .ant-table-row > td:nth-child(2) { grid-area: 1 / 2 / 2 / -1; }
      && .ant-table-tbody > .ant-table-row > td:nth-child(3) { grid-area: 2 / 2; }
      && .ant-table-tbody > .ant-table-row > td:nth-child(4) { grid-area: 2 / 3; }
      && .ant-table-tbody > .ant-table-row > td:nth-child(5) { grid-area: 3 / 2; }
      && .ant-table-tbody > .ant-table-row > td:nth-child(6) { grid-area: 3 / 3; }
      && .ant-table-tbody > .ant-table-row > td:nth-child(7) { grid-area: 4 / 2; }
    }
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
    background: ${token.colorFillAlter};
    .ant-form-item { margin-block-end: 0; }
    @container workspace (max-width: 800px) { grid-template-columns: minmax(0,1fr); }
    @container workspace (max-width: 615px) { padding: 12px; }
  `,
  draftImages: css`
    min-width: 0;
    padding-inline-start: 17px;
    border-inline-start: 1px solid ${token.colorBorderSecondary};
    @container workspace (max-width: 800px) {
      border-inline-start: 0;
      border-block-start: 1px solid ${token.colorBorderSecondary};
      padding: 12px 0 0;
    }
  `,
  draftHeading: css`p { margin: 0; font-size: 12px; }`,
  categoryLayout: css`
    display: grid;
    grid-template-columns: minmax(220px, 1fr) minmax(0, 1.65fr);
    gap: 15px;
    align-items: start;
    @container workspace (max-width: 490px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  categoryDetail: css`
    display: grid;
    gap: 16px;
    min-width: 0;
  `,
  categoryMeta: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin: 0;
    @container workspace (max-width: 490px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  `,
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
    && .ant-tree-treenode:has(.ant-tree-node-selected) .ant-tree-title { color: ${token.colorPrimaryText}; }
    && .ant-tree-node-content-wrapper {
      flex: 1;
      min-width: 0;
      min-height: 36px;
      padding-block: 6px;
      align-content: center;
      border-radius: 8px;
      font-weight: 560;
      overflow-wrap: anywhere;
    }
    && .ant-tree-node-selected { color: ${token.colorPrimaryText}; background: transparent; }
    && .ant-tree-switcher {
      width: 26px;
      flex: none;
      color: ${token.colorPrimaryText};
      font-size: 16px;
    }
    && .ant-tree-title .anticon { font-size: 16px; }
    &&&& .ant-tree-node-content-wrapper:hover {
      color: ${token.colorPrimaryText};
      background: ${token.colorPrimaryBg};
    }
    &&&& .ant-tree-node-content-wrapper:hover .ant-tree-title { color: ${token.colorPrimaryText}; }
    &&&& .ant-tree-switcher:not(.ant-tree-switcher-noop):hover {
      background: ${token.colorPrimaryBg};
      border-radius: 8px;
    }
  `,
  productName: css`
    color: ${token.colorTextHeading};
    font-size: 14px;
    font-weight: 650;
    line-height: 1.45;
    overflow-wrap: break-word;
    word-break: normal;
    &:hover {
      color: ${token.colorLink};
      text-decoration: underline;
    }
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
  catalogPager: css`
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: 10px; padding: 11px 15px; color: ${token.colorTextSecondary}; font-size: 12px;
  `,
  catalogPagerButton: css`
    &&&.ant-btn { width: 34px; min-width: 34px; height: 36px; padding: 0; border-radius: 8px; }
  `,
}));
