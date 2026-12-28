import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Empty, Tag } from 'antd';
import { useState } from 'react';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import {
  businessDateText,
  businessMonthText,
  cny,
  cny6,
  normalizeBusinessMonth,
} from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import {
  getAgentPayout,
  getSalesPayroll,
  listAgentPayoutChanges,
  listAgentPayouts,
  listSalesPayrollChanges,
  listSalesPayrolls,
} from '@/services/finance/payouts';
import { dateText } from '@/utils/date';
import PayoutActionModal, { type PayoutActionType } from './PayoutActionModal';
import {
  type PayoutKind,
  payoutDetailPath,
  payoutKindTextKey,
  payoutListPath,
  payoutPermission,
} from './path';
import SupplementModal from './SupplementModal';
import {
  EmployeePayoutTable,
  Fact,
  PayoutChangeTimeline,
  PayoutPaymentStateTag,
  PayoutReviewStatusTag,
  PayoutTransactionsTable,
  payoutRoleLabel,
} from './shared';

const paymentPath = '/finance-manager/payment-order';
type PayoutData = Finance.SalesPayroll | Finance.AgentPayout;

export default function PayoutDetailPage({ kind }: { kind: PayoutKind }) {
  const scopeKey = useFinanceScopeKey();
  const { id = '' } = useParams<{ id: string }>();
  return (
    <PayoutDetailContent
      key={`${scopeKey}-${kind}-${id}`}
      kind={kind}
      id={id}
      scopeKey={scopeKey}
    />
  );
}

