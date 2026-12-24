import { useQuery } from '@tanstack/react-query';
import { Button } from 'antd';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import teamZhBase from '@/locales/zh-CN/team';
import teamAgentZh from '@/locales/zh-CN/teamAgent';
import teamMineZh from '@/locales/zh-CN/teamMySalespeople';
import teamSalesZh from '@/locales/zh-CN/teamSalesperson';
import { listAgentSalespeople } from '@/services/team/agent';
import ChangeHistory from './ChangeHistory';
import { useStyles } from './index.style';
import PeopleTable from './PeopleTable';
import type { Operation } from './ProfileEditor';
import {
  AccountLabel,
  AgentLabel,
  dateText,
  Pager,
  Panel,
  type Profile,
  QueryFeedback,
  Rate,
  Salary,
  Status,
  TeamPage,
  useTeamIdentity,
  useTeamPermissions,
} from './shared';

const teamZh: Record<string, string> = {
  ...teamZhBase,
  ...teamAgentZh,
  ...teamMineZh,
  ...teamSalesZh,
};

function RelatedPeople({
  profile,
  onSalesperson,
  focusRelated,
}: {
  profile: Profile;
  onSalesperson: (id: string, edit: boolean) => void;
  focusRelated?: boolean;
}) {
  const t = useI18n();
  const identity = useTeamIdentity();
  const permissions = useTeamPermissions('agent');
  const [page, setPage] = useState({ pageNum: 1, pageSize: 15 });
  const target = useRef<HTMLElement>(null);
  const query = useQuery({
    queryKey: ['team', identity, 'agent', profile.id, 'salespeople', page],
    queryFn: ({ signal }) => listAgentSalespeople(profile.id, page, signal),
    enabled: permissions.salespeople,
    retry: false,
    gcTime: 0,
  });
  useEffect(() => {
    if (focusRelated && query.isSuccess) {
      target.current?.focus({ preventScroll: true });
      target.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [focusRelated, query.isSuccess]);
  return (
    <section
      ref={target}
      tabIndex={-1}
      aria-label={t('team.related', '当前关联销售员')}
    >
      <Panel
        title={
          profile.salespersonCount != null
            ? t('team.relatedCount', '当前关联销售员 · {count} 位', {
                count: profile.salespersonCount,
              })
            : t('team.related', '当前关联销售员')
        }
        hint={t(
          'team.relatedHint',
          '包含启用与停用销售员；逐人配置在销售档案中维护。',
        )}
      >
        {!permissions.salespeople ? (
          <p className="p-6">
            {t(
              'team.noRelatedPermission',
              '共 {count} 位关联销售员。当前无销售员查询权限，无法展开名单。',
              {
                count:
                  profile.salespersonCount ?? t('team.missing', '数据缺失'),
              },
            )}
          </p>
        ) : query.isPending || query.isError ? (
          <div className="p-6">
            <QueryFeedback
              pending={query.isPending}
              error={query.error}
              retry={() => void query.refetch()}
            />
          </div>
        ) : (
          <>
            {query.data?.records.length ? (
              <PeopleTable
                kind="salesperson"
                related
                records={query.data.records}
                onView={(p) => onSalesperson(p.id, false)}
                onEdit={(p) => onSalesperson(p.id, true)}
              />
            ) : (
              <QueryFeedback
                empty={t(
                  'team.emptyRelated',
                  '暂无关联销售员，请从销售档案设置所属代理。',
                )}
              />
            )}
            <Pager
              query={page}
              unit="people"
              total={query.data?.total ?? 0}
              onChange={(pageNum, pageSize) => setPage({ pageNum, pageSize })}
            />
          </>
        )}
      </Panel>
    </section>
  );
}

export default function ProfileDetail({
  kind,
  profile,
  onBack,
  onEdit,
  onStatus,
  onSalesperson,
  onReturnAgent,
  focusRelated,
}: {
  kind: Team.Kind;
  profile: Profile;
  onBack: () => void;
  onEdit: (operation: Operation) => void;
  onStatus: () => void;
  onSalesperson: (id: string, edit: boolean) => void;
  onReturnAgent?: () => void;
  focusRelated?: boolean;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const permissions = useTeamPermissions(kind);
  const facts = (fields: [string, ReactNode][], basic = false) => (
    <dl className={`${styles.facts} ${basic ? styles.basicFacts : ''}`}>
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <TeamPage
      kind={kind}
      mode="detail"
      profile={profile}
      onList={onBack}
      actions={
        <>
          {permissions.status && (
            <Button danger={profile.status === 'ENABLED'} onClick={onStatus}>
              {profile.status === 'ENABLED'
                ? t('team.disableProfile', '停用档案')
                : t('team.enableProfile', '启用档案')}
            </Button>
          )}
          {permissions.edit && (
            <Button type="primary" onClick={() => onEdit('profile')}>
              {t('team.editInfo', '编辑资料')}
            </Button>
          )}
          {kind === 'salesperson' &&
            permissions.ratesWrite &&
            (!permissions.edit || !permissions.ratesRead) && (
              <Button onClick={() => onEdit('commission')}>
                {t('team.editCommission', '修改自身提成')}
              </Button>
            )}
          {permissions.binding && !permissions.edit && (
            <Button onClick={() => onEdit('binding')}>
              {t('team.editBinding', '维护账号关联')}
            </Button>
          )}
        </>
      }
    >
      {onReturnAgent && (
        <div>
          <Button type="link" onClick={onReturnAgent}>
            {t('team.backAgent', '返回原代理档案')}
          </Button>
        </div>
      )}
      <div className={styles.details}>
        <Panel
          title={t('team.basic', '基本资料')}
          hint={t('team.basicHint', '业务档案与登录账号分别维护。')}
          className="col-span-full"
        >
          {facts(
            [
              [t('team.id', '档案 ID'), profile.id],
              [
                t(`team.${`${kind}.name`}`, teamZh[`team.${`${kind}.name`}`]),
                profile.name,
              ],
              [t('team.phone', '联系电话'), profile.phone || '—'],
              [
                t('team.status', '状态'),
                <Status key="status" value={profile.status} />,
              ],
              [t('team.remark', '备注'), profile.remark || '—'],
              [
                t('team.created', '创建信息'),
                `${profile.gmtCreate ? dateText(profile.gmtCreate) : '—'} · ${profile.createUser || '—'}`,
              ],
              [
                t('team.updateInfo', '更新信息'),
                `${profile.gmtModified ? dateText(profile.gmtModified) : '—'} · ${profile.updateUser || '—'}`,
              ],
            ],
            true,
          )}
        </Panel>
        {kind === 'salesperson' && (
          <>
            {(permissions.ratesRead || permissions.salaryRead) && (
              <Panel
                title={t('team.ownCommission', '销售员自身提成')}
                hint={
                  permissions.salaryRead
                    ? t(
                        'team.commissionSalaryHint',
                        '统一按利润配置提成，同区维护固定人民币基本工资；0 与未配置明确区分。',
                      )
                    : t(
                        'team.commissionHint',
                        '统一按利润配置；0% 表示不计提销售员提成。',
                      )
                }
              >
                {facts([
                  ...(permissions.ratesRead
                    ? ([
                        [t('team.basis', '提成基数'), t('team.profit', '利润')],
                        [
                          t('team.commissionRate', '销售员自身提成比例'),
                          <Rate
                            key="rate"
                            value={profile.commissionRate}
                            large
                          />,
                        ],
                      ] as [string, ReactNode][])
                    : []),
                  ...(permissions.salaryRead
                    ? ([
                        [
                          t('team.baseSalary', '基本工资（CNY）'),
                          <span key="salary">
                            <Salary value={profile.baseSalary} large />
                            <small
                              className={`${styles.block} ${styles.muted}`}
                            >
                              {t(
                                'team.salaryDetailNote',
                                '固定人民币 CNY · 修改仅影响尚未生成的工资单，不覆盖历史工资或订单快照',
                              )}
                            </small>
                          </span>,
                        ],
                      ] as [string, ReactNode][])
                    : []),
                ])}
              </Panel>
            )}
            <Panel
              title={t('team.allocation', '所属代理与分配设置')}
              hint={t(
                'team.allocationDetailHint',
                '两个分配比例只属于本销售员与当前代理的配置。',
              )}
            >
              {facts([
                [
                  t('team.agent', '所属代理'),
                  <AgentLabel key="agent" profile={profile} />,
                ],
                ...(permissions.ratesRead
                  ? ([
                      [
                        t(
                          'team.agentCommissionShareRate',
                          '销售员提成分配比例',
                        ),
                        <Rate
                          key="share"
                          value={profile.agentCommissionShareRate}
                          applicable={Boolean(profile.agentId)}
                        />,
                      ],
                      [
                        t('team.agentProfitShareRate', '公司利润分配比例'),
                        <Rate
                          key="profit"
                          value={profile.agentProfitShareRate}
                          applicable={Boolean(profile.agentId)}
                        />,
                      ],
                    ] as [string, ReactNode][])
                  : []),
              ])}
              {!permissions.ratesRead && (
                <p className={`px-6 pb-6 ${styles.muted}`}>
                  {t(
                    'team.noRates',
                    '当前权限不可查看提成比例，已有配置将保持不变。',
                  )}
                </p>
              )}
            </Panel>
          </>
        )}
        {permissions.binding && (
          <Panel
            title={t('team.accountSection', '账号关联')}
            hint={t(
              'team.bindingHint',
              '关联只用于标明登录身份，不修改账号角色、权限或状态。',
            )}
            className={kind === 'agent' ? 'col-span-full' : ''}
          >
            {facts([
              [
                t('team.account', '关联账号'),
                <AccountLabel key="account" account={profile.accountBinding} />,
              ],
            ])}
          </Panel>
        )}
      </div>
      {kind === 'agent' && (
        <RelatedPeople
          profile={profile}
          onSalesperson={onSalesperson}
          focusRelated={focusRelated}
        />
      )}
      <ChangeHistory kind={kind} id={profile.id} />
    </TeamPage>
  );
}
