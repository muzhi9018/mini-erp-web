import { ModalForm, ProFormTextArea } from '@ant-design/pro-components';
import { useMutation } from '@tanstack/react-query';
import { Alert, App, Form, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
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
  const t = useI18n();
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
      message.success(t('problem.msgSupplemented', '已补充处理说明'));
      allowNavigation();
      refreshFinance(['problem']);
      onSaved(updated);
    },
    onError: (cause) => {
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

  const handleSave = async (values: SupplementFormValues) => {
    if (mutation.isPending) return false;
    setError(undefined);
    const ids = uploadedIds(files);
    const resolution = values.resolution ?? '';
    if (!resolution.trim() && ids.length === 0) {
      setError(
        t('problem.valSupplementRequired', '请至少填写处理说明或上传附件'),
      );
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
      setError(
        t(
          'problem.valRandomUnavailable',
          '当前浏览器不支持安全随机生成，无法创建幂等请求键',
        ),
      );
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
      title={t('problem.supplementModalTitle', '补充处理说明与附件')}
      initialValues={{ resolution: problem.resolution ?? '' }}
      disabled={mutation.isPending}
      autoFocusFirstInput={false}
      onValuesChange={() => setDirty(true)}
      onFinish={handleSave}
      modalProps={{
        destroyOnHidden: true,
        className: styles.problemModal,
        onCancel: close,
        okText: t('problem.saveChanges', '保存修改'),
        cancelText: t('problem.cancel', '取消'),
      }}
      submitter={{ resetButtonProps: { disabled: mutation.isPending } }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="info"
          title={t(
            'problem.supplementHint',
            '至少填写处理说明或更新证明附件中的一项。',
          )}
        />
        <ProFormTextArea
          name="resolution"
          label={t('problem.fieldResolution', '处理说明')}
          placeholder={t(
            'problem.fieldResolutionPlaceholder',
            '记录协商结果、补救措施或结案说明（关闭前必填）',
          )}
          fieldProps={{ rows: 4, maxLength: 4096 }}
        />
        <Form.Item label={t('problem.fieldAttachments', '问题证明附件')}>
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
