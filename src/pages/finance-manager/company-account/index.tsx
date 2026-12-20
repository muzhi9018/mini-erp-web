import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, App, Button, Card, Input, Select, Statistic, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import {
  changeCompanyAccountStatus,
  getCompanyAccountBalanceSummary,
  listAllCompanyAccounts,
  listCompanyAccounts,
} from '@/services/finance/companyAccount';
import { listAllCompanyAccountReconciliations } from '@/services/finance/companyAccountReconciliation';
import { statFundTransactions } from '@/services/finance/fundTransaction';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { useFinanceRefresh } from '../refresh';
import { useFinanceScopeKey, useFinanceWriter } from '../role';
import {
  accountStatusKey,
  cny,
  isVersionConflict,
  toCents,
  useFinanceText,
} from '../shared';
import AccountFormModal from './AccountFormModal';
import { ConfirmOpeningModal } from './OpeningModals';
import { companyAccountDetailPath } from './path';

type Filters = {
  title: string;
  accountNo: string;
  accountName: string;
  bankName: string;
  purpose?: Finance.AccountPurpose;
  status?: Finance.Status;
  opened?: boolean;
};

type AppliedFilters = Omit<Finance.CompanyAccountQuery, 'pageNum' | 'pageSize'>;

type ListCache = {
  scopeKey: string;
  draft: Filters;
  applied: AppliedFilters;
  page: number;
  scrollY: number;
  focusId?: string;
};

const emptyFilters: Filters = {
  title: '',
  accountNo: '',
  accountName: '',
  bankName: '',
};

let listCache: ListCache | undefined;

export default function CompanyAccountsPage() {
  const scopeKey = useFinanceScopeKey();
  return <CompanyAccounts key={scopeKey} />;
}

