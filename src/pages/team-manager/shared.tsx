import { useAccess, useIntl, useModel } from '@umijs/max';
import { Alert, Button, Pagination, Spin } from 'antd';
import { type ReactNode, useEffect, useRef } from 'react';
import { paginationItemRender } from '@/components/Paginator';
import WorkspaceBreadcrumb from '@/components/WorkspaceBreadcrumb';
import WorkspacePage from '@/components/WorkspacePage';
import zh from '@/locales/zh-CN/team';
import agentText from '@/locales/zh-CN/teamAgent';
import mineText from '@/locales/zh-CN/teamMySalespeople';
import salesText from '@/locales/zh-CN/teamSalesperson';
import * as agents from '@/services/team/agent';
import * as salespeople from '@/services/team/salesperson';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { useStyles } from './index.style';
import { responseCode, validRate } from './model';

const messages = { ...zh, ...agentText, ...mineText, ...salesText };
type ShortKey<T> = T extends `team.${infer K}` ? K : never;
export type TextKey = ShortKey<keyof typeof messages>;
export function useTeamText() {
  const intl = useIntl();
  return (key: TextKey, values?: Record<string, string | number>) =>
    intl.formatMessage(
      { id: `team.${key}`, defaultMessage: messages[`team.${key}`] },
      values,
    );
}
export { dateText, errorMessage };
export type Profile = Team.Salesperson & { salespersonCount?: number };
type ProfileApi = {
  list: (
    query: Team.Query,
    signal?: AbortSignal,
  ) => Promise<Common.Page<Profile>>;
  detail: (id: string, signal?: AbortSignal) => Promise<Profile>;
  create: (input: Team.Input) => Promise<Team.Saved>;
  update: (input: Team.Input & Team.Reference) => Promise<Team.Saved>;
  status: (
    input: Team.Reference & { status: Team.Status },
  ) => Promise<Team.Saved>;
  bind: (
    input: Team.Reference & { accountBinding: { userId: string | null } },
  ) => Promise<Team.Saved>;
  changes: (
    id: string,
    page: number,
    signal?: AbortSignal,
  ) => Promise<Common.Page<Team.Change>>;
};
export const profileApi: Record<Team.Kind, ProfileApi> = {
  agent: {
    list: agents.listAgents,
    detail: agents.getAgent,
    create: agents.createAgent,
    update: agents.updateAgent,
    status: agents.changeAgentStatus,
    bind: agents.bindAgentAccount,
    changes: agents.listAgentChanges,
  },
  salesperson: {
    list: salespeople.listSalespeople,
    detail: salespeople.getSalesperson,
    create: salespeople.createSalesperson,
    update: salespeople.updateSalesperson,
    status: salespeople.changeSalespersonStatus,
    bind: salespeople.bindSalespersonAccount,
    changes: salespeople.listSalespersonChanges,
  },
};
export const teamPath = (kind: Team.Kind | 'mine') =>
  `/team-manager/${kind === 'mine' ? 'my-salespeople' : kind}`;
export type ProfileView = {
  mode: 'detail' | 'edit';
  id: string;
  returnAgent?: string;
};
// Cross-list navigation is transient: a browser refresh always opens the list.
export const pendingView: { kind?: Team.Kind; view?: ProfileView } = {};

export function useTeamIdentity() {
  const { initialState } = useModel('@@initialState');
  const user = initialState?.currentUser;
  return JSON.stringify([
    user?.id,
    user?.roleCode,
    user?.permissionCodes?.toSorted(),
  ]);
}
export function useTeamPermissions(kind: Team.Kind) {
  const { hasPermission: has } = useAccess();
  return {
    read: has(`team-manager:${kind}:query`),
    create:
      has(`team-manager:${kind}:create`) &&
      (kind !== 'salesperson' ||
        has('team-manager:salesperson:update-commission')),
    edit: has(`team-manager:${kind}:update`),
    status: has(`team-manager:${kind}:change-status`),
    ratesRead: has('team-manager:salesperson:commission-query'),
    salaryRead: has('team-manager:salesperson:salary-query'),
    salaryWrite: has('team-manager:salesperson:update-salary'),
    ratesWrite: has('team-manager:salesperson:update-commission'),
    binding: has(`team-manager:${kind}:bind-user`),
    agents: has('team-manager:agent:query'),
    salespeople: has('team-manager:salesperson:query'),
  };
}

