import { InfoCircleOutlined, PlusOutlined } from '@ant-design/icons';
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
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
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
} from '../shared';

export default function PaymentAccounts() {
  const t = useI18n();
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
      message.success(t('finance.statusUpdated', '配置状态已更新。'));
      client.invalidateQueries({ queryKey: ['payment-accounts'] });
      client.invalidateQueries({ queryKey: ['payment-account-options'] });
    },
    onError: (cause) => {
      message.error(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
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
      title: t('finance.accountTitle', '账户标题'),
      dataIndex: 'title',
      key: 'title',
      render: (_, account) => <strong>{account.title}</strong>,
    },
    {
      title: t('finance.accountNoName', '账号 / 户名'),
      key: 'accountNo',
      render: (_, account) => (
        <>
          <span className="font-mono">{account.accountNo}</span>
          <div className={`${styles.muted} mt-[2px]`}>
            {account.accountName}
          </div>
        </>
      ),
    },
    {
      title: t('finance.bank', '银行 / 分行'),
      key: 'bank',
      render: (_, account) => (
        <>
          {account.bankName || '—'}
          <div className={`${styles.muted} mt-[2px]`}>
            {[account.branchName, account.bankCode]
              .filter(Boolean)
              .join(' · ') || '—'}
          </div>
        </>
      ),
    },
    {
      title: t('finance.status', '状态'),
      dataIndex: 'status',
      key: 'status',
      render: (_, account) => <FinanceStatusText status={account.status} />,
    },
    ...(canUpdate || canStatus
      ? [
          {
            title: t('finance.actions', '操作'),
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
                    {t('finance.edit', '编辑')}
                  </Button>
                )}
                {canStatus && (
                  <Button
                    type="link"
                    size="small"
                    danger={account.status === 'ENABLED'}
                    onClick={() => {
                      const isDisabling = account.status === 'ENABLED';
                      modal.confirm({
                        centered: true,
                        width: 416,
                        maskClosable: false,
                        className: isDisabling ? undefined : 'erp-alert-info',
                        icon: isDisabling ? undefined : <InfoCircleOutlined />,
                        autoFocusButton: isDisabling ? 'cancel' : 'ok',
                        title: isDisabling
                          ? t('finance.disableTitle', '停用这项配置？')
                          : t('finance.enableTitle', '启用这项配置？'),
                        content: t(
                          'finance.statusHint',
                          '新增记录只可选择启用配置；历史资料继续保留。',
                        ),
                        okText: isDisabling
                          ? t('finance.confirmDisable', '确认停用')
                          : t('finance.confirmEnable', '确认启用'),
                        cancelText: t('finance.cancel', '取消'),
                        okButtonProps: isDisabling
                          ? { danger: true }
                          : undefined,
                        onOk: () =>
                          toggleMutation.mutate({
                            id: account.id,
                            version: account.version,
                            status: isDisabling ? 'DISABLED' : 'ENABLED',
                          }),
                      });
                    }}
                  >
                    {account.status === 'ENABLED'
                      ? t('finance.disable', '停用')
                      : t('finance.enable', '启用')}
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
      title={t('finance.accountsTitle', '收款账户')}
      subtitle={t(
        'finance.accountsSubtitle',
        '配置收款账户资料；历史收款保留当时的账户快照。',
      )}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setEditing(null)}
          >
            {t('finance.newAccount', '新增账户')}
          </Button>
        )
      }
    >
      <div className={`${styles.groupHint} !mb-0`} role="note">
        {t(
          'finance.accountsHint',
          '账号与银行代码按文本保存，保留前导零。此页不提供余额、资金流水或自动换汇；收款时仍需核对账户是否支持订单币种。',
        )}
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
            <span>{t('finance.titleFilter', '标题')}</span>
            <Input
              aria-label={t('finance.titleFilter', '标题')}
              placeholder={t('finance.titleFilter', '标题')}
              allowClear
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('finance.accountNo', '账号')}</span>
            <Input
              aria-label={t('finance.accountNo', '账号')}
              placeholder={t('finance.accountNo', '账号')}
              allowClear
              value={accountNo}
              onChange={(event) => setAccountNo(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('finance.accountName', '户名')}</span>
            <Input
              aria-label={t('finance.accountName', '户名')}
              placeholder={t('finance.accountName', '户名')}
              allowClear
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('finance.status', '状态')}</span>
            <Select
              aria-label={t('finance.status', '状态')}
              allowClear
              placeholder={t('finance.allStatuses', '全部状态')}
              value={status}
              options={(['ENABLED', 'DISABLED'] as const).map((item) => ({
                value: item,
                label: t(
                  `finance.${accountStatusKey(item)}`,
                  (financeZh as Record<string, string>)[accountStatusKey(item)],
                ),
              }))}
              onChange={setStatus}
            />
          </div>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {t('finance.query', '查询')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {t('finance.reset', '重置')}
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
            t,
            onChange: setPage,
          })}
          locale={{
            emptyText: (
              <FinanceTableEmpty
                error={query.error}
                retry={() => query.refetch()}
                empty={t(
                  'finance.accountsEmpty',
                  '暂无收款账户，新增并启用后可在订单收款中选择。',
                )}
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
  const t = useI18n();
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
      message.success(t('finance.saved', '配置已保存。'));
      onSaved();
    },
    onError: (cause) =>
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      ),
  });
  const requiredRule = {
    required: true,
    whitespace: true,
    message: t('finance.accountRequired', '请填写带 * 的必填资料。'),
  };
  return (
    <FinanceRecordModalForm<AccountFormValues>
      width={560}
      grid
      title={
        account
          ? t('finance.editAccount', '编辑收款账户')
          : t('finance.newAccount', '新增账户')
      }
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
        label={t('finance.accountTitle', '账户标题')}
        rules={[requiredRule]}
        fieldProps={{ maxLength: 128 }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="accountNo"
        label={t('finance.accountNo', '账号')}
        rules={[requiredRule]}
        fieldProps={{ maxLength: 64, className: 'font-mono' }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="accountName"
        label={t('finance.accountName', '户名')}
        rules={[requiredRule]}
        fieldProps={{ maxLength: 128 }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="bankName"
        label={t('finance.bankName', '银行')}
        rules={[requiredRule]}
        fieldProps={{ maxLength: 128 }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="bankCode"
        label={t('finance.bankCode', '银行代码')}
        fieldProps={{ maxLength: 32, className: 'font-mono' }}
        colProps={{ xs: 24, md: 12 }}
      />
      <ProFormText
        name="branchName"
        label={t('finance.branchName', '分行')}
        fieldProps={{ maxLength: 128 }}
        colProps={{ xs: 24, md: 12 }}
      />
      <div className="grid w-full gap-2 px-[6.5px]">
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t('finance.accountFormHint', '修改配置不改写已保存的历史收款快照。')}
        </div>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </FinanceRecordModalForm>
  );
}
