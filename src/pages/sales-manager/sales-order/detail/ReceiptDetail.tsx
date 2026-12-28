import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import { type TranslateFn, useI18n } from '@/hooks/useI18n';
import zh from '@/locales/zh-CN/order';
import { payoutRoleLabel } from '@/pages/finance-manager/payouts/shared';
import { centsText, toCents } from '@/pages/finance-manager/shared';
import { listOrderChanges } from '@/services/sales/salesOrder';
import { dateText } from '@/utils/date';
import {
  orderMoney,
  paymentCategoryKey,
  paymentMethodKey,
  type TextKey,
} from '../shared';

type Payment = Finance.SalesOrderPayment;

const statusKeys = {
  EFFECTIVE: 'paymentEffective',
  PENDING: 'paymentPending',
  REJECTED: 'paymentRejected',
  VOIDED: 'paymentVoided',
} as const;

function label(
  t: TranslateFn,
  key: TextKey,
  values?: Parameters<TranslateFn>[2],
) {
  return t(`order.${key}`, zh[key], values);
}

export function ReceiptTitle({
  payment,
  actionable,
}: {
  payment?: Payment;
  actionable: boolean;
}) {
  const t = useI18n();
  const subtitle =
    payment?.orderStatus === 'CANCELLED'
      ? payment.status === 'VOIDED'
        ? 'receiptCancelled'
        : 'cancelledNotice'
      : payment?.orderStatus === 'COMPLETED'
        ? 'receiptLocked'
        : actionable
          ? 'receiptCheckVersion'
          : payment?.status === 'EFFECTIVE'
            ? 'receiptEffective'
            : payment?.status === 'REJECTED'
              ? 'receiptRejected'
              : 'receiptReadonly';
  return (
    <>
      {label(t, actionable ? 'receiptReview' : 'paymentDetail')}
      {payment && (
        <div className="head-sub">
          {label(t, subtitle, { version: payment.version })}
        </div>
      )}
    </>
  );
}

export function ReceiptFooter({
  payment,
  actionable,
}: {
  payment: Payment;
  actionable: boolean;
}) {
  const t = useI18n();
  return (
    <div className="footer-meta">
      <strong>{orderMoney(payment.amount, payment.orderCurrency)}</strong>
      <span>·</span>
      <span>{payment.orderNumber}</span>
      <span>·</span>
      <span>
        {actionable ? (
          label(t, 'receiptReviewing', { version: payment.version })
        ) : (
          <>
            {label(t, statusKeys[payment.status])} · V{payment.version}
          </>
        )}
      </span>
    </div>
  );
}

function Card({
  title,
  hint,
  meta,
  children,
  className = '',
  table = false,
}: {
  title: string;
  hint?: string;
  meta?: string;
  children: ReactNode;
  className?: string;
  table?: boolean;
}) {
  return (
    <section className={`card ${className}`} aria-label={title}>
      <header className="card-head">
        <div className="card-title">
          <h3>{title}</h3>
          {hint && <p>{hint}</p>}
        </div>
        {meta && <span className="pill">{meta}</span>}
      </header>
      <div className={table ? 'edits' : 'card-body'}>{children}</div>
    </section>
  );
}

