import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button } from 'antd';
import { useEffect, useState } from 'react';
import { GridTable } from '@/components/GridTable';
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
  useFinanceText,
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
  const f = useFinanceText();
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
      <WorkspacePage title={f('payoutAgentTitle')}>
        <Alert showIcon type="warning" title={f('payoutNoAccess')} />
      </WorkspacePage>
    );
  }

  const paymentLink = (keyword: string) =>
    `${paymentPath}?tab=COMMISSION&keyword=${encodeURIComponent(keyword)}`;
  const inheritedMonth = clean.payoutMonth;

  return (
    <WorkspacePage
      title={f('payoutAgentTitle')}
      subtitle={f('payoutAgentSubtitle')}
      actions={
        <>
          {canGeneratePermission && (
            <Button type="primary" onClick={() => setGenerateOpen(true)}>
              {f('payoutAgentGenerateTitle')}
            </Button>
          )}
          {canOpenCommission && (
            <Button
              onClick={() => history.push('/finance-manager/agent-commission')}
            >
              {f('payoutViewAgentCommission')}
            </Button>
          )}
        </>
      }
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {financeWriter ? f('payoutRuleNotice') : f('payoutSelfScopeHint')}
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
                ? f(
                    Object.keys(clean).length
                      ? 'payoutEmptyFiltered'
                      : financeWriter
                        ? 'payoutNoGeneratedAgent'
                        : 'payoutNoGeneratedAgentSelf',
                  )
                : undefined
            }
            emptyAction={
              !listQuery.data?.records.length && Object.keys(clean).length ? (
                <Button onClick={resetFilters}>
                  {f('payoutResetFilters')}
                </Button>
              ) : undefined
            }
          >
            {listQuery.data?.records.length ? (
              <>
                <GridTable
                  minimum={960}
                  alignRight={[4]}
                  headers={payoutListHeaders(f, 'COMMISSION')}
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
                              {f('payoutItemKindSupplement')}
                            </span>
                          )}
                          {row.originalPayoutId == null && (
                            <span className={styles.muted}>
                              {f('payoutKindMonthlyFull')}
                            </span>
                          )}
                        </td>
                        <td>{row.agentName}</td>
                        <td className="whitespace-nowrap">
                          <strong>{businessMonthText(row.payoutMonth)}</strong>
                          <div className={styles.muted}>
                            {f('payoutCompletionShort', {
                              month: businessMonthText(row.completionMonth),
                            })}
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
