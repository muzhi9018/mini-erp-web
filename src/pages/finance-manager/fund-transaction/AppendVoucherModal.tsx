import { Alert, App, Modal, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { linkFundTransactionAttachments } from '@/services/finance/fundTransactionAttachment';
import { errorMessage } from '@/utils/error';
import { useFinanceRefresh } from '../refresh';
import VoucherUpload, { uploadedIds, uploadsReady } from '../VoucherUpload';
import { recordsAttachments } from './fundActionHelpers';

export function AppendVoucherModal({
  record,
  onClose,
  onDone,
}: {
  record: Finance.FundTransaction;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const refresh = useFinanceRefresh();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const { close } = useDirtyClose(dirty, submitting, onClose);
  useRestoreFocus();
  const existing = recordsAttachments(record);
  const submit = async () => {
    if (inFlight.current || submitting) return;
    if (!uploadsReady(files)) {
      setError(t('finance.voucherRequired', '请至少上传一份凭证。'));
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      await linkFundTransactionAttachments({
        id: record.id,
        attachmentIds: uploadedIds(files),
      });
      message.success(t('finance.voucherAppended', '凭证已追加。'));
      refresh(['voucher']);
      onDone();
      onClose();
    } catch (cause) {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  return (
    <Modal
      open
      width="min(560px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(760px, calc(100dvh - 150px))',
          overflowY: 'auto',
        },
      }}
      title={t('finance.appendVoucherTitle', '追加凭证')}
      onCancel={close}
      onOk={() => void submit()}
      okText={t('finance.save', '保存')}
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={submitting}
      cancelButtonProps={{ disabled: submitting }}
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="info"
          title={t(
            'finance.appendVoucherHint',
            '追加到流水 {ledger}，保留原有凭证及顺序。',
            {
              ledger: record.ledgerNumber ?? '—',
            },
          )}
        />
        {existing.length > 0 && (
          <div>
            <div className={styles.muted}>
              {t('finance.existingVouchers', '已有凭证')}
            </div>
            {existing.map((file) => (
              <div key={String(file.id)}>{file.originalName}</div>
            ))}
          </div>
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <VoucherUpload
          files={files}
          disabled={submitting}
          onChange={(nextFiles) => {
            setFiles(nextFiles);
            setDirty(true);
          }}
        />
        <span className={styles.muted}>
          {t(
            'finance.voucherHint',
            '上传成功后才可提交；失败附件不会作为有效凭证。',
          )}
        </span>
      </div>
    </Modal>
  );
}
