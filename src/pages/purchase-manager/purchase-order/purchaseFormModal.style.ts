import { createStyles } from 'antd-style';

export const usePurchaseFormModalStyles = createStyles(({ token, css }) => ({
  // ── 弹窗外壳（严格对齐原型 dialog[data-kind="finance-procurement-purchase"]） ──
  modalMask: css`
    && {
      background: rgba(16, 32, 57, 0.44);
    }
  `,
  pickerMask: css`
    && {
      background: rgba(16, 32, 57, 0.52);
    }
  `,
  modalRoot: css`
    @media (max-width: 800px) {
      .ant-modal {
        width: calc(100vw - 20px) !important;
        max-width: calc(100vw - 20px) !important;
        margin: 10px auto;
      }
    }
  `,
  modalContainer: css`
    && {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      max-height: min(900px, calc(100dvh - 40px)) !important;
      padding: 0 !important;
      border: 1px solid ${token.colorBorderSecondary};
      border-radius: 14px !important;
      background: ${token.colorBgContainer};
      box-shadow: 0 24px 80px rgba(0, 0, 0, 0.2);
    }
    @media (max-width: 800px) {
      && {
        max-height: calc(100dvh - 20px) !important;
      }
    }
  `,
  pickerContainer: css`
    && {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      max-height: min(760px, calc(100dvh - 48px)) !important;
      padding: 0 !important;
      border: 1px solid ${token.colorBorderSecondary};
      border-radius: 14px !important;
      background: ${token.colorBgContainer};
      box-shadow: 0 24px 80px rgba(0, 0, 0, 0.2);
    }
    @media (max-width: 800px) {
      && {
        max-height: calc(100dvh - 20px) !important;
      }
    }
  `,
  modalHeader: css`
    && {
      flex: none;
      margin: 0 !important;
      padding: 16px 24px !important;
      padding-inline-end: 64px !important;
      background: ${token.colorBgContainer};
      border-bottom: 1px solid ${token.colorBorderSecondary};
    }
    @media (max-width: 800px) {
      && {
        padding: 14px 16px !important;
        padding-inline-end: 56px !important;
      }
    }
  `,
  modalClose: css`
    && {
      top: 16px;
      inset-inline-end: 20px;
      display: grid;
      place-items: center;
      width: 34px;
      height: 34px;
      border-radius: 8px;
      color: ${token.colorTextSecondary};
      background: transparent;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    &&:hover {
      background: ${token.colorFillAlter};
      color: ${token.colorText};
    }
    @media (max-width: 800px) {
      && {
        top: 14px;
        inset-inline-end: 14px;
      }
    }
  `,
  modalHeadCopy: css`
    min-width: 0;
  `,
  modalTitleText: css`
    margin: 0;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: ${token.colorText};
  `,
  modalSubtitleText: css`
    margin: 3px 0 0;
    font-size: 12px;
    line-height: 1.5;
    font-weight: 400;
    color: ${token.colorTextSecondary};
  `,
  modalBody: css`
    && {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 20px 24px 24px !important;
      background: ${token.colorBgLayout};
    }
    @media (max-width: 800px) {
      && {
        padding: 14px 14px 18px !important;
      }
    }
  `,
  modalFooter: css`
    && {
      flex: none;
      margin: 0 !important;
      padding: 0 !important;
      background: ${token.colorBgContainer};
      border-top: 1px solid ${token.colorBorderSecondary};
    }
  `,
  modalErrorBar: css`
    padding: 10px 24px;
    background: color-mix(in srgb, ${token.colorError} 8%, ${token.colorBgContainer});
    border-bottom: 1px solid color-mix(in srgb, ${token.colorError} 24%, ${token.colorBorderSecondary});
    color: ${token.colorError};
    font-size: 13px;
    line-height: 20px;
    font-weight: 500;
    text-align: left;
    @media (max-width: 800px) {
      padding: 10px 16px;
    }
  `,
  modalFooterRow: css`
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    flex-wrap: wrap;
    padding: 14px 24px;
    @media (max-width: 800px) {
      padding: 12px 16px;
    }
  `,
  footerSummary: css`
    margin-right: auto;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
    text-align: left;
    font-size: 13px;
    line-height: 20px;
    color: ${token.colorTextSecondary};
    font-variant-numeric: tabular-nums;
    strong {
      color: ${token.colorText};
      font-size: 14px;
      font-weight: 600;
    }
    @media (max-width: 800px) {
      flex-basis: 100%;
      margin-right: 0;
      gap: 4px 8px;
      padding-bottom: 8px;
      border-bottom: 1px solid ${token.colorBorderSecondary};
      font-size: 12px;
      line-height: 1.45;
    }
  `,
  footerSep: css`
    color: color-mix(in srgb, ${token.colorTextSecondary} 55%, transparent);
  `,
  footerErr: css`
    color: ${token.colorError};
    font-weight: 500;
  `,
  footerActions: css`
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    .ant-btn {
      min-height: 36px;
      height: 36px;
      padding: 0 14px;
      border-radius: 8px;
      font-size: 13px;
    }
  `,

  // ── 三段式卡片结构 ──
  formStack: css`
    display: grid;
    gap: 16px;
    min-width: 0;
  `,
  card: css`
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 12px;
    background: ${token.colorBgContainer};
    min-width: 0;
    overflow: hidden;
  `,
  changeCard: css`
    border-color: color-mix(in srgb, ${token.colorWarning} 36%, ${token.colorBorderSecondary});
    background: color-mix(in srgb, ${token.colorWarning} 3%, ${token.colorBgContainer});
  `,
  cardHead: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px 16px;
    flex-wrap: wrap;
    padding: 15px 20px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
    @media (max-width: 800px) {
      padding: 14px 16px;
    }
  `,
  cardTitleWrap: css`
    display: flex;
    align-items: flex-start;
    gap: 11px;
    min-width: 0;
    > div {
      min-width: 0;
    }
  `,
  cardTitleRow: css`
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  `,
  stepBadge: css`
    display: grid;
    place-items: center;
    flex: none;
    width: 24px;
    height: 24px;
    margin-top: 1px;
    border-radius: 50%;
    background: color-mix(in srgb, ${token.colorPrimary} 10%, ${token.colorBgContainer});
    color: ${token.colorPrimary};
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  `,
  stepBadgeWarn: css`
    background: color-mix(in srgb, ${token.colorWarning} 14%, ${token.colorBgContainer});
    color: ${token.colorWarning};
  `,
  cardTitle: css`
    margin: 0;
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
    color: ${token.colorText};
  `,
  cardSubtitle: css`
    margin: 2px 0 0;
    color: ${token.colorTextSecondary};
    font-size: 12px;
    line-height: 1.5;
  `,
  countBadge: css`
    display: inline-flex;
    align-items: center;
    padding: 1px 8px;
    border-radius: 999px;
    background: ${token.colorFillAlter};
    border: 1px solid ${token.colorBorderSecondary};
    color: ${token.colorTextSecondary};
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  `,
  cardBody: css`
    padding: 18px 20px 20px;
    min-width: 0;
    @media (max-width: 800px) {
      padding: 14px 16px 16px;
    }
  `,
  cardBodyFlush: css`
    padding: 0;
    min-width: 0;
  `,
  cardActions: css`
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    .ant-btn {
      min-height: 36px;
      height: 36px;
      border-radius: 8px;
      font-size: 13px;
    }
  `,
  accentBtn: css`
    && {
      border-color: color-mix(in srgb, ${token.colorPrimary} 35%, ${token.colorBorder});
      background: color-mix(in srgb, ${token.colorPrimary} 6%, ${token.colorBgContainer});
      color: ${token.colorPrimary};
      font-weight: 500;
    }
    &&:hover:not(:disabled) {
      background: color-mix(in srgb, ${token.colorPrimary} 12%, ${token.colorBgContainer});
      border-color: color-mix(in srgb, ${token.colorPrimary} 55%, ${token.colorBorder});
      color: ${token.colorPrimary};
    }
  `,

  // ── 卡片 1：基本信息 ──
  baseGrid: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px 16px;
    min-width: 0;
    @media (max-width: 1100px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  fieldBlock: css`
    display: grid;
    gap: 5px;
    align-content: start;
    min-width: 0;
  `,
  fieldLabelRow: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 18px;
    label,
    > span {
      font-size: 12px;
      line-height: 18px;
      font-weight: 500;
      letter-spacing: 0.01em;
      color: ${token.colorText};
    }
  `,
  requiredMark: css`
    margin-left: 3px;
    color: ${token.colorError};
  `,
  fieldHint: css`
    margin: 0;
    color: ${token.colorTextSecondary};
    font-size: 12px;
    line-height: 1.45;
  `,
  fieldHintErr: css`
    color: ${token.colorError};
    font-weight: 500;
  `,
  clearLinkBtn: css`
    padding: 0;
    border: 0;
    background: transparent;
    color: ${token.colorPrimary};
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    cursor: pointer;
    &:hover {
      text-decoration: underline;
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
      border-radius: 4px;
    }
  `,
  orderTrigger: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    min-height: 36px;
    height: 36px;
    padding: 6px 10px 6px 11px;
    border: 1px solid ${token.colorBorder};
    border-radius: 8px;
    background: ${token.colorBgContainer};
    color: ${token.colorText};
    font-size: 13px;
    line-height: 20px;
    text-align: left;
    cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease;
    &:hover:not(:disabled) {
      border-color: color-mix(in srgb, ${token.colorPrimary} 55%, ${token.colorBorder});
      background: color-mix(in srgb, ${token.colorPrimary} 2.5%, ${token.colorBgContainer});
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
    &:disabled {
      background: ${token.colorFillAlter};
      color: ${token.colorTextSecondary};
      cursor: not-allowed;
      opacity: 1;
    }
  `,
  orderValue: css`
    display: flex;
    align-items: baseline;
    gap: 6px;
    min-width: 0;
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    strong {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      flex: none;
    }
  `,
  orderCustomer: css`
    color: ${token.colorTextSecondary};
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  `,
  orderPlaceholder: css`
    color: ${token.colorTextSecondary};
    overflow: hidden;
    text-overflow: ellipsis;
  `,
  orderAction: css`
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex: none;
    color: ${token.colorPrimary};
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
  `,
  orderActionLocked: css`
    color: ${token.colorTextSecondary};
    font-weight: 400;
  `,
  readonlyInput: css`
    && {
      background: ${token.colorFillAlter};
      color: ${token.colorTextSecondary};
    }
    &&:hover,
    &&:focus {
      background: ${token.colorFillAlter};
      border-color: ${token.colorBorder};
    }
  `,

  // ── 卡片 2：采购明细 ──
  emptyLines: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    padding: 28px 24px;
    background: ${token.colorFillAlter};
    @media (max-width: 800px) {
      padding: 20px 16px;
    }
  `,
  emptyLinesCopy: css`
    margin: 0;
    display: grid;
    gap: 4px;
    strong {
      font-size: 14px;
      line-height: 20px;
      font-weight: 600;
      color: ${token.colorText};
    }
    span {
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
  `,
  itemsScroll: css`
    max-width: 100%;
    overflow-x: auto;
    overscroll-behavior-x: contain;
  `,
  itemsGrid: css`
    min-width: 1040px;
  `,
  itemsRowLayout: css`
    display: grid;
    grid-template-columns:
      36px minmax(180px, 1.4fr) minmax(140px, 1fr) 128px 146px 124px
      minmax(136px, 0.95fr) 40px;
    gap: 10px;
    padding: 10px 20px;
    align-items: center;
  `,
  itemsHead: css`
    background: ${token.colorFillAlter};
    color: ${token.colorTextSecondary};
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    border-bottom: 1px solid ${token.colorBorderSecondary};
  `,
  itemsHeadNum: css`
    text-align: right;
    padding-right: 8px;
  `,
  itemsHeadAct: css`
    text-align: center;
  `,
  itemsRow: css`
    border-bottom: 1px solid ${token.colorBorderSecondary};
    transition: background-color 0.14s ease;
    &:last-child {
      border-bottom: 0;
    }
    &:hover {
      background: color-mix(in srgb, ${token.colorFillAlter} 65%, ${token.colorBgContainer});
    }
    > * {
      min-width: 0;
    }
  `,
  rowIdx: css`
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    color: ${token.colorTextSecondary};
    font-size: 12px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  `,
  originDot: css`
    display: inline-block;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: ${token.colorPrimary};
    vertical-align: middle;
    flex: none;
  `,
  qtyEntry: css`
    display: grid;
    grid-template-columns: minmax(0, 1fr) 48px;
    min-width: 0;
    > .ant-input:first-child {
      border-radius: 8px 0 0 8px;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    > .ant-input:last-child {
      border-radius: 0 8px 8px 0;
      border-left: 0;
      padding-inline: 6px;
      text-align: center;
    }
    > .ant-input:focus {
      position: relative;
      z-index: 1;
    }
  `,
  moneyEntry: css`
    display: flex;
    align-items: stretch;
    min-width: 0;
    height: 36px;
    border: 1px solid ${token.colorBorder};
    border-radius: 8px;
    background: ${token.colorBgContainer};
    overflow: hidden;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
    &:hover:not([data-readonly='true']) {
      border-color: ${token.colorPrimaryHover};
    }
    &:focus-within:not([data-readonly='true']) {
      border-color: ${token.colorPrimary};
      box-shadow: 0 0 0 2px color-mix(in srgb, ${token.colorPrimary} 14%, transparent);
    }
    &[data-invalid='true'] {
      border-color: ${token.colorError};
    }
    &[data-readonly='true'] {
      background: ${token.colorFillAlter};
    }
    .ant-input-affix-wrapper,
    .ant-input {
      flex: 1;
      min-width: 0;
      height: 34px;
      border: 0 !important;
      box-shadow: none !important;
      background: transparent !important;
      font-variant-numeric: tabular-nums;
    }
    .ant-input-affix-wrapper {
      padding-inline: 8px 6px;
    }
    .ant-input-affix-wrapper > input.ant-input {
      height: auto;
      padding: 0;
    }
  `,
  moneyPrefix: css`
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    min-width: 32px;
    padding-inline: 6px;
    border-right: 1px solid ${token.colorBorder};
    background: ${token.colorFillAlter};
    color: ${token.colorTextSecondary};
    font-size: 13px;
    font-weight: 500;
    user-select: none;
  `,
  itemSubtotal: css`
    padding-right: 8px;
    text-align: right;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 600;
    color: ${token.colorText};
    font-variant-numeric: tabular-nums;
  `,
  itemSubtotalEmpty: css`
    color: ${token.colorTextSecondary};
    font-weight: 400;
    font-size: 12px;
  `,
  itemSubtotalError: css`
    color: ${token.colorError};
    font-weight: 500;
    font-size: 12px;
  `,
  removeBtn: css`
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    margin-inline: auto;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: ${token.colorTextSecondary};
    cursor: pointer;
    transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    &:hover {
      background: color-mix(in srgb, ${token.colorError} 10%, ${token.colorBgContainer});
      border-color: color-mix(in srgb, ${token.colorError} 24%, transparent);
      color: ${token.colorError};
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
  `,
  itemsFoot: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px 16px;
    flex-wrap: wrap;
    padding: 12px 20px;
    border-top: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorFillAlter};
    font-size: 13px;
    @media (max-width: 800px) {
      padding: 12px 16px;
    }
  `,
  itemsFootLeft: css`
    display: flex;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
  `,
  inlineAddBtn: css`
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 28px;
    padding: 2px 0;
    border: 0;
    background: transparent;
    color: ${token.colorPrimary};
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    &:hover {
      text-decoration: underline;
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
      border-radius: 4px;
    }
  `,
  itemsFootMeta: css`
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: ${token.colorTextSecondary};
    font-size: 12px;
  `,
  itemsFootTotal: css`
    display: flex;
    align-items: baseline;
    gap: 10px;
    > span {
      color: ${token.colorTextSecondary};
      font-size: 12px;
      font-weight: 500;
    }
    > output {
      font-size: 18px;
      line-height: 24px;
      font-weight: 600;
      letter-spacing: -0.02em;
      color: ${token.colorText};
      font-variant-numeric: tabular-nums;
    }
  `,
  itemsFootTotalEmpty: css`
    && {
      color: ${token.colorTextSecondary};
      font-size: 14px;
      font-weight: 500;
      letter-spacing: 0;
    }
  `,

  // ── 卡片 3：付款安排 ──
  paymentBody: css`
    display: grid;
    gap: 16px;
    min-width: 0;
  `,
  choiceGroup: css`
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
    > legend {
      padding: 0;
      margin-bottom: 8px;
      font-size: 13px;
      line-height: 20px;
      font-weight: 500;
      color: ${token.colorText};
    }
  `,
  choiceGrid: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  choiceCard: css`
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 11px 14px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorBgContainer};
    cursor: pointer;
    min-width: 0;
    transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
    &:hover {
      border-color: color-mix(in srgb, ${token.colorPrimary} 42%, ${token.colorBorder});
      background: color-mix(in srgb, ${token.colorPrimary} 2.5%, ${token.colorBgContainer});
    }
    > input[type='radio'] {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }
    &:has(input:focus-visible) {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
  `,
  choiceCardChecked: css`
    && {
      border-color: ${token.colorPrimary};
      background: color-mix(in srgb, ${token.colorPrimary} 6%, ${token.colorBgContainer});
      box-shadow: inset 0 0 0 1px ${token.colorPrimary};
    }
  `,
  choiceRadio: css`
    flex: none;
    width: 16px;
    height: 16px;
    margin-top: 2px;
    border-radius: 50%;
    border: 1.5px solid color-mix(in srgb, ${token.colorTextSecondary} 55%, ${token.colorBorder});
    background: transparent;
    display: grid;
    place-items: center;
    transition: border-color 0.15s ease, background-color 0.15s ease;
    &::after {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: ${token.colorBgContainer};
      transform: scale(0);
      transition: transform 0.14s ease;
    }
  `,
  choiceRadioChecked: css`
    && {
      border-color: ${token.colorPrimary};
      background: ${token.colorPrimary};
    }
    &&::after {
      transform: scale(1);
    }
  `,
  choiceCopy: css`
    display: grid;
    gap: 2px;
    min-width: 0;
    strong {
      font-size: 13px;
      line-height: 1.35;
      font-weight: 600;
      color: ${token.colorText};
    }
    small {
      margin: 0;
      font-size: 12px;
      line-height: 1.45;
      color: ${token.colorTextSecondary};
    }
  `,
  choiceTitleChecked: css`
    && {
      color: ${token.colorPrimary};
    }
  `,
  subcard: css`
    display: grid;
    gap: 14px;
    min-width: 0;
    padding: 16px 18px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    @media (max-width: 800px) {
      padding: 14px;
    }
  `,
  subhead: css`
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px 14px;
    flex-wrap: wrap;
    h4 {
      margin: 0;
      font-size: 14px;
      line-height: 1.35;
      font-weight: 600;
      color: ${token.colorText};
    }
    p {
      margin: 2px 0 0;
      color: ${token.colorTextSecondary};
      font-size: 12px;
      line-height: 1.45;
    }
  `,
  companyHead: css`
    align-items: center;
    padding-bottom: 12px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
  `,
  softBadge: css`
    display: inline-block;
    padding: 2px 8px;
    border-radius: 5px;
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    white-space: nowrap;
    background: color-mix(in srgb, ${token.colorPrimary} 8%, ${token.colorBgContainer});
    color: ${token.colorPrimary};
  `,
  empGrid: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px 16px;
    min-width: 0;
    @media (max-width: 960px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  readout: css`
    display: flex;
    align-items: baseline;
    gap: 10px;
    padding: 7px 14px;
    border-radius: 8px;
    border: 1px solid color-mix(in srgb, ${token.colorPrimary} 22%, ${token.colorBorder});
    background: color-mix(in srgb, ${token.colorPrimary} 5%, ${token.colorBgContainer});
    flex: none;
    @media (max-width: 800px) {
      width: 100%;
      justify-content: space-between;
    }
  `,
  readoutLabel: css`
    font-size: 12px;
    color: ${token.colorTextSecondary};
    white-space: nowrap;
  `,
  readoutValue: css`
    font-size: 16px;
    line-height: 1.25;
    font-weight: 600;
    color: ${token.colorPrimary};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  `,
  readoutValueEmpty: css`
    && {
      color: ${token.colorTextSecondary};
      font-size: 13px;
      font-weight: 500;
    }
  `,
  depositBox: css`
    display: grid;
    grid-template-columns: minmax(200px, 1.2fr) auto minmax(160px, 1fr) auto minmax(150px, 0.9fr);
    gap: 12px;
    align-items: start;
    padding: 14px 16px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorBgContainer};
    @media (max-width: 1100px) {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      > :first-child {
        grid-column: 1 / -1;
      }
    }
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
      padding: 12px;
    }
  `,
  depositOp: css`
    margin-top: 28px;
    color: ${token.colorTextSecondary};
    font-size: 15px;
    font-weight: 600;
    text-align: center;
    user-select: none;
    @media (max-width: 1100px) {
      display: none;
    }
  `,
  calcPill: css`
    display: grid;
    gap: 4px;
    margin-top: 2px;
    padding: 10px 12px;
    border-radius: 8px;
    background: ${token.colorFillAlter};
    border: 1px solid ${token.colorBorderSecondary};
    min-width: 0;
    > span {
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
    > strong {
      font-size: 15px;
      line-height: 22px;
      font-weight: 600;
      color: ${token.colorText};
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
  `,
  calcPillTotal: css`
    background: color-mix(in srgb, ${token.colorPrimary} 5%, ${token.colorBgContainer});
    border-color: color-mix(in srgb, ${token.colorPrimary} 20%, ${token.colorBorderSecondary});
  `,
  checkCard: css`
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 11px 14px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 9px;
    background: ${token.colorBgContainer};
    cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease;
    &:hover {
      border-color: color-mix(in srgb, ${token.colorPrimary} 38%, ${token.colorBorder});
    }
    .ant-checkbox-wrapper {
      margin-top: 1px;
    }
  `,
  checkCardChecked: css`
    border-color: color-mix(in srgb, ${token.colorPrimary} 55%, ${token.colorBorder});
    background: color-mix(in srgb, ${token.colorPrimary} 4%, ${token.colorBgContainer});
  `,
  checkCopy: css`
    display: grid;
    gap: 2px;
    min-width: 0;
    strong {
      font-size: 13px;
      font-weight: 500;
      line-height: 1.4;
      color: ${token.colorText};
    }
    small {
      margin: 0;
      font-size: 12px;
      color: ${token.colorTextSecondary};
      line-height: 1.45;
    }
  `,
  splitCard: css`
    padding: 16px 18px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorFillAlter};
    display: grid;
    gap: 12px;
    min-width: 0;
  `,
  splitCardOk: css`
    background: color-mix(in srgb, ${token.colorPrimary} 3%, ${token.colorBgContainer});
    border-color: color-mix(in srgb, ${token.colorPrimary} 22%, ${token.colorBorderSecondary});
  `,
  splitCardError: css`
    background: color-mix(in srgb, ${token.colorError} 5%, ${token.colorBgContainer});
    border-color: color-mix(in srgb, ${token.colorError} 35%, ${token.colorBorderSecondary});
  `,
  splitMsg: css`
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px 16px;
    flex-wrap: wrap;
    font-size: 13px;
    line-height: 20px;
    strong {
      font-weight: 600;
      color: ${token.colorText};
      font-variant-numeric: tabular-nums;
    }
    span {
      color: ${token.colorTextSecondary};
      font-size: 12px;
    }
  `,
  splitMsgError: css`
    strong,
    span {
      color: ${token.colorError};
    }
  `,
  splitBar: css`
    display: flex;
    height: 6px;
    border-radius: 999px;
    background: ${token.colorBorderSecondary};
    overflow: hidden;
    gap: 2px;
    > span {
      height: 100%;
      min-width: 0;
      transition: width 0.2s ease;
    }
  `,
  splitBarEmp: css`
    background: ${token.colorSuccess};
  `,
  splitBarComp: css`
    background: ${token.colorPrimary};
  `,
  splitMetrics: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px 16px;
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  splitMetric: css`
    display: grid;
    gap: 3px;
    min-width: 0;
    > span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
    > strong {
      font-size: 18px;
      line-height: 1.25;
      font-weight: 600;
      letter-spacing: -0.02em;
      color: ${token.colorText};
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    > small {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
  `,
  dot: css`
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
  `,
  dotEmp: css`
    background: ${token.colorSuccess};
  `,
  dotComp: css`
    background: ${token.colorPrimary};
  `,
  inlineErr: css`
    color: ${token.colorError};
    font-weight: 500;
  `,

  // ── 关联订单选择弹窗（二级弹窗） ──
  pickerBody: css`
    && {
      flex: 1;
      min-height: 0;
      padding: 0 !important;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: ${token.colorBgContainer};
    }
  `,
  pickerBar: css`
    flex: none;
    padding: 14px 24px 12px;
    background: ${token.colorFillAlter};
    border-bottom: 1px solid ${token.colorBorderSecondary};
    display: grid;
    gap: 10px;
    @media (max-width: 800px) {
      padding: 12px 16px;
    }
  `,
  pickerFilters: css`
    display: grid;
    grid-template-columns:
      minmax(220px, 2fr) minmax(115px, 0.9fr) minmax(115px, 0.9fr)
      minmax(105px, 0.8fr) auto;
    gap: 12px;
    align-items: end;
    @media (max-width: 960px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      > :first-child {
        grid-column: 1 / -1;
      }
    }
    @media (max-width: 800px) {
      gap: 10px;
    }
  `,
  pickerMeta: css`
    font-size: 12px;
    line-height: 18px;
    color: ${token.colorTextSecondary};
    font-variant-numeric: tabular-nums;
  `,
  pickerResults: css`
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    background: ${token.colorBgContainer};
    .ant-pro-table,
    .ant-table-wrapper {
      display: flex;
      flex-direction: column;
      flex: 1;
    }
    .ant-spin-nested-loading,
    .ant-spin-container {
      display: flex;
      flex-direction: column;
      flex: 1;
    }
    .ant-table {
      border-radius: 0;
    }
    .ant-table-thead > tr > th {
      padding: 11px 14px !important;
      font-size: 12px;
      font-weight: 500;
      border-top: 0;
    }
    .ant-table-tbody > tr > td {
      padding: 12px 14px !important;
    }
    .ant-table-tbody > tr.po-picker-row-selected > td {
      background: color-mix(in srgb, ${token.colorPrimary} 7%, ${token.colorBgContainer}) !important;
    }
    .ant-table-tbody > tr.po-picker-row-selected > td:first-child {
      box-shadow: inset 3px 0 0 ${token.colorPrimary};
    }
    .ant-table-tbody > tr:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: -2px;
    }
    .ant-table-pagination.ant-pagination {
      margin: auto 0 0 !important;
      padding: 12px 24px;
      border-top: 1px solid ${token.colorBorderSecondary};
      background: ${token.colorFillAlter};
      @media (max-width: 800px) {
        padding: 10px 16px;
      }
    }
  `,
  pickerEmpty: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 56px 24px;
    text-align: center;
    strong {
      font-size: 15px;
      font-weight: 600;
      color: ${token.colorText};
    }
    span {
      font-size: 13px;
      color: ${token.colorTextSecondary};
      max-width: 440px;
      margin-bottom: 6px;
    }
  `,
  pickerSelectedText: css`
    margin-right: auto;
    font-size: 13px;
    color: ${token.colorTextSecondary};
    min-width: 0;
    overflow-wrap: anywhere;
    font-variant-numeric: tabular-nums;
    text-align: left;
    strong {
      color: ${token.colorText};
      font-weight: 600;
    }
    @media (max-width: 800px) {
      flex-basis: 100%;
      margin-right: 0;
      padding-bottom: 6px;
      border-bottom: 1px solid ${token.colorBorderSecondary};
      font-size: 12px;
    }
  `,

  // ── 共享采购审批弹窗（业务审批 & 变更审批） ──
  reviewCardHeadBar: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    flex-wrap: wrap;
    padding: 12px 18px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorFillAlter};
    @media (max-width: 800px) {
      padding: 11px 14px;
    }
  `,
  reviewDocMeta: css`
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
  `,
  reviewSupplierName: css`
    font-size: 13px;
    font-weight: 600;
    color: ${token.colorText};
  `,
  reviewChips: css`
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    min-width: 0;
  `,
  reviewChip: css`
    display: inline-flex;
    align-items: baseline;
    gap: 5px;
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorBgContainer};
    font-size: 12px;
    line-height: 18px;
    white-space: nowrap;
    > span {
      color: ${token.colorTextSecondary};
    }
    > strong {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: ${token.colorText};
    }
  `,
  reviewSummaryBody: css`
    display: grid;
    gap: 12px;
    padding: 14px 18px 16px;
    @media (max-width: 800px) {
      padding: 12px 14px 14px;
    }
  `,
  reviewAmountGrid: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px 14px;
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
      gap: 10px;
    }
  `,
  reviewMetric: css`
    display: grid;
    gap: 3px;
    min-width: 0;
    align-content: start;
    padding: 11px 13px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 9px;
    background: ${token.colorFillAlter};
    > span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
    > strong {
      font-size: 18px;
      line-height: 24px;
      font-weight: 600;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      color: ${token.colorText};
      overflow-wrap: anywhere;
    }
    > small {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
      overflow-wrap: anywhere;
    }
  `,
  reviewDotEmp: css`
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
    background: ${token.colorSuccess};
  `,
  reviewDotComp: css`
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
    background: ${token.colorPrimary};
  `,
  reviewStageBox: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px 14px;
    padding: 11px 14px;
    border: 1px solid color-mix(in srgb, ${token.colorPrimary} 20%, ${token.colorBorderSecondary});
    border-radius: 9px;
    background: color-mix(in srgb, ${token.colorPrimary} 3.5%, ${token.colorBgContainer});
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  reviewStageCol: css`
    display: grid;
    gap: 2px;
    min-width: 0;
    > span {
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
    > strong {
      font-size: 14px;
      line-height: 20px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: ${token.colorText};
    }
    > small {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
  `,
  reviewDiffBody: css`
    padding: 14px 18px 16px;
    @media (max-width: 800px) {
      padding: 12px 14px 14px;
    }
  `,
  reviewDiffGrid: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px 14px;
    @media (max-width: 800px) {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  reviewDiffItem: css`
    display: grid;
    gap: 4px;
    padding: 10px 12px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 9px;
    background: ${token.colorBgContainer};
    min-width: 0;
    > span {
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
  `,
  reviewDiffItemChanged: css`
    border-color: color-mix(in srgb, ${token.colorWarning} 42%, ${token.colorBorderSecondary});
    background: color-mix(in srgb, ${token.colorWarning} 5%, ${token.colorBgContainer});
  `,
  reviewDiffVals: css`
    display: flex;
    align-items: baseline;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 13px;
    line-height: 20px;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  `,
  reviewDiffBefore: css`
    color: ${token.colorTextSecondary};
    text-decoration: line-through;
    font-size: 12px;
  `,
  reviewDiffUnchanged: css`
    color: ${token.colorTextSecondary};
    font-size: 12px;
  `,
  reviewDiffArrow: css`
    color: ${token.colorTextSecondary};
    font-size: 12px;
  `,
  reviewDiffAfter: css`
    color: ${token.colorWarningText};
    font-weight: 600;
  `,
  reviewItemsTable: css`
    .ant-table-thead > tr > th {
      padding: 10px 16px !important;
      font-size: 12px;
      font-weight: 500;
      border-top: 0;
    }
    .ant-table-tbody > tr > td {
      padding: 11px 16px !important;
      font-size: 13px;
    }
  `,
}));
