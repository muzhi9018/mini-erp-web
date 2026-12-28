import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  Checkbox,
  DatePicker,
  Input,
  Modal,
  Radio,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { QueryStatus } from '@/components/QueryStatus';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  centsText,
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import VoucherUpload, {
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import { PaymentExecutionStatusTag } from '@/pages/purchase-manager/shared/ui';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { getCompanyAccountBalance } from '@/services/finance/companyAccount';
import {
  arrangeProblemPayment,
  getProblemPayments,
  recordOfflineProblemPayment,
} from '@/services/sales/salesOrderProblem';
import { FUND_TRANSACTION_VOUCHER_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';
import { currencySymbol } from '@/utils/money';
import { isReloadableProblemError } from '../shared';

export function ArrangeCompensationModal({
  problem,
  onCancel,
  onSaved,
  onExecutePayment,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: () => void;
  onExecutePayment: (paymentId: Finance.Id) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message } = App.useApp();
  const scopeKey = useUserScopeKey();
  const refreshFinance = useFinanceRefresh();
  useRestoreFocus();

  const paymentsQuery = useQuery({
    queryKey: ['sales-order-problem-payments', scopeKey, problem.id],
    queryFn: () => getProblemPayments(problem.id),
    retry: false,
    refetchOnMount: 'always',
  });

  const canReadAccounts =
    hasPermission('finance-manager:company-account:query') ||
    hasPermission('finance-manager:company-account:balance-query') ||
    hasPermission('finance-manager:fund-transaction:query');
  const canBalance = hasPermission(
    'finance-manager:company-account:balance-query',
  );

  const accountsQuery = useCompanyAccountOptions('PAYMENT', {
    scopeKey,
    enabled: canReadAccounts,
  });

  const [mode, setMode] = useState<'ARRANGE' | 'OFFLINE'>('ARRANGE');
  const [continueExecute, setContinueExecute] = useState(false);
  const [payeeName, setPayeeName] = useState(problem.customerName ?? '');
  const [accountName, setAccountName] = useState(problem.customerName ?? '');
  const [bankName, setBankName] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [amountRaw, setAmountRaw] = useState(() =>
    problem.schedulableCompensationAmount != null &&
    problem.schedulableCompensationAmount > 0
      ? String(problem.schedulableCompensationAmount)
      : '',
  );
  const [remark, setRemark] = useState('');
  const [accountId, setAccountId] = useState('');
  const [occurredAt, setOccurredAt] = useState<Dayjs>(() => dayjs());
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const balanceQuery = useQuery({
    queryKey: ['company-account-balance', scopeKey, accountId],
    queryFn: () => getCompanyAccountBalance(accountId),
    enabled: mode === 'OFFLINE' && Boolean(accountId) && canBalance,
    retry: false,
  });

  const summary = paymentsQuery.data;
  const schedulableAmount =
    summary?.schedulableCompensationAmount ??
    problem.schedulableCompensationAmount ??
    0;
  const schedulableCents = toCents(schedulableAmount) ?? 0n;
  const existingPayments = summary?.payments ?? problem.payments ?? [];
  const executablePayments = existingPayments.filter(
    (item) =>
      item.executable &&
      !item.hasUnknownTransaction &&
      (toCents(item.remainingAmount) ?? 0n) > 0n,
  );
  const [reloadableError, setReloadableError] = useState(false);

  // 最新可安排额度加载完成且用户尚未手工修改金额时，同步默认填入金额
  useEffect(() => {
    if (!summary || dirty) return;
    const latestCents =
      toCents(summary.schedulableCompensationAmount ?? 0) ?? 0n;
    setAmountRaw(latestCents > 0n ? centsText(latestCents) : '');
  }, [dirty, summary]);

  const parsedAmount = parseAmountResult(amountRaw, { positive: true });
  const inputCents =
    parsedAmount.value != null ? toCents(parsedAmount.value) : null;
  const balanceCents =
    balanceQuery.data?.bookBalance != null
      ? toCents(balanceQuery.data.bookBalance)
      : null;
  const projectedBalanceCents =
    balanceCents != null && inputCents != null
      ? balanceCents - inputCents
      : null;
  const balanceInsufficient =
    mode === 'OFFLINE' &&
    projectedBalanceCents != null &&
    projectedBalanceCents < 0n;

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemCompensationPaymentInput) =>
      mode === 'OFFLINE'
        ? recordOfflineProblemPayment(payload)
        : arrangeProblemPayment(payload),
    onSuccess: (created) => {
      message.success(
        mode === 'OFFLINE'
          ? t(
              'problem.offlineSuccess',
              '已补记线下实付并同步更新账户余额与问题单进度',
            )
          : t('problem.arrangeSuccess', '已生成待执行赔付付款单'),
      );
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase', 'problem']);
      if (mode === 'ARRANGE' && continueExecute && created?.id) {
        onExecutePayment(created.id);
      } else {
        onSaved();
      }
    },
    onError: (cause) => {
      setReloadableError(isReloadableProblemError(cause));
      setError(
        isVersionConflict(cause)
          ? t(
              'problem.valVersionConflict',
              '数据已被其他操作更新，请先重新加载最新数据核对后再提交（已保留当前输入）。',
            )
          : errorMessage(
              cause,
              t('problem.actionFailed', '操作失败，请稍后重试'),
            ),
      );
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  const handleSubmit = () => {
    setError(undefined);
    if (!payeeName.trim()) {
      setError(t('problem.valPayeeNameRequired', '请输入收款对象名称'));
      return;
    }
    if (!accountName.trim()) {
      setError(t('problem.valAccountNameRequired', '请输入收款户名'));
      return;
    }
    if (!bankName.trim()) {
      setError(t('problem.valBankNameRequired', '请输入开户银行'));
      return;
    }
    if (!accountNo.trim()) {
      setError(t('problem.valAccountNoRequired', '请输入收款账号'));
      return;
    }
    if (parsedAmount.value == null || inputCents == null || inputCents <= 0n) {
      setError(
        t('problem.valPayAmountInvalid', '本次赔付金额须大于 0，最多两位小数'),
      );
      return;
    }
    if (inputCents > schedulableCents) {
      setError(
        t(
          'problem.valPayAmountExceedsSchedulable',
          '本次金额超过当前尚可安排额度（{max}）',
          {
            max: cny(centsText(schedulableCents)),
          },
        ),
      );
      return;
    }
    if (mode === 'OFFLINE') {
      if (!accountId) {
        setError(t('problem.valAccountRequired', '请选择公司人民币付款账户'));
        return;
      }
      if (balanceInsufficient) {
        setError(t('problem.valBalanceInsufficient', '所选公司账户余额不足'));
        return;
      }
      if (!occurredAt?.isValid() || occurredAt.isAfter(dayjs())) {
        setError(
          t(
            'problem.valOccurredAtInvalid',
            '请选择有效的实际付款时间（不可晚于当前时间）',
          ),
        );
        return;
      }
      if (!uploadsReady(files)) {
        setError(t('problem.valVoucherRequired', '请上传银行成功回单凭证'));
        return;
      }
    }

    const corePayload: Omit<
      Sales.ProblemCompensationPaymentInput,
      'requestId'
    > = {
      problemId: problem.id,
      problemVersion: problem.version,
      payeeName: payeeName.trim(),
      accountName: accountName.trim(),
      bankName: bankName.trim(),
      // 纯文本原样保留前导零
      accountNo: accountNo.trim(),
      amount: parsedAmount.value,
      remark: remark.trim() || null,
      ...(mode === 'OFFLINE'
        ? {
            accountId,
            occurredAt: occurredAt.toISOString(),
            attachmentIds: uploadedIds(files),
          }
        : {}),
    };
    const sub = nextSubmissionSafely(submissionRef.current, {
      mode,
      ...corePayload,
    });
    if (!sub) {
      setError(
        t(
          'problem.valRandomUnavailable',
          '当前浏览器不支持安全随机生成，无法创建幂等请求键',
        ),
      );
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...corePayload, requestId: sub.requestId });
  };

  const existingPaymentColumns: ProColumns<
    (typeof existingPayments)[number]
  >[] = [
    {
      title: t('problem.detailPayColDoc', '付款单号'),
      key: 'paymentNumber',
      render: (_, pay) => (
        <span className="font-mono text-xs">{pay.paymentNumber}</span>
      ),
    },
    {
      title: t('problem.detailPayColPayee', '收款资料快照（保留前导零）'),
      key: 'payee',
      render: (_, pay) => (
        <>
          <div>{pay.accountName || pay.payeeName}</div>
          <div className={`${styles.muted} font-mono text-xs`}>
            {pay.bankName || '—'} · {pay.accountNo || '—'}
          </div>
        </>
      ),
    },
    {
      title: t('problem.detailPayColLocked', '锁定金额（CNY）'),
      key: 'amount',
      align: 'right',
      render: (_, pay) => (
        <span className="tabular-nums">{cny(pay.amount)}</span>
      ),
    },
    {
      title: t('problem.detailPayColRemaining', '剩余可付（CNY）'),
      key: 'remainingAmount',
      align: 'right',
      render: (_, pay) => (
        <span className="tabular-nums">{cny(pay.remainingAmount)}</span>
      ),
    },
    {
      title: t('problem.detailPayColStatus', '状态'),
      key: 'status',
      render: (_, pay) => (
        <PaymentExecutionStatusTag status={pay.executionStatus} />
      ),
    },
  ];

  return (
    <Modal
      open
      destroyOnHidden
      width={920}
      className={styles.problemModal}
      title={t('problem.arrangeModalTitle', '安排 / 补记订单赔付')}
      onCancel={close}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {reloadableError && (
              <Button size="small" onClick={() => void paymentsQuery.refetch()}>
                {t('problem.reloadLatest', '重新加载最新数据')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={close} disabled={mutation.isPending}>
              {t('problem.cancel', '取消')}
            </Button>
            <Button
              type="primary"
              disabled={
                mutation.isPending ||
                schedulableCents <= 0n ||
                summary?.canArrangePayment === false ||
                balanceInsufficient
              }
              loading={mutation.isPending}
              onClick={handleSubmit}
            >
              {mode === 'OFFLINE'
                ? t('problem.offlineSubmitBtn', '确认补记线下实付')
                : t('problem.arrangeSubmitBtn', '生成待执行付款单')}
            </Button>
          </div>
        </div>
      }
    >
      {paymentsQuery.isPending && !summary ? (
        <QueryStatus pending />
      ) : (
        <div className={styles.stack} inert={mutation.isPending}>
          {/* 顶部只读额度核对 */}
          <section className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <strong className="font-mono">{problem.problemNumber}</strong>
                <span className="mx-2 text-[var(--ant-color-text-tertiary)]">
                  ·
                </span>
                <span className="font-mono">{problem.orderNumber}</span>
                <span className="mx-2 text-[var(--ant-color-text-tertiary)]">
                  ·
                </span>
                <span>{problem.title}</span>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <div className={styles.muted}>
                  {t('problem.statConfirmedLoss', '人民币确认损失（CNY）')}
                </div>
                <div className="font-semibold tabular-nums">
                  {cny(problem.confirmedLossAmount)}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('problem.detailCompSixConfirmed', '确认赔付总额（CNY）')}
                </div>
                <div className="font-semibold tabular-nums">
                  {cny(
                    summary?.confirmedCompensationAmount ??
                      problem.confirmedCompensationAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t(
                    'problem.detailCompSixUnexecuted',
                    '已安排未执行占用（CNY）',
                  )}
                </div>
                <div className="font-semibold tabular-nums">
                  {cny(
                    summary?.unexecutedScheduledAmount ??
                      problem.unexecutedScheduledAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('problem.detailCompSixPaid', '有效已付净额（CNY）')}
                </div>
                <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
                  {cny(
                    summary?.paidCompensationAmount ??
                      problem.paidCompensationAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('problem.detailCompSixRemaining', '剩余待付金额（CNY）')}
                </div>
                <div className="font-semibold tabular-nums">
                  {cny(
                    summary?.remainingCompensationAmount ??
                      problem.remainingCompensationAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t(
                    'problem.detailCompSixSchedulable',
                    '尚可新安排额度（CNY）',
                  )}
                </div>
                <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                  {cny(schedulableAmount)}
                </div>
              </div>
            </div>
          </section>

          {summary?.arrangeBlockReason && (
            <Alert showIcon type="warning" title={summary.arrangeBlockReason} />
          )}

          {executablePayments.length > 0 && (
            <Alert
              showIcon
              type="info"
              title={t(
                'problem.arrangeExistingNotice',
                '当前已存在可执行赔付付款单（{numbers}），如需对已有付款单付款，请直接点击「执行支付」避免重复建单。',
                {
                  numbers: executablePayments
                    .map((item) => item.paymentNumber)
                    .join('、'),
                },
              )}
              action={
                <Button
                  size="small"
                  type="primary"
                  onClick={() => onExecutePayment(executablePayments[0].id)}
                >
                  {t('problem.arrangeDirectExecute', '去执行已有付款单')}
                </Button>
              }
            />
          )}

          {existingPayments.length > 0 && (
            <div className="grid gap-1">
              <ProTable<(typeof existingPayments)[number]>
                rowKey={(pay) => String(pay.id)}
                columns={existingPaymentColumns}
                dataSource={existingPayments}
                search={false}
                options={false}
                dateFormatter="string"
                pagination={false}
                toolBarRender={false}
                cardProps={false}
                scroll={{ x: 560 }}
              />
            </div>
          )}

          {/* 登记方式 */}
          <Field label={t('problem.arrangeModeLabel', '赔付登记方式')}>
            {() => (
              <Radio.Group
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  setDirty(true);
                  setError(undefined);
                }}
                className="grid gap-2"
              >
                <Radio value="ARRANGE">
                  {t(
                    'problem.arrangeModeArrange',
                    '安排待执行赔付付款单（进入统一付款管理，不扣减账户余额）',
                  )}
                </Radio>
                <Radio value="OFFLINE">
                  {t(
                    'problem.arrangeModeOffline',
                    '补记线下已赔付（一步登记真实实付流水并扣减余额，不生成重复待付单）',
                  )}
                </Radio>
              </Radio.Group>
            )}
          </Field>

          {/* 手填收款资料 */}
          <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
            <Field
              label={t('problem.arrangePayeeName', '收款对象名称')}
              required
            >
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t(
                    'problem.arrangePayeeNamePlaceholder',
                    '如：客户名称或赔付收款方',
                  )}
                  value={payeeName}
                  onChange={(e) => {
                    setPayeeName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('problem.arrangeAccountName', '收款户名')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t(
                    'problem.arrangeAccountNamePlaceholder',
                    '银行开户户名',
                  )}
                  value={accountName}
                  onChange={(e) => {
                    setAccountName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('problem.arrangeBankName', '开户银行')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t(
                    'problem.arrangeBankNamePlaceholder',
                    '如：招商银行、中国银行',
                  )}
                  value={bankName}
                  onChange={(e) => {
                    setBankName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field
              label={t(
                'problem.arrangeAccountNo',
                '收款账号（原样保留前导零）',
              )}
              required
            >
              {(id) => (
                <Input
                  id={id}
                  className="font-mono"
                  maxLength={64}
                  placeholder={t(
                    'problem.arrangeAccountNoPlaceholder',
                    '请输入银行账号，系统将按纯文本保存并保留前导零',
                  )}
                  value={accountNo}
                  onChange={(e) => {
                    setAccountNo(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field
              label={
                mode === 'OFFLINE'
                  ? t(
                      'problem.arrangeOfflineAmount',
                      '本次线下实付人民币金额（CNY）',
                    )
                  : t('problem.arrangeAmount', '本次安排人民币金额（CNY）')
              }
              required
            >
              {(id) => (
                <Input
                  id={id}
                  prefix={currencySymbol('CNY')}
                  inputMode="decimal"
                  value={amountRaw}
                  suffix={
                    schedulableCents > 0n && inputCents !== schedulableCents ? (
                      <Button
                        type="link"
                        size="small"
                        className="!h-auto !p-0 text-xs"
                        onClick={() => {
                          setAmountRaw(centsText(schedulableCents));
                          setDirty(true);
                        }}
                      >
                        {t(
                          'problem.arrangeFillSchedulable',
                          '填入全部可安排额度',
                        )}
                      </Button>
                    ) : undefined
                  }
                  onChange={(e) => {
                    setAmountRaw(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('problem.arrangeRemark', '赔付备注')}>
              {(id) => (
                <Input
                  id={id}
                  maxLength={1024}
                  value={remark}
                  onChange={(e) => {
                    setRemark(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <div className="text-xs text-[var(--ant-color-text-secondary)] sm:col-span-2">
              {t(
                'problem.arrangeAccountNoHint',
                '按本次手填资料生成收款快照，不要求预先建立客户、供应商或员工银行档案，也不会改写历史快照。',
              )}
            </div>
          </div>

          {mode === 'ARRANGE' && (
            <Checkbox
              checked={continueExecute}
              onChange={(e) => setContinueExecute(e.target.checked)}
            >
              {t(
                'problem.arrangeContinueExecute',
                '安排成功后立即打开执行支付弹窗（两步分别留痕）',
              )}
            </Checkbox>
          )}

          {mode === 'OFFLINE' && (
            <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={t('problem.detailTxnColAccount', '公司账户')}
                  required
                >
                  {(id) => (
                    <div>
                      <Select
                        id={id}
                        className="w-full"
                        showSearch={{ optionFilterProp: 'label' }}
                        loading={accountsQuery.isPending}
                        value={accountId || undefined}
                        options={(accountsQuery.data ?? []).map((acc) => ({
                          value: String(acc.id),
                          label: `${acc.title}（${acc.bankName}）`,
                        }))}
                        onChange={(val) => {
                          setAccountId(val);
                          setDirty(true);
                        }}
                      />
                      {balanceCents != null &&
                        projectedBalanceCents != null && (
                          <div
                            className={`mt-1 text-xs tabular-nums ${balanceInsufficient ? 'font-medium text-[var(--ant-color-error)]' : 'text-[var(--ant-color-text-tertiary)]'}`}
                          >
                            {cny(centsText(balanceCents))} →{' '}
                            {cny(centsText(projectedBalanceCents))}
                            {balanceInsufficient
                              ? ` · ${t('problem.valBalanceInsufficient', '所选公司账户余额不足')}`
                              : ''}
                          </div>
                        )}
                    </div>
                  )}
                </Field>
                <Field
                  label={t('problem.detailTxnColTime', '实际发生 / 入账时间')}
                  required
                >
                  {(id) => (
                    <DatePicker
                      id={id}
                      showTime
                      className="w-full"
                      value={occurredAt}
                      disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                      onChange={(val) => {
                        if (val) {
                          setOccurredAt(val);
                          setDirty(true);
                        }
                      }}
                    />
                  )}
                </Field>
              </div>
              <Field
                label={t('problem.detailTxnColVoucher', '回单 / 备注')}
                required
              >
                {() => (
                  <VoucherUpload
                    model={FUND_TRANSACTION_VOUCHER_MODEL}
                    files={files}
                    onChange={(next) => {
                      setFiles(next);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
            </div>
          )}

          {error && <Alert showIcon type="error" title={error} />}
        </div>
      )}
    </Modal>
  );
}
