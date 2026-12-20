import { useMutation } from '@tanstack/react-query';
import { Alert, App, Descriptions, Form, Modal, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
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
import { supplementReimbursement } from '@/services/finance/reimbursementOrder';
import { PURCHASE_VOUCHER_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';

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
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={p('save')}
      cancelText={p('cancel')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="info" title={p('reimbSupplementHint')} />
        <Descriptions
          bordered
          size="small"
          colon={false}
          column={{ xs: 1, sm: 2 }}
          items={[
            {
              label: p('reimbColDoc'),
              children: (
                <span className="font-semibold">
                  {reimbursement.reimbursementNumber}
                </span>
              ),
            },
            {
              label: p('reimbColAmount'),
              children: (
                <span className="font-semibold">
                  {cny(reimbursement.amount)}（{reimbursement.employeeName}）
                </span>
              ),
            },
          ]}
        />
        <Form component={false} layout="vertical">
          <Form.Item label={p('advanceVoucher')} required>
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
