import { useQuery } from '@tanstack/react-query';
import { history, useAccess, useLocation, useParams } from '@umijs/max';
import { Alert, App, Button, Descriptions, Tag } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  errorMessage,
  GridTable,
  Paginator,
  Panel,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  changeCompanyAccountStatus,
  getCompanyAccountDetail,
  listCompanyAccountChanges,
} from '@/services/finance/companyAccount';
import { getCompanyAccountOpening } from '@/services/finance/companyAccountOpening';
import { listCompanyAccountReconciliations } from '@/services/finance/companyAccountReconciliation';
import { listFundTransactions } from '@/services/finance/fundTransaction';
import FundDetailModal from '../fund-transaction/FundDetailModal';
import { LedgerTable, roleTextKey } from '../fund-transaction/shared';
import { useFinanceRefresh } from '../refresh';
import { useFinanceScopeKey, useFinanceWriter } from '../role';
import {
  accountStatusKey,
  cny,
  type FinanceTextKey,
  isVersionConflict,
  useFinanceText,
} from '../shared';
import AccountFormModal from './AccountFormModal';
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
  const f = useFinanceText();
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
    return key ? f(key) : code;
  };
  const toggleStatus = (target: Finance.Status) => {
    if (!account) return;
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
          refresh(['account']);
        } catch (cause) {
          message.error(
            isVersionConflict(cause)
              ? `${f('versionConflict')} ${f('versionReloadHint')}`
              : errorMessage(cause, f('actionFailed')),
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
      return f(purposeKeys[value]);
    if (key === 'status' && (value === 'ENABLED' || value === 'DISABLED'))
      return f(accountStatusKey(value));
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
          lines.push(`${f(labelKey)}: ${snapshotText(key, afterValue)}`);
      } else if (String(beforeValue ?? '') !== String(afterValue ?? '')) {
        lines.push(
          `${f(labelKey)}: ${snapshotText(key, beforeValue)} → ${snapshotText(key, afterValue)}`,
        );
      }
    }
    return lines.length ? lines : [f('noSnapshotChanges')];
  };
  if (!canRead) {
    return (
      <WorkspacePage title={f('companyAccountDetailTitle')}>
        <Alert showIcon type="warning" title={f('noAccess')} />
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
        {f('backToList')}
      </Button>
      {canUpdate && (
        <Button onClick={() => setEditing(true)}>{f('edit')}</Button>
      )}
      {canOpening && !account.opened && (
        <Button onClick={() => setOpening(true)}>{f('confirmOpening')}</Button>
      )}
      {canOpening && account.opened && (
        <Button onClick={() => setAdjusting(true)}>
          {f('openingAdjustTitle')}
        </Button>
      )}
      {canReconciliationRead && (
        <Button
          type="primary"
          disabled={!account.opened}
          title={account.opened ? undefined : f('notOpenedHint')}
          onClick={() => setReconciling(true)}
        >
          {f('reconciliationTitle')}
        </Button>
      )}
      {canStatus && (
        <Button
          danger={account.status === 'ENABLED'}
          onClick={() =>
            toggleStatus(account.status === 'ENABLED' ? 'DISABLED' : 'ENABLED')
          }
        >
          {f(account.status === 'ENABLED' ? 'disable' : 'enable')}
        </Button>
      )}
    </div>
  );
  return (
    <WorkspacePage
      title={account?.title ?? f('companyAccountDetailTitle')}
      subtitle={f('companyAccountDetailSubtitle')}
      actions={actionButtons}
    >
      <div className={styles.stack}>
        {!canQuery && canBalance && (
          <Alert showIcon type="warning" title={f('balanceQueryOnlyHint')} />
        )}
        {canQuery && !canLedgerQuery && (
          <Alert showIcon type="warning" title={f('noLedgerQueryHint')} />
        )}
        {canQuery && !canReconciliationRead && (
          <Alert showIcon type="info" title={f('reconciliationHiddenHint')} />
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
            <Panel title={f('accountInfo')} hint={f('accountInfoHint')}>
              <Descriptions
                bordered
                size="small"
                column={{ xs: 1, md: 2, lg: 3 }}
                items={[
                  {
                    key: 'title',
                    label: f('companyAccountName'),
                    children: account.title,
                  },
                  {
                    key: 'accountNo',
                    label: f('accountNo'),
                    children: (
                      <span className="font-mono">{account.accountNo}</span>
                    ),
                  },
                  {
                    key: 'accountName',
                    label: f('accountName'),
                    children: account.accountName,
                  },
                  {
                    key: 'bankName',
                    label: f('bankName'),
                    children: account.bankName,
                  },
                  {
                    key: 'branchName',
                    label: f('branchName'),
                    children: account.branchName ?? '—',
                  },
                  {
                    key: 'bankCode',
                    label: f('bankCode'),
                    children: account.bankCode ?? '—',
                  },
                  {
                    key: 'purpose',
                    label: f('purpose'),
                    children: f(purposeKeys[account.purpose] ?? 'purposeBoth'),
                  },
                  {
                    key: 'status',
                    label: f('status'),
                    children: (
                      <Tag
                        color={
                          account.status === 'ENABLED' ? 'green' : 'default'
                        }
                      >
                        {f(accountStatusKey(account.status))}
                      </Tag>
                    ),
                  },
                  { key: 'currency', label: f('currency'), children: 'CNY' },
                  {
                    key: 'version',
                    label: f('accountVersion'),
                    children: `V${account.version}`,
                  },
                  {
                    key: 'opened',
                    label: f('opened'),
                    children: (
                      <Tag color={account.opened ? 'green' : 'default'}>
                        {f(account.opened ? 'opened' : 'notOpened')}
                      </Tag>
                    ),
                  },
                  {
                    key: 'cutoffAt',
                    label: f('cutoffAt'),
                    children:
                      account.opened && account.cutoffAt
                        ? dateText(account.cutoffAt)
                        : f('notOpened'),
                  },
                  ...(canBalance
                    ? [
                        {
                          key: 'openingBalance',
                          label: f('openingBalance'),
                          children: account.opened
                            ? cny(account.openingBalance)
                            : f('notOpened'),
                        },
                        {
                          key: 'bookBalance',
                          label: f('bookBalance'),
                          children: account.opened
                            ? cny(account.bookBalance)
                            : f('notOpened'),
                        },
                      ]
                    : []),
                  {
                    key: 'remark',
                    label: f('remark'),
                    children: account.remark ?? '—',
                    span: 3,
                  },
                  ...(openingQuery.data?.opened
                    ? [
                        {
                          key: 'openingRemark',
                          label: f('openingRemark'),
                          children: openingQuery.data.remark ?? '—',
                        },
                        {
                          key: 'openingRole',
                          label: f('openingOperatorRole'),
                          children: roleName(
                            openingQuery.data.operatorRoleCode,
                          ),
                        },
                        {
                          key: 'openingTime',
                          label: f('openingConfirmedAt'),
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
              <Panel
                title={f('reconciliationRecordsTitle')}
                hint={f('reconciliationRecordsHint')}
                action={
                  <Button
                    onClick={() => setReconciling(true)}
                    disabled={!account.opened}
                  >
                    {f('reconciliationTitle')}
                  </Button>
                }
              >
                {reconciliationQuery.data?.records.length ? (
                  <>
                    <GridTable
                      minimum={920}
                      alignRight={[1, 2, 3]}
                      headers={[
                        f('checkedAt'),
                        f('bankBalance'),
                        f('periodBookBalance'),
                        f('differenceAmount'),
                        f('reconciliationRemark'),
                        f('operatorRole'),
                      ]}
                    >
                      {reconciliationQuery.data.records.map((item) => (
                        <tr key={String(item.id)}>
                          <td>{dateText(item.checkedAt)}</td>
                          <td className="quote-right">
                            {cny(item.bankBalance)}
                          </td>
                          <td className="quote-right">
                            {cny(item.bookBalance)}
                          </td>
                          <td className="quote-right">
                            {cny(item.differenceAmount)}
                          </td>
                          <td>{item.remark ?? '—'}</td>
                          <td>{roleName(item.operatorRoleCode)}</td>
                        </tr>
                      ))}
                    </GridTable>
                    <footer className={styles.templatePager}>
                      <span className={styles.muted}>
                        {f('recordCount', {
                          count: reconciliationQuery.data.total,
                        })}
                      </span>
                      <Paginator
                        page={reconciliationPage}
                        total={reconciliationQuery.data.total}
                        onChange={setReconciliationPage}
                      />
                    </footer>
                  </>
                ) : (
                  <QueryStatus
                    pending={reconciliationQuery.isPending}
                    error={reconciliationQuery.error}
                    retry={() => reconciliationQuery.refetch()}
                    empty={
                      reconciliationQuery.isSuccess
                        ? f('reconciliationEmpty')
                        : undefined
                    }
                  />
                )}
              </Panel>
            )}
            {canLedgerQuery && (
              <Panel
                title={f('accountLedgerTitle')}
                hint={f('accountLedgerHint')}
              >
                {ledgerQuery.data?.records.length ? (
                  <>
                    <LedgerTable
                      records={ledgerQuery.data.records}
                      canBalance={canBalance}
                      onView={setViewingTransaction}
                    />
                    <footer className={styles.templatePager}>
                      <span className={styles.muted}>
                        {f('recordCount', { count: ledgerQuery.data.total })}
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
                    empty={ledgerQuery.isSuccess ? f('ledgerEmpty') : undefined}
                  />
                )}
              </Panel>
            )}
            {canQuery && (
              <Panel title={f('changeHistoryTitle')}>
                {changesQuery.data?.records.length ? (
                  <>
                    <GridTable
                      minimum={760}
                      headers={[
                        f('changeVersion'),
                        f('changeTime'),
                        f('operatorRole'),
                        f('beforeAfterValues'),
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
                    <footer className={styles.templatePager}>
                      <span className={styles.muted}>
                        {f('recordCount', { count: changesQuery.data.total })}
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
                      changesQuery.isSuccess ? f('noChangeHistory') : undefined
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
