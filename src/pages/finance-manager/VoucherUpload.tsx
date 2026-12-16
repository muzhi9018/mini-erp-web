import { UploadOutlined } from '@ant-design/icons';
import { App, Button, Upload, type UploadFile } from 'antd';
import { errorMessage } from '@/pages/sales-manager/shared/ui';
import {
  FUND_TRANSACTION_VOUCHER_MODEL,
  uploadAttachment,
} from '@/services/system/attachment';
import { useFinanceText } from './shared';

export function toUploadFiles(
  attachments?: Finance.Attachment[] | null,
): UploadFile[] {
  return (attachments ?? []).map((file) => ({
    uid: String(file.id),
    name: file.originalName,
    status: 'done',
    url: file.previewUrl ?? undefined,
    response: { id: file.id },
  }));
}

export function uploadedIds(files: UploadFile[]) {
  return files
    .filter((file) => file.status === 'done' && file.response?.id)
    .map((file) => String(file.response.id));
}

export function uploadsReady(files: UploadFile[]) {
  return files.length > 0 && uploadedIds(files).length === files.length;
}

export default function VoucherUpload({
  files,
  onChange,
  disabled,
}: {
  files: UploadFile[];
  onChange: (files: UploadFile[]) => void;
  disabled?: boolean;
}) {
  const f = useFinanceText();
  const { message } = App.useApp();
  return (
    <Upload
      multiple
      disabled={disabled}
      accept="image/png,image/jpeg,image/webp,application/pdf"
      fileList={files}
      onChange={({ fileList }) => onChange(fileList)}
      customRequest={async ({ file, onSuccess, onError }) => {
        try {
          const attachment = await uploadAttachment(
            file as File,
            FUND_TRANSACTION_VOUCHER_MODEL,
          );
          onSuccess?.(attachment);
        } catch (cause) {
          message.error(errorMessage(cause, f('uploadFailed')));
          onError?.(cause as Error);
        }
      }}
    >
      <Button icon={<UploadOutlined aria-hidden="true" />} disabled={disabled}>
        {f('chooseFile')}
      </Button>
    </Upload>
  );
}