function CompanyAccounts() {
  const scopeKey = useFinanceScopeKey();
  const cached = listCache?.scopeKey === scopeKey ? listCache : undefined;
  const f = useFinanceText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const writer = useFinanceWriter();
  const { message, modal } = App.useApp();
  const refresh = useFinanceRefresh();
  const client = useQueryClient();
  const [draft, setDraft] = useState<Filters>(cached?.draft ?? emptyFilters);
  const [applied, setApplied] = useState<AppliedFilters>(cached?.applied ?? {});
  const [page, setPage] = useState(cached?.page ?? 1);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Finance.CompanyAccount>();
  const [opening, setOpening] = useState<Finance.CompanyAccount>();
  const focusRef = useRef<string | undefined>(cached?.focusId);
  const restoredRef = useRef(false);
  const stateRef = useRef({ draft, applied, page });
  stateRef.current = { draft, applied, page };
  const canQuery = hasPermission('finance-manager:company-account:query');
  const canBalance = hasPermission(
    'finance-manager:company-account:balance-query',
  );
  const canCreate =
    writer && hasPermission('finance-manager:company-account:create');
  const canUpdate =
    writer && hasPermission('finance-manager:company-account:update');
  const canStatus =
    writer && hasPermission('finance-manager:company-account:change-status');
  const canOpening =
    writer && hasPermission('finance-manager:company-account:opening');
  const canLedgerQuery = hasPermission(
    'finance-manager:fund-transaction:query',
  );
  const canReconciliationRead = hasPermission(
    'finance-manager:company-account:reconciliation',
  );
  const canComputeDifference =
    canReconciliationRead && (canQuery || canBalance);
  const canReview = hasPermission('finance-manager:sales-order-payment:query');
  const canPurchasePayment = hasPermission(
    'finance-manager:payment-order:query',
  );
  const canCompletion =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const canRead = canQuery || canBalance;
  useEffect(() => {
    if (canRead) return;
    const queryKey = ['company-accounts'];
    void client.cancelQueries({ queryKey });
    client.removeQueries({ queryKey });
  }, [canRead, client]);
  const params: Finance.CompanyAccountQuery = {
    pageNum: page,
    pageSize: 15,
    ...applied,
  };
  const query = useQuery({
    queryKey: ['company-accounts', params],
    queryFn: () => listCompanyAccounts(params),
    enabled: canRead,
    retry: false,
  });
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / 15));
  useEffect(() => {
    if (!query.isSuccess) return;
    if (page > pageCount) setPage(pageCount);
  }, [query.isSuccess, page, pageCount]);
  const summary = useQuery({
    queryKey: ['company-account-balance-summary'],
    queryFn: getCompanyAccountBalanceSummary,
    enabled: canBalance,
    retry: false,
  });
  const inflow = useQuery({
    queryKey: ['fund-stat', {}],
    queryFn: () => statFundTransactions({}),
    enabled: canLedgerQuery,
    retry: false,
  });
  // 接口缺口：后端暂无全局非零差额数量统计，这里按现有分页接口汇总全部账户的全部核对记录。
  const differences = useQuery({
    queryKey: ['company-account-difference-count'],
    queryFn: async () => {
      const accounts = await listAllCompanyAccounts();
      const lists = await Promise.all(
        accounts.map((account) =>
          listAllCompanyAccountReconciliations(account.id),
        ),
      );
      return lists.flat().filter((item) => {
        const cents = toCents(item.differenceAmount);
        return cents != null && cents !== 0n;
      }).length;
    },
    enabled: canComputeDifference,
    retry: false,
  });
  useEffect(() => {
    listCache = {
      scopeKey,
      draft,
      applied,
      page,
      scrollY: listCache?.scopeKey === scopeKey ? listCache.scrollY : 0,
      focusId: focusRef.current,
    };
  }, [scopeKey, draft, applied, page]);
  useEffect(() => {
    if (!query.isSuccess || !canRead || restoredRef.current) return;
    restoredRef.current = true;
    const saved = listCache?.scopeKey === scopeKey ? listCache : undefined;
    window.setTimeout(() => {
      if (saved?.scrollY) window.scrollTo({ top: saved.scrollY });
      const focusId = focusRef.current;
      if (!focusId) return;
      const target = Array.from(
        document.querySelectorAll<HTMLElement>('[data-account-focus]'),
      ).find((element) => element.dataset.accountFocus === focusId);
      target?.focus({ preventScroll: true });
      focusRef.current = undefined;
      if (listCache?.scopeKey === scopeKey) listCache.focusId = undefined;
    }, 0);
  }, [query.isSuccess, canRead, scopeKey]);
  const rememberListPosition = (focusId: string) => {
    focusRef.current = focusId;
    listCache = {
      scopeKey,
      ...stateRef.current,
      scrollY: window.scrollY,
      focusId,
    };
  };
  const refreshAccount = () => refresh(['account']);
  const submitQuery = () => {
    setApplied({
      title: draft.title.trim() || undefined,
      accountNo: draft.accountNo.trim() || undefined,
      accountName: draft.accountName.trim() || undefined,
      bankName: draft.bankName.trim() || undefined,
      purpose: draft.purpose,
      status: draft.status,
      opened: draft.opened,
    });
    setPage(1);
  };
  const reset = () => {
    setDraft(emptyFilters);
    setApplied({});
    setPage(1);
  };
  const toggleStatus = (account: Finance.CompanyAccount) => {
    const target = account.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
    modal.confirm({
      title: f(
        target === 'DISABLED' ? 'disableAccountTitle' : 'enableAccountTitle',
      ),
      content: f(
        target === 'DISABLED' ? 'accountStatusHint' : 'accountEnableHint',
      ),
      okText: f('confirm'),
      cancelText: f('cancel'),
      onOk: async () => {
        try {
          await changeCompanyAccountStatus({
            id: account.id,
            version: account.version,
            status: target,
          });
          message.success(f('accountStatusUpdated'));
          refreshAccount();
        } catch (cause) {
          message.error(
            isVersionConflict(cause)
              ? `${f('versionConflict')} ${f('versionReloadHint')}`
              : errorMessage(cause, f('actionFailed')),
          );
          refreshAccount();
        }
      },
    });
  };
  const flowSteps = [
    {
      key: 'reviews',
      label: f('reviewTitle'),
      hint: f('flowReviewHint'),
      to: '/finance-manager/sales-order-payment',
      enabled: canReview,
      delivered: true,
    },
    {
      key: 'completion',
      label: f('flowOrderCompletion'),
      hint: f('flowOrderCompletionHint'),
      to: '/sales-manager/sales-order',
      enabled: canCompletion,
      delivered: true,
    },
    {
      key: 'payments',
      label: f('flowPayments'),
      hint: f('flowPaymentsHint'),
      to: '/finance-manager/payment-order',
      enabled: canPurchasePayment,
      delivered: true,
    },
    {
      key: 'ledger',
      label: f('flowLedger'),
      hint: f('flowLedgerHint'),
      to: '/finance-manager/fund-transaction',
      enabled: canLedgerQuery,
      delivered: true,
    },
  ];
  const headers = [
    f('accountNameAndBank'),
    f('accountNoAndName'),
    ...(canBalance ? [f('openingBalance'), f('bookBalance')] : []),
    f('openingAndStatus'),
    f('actions'),
  ];
  return (
    <WorkspacePage
      title={f('companyAccountsTitle')}
      subtitle={f('companyAccountsSubtitle')}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setCreating(true)}
          >
            {f('companyAccountNew')}
          </Button>
        )
      }
    >
      <div className={styles.stack}>
        <nav
          className="flex flex-wrap gap-3"
          aria-label={f('financeFlowTitle')}
        >
          {flowSteps.map((step, index) => (
            <div
              key={step.key}
              className="flex min-w-40 items-center gap-2 rounded border border-current/10 px-3 py-2"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs">
                {index + 1}
              </span>
              <div>
                {step.to && step.enabled ? (
                  <Link to={step.to}>{step.label}</Link>
                ) : (
                  <Button
                    type="link"
                    size="small"
                    disabled
                    style={{ padding: 0, height: 'auto' }}
                  >
                    {step.label}
                  </Button>
                )}
                <div className={styles.muted}>
                  {step.hint}
                  {!step.delivered
                    ? ` · ${f('flowPendingDelivery')}`
                    : !step.enabled
                      ? ` · ${f('flowNoPermission')}`
                      : ''}
                </div>
              </div>
            </div>
          ))}
        </nav>
        {(summary.isError || inflow.isError || differences.isError) && (
          <Alert
            showIcon
            type="error"
            title={f('statLoadFailed')}
            description={
              <div className="flex flex-wrap gap-2">
                {summary.isError && (
                  <Button size="small" onClick={() => summary.refetch()}>
                    {f('retryStat', { name: f('totalBookBalance') })}
                  </Button>
                )}
                {inflow.isError && (
                  <Button size="small" onClick={() => inflow.refetch()}>
                    {f('retryStat', { name: f('statInflow') })}
                  </Button>
                )}
                {differences.isError && (
                  <Button size="small" onClick={() => differences.refetch()}>
                    {f('retryStat', { name: f('statDifference') })}
                  </Button>
                )}
              </div>
            }
          />
        )}
        {(canBalance || canLedgerQuery || canComputeDifference) && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {canBalance && (
              <>
                <Card size="small">
                  <Statistic
                    title={f('totalBookBalance')}
                    value={summary.data ? cny(summary.data.totalBalance) : '—'}
                  />
                  <div className={styles.muted}>
                    {f('totalBookBalanceHint')}
                  </div>
                </Card>
                <Card size="small">
                  <Statistic
                    title={f('openedAccounts')}
                    value={summary.data?.openedCount ?? '—'}
                  />
                  <div className={styles.muted}>{f('openedAccountsHint')}</div>
                </Card>
              </>
            )}
            {canLedgerQuery && (
              <Card size="small">
                <Statistic
                  title={f('statInflow')}
                  value={inflow.data ? cny(inflow.data.income) : '—'}
                />
                <div className={styles.muted}>{f('statInflowHint')}</div>
              </Card>
            )}
            {canComputeDifference && (
              <Card size="small">
                <Statistic
                  title={f('statDifference')}
                  value={differences.data ?? '—'}
                />
                <div className={styles.muted}>{f('statDifferenceHint')}</div>
              </Card>
            )}
          </div>
        )}
        <Alert showIcon type="info" title={f('companyAccountsHint')} />
        {canBalance && !canQuery && (
          <Alert showIcon type="warning" title={f('balanceQueryOnlyHint')} />
        )}
        {canQuery && !canBalance && (
          <Alert showIcon type="warning" title={f('noBalanceQueryHint')} />
        )}
        {canQuery && canBalance && !canLedgerQuery && (
          <Alert showIcon type="warning" title={f('noLedgerQueryHint')} />
        )}
        <section className={`${styles.panel} ${styles.listRows}`}>
          <div className={styles.filters}>
            <Input
              className={styles.search}
              aria-label={f('companyAccountName')}
              placeholder={f('companyAccountName')}
              maxLength={128}
              allowClear
              value={draft.title}
              onPressEnter={submitQuery}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
            />
            <Input
              aria-label={f('accountNo')}
              placeholder={f('accountNo')}
              maxLength={64}
              allowClear
              style={{ width: 170 }}
              value={draft.accountNo}
              onPressEnter={submitQuery}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  accountNo: event.target.value,
                }))
              }
            />
            <Input
              aria-label={f('accountName')}
              placeholder={f('accountName')}
              maxLength={128}
              allowClear
              style={{ width: 170 }}
              value={draft.accountName}
              onPressEnter={submitQuery}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  accountName: event.target.value,
                }))
              }
            />
            <Input
              aria-label={f('bankName')}
              placeholder={f('bankName')}
              maxLength={128}
              allowClear
              style={{ width: 170 }}
              value={draft.bankName}
              onPressEnter={submitQuery}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  bankName: event.target.value,
                }))
              }
            />
            <Select
              aria-label={f('purpose')}
              style={{ width: 130 }}
              allowClear
              placeholder={f('allPurposes')}
              value={draft.purpose}
              options={(
                [
                  ['RECEIPT', 'purposeReceipt'],
                  ['PAYMENT', 'purposePayment'],
                  ['BOTH', 'purposeBoth'],
                ] as const
              ).map(([value, key]) => ({ value, label: f(key) }))}
              onChange={(value) =>
                setDraft((current) => ({ ...current, purpose: value }))
              }
            />
            <Select
              aria-label={f('status')}
              style={{ width: 120 }}
              allowClear
              placeholder={f('allStatuses')}
              value={draft.status}
              options={(['ENABLED', 'DISABLED'] as const).map((value) => ({
                value,
                label: f(accountStatusKey(value)),
              }))}
              onChange={(value) =>
                setDraft((current) => ({ ...current, status: value }))
              }
            />
            <Select
              aria-label={f('opened')}
              style={{ width: 140 }}
              allowClear
              placeholder={f('allOpeningStates')}
              value={draft.opened}
              options={[
                { value: true, label: f('opened') },
                { value: false, label: f('notOpened') },
              ]}
              onChange={(value) =>
                setDraft((current) => ({ ...current, opened: value }))
              }
            />
            <Button type="primary" onClick={submitQuery}>
              {f('query')}
            </Button>
            <Button onClick={reset}>{f('reset')}</Button>
            <Button
              icon={<ReloadOutlined aria-hidden="true" />}
              onClick={() => {
                void query.refetch();
                if (canBalance) void summary.refetch();
                if (canLedgerQuery) void inflow.refetch();
                if (canComputeDifference) void differences.refetch();
              }}
            >
              {f('refresh')}
            </Button>
          </div>
          {canRead && query.data?.records.length ? (
            <>
              <GridTable
                minimum={1120}
                alignRight={canBalance ? [2, 3] : []}
                headers={headers}
              >
                {query.data.records.map((account) => (
                  <tr key={String(account.id)}>
                    <td>
                      <Link
                        to={companyAccountDetailPath(account.id)}
                        state={{ focusAccountId: String(account.id) }}
                        onClick={() => rememberListPosition(String(account.id))}
                      >
                        <strong>{account.title}</strong>
                      </Link>
                      <div className={styles.muted}>
                        {account.bankName}
                        {account.branchName ? ` · ${account.branchName}` : ''}
                      </div>
                    </td>
                    <td>
                      <span className="font-mono">{account.accountNo}</span>
                      <div className={styles.muted}>{account.accountName}</div>
                    </td>
                    {canBalance && (
                      <>
                        <td className="quote-right">
                          {cny(account.openingBalance)}
                        </td>
                        <td className="quote-right">
                          {cny(account.bookBalance)}
                        </td>
                      </>
                    )}
                    <td>
                      <Tag color={account.opened ? 'green' : 'default'}>
                        {f(account.opened ? 'opened' : 'notOpened')}
                      </Tag>
                      <Tag
                        color={
                          account.status === 'ENABLED' ? 'green' : 'default'
                        }
                      >
                        {f(accountStatusKey(account.status))}
                      </Tag>
                      <div className={styles.muted}>
                        {account.opened
                          ? f('cutoffValue', {
                              value: account.cutoffAt
                                ? dateText(account.cutoffAt)
                                : '—',
                            })
                          : f('notOpened')}
                      </div>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <Link
                          to={companyAccountDetailPath(account.id)}
                          state={{ focusAccountId: String(account.id) }}
                          data-account-focus={String(account.id)}
                          onClick={() =>
                            rememberListPosition(String(account.id))
                          }
                        >
                          {f('detail')}
                        </Link>
                        {canUpdate && account.opened && (
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setEditing(account)}
                          >
                            {f('edit')}
                          </Button>
                        )}
                        {canOpening && !account.opened && (
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setOpening(account)}
                          >
                            {f('confirmOpening')}
                          </Button>
                        )}
                        {canStatus && (
                          <Button
                            type="link"
                            size="small"
                            danger={account.status === 'ENABLED'}
                            onClick={() => toggleStatus(account)}
                          >
                            {f(
                              account.status === 'ENABLED'
                                ? 'disable'
                                : 'enable',
                            )}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </GridTable>
              <footer className={styles.listPager}>
                <span className={styles.muted}>
                  {f('recordCount', { count: query.data.total })}
                </span>
                <Paginator
                  page={page}
                  total={query.data.total}
                  onChange={setPage}
                />
              </footer>
            </>
          ) : (
            <QueryStatus
              pending={query.isPending && canRead}
              error={query.error}
              retry={() => query.refetch()}
              empty={query.isSuccess ? f('companyAccountsEmpty') : undefined}
            />
          )}
        </section>
      </div>
      {creating && (
        <AccountFormModal
          canCreate={canCreate}
          canUpdate={canUpdate}
          canOpening={canOpening}
          canBalance={canBalance}
          onClose={() => setCreating(false)}
          onSaved={refreshAccount}
        />
      )}
      {editing && (
        <AccountFormModal
          account={editing}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canOpening={canOpening}
          canBalance={canBalance}
          onClose={() => setEditing(undefined)}
          onSaved={refreshAccount}
        />
      )}
      {opening && (
        <ConfirmOpeningModal
          account={opening}
          onClose={() => setOpening(undefined)}
          onSaved={refreshAccount}
        />
      )}
    </WorkspacePage>
  );
}
