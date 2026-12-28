import { Alert, Button } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { loadAttachmentFile } from '@/services/httpClient';

export default function Voucher({
  file,
  receipt = false,
  onStatus,
  onRetry,
}: {
  file: Finance.Attachment;
  receipt?: boolean;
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
  const content = (
    <>
      <div
        className={receipt && status === 'ready' ? 'sr-only' : undefined}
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
          className="max-h-[300px] max-w-full object-contain"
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
          className="h-[300px] w-full border-0"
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
    </>
  );
  const open = status === 'ready' && (
    <a href={pdf ?? url} target="_blank" rel="noreferrer">
      {t('finance.openVoucher', '打开凭证')}
    </a>
  );
  if (receipt)
    return (
      <div className="proof-item">
        <div className="proof-meta">
          <span className="proof-name">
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
              >
                {file.originalName}
              </a>
            ) : (
              file.originalName
            )}
          </span>
        </div>
        <div className="proof-stage">{content}</div>
      </div>
    );
  return (
    <div className="grid min-w-0 gap-2 rounded border border-current/10 p-3">
      <strong>{file.originalName}</strong>
      {content}
      {open}
    </div>
  );
}