function Progress({
  order,
  payment,
}: {
  order: Sales.Order;
  payment: Payment;
}) {
  const t = useI18n();
  const due = order.receivableAmount ?? order.totalAmount + order.taxAmount;
  const amount = (value?: number | string) => orderMoney(value, order.currency);
  const row = (key: TextKey, value: string, tone?: string) => (
    <div className="order-row">
      <span>{label(t, key)}</span>
      <strong className={tone}>{value}</strong>
    </div>
  );
  if (order.status === 'CANCELLED' || payment.orderStatus === 'CANCELLED')
    return (
      <div className="order-box">
        {row('list.orderStatus', label(t, 'cancelled'))}
        {row('receiptOriginalDue', amount(due))}
        {row('receiptBeforeVoid', amount(order.confirmedBeforeCancel))}
      </div>
    );
  const dueCents = toCents(due);
  const paid = toCents(order.effectivePaymentAmount);
  const pending = payment.status === 'PENDING';
  const extra = pending ? toCents(payment.amount) : 0n;
  const diff =
    dueCents != null && paid != null && extra != null
      ? dueCents - paid - extra
      : null;
  const percent =
    dueCents == null || paid == null
      ? null
      : dueCents <= 0n
        ? 100
        : Math.min(100, Math.max(0, Number((paid * 100n) / dueCents)));
  return (
    <div className="order-box">
      {row('receivable', amount(due))}
      {row('receiptEffectiveNow', amount(order.effectivePaymentAmount))}
      {row(
        pending ? 'receiptIfApproved' : 'receiptProgress',
        diff === null
          ? '—'
          : diff > 0n
            ? label(t, 'receiptDue', { amount: amount(centsText(diff)) })
            : label(t, pending ? 'receiptWillSettle' : 'receiptSettled'),
        diff === null ? undefined : diff > 0n ? 'is-warn' : 'is-ok',
      )}
      {percent !== null && (
        <span
          className={percent === 100 ? 'meter is-ok' : 'meter'}
          aria-hidden="true"
        >
          <i style={{ width: `${percent}%` }} />
        </span>
      )}
    </div>
  );
}

function Account({
  order,
  payment: p,
}: {
  order: Sales.Order;
  payment: Payment;
}) {
  const t = useI18n();
  const field = (name: string, value?: string | null, style?: string) => (
    <div>
      <dt>{name}</dt>
      <dd className={style}>{value || '—'}</dd>
    </div>
  );
  return (
    <Card
      title={label(t, 'receiptInfo')}
      meta={label(
        t,
        p.source === 'FINANCE' ? 'paymentSourceFinance' : 'paymentSourceSales',
      )}
    >
      <div className="account-box">
        <div className="account-head">
          <span>{label(t, 'receiptAccount')}</span>
          <strong>{p.accountTitle || '—'}</strong>
        </div>
        <dl className="kv is-account">
          {field(label(t, 'receiptHolder'), p.accountName)}
          {field(label(t, 'receiptNumber'), p.accountNo, 'acct-num')}
          {field(
            label(t, 'receiptBank'),
            [p.bankName, p.branchName].filter(Boolean).join(' / '),
          )}
          {field(t('finance.bankCode', '银行代码'), p.bankCode, 'mono')}
        </dl>
      </div>
      <dl className="kv">
        {field(label(t, 'receiptActor'), p.recorderName)}
        {field(label(t, 'receiptPaidAt'), dateText(p.paidAt), 'mono')}
        {field(label(t, 'receiptCreated'), dateText(p.gmtCreate), 'mono')}
        {field(
          label(t, 'receiptMethod'),
          order.paymentMethod
            ? label(t, paymentMethodKey(order.paymentMethod))
            : '—',
        )}
      </dl>
      <div className="note-box">
        <span>{label(t, 'paymentRemark')}</span>
        <p className={p.remark ? '' : 'muted'}>
          {p.remark || label(t, 'receiptNoRemark')}
        </p>
      </div>
    </Card>
  );
}

function PreviousVoucher({ file }: { file: Finance.Attachment }) {
  const t = useI18n();
  const [failed, setFailed] = useState(false);
  const name = file.originalName || `${label(t, 'voucher')} #${file.id}`;
  const url = file.previewUrl;
  if (!url || !/^https?:\/\//i.test(url)) return <span>{name}</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {name}
      {!failed && file.contentType !== 'application/pdf' && (
        <img
          loading="lazy"
          src={url}
          alt={name}
          onError={() => setFailed(true)}
        />
      )}
    </a>
  );
}

const actions = {
  CREATE: 'historyCreate',
  UPDATE: 'historyUpdate',
  APPROVE: 'historyApprove',
  REJECT: 'historyReject',
  VOID: 'historyVoid',
  CANCEL: 'historyCancel',
  UPDATE_REMARK: 'maintainRemarks',
  REVISE: 'historyRevise',
} as const;

