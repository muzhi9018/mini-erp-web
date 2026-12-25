import { ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { useAccess, useModel } from '@umijs/max';
import { Alert, Button } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import { listMySalespeople } from '@/services/team/agent';
import { errorMessage } from '@/utils/error';
import Filters from '../Filters';
import { useStyles } from '../index.style';
import { responseCode, sameQuery } from '../model';
import {
  Identity,
  Pager,
  Panel,
  QueryFeedback,
  Rate,
  Status,
  TeamPage,
  useTeamIdentity,
} from '../shared';

function OwnSalespeople({ identity }: { identity: string }) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const allowed = hasPermission('team-manager:agent:my-salespeople:query');
  const { initialState } = useModel('@@initialState');
  const user = initialState?.currentUser;
  const agentIdentity = user?.agentIdentity;
  const agentRole = user?.roleCode === 'AGENT';
  const unboundByRole = agentRole && !agentIdentity;
  const { queryFor, setQuery } = useModel('teamFilters');
  const query = queryFor(identity, 'mine');
  const list = useQuery({
    queryKey: ['team', identity, 'mine', query],
    queryFn: ({ signal }) => listMySalespeople(query, signal),
    enabled: allowed && !unboundByRole,
    retry: false,
    gcTime: 0,
  });
  const denied = responseCode(list.error) === 403;
  const unboundByError =
    list.isError &&
    /未关联代理|未绑定|未關聯代理|not linked|not bound/i.test(
      errorMessage(list.error, ''),
    );
  const unbound = unboundByRole || unboundByError;
  return (
    <TeamPage kind="mine">
      {!allowed ? (
        <QueryFeedback denied />
      ) : unbound ? (
        <Panel
          title={t('team.mine.unboundTitle', '代理身份未绑定')}
          hint={t('team.mine.unboundHint', '当前登录账号尚未关联代理档案。')}
        >
          <QueryFeedback
            empty={t('team.mine.unboundEmpty', '尚未绑定代理档案')}
            hint={t(
              'team.mine.unboundEmptyHint',
              '请联系管理员绑定账号后再查看，不会展示其他代理的销售员。',
            )}
          />
        </Panel>
      ) : (
        <>
          <p className={styles.footnote}>
            {agentIdentity
              ? t(
                  'team.mine.scope',
                  '当前代理：{name} · {id}。仅展示当前绑定关系，包含停用销售员。',
                  {
                    name: agentIdentity.name ?? '—',
                    id:
                      agentIdentity.id == null ? '—' : String(agentIdentity.id),
                  },
                )
              : t(
                  'team.mine.scopeGeneric',
                  '仅展示当前登录账号绑定的销售员，包含停用销售员。',
                )}
          </p>
          <Filters
            kind="mine"
            query={query}
            onQuery={(next) => {
              if (sameQuery(query, next)) void list.refetch();
              else setQuery(identity, 'mine', next);
            }}
          />
          <Panel
            title={t('team.mine.title', '我的销售')}
            hint={t(
              'team.mine.listHint',
              '每位销售员的两项比例分别配置，此页面仅供查看。',
            )}
          >
            {denied ? (
              <div className="p-6">
                <Alert
                  type="warning"
                  showIcon
                  title={t(
                    'team.mine.unavailable',
                    '当前代理身份不可访问。如尚未绑定代理档案，请联系管理员绑定；账号或代理停用时请联系管理员处理。',
                  )}
                />
              </div>
            ) : list.isPending || list.isError ? (
              <div className="p-6">
                <QueryFeedback
                  pending={list.isPending}
                  error={list.error}
                  retry={() => void list.refetch()}
                />
              </div>
            ) : (
              <>
                {list.data?.records.length ? (
                  <section
                    aria-label={t('team.mine.title', '我的销售')}
                    // biome-ignore lint/a11y/noNoninteractiveTabindex: The named wide-table region must support keyboard scrolling.
                    tabIndex={0}
                    className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden"
                  >
                    <ProTable<Team.OwnSalesperson>
                      className={styles.table}
                      rowKey="id"
                      search={false}
                      options={false}
                      dateFormatter="string"
                      toolBarRender={false}
                      cardProps={false}
                      dataSource={list.data.records}
                      pagination={false}
                      style={{ minWidth: 700 }}
                      column={{ onHeaderCell: () => ({ scope: 'col' }) }}
                      columns={[
                        {
                          key: 'name',
                          title: t('team.identity', '姓名 / 档案 ID'),
                          render: (_, p) => (
                            <Identity profile={p} avatar={false} />
                          ),
                        },
                        {
                          key: 'status',
                          title: t('team.status', '状态'),
                          render: (_, p) => <Status value={p.status} />,
                        },
                        {
                          key: 'profit',
                          title: t(
                            'team.agentProfitShareRate',
                            '公司利润分配比例',
                          ),
                          align: 'right',
                          render: (_, p) => (
                            <Rate value={p.agentProfitShareRate} />
                          ),
                        },
                        {
                          key: 'commission',
                          title: t(
                            'team.agentCommissionShareRate',
                            '销售员提成分配比例',
                          ),
                          align: 'right',
                          render: (_, p) => (
                            <Rate value={p.agentCommissionShareRate} />
                          ),
                        },
                      ]}
                    />
                  </section>
                ) : (
                  <QueryFeedback
                    empty={
                      query.keyword || query.status
                        ? t('team.mine.noResults', '没有符合条件的销售员')
                        : t('team.mine.empty', '暂无绑定销售员')
                    }
                    hint={
                      query.keyword || query.status
                        ? t('team.noResultsHint', '调整筛选条件后重新查询。')
                        : t('team.mine.emptyHint', '当前代理尚未绑定销售员。')
                    }
                    action={
                      query.keyword || query.status ? (
                        <Button
                          onClick={() =>
                            setQuery(identity, 'mine', {
                              pageNum: 1,
                              pageSize: query.pageSize,
                            })
                          }
                        >
                          {t('team.resetFilters', '重置筛选')}
                        </Button>
                      ) : undefined
                    }
                  />
                )}
                <Pager
                  unit="people"
                  query={query}
                  total={list.data?.total ?? 0}
                  onChange={(pageNum, pageSize) =>
                    setQuery(identity, 'mine', {
                      ...query,
                      pageNum: pageSize === query.pageSize ? pageNum : 1,
                      pageSize,
                    })
                  }
                />
              </>
            )}
          </Panel>
          <p className={styles.muted}>
            {t(
              'team.mine.footnote',
              '公司利润分配比例：代理从公司利润中取得的比例；销售员提成分配比例：代理从该销售员提成中取得的比例。',
            )}
          </p>
        </>
      )}
    </TeamPage>
  );
}
export default function MySalespeople() {
  const identity = useTeamIdentity();
  return <OwnSalespeople key={identity} identity={identity} />;
}
