import { RightOutlined } from '@ant-design/icons';
import { Breadcrumb, type BreadcrumbProps } from 'antd';
import { createStyles } from 'antd-style';
import type { ReactNode } from 'react';

const useStyles = createStyles(({ token, css }) => ({
  header: css`
    background: ${token.colorBgContainer};
    border-bottom: 1px solid ${token.colorBorderSecondary};
    padding: 19px clamp(14px, 3.2vw, 36px);
    font-family: ${token.fontFamily};
    line-height: 1.55;
    > .ant-breadcrumb { font-size: 12px; line-height: 20px; }
    h1 { margin: 0; font-size: 29px; line-height: 1.3; font-weight: 720; overflow-wrap: anywhere; }
  `,
  headline: css`
    display: flex; justify-content: space-between; flex-wrap: wrap; align-items: flex-end; gap: 12px;
    padding-top: 16px;
  `,
  subtitle: css`margin-top: 4px; color: ${token.colorTextSecondary}; font-size: 12px; line-height: 1.55;`,
}));

export default function WorkspaceHeader({
  items,
  children,
}: {
  items: BreadcrumbProps['items'];
  children?: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <header className={styles.header}>
      <Breadcrumb
        items={items}
        separator={<RightOutlined aria-hidden="true" />}
      />
      {children}
    </header>
  );
}

export function WorkspaceHeadline({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <div className={styles.headline}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1>{title}</h1>
          {badge}
        </div>
        {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}
