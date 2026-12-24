import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button } from 'antd';
import { useEffect, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import {
  businessDateText,
  businessMonthText,
  cny,
} from '@/pages/finance-manager/shared';
import { listAgentPayouts } from '@/services/finance/payouts';
import {
  cleanPayoutFilter,
  loadPayoutListState,
  type PayoutListFilter,
  savePayoutListState,
} from '../payouts/listState';
import { payoutDetailPath } from '../payouts/path';
import {
  currentTaipeiMonth,
  PayoutCombinedStateTag,
  PayoutFilters,
  PayoutListFeedback,
  PayoutListFooter,
  PayoutRowActions,
  payoutListHeaders,
  payoutPaymentActions,
} from '../payouts/shared';
import AgentGenerateModal from './AgentGenerateModal';

const paymentPath = '/finance-manager/payment-order';

export default function AgentPayoutListPage() {
  const scopeKey = useFinanceScopeKey();
  return <AgentPayoutList key={scopeKey} scopeKey={scopeKey} />;
}

function AgentPayoutList({ scopeKey }: { scopeKey: string }) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const allowed = hasPermission('finance-manager:agent-payout:query');
  const canGeneratePermission =
    financeWriter && hasPermission('finance-manager:agent-payout:generate');
  const canPaymentQuery =
    financeWriter && hasPermission('finance-manager:payment-order:query');
  const canOpenOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const canOpenCommission = hasPermission(
    'finance-manager:agent-commission:query',
  );

  const [initial] = useState(() =>
    loadPayoutListState(scopeKey, 'agent-payout-page'),
  );
  const [draft, setDraft] = useState<PayoutListFilter>(initial.draft);
  const [applied, setApplied] = useState<PayoutListFilter>(initial.applied);
  const [page, setPage] = useState(initial.page);
  const [generateOpen, setGenerateOpen] = useState(false);

  useEffect(() => {
    savePayoutListState(scopeKey, 'agent-payout-page', {
      draft,
      applied,
      page,
    });
  }, [scopeKey, draft, applied, page]);

  const clean = cleanPayoutFilter(applied);
  const queryBase: Finance.AgentPayoutQuery = {
    ...(clean.payoutMonth ? { payoutMonth: clean.payoutMonth } : {}),
    ...(financeWriter && clean.personName
      ? { agentName: clean.personName }
      : {}),
    ...(clean.number ? { payoutNumber: clean.number } : {}),
    ...(clean.status ? { status: clean.status } : {}),
  };

  const listQuery = useQuery({
    queryKey: ['agent-payouts', scopeKey, queryBase, page],
    queryFn: () =>
      listAgentPayouts({ ...queryBase, pageNum: page, pageSize: 15 }),
    enabled: allowed,
    retry: false,
  });
  const applyFilters = () => {
    setApplied(cleanPayoutFilter(draft));
    setPage(1);
  };
  const resetFilters = () => {
    setDraft({});
    setApplied({});
    setPage(1);
  };

  if (!allowed) {
    return (
      <WorkspacePage title={t('finance.payoutAgentTitle', '代理发放')}>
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

  const paymentLink = (keyword: string) =>
    `${paymentPath}?tab=COMMISSION&keyword=${encodeURIComponent(keyword)}`;
  const inheritedMonth = clean.payoutMonth;

  return (
    <WorkspacePage
      title={t('finance.payoutAgentTitle', '代理发放')}
      subtitle={t(
        'finance.payoutAgentSubtitle',
        '上月完结订单佣金按代理汇总、次月 15 日整单全额发放。',
      )}
      actions={
        <>
          {canGeneratePermission && (
            <Button type="primary" onClick={() => setGenerateOpen(true)}>
              {t('finance.payoutAgentGenerateTitle', '生成月度佣金结算')}
            </Button>
          )}
          {canOpenCommission && (
            <Button
              onClick={() => history.push('/finance-manager/agent-commission')}
            >
              {t('finance.payoutViewAgentCommission', '查看代理佣金')}
            </Button>
          )}
        </>
      }
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {financeWriter
            ? t(
                'finance.payoutRuleNotice',
                '归完结月份、次月 15 日整单全额发放：11 月完结订单归入 12 月 15 日发放，12 月完结订单归入次年 1 月 15 日发放。已生成单据继续原单核对及支付，不提供普通撤销、释放来源或重建。',
              )
            : t(
                'finance.payoutSelfScopeHint',
                '当前为本人只读范围：仅展示本人发放单、构成、来源、进度及回执。',
              )}
        </div>

        <section
          className={`${styles.panel} ${styles.listRows} ${styles.payoutRows}`}
        >
          <PayoutFilters
            draft={draft}
            onChange={setDraft}
            canFilterPerson={financeWriter}
            onApply={applyFilters}
            onReset={resetFilters}
          />

          <PayoutListFeedback
            pending={listQuery.isPending}
            error={listQuery.error}
            retry={() => void listQuery.refetch()}
            empty={
              !listQuery.data?.records.length
                ? Object.keys(clean).length
                  ? t('finance.payoutEmptyFiltered', '暂无符合条件的发放单')
                  : financeWriter
                    ? t(
                        'finance.payoutNoGeneratedAgent',
                        '尚未生成任何代理佣金单',
                      )
                    : t(
                        'finance.payoutNoGeneratedAgentSelf',
                        '暂无本人佣金结算单',
                      )
                : undefined
            }
            emptyAction={
              !listQuery.data?.records.length && Object.keys(clean).length ? (
                <Button onClick={resetFilters}>
                  {t('finance.payoutResetFilters', '重置筛选')}
                </Button>
              ) : undefined
            }
          >
            {listQuery.data?.records.length ? (
              <>
                <GridTable
                  minimum={960}
                  alignRight={[4]}
                  headers={payoutListHeaders(t, 'COMMISSION')}
                >
                  {listQuery.data.records.map((row) => {
                    const actions = payoutPaymentActions(canPaymentQuery, row);
                    const keyword = row.paymentNumber || row.payoutNumber;
                    return (
                      <tr key={String(row.id)}>
                        <td className={styles.listTitle}>
                          <Link
                            className="min-h-9 leading-9"
                            to={payoutDetailPath('COMMISSION', row.id)}
                          >
                            {row.payoutNumber}
                          </Link>
                          {row.originalPayoutId != null && (
                            <span className={styles.muted}>
                              {t(
                                'finance.payoutItemKindSupplement',
                                '正向补发',
                              )}
                            </span>
                          )}
                          {row.originalPayoutId == null && (
                            <span className={styles.muted}>
                              {t(
                                'finance.payoutKindMonthlyFull',
                                '月度全额发放',
                              )}
                            </span>
                          )}
                        </td>
                        <td>{row.agentName}</td>
                        <td className="whitespace-nowrap">
                          <strong>{businessMonthText(row.payoutMonth)}</strong>
                          <div className={styles.muted}>
                            {t(
                              'finance.payoutCompletionShort',
                              '完结 {month}',
                              {
                                month: businessMonthText(row.completionMonth),
                              },
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap">
                          {row.plannedPaymentDate
                            ? businessDateText(row.plannedPaymentDate)
                            : '—'}
                        </td>
                        <td className="quote-right whitespace-nowrap">
                          <strong>{cny(row.amount)}</strong>
                        </td>
                        <td>
                          <PayoutCombinedStateTag
                            status={row.status}
                            paymentState={row.paymentState}
                          />
                        </td>
                        <td>
                          <PayoutRowActions
                            kind="COMMISSION"
                            id={row.id}
                            paymentOrderId={row.paymentOrderId}
                            canViewPayment={actions.canViewPayment}
                            canResolve={actions.canResolve}
                            canGoPay={actions.canGoPay}
                            paymentLink={paymentLink(keyword)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </GridTable>
                <PayoutListFooter
                  page={page}
                  total={listQuery.data.total}
                  onChange={setPage}
                />
              </>
            ) : null}
          </PayoutListFeedback>
        </section>
      </div>

      {generateOpen && (
        <AgentGenerateModal
          initialMonth={inheritedMonth ?? currentTaipeiMonth()}
          inherited={Boolean(inheritedMonth)}
          canGeneratePermission={canGeneratePermission}
          canOpenOrder={canOpenOrder}
          onClose={() => setGenerateOpen(false)}
          onFinished={async () => {
            await listQuery.refetch({ throwOnError: true });
          }}
        />
      )}
    </WorkspacePage>
  );
}
