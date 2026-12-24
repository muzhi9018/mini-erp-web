import { Tabs, type TabsProps } from 'antd';
import type { ReactNode } from 'react';
import { useStyles } from './index.style';

type AntTabItem = NonNullable<TabsProps['items']>[number];

export type WorkspaceTabItem = Omit<AntTabItem, 'label'> & {
  label: ReactNode;
  count?: number | null;
  countAriaLabel?: string;
};

export type WorkspaceTabsProps = Omit<TabsProps, 'items' | 'type'> & {
  items?: WorkspaceTabItem[];
  inset?: boolean;
};

export default function WorkspaceTabs({
  items,
  inset = false,
  className,
  ...rest
}: WorkspaceTabsProps) {
  const { styles, cx } = useStyles();

  const tabItems: TabsProps['items'] = items?.map(
    ({ label, count, countAriaLabel, ...item }) => ({
      ...item,
      label:
        count == null ? (
          label
        ) : (
          <span className={styles.tabLabel}>
            <span>{label}</span>
            {countAriaLabel ? (
              <span
                className={styles.badge}
                role="status"
                aria-label={countAriaLabel}
              >
                {count}
              </span>
            ) : (
              <span className={styles.badge}>{count}</span>
            )}
          </span>
        ),
    }),
  );

  return (
    <Tabs
      {...rest}
      type="line"
      items={tabItems}
      className={cx(styles.root, inset && styles.inset, className)}
    />
  );
}
