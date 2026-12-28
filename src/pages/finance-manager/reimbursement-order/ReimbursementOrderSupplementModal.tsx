import { useMutation } from '@tanstack/react-query';
import { Alert, App, Descriptions, Form, Modal, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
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
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import { supplementReimbursement } from '@/services/finance/reimbursementOrder';
import { PURCHASE_VOUCHER_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';

export default function ReimbursementOrderSupplementModal({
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

  const [files, setFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(reimbursement.supplementAttachments ?? []),
  );
  const [error, setError] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const mutation = useMutation({
    mutationFn: () => {
      if (!uploadsReady(files)) {
        throw new Error(
          t(
            'purchase.validationAdvanceVoucherRequired',
            '请上传员工垫付凭证并等待上传完成',
          ),
        );
      }
      const corePayload = {
        id: reimbursement.id,
        version: reimbursement.version,
        attachmentIds: uploadedIds(files),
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
      return supplementReimbursement({
        ...corePayload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      message.success(
        t(
          'purchase.reimbSupplementSuccess',
          '垫付凭证已补正，已重新提交待报销核对',
        ),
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
  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  return (
    <Modal
      open
      destroyOnHidden
      width="min(880px, calc(100vw - 32px))"
      title={t('purchase.reimbSupplementTitle', '补正员工垫付凭证')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={t('purchase.reimbSaveSupplement', '保存补正凭证')}
      cancelText={t('purchase.cancel', '取消')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'purchase.reimbSupplementHint',
            '仅补充实际付款凭证，不修改已审批的金额、拆分或垫付员工；提交后报销单回到待报销核对，不重走采购审批。',
          )}
        </div>
        <Descriptions
          bordered
          size="small"
          colon={false}
          column={{ xs: 1, sm: 2 }}
          items={[
            {
              label: t('purchase.reimbColDoc', '报销单 / 采购'),
              children: (
                <span className="font-semibold">
                  {reimbursement.reimbursementNumber}
                </span>
              ),
            },
            {
              label: t('purchase.reimbColAmount', '报销金额（CNY）'),
              children: (
                <span className="font-semibold">
                  {cny(reimbursement.amount)}（{reimbursement.employeeName}）
                </span>
              ),
            },
          ]}
        />
        <Form component={false} layout="vertical">
          <Form.Item
            label={t('purchase.advanceVoucher', '员工垫付凭证')}
            required
          >
            <VoucherUpload
              model={PURCHASE_VOUCHER_MODEL}
              files={files}
              onChange={(nextFiles) => {
                setFiles(nextFiles);
                setDirty(true);
              }}
            />
          </Form.Item>
        </Form>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
