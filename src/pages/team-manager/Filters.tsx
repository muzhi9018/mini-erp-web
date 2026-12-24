import { useQuery } from '@tanstack/react-query';
import { Button, Form, Input, Pagination, Select } from 'antd';
import { useEffect, useState } from 'react';
import { paginationItemRender } from '@/components/Paginator';
import { useStyles as useWorkspaceStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import teamZhBase from '@/locales/zh-CN/team';
import teamAgentZh from '@/locales/zh-CN/teamAgent';
import teamMineZh from '@/locales/zh-CN/teamMySalespeople';
import teamSalesZh from '@/locales/zh-CN/teamSalesperson';
import { getAgent, listAgents } from '@/services/team/agent';
import { useStyles } from './index.style';
import { errorMessage, useTeamIdentity, useTeamPermissions } from './shared';

const teamZh: Record<string, string> = {
  ...teamZhBase,
  ...teamAgentZh,
  ...teamMineZh,
  ...teamSalesZh,
};

function AgentFilter({
  value,
  onChange,
  id,
  disabled,
}: {
  value?: string;
  onChange?: (value?: string) => void;
  id?: string;
  disabled: boolean;
}) {
  const t = useI18n();
  const identity = useTeamIdentity();
  const [query, setQuery] = useState({ keyword: '', pageNum: 1, pageSize: 15 });
  const agents = useQuery({
    queryKey: ['team', identity, 'agentFilter', query],
    queryFn: ({ signal }) => listAgents(query, signal),
    enabled: !disabled,
    retry: false,
    gcTime: 0,
  });
  const selected = useQuery({
    queryKey: ['team', identity, 'selectedAgentFilter', value],
    queryFn: ({ signal }) => getAgent(value as string, signal),
    enabled: !disabled && Boolean(value),
    retry: false,
    gcTime: 0,
  });
  const options = (agents.isError ? [] : (agents.data?.records ?? [])).map(
    (agent) => ({
      value: agent.id,
      label: `${agent.name} · ${agent.id}${agent.status === 'DISABLED' ? `（${t('team.disabled', '停用')}）` : ''}`,
    }),
  );
  if (
    value &&
    selected.data &&
    !options.some((option) => option.value === value)
  )
    options.unshift({
      value,
      label: `${selected.data.name} · ${value}${selected.data.status === 'DISABLED' ? `（${t('team.disabled', '停用')}）` : ''}`,
    });
  return (
    <Select
      id={id}
      value={value ?? ''}
      onChange={(selected) => onChange?.(selected || undefined)}
      disabled={disabled}
      placeholder={t('team.allAgents', '全部代理')}
      loading={agents.isFetching}
      showSearch={{
        filterOption: false,
        onSearch: (keyword) => setQuery({ ...query, keyword, pageNum: 1 }),
      }}
      options={[
        {
          value: '',
          label: t('team.allAgents', '全部代理'),
        },
        ...options,
      ]}
      notFoundContent={
        agents.isError ? (
          <div role="alert">
            {errorMessage(
              agents.error,
              t('team.loadFailed', '查询失败，请重试。'),
            )}
            <Button type="link" onClick={() => void agents.refetch()}>
              {t('team.retry', '重新查询')}
            </Button>
          </div>
        ) : agents.isPending ? (
          t('team.loading', '正在加载…')
        ) : (
          t('team.pickerEmpty', '没有符合条件的可选对象。')
        )
      }
      popupRender={(menu) =>
        agents.isError ? (
          <div className="p-3" role="alert">
            {errorMessage(
              agents.error,
              t('team.loadFailed', '查询失败，请重试。'),
            )}
            <Button type="link" onClick={() => void agents.refetch()}>
              {t('team.retry', '重新查询')}
            </Button>
          </div>
        ) : (
          <>
            {menu}
            {(agents.data?.total ?? 0) > query.pageSize && (
              <div className="flex items-center justify-between gap-2 border-t border-current/10 p-2">
                <Pagination
                  size="small"
                  simple={{ readOnly: true }}
                  showSizeChanger={false}
                  current={query.pageNum}
                  pageSize={query.pageSize}
                  total={agents.data?.total ?? 0}
                  onChange={(page) => setQuery({ ...query, pageNum: page })}
                  itemRender={paginationItemRender({
                    previous: t('team.previousPage', '上一页'),
                    next: t('team.nextPage', '下一页'),
                  })}
                />
              </div>
            )}
          </>
        )
      }
    />
  );
}

export default function Filters({
  kind,
  query,
  onQuery,
}: {
  kind: Team.Kind | 'mine';
  query: Team.Query;
  onQuery: (query: Team.Query) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: workspaceStyles } = useWorkspaceStyles();
  const permissions = useTeamPermissions('salesperson');
  const [form] = Form.useForm<
    Omit<Team.Query, 'status' | 'accountBound'> & {
      status?: Team.Status | '';
      accountBound?: boolean | '';
    }
  >();
  useEffect(
    () =>
      form.setFieldsValue({
        keyword: undefined,
        agentId: undefined,
        ...query,
        status: query.status ?? '',
        accountBound: query.accountBound ?? '',
      }),
    [query],
  );
  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={{
        ...query,
        status: query.status ?? '',
        accountBound: query.accountBound ?? '',
      }}
      className={`${styles.panel} ${workspaceStyles.queryFilters}`}
      onFinish={(values) =>
        onQuery({
          ...values,
          keyword: values.keyword?.trim() || undefined,
          status: values.status || undefined,
          accountBound:
            values.accountBound === '' ? undefined : values.accountBound,
          pageNum: 1,
          pageSize: query.pageSize,
        })
      }
    >
      <Form.Item
        name="keyword"
        label={t(
          `team.${kind === 'mine' ? 'mine.keyword' : `${kind}.filterLabel`}`,
          teamZh[
            `team.${kind === 'mine' ? 'mine.keyword' : `${kind}.filterLabel`}`
          ],
        )}
      >
        <Input
          type="search"
          placeholder={t(
            `team.${`${kind}.searchPlaceholder`}`,
            teamZh[`team.${`${kind}.searchPlaceholder`}`],
          )}
        />
      </Form.Item>
      <Form.Item name="status" label={t('team.status', '状态')}>
        <Select
          placeholder={t('team.allStatuses', '全部状态')}
          options={[
            {
              value: '',
              label: t('team.allStatuses', '全部状态'),
            },
            {
              value: 'ENABLED',
              label: t('team.enabled', '启用'),
            },
            {
              value: 'DISABLED',
              label: t('team.disabled', '停用'),
            },
          ]}
        />
      </Form.Item>
      {kind === 'salesperson' && (
        <Form.Item name="agentId" label={t('team.agent', '所属代理')}>
          <AgentFilter disabled={!permissions.agents} />
        </Form.Item>
      )}
      {kind !== 'mine' && (
        <Form.Item name="accountBound" label={t('team.account', '关联账号')}>
          <Select
            placeholder={t('team.all', '全部')}
            options={[
              {
                value: '',
                label: t('team.all', '全部'),
              },
              {
                value: true,
                label: t('team.bound', '已关联'),
              },
              {
                value: false,
                label: t('team.unbound', '未关联'),
              },
            ]}
          />
        </Form.Item>
      )}
      <div className="erp-query-actions">
        <Button htmlType="submit" type="primary">
          {t('team.query', '查询')}
        </Button>
        <Button
          htmlType="button"
          onClick={() => {
            form.resetFields();
            form.setFieldsValue({
              keyword: '',
              status: '',
              accountBound: '',
              agentId: undefined,
            });
            onQuery({ pageNum: 1, pageSize: query.pageSize });
          }}
        >
          {t('team.reset', '重置')}
        </Button>
      </div>
    </Form>
  );
}
