import { PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Select } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  errorMessage,
  Field,
  GridTable,
  Paginator,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  changePaymentAccountStatus,
  createPaymentAccount,
  listPaymentAccounts,
  updatePaymentAccount,
} from '@/services/finance/paymentAccount';
import { accountStatusKey, useFinanceText } from '../shared';

export default function PaymentAccounts() {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [title, setTitle] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [accountName, setAccountName] = useState('');
  const [status, setStatus] = useState<Finance.Status>();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Finance.PaymentAccount | null>();
  const canCreate = hasPermission('finance-manager:payment-account:create');
  const canUpdate = hasPermission('finance-manager:payment-account:update');
  const canStatus = hasPermission('finance-manager:payment-account:status');
  const params: Finance.PaymentAccountQuery = {
    pageNum: page,
    pageSize: 15,
    title: title.trim() || undefined,
    accountNo: accountNo.trim() || undefined,
    accountName: accountName.trim() || undefined,
    status,
  };
  const query = useQuery({
    queryKey: ['payment-accounts', params],
    queryFn: () => listPaymentAccounts(params),
    retry: false,
  });
  const toggleMutation = useMutation({
    mutationFn: changePaymentAccountStatus,
    onSuccess: () => {
      message.success(f('statusUpdated'));
      client.invalidateQueries({ queryKey: ['payment-accounts'] });
      client.invalidateQueries({ queryKey: ['payment-account-options'] });
    },
    onError: (cause) => {
      message.error(errorMessage(cause, f('actionFailed')));
      client.invalidateQueries({ queryKey: ['payment-accounts'] });
    },
  });
  const reset = () => {
    setTitle('');
    setAccountNo('');
    setAccountName('');
    setStatus(undefined);
    setPage(1);
  };
  return (
    <WorkspacePage
      title={f('accountsTitle')}
      subtitle={f('accountsSubtitle')}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setEditing(null)}
          >
            {f('newAccount')}
          </Button>
        )
      }
    >
      <section className={`${styles.panel} ${styles.quoteList}`}>
        <div className={styles.filters}>
          <Input
            className={styles.search}
            aria-label={f('accountTitle')}
            placeholder={f('accountTitle')}
            allowClear
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setPage(1);
            }}
          />
          <Input
            aria-label={f('accountNo')}
            placeholder={f('accountNo')}
            allowClear
            style={{ width: 190 }}
            value={accountNo}
            onChange={(event) => {
              setAccountNo(event.target.value);
              setPage(1);
            }}
          />
          <Input
            aria-label={f('accountName')}
            placeholder={f('accountName')}
            allowClear
            style={{ width: 190 }}
            value={accountName}
            onChange={(event) => {
              setAccountName(event.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label={f('status')}
            className="w-[130px]"
            allowClear
            placeholder={f('allStatuses')}
            value={status}
            options={(['ENABLED', 'DISABLED'] as const).map((value) => ({
              value,
              label: f(accountStatusKey(value)),
            }))}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <Button type="link" onClick={reset}>
            {f('reset')}
          </Button>
        </div>
        <Alert
          className="mx-4 mt-4"
          showIcon
          type="info"
          title={f('accountsHint')}
        />
        {query.data?.records.length ? (
          <>
            <GridTable
              minimum={900}
              headers={[
                f('accountTitle'),
                f('accountNoName'),
                f('bank'),
                f('status'),
                f('actions'),
              ]}
            >
              {query.data.records.map((account) => (
                <tr key={String(account.id)}>
                  <td>
                    <strong>{account.title}</strong>
                  </td>
                  <td>
                    <span className="font-mono">{account.accountNo}</span>
                    <div className={styles.muted}>{account.accountName}</div>
                  </td>
                  <td>
                    {account.bankName || '—'}
                    <div className={styles.muted}>
                      {[account.branchName, account.bankCode]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </div>
                  </td>
                  <td>
                    <span
                      className={
                        account.status === 'ENABLED'
                          ? 'text-green-600'
                          : styles.muted
                      }
                    >
                      {f(accountStatusKey(account.status))}
                    </span>
                  </td>
                  <td>
                    <div className={styles.templateActions}>
                      {canUpdate && (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => setEditing(account)}
                        >
                          {f('edit')}
                        </Button>
                      )}
                      {canStatus && (
                        <Button
                          type="link"
                          size="small"
                          danger={account.status === 'ENABLED'}
                          onClick={() =>
                            modal.confirm({
                              title: f(
                                account.status === 'ENABLED'
                                  ? 'disableTitle'
                                  : 'enableTitle',
                              ),
                              content: f('statusHint'),
                              okText: f('confirm'),
                              cancelText: f('cancel'),
                              onOk: () =>
                                toggleMutation.mutate({
                                  id: account.id,
                                  version: account.version,
                                  status:
                                    account.status === 'ENABLED'
                                      ? 'DISABLED'
                                      : 'ENABLED',
                                }),
                            })
                          }
                        >
                          {f(
                            account.status === 'ENABLED' ? 'disable' : 'enable',
                          )}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </GridTable>
            <footer className={styles.templatePager}>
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
        ) : query.data ? (
          <p className={`${styles.muted} px-4 py-10 text-center`}>
            {f('accountsEmpty')}
          </p>
        ) : (
          <QueryStatus
            pending={query.isPending}
            error={query.error}
            retry={() => query.refetch()}
          />
        )}
      </section>
      {editing !== undefined && (
        <AccountModal
          account={editing}
          onCancel={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            client.invalidateQueries({ queryKey: ['payment-accounts'] });
            client.invalidateQueries({ queryKey: ['payment-account-options'] });
          }}
        />
      )}
    </WorkspacePage>
  );
}

function AccountModal({
  account,
  onCancel,
  onSaved,
}: {
  account: Finance.PaymentAccount | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [title, setTitle] = useState(account?.title ?? '');
  const [accountNo, setAccountNo] = useState(account?.accountNo ?? '');
  const [accountName, setAccountName] = useState(account?.accountName ?? '');
  const [bankCode, setBankCode] = useState(account?.bankCode ?? '');
  const [bankName, setBankName] = useState(account?.bankName ?? '');
  const [branchName, setBranchName] = useState(account?.branchName ?? '');
  const [error, setError] = useState<string>();
  const mutation = useMutation({
    mutationFn: () => {
      const values: Finance.PaymentAccountInput = {
        title: title.trim(),
        accountNo: accountNo.trim(),
        accountName: accountName.trim(),
        bankCode: bankCode.trim() || null,
        bankName: bankName.trim() || null,
        branchName: branchName.trim() || null,
      };
      return account
        ? updatePaymentAccount({
            ...values,
            id: account.id,
            version: account.version,
          })
        : createPaymentAccount(values);
    },
    onSuccess: () => {
      message.success(f('saved'));
      onSaved();
    },
    onError: (cause) => setError(errorMessage(cause, f('actionFailed'))),
  });
  const submit = () => {
    if (
      !title.trim() ||
      !accountNo.trim() ||
      !accountName.trim() ||
      !bankName.trim()
    ) {
      setError(f('accountRequired'));
      return;
    }
    mutation.mutate();
  };
  return (
    <Modal
      open
      width={560}
      title={account ? f('editAccount') : f('newAccount')}
      onCancel={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel}>{f('cancel')}</Button>
          <Button type="primary" loading={mutation.isPending} onClick={submit}>
            {f('save')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <div className={styles.fields}>
          <Field label={f('accountTitle')} required>
            {(id) => (
              <Input
                id={id}
                maxLength={128}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            )}
          </Field>
          <Field label={f('accountNo')} required>
            {(id) => (
              <Input
                id={id}
                maxLength={64}
                value={accountNo}
                onChange={(event) => setAccountNo(event.target.value)}
              />
            )}
          </Field>
          <Field label={f('accountName')} required>
            {(id) => (
              <Input
                id={id}
                maxLength={128}
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
              />
            )}
          </Field>
          <Field label={f('bankName')} required>
            {(id) => (
              <Input
                id={id}
                maxLength={128}
                value={bankName}
                onChange={(event) => setBankName(event.target.value)}
              />
            )}
          </Field>
          <Field label={f('bankCode')}>
            {(id) => (
              <Input
                id={id}
                maxLength={32}
                value={bankCode ?? ''}
                onChange={(event) => setBankCode(event.target.value)}
              />
            )}
          </Field>
          <Field label={f('branchName')}>
            {(id) => (
              <Input
                id={id}
                maxLength={128}
                value={branchName ?? ''}
                onChange={(event) => setBranchName(event.target.value)}
              />
            )}
          </Field>
        </div>
        <Alert showIcon type="info" title={f('accountFormHint')} />
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
