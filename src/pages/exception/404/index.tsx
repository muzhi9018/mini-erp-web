import { Link } from '@umijs/max';
import { Button, Card, Result } from 'antd';
import React from 'react';
import { useI18n } from '@/hooks/useI18n';

const Exception404: React.FC = () => {
  const t = useI18n();
  return (
    <Card variant="borderless">
      <Result
        status="404"
        title="404"
        subTitle={t('pages.404.subTitle')}
        extra={
          <Link to="/" prefetch>
            <Button type="primary">{t('pages.404.buttonText')}</Button>
          </Link>
        }
      />
    </Card>
  );
};

export default Exception404;
