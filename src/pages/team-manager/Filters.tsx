import { useQuery } from '@tanstack/react-query';
import { Button, Form, Input, Select } from 'antd';
import { useEffect, useState } from 'react';
import { getAgent, listAgents } from '@/services/team/agent';
import { useStyles } from './index.style';
import {
  errorMessage,
  useTeamIdentity,
  useTeamPermissions,
  useTeamText,
} from './shared';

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
  const t = useTeamText();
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
      label: `${agent.name} · ${agent.id}${agent.status === 'DISABLED' ? `（${t('disabled')}）` : ''}`,
    }),
  );
  if (
    value &&
    selected.data &&
    !options.some((option) => option.value === value)
  )
    options.unshift({
      value,
      label: `${selected.data.name} · ${value}${selected.data.status === 'DISABLED' ? `（${t('disabled')}）` : ''}`,
    });
  return (
    <Select
      id={id}
      value={value ?? ''}
      onChange={(selected) => onChange?.(selected || undefined)}
      disabled={disabled}
      placeholder={t('allAgents')}
      loading={agents.isFetching}
      showSearch={{
        filterOption: false,
        onSearch: (keyword) => setQuery({ ...query, keyword, pageNum: 1 }),
      }}
      options={[{ value: '', label: t('allAgents') }, ...options]}
      notFoundContent={
        agents.isError ? (
          <div role="alert">
            {errorMessage(agents.error, t('loadFailed'))}
            <Button type="link" onClick={() => void agents.refetch()}>
              {t('retry')}
            </Button>
          </div>
        ) : agents.isPending ? (
          t('loading')
        ) : (
          t('pickerEmpty')
        )
      }
      popupRender={(menu) =>
        agents.isError ? (
          <div className="p-3" role="alert">
            {errorMessage(agents.error, t('loadFailed'))}
            <Button type="link" onClick={() => void agents.refetch()}>
              {t('retry')}
            </Button>
          </div>
        ) : (
          <>
            {menu}
            {(agents.data?.total ?? 0) > query.pageSize && (
              <div className="flex items-center justify-between gap-2 border-t border-current/10 p-2">
                <Button
                  size="small"
                  disabled={query.pageNum === 1}
                  onClick={() =>
                    setQuery({ ...query, pageNum: query.pageNum - 1 })
                  }
                >
                  {t('previousPage')}
                </Button>
                <span>
                  {query.pageNum} /{' '}
                  {Math.ceil((agents.data?.total ?? 0) / query.pageSize)}
                </span>
                <Button
                  size="small"
                  disabled={
                    query.pageNum * query.pageSize >= (agents.data?.total ?? 0)
                  }
                  onClick={() =>
                    setQuery({ ...query, pageNum: query.pageNum + 1 })
                  }
                >
                  {t('nextPage')}
                </Button>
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
  const t = useTeamText();
  const { styles } = useStyles();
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
      className={`${styles.panel} ${styles.filters}`}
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
        label={t(kind === 'mine' ? 'mine.keyword' : `${kind}.filterLabel`)}
      >
        <Input type="search" placeholder={t(`${kind}.searchPlaceholder`)} />
      </Form.Item>
      <Form.Item name="status" label={t('status')}>
        <Select
          placeholder={t('allStatuses')}
          options={[
            { value: '', label: t('allStatuses') },
            { value: 'ENABLED', label: t('enabled') },
            { value: 'DISABLED', label: t('disabled') },
          ]}
        />
      </Form.Item>
      {kind === 'salesperson' && (
        <Form.Item name="agentId" label={t('agent')}>
          <AgentFilter disabled={!permissions.agents} />
        </Form.Item>
      )}
      {kind !== 'mine' && (
        <Form.Item name="accountBound" label={t('account')}>
          <Select
            placeholder={t('all')}
            options={[
              { value: '', label: t('all') },
              { value: true, label: t('bound') },
              { value: false, label: t('unbound') },
            ]}
          />
        </Form.Item>
      )}
      <div className="flex gap-2">
        <Button htmlType="submit" type="primary">
          {t('query')}
        </Button>
        <Button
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
          {t('reset')}
        </Button>
      </div>
    </Form>
  );
}
