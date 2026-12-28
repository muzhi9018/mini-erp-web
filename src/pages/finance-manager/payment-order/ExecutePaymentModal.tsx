import { useMutation, useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import purchaseZh from '@/locales/zh-CN/purchase';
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
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import VoucherUpload, {
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import { getCompanyAccountBalance } from '@/services/finance/companyAccount';
import {
  executePaymentOrder,
  getPaymentOrder,
  recordUnknownPaymentOrder,
} from '@/services/finance/paymentOrder';
import { getProblemPayments } from '@/services/sales/salesOrderProblem';
import { FUND_TRANSACTION_VOUCHER_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';
import { currencySymbol } from '@/utils/money';
import { PaymentExecutionSummary } from './components/PaymentExecutionSummary';
import { PendingExecutionAlert } from './components/PendingExecutionAlert';
import { paymentBusinessTypeKey } from './paymentOrderFilters';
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
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { message } = App.useApp();
  useRestoreFocus(
    () =>
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main [role="tabpanel"][aria-hidden="false"] button.ant-btn:not(:disabled)',
      ) ??
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main button.ant-btn:not(:disabled)',
      ) ??
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main input:not(:disabled)',
      ),
  );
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

  const accountsQuery = useCompanyAccountOptions('PAYMENT', {
    scopeKey,
    enabled: canReadAccountOptions,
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
  const paymentKindKey = paymentBusinessTypeKey(payment?.sourceType);
  const paymentErrorText = (kind: 'conflict' | 'mismatch' | 'paid') => {
    if (personnel) {
      return kind === 'conflict'
        ? t(
            'purchase.payPayoutSourceVersionConflict',
            '来源发放单已更新，已重新读取最新版本，请核对后重试',
          )
        : kind === 'mismatch'
          ? t(
              'purchase.payPayoutSnapshotMismatch',
              '收款对象、收款资料或金额与来源发放单不一致，请核对最新单据',
            )
          : t(
              'purchase.payPayoutPaidNoRepay',
              '已全额发放，不能重复或分笔支付',
            );
    }
    const type = t(
      `purchase.${paymentKindKey}`,
      (purchaseZh as Record<string, string>)[paymentKindKey],
    );
    return kind === 'conflict'
      ? t(
          'purchase.paySourceUpdatedByType',
          '{type}已更新，已重新读取最新版本，请核对后重试',
          { type },
        )
      : kind === 'mismatch'
        ? t(
            'purchase.paySourceMismatchByType',
            '收款对象、收款资料或金额与{type}不一致，请核对最新单据',
            { type },
          )
        : t('purchase.payPaidNoRepayByType', '{type}已付清，不能重复支付', {
            type,
          });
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
      message.success(
        t(
          'purchase.pendingAppliedSuccess',
          '已确认原支付请求执行成功，已刷新付款状态',
        ),
      );
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(payment);
    }
  }, [
    message,
    onSaved,
    t,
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
    if (!payment)
      return {
        error: t('purchase.actionFailed', '操作失败，请稍后重试'),
      };
    if (payment.hasUnknownTransaction) {
      return {
        error: t(
          'purchase.unknownBlockPayHint',
          '存在结果待核对交易，禁止重复支付，请先点击「核对原结果」',
        ),
      };
    }
    if (personnel) {
      if (inputCents == null || inputCents !== lockedCents) {
        return {
          error: t(
            'purchase.payPayoutPartialForbidden',
            '工资及佣金只允许按整单全额一次支付，不支持拆分金额',
          ),
        };
      }
      if (payment.sourceVersion == null) {
        return {
          error: t(
            'purchase.payPayoutSourceVersionMissing',
            '来源发放单版本缺失，无法提交整单发放，请刷新后重试',
          ),
        };
      }
    }
    if (parsedAmount.value == null || inputCents == null || inputCents <= 0n) {
      return {
        error: t(
          'purchase.executePayAmountInvalid',
          '请输入大于 0 且最多 2 位小数的付款金额',
        ),
      };
    }
    if (!personnel && inputCents > remainingCents) {
      return {
        error: t(
          'purchase.executePayAmountExceed',
          '本次执行金额必须大于 0 且不超过当前剩余可付金额',
        ),
      };
    }
    if (exceedsProblemRemaining) {
      return {
        error: t(
          'purchase.compExceedsProblemRemaining',
          '本次实付金额不能超过问题单整体剩余待付额度',
        ),
      };
    }
    if (!accountId) {
      return {
        error: t('purchase.executePayAccountRequired', '请选择公司付款账户'),
      };
    }
    if (balanceInsufficient) {
      return {
        error: t(
          'purchase.executePayBalanceInsufficient',
          '付款账户余额不足，无法提交',
        ),
      };
    }
    if (!occurredAt?.isValid() || occurredAt.isAfter(dayjs())) {
      return {
        error: t(
          'purchase.executePayTimeInvalid',
          '实际付款时间不能晚于当前时间',
        ),
      };
    }
    if (!uploadsReady(files)) {
      return {
        error: t(
          'purchase.executePayReceiptRequired',
          '确认支付成功前必须上传有效付款回单',
        ),
      };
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
    if (!submission)
      return {
        error: t(
          'purchase.randomUnavailable',
          '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
        ),
      };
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
      message.success(
        t(
          'purchase.executePaySuccess',
          '实付登记成功，已回写账户余额、资金流水与单据进度',
        ),
      );
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(updated);
    },
    onError: (cause, request) => {
      submitLockRef.current = false;
      if (isUncertainError(cause)) {
        setPending(request);
        savePendingExecution(request, scopeKey);
        setError(
          t(
            'purchase.uncertainResult',
            '请求结果不确定（网络超时或服务中断），请先刷新核对，切勿重复提交',
          ),
        );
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
        setError(
          errorMessage(
            cause,
            t('purchase.actionFailed', '操作失败，请稍后重试'),
          ),
        );
      }
    },
  });

  const buildUnknownInput = ():
    | { input: Finance.PaymentOrderUnknownInput; error?: undefined }
    | { input?: undefined; error: string } => {
    if (!payment)
      return {
        error: t('purchase.actionFailed', '操作失败，请稍后重试'),
      };
    if (!unknownReason.trim()) {
      return {
        error: t('purchase.recordUnknownReasonRequired', '请输入待核对原因'),
      };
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
        return {
          error: t(
            'purchase.unknownBlockPayHint',
            '存在结果待核对交易，禁止重复支付，请先点击「核对原结果」',
          ),
        };
      }
      if (personnel) {
        if (inputCents == null || inputCents !== lockedCents) {
          return {
            error: t(
              'purchase.payPayoutPartialForbidden',
              '工资及佣金只允许按整单全额一次支付，不支持拆分金额',
            ),
          };
        }
        if (payment.sourceVersion == null) {
          return {
            error: t(
              'purchase.payPayoutSourceVersionMissing',
              '来源发放单版本缺失，无法提交整单发放，请刷新后重试',
            ),
          };
        }
      }
      if (
        parsedAmount.value == null ||
        inputCents == null ||
        inputCents <= 0n
      ) {
        return {
          error: t(
            'purchase.executePayAmountInvalid',
            '请输入大于 0 且最多 2 位小数的付款金额',
          ),
        };
      }
      if (!personnel && inputCents > remainingCents) {
        return {
          error: t(
            'purchase.executePayAmountExceed',
            '本次执行金额必须大于 0 且不超过当前剩余可付金额',
          ),
        };
      }
      if (exceedsProblemRemaining) {
        return {
          error: t(
            'purchase.compExceedsProblemRemaining',
            '本次实付金额不能超过问题单整体剩余待付额度',
          ),
        };
      }
      if (!accountId) {
        return {
          error: t('purchase.executePayAccountRequired', '请选择公司付款账户'),
        };
      }
      if (!occurredAt?.isValid() || occurredAt.isAfter(dayjs())) {
        return {
          error: t(
            'purchase.executePayTimeInvalid',
            '实际付款时间不能晚于当前时间',
          ),
        };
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
    if (!submission)
      return {
        error: t(
          'purchase.randomUnavailable',
          '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
        ),
      };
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
      message.success(
        t(
          'purchase.recordUnknownSuccess',
          '已登记结果待核对，已锁定本付款单禁止重复支付',
        ),
      );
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
        setError(
          t(
            'purchase.uncertainResult',
            '请求结果不确定（网络超时或服务中断），请先刷新核对，切勿重复提交',
          ),
        );
        void paymentQuery.refetch();
      } else {
        setError(
          errorMessage(
            cause,
            t('purchase.actionFailed', '操作失败，请稍后重试'),
          ),
        );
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
        setError(
          errorMessage(
            result.error,
            t('purchase.actionFailed', '操作失败，请稍后重试'),
          ),
        );
        return;
      }
      const latest = result.data;
      if (!latest || latest.hasUnknownTransaction) return;
      const beforeCents = toCents(pending.netPaidBefore) ?? 0n;
      const nowCents = toCents(latest.netPaidAmount) ?? 0n;
      if (nowCents <= beforeCents) {
        message.info(
          t(
            'purchase.pendingRequeryStill',
            '服务端仍未显示本次支付已执行，请继续核对银行结果；核实前不可重复支付',
          ),
        );
      }
    } catch (cause) {
      if (!isBusinessError(cause)) {
        setError(
          errorMessage(
            cause,
            t('purchase.actionFailed', '操作失败，请稍后重试'),
          ),
        );
      }
    }
  };

  return (
    <>
      <Modal
        open
        destroyOnHidden
        focusTriggerAfterClose={false}
        width="min(900px, calc(100vw - 40px))"
        styles={{
          body: {
            maxHeight: 'min(860px, calc(100dvh - 150px))',
            overflowY: 'auto',
          },
        }}
        title={t('purchase.executePayModalTitle', '执行支付')}
        onCancel={close}
        footer={
          payment && !payment.hasUnknownTransaction ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-left text-xs text-[var(--ant-color-text-secondary)]">
                {error ? (
                  <span className="text-[var(--ant-color-error)]">{error}</span>
                ) : personnel && payment ? (
                  <span>
                    {cny(payment.amount)} ·{' '}
                    {t(
                      'purchase.payPayoutLockedHint',
                      '员工薪资 / 代理佣金为整单全额发放，金额只读，不支持分笔或部分支付。',
                    )}{' '}
                    · {payment.accountName || payment.payeeName}
                  </span>
                ) : inputCents != null && afterPayRemainingCents != null ? (
                  <span>
                    {cny(centsText(inputCents))} ·{' '}
                    {afterPayRemainingCents === 0n
                      ? t(
                          'purchase.executePayFullHint',
                          '本次实付后该付款单将付清（余 {amount}）',
                          { amount: cny(0) },
                        )
                      : t(
                          'purchase.executePayPartialHint',
                          '部分支付，付后仍剩余 {remaining}，可继续在原单执行',
                          {
                            remaining: cny(centsText(afterPayRemainingCents)),
                          },
                        )}{' '}
                    · {payment.accountName || payment.payeeName}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={close} disabled={busy}>
                  {t('purchase.cancel', '取消')}
                </Button>
                {pending ? (
                  <>
                    <Button
                      loading={paymentQuery.isFetching}
                      disabled={busy}
                      onClick={() => void handleRequery()}
                    >
                      {t('purchase.pendingRequeryBtn', '重新查询付款结果')}
                    </Button>
                    {!recordingUnknown && (
                      <Button
                        disabled={busy || !payment.executable}
                        onClick={() => setRecordingUnknown(true)}
                      >
                        {t('purchase.recordUnknownBtn', '登记结果待核对')}
                      </Button>
                    )}
                    {recordingUnknown && (
                      <Button
                        type="primary"
                        danger
                        loading={unknownMutation.isPending}
                        onClick={handleRecordUnknown}
                      >
                        {t('purchase.recordUnknownBtn', '登记结果待核对')}
                      </Button>
                    )}
                    <Button type="primary" disabled>
                      {t('purchase.executePayConfirmBtn', '确认实际执行')}
                    </Button>
                  </>
                ) : (
                  <>
                    {!recordingUnknown && (
                      <Button
                        disabled={busy || !payment.executable}
                        onClick={() => setRecordingUnknown(true)}
                      >
                        {t('purchase.recordUnknownBtn', '登记结果待核对')}
                      </Button>
                    )}
                    {recordingUnknown ? (
                      <Button
                        type="primary"
                        danger
                        loading={unknownMutation.isPending}
                        onClick={handleRecordUnknown}
                      >
                        {t('purchase.recordUnknownBtn', '登记结果待核对')}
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
                        {t('purchase.executePayConfirmBtn', '确认实际执行')}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : payment?.hasUnknownTransaction ? (
            <div className="flex justify-end gap-2">
              <Button onClick={close}>{t('purchase.close', '关闭')}</Button>
              <Button type="primary" onClick={() => setResolving(true)}>
                {t('purchase.resolveUnknownTitle', '核对原付款结果')}
              </Button>
            </div>
          ) : (
            <Button onClick={close}>{t('purchase.close', '关闭')}</Button>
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
            {payment && (
              <p className="-mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  'purchase.executePayModalDesc',
                  '上游已审批，本付款单不设独立审批；确认真实支付结果后登记，核销明细实付后生效。',
                )}
              </p>
            )}
            {payment.hasUnknownTransaction && (
              <Alert
                showIcon
                type="warning"
                title={t(
                  'purchase.unknownBlockPayHint',
                  '存在结果待核对交易，禁止重复支付，请先点击「核对原结果」',
                )}
                description={t(
                  'purchase.pendingBackendUnknown',
                  '服务端已登记结果待核对，请核对原付款结果',
                )}
              />
            )}
            {!payment.executable && !payment.hasUnknownTransaction && (
              <Alert
                showIcon
                type="warning"
                title={
                  payment.blockReason ||
                  t('purchase.actionFailed', '操作失败，请稍后重试')
                }
              />
            )}
            <PendingExecutionAlert pending={pending} />

            {/* 卡片 1：付款单与固定收款资料（只读） */}
            <PaymentExecutionSummary
              payment={payment}
              personnel={personnel}
              compensation={compensation}
              remainingCents={remainingCents}
              effectiveRemainingCents={effectiveRemainingCents}
              problemRemainingCents={problemRemainingCents}
              paidPercent={paidPercent}
            />

            {/* 卡片 2：本次实付登记 */}
            <section className="grid gap-3 rounded-lg border border-[var(--ant-color-border-secondary)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ant-color-border-secondary)] pb-3">
                <div className="grid gap-0.5">
                  <strong className="text-sm font-semibold">
                    {t('purchase.executePaySectionTitle', '本次实付登记')}
                  </strong>
                  <span className={`text-xs ${styles.muted}`}>
                    {t(
                      'purchase.executePaySectionDesc',
                      '按银行真实付款结果登记，提交后同步回写资金流水、应付核销与来源单据',
                    )}
                  </span>
                </div>
                <span className="inline-flex whitespace-nowrap rounded-full border border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-2.5 py-0.5 text-xs text-[var(--ant-color-text-secondary)]">
                  {personnel
                    ? t('purchase.payActionFullPay', '整单全额发放')
                    : t('purchase.executePayPartialPill', '支持部分支付')}
                </span>
              </div>
              {accountError403 && (
                <Alert
                  showIcon
                  type="error"
                  title={t(
                    'purchase.executePayAccount403',
                    '无法读取公司付款账户下拉（缺少账户查询权限），请联系管理员配置 finance-manager:company-account:query 或 balance-query',
                  )}
                />
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={
                    personnel
                      ? t(
                          'purchase.payPayoutAmountLabel',
                          '整单发放金额（只读）（CNY）',
                        )
                      : t(
                          'purchase.executePayAmount',
                          '本次实际执行金额（CNY）',
                        )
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
                          {t(
                            'purchase.payPayoutReceiptLocked',
                            '整单应发金额由来源发放单锁定',
                          )}
                        </div>
                        {personnelAmountMismatch && (
                          <div className="mt-1 text-xs text-[var(--ant-color-error)]">
                            {t(
                              'purchase.payPayoutPartialForbidden',
                              '工资及佣金只允许按整单全额一次支付，不支持拆分金额',
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <Input
                          id={id}
                          prefix={currencySymbol('CNY')}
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
                                {t(
                                  'purchase.fillFullRemaining',
                                  '填入全部剩余',
                                )}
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
                                ? t(
                                    'purchase.executePayFullHint',
                                    '本次实付后该付款单将付清（余 {amount}）',
                                    { amount: cny(0) },
                                  )
                                : t(
                                    'purchase.executePayPartialHint',
                                    '部分支付，付后仍剩余 {remaining}，可继续在原单执行',
                                    {
                                      remaining: cny(
                                        centsText(afterPayRemainingCents),
                                      ),
                                    },
                                  )}
                            </div>
                          )}
                        {amountTooHigh && (
                          <div className="mt-1 text-xs text-[var(--ant-color-error)]">
                            {exceedsProblemRemaining
                              ? t(
                                  'purchase.compExceedsProblemRemaining',
                                  '本次实付金额不能超过问题单整体剩余待付额度',
                                )
                              : t(
                                  'purchase.executePayAmountExceed',
                                  '本次执行金额必须大于 0 且不超过当前剩余可付金额',
                                )}
                          </div>
                        )}
                      </div>
                    )
                  }
                </Field>

                <Field
                  label={t('purchase.executePayAccount', '公司付款账户')}
                  required
                >
                  {(id) => (
                    <div>
                      <Select
                        id={id}
                        showSearch={{ optionFilterProp: 'label' }}
                        placeholder={t(
                          'purchase.executePayAccountHint',
                          '仅列出已启用、已启账且支持付款的 CNY 账户',
                        )}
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
                            {t(
                              'purchase.executePayBalancePreview',
                              '当前账面 {before} → 扣款后预计 {after}',
                              {
                                before: cny(centsText(accountBalanceCents)),
                                after: cny(centsText(projectedBalanceCents)),
                              },
                            )}
                            {balanceInsufficient
                              ? ` · ${t('purchase.executePayBalanceInsufficient', '付款账户余额不足，无法提交')}`
                              : ''}
                          </div>
                        )}
                    </div>
                  )}
                </Field>

                <Field
                  label={t('purchase.executePayTime', '实际付款时间')}
                  required
                >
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

                <Field label={t('purchase.executePayRemark', '付款备注')}>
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
                label={t('purchase.executePayReceipt', '实际付款回单')}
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
                    {t('purchase.recordUnknownTitle', '登记银行结果待核对')}
                  </div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t(
                      'purchase.recordUnknownHint',
                      '当支付提交后超时或银行扣款结果不明确时，可先登记为结果待核对以锁定本单，禁止重复支付，核实银行后再确认成功或失败。',
                    )}
                  </div>
                  <Field
                    label={t('purchase.recordUnknownReason', '待核对原因')}
                    required
                  >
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
