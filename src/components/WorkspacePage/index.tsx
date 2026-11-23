import { PageContainer } from '@ant-design/pro-components';
import type { BreadcrumbProps } from 'antd';
import { createStyles } from 'antd-style';
import type { ReactNode } from 'react';
import WorkspaceHeader from '@/components/WorkspaceHeader';

const useStyles = createStyles(({ css }) => ({
  page: css`
    &.ant-pro-page-container .ant-pro-page-container-children-container { padding: 0; }
  `,
  content: css`padding: 22px clamp(14px, 3.2vw, 36px) 28px;`,
}));

export default function WorkspacePage({
  items,
  header,
  className,
  contentClassName,
  children,
}: {
  items: BreadcrumbProps['items'];
  header?: ReactNode;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <PageContainer
      title={false}
      pageHeaderRender={false}
      className={styles.page}
    >
      <div className={className}>
        <WorkspaceHeader items={items}>{header}</WorkspaceHeader>
        <main
          className={[styles.content, contentClassName]
            .filter(Boolean)
            .join(' ')}
        >
          {children}
        </main>
      </div>
    </PageContainer>
  );
}