function Changes({
  entry,
  currency,
}: {
  entry: Sales.OrderChange;
  currency: string;
}) {
  const t = useI18n();
  const { beforePayment: before, afterPayment: after } = entry;
  if (!before || !after) return <>—</>;
  const fields: [TextKey, (p: Payment) => string | null | undefined][] = [
    ['paymentCategory', (p) => label(t, paymentCategoryKey(p.category))],
    ['paymentAmountWithCurrency', (p) => orderMoney(p.amount, currency)],
    [
      'account',
      (p) =>
        [
          p.accountTitle,
          p.accountName,
          p.accountNo,
          p.bankName,
          p.branchName,
          p.bankCode,
        ]
          .filter(Boolean)
          .join(' · '),
    ],
    ['paidAt', (p) => dateText(p.paidAt)],
    ['paymentRemark', (p) => p.remark],
    [
      'voucher',
      (p) =>
        p.attachments?.map((f) => f.originalName || `#${f.id}`).join(' · '),
    ],
  ];
  return (
    <>
      {fields.map(([key, read]) =>
        read(before) !== read(after) ? (
          <div key={key}>
            <strong>{label(t, key, { currency })}</strong> {read(before) || '—'}{' '}
            → {read(after) || '—'}
          </div>
        ) : null,
      )}
    </>
  );
}

