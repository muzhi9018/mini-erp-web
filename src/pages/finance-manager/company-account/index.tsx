import { PlusOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, App, Button, Input, Select, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import {
  changeCompanyAccountStatus,
  getCompanyAccountBalanceSummary,
  listCompanyAccounts,
} from '@/services/finance/companyAccount';
import { statFundTransactions } from '@/services/finance/fundTransaction';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { useFinanceRefresh } from '../refresh';
import { useFinanceScopeKey, useFinanceWriter } from '../role';
import { accountStatusKey, cny, isVersionConflict } from '../shared';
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
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const writer = useFinanceWriter();
  const { message, modal } = App.useApp();
  const refresh = useFinanceRefresh();
  const client = useQueryClient();
  const [draft, setDraft] = useState<Filters>(cached?.draft ?? emptyFilters);
  const [applied, setApplied] = useState<AppliedFilters>(cached?.applied ?? {});
  const [page, setPage] = useState(cached?.page ?? 1);
  const [moreOpen, setMoreOpen] = useState(() =>
    Boolean(
      cached?.draft.bankName ||
        cached?.draft.purpose ||
        cached?.draft.status ||
        cached?.draft.opened !== undefined,
    ),
  );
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
    queryKey: ['company-accounts', scopeKey, params],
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
    queryKey: ['company-account-balance-summary', scopeKey],
    queryFn: getCompanyAccountBalanceSummary,
    enabled: canBalance,
    retry: false,
  });
  const inflow = useQuery({
    queryKey: ['fund-stat', scopeKey, {}],
    queryFn: () => statFundTransactions({}),
    enabled: canLedgerQuery,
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
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const restore = () => {
      window.setTimeout(() => {
        if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      }, 0);
    };
    const target = account.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
    modal.confirm({
      title:
        target === 'DISABLED'
          ? t('finance.disableAccountTitle', '停用公司账户？')
          : t('finance.enableAccountTitle', '启用公司账户？'),
      content: (
        <div className="space-y-1">
          <div className="font-medium">{account.title}</div>
          <div>
            {target === 'DISABLED'
              ? t(
                  'finance.accountStatusHint',
                  '停用后不可用于新的入账或付款选择；历史流水、凭证及原账户归属保持不变。',
                )
              : t(
                  'finance.accountEnableHint',
                  '启用后可用于新的入账或付款选择；历史流水及原账户归属保持不变。',
                )}
          </div>
        </div>
      ),
      okText: t('finance.confirm', '确认'),
      cancelText: t('finance.cancel', '取消'),
      okButtonProps: target === 'DISABLED' ? { danger: true } : undefined,
      afterClose: restore,
      onOk: async () => {
        try {
          await changeCompanyAccountStatus({
            id: account.id,
            version: account.version,
            status: target,
          });
          message.success(
            t('finance.accountStatusUpdated', '公司账户状态已更新。'),
          );
          refreshAccount();
        } catch (cause) {
          message.error(
            isVersionConflict(cause)
              ? `${t('finance.versionConflict', '数据已被更新，请重新读取最新资料后核对。')} ${t('finance.versionReloadHint', '请重新读取最新资料后核对，未保存的输入会保留。')}`
              : errorMessage(
                  cause,
                  t('finance.actionFailed', '操作失败，请重试。'),
                ),
          );
          refreshAccount();
        }
      },
    });
  };
  const flowSteps = [
    {
      key: 'reviews',
      label: t('finance.reviewTitle', '收款审核'),
      hint: t('finance.flowReviewHint', '确认客户付款 · 不入公司账'),
      to: '/finance-manager/sales-order-payment',
      enabled: canReview,
      delivered: true,
    },
    {
      key: 'completion',
      label: t('finance.flowOrderCompletion', '订单完结'),
      hint: t(
        'finance.flowOrderCompletionHint',
        '确认结算与成本 · 独立入账才增加余额',
      ),
      to: '/sales-manager/sales-order',
      enabled: canCompletion,
      delivered: true,
    },
    {
      key: 'payments',
      label: t('finance.flowPayments', '付款管理'),
      hint: t('finance.flowPaymentsHint', '统一付款单 · 财务执行'),
      to: '/finance-manager/payment-order',
      enabled: canPurchasePayment,
      delivered: true,
    },
    {
      key: 'ledger',
      label: t('finance.flowLedger', '资金流水'),
      hint: t('finance.flowLedgerHint', '追溯收支与余额'),
      to: '/finance-manager/fund-transaction',
      enabled: canLedgerQuery,
      delivered: true,
    },
  ];
  const headers = [
    t('finance.accountNameAndBank', '账户名称 / 银行'),
    t('finance.accountNoAndName', '账号 / 户名'),
    ...(canBalance
      ? [
          t('finance.openingBalance', '期初余额'),
          t('finance.bookBalance', '账面余额'),
        ]
      : []),
    t('finance.openingAndStatus', '启账 / 状态'),
    t('finance.actions', '操作'),
  ];
  return (
    <WorkspacePage
      title={t('finance.companyAccountsTitle', '公司账户')}
      subtitle={t(
        'finance.companyAccountsSubtitle',
        '管理公司 CNY 资金账户，按已登记收支核对账面余额。',
      )}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setCreating(true)}
          >
            {t('finance.companyAccountNew', '新增公司账户')}
          </Button>
        )
      }
    >
      <div className={styles.stack}>
        <nav
          className={styles.flowBar}
          aria-label={t('finance.financeFlowTitle', '财务业务流程')}
        >
          {flowSteps.map((step, index) => (
            <div key={step.key} className={styles.flowStep}>
              <span className={styles.flowStepNumber}>{index + 1}</span>
              <div className="min-w-0">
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
                    ? ` · ${t('finance.flowPendingDelivery', '后续阶段交付')}`
                    : !step.enabled
                      ? ` · ${t('finance.flowNoPermission', '无权限访问')}`
                      : ''}
                </div>
              </div>
            </div>
          ))}
        </nav>
        {(summary.isError || inflow.isError) && (
          <Alert
            showIcon
            type="error"
            title={t('finance.statLoadFailed', '统计加载失败，请重试。')}
            description={
              <div className="flex flex-wrap gap-2">
                {summary.isError && (
                  <Button size="small" onClick={() => summary.refetch()}>
                    {t('finance.retryStat', '重试{name}', {
                      name: t('finance.totalBookBalance', '账面总余额'),
                    })}
                  </Button>
                )}
                {inflow.isError && (
                  <Button size="small" onClick={() => inflow.refetch()}>
                    {t('finance.retryStat', '重试{name}', {
                      name: t('finance.statInflow', '登记流入（含更正）'),
                    })}
                  </Button>
                )}
              </div>
            }
          />
        )}
        {(canBalance || canLedgerQuery || canComputeDifference) && (
          <div className={styles.stats} data-testid="company-account-stats">
            {canBalance && (
              <>
                <div className={styles.stat}>
                  <span>{t('finance.totalBookBalance', '账面总余额')}</span>
                  <strong>
                    {summary.data ? cny(summary.data.totalBalance) : '—'}
                  </strong>
                  <small>
                    {t('finance.totalBookBalanceHint', '仅公司 CNY 账户')}
                  </small>
                </div>
                <div className={styles.stat}>
                  <span>{t('finance.openedAccounts', '已启账账户')}</span>
                  <strong>{summary.data?.openedCount ?? '—'}</strong>
                  <small>
                    {t('finance.openedAccountsHint', '期初不计经营收入')}
                  </small>
                </div>
              </>
            )}
            {canLedgerQuery && (
              <div className={styles.stat}>
                <span>{t('finance.statInflow', '登记流入（含更正）')}</span>
                <strong>{inflow.data ? cny(inflow.data.income) : '—'}</strong>
                <small>
                  {t('finance.statInflowHint', '含退款与更正，不含期初')}
                </small>
              </div>
            )}
            {canComputeDifference && (
              <div className={styles.stat}>
                <span>{t('finance.statDifference', '待核对差异')}</span>
                <strong>—</strong>
                <small>
                  {t(
                    'finance.statDifferenceBlockedHint',
                    '暂不可用 · 回来源补录或更正',
                  )}
                </small>
              </div>
            )}
          </div>
        )}
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'finance.companyAccountsHint',
            '公司账户与服务商收款账户分别维护。账面余额不是实时银行余额；待复核及待付款金额不提前扣账。',
          )}
        </div>
        {canBalance && !canQuery && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.balanceQueryOnlyHint',
              '当前仅获公司账户余额查询授权，可查看账户余额，不展示账户资料变更历史及资金流水、凭证、来源；余额核对按独立授权展示。',
            )}
          />
        )}
        {canQuery && !canBalance && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.noBalanceQueryHint',
              '当前仅获账户资料查询授权，不展示账户余额。',
            )}
          />
        )}
        {canQuery && canBalance && !canLedgerQuery && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.noLedgerQueryHint',
              '当前未获资金流水查询授权，不展示账户流水明细。',
            )}
          />
        )}
        <section
          className={`${styles.panel} ${styles.listRows} ${styles.protoTableRows}`}
        >
          <form
            className={styles.queryFilters}
            onSubmit={(event) => {
              event.preventDefault();
              submitQuery();
            }}
          >
            <div className="erp-query-field">
              <span>{t('finance.companyAccountName', '账户名称')}</span>
              <Input
                aria-label={t('finance.companyAccountName', '账户名称')}
                placeholder={t('finance.companyAccountName', '账户名称')}
                maxLength={128}
                allowClear
                value={draft.title}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
              />
            </div>
            <div className="erp-query-field">
              <span>{t('finance.accountNo', '账号')}</span>
              <Input
                aria-label={t('finance.accountNo', '账号')}
                placeholder={t('finance.accountNo', '账号')}
                maxLength={64}
                allowClear
                value={draft.accountNo}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    accountNo: event.target.value,
                  }))
                }
              />
            </div>
            <div className="erp-query-field">
              <span>{t('finance.counterpartyContact', '往来对象 / 人员')}</span>
              <Input
                aria-label={t('finance.accountName', '户名')}
                placeholder={t('finance.accountName', '户名')}
                maxLength={128}
                allowClear
                value={draft.accountName}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    accountName: event.target.value,
                  }))
                }
              />
            </div>
            <div className="erp-query-actions">
              <Button type="primary" htmlType="submit">
                {t('finance.query', '查询')}
              </Button>
              <Button htmlType="button" onClick={reset}>
                {t('finance.reset', '重置')}
              </Button>
              <Button
                type="link"
                htmlType="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
              >
                {moreOpen
                  ? t('finance.collapseMoreFilters', '收起精确条件')
                  : t('finance.moreFiltersLabel', '更多精确条件')}
              </Button>
            </div>
            {moreOpen && (
              <div className="flex basis-full flex-wrap items-end gap-4 border-t border-[var(--ant-color-border-secondary)] pt-3">
                <div className="erp-query-field !max-w-none">
                  <span>{t('finance.bankName', '银行')}</span>
                  <Input
                    aria-label={t('finance.bankName', '银行')}
                    placeholder={t('finance.bankName', '银行')}
                    maxLength={128}
                    allowClear
                    style={{ width: 170 }}
                    value={draft.bankName}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        bankName: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="erp-query-field !max-w-none">
                  <span>{t('finance.purpose', '用途')}</span>
                  <Select
                    aria-label={t('finance.purpose', '用途')}
                    style={{ width: 130 }}
                    allowClear
                    placeholder={t('finance.allPurposes', '全部用途')}
                    value={draft.purpose}
                    options={(
                      [
                        ['RECEIPT', 'purposeReceipt'],
                        ['PAYMENT', 'purposePayment'],
                        ['BOTH', 'purposeBoth'],
                      ] as const
                    ).map(([value, key]) => ({
                      value,
                      label: t(
                        `finance.${key}`,
                        (financeZh as Record<string, string>)[key],
                      ),
                    }))}
                    onChange={(value) =>
                      setDraft((current) => ({ ...current, purpose: value }))
                    }
                  />
                </div>
                <div className="erp-query-field !max-w-none">
                  <span>{t('finance.status', '状态')}</span>
                  <Select
                    aria-label={t('finance.status', '状态')}
                    style={{ width: 120 }}
                    allowClear
                    placeholder={t('finance.allStatuses', '全部状态')}
                    value={draft.status}
                    options={(['ENABLED', 'DISABLED'] as const).map(
                      (value) => ({
                        value,
                        label: t(
                          `finance.${accountStatusKey(value)}`,
                          (financeZh as Record<string, string>)[
                            accountStatusKey(value)
                          ],
                        ),
                      }),
                    )}
                    onChange={(value) =>
                      setDraft((current) => ({ ...current, status: value }))
                    }
                  />
                </div>
                <div className="erp-query-field !max-w-none">
                  <span>{t('finance.opened', '已启账')}</span>
                  <Select
                    aria-label={t('finance.opened', '已启账')}
                    style={{ width: 140 }}
                    allowClear
                    placeholder={t('finance.allOpeningStates', '全部启账状态')}
                    value={draft.opened}
                    options={[
                      {
                        value: true,
                        label: t('finance.opened', '已启账'),
                      },
                      {
                        value: false,
                        label: t('finance.notOpened', '尚未启账'),
                      },
                    ]}
                    onChange={(value) =>
                      setDraft((current) => ({ ...current, opened: value }))
                    }
                  />
                </div>
              </div>
            )}
          </form>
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
                        <td className="quote-right whitespace-nowrap">
                          {cny(account.openingBalance)}
                        </td>
                        <td className="quote-right whitespace-nowrap">
                          {cny(account.bookBalance)}
                        </td>
                      </>
                    )}
                    <td>
                      <Tag color={account.opened ? 'green' : 'default'}>
                        {account.opened
                          ? t('finance.opened', '已启账')
                          : t('finance.notOpened', '尚未启账')}
                      </Tag>
                      <Tag
                        color={
                          account.status === 'ENABLED' ? 'green' : 'default'
                        }
                      >
                        {t(
                          `finance.${accountStatusKey(account.status)}`,
                          (financeZh as Record<string, string>)[
                            accountStatusKey(account.status)
                          ],
                        )}
                      </Tag>
                      <div className={styles.muted}>
                        {account.opened
                          ? t('finance.cutoffValue', '启账于 {value}', {
                              value: account.cutoffAt
                                ? dateText(account.cutoffAt)
                                : '—',
                            })
                          : t('finance.notOpened', '尚未启账')}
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
                          {t('finance.detail', '详情')}
                        </Link>
                        {canUpdate && account.opened && (
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setEditing(account)}
                          >
                            {t('finance.edit', '编辑')}
                          </Button>
                        )}
                        {canOpening && !account.opened && (
                          <Button
                            type="link"
                            size="small"
                            onClick={() => setOpening(account)}
                          >
                            {t('finance.confirmOpening', '确认期初')}
                          </Button>
                        )}
                        {canStatus && (
                          <Button
                            type="link"
                            size="small"
                            danger={account.status === 'ENABLED'}
                            onClick={() => toggleStatus(account)}
                          >
                            {account.status === 'ENABLED'
                              ? t('finance.disable', '停用')
                              : t('finance.enable', '启用')}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </GridTable>
              <footer className={styles.listPager}>
                <span className={styles.muted}>
                  {t('finance.recordCount', '共 {count} 条', {
                    count: query.data.total,
                  })}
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
              empty={
                query.isSuccess
                  ? Object.values(applied).some(
                      (value) => value !== undefined && value !== '',
                    )
                    ? t(
                        'finance.companyAccountsNoMatch',
                        '没有符合条件的公司账户。',
                      )
                    : t(
                        'finance.companyAccountsEmpty',
                        '暂无公司账户，新增并启账后可用于实际收付款。',
                      )
                  : undefined
              }
              emptyAction={
                query.isSuccess &&
                Object.values(applied).some(
                  (value) => value !== undefined && value !== '',
                ) ? (
                  <Button onClick={reset}>{t('finance.reset', '重置')}</Button>
                ) : undefined
              }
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
