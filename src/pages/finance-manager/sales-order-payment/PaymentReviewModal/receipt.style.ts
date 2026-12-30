import { createStyles } from 'antd-style';

// 全局弹窗用内联样式设置间距，通过语义插槽仅覆盖收款审核与明细弹窗。
export const receiptModalStyles = {
  container: { maxHeight: 'var(--receipt-height)', borderRadius: 14 },
  header: {
    padding: 'var(--receipt-header)',
    paddingInlineEnd: 'var(--receipt-side)',
    borderRadius: 0,
    background: 'var(--ant-color-bg-container)',
    flexShrink: 0,
  },
  body: {
    padding: 'var(--receipt-body)',
    background: 'var(--ant-color-bg-layout)',
  },
  footer: {
    padding: 'var(--receipt-footer)',
    flexShrink: 0,
    background: 'var(--ant-color-bg-container)',
  },
};

export const useReceiptStyles = createStyles(({ css }) => ({
  modal: css`
    --receipt-height:min(880px, calc(100dvh - 40px));
    --receipt-header:15px 22px;
    --receipt-side:22px;
    --receipt-body:16px 22px 20px;
    --receipt-footer:13px 22px;
    && {max-width:calc(100vw - 32px);padding:0;margin:auto;}
    && .ant-modal-container {font-size:13px;line-height:20px;}
    && .ant-modal-title {padding-inline-end:46px;font-size:16px;line-height:24px;font-weight:600;letter-spacing:-.01em;}
    && .ant-modal-close {top:16px;inset-inline-end:23px;width:34px;height:34px;font-size:20px;color:var(--ant-color-text-secondary);}
    && .ant-modal-close-x {font:inherit;font-weight:400;}
    && .ant-modal-footer {display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:10px;}
    && .ant-modal-footer .ant-btn {margin:0;min-height:36px;height:auto;padding:7px 14px;line-height:20px;white-space:normal;}
    .note-box > p.muted {color:var(--ant-color-text-secondary); }
    .card.hero {--tone:var(--ant-color-error);border-top:3px solid var(--tone);}
    .hero.is-effective {--tone:var(--ant-color-success);}
    .hero.is-pending {--tone:var(--ant-color-warning);}
    .badge {padding:2px 8px;border-radius:5px;font-size:12px;font-weight:500;letter-spacing:.01em;color:var(--tone);background:color-mix(in srgb,var(--tone) 9%,var(--ant-color-bg-container));}
    .proof-stage img,.proof-stage iframe {display:block;margin:auto;max-height:320px;border-radius:8px;background:var(--ant-color-bg-container);border:1px solid var(--ant-color-border-secondary);}
    .proof-stage iframe {width:100%;height:320px;}
    .proof-stage img {max-width:100%;}
    .proof-stage > a {overflow-wrap:anywhere;}
    .proof-name svg {flex:none;}
    .proof-name a {color:inherit;}
    .proof-name a:hover {text-decoration:underline;}
    .card-body > *, .proof-list, .proof-item, .proof-stage, .account-head > strong {min-width:0;overflow-wrap:anywhere;}
    .edits {overflow:auto;}
    .edits table {width:100%;min-width:680px;text-align:left;border-collapse:collapse;}
    .edits th {background:var(--ant-color-fill-alter);font-size:12px;padding:10px 16px;}
    .edits td {vertical-align:top;padding:11px 16px;border-top:1px solid var(--ant-color-border-secondary);}
    .edits td.mono {white-space:nowrap;}
    .edits td:last-child {overflow-wrap:anywhere;min-width:210px;}
    .edits.has-top-border {border-top:1px solid var(--ant-color-border-secondary);}
    .head-sub { font-weight:400;letter-spacing:normal; margin:3px 0 0; color:var(--ant-color-text-secondary); font-size:12px; line-height:1.5; }
    .pill { display:inline-flex; align-items:center; padding:1px 8px; border-radius:999px; background:var(--ant-color-fill-alter); border:1px solid var(--ant-color-border-secondary); color:var(--ant-color-text-secondary); font-size:12px; font-weight:500; font-variant-numeric:tabular-nums; white-space:nowrap; }
    .layout { line-height:20px; display:grid; gap:14px; min-width:0; }
    .card { border:1px solid var(--ant-color-border-secondary); border-radius:12px; background:var(--ant-color-bg-container); min-width:0; overflow:hidden; }
    .card-head { display:flex; align-items:center; justify-content:space-between; gap:10px 14px; flex-wrap:wrap; padding:12px 18px; border-bottom:1px solid var(--ant-color-border-secondary); }
    .card-head-actions { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .card-title { min-width:0; }
    .card-title h3 { margin:0; font-size:14px; line-height:1.35; font-weight:600; color:var(--ant-color-text); }
    .card-title p { margin:2px 0 0; font-size:12px; line-height:1.45; color:var(--ant-color-text-secondary); }
    .card-body { padding:16px 18px; display:grid; gap:14px; min-width:0; }
    .hero-head { display:flex; align-items:center; justify-content:space-between; gap:8px 12px; flex-wrap:wrap; padding:11px 18px; border-bottom:1px solid var(--ant-color-border-secondary); background:var(--ant-color-fill-alter); }
    .hero-tags { display:flex; align-items:center; gap:8px; flex-wrap:wrap; min-width:0; }
    .chips { display:flex; align-items:center; gap:6px; flex-wrap:wrap; min-width:0; }
    .chip { display:inline-flex; align-items:baseline; gap:5px; padding:2px 9px; border-radius:6px; border:1px solid var(--ant-color-border-secondary); background:var(--ant-color-bg-container); font-size:12px; line-height:1.45; max-width:100%; }
    .chip > span { color:var(--ant-color-text-secondary); flex:none; }
    .chip > strong { color:var(--ant-color-text); font-weight:600; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
    .hero-body { display:flex; align-items:center; justify-content:space-between; gap:16px 24px; flex-wrap:wrap; padding:16px 20px; }
    .amount { max-width:100%; display:grid; gap:3px; min-width:0; }
    .amount > span { font-size:12px; color:var(--ant-color-text-secondary); }
    .amount > strong { font-size:24px; line-height:28px; font-weight:600; letter-spacing:-.02em; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; color:var(--ant-color-text); }
    .hero.is-effective .amount > strong { color:var(--ant-color-success); }
    .hero.is-rejected .amount > strong,
    .hero.is-voided .amount > strong { color:var(--ant-color-text-secondary); }
    .amount > small { margin:2px 0 0; font-size:12px; color:var(--ant-color-text-secondary); }
    .order-box { max-width:100%;overflow-wrap:anywhere; display:grid; gap:6px; min-width:230px; padding:11px 14px; border:1px solid var(--ant-color-border-secondary); border-radius:10px; background:var(--ant-color-fill-alter); flex:none; }
    .order-row { display:flex; align-items:baseline; justify-content:space-between; gap:16px; font-size:12px; }
    .order-row > span { color:var(--ant-color-text-secondary); white-space:nowrap; }
    .order-row > strong { font-size:13px; font-weight:600; font-variant-numeric:tabular-nums; color:var(--ant-color-text); text-align:right; }
    .order-row > strong.is-ok { color:var(--ant-color-success); }
    .order-row > strong.is-warn { color:var(--ant-color-warning); }
    .meter { display:block; width:100%; height:4px; border-radius:999px; background:var(--ant-color-border-secondary); overflow:hidden; }
    .meter > i { display:block; height:100%; border-radius:999px; background:var(--ant-color-primary); }
    .meter.is-ok > i { background:var(--ant-color-success); }
    .account-box { padding:14px 16px; border:1px solid color-mix(in srgb,var(--ant-color-primary) 20%,var(--ant-color-border-secondary)); border-radius:10px; background:color-mix(in srgb,var(--ant-color-primary) 3%,var(--ant-color-fill-alter)); display:grid; gap:12px; min-width:0; }
    .account-head { display:flex; align-items:baseline; justify-content:space-between; gap:8px 16px; flex-wrap:wrap; }
    .account-head > span { font-size:12px; font-weight:600; color:var(--ant-color-primary); }
    .account-head > strong { font-size:14px; font-weight:600; color:var(--ant-color-text); }
    .kv { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px 18px; margin:0; }
    .kv.is-account { grid-template-columns:minmax(0,1.15fr) minmax(0,1.2fr) minmax(0,1.15fr) minmax(0,.7fr); }
    .kv.is-refund { grid-template-columns:repeat(3,minmax(0,1fr)); }
    .kv > div { display:grid; gap:3px; min-width:0; align-content:start; }
    .kv dt { margin:0; font-size:12px; color:var(--ant-color-text-secondary); }
    .kv dd { margin:0; font-size:13px; line-height:1.5; color:var(--ant-color-text); overflow-wrap:anywhere; white-space:normal; }
    .mono { font-family:var(--ant-font-family-code); font-variant-numeric:tabular-nums; }
    .acct-num { font-family:var(--ant-font-family-code); font-size:14px; font-weight:600; letter-spacing:.02em; font-variant-numeric:tabular-nums; }
    .note-box { display:grid; gap:4px; padding:10px 14px; border:1px solid var(--ant-color-border-secondary); border-radius:9px; background:var(--ant-color-fill-alter); }
    .note-box > span { font-size:12px; font-weight:500; color:var(--ant-color-text-secondary); }
    .note-box > p { margin:0; font-size:13px; line-height:1.55; color:var(--ant-color-text); white-space:pre-wrap; overflow-wrap:anywhere; }
    .refund-notice { padding:10px 14px; border:1px solid var(--ant-color-border-secondary); border-radius:9px; background:var(--ant-color-fill-alter); font-size:12px; line-height:1.55; color:var(--ant-color-text-secondary); }
    .proof-list { display:grid; gap:12px; }
    .proof-item { border:1px solid var(--ant-color-border-secondary); border-radius:10px; overflow:hidden; background:var(--ant-color-bg-container); }
    .proof-meta { display:flex; align-items:center; justify-content:space-between; gap:8px 12px; flex-wrap:wrap; padding:8px 14px; border-bottom:1px solid var(--ant-color-border-secondary); background:var(--ant-color-fill-alter); font-size:12px; color:var(--ant-color-text-secondary); }
    .proof-name { display:inline-flex; align-items:center; gap:6px; font-weight:500; color:var(--ant-color-text); overflow-wrap:anywhere; }
    .proof-stage { padding:14px; background:var(--ant-color-bg-layout); }
    .fold { border:1px solid var(--ant-color-border-secondary); border-radius:9px; background:var(--ant-color-fill-alter); padding:10px 14px; font-size:12px; color:var(--ant-color-text-secondary); }
    .fold summary { cursor:pointer; font-weight:500; color:var(--ant-color-text); }
    .fold-body { margin-top:12px; display:grid; gap:12px; }
    .timeline { list-style:none; margin:0; padding:0; display:grid; }
    .timeline > li { position:relative; display:grid; grid-template-columns:16px minmax(0,1fr); gap:10px; padding-bottom:12px; }
    .timeline > li:last-child { padding-bottom:0; }
    .timeline > li:not(:last-child)::before { content:""; position:absolute; left:7px; top:14px; bottom:0; width:1.5px; background:var(--ant-color-border-secondary); }
    .tl-dot { width:9px; height:9px; margin:5px 0 0 3.5px; border-radius:50%; background:var(--ant-color-border-secondary); box-shadow:0 0 0 3px var(--ant-color-bg-container); position:relative; z-index:1; }
    .timeline > li.is-latest .tl-dot { background:var(--ant-color-primary); box-shadow:0 0 0 3px color-mix(in srgb,var(--ant-color-primary) 16%,var(--ant-color-bg-container)); }
    .tl-text { margin:0; font-size:13px; line-height:1.55; color:var(--ant-color-text); white-space:pre-wrap; overflow-wrap:anywhere; }
    .empty-line { padding:10px 14px; border:1px dashed var(--ant-color-border-secondary); border-radius:9px; background:var(--ant-color-fill-alter); font-size:12px; color:var(--ant-color-text-secondary); }
    .decision { border-color:color-mix(in srgb,var(--ant-color-primary) 22%,var(--ant-color-border-secondary)); }
    .decision textarea { min-height:68px; }
    .footer-meta { line-height:20px; margin-right:auto; display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:12px; color:var(--ant-color-text-secondary); font-variant-numeric:tabular-nums; min-width:0; }
    .footer-meta strong { color:var(--ant-color-text); font-size:13px; font-weight:600; }
    .reject-btn { color:var(--ant-color-error); border-color:color-mix(in srgb,var(--ant-color-error) 38%,var(--ant-color-border-secondary)); background:color-mix(in srgb,var(--ant-color-error) 4%,var(--ant-color-bg-container)); font-weight:500; }
    .reject-btn:hover:not(:disabled) { background:color-mix(in srgb,var(--ant-color-error) 10%,var(--ant-color-bg-container)); border-color:color-mix(in srgb,var(--ant-color-error) 55%,var(--ant-color-border-secondary)); }
    @media(max-width:800px) {
      && {--receipt-height:calc(100dvh - 20px);--receipt-header:13px 16px;--receipt-side:16px;--receipt-body:14px 14px 18px;--receipt-footer:12px 16px;}
      && .ant-modal-close {top:14px;inset-inline-end:17px;}
      .hero-head { padding:10px 14px; }
      .hero-body { padding:14px 16px; gap:12px; }
      .order-box { width:100%; min-width:0; }
      .card-head { padding:11px 14px; }
      .card-body { padding:14px; gap:12px; }
      .kv,
      .kv.is-account { grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px 14px; }
      .footer-meta { flex-basis:100%; margin-right:0; padding-bottom:8px; border-bottom:1px solid var(--ant-color-border-secondary); }
    }
    @media(max-width:520px) {
      .kv,
      .kv.is-account,
      .kv.is-refund { grid-template-columns:minmax(0,1fr); }
    }
  `,
}));
