import { Upload } from 'antd';
import type { RcFile, UploadProps } from 'antd/es/upload/interface';
import {
  uploadAttachment,
  WEBSITE_PRODUCT_ATTACHMENT_MODEL,
} from '@/services/system/attachment';

type ProductText = (
  key: string,
  defaultMessage: string,
  values?: Record<string, string | number>,
) => string;

export function beforeProductImageUpload(
  file: RcFile,
  t: ProductText,
  showError: (content: string) => void,
) {
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    showError(t('uploadTypeError', '仅支持 JPG、PNG 格式的图片'));
    return Upload.LIST_IGNORE;
  }
  if (file.size > 5 * 1024 * 1024) {
    showError(t('uploadSizeError', '图片大小不能超过 5 MB'));
    return Upload.LIST_IGNORE;
  }
  return true;
}

export async function uploadProductImage(
  file: File,
  t: ProductText,
  showError: (content: string) => void,
) {
  try {
    const attachment = await uploadAttachment(
      file,
      WEBSITE_PRODUCT_ATTACHMENT_MODEL,
    );
    if (attachment.id === undefined || attachment.id === null) {
      throw new Error(t('uploadResponseError', '上传接口未返回附件 ID'));
    }
    return attachment;
  } catch (error) {
    showError(t('uploadError', '图片上传失败，请重试'));
    throw error instanceof Error ? error : new Error(String(error));
  }
}

export function createProductImageUploadRequest({
  t,
  showError,
  setUploading,
  onUploadingChange,
  onUploaded,
}: {
  t: ProductText;
  showError: (content: string) => void;
  setUploading: (uploading: boolean) => void;
  onUploadingChange: (uploading: boolean) => void;
  onUploaded: (attachment: System.Attachment) => void;
}): NonNullable<UploadProps['customRequest']> {
  return async ({ file, onSuccess, onError }) => {
    setUploading(true);
    onUploadingChange(true);
    try {
      const attachment = await uploadProductImage(file as File, t, showError);
      onUploaded(attachment);
      onSuccess?.(attachment);
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setUploading(false);
      onUploadingChange(false);
    }
  };
}