export function TeamPage({
  kind,
  mode,
  onList,
  children,
  actions,
  profile,
}: {
  kind: Team.Kind | 'mine';
  mode?: 'create' | 'edit' | 'detail';
  onList?: () => void;
  children: ReactNode;
  actions?: ReactNode;
  profile?: Pick<Profile, 'id' | 'name' | 'status' | 'gmtModified'>;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  const list = t(`${kind}.title`);
  const current = kind === 'mine' || !mode ? list : t(`${kind}.${mode}`);
  const title = mode === 'detail' && profile ? profile.name : current;
  const subtitle =
    mode === 'detail' && profile
      ? t('detailSubtitle', {
          id: profile.id,
          time: profile.gmtModified ? dateText(profile.gmtModified) : '—',
        })
      : mode === 'edit' || mode === 'create'
        ? t('editSubtitle')
        : t(`${kind}.subtitle`);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const heading = root.current?.querySelector('h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus();
  }, [title]);
  return (
    <div ref={root} className={styles.workspace}>
      <WorkspacePage
        title={title}
        subtitle={<span className={styles.pageSubtitle}>{subtitle}</span>}
        badge={
          mode === 'detail' && profile ? (
            <Status value={profile.status} />
          ) : undefined
        }
        actions={actions}
        breadcrumb={
          <WorkspaceBreadcrumb
            items={[
              { key: 'module', label: t('module') },
              mode
                ? { key: 'list', label: list, onClick: onList }
                : { key: 'list', label: list, current: true },
              ...(mode
                ? [{ key: 'current', label: current, current: true }]
                : []),
            ]}
          />
        }
      >
        {children}
      </WorkspacePage>
    </div>
  );
}

