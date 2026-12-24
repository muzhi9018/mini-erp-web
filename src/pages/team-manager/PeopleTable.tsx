import { Button, Table, type TableColumnsType } from 'antd';
import { useStyles } from './index.style';
import {
  AccountLabel,
  AgentLabel,
  dateText,
  Identity,
  type Profile,
  Rate,
  Salary,
  Status,
  useTeamPermissions,
  useTeamText,
} from './shared';

export default function PeopleTable({
  kind,
  records,
  onView,
  onEdit,
  onStatus,
  onRelated,
  related = false,
}: {
  kind: Team.Kind;
  records: Profile[];
  related?: boolean;
  onView: (profile: Profile) => void;
  onEdit: (profile: Profile) => void;
  onStatus?: (profile: Profile, trigger?: HTMLElement) => void;
  onRelated?: (profile: Profile) => void;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  const permissions = useTeamPermissions(kind);
  const hasSalary =
    kind === 'salesperson' &&
    !related &&
    permissions.salaryRead &&
    records.some((profile) => Object.hasOwn(profile, 'baseSalary'));
  const rates: TableColumnsType<Profile> = [
    {
      key: 'commission',
      title: t('commission'),
      align: 'right',
      render: (_, p) => <Rate value={p.commissionRate} />,
    },
    {
      key: 'share',
      title: t('share'),
      align: 'right',
      render: (_, p) => (
        <Rate
          value={p.agentCommissionShareRate}
          applicable={Boolean(p.agentId)}
        />
      ),
    },
    {
      key: 'profitShare',
      title: t('profitShare'),
      align: 'right',
      render: (_, p) => (
        <Rate value={p.agentProfitShareRate} applicable={Boolean(p.agentId)} />
      ),
    },
  ];
  const columns: TableColumnsType<Profile> = [
    {
      key: 'name',
      title: t(related ? 'identity' : `${kind}.name`),
      render: (_, p) => (
        <Identity
          profile={p}
          avatar={!related}
          onView={related ? undefined : () => onView(p)}
        />
      ),
    },
    { key: 'phone', title: t('phone'), render: (_, p) => p.phone || '—' },
    {
      key: 'status',
      title: t('status'),
      render: (_, p) => <Status value={p.status} />,
    },
    ...(kind === 'salesperson'
      ? [
          ...(permissions.ratesRead ? rates.slice(0, 1) : []),
          ...(hasSalary
            ? [
                {
                  key: 'baseSalary',
                  title: t('baseSalary'),
                  align: 'right' as const,
                  render: (_: unknown, p: Profile) => (
                    <Salary value={(p as Team.Salesperson).baseSalary} />
                  ),
                },
              ]
            : []),
          ...(!related
            ? [
                {
                  key: 'agent',
                  title: t('agent'),
                  render: (_: unknown, p: Profile) => (
                    <AgentLabel profile={p} />
                  ),
                },
              ]
            : []),
          ...(permissions.ratesRead ? rates.slice(1) : []),
          ...(!related && permissions.binding
            ? [
                {
                  key: 'account',
                  title: t('account'),
                  render: (_: unknown, p: Profile) => (
                    <AccountLabel account={p.accountBinding} />
                  ),
                },
              ]
            : []),
        ]
      : [
          {
            key: 'count',
            title: t('count'),
            render: (_: unknown, p: Profile) =>
              p.salespersonCount == null ? (
                t('missing')
              ) : permissions.salespeople ? (
                <Button type="link" onClick={() => (onRelated ?? onView)(p)}>
                  {t('peopleCount', { count: p.salespersonCount })}
                </Button>
              ) : (
                <span>
                  {p.salespersonCount}{' '}
                  <small className={styles.muted}>{t('noRosterAccess')}</small>
                </span>
              ),
          },
        ]),
    ...(!related
      ? [
          {
            key: 'updated',
            title: t('updated'),
            render: (_: unknown, p: Profile) => (
              <span className={styles.muted}>
                {p.gmtModified ? dateText(p.gmtModified) : '—'}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'actions',
      title: t('actions'),
      render: (_, p) => (
        <div className="flex items-center gap-[14px] whitespace-nowrap">
          <Button type="link" onClick={() => onView(p)}>
            {t('view')}
          </Button>
          {permissions.edit && (
            <Button type="link" onClick={() => onEdit(p)}>
              {t('edit')}
            </Button>
          )}
          {permissions.status && onStatus && (
            <Button
              type="link"
              danger={p.status === 'ENABLED'}
              onClick={(event) => onStatus(p, event.currentTarget)}
            >
              {t(p.status === 'ENABLED' ? 'disabled' : 'enabled')}
            </Button>
          )}
        </div>
      ),
    },
  ];
  return (
    <section
      aria-label={t(related ? 'related' : `${kind}.title`)}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: The named wide-table region must support keyboard scrolling.
      tabIndex={0}
      className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden"
    >
      <Table<Profile>
        className={styles.table}
        rowKey="id"
        columns={columns}
        dataSource={records}
        pagination={false}
        style={{ minWidth: kind === 'agent' ? 880 : related ? 980 : 1480 }}
        column={{ onHeaderCell: () => ({ scope: 'col' }) }}
      />
    </section>
  );
}
