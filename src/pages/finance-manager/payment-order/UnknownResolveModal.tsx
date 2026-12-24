import { useMutation, useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Radio, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import {
  confirmUnknownPaymentOrderFailed,
  confirmUnknownPaymentOrderSuccess,
  getPaymentOrder,
} from '@/services/finance/paymentOrder';
import { FUND_TRANSACTION_VOUCHER_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';
import { UnknownTransactionSummary } from './components/UnknownTransactionSummary';
import { clearPendingExecution } from './pendingExecution';

export default function UnknownResolveModal({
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
    queryKey: ['payment-order-unknown', scopeKey, paymentId],
    queryFn: () => getPaymentOrder(paymentId),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  const [choice, setChoice] = useState<'SUCCESS' | 'FAILED'>('SUCCESS');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [failedReason, setFailedReason] = useState('');
  const [error, setError] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const resolveLockRef = useRef(false);

  const payment = paymentQuery.data;
  const unknownTxn = (payment?.transactions ?? []).find(
    (t) => t.status === 'UNKNOWN',
  );
  const existingAttachments = unknownTxn?.attachments ?? [];
  const existingIds = existingAttachments.map((a) => String(a.id));
  const canReadAccounts =
    hasPermission('finance-manager:company-account:query') ||
    hasPermission('finance-manager:company-account:balance-query') ||
    hasPermission('finance-manager:company-account:reconciliation') ||
    hasPermission('finance-manager:fund-transaction:query');
  const accountsQuery = useCompanyAccountOptions('PAYMENT', {
    scopeKey,
    enabled: canReadAccounts && Boolean(unknownTxn?.accountId),
  });
  const resolvedAccount = (accountsQuery.data ?? []).find(
    (account) => String(account.id) === String(unknownTxn?.accountId),
  );
  const accountLabel =
    unknownTxn?.accountTitle ||
    (resolvedAccount
      ? `${resolvedAccount.title}（${resolvedAccount.bankName}）`
      : unknownTxn?.accountId != null
        ? String(unknownTxn.accountId)
        : '—');
  const personnel =
    payment?.sourceType === 'PAYROLL' || payment?.sourceType === 'COMMISSION';
  const compensation = payment?.sourceType === 'COMPENSATION';

  const successMutation = useMutation({
    mutationFn: () => {
      if (!payment || !unknownTxn)
        throw new Error(t('purchase.actionFailed', '操作失败，请稍后重试'));
      if (personnel && payment.sourceVersion == null) {
        throw new Error(
          t(
            'purchase.payPayoutSourceVersionMissing',
            '来源发放单版本缺失，无法提交整单发放，请刷新后重试',
          ),
        );
      }
      const newIds = uploadedIds(files);
      const hasAnyReceipt =
        (files.length > 0 && uploadsReady(files)) ||
        (files.length === 0 && existingIds.length > 0);
      if (!hasAnyReceipt) {
        throw new Error(
          t(
            'purchase.executePayReceiptRequired',
            '确认支付成功前必须上传有效付款回单',
          ),
        );
      }
      const corePayload = {
        paymentId: payment.id,
        version: payment.version,
        ...((personnel || compensation) && payment.sourceVersion != null
          ? { sourceVersion: Number(payment.sourceVersion) }
          : {}),
        transactionId: unknownTxn.id,
        transactionVersion: Number(unknownTxn.version ?? 0),
        attachmentIds: newIds.length > 0 ? newIds : undefined,
      };
      const submission = nextSubmissionSafely(
        submissionRef.current,
        corePayload,
      );
      if (!submission)
        throw new Error(
          t(
            'purchase.randomUnavailable',
            '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
          ),
        );
      submissionRef.current = submission;
      return confirmUnknownPaymentOrderSuccess({
        ...corePayload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      resolveLockRef.current = false;
      clearPendingExecution(paymentId, scopeKey);
      message.success(
        t(
          'purchase.resolveSuccessDone',
          '已按原交易补记成功结果并刷新余额与单据状态',
        ),
      );
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(updated);
    },
    onError: (cause) => {
      resolveLockRef.current = false;
      if (isVersionConflict(cause)) {
        setError(
          t(
            'purchase.versionConflict',
            '记录已被更新，已刷新最新数据，请确认后重试',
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

  const failedMutation = useMutation({
    mutationFn: () => {
      if (!payment || !unknownTxn)
        throw new Error(t('purchase.actionFailed', '操作失败，请稍后重试'));
      if (personnel && payment.sourceVersion == null) {
        throw new Error(
          t(
            'purchase.payPayoutSourceVersionMissing',
            '来源发放单版本缺失，无法提交整单发放，请刷新后重试',
          ),
        );
      }
      if (!failedReason.trim()) {
        throw new Error(
          t(
            'purchase.resolveFailedReasonRequired',
            '确认失败时必须填写核实说明',
          ),
        );
      }
      const corePayload = {
        paymentId: payment.id,
        version: payment.version,
        ...((personnel || compensation) && payment.sourceVersion != null
          ? { sourceVersion: Number(payment.sourceVersion) }
          : {}),
        transactionId: unknownTxn.id,
        transactionVersion: Number(unknownTxn.version ?? 0),
        reason: failedReason.trim(),
      };
      const submission = nextSubmissionSafely(
        submissionRef.current,
        corePayload,
      );
      if (!submission)
        throw new Error(
          t(
            'purchase.randomUnavailable',
            '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
          ),
        );
      submissionRef.current = submission;
      return confirmUnknownPaymentOrderFailed({
        ...corePayload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      resolveLockRef.current = false;
      clearPendingExecution(paymentId, scopeKey);
      message.success(
        t(
          'purchase.resolveFailedDone',
          '已确认原交易失败并解除待核对锁定，可重新发起支付',
        ),
      );
      allowNavigation();
      refreshFinance(['account', 'ledger', 'purchase']);
      onSaved(updated);
    },
    onError: (cause) => {
      resolveLockRef.current = false;
      if (isVersionConflict(cause)) {
        setError(
          t(
            'purchase.versionConflict',
            '记录已被更新，已刷新最新数据，请确认后重试',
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

  const busy = successMutation.isPending || failedMutation.isPending;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);
  const handleResolve = () => {
    if (busy || resolveLockRef.current) return;
    setError(undefined);
    resolveLockRef.current = true;
    if (choice === 'SUCCESS') {
      successMutation.mutate();
    } else {
      failedMutation.mutate();
    }
  };

  return (
    <Modal
      open
      destroyOnHidden
      focusTriggerAfterClose={false}
      width="min(880px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(720px, calc(100dvh - 200px))',
          overflowY: 'auto',
        },
      }}
      title={t('purchase.resolveUnknownTitle', '核对原付款结果')}
      onCancel={close}
      footer={
        payment && unknownTxn ? (
          <div className="flex justify-end gap-2">
            <Button onClick={close} disabled={busy}>
              {t('purchase.cancel', '取消')}
            </Button>
            {choice === 'SUCCESS' ? (
              <Button
                type="primary"
                loading={successMutation.isPending}
                onClick={handleResolve}
              >
                {t('purchase.resolveSuccessBtn', '按原交易补记成功结果')}
              </Button>
            ) : (
              <Button
                type="primary"
                danger
                loading={failedMutation.isPending}
                onClick={handleResolve}
              >
                {t('purchase.resolveFailedBtn', '确认失败并解除锁定')}
              </Button>
            )}
          </div>
        ) : (
          <Button onClick={onCancel}>{t('purchase.close', '关闭')}</Button>
        )
      }
    >
      {paymentQuery.isPending || paymentQuery.error || !payment ? (
        <QueryStatus
          pending={paymentQuery.isPending}
          error={paymentQuery.error}
          retry={() => paymentQuery.refetch()}
        />
      ) : !unknownTxn ? (
        <Alert showIcon type="info" title={t('purchase.empty', '暂无数据')} />
      ) : (
        <div className={styles.stack} inert={busy}>
          <Alert
            showIcon
            type="warning"
            title={t(
              'purchase.resolveUnknownHint',
              '当前存在结果待核对交易，在核实完成前禁止重新支付。请核实银行真实扣款结果后选择对应处理：',
            )}
          />

          <UnknownTransactionSummary
            payment={payment}
            transaction={unknownTxn}
            accountLabel={accountLabel}
          />

          <Radio.Group
            value={choice}
            onChange={(e) => {
              setChoice(e.target.value);
              setDirty(true);
              setError(undefined);
            }}
            className="grid gap-2"
          >
            <Radio value="SUCCESS">
              {t(
                'purchase.resolveOptionSuccess',
                '原支付已成功（按原交易补记成功结果）',
              )}
            </Radio>
            <Radio value="FAILED">
              {t(
                'purchase.resolveOptionFailed',
                '确认失败且未扣款（解除锁定并允许重试）',
              )}
            </Radio>
          </Radio.Group>

          {choice === 'SUCCESS' ? (
            <div className="grid gap-3 rounded border border-[var(--ant-color-border-secondary)] p-3">
              <Alert
                showIcon
                type="info"
                title={t(
                  'purchase.resolveOriginalLocked',
                  '原交易金额、公司账户与付款时间已锁定，核对或补齐回单后补记一次成功结果，不会重复扣款。',
                )}
              />
              <Field
                label={t('purchase.executePayReceipt', '实际付款回单')}
                required={existingIds.length === 0}
              >
                {() => (
                  <VoucherUpload
                    model={FUND_TRANSACTION_VOUCHER_MODEL}
                    files={
                      files.length
                        ? files
                        : existingAttachments.length
                          ? toUploadFiles(existingAttachments)
                          : []
                    }
                    onChange={(nextFiles) => {
                      setFiles(nextFiles);
                      setDirty(true);
                    }}
                  />
                )}
              </Field>
            </div>
          ) : (
            <Field
              label={t('purchase.resolveFailedReason', '核实失败说明')}
              required
            >
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={3}
                  maxLength={1024}
                  value={failedReason}
                  onChange={(e) => {
                    setFailedReason(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
          )}

          {error && <Alert showIcon type="error" title={error} />}
        </div>
      )}
    </Modal>
  );
}
