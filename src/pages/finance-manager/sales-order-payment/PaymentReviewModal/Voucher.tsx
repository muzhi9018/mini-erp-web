import { Alert, Button } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { loadAttachmentFile } from '@/services/httpClient';

export default function Voucher({
  file,
  onStatus,
  onRetry,
}: {
  file: Finance.Attachment;
  onStatus: (ready: boolean) => void;
  onRetry: () => void;
}) {
  const t = useI18n();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [pdf, setPdf] = useState<string>();
  const timer = useRef<number | undefined>(undefined);
  const url = file.previewUrl?.trim();
  const validUrl = Boolean(url && /^https?:\/\//i.test(url));
  const isPdf =
    file.contentType === 'application/pdf' || /\.pdf$/i.test(file.originalName);
  useEffect(() => {
    onStatus(status === 'ready');
  }, [status, onStatus]);
  useEffect(() => {
    if (!validUrl || !url) {
      setStatus('error');
      return;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setStatus('error');
    }, 15000);
    timer.current = timeout;
    let objectUrl: string | undefined;
    if (isPdf) {
      loadAttachmentFile(url, controller.signal)
        .then(async (blob) => {
          if ((await blob.slice(0, 5).text()) !== '%PDF-')
            throw new Error('Invalid PDF');
          if (controller.signal.aborted) return;
          objectUrl = URL.createObjectURL(
            new Blob([blob], { type: 'application/pdf' }),
          );
          setPdf(objectUrl);
          setStatus('ready');
        })
        .catch(() => {
          if (!controller.signal.aborted) setStatus('error');
        })
        .finally(() => window.clearTimeout(timeout));
    }
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isPdf, url, validUrl]);

  return (
    <div className="proof-item min-w-0 overflow-hidden rounded-[10px] border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]">
      <div className="proof-meta flex flex-wrap items-center justify-between gap-2 border-b border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3.5 py-2 text-xs text-[var(--ant-color-text-secondary)]">
        <span className="proof-name inline-flex items-center gap-1.5 font-medium text-[var(--ant-color-text)] break-words">
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0"
          >
            <path d="M4 1.75h5.5L13 5.25v9H4z" />
            <path d="M9.5 1.75v3.5H13" />
          </svg>
          {status === 'ready' ? (
            <a
              href={pdf ?? url}
              target="_blank"
              rel="noreferrer"
              title={t('finance.openVoucher', '打开凭证')}
              className="text-inherit hover:underline"
            >
              {file.originalName}
            </a>
          ) : (
            file.originalName
          )}
        </span>
      </div>
      <div className="proof-stage bg-[var(--ant-color-bg-layout)] p-3.5">
        <div
          className={status === 'ready' ? 'sr-only' : undefined}
          role="status"
          aria-live="polite"
        >
          {status === 'ready'
            ? t('finance.voucherReady', '凭证已加载')
            : status === 'error'
              ? t('finance.voucherFailed', '凭证加载失败')
              : t('finance.voucherLoading', '正在加载凭证…')}
        </div>
        {validUrl && !isPdf && status !== 'error' && (
          <img
            src={url}
            alt={file.originalName}
            className="mx-auto block max-h-[320px] max-w-full rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] object-contain"
            onLoad={() => {
              window.clearTimeout(timer.current);
              setStatus('ready');
            }}
            onError={() => {
              window.clearTimeout(timer.current);
              setStatus('error');
            }}
          />
        )}
        {pdf && (
          <iframe
            title={file.originalName}
            src={pdf}
            className="mx-auto block h-[320px] w-full rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]"
          />
        )}
        {status === 'error' && (
          <Alert
            showIcon
            type="error"
            title={t(
              'finance.voucherBlocked',
              '文件缺失、地址不可用或加载失败，不能审核通过。',
            )}
            action={
              <Button onClick={onRetry}>
                {t('finance.retryVoucher', '重试凭证')}
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
