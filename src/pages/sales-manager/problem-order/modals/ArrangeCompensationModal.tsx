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
import { GridTable } from '@/components/GridTable';
import { QueryStatus } from '@/components/QueryStatus';
import { useDirtyClose } from '@/hooks/useDirtyClose';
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
import { isReloadableProblemError, useProblemText } from '../shared';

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
  const t = useProblemText();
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
        t(mode === 'OFFLINE' ? 'offlineSuccess' : 'arrangeSuccess'),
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
          ? t('valVersionConflict')
          : errorMessage(cause, t('actionFailed')),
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
      setError(t('valPayeeNameRequired'));
      return;
    }
    if (!accountName.trim()) {
      setError(t('valAccountNameRequired'));
      return;
    }
    if (!bankName.trim()) {
      setError(t('valBankNameRequired'));
      return;
    }
    if (!accountNo.trim()) {
      setError(t('valAccountNoRequired'));
      return;
    }
    if (parsedAmount.value == null || inputCents == null || inputCents <= 0n) {
      setError(t('valPayAmountInvalid'));
      return;
    }
    if (inputCents > schedulableCents) {
      setError(
        t('valPayAmountExceedsSchedulable', {
          max: cny(centsText(schedulableCents)),
        }),
      );
      return;
    }
    if (mode === 'OFFLINE') {
      if (!accountId) {
        setError(t('valAccountRequired'));
        return;
      }
      if (balanceInsufficient) {
        setError(t('valBalanceInsufficient'));
        return;
      }
      if (!occurredAt?.isValid() || occurredAt.isAfter(dayjs())) {
        setError(t('valOccurredAtInvalid'));
        return;
      }
      if (!uploadsReady(files)) {
        setError(t('valVoucherRequired'));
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
      setError(t('valRandomUnavailable'));
      return;
    }
    submissionRef.current = sub;
    mutation.mutate({ ...corePayload, requestId: sub.requestId });
  };

  return (
    <Modal
      open
      destroyOnHidden
      width={920}
      className={styles.problemModal}
      title={t('arrangeModalTitle')}
      onCancel={close}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {reloadableError && (
              <Button size="small" onClick={() => void paymentsQuery.refetch()}>
                {t('reloadLatest')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={close} disabled={mutation.isPending}>
              {t('cancel')}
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
              {t(mode === 'OFFLINE' ? 'offlineSubmitBtn' : 'arrangeSubmitBtn')}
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
                <div className={styles.muted}>{t('statConfirmedLoss')}</div>
                <div className="font-semibold tabular-nums">
                  {cny(problem.confirmedLossAmount)}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('detailCompSixConfirmed')}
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
                  {t('detailCompSixUnexecuted')}
                </div>
                <div className="font-semibold tabular-nums">
                  {cny(
                    summary?.unexecutedScheduledAmount ??
                      problem.unexecutedScheduledAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>{t('detailCompSixPaid')}</div>
                <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
                  {cny(
                    summary?.paidCompensationAmount ??
                      problem.paidCompensationAmount,
                  )}
                </div>
              </div>
              <div>
                <div className={styles.muted}>
                  {t('detailCompSixRemaining')}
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
                  {t('detailCompSixSchedulable')}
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
              title={t('arrangeExistingNotice', {
                numbers: executablePayments
                  .map((item) => item.paymentNumber)
                  .join('、'),
              })}
              action={
                <Button
                  size="small"
                  type="primary"
                  onClick={() => onExecutePayment(executablePayments[0].id)}
                >
                  {t('arrangeDirectExecute')}
                </Button>
              }
            />
          )}

          {existingPayments.length > 0 && (
            <div className="grid gap-1">
              <GridTable
                minimum={560}
                alignRight={[2, 3]}
                headers={[
                  t('detailPayColDoc'),
                  t('detailPayColPayee'),
                  t('detailPayColLocked'),
                  t('detailPayColRemaining'),
                  t('detailPayColStatus'),
                ]}
              >
                {existingPayments.map((pay) => (
                  <tr key={String(pay.id)}>
                    <td className="font-mono text-xs">{pay.paymentNumber}</td>
                    <td>
                      <div>{pay.accountName || pay.payeeName}</div>
                      <div className={`${styles.muted} font-mono text-xs`}>
                        {pay.bankName || '—'} · {pay.accountNo || '—'}
                      </div>
                    </td>
                    <td className="quote-right tabular-nums">
                      {cny(pay.amount)}
                    </td>
                    <td className="quote-right tabular-nums">
                      {cny(pay.remainingAmount)}
                    </td>
                    <td>
                      <PaymentExecutionStatusTag status={pay.executionStatus} />
                    </td>
                  </tr>
                ))}
              </GridTable>
            </div>
          )}

          {/* 登记方式 */}
          <Field label={t('arrangeModeLabel')}>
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
                <Radio value="ARRANGE">{t('arrangeModeArrange')}</Radio>
                <Radio value="OFFLINE">{t('arrangeModeOffline')}</Radio>
              </Radio.Group>
            )}
          </Field>

          {/* 手填收款资料 */}
          <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
            <Field label={t('arrangePayeeName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t('arrangePayeeNamePlaceholder')}
                  value={payeeName}
                  onChange={(e) => {
                    setPayeeName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('arrangeAccountName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t('arrangeAccountNamePlaceholder')}
                  value={accountName}
                  onChange={(e) => {
                    setAccountName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('arrangeBankName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  placeholder={t('arrangeBankNamePlaceholder')}
                  value={bankName}
                  onChange={(e) => {
                    setBankName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field label={t('arrangeAccountNo')} required>
              {(id) => (
                <Input
                  id={id}
                  className="font-mono"
                  maxLength={64}
                  placeholder={t('arrangeAccountNoPlaceholder')}
                  value={accountNo}
                  onChange={(e) => {
                    setAccountNo(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
            <Field
              label={t(
                mode === 'OFFLINE' ? 'arrangeOfflineAmount' : 'arrangeAmount',
              )}
              required
            >
              {(id) => (
                <Input
                  id={id}
                  prefix="¥"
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
                        {t('arrangeFillSchedulable')}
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
            <Field label={t('arrangeRemark')}>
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
              {t('arrangeAccountNoHint')}
            </div>
          </div>

          {mode === 'ARRANGE' && (
            <Checkbox
              checked={continueExecute}
              onChange={(e) => setContinueExecute(e.target.checked)}
            >
              {t('arrangeContinueExecute')}
            </Checkbox>
          )}

          {mode === 'OFFLINE' && (
            <div className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('detailTxnColAccount')} required>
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
                              ? ` · ${t('valBalanceInsufficient')}`
                              : ''}
                          </div>
                        )}
                    </div>
                  )}
                </Field>
                <Field label={t('detailTxnColTime')} required>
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
              <Field label={t('detailTxnColVoucher')} required>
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
