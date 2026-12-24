import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useLocation, useParams } from '@umijs/max';
import { Alert, App, Button, Descriptions, Tag } from 'antd';
import { useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { Panel } from '@/components/Panel';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import {
  changeCompanyAccountStatus,
  getCompanyAccountDetail,
  listCompanyAccountChanges,
} from '@/services/finance/companyAccount';
import { getCompanyAccountOpening } from '@/services/finance/companyAccountOpening';
import { listCompanyAccountReconciliations } from '@/services/finance/companyAccountReconciliation';
import { listFundTransactions } from '@/services/finance/fundTransaction';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import FundDetailModal from '../fund-transaction/FundDetailModal';
import { LedgerTable, roleTextKey } from '../fund-transaction/shared';
import { useFinanceRefresh } from '../refresh';
import { useFinanceScopeKey, useFinanceWriter } from '../role';
import {
  accountStatusKey,
  cny,
  type FinanceTextKey,
  isVersionConflict,
} from '../shared';
import AccountFormModal from './AccountFormModal';
import { AccountReconciliationPanel } from './AccountReconciliationPanel';
import {
  AdjustOpeningModal,
  ConfirmOpeningModal,
  ReconciliationModal,
} from './OpeningModals';
import { companyAccountPath } from './path';

const purposeKeys: Record<string, FinanceTextKey> = {
  RECEIPT: 'purposeReceipt',
  PAYMENT: 'purposePayment',
  BOTH: 'purposeBoth',
};

const snapshotFields: [keyof Finance.CompanyAccountSnapshot, FinanceTextKey][] =
  [
    ['title', 'companyAccountName'],
    ['account_no', 'accountNo'],
    ['account_name', 'accountName'],
    ['bank_code', 'bankCode'],
    ['bank_name', 'bankName'],
    ['branch_name', 'branchName'],
    ['currency', 'currency'],
    ['purpose', 'purpose'],
    ['status', 'status'],
    ['remark', 'remark'],
  ];

export default function CompanyAccountDetailPage() {
  const scopeKey = useFinanceScopeKey();
  return <CompanyAccountDetail key={scopeKey} />;
}

function CompanyAccountDetail() {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const location = useLocation();
  const writer = useFinanceWriter();
  const { message, modal } = App.useApp();
  const refresh = useFinanceRefresh();
  const { id = '' } = useParams<{ id: string }>();
  const [changesPage, setChangesPage] = useState(1);
  const [reconciliationPage, setReconciliationPage] = useState(1);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [opening, setOpening] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [viewingTransaction, setViewingTransaction] = useState<Finance.Id>();
  const canQuery = hasPermission('finance-manager:company-account:query');
  const canBalance = hasPermission(
    'finance-manager:company-account:balance-query',
  );
  const canUpdate =
    writer && hasPermission('finance-manager:company-account:update');
  const canStatus =
    writer && hasPermission('finance-manager:company-account:change-status');
  const canOpening =
    writer && hasPermission('finance-manager:company-account:opening');
  const canReconciliationRead = hasPermission(
    'finance-manager:company-account:reconciliation',
  );
  const canReconciliationWrite =
    writer && hasPermission('finance-manager:company-account:reconciliation');
  const canLedgerQuery = hasPermission(
    'finance-manager:fund-transaction:query',
  );
  const canCorrect =
    writer && hasPermission('finance-manager:fund-transaction:correct');
  const canRefund =
    writer && hasPermission('finance-manager:fund-transaction:refund');
  const canRead = canQuery || canBalance;
  const accountQuery = useQuery({
    queryKey: ['company-account', id],
    queryFn: () => getCompanyAccountDetail(id),
    enabled: Boolean(id) && canRead,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const account = accountQuery.data;
  const openingQuery = useQuery({
    queryKey: ['company-account-opening', id],
    queryFn: () => getCompanyAccountOpening(id),
    enabled: Boolean(id) && canRead,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const changesQuery = useQuery({
    queryKey: ['company-account-changes', id, changesPage],
    queryFn: () => listCompanyAccountChanges(id, changesPage, 15),
    enabled: Boolean(id) && canQuery,
    retry: false,
  });
  const reconciliationQuery = useQuery({
    queryKey: ['company-account-reconciliations', id, reconciliationPage],
    queryFn: () =>
      listCompanyAccountReconciliations(id, reconciliationPage, 15),
    enabled: Boolean(id) && canReconciliationRead,
    retry: false,
  });
  const ledgerQuery = useQuery({
    queryKey: ['company-account-ledger', id, ledgerPage],
    queryFn: () =>
      listFundTransactions({
        accountId: id,
        pageNum: ledgerPage,
        pageSize: 15,
      }),
    enabled: Boolean(id) && canLedgerQuery,
    retry: false,
  });
  const roleName = (code?: string | null) => {
    if (!code) return '—';
    const key = roleTextKey(code);
    return key
      ? t(`finance.${key}`, (financeZh as Record<string, string>)[key])
      : code;
  };
  const toggleStatus = (target: Finance.Status) => {
    if (!account) return;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const restore = () => {
      window.setTimeout(() => {
        if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      }, 0);
    };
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
          refresh(['account']);
        } catch (cause) {
          message.error(
            isVersionConflict(cause)
              ? `${t('finance.versionConflict', '数据已被更新，请重新读取最新资料后核对。')} ${t('finance.versionReloadHint', '请重新读取最新资料后核对，未保存的输入会保留。')}`
              : errorMessage(
                  cause,
                  t('finance.actionFailed', '操作失败，请重试。'),
                ),
          );
          refresh(['account']);
        }
      },
    });
  };
  const snapshotText = (
    key: keyof Finance.CompanyAccountSnapshot,
    value: string | number | null | undefined,
  ) => {
    if (value == null || value === '') return '—';
    if (key === 'purpose' && typeof value === 'string' && purposeKeys[value])
      return t(
        `finance.${purposeKeys[value]}`,
        (financeZh as Record<string, string>)[purposeKeys[value]],
      );
    if (key === 'status' && (value === 'ENABLED' || value === 'DISABLED'))
      return t(
        `finance.${accountStatusKey(value)}`,
        (financeZh as Record<string, string>)[accountStatusKey(value)],
      );
    return String(value);
  };
  const changeLines = (change: Finance.CompanyAccountChange) => {
    const before = change.beforeData;
    const after = change.afterData;
    const lines: string[] = [];
    for (const [key, labelKey] of snapshotFields) {
      const beforeValue = before?.[key];
      const afterValue = after?.[key];
      if (before == null) {
        if (afterValue != null && afterValue !== '')
          lines.push(
            `${t(`finance.${labelKey}`, (financeZh as Record<string, string>)[labelKey])}: ${snapshotText(key, afterValue)}`,
          );
      } else if (String(beforeValue ?? '') !== String(afterValue ?? '')) {
        lines.push(
          `${t(`finance.${labelKey}`, (financeZh as Record<string, string>)[labelKey])}: ${snapshotText(key, beforeValue)} → ${snapshotText(key, afterValue)}`,
        );
      }
    }
    return lines.length
      ? lines
      : [t('finance.noSnapshotChanges', '无字段变化')];
  };
  if (!canRead) {
    return (
      <WorkspacePage title={t('finance.companyAccountDetailTitle', '账户详情')}>
        <Alert
          showIcon
          type="warning"
          title={t('finance.noAccess', '当前账号没有财务管理页面的访问权限。')}
        />
      </WorkspacePage>
    );
  }
  const actionButtons = account && (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        onClick={() => {
          const fromList = Boolean(
            (location.state as { focusAccountId?: string } | null)
              ?.focusAccountId,
          );
          if (fromList && window.history.length > 1) history.back();
          else history.push(companyAccountPath);
        }}
      >
        {t('finance.backToList', '返回列表')}
      </Button>
      {canUpdate && (
        <Button onClick={() => setEditing(true)}>
          {t('finance.edit', '编辑')}
        </Button>
      )}
      {canOpening && !account.opened && (
        <Button onClick={() => setOpening(true)}>
          {t('finance.confirmOpening', '确认期初')}
        </Button>
      )}
      {canOpening && account.opened && (
        <Button onClick={() => setAdjusting(true)}>
          {t('finance.openingAdjustTitle', '期初调整')}
        </Button>
      )}
      {canReconciliationRead && (
        <Button
          type="primary"
          disabled={!account.opened}
          title={
            account.opened
              ? undefined
              : t('finance.notOpenedHint', '请先确认期初后再办理余额核对。')
          }
          onClick={() => setReconciling(true)}
        >
          {t('finance.reconciliationTitle', '余额核对')}
        </Button>
      )}
      {canStatus && (
        <Button
          danger={account.status === 'ENABLED'}
          onClick={() =>
            toggleStatus(account.status === 'ENABLED' ? 'DISABLED' : 'ENABLED')
          }
        >
          {account.status === 'ENABLED'
            ? t('finance.disable', '停用')
            : t('finance.enable', '启用')}
        </Button>
      )}
    </div>
  );
  return (
    <WorkspacePage
      title={
        account?.title ?? t('finance.companyAccountDetailTitle', '账户详情')
      }
      subtitle={t(
        'finance.companyAccountDetailSubtitle',
        '公司 CNY 账户 · 账面余额以已登记结果为准',
      )}
      actions={actionButtons}
    >
      <div className={styles.stack}>
        {!canQuery && canBalance && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.balanceQueryOnlyHint',
              '当前仅获公司账户余额查询授权，可查看账户余额，不展示账户资料变更历史及资金流水、凭证、来源；余额核对按独立授权展示。',
            )}
          />
        )}
        {canQuery && !canLedgerQuery && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.noLedgerQueryHint',
              '当前未获资金流水查询授权，不展示账户流水明细。',
            )}
          />
        )}
        {canQuery && !canReconciliationRead && (
          <Alert
            showIcon
            type="info"
            title={t(
              'finance.reconciliationHiddenHint',
              '当前未获余额核对权限，不展示余额核对记录及入口。',
            )}
          />
        )}
        {accountQuery.isPending ? (
          <QueryStatus pending />
        ) : accountQuery.isError || !account ? (
          <QueryStatus
            error={accountQuery.error}
            retry={() => accountQuery.refetch()}
          />
        ) : (
          <>
            <Panel
              title={t('finance.accountInfo', '账户信息')}
              hint={t('finance.accountInfoHint', '公司 CNY 账户与启账资料')}
            >
              <Descriptions
                bordered
                size="small"
                column={{ xs: 1, md: 2, lg: 3 }}
                items={[
                  {
                    key: 'title',
                    label: t('finance.companyAccountName', '账户名称'),
                    children: account.title,
                  },
                  {
                    key: 'accountNo',
                    label: t('finance.accountNo', '账号'),
                    children: (
                      <span className="font-mono">{account.accountNo}</span>
                    ),
                  },
                  {
                    key: 'accountName',
                    label: t('finance.accountName', '户名'),
                    children: account.accountName,
                  },
                  {
                    key: 'bankName',
                    label: t('finance.bankName', '银行'),
                    children: account.bankName,
                  },
                  {
                    key: 'branchName',
                    label: t('finance.branchName', '分行'),
                    children: account.branchName ?? '—',
                  },
                  {
                    key: 'bankCode',
                    label: t('finance.bankCode', '银行代码'),
                    children: account.bankCode ?? '—',
                  },
                  {
                    key: 'purpose',
                    label: t('finance.purpose', '用途'),
                    children: t(
                      `finance.${purposeKeys[account.purpose] ?? 'purposeBoth'}`,
                      (financeZh as Record<string, string>)[
                        purposeKeys[account.purpose] ?? 'purposeBoth'
                      ],
                    ),
                  },
                  {
                    key: 'status',
                    label: t('finance.status', '状态'),
                    children: (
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
                    ),
                  },
                  {
                    key: 'currency',
                    label: t('finance.currency', '币种'),
                    children: 'CNY',
                  },
                  {
                    key: 'version',
                    label: t('finance.accountVersion', '资料版本'),
                    children: `V${account.version}`,
                  },
                  {
                    key: 'opened',
                    label: t('finance.opened', '已启账'),
                    children: (
                      <Tag color={account.opened ? 'green' : 'default'}>
                        {account.opened
                          ? t('finance.opened', '已启账')
                          : t('finance.notOpened', '尚未启账')}
                      </Tag>
                    ),
                  },
                  {
                    key: 'cutoffAt',
                    label: t('finance.cutoffAt', '启账截止时点'),
                    children:
                      account.opened && account.cutoffAt
                        ? dateText(account.cutoffAt)
                        : t('finance.notOpened', '尚未启账'),
                  },
                  ...(canBalance
                    ? [
                        {
                          key: 'openingBalance',
                          label: t('finance.openingBalance', '期初余额'),
                          children: account.opened
                            ? cny(account.openingBalance)
                            : t('finance.notOpened', '尚未启账'),
                        },
                        {
                          key: 'bookBalance',
                          label: t('finance.bookBalance', '账面余额'),
                          children: account.opened
                            ? cny(account.bookBalance)
                            : t('finance.notOpened', '尚未启账'),
                        },
                      ]
                    : []),
                  {
                    key: 'remark',
                    label: t('finance.remark', '备注'),
                    children: account.remark ?? '—',
                    span: 3,
                  },
                  ...(openingQuery.data?.opened
                    ? [
                        {
                          key: 'openingRemark',
                          label: t('finance.openingRemark', '启账说明'),
                          children: openingQuery.data.remark ?? '—',
                        },
                        {
                          key: 'openingRole',
                          label: t(
                            'finance.openingOperatorRole',
                            '启账操作角色',
                          ),
                          children: roleName(
                            openingQuery.data.operatorRoleCode,
                          ),
                        },
                        {
                          key: 'openingTime',
                          label: t(
                            'finance.openingConfirmedAt',
                            '启账记录时间',
                          ),
                          children: openingQuery.data.gmtCreate
                            ? dateText(openingQuery.data.gmtCreate)
                            : '—',
                        },
                      ]
                    : []),
                ]}
              />
              {openingQuery.isError && (
                <QueryStatus
                  error={openingQuery.error}
                  retry={() => openingQuery.refetch()}
                />
              )}
            </Panel>
            {canReconciliationRead && (
              <AccountReconciliationPanel
                query={reconciliationQuery}
                page={reconciliationPage}
                onPageChange={setReconciliationPage}
                canOpen={Boolean(account.opened)}
                onOpen={() => setReconciling(true)}
                formatRole={roleName}
              />
            )}
            {canLedgerQuery && (
              <Panel
                title={t('finance.accountLedgerTitle', '当前账户资金流水')}
                hint={t('finance.accountLedgerHint', '仅展示正式资金流水')}
                action={
                  <Link
                    to={`/finance-manager/fund-transaction?accountId=${encodeURIComponent(String(account.id))}&fromAccount=${encodeURIComponent(String(account.id))}&fromAccountTitle=${encodeURIComponent(account.title)}`}
                  >
                    {t('finance.openInLedger', '前往资金流水')}
                  </Link>
                }
              >
                {ledgerQuery.data?.records.length ? (
                  <>
                    <LedgerTable
                      records={ledgerQuery.data.records}
                      canBalance={canBalance}
                      onView={setViewingTransaction}
                    />
                    <footer className={styles.listPager}>
                      <span className={styles.muted}>
                        {t('finance.recordCount', '共 {count} 条', {
                          count: ledgerQuery.data.total,
                        })}
                      </span>
                      <Paginator
                        page={ledgerPage}
                        total={ledgerQuery.data.total}
                        onChange={setLedgerPage}
                      />
                    </footer>
                  </>
                ) : (
                  <QueryStatus
                    pending={ledgerQuery.isPending}
                    error={ledgerQuery.error}
                    retry={() => ledgerQuery.refetch()}
                    empty={
                      ledgerQuery.isSuccess
                        ? t(
                            'finance.ledgerEmpty',
                            '暂无符合条件的实际 CNY 流水。',
                          )
                        : undefined
                    }
                  />
                )}
              </Panel>
            )}
            {canQuery && (
              <Panel
                title={t('finance.changeHistoryTitle', '账户资料变更历史')}
              >
                {changesQuery.data?.records.length ? (
                  <>
                    <GridTable
                      minimum={760}
                      headers={[
                        t('finance.changeVersion', '版本'),
                        t('finance.changeTime', '变更时间'),
                        t('finance.operatorRole', '操作角色'),
                        t('finance.beforeAfterValues', '前后值'),
                      ]}
                    >
                      {changesQuery.data.records.map((change) => (
                        <tr key={String(change.id)}>
                          <td>
                            {change.beforeData
                              ? `V${change.beforeData.version} → V${change.afterData?.version ?? change.accountVersion}`
                              : `V${change.afterData?.version ?? 0}`}
                          </td>
                          <td>
                            {change.gmtCreate
                              ? dateText(change.gmtCreate)
                              : '—'}
                          </td>
                          <td>{roleName(change.operatorRoleCode)}</td>
                          <td>
                            {changeLines(change).map((line) => (
                              <div key={line} className={styles.prose}>
                                {line}
                              </div>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </GridTable>
                    <footer className={styles.listPager}>
                      <span className={styles.muted}>
                        {t('finance.recordCount', '共 {count} 条', {
                          count: changesQuery.data.total,
                        })}
                      </span>
                      <Paginator
                        page={changesPage}
                        total={changesQuery.data.total}
                        onChange={setChangesPage}
                      />
                    </footer>
                  </>
                ) : (
                  <QueryStatus
                    pending={changesQuery.isPending}
                    error={changesQuery.error}
                    retry={() => changesQuery.refetch()}
                    empty={
                      changesQuery.isSuccess
                        ? t('finance.noChangeHistory', '暂无账户资料变更记录。')
                        : undefined
                    }
                  />
                )}
              </Panel>
            )}
          </>
        )}
      </div>
      {account && editing && (
        <AccountFormModal
          account={account}
          canCreate={false}
          canUpdate={canUpdate}
          canOpening={false}
          canBalance={canBalance}
          onClose={() => setEditing(false)}
          onSaved={() => refresh(['account'])}
        />
      )}
      {account && opening && (
        <ConfirmOpeningModal
          account={account}
          onClose={() => setOpening(false)}
          onSaved={() => refresh(['account'])}
        />
      )}
      {account && adjusting && (
        <AdjustOpeningModal
          account={account}
          canVerify={canLedgerQuery}
          onClose={() => setAdjusting(false)}
          onSaved={() => refresh(['account', 'ledger'])}
        />
      )}
      {account && reconciling && (
        <ReconciliationModal
          accountId={account.id}
          canSave={canReconciliationWrite}
          onClose={() => setReconciling(false)}
          onSaved={() => refresh(['reconciliation'])}
        />
      )}
      {viewingTransaction && (
        <FundDetailModal
          id={viewingTransaction}
          canBalance={canBalance}
          canCorrect={canCorrect}
          canRefund={canRefund}
          onClose={() => setViewingTransaction(undefined)}
        />
      )}
    </WorkspacePage>
  );
}
