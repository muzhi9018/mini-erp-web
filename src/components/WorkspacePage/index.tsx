import { PageContainer } from '@ant-design/pro-components';
import type { ReactNode } from 'react';
import { useStyles } from './index.style';

export { useStyles } from './index.style';

export type WorkspacePageProps = {
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  extra?: ReactNode;
  breadcrumb?: ReactNode;
  children: ReactNode;
};

export default function WorkspacePage({
  title,
  subtitle,
  badge,
  actions,
  extra,
  breadcrumb,
  children,
}: WorkspacePageProps) {
  const { styles } = useStyles();
  return (
    <PageContainer
      title={false}
      className={styles.page}
      breadcrumbRender={breadcrumb === undefined ? undefined : () => breadcrumb}
      header={{
        children: (
          <>
            <div className={styles.headline}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className={styles.title}>{title}</h1>
                  {badge}
                </div>
                {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
              </div>
              {actions && (
                <div className="flex flex-wrap items-center gap-2">
                  {actions}
                </div>
              )}
            </div>
            {extra}
          </>
        ),
      }}
    >
      <main className={styles.content}>{children}</main>
    </PageContainer>
  );
}
