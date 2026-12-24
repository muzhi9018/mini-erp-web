import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import teamZhBase from '@/locales/zh-CN/team';
import teamAgentZh from '@/locales/zh-CN/teamAgent';
import teamMineZh from '@/locales/zh-CN/teamMySalespeople';
import teamSalesZh from '@/locales/zh-CN/teamSalesperson';
import { useStyles } from './index.style';
import { profileSnapshot, rateFields, visibleChanges } from './model';
import {
  dateText,
  formatSalary,
  Pager,
  Panel,
  type Profile,
  profileApi,
  QueryFeedback,
  type TextKey,
  useTeamIdentity,
  useTeamPermissions,
} from './shared';

const teamZh: Record<string, string> = {
  ...teamZhBase,
  ...teamAgentZh,
  ...teamMineZh,
  ...teamSalesZh,
};

const fieldLabels = {
  name: 'name',
  base_salary: 'baseSalary',
  phone: 'phone',
  remark: 'remark',
  status: 'status',
  user_id: 'account',
  commission_rate: 'commissionRate',
  agent_id: 'agent',
  agent_commission_share_rate: 'agentCommissionShareRate',
  agent_profit_share_rate: 'agentProfitShareRate',
} as const;
export function SnapshotDiff({
  kind,
  beforeData,
  afterData,
}: Pick<Team.Change, 'beforeData' | 'afterData'> & { kind: Team.Kind }) {
  const t = useI18n();
  const { styles } = useStyles();
  const permissions = useTeamPermissions(kind);
  const fields = visibleChanges(
    { beforeData, afterData },
    permissions.ratesRead,
    permissions.binding,
    permissions.salaryRead,
  );
  const valueText = (
    key: keyof typeof fieldLabels,
    source: Team.Snapshot | null | undefined,
  ) => {
    const value = source?.[key];
    if (key === 'base_salary') {
      const text = formatSalary(value);
      return text === null
        ? t('team.salaryUnconfigured', '未配置')
        : text === undefined
          ? t('team.salaryInvalidValue', '数据异常')
          : text;
    }
    if (key === 'status' && value)
      return value === 'ENABLED'
        ? t('team.enabled', '启用')
        : t('team.disabled', '停用');
    if (rateFields.some((field) => field === key)) {
      if (value != null) return `${value}%`;
      return key !== 'commission_rate' && !source?.agent_id
        ? t('team.na', '不适用')
        : t('team.missing', '数据缺失');
    }
    return value == null || value === '' ? '—' : String(value);
  };
  return (
    <div className={styles.muted}>
      {fields.map((key) => (
        <p key={key}>
          <strong>
            {t(`team.${fieldLabels[key]}`, teamZh[`team.${fieldLabels[key]}`])}
          </strong>
          ：{valueText(key, beforeData)}{' '}
          <span role="img" aria-label={t('team.after', '变更后')}>
            →
          </span>{' '}
          {valueText(key, afterData)}
        </p>
      ))}
    </div>
  );
}
export function ProfileDiff({
  kind,
  before,
  after,
}: {
  kind: Team.Kind;
  before: Profile;
  after: Profile;
}) {
  return (
    <SnapshotDiff
      kind={kind}
      beforeData={profileSnapshot(before)}
      afterData={profileSnapshot(after)}
    />
  );
}
export default function ChangeHistory({
  kind,
  id,
}: {
  kind: Team.Kind;
  id: string;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const identity = useTeamIdentity();
  const permissions = useTeamPermissions(kind);
  const [pageNum, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['team', identity, kind, id, 'changes', pageNum],
    queryFn: ({ signal }) => profileApi[kind].changes(id, pageNum, signal),
    retry: false,
    gcTime: 0,
  });
  const records =
    query.data?.records.filter(
      (change) =>
        visibleChanges(
          change,
          permissions.ratesRead,
          permissions.binding,
          permissions.salaryRead,
        ).length,
    ) ?? [];
  return (
    <Panel
      title={t('team.changes', '变化记录')}
      hint={t('team.changesHint', '仅显示当前权限允许查询的字段。')}
    >
      {query.isPending || query.isError ? (
        <div className="p-6">
          <QueryFeedback
            pending={query.isPending}
            error={query.error}
            retry={() => void query.refetch()}
          />
        </div>
      ) : (
        <>
          {records.length ? (
            <ol className={styles.logs}>
              {records.map((change) => (
                <li key={change.id}>
                  <div className="mb-2 flex flex-wrap gap-x-5 gap-y-1">
                    <strong>
                      {t(
                        `team.${change.action as TextKey}`,
                        teamZh[`team.${change.action as TextKey}`],
                      )}
                    </strong>
                    <span className={styles.muted}>
                      {change.createUser || '—'} · {dateText(change.gmtCreate)}
                    </span>
                  </div>
                  <SnapshotDiff
                    kind={kind}
                    beforeData={change.beforeData}
                    afterData={change.afterData}
                  />
                </li>
              ))}
            </ol>
          ) : (
            <QueryFeedback empty={t('team.emptyChanges', '暂无可见变化记录')} />
          )}
          <Pager
            query={{ pageNum, pageSize: 15 }}
            total={query.data?.total ?? 0}
            onChange={setPage}
            unit="record"
          />
        </>
      )}
    </Panel>
  );
}
