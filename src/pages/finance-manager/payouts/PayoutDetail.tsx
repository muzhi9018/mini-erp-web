import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, Link, useAccess, useParams } from '@umijs/max';
import { Alert, Button, Empty, Tag } from 'antd';
import { useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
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
  useFinanceText,
} from '@/pages/finance-manager/shared';
import { usePurchaseText } from '@/pages/purchase-manager/shared/ui';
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
  const f = useFinanceText();
  const p = usePurchaseText();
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
      <WorkspacePage title={f(titleKeys.title)}>
        <Alert showIcon type="warning" title={f('payoutNoAccess')} />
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
        title={f(titleKeys.title)}
        actions={
          <Button onClick={() => history.push(backTo)}>
            {f('payoutBack')}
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
    <Panel title={f('payoutTransactionsTitle')}>
      <p className={`${styles.muted} mb-2 text-sm`}>
        {f('payoutTransactionsHint')}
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
  const itemHeaders = isPayroll
    ? [
        f('payoutOrderNumber'),
        f('payoutCompletionTime'),
        f('payoutPostedAt'),
        f('payoutEntitledAmount'),
        f('payoutItemAmount'),
        f('payoutItemPaid'),
        f('payoutItemKind'),
      ]
    : [
        f('payoutOrderNumber'),
        f('payoutCustomer'),
        f('payoutCompletionTime'),
        f('payoutPostedAt'),
        f('payoutAgentA1'),
        f('payoutAgentA2'),
        f('payoutEntitledAmount'),
        f('payoutItemAmount'),
        f('payoutItemPaidAgent'),
        f('payoutItemKind'),
      ];

  return (
    <WorkspacePage
      title={number}
      subtitle={`${personName} · ${f('payoutMonth')} ${businessMonthText(payout.payoutMonth)} · ${f('payoutPlannedDate')} ${businessDateText(payout.plannedPaymentDate)}`}
      badge={
        <span className="inline-flex flex-wrap gap-1.5">
          <PayoutReviewStatusTag status={payout.status} />
          <PayoutPaymentStateTag state={payout.paymentState} />
        </span>
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => history.push(backTo)}>
            {f('payoutBack')}
          </Button>
          {canUpdate && (
            <Button onClick={() => setAction('receiver')}>
              {f('payoutActionAccount')}
            </Button>
          )}
          {canSubmit && (
            <Button type="primary" onClick={() => setAction('submit')}>
              {f('payoutActionSubmit')}
            </Button>
          )}
          {canReview && (
            <>
              <Button onClick={() => setAction('reject')}>
                {f('payoutActionReject')}
              </Button>
              <Button type="primary" onClick={() => setAction('approve')}>
                {f('payoutActionApprove')}
              </Button>
            </>
          )}
          {canSupplement && (
            <Button onClick={() => setSupplementing(true)}>
              {f('payoutActionSupplement')}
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
              {f('payoutViewPayment')}
            </Button>
          )}
          {canGoPayment && !paid && (
            <Button type="primary" onClick={goPayment}>
              {f(isUnknown ? 'payoutResolveUnknown' : 'payoutPayNow')}
            </Button>
          )}
          {!canGoPayment && canResolveUnknown && (
            <Button type="primary" onClick={goPayment}>
              {f('payoutResolveUnknown')}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        {!financeWriter && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {f('payoutSelfScopeHint')}
          </div>
        )}
        {payout.status === 'REJECTED' && (
          <Alert
            showIcon
            type="error"
            title={`${f('payoutRejectReason')}：${payout.rejectReason || '—'}`}
          />
        )}
        {zero && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {f('payoutZeroNoPayment')}
          </div>
        )}
        {paid && (
          <Alert showIcon type="success" title={f('payoutAlreadyPaid')} />
        )}
        {isUnknown && (
          <Alert showIcon type="warning" title={p('unknownBlockPayHint')} />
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
            {f('payoutStatusPending')}
          </div>
        )}

        <Panel title={f('payoutInfoTitle')}>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Fact label={f('payoutNumberLabel')}>{number}</Fact>
            <Fact label={f('payoutPersonLabel')}>
              {personName}
              {canOpenPayeeProfile && payeeId != null && (
                <span className="ml-2 text-xs">
                  <Link
                    to={`/team-manager/${isPayroll ? 'salesperson' : 'agent'}`}
                  >
                    {f(
                      isPayroll
                        ? 'payoutGoSalesperson'
                        : 'payoutGoAgentProfile',
                    )}
                  </Link>
                </span>
              )}
            </Fact>
            <Fact label={f('payoutMonth')}>
              {businessMonthText(payout.payoutMonth)}
            </Fact>
            <Fact label={f('payoutCompletionMonth')}>
              {businessMonthText(payout.completionMonth)}
            </Fact>
            <Fact label={f('payoutPlannedDate')}>
              {businessDateText(payout.plannedPaymentDate)}
            </Fact>
            <Fact label={f('payoutVersion')}>V{payout.version}</Fact>
            <Fact label={f('payoutSubmitter')}>
              {payout.submitterName || '—'}
            </Fact>
            <Fact label={f('payoutSubmittedAt')}>
              {payout.submittedAt ? dateText(payout.submittedAt) : '—'}
            </Fact>
            <Fact label={f('payoutReviewer')}>
              {payout.reviewerName || '—'}
            </Fact>
            <Fact label={f('payoutReviewedAt')}>
              {payout.reviewedAt ? dateText(payout.reviewedAt) : '—'}
            </Fact>
            <Fact label={f('payoutReviewRole')}>
              {payoutRoleLabel(f, payout.reviewRoleCode)}
            </Fact>
            {financeWriter && payout.paymentNumber && (
              <Fact label={f('payoutPaymentNumberLabel')}>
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
              <Fact label={f('payoutRejectReason')}>{payout.rejectReason}</Fact>
            )}
          </dl>
          {isSupplement && (
            <div className="mt-4 grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3">
              <strong className="text-sm">
                {f('payoutSupplementInfoTitle')}
              </strong>
              {originalId != null && (
                <div className="text-sm">
                  {f('payoutOriginalDoc')}：
                  <Link to={payoutDetailPath(kind, originalId)}>
                    {String(originalId)}
                  </Link>
                </div>
              )}
              {payout.supplementReason && (
                <div className="whitespace-pre-wrap text-sm">
                  {f('payoutSupplementReason')}：{payout.supplementReason}
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel title={f('payoutCompositionTitle')}>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {isPayroll && (
              <>
                <Fact label={f('payoutBaseSalary')}>
                  {cny((payout as Finance.SalesPayroll).baseSalary)}
                </Fact>
                <Fact label={f('payoutCommissionAmount')}>
                  {cny((payout as Finance.SalesPayroll).commissionAmount)}
                </Fact>
                <Fact label={f('payoutPaidBaseSalary')}>
                  {cny((payout as Finance.SalesPayroll).paidBaseSalary)}
                </Fact>
              </>
            )}
            <Fact label={f('payoutAmount')}>{cny(payout.amount)}</Fact>
            <Fact label={f('payoutPaidAmount')}>{cny(payout.paidAmount)}</Fact>
            <Fact label={f('payoutRemainingAmount')}>
              {cny(payout.remainingAmount)}
            </Fact>
            {!isPayroll && (
              <Fact label={f('payoutAgentItemCount')}>{items.length}</Fact>
            )}
          </dl>
          <p className={`${styles.muted} mt-3 text-xs`}>
            {f('payoutNotPurchaseWriteoff')}
          </p>
        </Panel>

        <Panel title={f('payoutAccountTitle')} hint={f('payoutReadonlyNote')}>
          <dl className="grid gap-3 sm:grid-cols-3">
            <Fact label={f('payoutAccountName')}>
              {payout.accountName || '—'}
            </Fact>
            <Fact label={f('payoutBankName')}>{payout.bankName || '—'}</Fact>
            <Fact label={f('payoutAccountNo')}>
              <span className="font-mono">{payout.accountNo || '—'}</span>
            </Fact>
          </dl>
        </Panel>

        <Panel title={f('payoutItemsTitle')}>
          {items.length ? (
            <div className="mt-3 min-w-0 max-w-full">
              <GridTable
                minimum={isPayroll ? 980 : 1320}
                alignRight={isPayroll ? [3, 4, 5] : [4, 5, 6, 7, 8]}
                headers={itemHeaders}
              >
                {items.map((item) => (
                  <tr key={String(item.id)}>
                    <td className={styles.listTitle}>
                      {canOpenOrder && item.orderId ? (
                        <Link to={orderDetailPath(item.orderId)}>
                          {item.orderNumber || String(item.orderId)}
                        </Link>
                      ) : (
                        <strong>{item.orderNumber || '—'}</strong>
                      )}
                      {isPayroll && (
                        <span className={styles.muted}>
                          {item.customerName || '—'}
                        </span>
                      )}
                    </td>
                    {!isPayroll && <td>{item.customerName || '—'}</td>}
                    <td className="whitespace-nowrap">
                      {item.completionTime
                        ? dateText(item.completionTime)
                        : '—'}
                    </td>
                    <td className="whitespace-nowrap">
                      {item.postedAt ? dateText(item.postedAt) : '—'}
                    </td>
                    {!isPayroll && (
                      <>
                        <td className="quote-right whitespace-nowrap">
                          {cny6(
                            (item as Finance.AgentPayoutItem)
                              .agentCommissionShare,
                          )}
                        </td>
                        <td className="quote-right whitespace-nowrap">
                          {cny6(
                            (item as Finance.AgentPayoutItem).agentProfitShare,
                          )}
                        </td>
                      </>
                    )}
                    <td className="quote-right whitespace-nowrap">
                      {cny(item.entitledAmount)}
                    </td>
                    <td className="quote-right whitespace-nowrap">
                      <strong>{cny(item.amount)}</strong>
                    </td>
                    <td className="quote-right whitespace-nowrap">
                      {cny(item.paidAmount)}
                    </td>
                    <td>
                      <Tag color={item.originalItemId ? 'orange' : 'default'}>
                        {f(
                          item.originalItemId
                            ? 'payoutItemKindSupplement'
                            : 'payoutItemKindNormal',
                        )}
                      </Tag>
                    </td>
                  </tr>
                ))}
              </GridTable>
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={f('payoutNoItems')}
            />
          )}
        </Panel>

        {!isSupplement &&
          (relatedQuery.isPending || relatedQuery.error ? (
            <Panel title={f('payoutSupplementReverseTitle')}>
              <QueryStatus
                pending={relatedQuery.isPending}
                error={relatedQuery.error}
                retry={() => relatedQuery.refetch()}
              />
            </Panel>
          ) : relatedQuery.data?.records.length ? (
            <Panel title={f('payoutSupplementReverseTitle')}>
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
                    {f('payoutSupplementRemainingUnknown')}
                  </span>
                )}
              </div>
            </Panel>
          ) : null)}

        {transactionSection}

        <Panel title={f('payoutChangesTitle')}>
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
