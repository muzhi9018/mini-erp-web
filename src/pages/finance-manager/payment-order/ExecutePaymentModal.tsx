import { useMutation, useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Progress,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  centsText,
  cny,
  type IdempotentSubmission,
  isBusinessError,
  isUncertainError,
  isVersionConflict,
  nextSubmissionSafely,
  parseAmountResult,
  toCents,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import {
  PaymentExecutionStatusTag,
  paymentTypeLabelKey,
  stageLabelKey,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  dateText,
  errorMessage,
  Field,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  getCompanyAccountBalance,
  listCompanyAccountOptions,
} from '@/services/finance/companyAccount';
import {
  executePaymentOrder,
  getPaymentOrder,
  recordUnknownPaymentOrder,
} from '@/services/finance/paymentOrder';
import { getProblemPayments } from '@/services/sales/salesOrderProblem';
import { FUND_TRANSACTION_VOUCHER_MODEL } from '@/services/system/attachment';
import {
  clearPendingExecution,
  type PendingExecution,
  readPendingExecution,
  savePendingExecution,
} from './pendingExecution';
import UnknownResolveModal from './UnknownResolveModal';

export default function ExecutePaymentModal({
  paymentId,
  onCancel,
  onSaved,
}: {
  paymentId: Finance.Id;
  onCancel: () => void;
  onSaved: (updated: Finance.PaymentOrder) => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  const scopeKey = useFinanceScopeKey();

  const paymentQuery = useQuery({
    queryKey: ['payment-order-exec', scopeKey, paymentId],
    queryFn: () => getPaymentOrder(paymentId),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  const canReadAccountOptions =
    hasPermission('finance-manager:company-account:query') ||
    hasPermission('finance-manager:company-account:balance-query') ||
    hasPermission('finance-manager:company-account:reconciliation') ||
    hasPermission('finance-manager:fund-transaction:query');
  const canBalance = hasPermission(
    'finance-manager:company-account:balance-query',
  );

  const accountsQuery = useQuery({
    queryKey: ['company-account-options', 'PAYMENT', scopeKey],
    queryFn: () => listCompanyAccountOptions('PAYMENT'),
    enabled: canReadAccountOptions,
    retry: false,
  });

  const [pending, setPending] = useState<PendingExecution | undefined>(() =>
    readPendingExecution(paymentId, scopeKey),
  );
  const [amountRaw, setAmountRaw] = useState(() =>
    pending ? String(pending.amount) : '',
  );
  const [initializedAmount, setInitializedAmount] = useState(Boolean(pending));
  const [accountId, setAccountId] = useState(() => pending?.accountId ?? '');
  const [occurredAt, setOccurredAt] = useState<Dayjs>(() =>
    pending ? dayjs(pending.occurredAt) : dayjs(),
  );
  const [remark, setRemark] = useState(() => pending?.remark ?? '');
  const [files, setFiles] = useState<UploadFile[]>(() =>
    pending
      ? pending.vouchers.map((voucher) => ({
          uid: voucher.id,
          name: voucher.name,
          status: 'done',
          response: { id: voucher.id },
        }))
      : [],
  );
  const [error, setError] = useState<string>();
  const [recordingUnknown, setRecordingUnknown] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [unknownReason, setUnknownReason] = useState('');
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const unknownSubRef = useRef<IdempotentSubmission | undefined>(undefined);
  const reconciledRef = useRef<string | undefined>(undefined);
  const submitLockRef = useRef(false);

  const payment = paymentQuery.data;
  const personnel =
    payment?.sourceType === 'PAYROLL' || payment?.sourceType === 'COMMISSION';
  const compensation = payment?.sourceType === 'COMPENSATION';
  const paymentKindKey =
    payment?.sourceType === 'PURCHASE' && payment.paymentStage
      ? stageLabelKey(payment.paymentStage)
      : paymentTypeLabelKey(payment?.sourceType);
  const paymentErrorText = (kind: 'conflict' | 'mismatch' | 'paid') => {
    if (personnel) {
      return p(
        kind === 'conflict'
          ? 'payPayoutSourceVersionConflict'
          : kind === 'mismatch'
            ? 'payPayoutSnapshotMismatch'
            : 'payPayoutPaidNoRepay',
      );
    }
    const type = p(paymentKindKey);
    return p(
      kind === 'conflict'
        ? 'paySourceUpdatedByType'
        : kind === 'mismatch'
          ? 'paySourceMismatchByType'
          : 'payPaidNoRepayByType',
      { type },
    );
  };
  const canReadProblemPayments =
    compensation &&
    Boolean(payment?.sourceId) &&
    hasPermission('sales-manager:sales-order-problem:query');
  const problemPaymentsQuery = useQuery({
    queryKey: ['sales-order-problem-payments', scopeKey, payment?.sourceId],
    queryFn: () => getProblemPayments(payment?.sourceId as Sales.Id),
    enabled: canReadProblemPayments,
    retry: false,
  });

  const remainingCents = toCents(payment?.remainingAmount ?? 0) ?? 0n;
  const problemRemainingCents =
    compensation &&
    problemPaymentsQuery.data?.remainingCompensationAmount != null
      ? toCents(problemPaymentsQuery.data.remainingCompensationAmount)
      : null;
  const effectiveRemainingCents =
    problemRemainingCents != null && problemRemainingCents < remainingCents
      ? problemRemainingCents
      : remainingCents;

  useEffect(() => {
    if (!payment || pending) return;
    if (
      payment.sourceType === 'PAYROLL' ||
      payment.sourceType === 'COMMISSION'
    ) {
      if (!initializedAmount) {
        setAmountRaw(String(payment.amount));
        setInitializedAmount(true);
      }
      return;
    }
    // 订单赔付在问题单最新剩余额度加载完成后，若用户尚未手动改写金额，同步默认金额为最新有效可付额。
    if (
      !initializedAmount ||
      (!dirty && compensation && problemPaymentsQuery.isSuccess)
    ) {
      setAmountRaw(
        effectiveRemainingCents <= 0n
          ? ''
          : effectiveRemainingCents === remainingCents &&
              payment.remainingAmount != null
            ? String(payment.remainingAmount)
            : centsText(effectiveRemainingCents),
      );
      if (!initializedAmount) {
        setInitializedAmount(true);
      }
    }
  }, [
    compensation,
    dirty,
    effectiveRemainingCents,
    initializedAmount,
    payment,
    pending,
    problemPaymentsQuery.isSuccess,
  ]);

  // 超时后重新读取付款详情：服务端已记待核对或已实付时以服务端为准，否则保持本机锁定。
  useEffect(() => {
    if (!pending || !payment) return;
    if (payment.hasUnknownTransaction) {
      clearPendingExecution(paymentId, scopeKey);
      setPending(undefined);
      setRecordingUnknown(false);
      setError(undefined);
      return;
    }
    const beforeCents = toCents(pending.netPaidBefore) ?? 0n;
    const nowCents = toCents(payment.netPaidAmount) ?? 0n;
    if (nowCents > beforeCents && reconciledRef.current !== pending.requestId) {
      reconciledRef.current = pending.requestId;
      clearPendingExecution(paymentId, scopeKey);
      setPending(undefined);
      message.success(p('pendingAppliedSuccess'));
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(payment);
    }
  }, [
    message,
    onSaved,
    p,
    payment,
    paymentId,
    pending,
    refreshFinance,
    scopeKey,
  ]);

  const balanceQuery = useQuery({
    queryKey: ['company-account-balance', scopeKey, accountId],
    queryFn: () => getCompanyAccountBalance(accountId),
    enabled: Boolean(accountId) && canBalance,
    retry: false,
  });

  const lockedCents = toCents(payment?.amount ?? 0) ?? 0n;
  const paidCents = toCents(payment?.netPaidAmount ?? 0) ?? 0n;
  const paidPercent =
    lockedCents > 0n
      ? Math.min(100, Number((paidCents * 100n) / lockedCents))
      : 0;

  const effectiveAmountRaw =
    personnel && payment ? String(payment.amount) : amountRaw;
  const parsedAmount = parseAmountResult(effectiveAmountRaw, {
    positive: true,
  });
  const inputCents =
    parsedAmount.value != null ? toCents(parsedAmount.value) : null;
  const exceedsProblemRemaining =
    compensation &&
    inputCents != null &&
    problemRemainingCents != null &&
    inputCents > problemRemainingCents;
  const amountTooHigh =
    !personnel &&
    inputCents != null &&
    (inputCents > remainingCents || exceedsProblemRemaining);
  const personnelAmountMismatch =
    personnel && inputCents != null && inputCents !== lockedCents;
  const afterPayRemainingCents =
    inputCents != null && !amountTooHigh
      ? effectiveRemainingCents - inputCents
      : null;

  const accountBalanceCents =
    balanceQuery.data?.bookBalance != null
      ? toCents(balanceQuery.data.bookBalance)
      : null;
  const projectedBalanceCents =
    accountBalanceCents != null && inputCents != null
      ? accountBalanceCents - inputCents
      : null;
  const balanceInsufficient =
    projectedBalanceCents != null && projectedBalanceCents < 0n;

  const buildPendingExecution = ():
    | { pending: PendingExecution; error?: undefined }
    | { pending?: undefined; error: string } => {
    if (!payment) return { error: p('actionFailed') };
    if (payment.hasUnknownTransaction) {
      return { error: p('unknownBlockPayHint') };
    }
    if (personnel) {
      if (inputCents == null || inputCents !== lockedCents) {
        return { error: p('payPayoutPartialForbidden') };
      }
      if (payment.sourceVersion == null) {
        return { error: p('payPayoutSourceVersionMissing') };
      }
    }
    if (parsedAmount.value == null || inputCents == null || inputCents <= 0n) {
      return { error: p('executePayAmountInvalid') };
    }
    if (!personnel && inputCents > remainingCents) {
      return { error: p('executePayAmountExceed') };
    }
    if (exceedsProblemRemaining) {
      return { error: p('compExceedsProblemRemaining') };
    }
    if (!accountId) {
      return { error: p('executePayAccountRequired') };
    }
    if (balanceInsufficient) {
      return { error: p('executePayBalanceInsufficient') };
    }
    if (!occurredAt?.isValid() || occurredAt.isAfter(dayjs())) {
      return { error: p('executePayTimeInvalid') };
    }
    if (!uploadsReady(files)) {
      return { error: p('executePayReceiptRequired') };
    }

    const corePayload = {
      paymentId: payment.id,
      version: payment.version,
      ...((personnel || compensation) && payment.sourceVersion != null
        ? { sourceVersion: Number(payment.sourceVersion) }
        : {}),
      accountId,
      amount: parsedAmount.value,
      occurredAt: occurredAt.toISOString(),
      attachmentIds: uploadedIds(files),
      remark: remark.trim() || null,
    };
    const submission = nextSubmissionSafely(submissionRef.current, corePayload);
    if (!submission) return { error: p('randomUnavailable') };
    submissionRef.current = submission;
    const account = (accountsQuery.data ?? []).find(
      (item) => String(item.id) === String(accountId),
    );
    return {
      pending: {
        paymentId: String(payment.id),
        paymentNumber: payment.paymentNumber,
        version: payment.version,
        sourceVersion:
          (personnel || compensation) && payment.sourceVersion != null
            ? Number(payment.sourceVersion)
            : undefined,
        accountId,
        accountLabel: account
          ? `${account.title}（${account.bankName}）`
          : accountId,
        amount: parsedAmount.value,
        netPaidBefore: payment.netPaidAmount,
        occurredAt: corePayload.occurredAt,
        attachmentIds: uploadedIds(files),
        vouchers: files
          .filter((file) => file.status === 'done' && file.response?.id)
          .map((file) => ({
            id: String(file.response?.id),
            name: file.name,
          })),
        remark: corePayload.remark,
        requestId: submission.requestId,
        recordedAt: new Date().toISOString(),
      },
    };
  };

  const executeMutation = useMutation({
    mutationFn: (request: PendingExecution) =>
      executePaymentOrder({
        paymentId: request.paymentId,
        version: request.version,
        ...(request.sourceVersion != null
          ? { sourceVersion: request.sourceVersion }
          : {}),
        accountId: request.accountId,
        amount: request.amount,
        occurredAt: request.occurredAt,
        attachmentIds: request.attachmentIds,
        remark: request.remark ?? null,
        requestId: request.requestId,
      }),
    onSuccess: (updated, request) => {
      submitLockRef.current = false;
      clearPendingExecution(request.paymentId, scopeKey);
      setPending(undefined);
      message.success(p('executePaySuccess'));
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(updated);
    },
    onError: (cause, request) => {
      submitLockRef.current = false;
      if (isUncertainError(cause)) {
        setPending(request);
        savePendingExecution(request, scopeKey);
        setError(p('uncertainResult'));
        void paymentQuery.refetch();
        return;
      }
      clearPendingExecution(request.paymentId, scopeKey);
      setPending(undefined);
      if (isVersionConflict(cause)) {
        setError(paymentErrorText('conflict'));
        void paymentQuery.refetch();
      } else if (
        payoutErrorCode(cause) === 'finance.payout.snapshot-mismatch'
      ) {
        setError(paymentErrorText('mismatch'));
        void paymentQuery.refetch();
      } else if (payoutErrorCode(cause) === 'finance.payout.already-paid') {
        setError(paymentErrorText('paid'));
        void paymentQuery.refetch();
      } else {
        setError(errorMessage(cause, p('actionFailed')));
      }
    },
  });

  const buildUnknownInput = ():
    | { input: Finance.PaymentOrderUnknownInput; error?: undefined }
    | { input?: undefined; error: string } => {
    if (!payment) return { error: p('actionFailed') };
    if (!unknownReason.trim()) {
      return { error: p('recordUnknownReasonRequired') };
    }
    let base: {
      paymentId: string;
      version: number;
      sourceVersion?: number;
      accountId: string;
      amount: number;
      occurredAt: string;
      attachmentIds: string[];
      remark?: string | null;
    };
    if (pending) {
      base = {
        paymentId: pending.paymentId,
        version: payment.version,
        ...(pending.sourceVersion != null
          ? { sourceVersion: pending.sourceVersion }
          : {}),
        accountId: pending.accountId,
        amount: pending.amount,
        occurredAt: pending.occurredAt,
        attachmentIds: pending.attachmentIds,
        remark: pending.remark ?? null,
      };
    } else {
      if (payment.hasUnknownTransaction) {
        return { error: p('unknownBlockPayHint') };
      }
      if (personnel) {
        if (inputCents == null || inputCents !== lockedCents) {
          return { error: p('payPayoutPartialForbidden') };
        }
        if (payment.sourceVersion == null) {
          return { error: p('payPayoutSourceVersionMissing') };
        }
      }
      if (
        parsedAmount.value == null ||
        inputCents == null ||
        inputCents <= 0n
      ) {
        return { error: p('executePayAmountInvalid') };
      }
      if (!personnel && inputCents > remainingCents) {
        return { error: p('executePayAmountExceed') };
      }
      if (exceedsProblemRemaining) {
        return { error: p('compExceedsProblemRemaining') };
      }
      if (!accountId) {
        return { error: p('executePayAccountRequired') };
      }
      if (!occurredAt?.isValid() || occurredAt.isAfter(dayjs())) {
        return { error: p('executePayTimeInvalid') };
      }
      base = {
        paymentId: String(payment.id),
        version: payment.version,
        ...((personnel || compensation) && payment.sourceVersion != null
          ? { sourceVersion: Number(payment.sourceVersion) }
          : {}),
        accountId,
        amount: parsedAmount.value,
        occurredAt: occurredAt.toISOString(),
        attachmentIds: uploadedIds(files),
        remark: remark.trim() || null,
      };
    }
    const corePayload = { ...base, reason: unknownReason.trim() };
    const submission = nextSubmissionSafely(unknownSubRef.current, corePayload);
    if (!submission) return { error: p('randomUnavailable') };
    unknownSubRef.current = submission;
    return {
      input: { ...corePayload, requestId: submission.requestId },
    };
  };

  const unknownMutation = useMutation({
    mutationFn: (input: Finance.PaymentOrderUnknownInput) =>
      recordUnknownPaymentOrder(input),
    onSuccess: (updated, input) => {
      submitLockRef.current = false;
      clearPendingExecution(input.paymentId, scopeKey);
      setPending(undefined);
      message.success(p('recordUnknownSuccess'));
      setRecordingUnknown(false);
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(updated);
    },
    onError: (cause) => {
      submitLockRef.current = false;
      if (isVersionConflict(cause)) {
        setError(paymentErrorText('conflict'));
        void paymentQuery.refetch();
      } else if (isUncertainError(cause)) {
        setError(p('uncertainResult'));
        void paymentQuery.refetch();
      } else {
        setError(errorMessage(cause, p('actionFailed')));
      }
    },
  });

  const busy = executeMutation.isPending || unknownMutation.isPending;
  const closeDirty = (dirty && !pending) || Boolean(unknownReason.trim());
  const { allowNavigation, close } = useDirtyClose(closeDirty, busy, onCancel);

  const accountError403 =
    !canReadAccountOptions ||
    (accountsQuery.error as { response?: { status?: number } } | undefined)
      ?.response?.status === 403;

  const handleExecute = () => {
    if (busy || pending || submitLockRef.current) return;
    setError(undefined);
    const built = buildPendingExecution();
    if (!built.pending) {
      setError(built.error);
      return;
    }
    submitLockRef.current = true;
    savePendingExecution(built.pending, scopeKey);
    setPending(built.pending);
    executeMutation.mutate(built.pending);
  };

  const handleRecordUnknown = () => {
    if (busy || submitLockRef.current) return;
    setError(undefined);
    const built = buildUnknownInput();
    if (!built.input) {
      setError(built.error);
      return;
    }
    submitLockRef.current = true;
    unknownMutation.mutate(built.input);
  };

  const handleRequery = async () => {
    if (!pending || busy) return;
    setError(undefined);
    try {
      const result = await paymentQuery.refetch();
      if (result.error) {
        setError(errorMessage(result.error, p('actionFailed')));
        return;
      }
      const latest = result.data;
      if (!latest || latest.hasUnknownTransaction) return;
      const beforeCents = toCents(pending.netPaidBefore) ?? 0n;
      const nowCents = toCents(latest.netPaidAmount) ?? 0n;
      if (nowCents <= beforeCents) {
        message.info(p('pendingRequeryStill'));
      }
    } catch (cause) {
      if (!isBusinessError(cause)) {
        setError(errorMessage(cause, p('actionFailed')));
      }
    }
  };

  const pendingFields = pending && (
    <Alert
      showIcon
      type="warning"
      title={p('pendingExecutionTitle')}
      description={
        <div className="grid gap-2">
          <div>{p('pendingExecutionHint')}</div>
          <dl className="grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('payColDoc')}
              </dt>
              <dd className="m-0 font-semibold">{pending.paymentNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayAmount')}
              </dt>
              <dd className="m-0 font-semibold">{cny(pending.amount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayAccount')}
              </dt>
              <dd className="m-0">{pending.accountLabel}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayTime')}
              </dt>
              <dd className="m-0">{dateText(pending.occurredAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('executePayReceipt')}
              </dt>
              <dd className="m-0">
                {pending.vouchers.map((voucher) => voucher.name).join('、') ||
                  '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                {p('pendingExecutionRequestId')}
              </dt>
              <dd className="m-0 break-all font-mono text-xs">
                {pending.requestId}
              </dd>
            </div>
          </dl>
        </div>
      }
    />
  );

  return (
    <>
      <Modal
        open
        destroyOnHidden
        width={760}
        title={p('executePayModalTitle')}
        onCancel={close}
        footer={
          payment && !payment.hasUnknownTransaction ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-left text-xs text-[var(--ant-color-text-secondary)]">
                {error ? (
                  <span className="text-[var(--ant-color-error)]">{error}</span>
                ) : personnel && payment ? (
                  <span>
                    {cny(payment.amount)} · {p('payPayoutLockedHint')} ·{' '}
                    {payment.accountName || payment.payeeName}
                  </span>
                ) : inputCents != null && afterPayRemainingCents != null ? (
                  <span>
                    {cny(centsText(inputCents))} ·{' '}
                    {afterPayRemainingCents === 0n
                      ? p('executePayFullHint')
                      : p('executePayPartialHint', {
                          remaining: cny(centsText(afterPayRemainingCents)),
                        })}{' '}
                    · {payment.accountName || payment.payeeName}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={close} disabled={busy}>
                  {p('cancel')}
                </Button>
                {pending ? (
                  <>
                    <Button
                      loading={paymentQuery.isFetching}
                      disabled={busy}
                      onClick={() => void handleRequery()}
                    >
                      {p('pendingRequeryBtn')}
                    </Button>
                    {!recordingUnknown && (
                      <Button
                        disabled={busy || !payment.executable}
                        onClick={() => setRecordingUnknown(true)}
                      >
                        {p('recordUnknownBtn')}
                      </Button>
                    )}
                    {recordingUnknown && (
                      <Button
                        type="primary"
                        danger
                        loading={unknownMutation.isPending}
                        onClick={handleRecordUnknown}
                      >
                        {p('recordUnknownBtn')}
                      </Button>
                    )}
                    <Button type="primary" disabled>
                      {p('executePayConfirmBtn')}
                    </Button>
                  </>
                ) : (
                  <>
                    {!recordingUnknown && (
                      <Button
                        disabled={busy || !payment.executable}
                        onClick={() => setRecordingUnknown(true)}
                      >
                        {p('recordUnknownBtn')}
                      </Button>
                    )}
                    {recordingUnknown ? (
                      <Button
                        type="primary"
                        danger
                        loading={unknownMutation.isPending}
                        onClick={handleRecordUnknown}
                      >
                        {p('recordUnknownBtn')}
                      </Button>
                    ) : (
                      <Button
                        type="primary"
                        disabled={
                          busy ||
                          !payment.executable ||
                          (!personnel && effectiveRemainingCents <= 0n) ||
                          balanceInsufficient ||
                          accountError403
                        }
                        loading={executeMutation.isPending}
                        onClick={handleExecute}
                      >
                        {p('executePayConfirmBtn')}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : payment?.hasUnknownTransaction ? (
            <div className="flex justify-end gap-2">
              <Button onClick={close}>{p('close')}</Button>
              <Button type="primary" onClick={() => setResolving(true)}>
                {p('resolveUnknownTitle')}
              </Button>
            </div>
          ) : (
            <Button onClick={close}>{p('close')}</Button>
          )
        }
      >
        {paymentQuery.isPending || paymentQuery.error || !payment ? (
          <QueryStatus
            pending={paymentQuery.isPending}
            error={paymentQuery.error}
            retry={() => paymentQuery.refetch()}
          />
        ) : (
          <div className={styles.stack} inert={busy}>
            {payment.hasUnknownTransaction && (
              <Alert
                showIcon
                type="warning"
                title={p('unknownBlockPayHint')}
                description={p('pendingBackendUnknown')}
              />
            )}
            {!payment.executable && !payment.hasUnknownTransaction && (
              <Alert
                showIcon
                type="warning"
                title={payment.blockReason || p('actionFailed')}
              />
            )}
            {pendingFields}

            {/* 卡片 1：付款单与固定收款资料（只读） */}
            <section className={`${styles.panel} p-4`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{payment.paymentNumber}</strong>
                  <span>{p(paymentTypeLabelKey(payment.sourceType))}</span>
                  {payment.paymentStage && (
                    <span className={styles.muted}>
                      {p(stageLabelKey(payment.paymentStage))}
                    </span>
                  )}
                  <PaymentExecutionStatusTag status={payment.executionStatus} />
                </div>
                <span className={styles.muted}>
                  {compensation
                    ? [
                        payment.problemNumber || payment.sourceNumber,
                        payment.orderNumber,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : payment.sourceNumber ||
                      payment.reimbursementNumber ||
                      payment.purchaseNumber ||
                      ''}
                </span>
              </div>

              <div className="mb-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <div className={styles.muted}>{p('payColLocked')}</div>
                  <div className="font-semibold tabular-nums">
                    {cny(payment.amount)}
                  </div>
                </div>
                <div>
                  <div className={styles.muted}>{p('payColPaid')}</div>
                  <div className="font-semibold tabular-nums text-[var(--ant-color-success)]">
                    {cny(payment.netPaidAmount)}
                  </div>
                </div>
                <div>
                  <div className={styles.muted}>{p('payColRemaining')}</div>
                  <div className="font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                    {cny(
                      compensation &&
                        problemRemainingCents != null &&
                        problemRemainingCents < remainingCents
                        ? centsText(effectiveRemainingCents)
                        : payment.remainingAmount,
                    )}
                  </div>
                </div>
              </div>
              <Progress percent={paidPercent} size="small" />
              {personnel && (
                <Alert
                  showIcon
                  type="info"
                  className="mt-3"
                  title={p('payPayoutLockedHint')}
                />
              )}
              {compensation && (
                <Alert
                  showIcon
                  type="info"
                  className="mt-3"
                  title={p('compExecHint')}
                  description={
                    problemRemainingCents != null
                      ? p('compProblemRemainingCap', {
                          remaining: cny(centsText(problemRemainingCents)),
                        })
                      : undefined
                  }
                />
              )}

              <div className="mt-3 rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
                <div className="mb-1 text-xs font-semibold text-[var(--ant-color-primary-text)]">
                  {p(compensation ? 'compFixedPayeeCard' : 'fixedPayeeCard')}
                </div>
                <div className="text-sm font-medium">
                  {payment.accountName || payment.payeeName || '—'}
                </div>
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {payment.bankName || '—'} ·{' '}
                  <span className="font-mono">{payment.accountNo || '—'}</span>
                </div>
              </div>
            </section>

            {/* 卡片 2：本次实付登记 */}
            <section className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-4">
              {accountError403 && (
                <Alert
                  showIcon
                  type="error"
                  title={p('executePayAccount403')}
                />
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={
                    personnel
                      ? p('payPayoutAmountLabel')
                      : p('executePayAmount')
                  }
                  required
                >
                  {(id) =>
                    personnel ? (
                      <div>
                        <div
                          id={id}
                          className="rounded border border-[var(--ant-color-border-secondary)] px-3 py-1.5 font-semibold tabular-nums"
                        >
                          {cny(payment.amount)}
                        </div>
                        <div className="mt-1 text-xs text-[var(--ant-color-text-tertiary)]">
                          {p('payPayoutReceiptLocked')}
                        </div>
                        {personnelAmountMismatch && (
                          <div className="mt-1 text-xs text-[var(--ant-color-error)]">
                            {p('payPayoutPartialForbidden')}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <Input
                          id={id}
                          prefix="¥"
                          inputMode="decimal"
                          disabled={Boolean(pending)}
                          value={amountRaw}
                          suffix={
                            !pending &&
                            inputCents !== effectiveRemainingCents &&
                            effectiveRemainingCents > 0n ? (
                              <Button
                                type="link"
                                size="small"
                                className="!h-auto !p-0 text-xs"
                                onClick={() => {
                                  setAmountRaw(
                                    centsText(effectiveRemainingCents),
                                  );
                                  setDirty(true);
                                }}
                              >
                                {p('fillFullRemaining')}
                              </Button>
                            ) : undefined
                          }
                          onChange={(e) => {
                            setAmountRaw(e.target.value);
                            setDirty(true);
                          }}
                        />
                        {inputCents != null &&
                          afterPayRemainingCents != null && (
                            <div className="mt-1 text-xs text-[var(--ant-color-text-tertiary)]">
                              {afterPayRemainingCents === 0n
                                ? p('executePayFullHint')
                                : p('executePayPartialHint', {
                                    remaining: cny(
                                      centsText(afterPayRemainingCents),
                                    ),
                                  })}
                            </div>
                          )}
                        {amountTooHigh && (
                          <div className="mt-1 text-xs text-[var(--ant-color-error)]">
                            {p(
                              exceedsProblemRemaining
                                ? 'compExceedsProblemRemaining'
                                : 'executePayAmountExceed',
                            )}
                          </div>
                        )}
                      </div>
                    )
                  }
                </Field>

                <Field label={p('executePayAccount')} required>
                  {(id) => (
                    <div>
                      <Select
                        id={id}
                        showSearch={{ optionFilterProp: 'label' }}
                        placeholder={p('executePayAccountHint')}
                        disabled={accountError403 || Boolean(pending)}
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
                      {accountBalanceCents != null &&
                        projectedBalanceCents != null && (
                          <div
                            className={`mt-1 text-xs ${balanceInsufficient ? 'font-medium text-[var(--ant-color-error)]' : 'text-[var(--ant-color-text-tertiary)]'}`}
                          >
                            {p('executePayBalancePreview', {
                              before: cny(centsText(accountBalanceCents)),
                              after: cny(centsText(projectedBalanceCents)),
                            })}
                            {balanceInsufficient
                              ? ` · ${p('executePayBalanceInsufficient')}`
                              : ''}
                          </div>
                        )}
                    </div>
                  )}
                </Field>

                <Field label={p('executePayTime')} required>
                  {(id) => (
                    <DatePicker
                      id={id}
                      showTime
                      className="w-full"
                      disabled={Boolean(pending)}
                      value={occurredAt}
                      disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                      onChange={(v) => {
                        if (v) {
                          setOccurredAt(v);
                          setDirty(true);
                        }
                      }}
                    />
                  )}
                </Field>

                <Field label={p('executePayRemark')}>
                  {(id) => (
                    <Input
                      id={id}
                      maxLength={1024}
                      disabled={Boolean(pending)}
                      value={remark}
                      onChange={(e) => {
                        setRemark(e.target.value);
                        setDirty(true);
                      }}
                    />
                  )}
                </Field>
              </div>

              <Field
                label={p('executePayReceipt')}
                required={!recordingUnknown}
              >
                {() => (
                  <VoucherUpload
                    model={FUND_TRANSACTION_VOUCHER_MODEL}
                    files={files}
                    disabled={Boolean(pending)}
                    onChange={(nextFiles) => {
                      setFiles(nextFiles);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>

              {recordingUnknown && (
                <div className="grid gap-2 rounded border border-[var(--ant-color-warning-border)] bg-[var(--ant-color-warning-bg)] p-3">
                  <div className="text-xs font-semibold text-[var(--ant-color-warning-text-active)]">
                    {p('recordUnknownTitle')}
                  </div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {p('recordUnknownHint')}
                  </div>
                  <Field label={p('recordUnknownReason')} required>
                    {(id) => (
                      <Input.TextArea
                        id={id}
                        rows={2}
                        maxLength={1024}
                        value={unknownReason}
                        onChange={(e) => setUnknownReason(e.target.value)}
                      />
                    )}
                  </Field>
                </div>
              )}
            </section>

            {error && <Alert showIcon type="error" title={error} />}
          </div>
        )}
      </Modal>
      {resolving && (
        <UnknownResolveModal
          paymentId={paymentId}
          onCancel={() => setResolving(false)}
          onSaved={(updated) => {
            setResolving(false);
            allowNavigation();
            refreshFinance(['account', 'ledger', 'purchase']);
            onSaved(updated);
          }}
        />
      )}
    </>
  );
}

function payoutErrorCode(error: unknown) {
  return (error as { info?: { code?: string } } | undefined)?.info?.code ?? '';
}
