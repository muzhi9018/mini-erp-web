import { Alert, App, Modal, type UploadFile } from 'antd';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { linkFundTransactionAttachments } from '@/services/finance/fundTransactionAttachment';
import { errorMessage } from '@/utils/error';
import { useFinanceRefresh } from '../refresh';
import { useFinanceText } from '../shared';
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
  const f = useFinanceText();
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
      setError(f('voucherRequired'));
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
      message.success(f('voucherAppended'));
      refresh(['voucher']);
      onDone();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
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
      title={f('appendVoucherTitle')}
      onCancel={close}
      onOk={() => void submit()}
      okText={f('save')}
      cancelText={f('cancel')}
      confirmLoading={submitting}
      cancelButtonProps={{ disabled: submitting }}
    >
      <div className={styles.stack}>
        <Alert
          showIcon
          type="info"
          title={f('appendVoucherHint', {
            ledger: record.ledgerNumber ?? '—',
          })}
        />
        {existing.length > 0 && (
          <div>
            <div className={styles.muted}>{f('existingVouchers')}</div>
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
        <span className={styles.muted}>{f('voucherHint')}</span>
      </div>
    </Modal>
  );
}
