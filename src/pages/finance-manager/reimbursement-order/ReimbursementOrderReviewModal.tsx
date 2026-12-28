import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Checkbox, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import {
  InvoiceStatusTag,
  VoucherPreviewTrigger,
} from '@/pages/purchase-manager/shared/ui';
import {
  approveReimbursement,
  rejectReimbursement,
} from '@/services/finance/reimbursementOrder';
import { errorMessage } from '@/utils/error';

export default function ReimbursementOrderReviewModal({
  reimbursement,
  onCancel,
  onSaved,
  restoreFocusTrigger,
}: {
  reimbursement: Finance.ReimbursementOrder;
  onCancel: () => void;
  onSaved: (updated: Finance.ReimbursementOrder) => void;
  restoreFocusTrigger?: HTMLElement | null;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  useRestoreFocus(
    () =>
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main button:not(:disabled)',
      ) ??
      document.querySelector<HTMLElement>(
        '.erp-workspace-page main input:not(:disabled)',
      ),
    restoreFocusTrigger,
  );

  const [check1, setCheck1] = useState(false);
  const [check2, setCheck2] = useState(false);
  const [check3, setCheck3] = useState(false);
  const initialAccountName =
    reimbursement.accountName || reimbursement.employeeName || '';
  const initialBankName = reimbursement.bankName ?? '';
  const initialAccountNo = reimbursement.accountNo ?? '';
  const [accountName, setAccountName] = useState(initialAccountName);
  const [bankName, setBankName] = useState(initialBankName);
  const [accountNo, setAccountNo] = useState(initialAccountNo);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const approveMutation = useMutation({
    mutationFn: () => {
      if (!check1 || !check2 || !check3) {
        throw new Error(
          t(
            'purchase.reimbChecksRequired',
            '通过核对前必须勾选全部三项核对确认',
          ),
        );
      }
      if (!accountName.trim())
        throw new Error(t('purchase.accountNameRequired', '请输入收款户名'));
      if (!bankName.trim())
        throw new Error(t('purchase.bankNameRequired', '请输入开户银行'));
      if (!accountNo.trim())
        throw new Error(t('purchase.accountNoRequired', '请输入收款账号'));
      const corePayload = {
        id: reimbursement.id,
        version: reimbursement.version,
        accountName: accountName.trim(),
        bankName: bankName.trim(),
        // 严格保留原始账号文本与前导零
        accountNo: accountNo.trim(),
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
      return approveReimbursement({
        ...corePayload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      message.success(
        t('purchase.reimbApprovedSuccess', '报销核对已通过，已生成员工付款单'),
      );
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
      );
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => {
      if (!comment.trim())
        throw new Error(
          t('purchase.rejectReasonRequired', '驳回时必须填写驳回原因'),
        );
      return rejectReimbursement({
        id: reimbursement.id,
        version: reimbursement.version,
        rejectReason: comment.trim(),
      });
    },
    onSuccess: (updated) => {
      message.success(t('purchase.reimbRejectedSuccess', '已驳回该采购报销单'));
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
      );
    },
  });

  const busy = approveMutation.isPending || rejectMutation.isPending;
  const dirty =
    check1 ||
    check2 ||
    check3 ||
    accountName !== initialAccountName ||
    bankName !== initialBankName ||
    accountNo !== initialAccountNo ||
    comment.trim() !== '';
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  return (
    <Modal
      open
      destroyOnHidden
      width="min(880px, calc(100vw - 32px))"
      title={`${t('purchase.reimbReviewTitle', '财务报销核对')} · ${reimbursement.reimbursementNumber || reimbursement.id}`}
      onCancel={close}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={close} disabled={busy}>
            {t('purchase.cancel', '取消')}
          </Button>
          <Button
            danger
            loading={rejectMutation.isPending}
            disabled={busy}
            onClick={() => {
              if (busy) return;
              setError(undefined);
              rejectMutation.mutate();
            }}
          >
            {t('purchase.reimbRejectBtn', '核对驳回')}
          </Button>
          <Button
            type="primary"
            loading={approveMutation.isPending}
            disabled={busy}
            onClick={() => {
              if (busy) return;
              setError(undefined);
              approveMutation.mutate();
            }}
          >
            {t('purchase.reimbApproveBtn', '核对通过，生成员工付款单')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={busy}>
        <dl className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.reimbColDoc', '报销单 / 采购')}
            </dt>
            <dd className="m-0 font-semibold">
              {reimbursement.reimbursementNumber} ·{' '}
              {reimbursement.purchaseNumber}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.reimbColAmount', '报销金额（CNY）')}
            </dt>
            <dd className="m-0 font-semibold text-[var(--ant-color-success)]">
              {cny(reimbursement.amount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.advanceEmployee', '实际垫付员工')}
            </dt>
            <dd className="m-0">{reimbursement.employeeName || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.progressInvoice', '发票核对')}
            </dt>
            <dd className="m-0 flex flex-wrap items-center gap-1.5">
              <InvoiceStatusTag status={reimbursement.invoiceStatus} />
              <span className="text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  'purchase.reimbInvoiceNotice',
                  '发票统一保存在采购单；后补或补正发票不会让已通过的报销重新审批，也不会重复生成应付或付款。',
                )}
              </span>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.advanceVoucher', '员工垫付凭证')}
            </dt>
            <dd className="m-0 flex flex-wrap gap-3">
              <VoucherPreviewTrigger
                attachments={reimbursement.advanceAttachments}
              />
              {reimbursement.supplementAttachments?.length ? (
                <VoucherPreviewTrigger
                  attachments={reimbursement.supplementAttachments}
                  label={`${t('purchase.reimbActionSupplement', '补正垫付凭证')} (${reimbursement.supplementAttachments.length})`}
                />
              ) : null}
            </dd>
          </div>
        </dl>

        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'purchase.reimbReviewNotice',
            '仅核对实际垫付、锁定金额和收款员工。无需等待收货或发票，不重复采购业务审批。',
          )}
        </div>

        <div className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3">
          <Checkbox
            checked={check1}
            onChange={(e) => setCheck1(e.target.checked)}
          >
            {t('purchase.reimbCheck1', '凭证能确认员工已经实际支付')}
          </Checkbox>
          <Checkbox
            checked={check2}
            onChange={(e) => setCheck2(e.target.checked)}
          >
            {t('purchase.reimbCheck2', '垫付凭证金额与采购锁定垫付金额一致')}
          </Checkbox>
          <Checkbox
            checked={check3}
            onChange={(e) => setCheck3(e.target.checked)}
          >
            {t('purchase.reimbCheck3', '收款人为实际垫付员工，收款资料一致')}
          </Checkbox>
        </div>

        <div className="grid gap-3 rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
          <div className="text-xs font-semibold text-[var(--ant-color-primary-text)]">
            {t(
              'purchase.reimbPayeeSection',
              '员工固定收款资料（核对通过后锁定至员工付款单）',
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('purchase.accountName', '收款户名')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                />
              )}
            </Field>
            <Field label={t('purchase.bankName', '银行')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              )}
            </Field>
            <Field label={t('purchase.accountNo', '收款账号')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={64}
                  className="font-mono"
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                />
              )}
            </Field>
          </div>
        </div>

        <Field label={t('purchase.reimbReviewComment', '核对意见 / 驳回原因')}>
          {(id) => (
            <Input.TextArea
              id={id}
              rows={2}
              maxLength={1024}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          )}
        </Field>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
