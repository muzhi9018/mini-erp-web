import { ModalForm, ProFormTextArea } from '@ant-design/pro-components';
import { useMutation } from '@tanstack/react-query';
import { Alert, App, Form, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
} from '@/pages/finance-manager/VoucherUpload';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { supplementProblem } from '@/services/sales/salesOrderProblem';
import { ORDER_PROBLEM_ATTACHMENT_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';
import { useProblemText } from '../shared';

type SupplementFormValues = {
  resolution?: string;
};

export function SupplementModal({
  problem,
  onCancel,
  onSaved,
}: {
  problem: Sales.Problem;
  onCancel: () => void;
  onSaved: (updated: Sales.Problem) => void;
}) {
  const t = useProblemText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  useRestoreFocus();
  const [files, setFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(problem.attachments),
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const mutation = useMutation({
    mutationFn: (payload: Sales.ProblemSupplementInput) =>
      supplementProblem(payload),
    onSuccess: (updated) => {
      message.success(t('msgSupplemented'));
      allowNavigation();
      refreshFinance(['problem']);
      onSaved(updated);
    },
    onError: (cause) => {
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

  const handleSave = async (values: SupplementFormValues) => {
    if (mutation.isPending) return false;
    setError(undefined);
    const ids = uploadedIds(files);
    const resolution = values.resolution ?? '';
    if (!resolution.trim() && ids.length === 0) {
      setError(t('valSupplementRequired'));
      return false;
    }
    const core = {
      id: problem.id,
      version: problem.version,
      resolution: resolution.trim() || null,
      attachmentIds: ids,
    };
    const sub = nextSubmissionSafely(submissionRef.current, core);
    if (!sub) {
      setError(t('valRandomUnavailable'));
      return false;
    }
    submissionRef.current = sub;
    try {
      await mutation.mutateAsync({ ...core, requestId: sub.requestId });
    } catch {
      /* onError keeps the form open with the original input and attachments. */
    }
    return false;
  };

  return (
    <ModalForm<SupplementFormValues>
      open
      width={680}
      title={t('supplementModalTitle')}
      initialValues={{ resolution: problem.resolution ?? '' }}
      disabled={mutation.isPending}
      autoFocusFirstInput={false}
      onValuesChange={() => setDirty(true)}
      onFinish={handleSave}
      modalProps={{
        destroyOnHidden: true,
        className: styles.problemModal,
        onCancel: close,
        okText: t('saveChanges'),
        cancelText: t('cancel'),
      }}
      submitter={{ resetButtonProps: { disabled: mutation.isPending } }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert showIcon type="info" title={t('supplementHint')} />
        <ProFormTextArea
          name="resolution"
          label={t('fieldResolution')}
          placeholder={t('fieldResolutionPlaceholder')}
          fieldProps={{ rows: 4, maxLength: 4096 }}
        />
        <Form.Item label={t('fieldAttachments')}>
          <VoucherUpload
            model={ORDER_PROBLEM_ATTACHMENT_MODEL}
            files={files}
            onChange={(next) => {
              setFiles(next);
              setDirty(true);
            }}
          />
        </Form.Item>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </ModalForm>
  );
}
