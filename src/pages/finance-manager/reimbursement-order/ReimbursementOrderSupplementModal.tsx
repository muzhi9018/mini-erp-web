import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Modal, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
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
import { usePurchaseText } from '@/pages/purchase-manager/shared/ui';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { errorMessage, Field } from '@/pages/sales-manager/shared/ui';
import { supplementReimbursement } from '@/services/finance/reimbursementOrder';
import { PURCHASE_VOUCHER_MODEL } from '@/services/system/attachment';

export default function ReimbursementOrderSupplementModal({
  reimbursement,
  onCancel,
  onSaved,
}: {
  reimbursement: Finance.ReimbursementOrder;
  onCancel: () => void;
  onSaved: (updated: Finance.ReimbursementOrder) => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { message } = App.useApp();

  const [files, setFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(reimbursement.supplementAttachments ?? []),
  );
  const [error, setError] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const mutation = useMutation({
    mutationFn: () => {
      if (!uploadsReady(files)) {
        throw new Error(p('validationAdvanceVoucherRequired'));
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
      if (!submission) throw new Error(p('randomUnavailable'));
      submissionRef.current = submission;
      return supplementReimbursement({
        ...corePayload,
        requestId: submission.requestId,
      });
    },
    onSuccess: (updated) => {
      message.success(p('reimbSupplementSuccess'));
      allowNavigation();
      onSaved(updated);
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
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
      width={600}
      title={p('reimbSupplementTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close} disabled={mutation.isPending}>
            {p('cancel')}
          </Button>
          <Button
            type="primary"
            loading={mutation.isPending}
            onClick={() => {
              setError(undefined);
              mutation.mutate();
            }}
          >
            {p('save')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="info" title={p('reimbSupplementHint')} />
        <dl className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('reimbColDoc')}
            </dt>
            <dd className="m-0 font-semibold">
              {reimbursement.reimbursementNumber}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('reimbColAmount')}
            </dt>
            <dd className="m-0 font-semibold">
              {cny(reimbursement.amount)}（{reimbursement.employeeName}）
            </dd>
          </div>
        </dl>
        <Field label={p('advanceVoucher')} required>
          {() => (
            <VoucherUpload
              model={PURCHASE_VOUCHER_MODEL}
              files={files}
              onChange={(nextFiles) => {
                setFiles(nextFiles);
                setDirty(true);
              }}
            />
          )}
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
