import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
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
  useTeamText,
} from './shared';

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
  const t = useTeamText();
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
        ? t('salaryUnconfigured')
        : text === undefined
          ? t('salaryInvalidValue')
          : text;
    }
    if (key === 'status' && value)
      return t(value === 'ENABLED' ? 'enabled' : 'disabled');
    if (rateFields.some((field) => field === key)) {
      if (value != null) return `${value}%`;
      return key !== 'commission_rate' && !source?.agent_id
        ? t('na')
        : t('missing');
    }
    return value == null || value === '' ? '—' : String(value);
  };
  return (
    <div className={styles.muted}>
      {fields.map((key) => (
        <p key={key}>
          <strong>{t(fieldLabels[key])}</strong>：{valueText(key, beforeData)}{' '}
          <span role="img" aria-label={t('after')}>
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
  const t = useTeamText();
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
    <Panel title={t('changes')} hint={t('changesHint')}>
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
                    <strong>{t(change.action as TextKey)}</strong>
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
            <QueryFeedback empty={t('emptyChanges')} />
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