function PayoutDetailContent({
  kind,
  id,
  scopeKey,
}: {
  kind: PayoutKind;
  id: string;
  scopeKey: string;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const queryClient = useQueryClient();

  const [action, setAction] = useState<PayoutActionType>();
  const [supplementing, setSupplementing] = useState(false);

  const isPayroll = kind === 'PAYROLL';
  const detailKey = isPayroll ? 'sales-payroll' : 'agent-payout';
  const titleKeys = payoutKindTextKey(kind);
  const queryPermission = payoutPermission(kind, 'query');
  const allowed = hasPermission(queryPermission);

  const detailQuery = useQuery<PayoutData>({
    queryKey: [detailKey, scopeKey, id],
    queryFn: (): Promise<PayoutData> =>
      isPayroll ? getSalesPayroll(id) : getAgentPayout(id),
    enabled: Boolean(id) && allowed,
    retry: false,
  });
  const payout = detailQuery.data;

  const changesQuery = useQuery({
    queryKey: [
      isPayroll ? 'sales-payroll-changes' : 'agent-payout-changes',
      scopeKey,
      id,
    ],
    queryFn: () =>
      isPayroll
        ? listSalesPayrollChanges(id, 1, 50)
        : listAgentPayoutChanges(id, 1, 50),
    enabled: Boolean(id) && allowed,
    retry: false,
  });

  const payeeId =
    payout != null
      ? 'salespersonId' in payout
        ? payout.salespersonId
        : payout.agentId
      : undefined;
  const originalIdOf = (row: PayoutData) =>
    isPayroll
      ? (row as Finance.SalesPayroll).originalPayrollId
      : (row as Finance.AgentPayout).originalPayoutId;
  const isSupplement = payout != null && originalIdOf(payout) != null;

  const relatedQuery = useQuery({
    queryKey: [detailKey, scopeKey, 'related', id],
    queryFn: async () => {
      if (!payout || !payeeId) return { records: [], incomplete: false };
      const payoutMonth = normalizeBusinessMonth(payout.payoutMonth);
      if (!payoutMonth) return { records: [], incomplete: false };
      const query = {
        ...(isPayroll ? { salespersonId: payeeId } : { agentId: payeeId }),
        payoutMonth,
        pageNum: 1,
        pageSize: 100,
      };
      const page = isPayroll
        ? await listSalesPayrolls(query)
        : await listAgentPayouts(query);
      return {
        records: page.records.filter(
          (row) => String(originalIdOf(row)) === String(payout.id),
        ),
        incomplete: page.total > page.records.length,
      };
    },
    enabled: allowed && Boolean(payout) && !isSupplement,
    retry: false,
  });

  const canOpenOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const canOpenPayment =
    financeWriter && hasPermission('finance-manager:payment-order:query');
  const canBalance =
    financeWriter &&
    hasPermission('finance-manager:company-account:balance-query');
  const canOpenPayeeProfile = isPayroll
    ? hasPermission('team-manager:salesperson:query') ||
      hasPermission('team-manager:salesperson:update')
    : hasPermission('team-manager:agent:query') ||
      hasPermission('team-manager:agent:update');

  if (!allowed) {
    return (
      <WorkspacePage
        title={t(
          `finance.${titleKeys.title}`,
          (financeZh as Record<string, string>)[titleKeys.title],
        )}
      >
        <Alert
          showIcon
          type="warning"
          title={t(
            'finance.payoutNoAccess',
            '当前账号没有查看该发放单的权限。',
          )}
        />
      </WorkspacePage>
    );
  }

  const backTo = payoutListPath(kind);
  const onDone = (updated: PayoutData) => {
    setAction(undefined);
    setSupplementing(false);
    queryClient.setQueryData([detailKey, scopeKey, id], updated);
  };

  if (!payout) {
    return (
      <WorkspacePage
        title={t(
          `finance.${titleKeys.title}`,
          (financeZh as Record<string, string>)[titleKeys.title],
        )}
        actions={
          <Button onClick={() => history.push(backTo)}>
            {t('finance.payoutBack', '返回列表')}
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

  const number = isPayroll
    ? (payout as Finance.SalesPayroll).payrollNumber
    : (payout as Finance.AgentPayout).payoutNumber;
  const personName = isPayroll
    ? (payout as Finance.SalesPayroll).salespersonName
    : (payout as Finance.AgentPayout).agentName;
  const originalId = originalIdOf(payout);
  const canUpdate =
    financeWriter &&
    payout.canUpdateAccount &&
    hasPermission(payoutPermission(kind, 'update-account'));
  const canSubmit =
    financeWriter &&
    payout.canSubmit &&
    hasPermission(payoutPermission(kind, 'submit'));
  const canReview =
    financeWriter &&
    payout.canReview &&
    hasPermission(payoutPermission(kind, 'review'));
  const canSupplement =
    financeWriter &&
    !isSupplement &&
    hasPermission(payoutPermission(kind, 'supplement'));
  const paymentTab = isPayroll ? 'PAYROLL' : 'COMMISSION';
  const canGoPayment =
    financeWriter &&
    Boolean(payout.canPay) &&
    hasPermission('finance-manager:payment-order:query');
  const canResolveUnknown =
    financeWriter &&
    payout.paymentState === 'UNKNOWN' &&
    payout.paymentOrderId != null &&
    hasPermission('finance-manager:payment-order:query');
  const canViewPayment =
    canOpenPayment && financeWriter && payout.paymentOrderId != null;
  const paymentKeyword = payout.paymentNumber || number;
  const goPayment = () =>
    history.push(
      `${paymentPath}?tab=${paymentTab}&keyword=${encodeURIComponent(paymentKeyword)}`,
    );
  const isUnknown = payout.paymentState === 'UNKNOWN';
  const zero = payout.paymentState === 'NO_PAYMENT';
  const paid = payout.paymentState === 'PAID';

  const transactionSection = (
    <Panel title={t('finance.payoutTransactionsTitle', '付款与回执记录')}>
      <p className={`${styles.muted} mb-2 text-sm`}>
        {t(
          'finance.payoutTransactionsHint',
          '仅展示资金执行、退回、冲正及重记记录；未成功发放不显示付款成功。',
        )}
      </p>
      {financeWriter ? (
        <PayoutTransactionsTable
          transactions={payout.paymentTransactions}
          canBalance={canBalance}
        />
      ) : (
        <EmployeePayoutTable transactions={payout.paymentTransactions} />
      )}
    </Panel>
  );

  const items = payout.items ?? [];
  type PayoutItem = NonNullable<PayoutData['items']>[number];
  const itemColumns: ProColumns<PayoutItem>[] = [
    {
      title: t('finance.payoutOrderNumber', '来源订单'),
      dataIndex: 'orderNumber',
      key: 'orderNumber',
      className: styles.listTitle,
      render: (_, item) => (
        <>
          {canOpenOrder && item.orderId ? (
            <Link to={orderDetailPath(item.orderId)}>
              {item.orderNumber || String(item.orderId)}
            </Link>
          ) : (
            <strong>{item.orderNumber || '—'}</strong>
          )}
          {isPayroll && (
            <span className={styles.muted}>{item.customerName || '—'}</span>
          )}
        </>
      ),
    },
    ...(!isPayroll
      ? ([
          {
            title: t('finance.payoutCustomer', '客户'),
            dataIndex: 'customerName',
            key: 'customerName',
            render: (_, item) => item.customerName || '—',
          },
        ] as ProColumns<PayoutItem>[])
      : []),
    {
      title: t('finance.payoutCompletionTime', '完结时间'),
      dataIndex: 'completionTime',
      key: 'completionTime',
      className: 'whitespace-nowrap',
      render: (_, item) =>
        item.completionTime ? dateText(item.completionTime) : '—',
    },
    {
      title: t('finance.payoutPostedAt', '实际入账日'),
      dataIndex: 'postedAt',
      key: 'postedAt',
      className: 'whitespace-nowrap',
      render: (_, item) => (item.postedAt ? dateText(item.postedAt) : '—'),
    },
    ...(!isPayroll
      ? ([
          {
            title: t('finance.payoutAgentA1', '逐单 A1 合计（CNY）'),
            key: 'agentCommissionShare',
            align: 'right',
            className: 'quote-right whitespace-nowrap',
            render: (_, item) =>
              cny6((item as Finance.AgentPayoutItem).agentCommissionShare),
          },
          {
            title: t('finance.payoutAgentA2', '逐单 A2 合计（CNY）'),
            key: 'agentProfitShare',
            align: 'right',
            className: 'quote-right whitespace-nowrap',
            render: (_, item) =>
              cny6((item as Finance.AgentPayoutItem).agentProfitShare),
          },
        ] as ProColumns<PayoutItem>[])
      : []),
    {
      title: t('finance.payoutEntitledAmount', '冻结应得（CNY）'),
      dataIndex: 'entitledAmount',
      key: 'entitledAmount',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, item) => cny(item.entitledAmount),
    },
    {
      title: t('finance.payoutItemAmount', '本次归集（CNY）'),
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, item) => <strong>{cny(item.amount)}</strong>,
    },
    {
      title: isPayroll
        ? t('finance.payoutItemPaid', '已回写提成（CNY）')
        : t('finance.payoutItemPaidAgent', '已回写佣金（CNY）'),
      dataIndex: 'paidAmount',
      key: 'paidAmount',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, item) => cny(item.paidAmount),
    },
    {
      title: t('finance.payoutItemKind', '归集类型'),
      dataIndex: 'originalItemId',
      key: 'originalItemId',
      render: (_, item) => (
        <Tag color={item.originalItemId ? 'orange' : 'default'}>
          {item.originalItemId
            ? t('finance.payoutItemKindSupplement', '正向补发')
            : t('finance.payoutItemKindNormal', '正常归集')}
        </Tag>
      ),
    },
  ];

  return (
    <WorkspacePage
      title={number}
      subtitle={`${personName} · ${t('finance.payoutMonth', '发放月')} ${businessMonthText(payout.payoutMonth)} · ${t('finance.payoutPlannedDate', '计划发放日')} ${businessDateText(payout.plannedPaymentDate)}`}
      badge={
        <span className="inline-flex flex-wrap gap-1.5">
          <PayoutReviewStatusTag status={payout.status} />
          <PayoutPaymentStateTag state={payout.paymentState} />
        </span>
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(backTo)}>
            {t('finance.payoutBack', '返回列表')}
          </Button>
          {canUpdate && (
            <Button onClick={() => setAction('receiver')}>
              {t('finance.payoutActionAccount', '维护收款资料')}
            </Button>
          )}
          {canSubmit && (
            <Button type="primary" onClick={() => setAction('submit')}>
              {t('finance.payoutActionSubmit', '提交复核')}
            </Button>
          )}
          {canReview && (
            <>
              <Button onClick={() => setAction('reject')}>
                {t('finance.payoutActionReject', '复核退回')}
              </Button>
              <Button type="primary" onClick={() => setAction('approve')}>
                {t('finance.payoutActionApprove', '复核通过')}
              </Button>
            </>
          )}
          {canSupplement && (
            <Button onClick={() => setSupplementing(true)}>
              {t('finance.payoutActionSupplement', '正向补发')}
            </Button>
          )}
          {canViewPayment && payout.paymentOrderId && (
            <Button
              onClick={() =>
                history.push(
                  `${paymentPath}/${encodeURIComponent(String(payout.paymentOrderId))}?from=${paymentTab}`,
                )
              }
            >
              {t('finance.payoutViewPayment', '查看付款单')}
            </Button>
          )}
          {canGoPayment && !paid && (
            <Button type="primary" onClick={goPayment}>
              {isUnknown
                ? t('finance.payoutResolveUnknown', '核对原结果')
                : t('finance.payoutPayNow', '前往付款')}
            </Button>
          )}
          {!canGoPayment && canResolveUnknown && (
            <Button type="primary" onClick={goPayment}>
              {t('finance.payoutResolveUnknown', '核对原结果')}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        {!financeWriter && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {t(
              'finance.payoutSelfScopeHint',
              '当前为本人只读范围：仅展示本人发放单、构成、来源、进度及回执。',
            )}
          </div>
        )}
        {payout.status === 'REJECTED' && (
          <Alert
            showIcon
            type="error"
            title={`${t('finance.payoutRejectReason', '退回原因')}：${payout.rejectReason || '—'}`}
          />
        )}
        {zero && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {t(
              'finance.payoutZeroNoPayment',
              '零应发无需发放，不维护收款资料、不提交复核、不生成付款单或零金额流水。',
            )}
          </div>
        )}
        {paid && (
          <Alert
            showIcon
            type="success"
            title={t(
              'finance.payoutAlreadyPaid',
              '已发放，保留回执，不重新开放付款',
            )}
          />
        )}
        {isUnknown && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'purchase.unknownBlockPayHint',
              '存在结果待核对交易，禁止重复支付，请先点击「核对原结果」',
            )}
          />
        )}
        {payout.status === 'APPROVED' &&
          !paid &&
          !isUnknown &&
          payout.blockReason && (
            <Alert showIcon type="warning" title={payout.blockReason} />
          )}
        {payout.status !== 'REJECTED' &&
          !zero &&
          !paid &&
          !isUnknown &&
          payout.status !== 'APPROVED' &&
          payout.blockReason && (
            <div className={`${styles.groupHint} !mb-0`} role="note">
              {payout.blockReason}
            </div>
          )}
        {payout.status === 'PENDING' && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {t('finance.payoutStatusPending', '待复核')}
          </div>
        )}

        <Panel title={t('finance.payoutInfoTitle', '发放单信息')}>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Fact label={t('finance.payoutNumberLabel', '发放单号')}>
              {number}
            </Fact>
            <Fact label={t('finance.payoutPersonLabel', '人员')}>
              {personName}
              {canOpenPayeeProfile && payeeId != null && (
                <span className="ml-2 text-xs">
                  <Link
                    to={`/team-manager/${isPayroll ? 'salesperson' : 'agent'}`}
                  >
                    {isPayroll
                      ? t('finance.payoutGoSalesperson', '前往销售档案')
                      : t('finance.payoutGoAgentProfile', '前往代理档案')}
                  </Link>
                </span>
              )}
            </Fact>
            <Fact label={t('finance.payoutMonth', '发放月')}>
              {businessMonthText(payout.payoutMonth)}
            </Fact>
            <Fact label={t('finance.payoutCompletionMonth', '完结归属月')}>
              {businessMonthText(payout.completionMonth)}
            </Fact>
            <Fact label={t('finance.payoutPlannedDate', '计划发放日')}>
              {businessDateText(payout.plannedPaymentDate)}
            </Fact>
            <Fact label={t('finance.payoutVersion', '发放单版本')}>
              V{payout.version}
            </Fact>
            <Fact label={t('finance.payoutSubmitter', '提交人')}>
              {payout.submitterName || '—'}
            </Fact>
            <Fact label={t('finance.payoutSubmittedAt', '提交时间')}>
              {payout.submittedAt ? dateText(payout.submittedAt) : '—'}
            </Fact>
            <Fact label={t('finance.payoutReviewer', '复核人')}>
              {payout.reviewerName || '—'}
            </Fact>
            <Fact label={t('finance.payoutReviewedAt', '复核时间')}>
              {payout.reviewedAt ? dateText(payout.reviewedAt) : '—'}
            </Fact>
            <Fact label={t('finance.payoutReviewRole', '复核角色')}>
              {payoutRoleLabel(t, payout.reviewRoleCode)}
            </Fact>
            {financeWriter && payout.paymentNumber && (
              <Fact label={t('finance.payoutPaymentNumberLabel', '付款单号')}>
                {canViewPayment && payout.paymentOrderId ? (
                  <Link
                    to={`${paymentPath}/${encodeURIComponent(String(payout.paymentOrderId))}?from=${paymentTab}`}
                  >
                    {payout.paymentNumber}
                  </Link>
                ) : (
                  payout.paymentNumber
                )}
              </Fact>
            )}
            {payout.rejectReason && (
              <Fact label={t('finance.payoutRejectReason', '退回原因')}>
                {payout.rejectReason}
              </Fact>
            )}
          </dl>
          {isSupplement && (
            <div className="mt-4 grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3">
              <strong className="text-sm">
                {t('finance.payoutSupplementInfoTitle', '补发关联')}
              </strong>
              {originalId != null && (
                <div className="text-sm">
                  {t('finance.payoutOriginalDoc', '原正常发放单')}：
                  <Link to={payoutDetailPath(kind, originalId)}>
                    {String(originalId)}
                  </Link>
                </div>
              )}
              {payout.supplementReason && (
                <div className="whitespace-pre-wrap text-sm">
                  {t('finance.payoutSupplementReason', '补发原因')}：
                  {payout.supplementReason}
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel title={t('finance.payoutCompositionTitle', '金额构成')}>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {isPayroll && (
              <>
                <Fact
                  label={t(
                    'finance.payoutBaseSalary',
                    '基本工资（生成时快照）（CNY）',
                  )}
                >
                  {cny((payout as Finance.SalesPayroll).baseSalary)}
                </Fact>
                <Fact
                  label={t(
                    'finance.payoutCommissionAmount',
                    '销售提成合计（CNY）',
                  )}
                >
                  {cny((payout as Finance.SalesPayroll).commissionAmount)}
                </Fact>
                <Fact
                  label={t(
                    'finance.payoutPaidBaseSalary',
                    '已发基本工资（CNY）',
                  )}
                >
                  {cny((payout as Finance.SalesPayroll).paidBaseSalary)}
                </Fact>
              </>
            )}
            <Fact label={t('finance.payoutAmount', '应发合计（CNY）')}>
              {cny(payout.amount)}
            </Fact>
            <Fact label={t('finance.payoutPaidAmount', '已实付（CNY）')}>
              {cny(payout.paidAmount)}
            </Fact>
            <Fact label={t('finance.payoutRemainingAmount', '剩余未发（CNY）')}>
              {cny(payout.remainingAmount)}
            </Fact>
            {!isPayroll && (
              <Fact label={t('finance.payoutAgentItemCount', '佣金笔数')}>
                {items.length}
              </Fact>
            )}
          </dl>
          <p className={`${styles.muted} mt-3 text-xs`}>
            {t(
              'finance.payoutNotPurchaseWriteoff',
              '人员工资及代理佣金按整单发放，不核销采购应付，也不重复扣减订单利润。',
            )}
          </p>
        </Panel>

        <Panel
          title={t('finance.payoutAccountTitle', '收款资料快照')}
          hint={t(
            'finance.payoutReadonlyNote',
            '已通过或已发放单据只读，不提供撤销、重建或释放来源。',
          )}
        >
          <dl className="grid gap-3 sm:grid-cols-3">
            <Fact label={t('finance.payoutAccountName', '收款户名')}>
              {payout.accountName || '—'}
            </Fact>
            <Fact label={t('finance.payoutBankName', '开户银行')}>
              {payout.bankName || '—'}
            </Fact>
            <Fact label={t('finance.payoutAccountNo', '收款账号')}>
              <span className="font-mono">{payout.accountNo || '—'}</span>
            </Fact>
          </dl>
        </Panel>

        <Panel title={t('finance.payoutItemsTitle', '来源订单明细')}>
          {items.length ? (
            <div className="mt-3 min-w-0 max-w-full">
              <ProTable<PayoutItem>
                rowKey="id"
                columns={itemColumns}
                dataSource={items}
                search={false}
                options={false}
                pagination={false}
                toolBarRender={false}
                cardProps={false}
                dateFormatter="string"
                scroll={{ x: isPayroll ? 980 : 1320 }}
              />
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t('finance.payoutNoItems', '暂无逐单来源')}
            />
          )}
        </Panel>

        {!isSupplement &&
          (relatedQuery.isPending || relatedQuery.error ? (
            <Panel
              title={t('finance.payoutSupplementReverseTitle', '关联补发单')}
            >
              <QueryStatus
                pending={relatedQuery.isPending}
                error={relatedQuery.error}
                retry={() => relatedQuery.refetch()}
              />
            </Panel>
          ) : relatedQuery.data?.records.length ? (
            <Panel
              title={t('finance.payoutSupplementReverseTitle', '关联补发单')}
            >
              <div className="mt-3 grid min-w-0 gap-2">
                {relatedQuery.data.records.map((row) => (
                  <div
                    key={String(row.id)}
                    className="flex flex-wrap items-center gap-3 rounded border border-[var(--ant-color-border-secondary)] px-3 py-2 text-sm"
                  >
                    <Link to={payoutDetailPath(kind, row.id)}>
                      {'payrollNumber' in row
                        ? row.payrollNumber
                        : row.payoutNumber}
                    </Link>
                    <span>{cny(row.amount)}</span>
                    <PayoutReviewStatusTag status={row.status} />
                    <PayoutPaymentStateTag state={row.paymentState} />
                  </div>
                ))}
                {relatedQuery.data.incomplete && (
                  <span className={styles.muted}>
                    {t(
                      'finance.payoutSupplementRemainingUnknown',
                      '已有补发记录未完整读取，请以服务端校验为准',
                    )}
                  </span>
                )}
              </div>
            </Panel>
          ) : null)}

        {transactionSection}

        <Panel title={t('finance.payoutChangesTitle', '操作历史')}>
          <div className="mt-3 min-w-0 max-w-full">
            {changesQuery.isPending || changesQuery.error ? (
              <QueryStatus
                pending={changesQuery.isPending}
                error={changesQuery.error}
                retry={() => changesQuery.refetch()}
              />
            ) : (
              <PayoutChangeTimeline changes={changesQuery.data?.records} />
            )}
          </div>
        </Panel>
      </div>

      {action && (
        <PayoutActionModal
          kind={kind}
          action={action}
          payout={payout}
          onClose={() => setAction(undefined)}
          onDone={onDone}
          onConflict={() => {
            void detailQuery.refetch();
          }}
        />
      )}
      {supplementing && (
        <SupplementModal
          kind={kind}
          payout={payout}
          onClose={() => setSupplementing(false)}
          onDone={(created) => {
            setSupplementing(false);
            history.push(payoutDetailPath(kind, created.id));
          }}
        />
      )}
    </WorkspacePage>
  );
}
