import {
  CloseOutlined,
  EyeOutlined,
  PictureOutlined,
  PlusOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { App, type GetRef, Upload, type UploadFile } from 'antd';
import { type DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import {
  FUND_TRANSACTION_VOUCHER_MODEL,
  uploadAttachment,
} from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';
import { useVoucherUploadStyles } from './index.style';
import QuickLookModal, { type QuickLookItem } from './QuickLookModal';

export const VOUCHER_ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf';

const ACCEPTED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const ACCEPTED_EXT_PATTERN = /\.(png|jpe?g|webp|pdf)$/i;

type VoucherUploadRef = GetRef<typeof Upload>;

type AttachmentResponse = {
  id?: Finance.Id;
  previewUrl?: string | null;
  contentType?: string | null;
  fileSize?: number | null;
};

export type VoucherUploadProps = {
  files: UploadFile[];
  onChange: (files: UploadFile[]) => void;
  disabled?: boolean;
  model?: string;
  title?: string;
  required?: boolean;
  hint?: string;
  embedded?: boolean;
  id?: string;
  className?: string;
  onUploadError?: (message: string) => void;
};

export function toUploadFiles(
  attachments?: Finance.Attachment[] | null,
): UploadFile[] {
  return (attachments ?? []).map((file) => ({
    uid: String(file.id),
    name: file.originalName,
    status: 'done',
    type: file.contentType ?? undefined,
    size: file.fileSize ?? undefined,
    url: file.previewUrl ?? undefined,
    response: {
      id: file.id,
      previewUrl: file.previewUrl ?? undefined,
      contentType: file.contentType ?? undefined,
      fileSize: file.fileSize ?? undefined,
    },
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

function isAcceptedFile(file: File): boolean {
  if (file.type) {
    return ACCEPTED_MIME_TYPES.has(file.type);
  }
  return ACCEPTED_EXT_PATTERN.test(file.name);
}

function isPdfFile(file: UploadFile): boolean {
  const response = file.response as AttachmentResponse | undefined;
  const contentType = file.type || response?.contentType || '';
  if (contentType === 'application/pdf') return true;
  return /\.pdf$/i.test(file.name || '');
}

function formatFileSize(bytes?: number | null): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) {
    return '';
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function PdfVoucherIcon() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 4.5A2.5 2.5 0 0 1 9.5 2h9.2a2.5 2.5 0 0 1 1.77.73l4.8 4.8A2.5 2.5 0 0 1 26 9.3V27.5a2.5 2.5 0 0 1-2.5 2.5h-14A2.5 2.5 0 0 1 7 27.5v-23Z"
        fill="currentColor"
        fillOpacity=".1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M19 2.5V8a1.5 1.5 0 0 0 1.5 1.5H26"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M11.5 16.5h9M11.5 20.5h6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function VoucherUpload({
  files,
  onChange,
  disabled = false,
  model = FUND_TRANSACTION_VOUCHER_MODEL,
  title,
  required,
  hint,
  embedded,
  id,
  className,
  onUploadError,
}: VoucherUploadProps) {
  const t = useI18n();
  const { message } = App.useApp();
  const { styles, cx } = useVoucherUploadStyles();
  const uploadRef = useRef<VoucherUploadRef>(null);
  const filesRef = useRef(files);
  filesRef.current = files;

  const [dragOver, setDragOver] = useState(false);
  const [previewUid, setPreviewUid] = useState<string | null>(null);

  // 为本地选取的文件缓存 ObjectURL，以便上传中立即呈现乐观缩略图并在移除/卸载时释放。
  const [objectUrls, setObjectUrls] = useState<Record<string, string>>({});
  const objectUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    if (
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return;
    }
    const current = objectUrlsRef.current;
    let changed = false;
    const next: Record<string, string> = {};
    for (const file of files) {
      const response = file.response as AttachmentResponse | undefined;
      const hasRemoteUrl = Boolean(file.url || response?.previewUrl);
      if (!hasRemoteUrl && file.originFileObj) {
        if (current[file.uid]) {
          next[file.uid] = current[file.uid];
        } else {
          next[file.uid] = URL.createObjectURL(file.originFileObj);
          changed = true;
        }
      }
    }
    for (const [uid, url] of Object.entries(current)) {
      if (!next[uid]) {
        if (typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(url);
        }
        changed = true;
      }
    }
    if (changed) {
      objectUrlsRef.current = next;
      setObjectUrls(next);
    }
  }, [files]);

  useEffect(() => {
    return () => {
      if (
        typeof URL !== 'undefined' &&
        typeof URL.revokeObjectURL === 'function'
      ) {
        for (const url of Object.values(objectUrlsRef.current)) {
          URL.revokeObjectURL(url);
        }
      }
      objectUrlsRef.current = {};
    };
  }, []);

  const resolvePreviewSrc = (file: UploadFile): string => {
    const response = file.response as AttachmentResponse | undefined;
    return (
      file.url ||
      response?.previewUrl ||
      objectUrls[file.uid] ||
      file.thumbUrl ||
      ''
    );
  };

  const previewItems = useMemo<QuickLookItem[]>(() => {
    const list: QuickLookItem[] = [];
    for (const file of files) {
      if (file.status === 'error') continue;
      const response = file.response as AttachmentResponse | undefined;
      const src =
        file.url ||
        response?.previewUrl ||
        objectUrls[file.uid] ||
        file.thumbUrl ||
        '';
      if (!src) continue;
      const rawSize =
        file.size ?? response?.fileSize ?? file.originFileObj?.size;
      list.push({
        uid: file.uid,
        name: file.name,
        src,
        isPdf: isPdfFile(file),
        sizeText: formatFileSize(rawSize),
      });
    }
    return list;
  }, [files, objectUrls]);

  // 当前正在预览的文件若被移除或不可预览，自动关闭灯箱。
  useEffect(() => {
    if (previewUid && !previewItems.some((item) => item.uid === previewUid)) {
      setPreviewUid(null);
    }
  }, [previewItems, previewUid]);

  const hasFiles = files.length > 0;
  const readyCount = files.filter(
    (file) => file.status === 'done' || !file.status,
  ).length;
  const allReady = hasFiles && readyCount === files.length;
  const isSectioned = Boolean(title) && embedded !== true;

  const countText = allReady
    ? t('component.voucherUpload.readyCount', '{count} 份已就绪', {
        count: files.length,
      })
    : t('component.voucherUpload.partialCount', '{ready} / {total} 份', {
        ready: readyCount,
        total: files.length,
      });

  const defaultDropTitle = title
    ? t('component.voucherUpload.dropTitleNamed', '拖拽{title}到此处', {
        title,
      })
    : t('component.voucherUpload.dropTitle', '拖拽凭证文件到此处');

  const openFilePicker = () => {
    if (disabled) return;
    const input =
      uploadRef.current?.nativeElement?.querySelector<HTMLInputElement>(
        'input[type="file"]',
      );
    input?.click();
  };

  const handleRemove = (file: UploadFile) => {
    if (disabled) return;
    // 若仍在上传，中止底层请求并从受控列表中移除。
    uploadRef.current?.upload?.abort?.(file as never);
    if (previewUid === file.uid) {
      setPreviewUid(null);
    }
    const nextFiles = files.filter((item) => item.uid !== file.uid);
    onChange(nextFiles);
  };

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    if (disabled) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
    if (!dragOver) setDragOver(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    setDragOver(false);
    if (disabled) return;
    const dropped = Array.from(event.dataTransfer?.files ?? []);
    if (dropped.some((file) => !isAcceptedFile(file))) {
      message.error(
        t(
          'component.voucherUpload.unsupportedType',
          '仅支持上传 PNG、JPEG、WebP 或 PDF 凭证文件。',
        ),
      );
    }
  };

  return (
    <section
      className={cx(styles.root, isSectioned && styles.sectioned, className)}
      aria-label={
        title || t('component.voucherUpload.defaultTitle', '凭证附件')
      }
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {title ? (
        <header className={styles.head}>
          <div className={styles.titleGroup}>
            <strong className={styles.title}>
              {title}
              {required === true && (
                <span className={styles.requiredMark} aria-hidden="true">
                  *
                </span>
              )}
              {required === false && (
                <span className={styles.optionalMark}>
                  {t('component.voucherUpload.optional', '（选填）')}
                </span>
              )}
            </strong>
            {hasFiles && (
              <span
                className={cx(
                  styles.countPill,
                  allReady && styles.countPillReady,
                )}
                aria-live="polite"
              >
                {countText}
              </span>
            )}
          </div>
        </header>
      ) : (
        hasFiles && (
          <div className={styles.compactStatusRow}>
            <span
              className={cx(
                styles.countPill,
                allReady && styles.countPillReady,
              )}
              aria-live="polite"
            >
              {countText}
            </span>
          </div>
        )
      )}

      {hint && <p className={styles.hint}>{hint}</p>}

      <Upload
        ref={uploadRef}
        id={id}
        multiple
        disabled={disabled}
        accept={VOUCHER_ACCEPT}
        fileList={files}
        showUploadList={false}
        openFileDialogOnClick={false}
        hasControlInside
        className={styles.uploadRoot}
        beforeUpload={(file) => {
          if (!isAcceptedFile(file)) {
            message.error(
              t(
                'component.voucherUpload.unsupportedType',
                '仅支持上传 PNG、JPEG、WebP 或 PDF 凭证文件。',
              ),
            );
            return Upload.LIST_IGNORE;
          }
          return true;
        }}
        onChange={({ fileList }) => onChange(fileList)}
        customRequest={async ({ file, onSuccess, onError }) => {
          const rcFile = file as File & { uid?: string };
          try {
            const attachment = await uploadAttachment(rcFile, model);
            onSuccess?.(attachment);
          } catch (cause) {
            const stillPresent =
              !rcFile.uid ||
              filesRef.current.some((item) => item.uid === rcFile.uid);
            const errText = errorMessage(
              cause,
              t(
                'component.voucherUpload.uploadFailed',
                '凭证上传失败，请重试。',
              ),
            );
            if (stillPresent) {
              message.error(errText);
              onUploadError?.(errText);
            }
            onError?.(cause as Error);
          }
        }}
      >
        {hasFiles ? (
          <ul className={styles.grid} aria-live="polite">
            {files.map((file) => {
              const pdf = isPdfFile(file);
              const status = file.status ?? 'done';
              const isUploading = status === 'uploading';
              const isError = status === 'error';
              const isDone = !isUploading && !isError;
              const src = resolvePreviewSrc(file);
              const canPreview = !isError && Boolean(src);
              const response = file.response as AttachmentResponse | undefined;
              const sizeText = formatFileSize(
                file.size ?? response?.fileSize ?? file.originFileObj?.size,
              );
              const statusText = isUploading
                ? t('component.voucherUpload.statusUploading', '正在上传…')
                : isError
                  ? t(
                      'component.voucherUpload.statusError',
                      '上传失败，请移除重试',
                    )
                  : t('component.voucherUpload.statusDone', '上传成功');

              return (
                <li
                  key={file.uid}
                  className={cx(styles.card, isError && styles.cardError)}
                >
                  <div className={styles.stage}>
                    <button
                      type="button"
                      className={styles.previewBtn}
                      disabled={!canPreview}
                      aria-label={t(
                        'component.voucherUpload.previewAria',
                        '预览 {name}',
                        { name: file.name },
                      )}
                      onClick={() => {
                        if (canPreview) setPreviewUid(file.uid);
                      }}
                    >
                      {pdf ? (
                        <div className={styles.pdfTile}>
                          <PdfVoucherIcon />
                          <span>
                            {t('component.voucherUpload.pdfBadge', 'PDF 凭证')}
                          </span>
                        </div>
                      ) : src ? (
                        <img
                          data-vu-thumb="true"
                          className={styles.thumb}
                          src={src}
                          alt={file.name}
                        />
                      ) : (
                        <div className={styles.imageFallbackTile}>
                          <PictureOutlined
                            style={{ fontSize: 22 }}
                            aria-hidden="true"
                          />
                          <span>
                            {t(
                              'component.voucherUpload.imagePlaceholder',
                              '图片凭证',
                            )}
                          </span>
                        </div>
                      )}
                      {canPreview && isDone && (
                        <span
                          data-vu-hover="true"
                          className={styles.hoverPillOverlay}
                          aria-hidden="true"
                        >
                          <span className={styles.hoverChip}>
                            <EyeOutlined aria-hidden="true" />
                            <span>
                              {t('component.voucherUpload.preview', '预览')}
                            </span>
                          </span>
                        </span>
                      )}
                    </button>

                    {isUploading && (
                      <div className={cx(styles.mask, styles.maskUploading)}>
                        <span
                          className={styles.progressTrack}
                          aria-hidden="true"
                        >
                          <i />
                        </span>
                        <span>
                          {t(
                            'component.voucherUpload.statusUploading',
                            '正在上传…',
                          )}
                        </span>
                      </div>
                    )}

                    {isError && (
                      <div className={cx(styles.mask, styles.maskError)}>
                        <span>
                          {t('component.voucherUpload.maskError', '上传失败')}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      className={styles.removeBtn}
                      disabled={disabled}
                      aria-label={t(
                        'component.voucherUpload.removeAria',
                        '移除 {name}',
                        { name: file.name },
                      )}
                      title={t('component.voucherUpload.remove', '移除')}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleRemove(file);
                      }}
                    >
                      <CloseOutlined
                        style={{ fontSize: 11 }}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <div className={styles.meta}>
                    <span className={styles.fileName} title={file.name}>
                      {file.name}
                    </span>
                    <div className={styles.subRow}>
                      <span
                        className={cx(
                          styles.status,
                          isDone && styles.statusDone,
                          isUploading && styles.statusUploading,
                          isError && styles.statusError,
                        )}
                        role="status"
                      >
                        <i aria-hidden="true" />
                        {statusText}
                      </span>
                      {sizeText && (
                        <span className={styles.fileSize}>{sizeText}</span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}

            <li className={styles.addItem}>
              <button
                type="button"
                className={cx(
                  styles.addTile,
                  dragOver && styles.dragOverTarget,
                )}
                disabled={disabled}
                aria-label={t(
                  'component.voucherUpload.addMoreAria',
                  '继续添加凭证',
                )}
                onClick={openFilePicker}
              >
                <span className={styles.addIcon} aria-hidden="true">
                  <PlusOutlined />
                </span>
                <strong>
                  {t('component.voucherUpload.addMore', '继续添加')}
                </strong>
                <span>
                  {t('component.voucherUpload.addMoreHint', '点击或拖拽')}
                </span>
              </button>
            </li>
          </ul>
        ) : (
          <div
            className={cx(styles.dropzone, dragOver && styles.dragOverTarget)}
            data-disabled={disabled ? 'true' : undefined}
            onClick={(event) => {
              if (disabled) return;
              if ((event.target as HTMLElement).closest('button')) return;
              openFilePicker();
            }}
          >
            <div
              className={cx(
                styles.iconTile,
                dragOver && styles.iconTileDragOver,
              )}
              aria-hidden="true"
            >
              <UploadOutlined style={{ fontSize: 18 }} />
            </div>
            <div className={styles.dropCopy}>
              <strong>
                {dragOver
                  ? t(
                      'component.voucherUpload.dropActive',
                      '松开鼠标即可上传凭证',
                    )
                  : defaultDropTitle}
              </strong>
              <span>
                {t(
                  'component.voucherUpload.dropHint',
                  '支持 PNG · JPEG · WebP · PDF · 可一次选择多个文件',
                )}
              </span>
            </div>
            <button
              type="button"
              className={styles.pickBtn}
              disabled={disabled}
              onClick={openFilePicker}
            >
              <PlusOutlined style={{ fontSize: 12 }} aria-hidden="true" />
              <span>
                {t('component.voucherUpload.chooseFiles', '选择凭证文件')}
              </span>
            </button>
          </div>
        )}
      </Upload>

      <QuickLookModal
        items={previewItems}
        activeUid={previewUid}
        onSelect={setPreviewUid}
        onClose={() => setPreviewUid(null)}
      />
    </section>
  );
}
