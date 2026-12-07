import { Alert, Button } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { loadAttachmentFile } from '@/services/httpClient';
import { useFinanceText } from '../shared';

export default function Voucher({
  file,
  onStatus,
  onRetry,
}: {
  file: Finance.Attachment;
  onStatus: (ready: boolean) => void;
  onRetry: () => void;
}) {
  const f = useFinanceText();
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
    <div className="grid min-w-0 gap-2 rounded border border-current/10 p-3">
      <strong>{file.originalName}</strong>
      <div role="status" aria-live="polite">
        {f(
          status === 'ready'
            ? 'voucherReady'
            : status === 'error'
              ? 'voucherFailed'
              : 'voucherLoading',
        )}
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
      {status === 'ready' && (
        <a href={pdf ?? url} target="_blank" rel="noreferrer">
          {f('openVoucher')}
        </a>
      )}
      {status === 'error' && (
        <Alert
          showIcon
          type="error"
          title={f('voucherBlocked')}
          action={<Button onClick={onRetry}>{f('retryVoucher')}</Button>}
        />
      )}
    </div>
  );
}
