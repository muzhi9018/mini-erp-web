import { PlusOutlined } from '@ant-design/icons';
import {
  type ProColumns,
  ProFormText,
  ProTable,
} from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Button, Input, Select } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  changePaymentAccountStatus,
  createPaymentAccount,
  listPaymentAccounts,
  updatePaymentAccount,
} from '@/services/finance/paymentAccount';
import { errorMessage } from '@/utils/error';
import {
  accountStatusKey,
  createFinancePagination,
  FinanceRecordModalForm,
  FinanceStatusText,
  FinanceTableEmpty,
  useFinanceText,
} from '../shared';

export default function PaymentAccounts() {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const scopeKey = useFinanceScopeKey();
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [title, setTitle] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [accountName, setAccountName] = useState('');
  const [status, setStatus] = useState<Finance.Status>();
  const [applied, setApplied] = useState<{
    title?: string;
    accountNo?: string;
    accountName?: string;
    status?: Finance.Status;
  }>({});
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Finance.PaymentAccount | null>();
  const canCreate = hasPermission('finance-manager:payment-account:create');
  const canUpdate = hasPermission('finance-manager:payment-account:update');
  const canStatus = hasPermission('finance-manager:payment-account:status');
  const params: Finance.PaymentAccountQuery = {
    pageNum: page,
    pageSize: 15,
    ...applied,
  };
  const query = useQuery({
    queryKey: ['payment-accounts', scopeKey, params],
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
    setApplied({});
    setPage(1);
  };
  const applyQuery = () => {
    setApplied({
      title: title.trim() || undefined,
      accountNo: accountNo.trim() || undefined,
      accountName: accountName.trim() || undefined,
      status,
    });
    setPage(1);
  };
  const columns: ProColumns<Finance.PaymentAccount>[] = [
    {
      title: f('accountTitle'),
      dataIndex: 'title',
      key: 'title',
      render: (_, account) => <strong>{account.title}</strong>,
    },
    {
      title: f('accountNoName'),
      key: 'accountNo',
      render: (_, account) => (
        <>
          <span className="font-mono">{account.accountNo}</span>
          <div className={styles.muted}>{account.accountName}</div>
        </>
      ),
    },
    {
      title: f('bank'),
      key: 'bank',
      render: (_, account) => (
        <>
          {account.bankName || '—'}
          <div className={styles.muted}>
            {[account.branchName, account.bankCode]
              .filter(Boolean)
              .join(' · ') || '—'}
          </div>
        </>
      ),
    },
    {
      title: f('status'),
      dataIndex: 'status',
      key: 'status',
      render: (_, account) => <FinanceStatusText status={account.status} />,
    },
    ...(canUpdate || canStatus
      ? [
          {
            title: f('actions'),
            key: 'actions',
            valueType: 'option' as const,
            render: (_: unknown, account: Finance.PaymentAccount) => (
              <div className={styles.rowActions}>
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
                    {f(account.status === 'ENABLED' ? 'disable' : 'enable')}
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];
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
      <div className={`${styles.groupHint} !mb-0`} role="note">
        {f('accountsHint')}
      </div>
      <section className={`${styles.panel} ${styles.listRows}`}>
        <form
          className={`${styles.queryFilters} ${styles.evenFirst}`}
          onSubmit={(event) => {
            event.preventDefault();
            applyQuery();
          }}
        >
          <div className="erp-query-field">
            <span>{f('titleFilter')}</span>
            <Input
              aria-label={f('titleFilter')}
              placeholder={f('titleFilter')}
              allowClear
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{f('accountNo')}</span>
            <Input
              aria-label={f('accountNo')}
              placeholder={f('accountNo')}
              allowClear
              value={accountNo}
              onChange={(event) => setAccountNo(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{f('accountName')}</span>
            <Input
              aria-label={f('accountName')}
              placeholder={f('accountName')}
              allowClear
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{f('status')}</span>
            <Select
              aria-label={f('status')}
              allowClear
              placeholder={f('allStatuses')}
              value={status}
              options={(['ENABLED', 'DISABLED'] as const).map((item) => ({
                value: item,
                label: f(accountStatusKey(item)),
              }))}
              onChange={setStatus}
            />
          </div>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {f('query')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {f('reset')}
            </Button>
          </div>
        </form>
        <ProTable<Finance.PaymentAccount>
          className={styles.protoProTable}
          rowKey="id"
          columns={columns}
          dataSource={query.data?.records ?? []}
          loading={query.isFetching}
          options={false}
          dateFormatter="string"
          search={false}
          pagination={createFinancePagination({
            current: page,
            total: query.data?.total ?? 0,
            t: f,
            onChange: setPage,
          })}
          locale={{
            emptyText: (
              <FinanceTableEmpty
                error={query.error}
                retry={() => query.refetch()}
                empty={f('accountsEmpty')}
              />
            ),
          }}
          scroll={{ x: 900 }}
        />
      </section>
      {editing !== undefined && (
        <AccountModal
          key={editing ? `edit-${editing.id}` : 'create'}
          account={editing}
          onCancel={() => setEditing(undefined)}
          onSaved={() => {
            setEditing((current) =>
              current === editing ? undefined : current,
            );
            client.invalidateQueries({ queryKey: ['payment-accounts'] });
            client.invalidateQueries({ queryKey: ['payment-account-options'] });
          }}
        />
      )}
    </WorkspacePage>
  );
}

type AccountFormValues = {
  title: string;
  accountNo: string;
  accountName: string;
  bankName: string;
  bankCode?: string;
  branchName?: string;
};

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
  const [error, setError] = useState<string>();
  const mutation = useMutation({
    mutationFn: (values: AccountFormValues) => {
      const input: Finance.PaymentAccountInput = {
        title: values.title.trim(),
        accountNo: values.accountNo.trim(),
        accountName: values.accountName.trim(),
        bankCode: values.bankCode?.trim() || null,
        bankName: values.bankName.trim(),
        branchName: values.branchName?.trim() || null,
      };
      return account
        ? updatePaymentAccount({
            ...input,
            id: account.id,
            version: account.version,
          })
        : createPaymentAccount(input);
    },
    onSuccess: () => {
      message.success(f('saved'));
      onSaved();
    },
    onError: (cause) => setError(errorMessage(cause, f('actionFailed'))),
  });
  const requiredRule = {
    required: true,
    whitespace: true,
    message: f('accountRequired'),
  };
  return (
    <FinanceRecordModalForm<AccountFormValues>
      width={560}
      grid
      title={account ? f('editAccount') : f('newAccount')}
      saving={mutation.isPending}
      initialValues={{
        title: account?.title ?? '',
        accountNo: account?.accountNo ?? '',
        accountName: account?.accountName ?? '',
        bankName: account?.bankName ?? '',
        bankCode: account?.bankCode ?? '',
        branchName: account?.branchName ?? '',
      }}
      onClose={onCancel}
      onSave={(values) => {
        setError(undefined);
        return mutation.mutateAsync(values);
      }}
    >
      <ProFormText
        name="title"
        label={f('accountTitle')}
        rules={[requiredRule]}
        fieldProps={{ maxLength: 128 }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="accountNo"
        label={f('accountNo')}
        rules={[requiredRule]}
        fieldProps={{ maxLength: 64, className: 'font-mono' }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="accountName"
        label={f('accountName')}
        rules={[requiredRule]}
        fieldProps={{ maxLength: 128 }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="bankName"
        label={f('bankName')}
        rules={[requiredRule]}
        fieldProps={{ maxLength: 128 }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="bankCode"
        label={f('bankCode')}
        fieldProps={{ maxLength: 32, className: 'font-mono' }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="branchName"
        label={f('branchName')}
        fieldProps={{ maxLength: 128 }}
        colProps={{ xs: 24, md: 12 }}
      />
      <div className="grid w-full gap-2 px-[6.5px]">
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {f('accountFormHint')}
        </div>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </FinanceRecordModalForm>
  );
}