export function Panel({
  title,
  hint,
  children,
  className = '',
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const { styles } = useStyles();
  return (
    <section className={`${styles.panel} ${className}`}>
      <header>
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </header>
      {children}
    </section>
  );
}
export function Identity({
  profile,
  avatar = true,
  onView,
}: {
  profile: Pick<Team.Profile, 'id' | 'name'>;
  avatar?: boolean;
  onView?: () => void;
}) {
  const { styles } = useStyles();
  return (
    <div className={styles.identity}>
      {avatar && (
        <span className={styles.avatar} aria-hidden="true">
          {Array.from(profile.name).slice(-2)}
        </span>
      )}
      <div>
        {onView ? (
          <Button type="link" className={styles.nameLink} onClick={onView}>
            {profile.name}
          </Button>
        ) : (
          <strong>{profile.name}</strong>
        )}
        <small>{profile.id}</small>
      </div>
    </div>
  );
}
export function Status({ value }: { value: Team.Status }) {
  const t = useTeamText();
  const { styles } = useStyles();
  return (
    <span className={styles.status} data-enabled={value === 'ENABLED'}>
      {t(value === 'ENABLED' ? 'enabled' : 'disabled')}
    </span>
  );
}
export function Rate({
  value,
  applicable = true,
  large = false,
}: {
  value?: Team.Rate | null;
  applicable?: boolean;
  large?: boolean;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  if (!applicable) return <span className={styles.muted}>{t('na')}</span>;
  return validRate(String(value ?? '')) ? (
    <span
      data-team-rate
      className={`${styles.number} ${large ? styles.largeRate : ''}`}
    >
      {value}
      <small>%</small>
    </span>
  ) : (
    <span role="alert" title={t('missingHint')}>
      {t('missing')}
    </span>
  );
}
export function formatSalary(value?: Team.Rate | null) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  if (!/^\d{1,14}(\.\d{1,2})?$/.test(text)) return undefined;
  const [whole, fraction = ''] = text.split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return `CNY ${(cents / 100n).toLocaleString('en-US')}.${String(cents % 100n).padStart(2, '0')}`;
}
export function Salary({
  value,
  large = false,
}: {
  value?: Team.Rate | null;
  large?: boolean;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  const text = formatSalary(value);
  if (text === null)
    return <span className={styles.warning}>{t('salaryUnconfigured')}</span>;
  if (text === undefined)
    return <span className={styles.warning}>{t('salaryInvalidValue')}</span>;
  return (
    <span
      data-team-salary
      className={`${styles.number} ${large ? styles.largeRate : ''}`}
    >
      {text}
    </span>
  );
}
export function AgentLabel({
  profile,
}: {
  profile: Pick<Team.Salesperson, 'agentId' | 'agentName' | 'agentStatus'>;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  return profile.agentId ? (
    <span className={styles.inlineIdentity}>
      <span>{profile.agentName || t('agentUnavailable')}</span>
      <small>{profile.agentId}</small>
      {profile.agentStatus === 'DISABLED' && <Status value="DISABLED" />}
    </span>
  ) : (
    <span className={styles.muted}>{t('noAgent')}</span>
  );
}
export function AccountLabel({ account }: { account?: Team.Account | null }) {
  const t = useTeamText();
  const { styles } = useStyles();
  return account?.userId ? (
    <span className={styles.inlineIdentity}>
      <span>{account.username || t('accountUnavailable')}</span>
      <small>{account.userId}</small>
      {account.status != null && account.status !== 1 ? (
        <Status value="DISABLED" />
      ) : account.username && account.available === false ? (
        <span className={styles.warning}>{t('accountUnavailable')}</span>
      ) : null}
    </span>
  ) : (
    <span className={styles.muted}>{t('noAccount')}</span>
  );
}
export function QueryFeedback({
  pending,
  error,
  retry,
  empty,
  denied,
  hint,
  action,
}: {
  pending?: boolean;
  error?: unknown;
  retry?: () => void;
  empty?: string;
  denied?: boolean;
  hint?: string;
  action?: ReactNode;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  if (denied)
    return <Alert type="warning" showIcon title={t('noPermission')} />;
  if (pending)
    return (
      <div className={styles.empty} role="status">
        <Spin />
        <h2>{t('loading')}</h2>
      </div>
    );
  if (error)
    return (
      <Alert
        role="alert"
        type="error"
        showIcon
        title={
          responseCode(error) === 401 || responseCode(error) === 403
            ? t('noPermission')
            : errorMessage(error, t('loadFailed'))
        }
        action={retry && <Button onClick={retry}>{t('retry')}</Button>}
      />
    );
  return empty ? (
    <div className={styles.empty}>
      <span aria-hidden="true">▤</span>
      <h2>{empty}</h2>
      {hint && <p>{hint}</p>}
      {action}
    </div>
  ) : null;
}
export function Pager({
  query,
  total,
  onChange,
  unit = 'profile',
}: {
  unit?: 'profile' | 'people' | 'record';
  query: Pick<Team.Query, 'pageNum' | 'pageSize'>;
  total: number;
  onChange: (page: number, size: number) => void;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  if (!total) return null;
  const pages = Math.max(1, Math.ceil(total / query.pageSize));
  return (
    <div className={styles.pager}>
      <span>{t(`${unit}PageTotal`, { total, pageSize: query.pageSize })}</span>
      <span
        role="status"
        aria-live="polite"
        aria-label={t('pagePosition', { page: query.pageNum, pages })}
      >
        <Pagination
          simple={{ readOnly: true }}
          showSizeChanger={false}
          current={query.pageNum}
          pageSize={query.pageSize}
          total={total}
          onChange={(page) => onChange(page, query.pageSize)}
          itemRender={paginationItemRender({
            previous: t('previousPage'),
            next: t('nextPage'),
          })}
        />
      </span>
    </div>
  );
}
