import { useIntl } from '@umijs/max';
import { Alert, Button, Empty, Spin } from 'antd';
import type { ReactNode } from 'react';
import zh from '@/locales/zh-CN/component';
import { errorMessage } from '@/utils/error';

type TextKey = 'loadFailed' | 'retry';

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
  const intl = useIntl();
  const t = (key: TextKey) =>
    intl.formatMessage({
      id: `component.${key}`,
      defaultMessage: zh[`component.${key}`],
    });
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
        title={errorMessage(error, t('loadFailed'))}
        action={
          retry && (
            <Button type="link" onClick={retry}>
              {t('retry')}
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
