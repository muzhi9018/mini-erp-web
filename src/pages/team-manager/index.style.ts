import type { ModalProps } from 'antd';
import { createStyles } from 'antd-style';

export const teamModalStyles: ModalProps['styles'] = {
  container: {
    padding: 0,
    maxHeight: 'calc(100dvh - 40px)',
    borderRadius: 12,
    overflow: 'hidden',
  },
  header: {
    margin: 0,
    padding: 'var(--team-modal-head) var(--team-modal-inline) 16px',
    paddingInlineEnd: 'calc(var(--team-modal-inline) + 42px)',
    borderBottom: '1px solid var(--ant-color-border-secondary)',
  },
  body: {
    padding: 'var(--team-modal-inline)',
    overflowY: 'auto',
    minHeight: 0,
    maxHeight: 'calc(100dvh - 220px)',
  },
  footer: {
    margin: 0,
    padding: '16px var(--team-modal-inline)',
    borderTop: '1px solid var(--ant-color-border-secondary)',
  },
};

export const useStyles = createStyles(({ token, css }) => ({
  workspace: css`
    min-width: 0;
    && .ant-pro-page-container .ant-pro-page-container-warp-page-header { padding: 22px 36px 18px; }
    .ant-page-header-content > :first-child { min-height: 63px; }
    .ant-pro-page-container-warp-page-header h1 { line-height: 38px; font-weight: 700; letter-spacing: -.025em; }
    h1:focus { outline: none; }
    .ant-pro-page-container-children-container > main { padding: 22px 36px 28px; }
    .ant-btn { font-size: 13px; padding-inline: 14px; box-shadow: none; }
    .ant-btn-primary { font-weight: 600; }
    .ant-btn:not(.ant-btn-primary) { font-weight: 400; }
    .ant-btn-default.ant-btn-dangerous { border-color: ${token.colorBorder}; color: ${token.colorErrorText}; }
    .ant-input, .ant-input-affix-wrapper, .ant-select { font-size: 13px; }
    .ant-input, .ant-input-affix-wrapper { min-height: 36px; padding: 7px 11px; line-height: 20px; }
    .ant-input-affix-wrapper .ant-input { padding: 0; min-height: 0; }
    .ant-input-suffix { color: ${token.colorTextSecondary}; font-size: 12px; }
    .ant-input[readonly], .ant-input-disabled { background: ${token.colorFillAlter}; color: ${token.colorTextSecondary}; }
    @media(max-width: 800px) {
      && .ant-pro-page-container .ant-pro-page-container-warp-page-header { padding-inline: 16px; }
      .ant-page-header-content > :first-child { min-height: 59px; gap: 16px; }
      .ant-pro-page-container-warp-page-header h1 { font-size: 26px; line-height: 34px; }
      .ant-pro-page-container-children-container > main { padding: 16px 16px 24px; }
    }
  `,
  pageSubtitle: css`display: block; margin-top: 1px; font-size: 13px; line-height: 20px;`,
  panel: css`
    min-width: 0; overflow: hidden; border: 1px solid ${token.colorBorderSecondary}; border-radius: 12px; background: ${token.colorBgContainer};
    > header { padding: 22px 24px 0; }
    h2 { font-size: 19px; font-weight: 700; letter-spacing: -.01em; }
    header p { margin-top: 6px; font-size: 12px; color: ${token.colorTextSecondary}; }
    @media(max-width: 800px) { > header { padding: 20px 16px 0; } }
  `,
  listTitle: css`
    padding: 18px 22px; display: flex; align-items: center; justify-content: space-between; gap: 16px;
    h2 { font-size: 16px; font-weight: 700; }
    > span { color: ${token.colorTextSecondary}; font-size: 12px; }
    @media(max-width: 800px) { padding: 16px; align-items: flex-start; flex-wrap: wrap; gap: 6px; }
  `,
  padded: css`padding: 22px 24px; @media(max-width: 800px) { padding: 20px 16px; }`,
  filters: css`
    display: flex; align-items: flex-end; flex-wrap: wrap; gap: 16px; padding: 20px 22px;
    .ant-form-item { flex: 1; min-width: 136px; margin: 0; max-width: 240px; }
    .ant-form-item:first-child { flex: 1.6; min-width: 220px; max-width: 340px; }
    .ant-form-item-label { padding-bottom: 5px; font-size: 12px; line-height: 18.6px; }
    .ant-form-item-label > label { font-size: 12px; line-height: 18.6px; color: ${token.colorTextSecondary}; }
    @media(max-width: 1100px) { .ant-form-item { max-width: none; } }
    @media(max-width: 800px) {
      padding: 16px; gap: 12px;
      .ant-form-item { min-width: calc(50% - 8px); max-width: none; }
      .ant-form-item:first-child { flex-basis: 100%; }
    }
  `,
  table: css`
    &&& .ant-table, &&& .ant-table-container, &&& .ant-table-content, &&& table { border-radius: 0; }
    && .ant-table td [data-team-rate] { font-size: 15px; font-weight: 550; }
    && .ant-table { font-size: 13px; line-height: 1.55; }
    && .ant-table-thead > tr > th { padding: 12px 16px; font-size: 12px; font-weight: 500; color: ${token.colorTextSecondary}; background: ${token.colorFillAlter}; border-block: 1px solid ${token.colorBorderSecondary}; white-space: nowrap; }
    && .ant-table-thead > tr > th::before { display: none; }
    &&& .ant-table-thead > tr:first-child > th { border-radius: 0; }
    && .ant-table-tbody > tr > td { padding: 17px 16px; white-space: nowrap; }
    && .ant-table-tbody > tr:last-child > td { border-bottom: 0; }
    .ant-btn-link { padding: 0; height: 30px; min-height: 30px; font-size: 13px; font-weight: 400; }
    .ant-btn-link:hover { text-decoration: underline; }
  `,
  muted: css`color: ${token.colorTextSecondary}; font-size: 12px;`,
  warning: css`color: ${token.colorWarningText};`,
  identity: css`display: flex; align-items: center; gap: 10px; small { display: block; color: ${token.colorTextSecondary}; font-size: 12px; line-height: 18px; font-weight: 400; }`,
  nameLink: css`&&& { color: ${token.colorText}; font-weight: 600; padding: 0; }`,
  avatar: css`display: grid; place-items: center; flex-shrink: 0; width: 34px; height: 34px; border-radius: 10px; background: ${token.colorPrimaryBg}; color: ${token.colorPrimaryText}; font-size: 12px; font-weight: 600;`,
  inlineIdentity: css`display: inline-flex; align-items: baseline; flex-wrap: wrap; gap: 4px; small { font-size: 12px; color: ${token.colorTextSecondary}; font-weight: 400; }`,
  status: css`
    display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 5px; font-size: 12px; line-height: 20px; font-weight: 500; white-space: nowrap; vertical-align: middle;
    color: ${token.colorTextSecondary}; background: ${token.colorFillAlter};
    &[data-enabled='true'] { color: ${token.colorSuccessText}; background: color-mix(in srgb, ${token.colorSuccessText} 9%, ${token.colorBgContainer}); }
  `,
  number: css`font-variant-numeric: tabular-nums; white-space: nowrap; font-size: inherit; font-weight: inherit; small { color: ${token.colorTextSecondary}; font-size: 12px; font-weight: 400; margin-left: 2px; }`,
  largeRate: css`font-size: 24px; font-weight: 600;`,
  pager: css`
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 22px; border-top: 1px solid ${token.colorBorderSecondary}; color: ${token.colorTextSecondary}; font-size: 12px;
    @media(max-width: 800px) { padding: 12px 16px; }
  `,
  form: css`
    width: 100%; min-width: 0;
    .ant-form-item-label { padding-bottom: 5px; font-size: 13px; line-height: 20.15px; }
    .ant-form-item-label > label::after { display: none; }
    .ant-form-item-label > label { height: auto; font-size: 13px; font-weight: 550; line-height: 20px; }
    .ant-form-item-label > label.ant-form-item-required::before { order: 1; margin: 0 0 0 4px; color: inherit; }
    .ant-form-item { margin-bottom: 0; }
    .ant-form-item-extra { min-height: 0; font-size: 12px; padding-top: 5px; line-height: 1.6; }
  `,
  formPanels: css`
    display: grid; gap: 16px; min-width: 0; max-width: 1120px; margin-inline: auto;
    > section { padding: 22px 24px 24px; }
    > section > header { padding: 0; margin-bottom: 24px; }
    > section > div { padding: 0; }
    @media(max-width: 800px) { > section { padding: 20px 16px; } }
  `,
  formGrid: css`display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 24px; > .col-span-full { margin-top: -2px; } @media(max-width:800px) { grid-template-columns: minmax(0,1fr); gap: 20px; > .col-span-full { margin-top: 2px; } }`,
  staticField: css`display: flex; justify-content: space-between; min-height: 36px; padding: 7px 11px; background: ${token.colorFillAlter}; border: 1px solid ${token.colorBorder}; border-radius: 8px; font-size: 13px; line-height: 20px; small { font-size: 12px; color: ${token.colorTextSecondary}; }`,
  allocation: css`padding: 22px; border-radius: 8px; background: color-mix(in srgb, ${token.colorPrimaryText} 7%, ${token.colorBgContainer}); border: 1px solid ${token.colorPrimaryBorder}; @media(max-width:800px) { padding: 16px; }`,
  selection: css`
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px 20px; padding: 10px 14px; min-height: 58px; border: 1px solid ${token.colorBorder}; border-radius: 8px; overflow-wrap: anywhere;
    .ant-btn-link { height: 30px; min-height: 30px; padding: 0; font-size: 13px; }
  `,
  changeNote: css`padding: 12px 16px; border-left: 3px solid ${token.colorWarningText}; background: color-mix(in srgb, ${token.colorWarningText} 7%, ${token.colorBgContainer}); font-size: 13px; p { margin-top: 6px; color: ${token.colorTextSecondary}; }`,
  facts: css`
    display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 22px 32px; padding: 24px;
    dt { color: ${token.colorTextSecondary}; font-size: 12px; margin-bottom: 7px; }
    dd { overflow-wrap: anywhere; white-space: pre-wrap; }
    @media(max-width: 800px) { grid-template-columns: minmax(0,1fr); padding: 20px 16px; gap: 18px; }
  `,
  basicFacts: css`&& { grid-template-columns: repeat(4,minmax(0,1fr)); } @media(max-width:1100px) { && { grid-template-columns: repeat(2,minmax(0,1fr)); } } @media(max-width:800px) { && { grid-template-columns: minmax(0,1fr); } }`,
  details: css`display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 16px; min-width: 0; @media(max-width:1100px) { grid-template-columns: minmax(0,1fr); }`,
  savebar: css`
    position: sticky; bottom: 0; z-index: 2; display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 16px 24px; margin: 24px -36px -28px; border-top: 1px solid ${token.colorBorderSecondary}; background: ${token.colorBgContainer};
    @media(max-width:800px) { margin: 20px -16px -24px; padding: 12px 16px; align-items: flex-start; > span { max-width: 120px; } > div { flex-wrap: nowrap; } }
  `,
  modal: css`
    --team-modal-inline: 24px; --team-modal-head: 20px;
    && { max-width: calc(100vw - 32px); }
    .ant-modal-title { font-size: 19px; line-height: 1.55; }
    .ant-btn { min-height: 36px; font-size: 13px; padding-inline: 14px; box-shadow: none; }
    .ant-btn-primary { font-weight: 600; }
    .ant-modal-close { top: 18px; inset-inline-end: 20px; width: 30px; height: 30px; }
    @media(max-width:800px) { --team-modal-inline: 16px; --team-modal-head: 16px; }
  `,
  crumbs: css`
    font-size: 12px; line-height: 20px;
    ol { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; list-style: none; margin: 0; padding: 0; }
    li { display: inline-flex; align-items: center; gap: 8px; color: ${token.colorTextSecondary}; }
    li + li::before { content: ''; width: 5px; height: 5px; border-top: 1px solid currentColor; border-right: 1px solid currentColor; transform: rotate(45deg); margin-right: 2px; }
    [aria-current] { font-weight: 600; color: ${token.colorText}; }
    button { position: relative; border: 0; background: transparent; padding: 0; color: ${token.colorPrimaryText}; cursor: pointer; }
    button::after { content: ''; position: absolute; inset: -8px 0; }
    button:hover { text-decoration: underline; }
    button:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 3px; }
  `,
  empty: css`min-height: 280px; padding: 64px 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; > span { font-size: 32px; color: ${token.colorTextSecondary}; } h2 { font-size: 17px; } p { max-width: 420px; font-size: 13px; color: ${token.colorTextSecondary}; }`,
  logs: css`list-style: none; margin: 0; padding: 8px 24px 20px; li { padding: 16px 0; border-bottom: 1px solid ${token.colorBorderSecondary}; font-size: 13px; } li:last-child { border: 0; } p { overflow-wrap: anywhere; color: ${token.colorTextSecondary}; } strong { color: ${token.colorText}; font-weight: 550; } @media(max-width:800px) { padding: 4px 16px 16px; }`,
  picker: css`
    display: grid; gap: 8px; margin-top: 18px;
    > button { display: flex; align-items: center; justify-content: space-between; gap: 14px; height: auto; min-height: 66px; padding: 12px 14px; border: 1px solid ${token.colorBorder}; border-radius: 8px; text-align: left; white-space: normal; background: ${token.colorBgContainer}; font-size: 13px; }
    > button strong, > button small { display: block; overflow-wrap: anywhere; }
    > button small { color: ${token.colorTextSecondary}; font-size: 12px; }
    > button > span:last-child { white-space: nowrap; color: ${token.colorPrimaryText}; font-size: 12px; }
    > button:hover:not(:disabled) { border-color: ${token.colorPrimaryText}; background: ${token.colorPrimaryBg}; }
  `,
}));
