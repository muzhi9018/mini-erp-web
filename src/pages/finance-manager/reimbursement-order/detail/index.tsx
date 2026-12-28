import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel, useParams } from '@umijs/max';
import { Alert, Button, Timeline, Tooltip } from 'antd';
import { useState } from 'react';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import UnknownResolveModal from '@/pages/finance-manager/payment-order/UnknownResolveModal';
import {
  EmployeePayoutTable,
  PayoutTransactionsTable,
} from '@/pages/finance-manager/payouts/shared';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { cny } from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import { PurchaseOrderInvoiceModal } from '@/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal';
import {
  InvoiceStatusTag,
  paymentDetailPath,
  purchaseDetailPath,
  ReceiptStatusTag,
  reimbursementPath,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import { getReimbursementOrder } from '@/services/finance/reimbursementOrder';
import {
  getPurchaseOrder,
  listPurchaseChanges,
} from '@/services/purchase/purchaseOrder';
import { dateText } from '@/utils/date';
import { ReimbursementLifecycleTag } from '../ReimbursementLifecycleTag';
import ReimbursementOrderReviewModal from '../ReimbursementOrderReviewModal';
import ReimbursementOrderSupplementModal from '../ReimbursementOrderSupplementModal';

export default function ReimbursementDetailPage() {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return <ReimbursementDetailContent key={`${scopeKey}-${id}`} id={id} />;
}

function ReimbursementDetailContent({ id }: { id: string }) {
  const t = useI18n();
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

  const changesQuery = useQuery({
    queryKey: ['reimbursement-order-changes', sourcePurchaseId, reimb?.id],
    queryFn: () => listPurchaseChanges(sourcePurchaseId ?? '', 1, 50),
    enabled: Boolean(sourcePurchaseId && reimb?.id) && canPurchaseQuery,
    retry: false,
  });
  const reimbursementChanges = (changesQuery.data?.records ?? []).filter(
    (entry) =>
      entry.targetType === 'REIMBURSEMENT' &&
      String(entry.targetId) === String(reimb?.id),
  );
  const changeLabel = (action: string) => {
    if (action === 'CREATE')
      return t('purchase.reimbHistoryCreated', '采购审批通过，自动生成报销单');
    if (action === 'SUPPLEMENT')
      return t('purchase.reimbActionSupplement', '补正垫付凭证');
    if (action === 'APPROVE')
      return t(
        'purchase.reimbHistoryApproved',
        '报销核对通过，已生成员工付款单',
      );
    if (action === 'REJECT')
      return t('purchase.reimbHistoryRejected', '报销核对驳回');
    if (action === 'VOID')
      return t('purchase.reimbHistoryVoided', '报销单已作废');
    return t('purchase.reimbHistoryUpdated', '报销记录更新');
  };

  const accountsQuery = useCompanyAccountOptions('PAYMENT', {
    enabled: canAccountOptions,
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
        title={t('purchase.reimbDetailTitle', '报销单详情')}
        actions={
          <Button onClick={() => history.push(reimbursementPath)}>
            {t('purchase.back', '返回列表')}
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
      subtitle={t(
        'purchase.reimbDetailDesc',
        '员工已实际支付，采购审批后可先报销；收货及发票后续跟进。',
      )}
      badge={
        <ReimbursementLifecycleTag
          status={reimb.status}
          executionStatus={reimb.executionStatus}
        />
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(reimbursementPath)}>
            {t('purchase.back', '返回列表')}
          </Button>
          {canReview && (
            <Button
              type={canPay && !reimb.hasUnknownPayment ? 'default' : 'primary'}
              onClick={() => setReviewing(true)}
            >
              {t('purchase.reimbActionReview', '财务报销核对')}
            </Button>
          )}
          {canPay && reimb.hasUnknownPayment && (
            <Button type="primary" onClick={() => setResolving(true)}>
              {t('purchase.reimbActionResolveUnknown', '核对原结果')}
            </Button>
          )}
          {canPay && !reimb.hasUnknownPayment && (
            <Tooltip
              title={
                !reimb.executable
                  ? reimb.hasPendingChange
                    ? t('purchase.payPaused', '采购变更暂停')
                    : reimb.executionStatus === 'PAID'
                      ? t('purchase.payPaid', '已支付')
                      : t('purchase.reimbPayBlocked', '暂不满足执行支付条件')
                  : undefined
              }
            >
              <span>
                <Button
                  type="primary"
                  disabled={!reimb.executable}
                  onClick={() => setPaying(true)}
                >
                  {t('purchase.reimbActionPay', '执行支付')}
                </Button>
              </span>
            </Tooltip>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        {reimb.hasPendingChange && (
          <Alert
            showIcon
            type="warning"
            title={t('purchase.payPaused', '采购变更暂停')}
          />
        )}
        {reimb.hasUnknownPayment && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'purchase.unknownBlockPayHint',
              '存在结果待核对交易，禁止重复支付，请先点击「核对原结果」',
            )}
          />
        )}
        {reimb.status === 'APPROVED' &&
          reimb.paymentId &&
          !reimb.executable &&
          !reimb.hasUnknownPayment &&
          !reimb.hasPendingChange &&
          reimb.executionStatus !== 'PAID' && (
            <div className={`${styles.groupHint} !mb-0`} role="note">
              {t('purchase.reimbPayBlocked', '暂不满足执行支付条件')}
            </div>
          )}
        {reimb.status === 'REJECTED' && reimb.rejectReason && (
          <Alert
            showIcon
            type="error"
            title={`${t('purchase.reimbRejected', '已驳回')}：${reimb.rejectReason}`}
          />
        )}

        {/* 1. 报销资料 */}
        <Panel
          title={t('purchase.reimbInfoCard', '报销资料')}
          action={
            canSupplement ? (
              <Button size="small" onClick={() => setSupplementing(true)}>
                {t('purchase.reimbActionSupplement', '补正垫付凭证')}
              </Button>
            ) : undefined
          }
        >
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4 lg:gap-[22px]">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.filterPurchaseNumber', '采购单号')}
              </dt>
              <dd className="m-0 break-words">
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
                {t('purchase.reimbSupplier', '供应商')}
              </dt>
              <dd className="m-0 break-words">
                {poQuery.data?.currentRevision?.supplierName || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.reimbPurchaseTotal', '采购总额（CNY）')}
              </dt>
              <dd className="m-0">
                {poQuery.data?.currentRevision?.totalAmount != null
                  ? cny(poQuery.data.currentRevision.totalAmount)
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.reimbColAmount', '报销金额（CNY）')}
              </dt>
              <dd className="m-0 font-semibold text-[var(--ant-color-success)]">
                {cny(reimb.amount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.advanceEmployee', '实际垫付员工')}
              </dt>
              <dd className="m-0 break-words font-medium">
                {reimb.employeeName || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.advanceVoucher', '员工垫付凭证')}
              </dt>
              <dd className="m-0 flex flex-wrap gap-2">
                <VoucherPreviewTrigger attachments={reimb.advanceAttachments} />
                {reimb.supplementAttachments?.length ? (
                  <VoucherPreviewTrigger
                    attachments={reimb.supplementAttachments}
                    label={`${t('purchase.reimbActionSupplement', '补正垫付凭证')} (${reimb.supplementAttachments.length})`}
                  />
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.reimbColPaid', '已付（CNY）')}
              </dt>
              <dd className="m-0">{cny(reimb.paidAmount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.reimbColUnpaid', '未付（CNY）')}
              </dt>
              <dd className="m-0">{cny(reimb.unpaidAmount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.reimbTypeLabel', '报销类型')}
              </dt>
              <dd className="m-0">
                {t('purchase.reimbTypePurchase', '采购报销')}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.reimbSourceTypeLabel', '来源业务类型')}
              </dt>
              <dd className="m-0">
                {t('purchase.reimbSourcePurchase', '采购单')}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.reimbExpenseDate', '费用日期')}
              </dt>
              <dd className="m-0">{reimb.expenseDate || '—'}</dd>
            </div>
            {reimb.description && (
              <div className="col-span-2 lg:col-span-4">
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.reimbDescription', '报销事由')}
                </dt>
                <dd className="m-0 whitespace-pre-wrap break-words">
                  {reimb.description}
                </dd>
              </div>
            )}
            {(reimb.accountName || reimb.bankName || reimb.accountNo) && (
              <div className="col-span-2 lg:col-span-4">
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.fixedPayeeCard', '固定收款资料')}
                </dt>
                <dd className="m-0 break-words">
                  {reimb.accountName || '—'} · {reimb.bankName || '—'} ·{' '}
                  <span className="font-mono">{reimb.accountNo || '—'}</span>
                </dd>
              </div>
            )}
          </dl>
        </Panel>

        {/* 2. 后补发票与履约 */}
        <Panel
          title={t('purchase.reimbInvoiceCard', '后补发票与履约')}
          action={
            canInvoice &&
            poQuery.data &&
            !reimb.hasPendingChange &&
            reimb.status !== 'VOIDED' ? (
              <Button size="small" onClick={() => setInvoicing(true)}>
                {t('purchase.reimbActionInvoice', '补充 / 补正发票')}
              </Button>
            ) : undefined
          }
        >
          <div className="mt-3 grid gap-3">
            <dl className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4 lg:gap-[22px]">
              {canPurchaseQuery && poQuery.data && (
                <div>
                  <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('purchase.progressReceipt', '收货验收')}
                  </dt>
                  <dd className="m-0">
                    <ReceiptStatusTag status={poQuery.data.receiptStatus} />
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.progressInvoice', '发票核对')}
                </dt>
                <dd className="m-0">
                  <InvoiceStatusTag status={reimb.invoiceStatus} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.invoiceNumber', '发票编号')}
                </dt>
                <dd className="m-0 font-mono">
                  {reimb.invoiceNumber || t('purchase.notFilled', '未填写')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.invoiceCompanyName', '发票公司抬头')}
                </dt>
                <dd className="m-0">
                  {poQuery.data?.invoice?.companyName || '—'}
                </dd>
              </div>
            </dl>
            <div className={`${styles.groupHint} !mb-0`} role="note">
              {t(
                'purchase.reimbInvoiceNotice',
                '发票统一保存在采购单；后补或补正发票不会让已通过的报销重新审批，也不会重复生成应付或付款。',
              )}
            </div>
            {poQuery.error && (
              <Alert
                showIcon
                type="warning"
                title={t(
                  'purchase.reimbInvoiceNoAccess',
                  '当前账号仅对本人报销单有查看权限，无法直接读取来源采购票据详情；票据状态以本页摘要为准。',
                )}
              />
            )}
          </div>
        </Panel>

        {/* 3. 报销实付与回执（员工视角仅展示时间/金额/回单三列，不暴露公司账户与余额） */}
        <Panel title={t('purchase.reimbPayoutCard', '报销实付与回执')}>
          <div className="mt-3">
            {transactions.length ? (
              financeWriter ? (
                <PayoutTransactionsTable
                  transactions={transactions}
                  canBalance={canBalance}
                  accountTitleById={accountTitleById}
                  minimum={720}
                  accountFallback=""
                  showStatus={false}
                  showPostedAt={false}
                  showReason={false}
                />
              ) : (
                <EmployeePayoutTable transactions={transactions} />
              )
            ) : (
              <p className={styles.muted}>{t('purchase.empty', '暂无数据')}</p>
            )}
          </div>
        </Panel>

        {/* 4. 报销核对记录与来源回查 */}
        <Panel title={t('purchase.reimbHistoryCard', '报销核对记录')}>
          <div className="mt-3 grid gap-3">
            <dl className="grid gap-2 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.status', '状态')}
                </dt>
                <dd className="m-0">
                  <ReimbursementLifecycleTag
                    status={reimb.status}
                    executionStatus={reimb.executionStatus}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.reimbReviewer', '核对人')}
                </dt>
                <dd className="m-0">
                  {reimb.reviewerName || '—'}
                  {reimb.reviewRoleCode ? ` · ${reimb.reviewRoleCode}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.reimbReviewedAt', '核对时间')}
                </dt>
                <dd className="m-0">
                  {reimb.reviewedAt ? dateText(reimb.reviewedAt) : '—'}
                </dd>
              </div>
            </dl>
            {canPurchaseQuery && !changesQuery.isPending && (
              <div>
                {changesQuery.error ? (
                  <p className={`${styles.muted} m-0`}>
                    {t('purchase.reimbHistoryUnavailable', '核对记录暂不可用')}
                  </p>
                ) : reimbursementChanges.length ? (
                  <Timeline
                    items={reimbursementChanges.map((entry) => {
                      const after = entry.afterData ?? {};
                      const reason = (after.rejectReason ?? after.reason) as
                        | string
                        | undefined;
                      return {
                        key: String(entry.id),
                        content: (
                          <div className="grid gap-0.5 text-[13px]">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong>{changeLabel(entry.action)}</strong>
                              <span className="text-xs text-[var(--ant-color-text-tertiary)]">
                                {entry.operatorName || '—'}
                                {entry.operatorRoleCode
                                  ? ` · ${entry.operatorRoleCode}`
                                  : ''}{' '}
                                · {dateText(entry.gmtCreate)}
                              </span>
                            </div>
                            {reason && (
                              <div className="whitespace-pre-wrap text-xs text-[var(--ant-color-text-secondary)]">
                                {reason}
                              </div>
                            )}
                          </div>
                        ),
                      };
                    })}
                  />
                ) : (
                  <p className={`${styles.muted} m-0`}>
                    {t('purchase.empty', '暂无数据')}
                  </p>
                )}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {canPurchaseQuery && (
                <Button
                  onClick={() =>
                    history.push(purchaseDetailPath(sourcePurchaseId ?? ''))
                  }
                >
                  {t('purchase.filterPurchaseNumber', '采购单号')}：
                  {reimb.purchaseNumber}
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
                  {t('purchase.paymentDetailTitle', '付款单详情')}：
                  {reimb.paymentNumber}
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
