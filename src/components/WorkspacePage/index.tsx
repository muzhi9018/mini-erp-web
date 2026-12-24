import * as UmiRoutes from '@umijs/max';
import { matchPath, useIntl, useLocation } from '@umijs/max';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import WorkspaceBreadcrumb, {
  type BreadcrumbItem,
} from '@/components/WorkspaceBreadcrumb';
import { useStyles } from './index.style';

export { useStyles } from './index.style';

export type WorkspacePageProps = {
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  extra?: ReactNode;
  breadcrumb?: ReactNode;
  compact?: boolean;
  className?: string;
  children: ReactNode;
};

type RouteNode = {
  path?: string;
  name?: string;
  parentKeys?: string[];
  hideInMenu?: boolean;
  children?: RouteNode[];
  routes?: RouteNode[];
};

type RouteEntry = {
  node: RouteNode;
  ancestors: RouteEntry[];
};

function flattenRoutes(
  routes: RouteNode[] | undefined,
  ancestors: RouteEntry[] = [],
): RouteEntry[] {
  const out: RouteEntry[] = [];
  for (const node of routes ?? []) {
    const entry: RouteEntry = { node, ancestors };
    out.push(entry);
    out.push(
      ...flattenRoutes(node.routes ?? node.children, [...ancestors, entry]),
    );
  }
  return out;
}

function routeLabelKey(entries: RouteEntry[]) {
  const names = entries
    .map((entry) => entry.node.name)
    .filter((name): name is string => Boolean(name));
  return names.length ? `menu.${names.join('.')}` : '';
}

export default function WorkspacePage({
  title,
  subtitle,
  badge,
  actions,
  extra,
  breadcrumb,
  compact = false,
  className,
  children,
}: WorkspacePageProps) {
  const { styles } = useStyles();
  const intl = useIntl();
  const pathname = useLocation().pathname;
  let appDataHook: (() => { clientRoutes?: RouteNode[] }) | undefined;
  try {
    appDataHook = (
      UmiRoutes as unknown as {
        useAppData?: () => { clientRoutes?: RouteNode[] };
      }
    ).useAppData;
  } catch {
    appDataHook = undefined;
  }
  const appData = typeof appDataHook === 'function' ? appDataHook() : undefined;
  const clientRoutes = appData?.clientRoutes;
  const items = useMemo<BreadcrumbItem[]>(() => {
    const t = (id: string, fallback: string) =>
      intl.formatMessage({ id, defaultMessage: fallback });
    if (pathname === '/welcome') {
      return [
        { key: 'workspace', label: t('shell.workspace', '工作区') },
        { key: 'current', label: title, current: true },
      ];
    }
    const entries = flattenRoutes(clientRoutes);
    const byPath = new Map<string, RouteEntry>();
    for (const entry of entries) {
      if (entry.node.path && entry.node.name && !byPath.has(entry.node.path))
        byPath.set(entry.node.path, entry);
    }
    const matches = entries
      .filter((entry) => {
        const path = entry.node.path;
        if (!path?.startsWith('/')) return false;
        return Boolean(matchPath({ path, end: true }, pathname));
      })
      .sort((a, b) => b.ancestors.length - a.ancestors.length);
    const leaf = matches.find(
      (entry) => entry.node.name || entry.node.parentKeys?.length,
    );
    if (!leaf) {
      return [{ key: 'current', label: title, current: true }];
    }
    const scopeList =
      /^\/sales-manager\/quotation-template\/(personal|public)$/.test(pathname);
    const parentPath = leaf.node.parentKeys?.[0];
    const parentEntry = parentPath ? byPath.get(parentPath) : undefined;
    const listEntry =
      !leaf.node.name || scopeList
        ? (parentEntry ?? leaf)
        : leaf.node.hideInMenu || parentPath
          ? (parentEntry ?? leaf)
          : leaf;
    const listChain = [...listEntry.ancestors, listEntry];
    const moduleEntry = listEntry.ancestors.find((entry) => entry.node.name);
    const moduleLabel = moduleEntry
      ? t(routeLabelKey([moduleEntry]), t('shell.workspace', '工作区'))
      : t('shell.workspace', '工作区');
    const listLabel = t(routeLabelKey(listChain), listEntry.node.name ?? '');
    const listPath =
      typeof listEntry.node.path === 'string' ? listEntry.node.path : '';
    const nested = Boolean(
      listEntry !== leaf &&
        leaf.node.name &&
        !scopeList &&
        pathname !== listPath,
    );
    if (!nested) {
      return [
        { key: moduleEntry?.node.path, label: moduleLabel },
        { key: listPath, label: listLabel, current: true },
      ];
    }
    return [
      { key: moduleEntry?.node.path, label: moduleLabel },
      { key: listPath, label: listLabel, to: listPath },
      {
        key: 'current',
        label:
          leaf.node.name &&
          t(routeLabelKey([...leaf.ancestors, leaf]), title || listLabel),
        current: true,
      },
    ];
  }, [clientRoutes, intl, pathname, title]);
  const breadcrumbNode =
    breadcrumb === undefined ? (
      <WorkspaceBreadcrumb items={items} />
    ) : (
      breadcrumb
    );
  return (
    <div className={`${styles.page} erp-workspace-page ${className ?? ''}`}>
      <header
        className={`${styles.header} ${
          compact ? styles.compactHeader : ''
        } erp-page-header`}
      >
        {breadcrumbNode}
        {!compact && (
          <>
            <div className={`${styles.headline} erp-page-headline`}>
              <div className="min-w-0">
                <div className={styles.titleRow}>
                  <h1
                    className={`${styles.title} erp-page-title`}
                    tabIndex={-1}
                  >
                    {title}
                  </h1>
                  {badge}
                </div>
                {subtitle && (
                  <div className={`${styles.subtitle} erp-page-description`}>
                    {subtitle}
                  </div>
                )}
              </div>
              {actions && <div className={styles.actions}>{actions}</div>}
            </div>
            {extra && <div className={styles.extra}>{extra}</div>}
          </>
        )}
      </header>
      <main className={styles.content}>{children}</main>
    </div>
  );
}
