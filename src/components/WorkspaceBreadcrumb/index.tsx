import { Link } from '@umijs/max';
import type { ReactNode } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useStyles } from './index.style';

export type BreadcrumbItem = {
  key?: string;
  label: ReactNode;
  to?: string;
  onClick?: () => void;
  current?: boolean;
};

export default function WorkspaceBreadcrumb({
  items,
}: {
  items: BreadcrumbItem[];
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <nav
      className={`${styles.crumbs} erp-page-crumb`}
      aria-label={t('shell.breadcrumb', '面包屑')}
    >
      <ol>
        {items.map((item, index) => (
          <li key={item.key ?? `${index}-${String(item.label)}`}>
            {item.current ? (
              <span aria-current="page">{item.label}</span>
            ) : item.onClick ? (
              <button type="button" onClick={item.onClick}>
                {item.label}
              </button>
            ) : item.to ? (
              <Link to={item.to}>{item.label}</Link>
            ) : (
              <span>{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
