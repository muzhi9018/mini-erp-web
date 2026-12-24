import { Alert, Button, Empty, Spin } from 'antd';
import type { ReactNode } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { errorMessage } from '@/utils/error';

export function QueryStatus({
  pending,
  error,
  retry,
  empty,
  emptyAction,
}: {
  pending?: boolean;
  error?: unknown;
  retry?: () => void;
  empty?: string;
  emptyAction?: ReactNode;
}) {
  const t = useI18n();
  if (pending)
    return (
      <div className="p-8 text-center">
        <Spin />
      </div>
    );
  if (error)
    return (
      <Alert
        type="error"
        showIcon
        title={errorMessage(
          error,
          t('component.loadFailed', '加载失败，请重试'),
        )}
        action={
          retry && (
            <Button type="link" onClick={retry}>
              {t('component.retry', '重试')}
            </Button>
          )
        }
      />
    );
  if (!empty) return null;
  if (!emptyAction)
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={empty} />;
  return (
    <div className="grid justify-items-center gap-3 py-2">
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={empty} />
      {emptyAction}
    </div>
  );
}

export default QueryStatus;