export default function ReceiptDetail({
  order,
  payment: p,
  proofs,
  refund,
  decision,
}: {
  order: Sales.Order;
  payment: Payment;
  proofs: ReactNode;
  refund: ReactNode;
  decision: ReactNode;
}) {
  const t = useI18n();
  const history = useQuery({
    queryKey: ['order-changes', order.id, 'receipts'],
    queryFn: async ({ signal }) => {
      // 订单历史按整单分页，不能只在第一页查找本笔的早期快照。
      const entries: Sales.OrderChange[] = [];
      for (let page = 1; ; page++) {
        signal.throwIfAborted();
        const { records, total } = await listOrderChanges(order.id, page);
        entries.push(...records);
        if (!records.length || entries.length >= total) break;
      }
      return entries.filter((e) => e.targetType === 'PAYMENT');
    },
    retry: false,
  });
  const events = (history.data ?? []).filter(
    (e) => String(e.targetId) === String(p.id),
  );
  const edits = events.filter((e) => e.action === 'UPDATE');
  const replacements = edits.filter(
    ({ beforePayment: a, afterPayment: b }) =>
      a?.attachments?.length &&
      b?.attachments &&
      a.attachments.some((f) => !b.attachments?.some((g) => g.id === f.id)),
  );
  const actor = (e: Sales.OrderChange) =>
    [
      e.creatorName || '—',
      e.operatorRoleCode && payoutRoleLabel(t, e.operatorRoleCode),
    ]
      .filter(Boolean)
      .join(' · ');
  return (
    <>
      <section
        aria-label={label(t, 'receiptSummary')}
        className={`card hero is-${p.status.toLowerCase()}`}
      >
        <header className="hero-head">
          <div className="hero-tags">
            <span className="badge">{label(t, statusKeys[p.status])}</span>
            <span className="pill">
              {label(t, paymentCategoryKey(p.category))}
            </span>
            <span className="pill">
              V{p.version}
              {edits.length > 0 &&
                ` · ${label(t, 'receiptEditCount', { count: edits.length })}`}
            </span>
          </div>
          <div className="chips">
            <span className="chip">
              <span>{label(t, 'receiptOrder')}</span>
              <strong>{p.orderNumber}</strong>
            </span>
            <span className="chip">
              <span>{label(t, 'customer')}</span>
              <strong>{p.customerName || '—'}</strong>
            </span>
          </div>
        </header>
        <div className="hero-body">
          <div className="amount">
            <span>
              {label(t, 'receiptAmount', { currency: p.orderCurrency })}
            </span>
            <strong>{orderMoney(p.amount, p.orderCurrency)}</strong>
            <small>{label(t, 'receiptBoundary')}</small>
          </div>
          <Progress order={order} payment={p} />
        </div>
      </section>
      <Account order={order} payment={p} />
      <Card
        title={t('finance.vouchers', '凭证附件')}
        hint={label(t, 'receiptProofHint')}
        meta={
          p.attachments
            ? label(t, 'receiptFiles', {
                version: p.version,
                count: p.attachments.length,
              })
            : undefined
        }
      >
        {proofs}
        {replacements.length > 0 && (
          <details className="fold">
            <summary>
              {label(t, 'receiptFilesHistory', { count: replacements.length })}
            </summary>
            <div className="fold-body">
              {replacements.map((e) => (
                <div className="proof-item" key={e.id}>
                  <div className="proof-meta">
                    V{e.beforePayment?.version} · {dateText(e.gmtCreate)} ·{' '}
                    {actor(e)} ·{' '}
                    {orderMoney(e.beforePayment?.amount, p.orderCurrency)} ·{' '}
                    {e.beforePayment?.accountNo}
                  </div>
                  <div className="proof-stage grid gap-2">
                    {e.beforePayment?.attachments?.map((f) => (
                      <PreviousVoucher key={f.id} file={f} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
      </Card>
      {edits.length > 0 && (
        <Card
          title={label(t, 'receiptEdits')}
          hint={label(t, 'receiptEditHint')}
          meta={label(t, 'receiptEditCount', { count: edits.length })}
          table
        >
          <table>
            <thead>
              <tr>
                {(
                  [
                    'recordVersion',
                    'receiptEditTime',
                    'receiptEditor',
                    'receiptChanges',
                  ] as const
                ).map((k) => (
                  <th key={k}>{label(t, k)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {edits.map((e) => (
                <tr key={e.id}>
                  <td className="mono">
                    {e.beforePayment && <>V{e.beforePayment.version} → </>}V
                    {e.targetVersion}
                  </td>
                  <td className="mono">{dateText(e.gmtCreate)}</td>
                  <td>{actor(e)}</td>
                  <td>
                    <Changes entry={e} currency={p.orderCurrency} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {p.status === 'EFFECTIVE' && !!p.providerRefunds?.length && (
        <Card
          title={label(t, 'receiptRefunds')}
          hint={label(t, 'receiptRefundHint')}
          table
        >
          <table>
            <thead>
              <tr>
                <th>{label(t, 'refundCheckNo')}</th>
                <th className="text-right">
                  {label(t, 'refundOriginalCurrencyAmount')} ({p.orderCurrency})
                </th>
                <th>
                  {t('finance.providerRefundTimeLabel', '服务商侧实际退款时间')}
                </th>
                <th>{label(t, 'refundActorReason')}</th>
              </tr>
            </thead>
            <tbody>
              {p.providerRefunds.map((ref) => (
                <tr key={ref.id}>
                  <td className="mono">{ref.id}</td>
                  <td className="text-right font-semibold">
                    {orderMoney(ref.amount, ref.currency)}
                  </td>
                  <td className="mono">{dateText(ref.refundedAt)}</td>
                  <td>
                    {[ref.operatorName, ref.reason, ref.remark]
                      .filter(Boolean)
                      .join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Card
        title={label(t, 'receiptHistory')}
        meta={
          events.length
            ? label(t, 'receiptEvents', { count: events.length })
            : undefined
        }
      >
        {history.isPending || history.isError ? (
          <QueryStatus
            pending={history.isPending}
            error={history.error}
            retry={() => history.refetch()}
          />
        ) : events.length ? (
          <ol className="timeline">
            {events.map((e, i) => (
              <li key={e.id} className={i === 0 ? 'is-latest' : ''}>
                <span className="tl-dot" aria-hidden="true" />
                <p className="tl-text">
                  {dateText(e.gmtCreate)} · {actor(e)} ·{' '}
                  {label(t, actions[e.action])} · V{e.targetVersion}
                  {e.afterPayment?.rejectReason &&
                    ` · ${e.afterPayment.rejectReason}`}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <div className="empty-line">{label(t, 'emptyHistory')}</div>
        )}
      </Card>
      {p.status === 'EFFECTIVE' && (
        <details className="fold">
          <summary>
            {t('finance.providerRefundSectionTitle', '服务商侧原币退款核对')}
          </summary>
          <div className="fold-body">{refund}</div>
        </details>
      )}
      {decision && (
        <Card
          className="decision"
          title={label(t, 'receiptDecision')}
          hint={label(t, 'receiptDecisionHint')}
        >
          {decision}
        </Card>
      )}
    </>
  );
}
