import { useQuery } from '@tanstack/react-query';
import { useAccess, useModel } from '@umijs/max';
import { Alert, Button, Table } from 'antd';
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
  useTeamText,
} from '../shared';

function OwnSalespeople({ identity }: { identity: string }) {
  const t = useTeamText();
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
        <Panel title={t('mine.unboundTitle')} hint={t('mine.unboundHint')}>
          <QueryFeedback
            empty={t('mine.unboundEmpty')}
            hint={t('mine.unboundEmptyHint')}
          />
        </Panel>
      ) : (
        <>
          <p className={styles.footnote}>
            {agentIdentity
              ? t('mine.scope', {
                  name: agentIdentity.name ?? '—',
                  id: agentIdentity.id == null ? '—' : String(agentIdentity.id),
                })
              : t('mine.scopeGeneric')}
          </p>
          <Filters
            kind="mine"
            query={query}
            onQuery={(next) => {
              if (sameQuery(query, next)) void list.refetch();
              else setQuery(identity, 'mine', next);
            }}
          />
          <Panel title={t('mine.title')} hint={t('mine.listHint')}>
            {denied ? (
              <div className="p-6">
                <Alert type="warning" showIcon title={t('mine.unavailable')} />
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
                    aria-label={t('mine.title')}
                    // biome-ignore lint/a11y/noNoninteractiveTabindex: The named wide-table region must support keyboard scrolling.
                    tabIndex={0}
                    className="min-w-0 max-w-full overflow-x-auto overflow-y-hidden"
                  >
                    <Table<Team.OwnSalesperson>
                      className={styles.table}
                      rowKey="id"
                      dataSource={list.data.records}
                      pagination={false}
                      style={{ minWidth: 700 }}
                      column={{ onHeaderCell: () => ({ scope: 'col' }) }}
                      columns={[
                        {
                          key: 'name',
                          title: t('identity'),
                          render: (_, p) => (
                            <Identity profile={p} avatar={false} />
                          ),
                        },
                        {
                          key: 'status',
                          title: t('status'),
                          render: (_, p) => <Status value={p.status} />,
                        },
                        {
                          key: 'profit',
                          title: t('agentProfitShareRate'),
                          align: 'right',
                          render: (_, p) => (
                            <Rate value={p.agentProfitShareRate} />
                          ),
                        },
                        {
                          key: 'commission',
                          title: t('agentCommissionShareRate'),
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
                    empty={t(
                      query.keyword || query.status
                        ? 'mine.noResults'
                        : 'mine.empty',
                    )}
                    hint={t(
                      query.keyword || query.status
                        ? 'noResultsHint'
                        : 'mine.emptyHint',
                    )}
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
                          {t('resetFilters')}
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
          <p className={styles.muted}>{t('mine.footnote')}</p>
        </>
      )}
    </TeamPage>
  );
}
export default function MySalespeople() {
  const identity = useTeamIdentity();
  return <OwnSalespeople key={identity} identity={identity} />;
}
