import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { Button } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import teamZhBase from '@/locales/zh-CN/team';
import teamAgentZh from '@/locales/zh-CN/teamAgent';
import teamMineZh from '@/locales/zh-CN/teamMySalespeople';
import teamSalesZh from '@/locales/zh-CN/teamSalesperson';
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
} from './shared';

const teamZh: Record<string, string> = {
  ...teamZhBase,
  ...teamAgentZh,
  ...teamMineZh,
  ...teamSalesZh,
};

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
  const t = useI18n();
  const { styles } = useStyles();
  const permissions = useTeamPermissions(kind);
  const hasSalary =
    kind === 'salesperson' &&
    !related &&
    permissions.salaryRead &&
    records.some((profile) => Object.hasOwn(profile, 'baseSalary'));
  const rates: ProColumns<Profile>[] = [
    {
      key: 'commission',
      title: t('team.commission', '自身提成'),
      align: 'right',
      render: (_, p) => <Rate value={p.commissionRate} />,
    },
    {
      key: 'share',
      title: t('team.share', '销售员提成分配'),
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
      title: t('team.profitShare', '公司利润分配'),
      align: 'right',
      render: (_, p) => (
        <Rate value={p.agentProfitShareRate} applicable={Boolean(p.agentId)} />
      ),
    },
  ];
  const columns: ProColumns<Profile>[] = [
    {
      key: 'name',
      title: t(
        `team.${related ? 'identity' : `${kind}.name`}`,
        teamZh[`team.${related ? 'identity' : `${kind}.name`}`],
      ),
      render: (_, p) => (
        <Identity
          profile={p}
          avatar={!related}
          onView={related ? undefined : () => onView(p)}
        />
      ),
    },
    {
      key: 'phone',
      title: t('team.phone', '联系电话'),
      render: (_, p) => p.phone || '—',
    },
    {
      key: 'status',
      title: t('team.status', '状态'),
      render: (_, p) => <Status value={p.status} />,
    },
    ...(kind === 'salesperson'
      ? [
          ...(permissions.ratesRead ? rates.slice(0, 1) : []),
          ...(hasSalary
            ? [
                {
                  key: 'baseSalary',
                  title: t('team.baseSalary', '基本工资（CNY）'),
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
                  title: t('team.agent', '所属代理'),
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
                  title: t('team.account', '关联账号'),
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
            title: t('team.count', '关联销售员'),
            render: (_: unknown, p: Profile) =>
              p.salespersonCount == null ? (
                t('team.missing', '数据缺失')
              ) : permissions.salespeople ? (
                <Button type="link" onClick={() => (onRelated ?? onView)(p)}>
                  {t('team.peopleCount', '{count} 位销售员', {
                    count: p.salespersonCount,
                  })}
                </Button>
              ) : (
                <span>
                  {p.salespersonCount}{' '}
                  <small className={styles.muted}>
                    {t('team.noRosterAccess', '无名单权限')}
                  </small>
                </span>
              ),
          },
        ]),
    ...(!related
      ? [
          {
            key: 'updated',
            title: t('team.updated', '更新时间'),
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
      title: t('team.actions', '操作'),
      render: (_, p) => (
        <div className="flex items-center gap-[14px] whitespace-nowrap">
          <Button type="link" onClick={() => onView(p)}>
            {t('team.view', '查看')}
          </Button>
          {permissions.edit && (
            <Button type="link" onClick={() => onEdit(p)}>
              {t('team.edit', '编辑')}
            </Button>
          )}
          {permissions.status && onStatus && (
            <Button
              type="link"
              danger={p.status === 'ENABLED'}
              onClick={(event) => onStatus(p, event.currentTarget)}
            >
              {p.status === 'ENABLED'
                ? t('team.disabled', '停用')
                : t('team.enabled', '启用')}
            </Button>
          )}
        </div>
      ),
    },
  ];
  return (
    <section
      aria-label={t(
        `team.${related ? 'related' : `${kind}.title`}`,
        teamZh[`team.${related ? 'related' : `${kind}.title`}`],
      )}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: The named wide-table region must support keyboard scrolling.
      tabIndex={0}
      className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden"
    >
      <ProTable<Profile>
        className={styles.table}
        rowKey="id"
        search={false}
        options={false}
        dateFormatter="string"
        toolBarRender={false}
        cardProps={false}
        columns={columns}
        dataSource={records}
        pagination={false}
        style={{ minWidth: kind === 'agent' ? 880 : related ? 980 : 1480 }}
        column={{ onHeaderCell: () => ({ scope: 'col' }) }}
      />
    </section>
  );
}
