import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, Button } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import UnknownResolveModal from '@/pages/finance-manager/payment-order/UnknownResolveModal';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { absAmount, cny } from '@/pages/finance-manager/shared';
import { PurchaseOrderInvoiceModal } from '@/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal';
import {
  InvoiceStatusTag,
  PaymentExecutionStatusTag,
  paymentDetailPath,
  purchaseDetailPath,
  ReimbursementStatusTag,
  reimbursementPath,
  usePurchaseText,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  GridTable,
  Panel,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import { listCompanyAccountOptions } from '@/services/finance/companyAccount';
import { getReimbursementOrder } from '@/services/finance/reimbursementOrder';
import { getPurchaseOrder } from '@/services/purchase/purchaseOrder';
import ReimbursementOrderReviewModal from '../ReimbursementOrderReviewModal';
import ReimbursementOrderSupplementModal from '../ReimbursementOrderSupplementModal';

export default function ReimbursementDetailPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return <ReimbursementDetailContent key={`${scopeKey}-${id}`} id={id} />;
}

function ReimbursementDetailContent({ id }: { id: string }) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;
  const refreshFinance = useFinanceRefresh();

  const [reviewing, setReviewing] = useState(false);
  const [supplementing, setSupplementing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [invoicing, setInvoicing] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['reimbursement-order', id],
    queryFn: () => getReimbursementOrder(id),
    enabled: Boolean(id),
    retry: false,
  });

  const reimb = detailQuery.data;
  const sourcePurchaseId = reimb?.purchaseOrderId ?? reimb?.sourceId;
  const canPurchaseQuery = hasPermission(
    'purchase-manager:purchase-order:query',
  );
  const canInvoice = hasPermission('purchase-manager:purchase-order:invoice');
  const canAccountOptions =
    financeWriter &&
    (hasPermission('finance-manager:company-account:query') ||
      hasPermission('finance-manager:company-account:balance-query') ||
      hasPermission('finance-manager:fund-transaction:query'));
  const canBalance =
    financeWriter &&
    hasPermission('finance-manager:company-account:balance-query');

  const poQuery = useQuery({
    queryKey: ['purchase-order-for-reimb', sourcePurchaseId],
    queryFn: () => getPurchaseOrder(sourcePurchaseId ?? ''),
    enabled: Boolean(sourcePurchaseId) && canPurchaseQuery,
    retry: false,
  });

  const accountsQuery = useQuery({
    queryKey: ['company-account-options', 'PAYMENT'],
    queryFn: () => listCompanyAccountOptions('PAYMENT'),
    enabled: canAccountOptions,
    retry: false,
  });

  const accountTitleById = new Map(
    (accountsQuery.data ?? []).map((a) => [String(a.id), a.title]),
  );

  const onActionDone = () => {
    setReviewing(false);
    setSupplementing(false);
    setPaying(false);
    setResolving(false);
    setInvoicing(false);
    refreshFinance(['account', 'ledger', 'purchase']);
  };

  if (!reimb) {
    return (
      <WorkspacePage
        title={p('reimbDetailTitle')}
        actions={
          <Button onClick={() => history.push(reimbursementPath)}>
            {p('back')}
          </Button>
        }
      >
        <QueryStatus
          pending={detailQuery.isPending}
          error={detailQuery.error}
          retry={() => detailQuery.refetch()}
        />
      </WorkspacePage>
    );
  }

  const isSelf =
    currentUser?.id != null &&
    String(reimb.employeeId) === String(currentUser.id);
  const canReview =
    financeWriter &&
    hasPermission('finance-manager:reimbursement-order:review') &&
    reimb.status === 'PENDING' &&
    !reimb.hasPendingChange;
  const canSupplement =
    hasPermission('finance-manager:reimbursement-order:supplement') &&
    (financeWriter || isSelf) &&
    (reimb.status === 'PENDING' || reimb.status === 'REJECTED') &&
    !reimb.hasPendingChange;
  const canPay =
    financeWriter &&
    hasPermission('finance-manager:payment-order:execute') &&
    reimb.status === 'APPROVED' &&
    Boolean(reimb.paymentId);
  const canPaymentDetail =
    financeWriter &&
    (hasPermission('finance-manager:payment-order:query') ||
      hasPermission('finance-manager:reimbursement-order:query'));

  const transactions = reimb.transactions ?? [];

  return (
    <WorkspacePage
      title={reimb.reimbursementNumber}
      subtitle={`${reimb.purchaseNumber || ''} · ${reimb.employeeName || '—'}`}
      badge={
        <span className="inline-flex gap-1.5">
          <ReimbursementStatusTag status={reimb.status} />
          {reimb.status === 'APPROVED' && reimb.executionStatus && (
            <PaymentExecutionStatusTag status={reimb.executionStatus} />
          )}
        </span>
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(reimbursementPath)}>
            {p('back')}
          </Button>
          {canReview && (
            <Button type="primary" onClick={() => setReviewing(true)}>
              {p('reimbActionReview')}
            </Button>
          )}
          {canPay && reimb.hasUnknownPayment && (
            <Button type="primary" onClick={() => setResolving(true)}>
              {p('reimbActionResolveUnknown')}
            </Button>
          )}
          {canPay && !reimb.hasUnknownPayment && (
            <Button
              type="primary"
              disabled={!reimb.executable}
              onClick={() => setPaying(true)}
            >
              {p('reimbActionPay')}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        {reimb.hasPendingChange && (
          <Alert showIcon type="warning" title={p('payPaused')} />
        )}
        {reimb.hasUnknownPayment && (
          <Alert showIcon type="warning" title={p('unknownBlockPayHint')} />
        )}
        {reimb.status === 'REJECTED' && reimb.rejectReason && (
          <Alert
            showIcon
            type="error"
            title={`${p('reimbRejected')}：${reimb.rejectReason}`}
          />
        )}

        {/* 1. 报销资料 */}
        <Panel
          title={p('reimbInfoCard')}
          action={
            canSupplement ? (
              <Button size="small" onClick={() => setSupplementing(true)}>
                {p('reimbActionSupplement')}
              </Button>
            ) : undefined
          }
        >
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('filterPurchaseNumber')}
              </dt>
              <dd className="m-0">
                {canPurchaseQuery ? (
                  <Link to={purchaseDetailPath(sourcePurchaseId ?? '')}>
                    {reimb.purchaseNumber || sourcePurchaseId}
                  </Link>
                ) : (
                  reimb.purchaseNumber || '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('advanceEmployee')}
              </dt>
              <dd className="m-0 font-medium">{reimb.employeeName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('reimbColAmount')}
              </dt>
              <dd className="m-0 font-semibold text-[var(--ant-color-success)]">
                {cny(reimb.amount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('reimbTypeLabel')}
              </dt>
              <dd className="m-0">{p('reimbTypePurchase')}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('reimbSourceTypeLabel')}
              </dt>
              <dd className="m-0">{p('reimbSourcePurchase')}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('reimbExpenseDate')}
              </dt>
              <dd className="m-0">{reimb.expenseDate || '—'}</dd>
            </div>
            {reimb.description && (
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('reimbDescription')}
                </dt>
                <dd className="m-0 whitespace-pre-wrap">{reimb.description}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('reimbColPaid')}
              </dt>
              <dd className="m-0">{cny(reimb.paidAmount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('reimbColUnpaid')}
              </dt>
              <dd className="m-0">{cny(reimb.unpaidAmount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('advanceVoucher')}
              </dt>
              <dd className="m-0 flex flex-wrap gap-2">
                <VoucherPreviewTrigger attachments={reimb.advanceAttachments} />
                {reimb.supplementAttachments?.length ? (
                  <VoucherPreviewTrigger
                    attachments={reimb.supplementAttachments}
                    label={`${p('reimbActionSupplement')} (${reimb.supplementAttachments.length})`}
                  />
                ) : null}
              </dd>
            </div>
            {(reimb.accountName || reimb.bankName || reimb.accountNo) && (
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('fixedPayeeCard')}
                </dt>
                <dd className="m-0">
                  {reimb.accountName || '—'} · {reimb.bankName || '—'} ·{' '}
                  <span className="font-mono">{reimb.accountNo || '—'}</span>
                </dd>
              </div>
            )}
          </dl>
        </Panel>

        {/* 2. 后补发票与履约 */}
        <Panel
          title={p('reimbInvoiceCard')}
          action={
            canInvoice &&
            poQuery.data &&
            !reimb.hasPendingChange &&
            reimb.status !== 'VOIDED' ? (
              <Button size="small" onClick={() => setInvoicing(true)}>
                {p('reimbActionInvoice')}
              </Button>
            ) : undefined
          }
        >
          <div className="mt-3 grid gap-3">
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('progressInvoice')}
                </dt>
                <dd className="m-0">
                  <InvoiceStatusTag status={reimb.invoiceStatus} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('invoiceNumber')}
                </dt>
                <dd className="m-0 font-mono">
                  {reimb.invoiceNumber || p('notFilled')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('invoiceCompanyName')}
                </dt>
                <dd className="m-0">
                  {poQuery.data?.invoice?.companyName || '—'}
                </dd>
              </div>
            </dl>
            <Alert showIcon type="info" title={p('reimbInvoiceNotice')} />
            {poQuery.error && (
              <Alert
                showIcon
                type="warning"
                title={p('reimbInvoiceNoAccess')}
              />
            )}
          </div>
        </Panel>

        {/* 3. 报销实付与回执（员工视角仅展示时间/金额/回单三列，不暴露公司账户与余额） */}
        <Panel title={p('reimbPayoutCard')}>
          <div className="mt-3">
            {transactions.length ? (
              financeWriter ? (
                <GridTable
                  minimum={720}
                  alignRight={canBalance ? [2, 3] : [2]}
                  headers={[
                    p('colTxnNumber'),
                    p('colAccount'),
                    p('colTxnAmount'),
                    ...(canBalance ? [p('colBalanceAfter')] : []),
                    p('colOccurredAt'),
                    p('colVoucherRemark'),
                  ]}
                >
                  {transactions.map((txn) => (
                    <tr key={String(txn.id)}>
                      <td className="font-mono text-xs">
                        {txn.ledgerNumber || txn.id}
                      </td>
                      <td>
                        {txn.accountTitle ||
                          accountTitleById.get(String(txn.accountId)) ||
                          txn.accountId}
                      </td>
                      <td className="quote-right">
                        {cny(absAmount(txn.amount))}
                      </td>
                      {canBalance && (
                        <td className="quote-right">{cny(txn.balanceAfter)}</td>
                      )}
                      <td>{txn.occurredAt ? dateText(txn.occurredAt) : '—'}</td>
                      <td>
                        <VoucherPreviewTrigger attachments={txn.attachments} />
                        {txn.remark && (
                          <div className={styles.muted}>{txn.remark}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </GridTable>
              ) : (
                <GridTable
                  minimum={460}
                  alignRight={[1]}
                  headers={[
                    p('colEmployeePayoutTime'),
                    p('colEmployeePayoutAmount'),
                    p('colEmployeePayoutReceipt'),
                  ]}
                >
                  {transactions.map((txn) => (
                    <tr key={String(txn.id)}>
                      <td>{txn.occurredAt ? dateText(txn.occurredAt) : '—'}</td>
                      <td className="quote-right">
                        {cny(absAmount(txn.amount))}
                      </td>
                      <td>
                        <VoucherPreviewTrigger attachments={txn.attachments} />
                      </td>
                    </tr>
                  ))}
                </GridTable>
              )
            ) : (
              <p className={styles.muted}>{p('empty')}</p>
            )}
          </div>
        </Panel>

        {/* 4. 报销核对记录与来源回查 */}
        <Panel title={p('reimbHistoryCard')}>
          <div className="mt-3 grid gap-3">
            <dl className="grid gap-2 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('status')}
                </dt>
                <dd className="m-0">
                  <ReimbursementStatusTag status={reimb.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('reviewPurchase')}
                </dt>
                <dd className="m-0">
                  {reimb.reviewerName || '—'}
                  {reimb.reviewRoleCode ? ` · ${reimb.reviewRoleCode}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('colOccurredAt')}
                </dt>
                <dd className="m-0">
                  {reimb.reviewedAt ? dateText(reimb.reviewedAt) : '—'}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2">
              {canPurchaseQuery && (
                <Button
                  onClick={() =>
                    history.push(purchaseDetailPath(sourcePurchaseId ?? ''))
                  }
                >
                  {p('filterPurchaseNumber')}：{reimb.purchaseNumber}
                </Button>
              )}
              {canPaymentDetail && reimb.paymentId && (
                <Button
                  onClick={() => {
                    if (reimb.paymentId) {
                      history.push(paymentDetailPath(reimb.paymentId));
                    }
                  }}
                >
                  {p('paymentDetailTitle')}：{reimb.paymentNumber}
                </Button>
              )}
            </div>
          </div>
        </Panel>
      </div>

      {reviewing && (
        <ReimbursementOrderReviewModal
          reimbursement={reimb}
          onCancel={() => setReviewing(false)}
          onSaved={onActionDone}
        />
      )}
      {supplementing && (
        <ReimbursementOrderSupplementModal
          reimbursement={reimb}
          onCancel={() => setSupplementing(false)}
          onSaved={onActionDone}
        />
      )}
      {paying && reimb.paymentId && (
        <ExecutePaymentModal
          paymentId={reimb.paymentId}
          onCancel={() => setPaying(false)}
          onSaved={onActionDone}
        />
      )}
      {resolving && reimb.paymentId && (
        <UnknownResolveModal
          paymentId={reimb.paymentId}
          onCancel={() => setResolving(false)}
          onSaved={onActionDone}
        />
      )}
      {invoicing && poQuery.data && (
        <PurchaseOrderInvoiceModal
          order={poQuery.data}
          onCancel={() => setInvoicing(false)}
          onSaved={onActionDone}
        />
      )}
    </WorkspacePage>
  );
}
