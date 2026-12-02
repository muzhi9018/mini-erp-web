import { useQuery } from '@tanstack/react-query';
import { Button, Input, type InputRef, Modal } from 'antd';
import { useEffect, useId, useRef, useState } from 'react';
import { listAgents } from '@/services/team/agent';
import { findUsersByPage } from '@/services/user/user';
import { teamModalStyles, useStyles } from './index.style';
import { Pager, QueryFeedback, useTeamIdentity, useTeamText } from './shared';

export default function ProfilePicker({
  type,
  onClose,
  onAgent,
  onAccount,
  currentId,
}: {
  type: 'agent' | 'account';
  onClose: () => void;
  onAgent?: (agent: Team.Agent) => void;
  onAccount?: (account: Team.Account) => void;
  currentId?: string | null;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  const identity = useTeamIdentity();
  const searchInput = useRef<InputRef>(null);
  const searchId = useId();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ keyword: '', pageNum: 1, pageSize: 15 });
  useEffect(() => {
    const timer = window.setTimeout(
      () =>
        setQuery((previous) => ({
          ...previous,
          keyword: search.trim(),
          pageNum: 1,
        })),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [search]);
  const agents = useQuery({
    queryKey: ['team', identity, 'agentPicker', query],
    queryFn: ({ signal }) =>
      listAgents({ ...query, status: 'ENABLED' }, signal),
    enabled: type === 'agent',
    gcTime: 0,
    retry: false,
  });
  const accounts = useQuery({
    queryKey: ['team', identity, 'accountPicker', query],
    queryFn: () =>
      findUsersByPage({
        pageNum: query.pageNum,
        pageSize: query.pageSize,
        username: query.keyword,
        status: 1,
      }),
    enabled: type === 'account',
    gcTime: 0,
    retry: false,
  });
  const active = type === 'agent' ? agents : accounts;
  return (
    <Modal
      className={styles.modal}
      open
      centered
      title={t(type === 'agent' ? 'chooseAgentTitle' : 'chooseAccountTitle')}
      footer={<Button onClick={onClose}>{t('cancel')}</Button>}
      onCancel={onClose}
      width={520}
      styles={teamModalStyles}
      afterOpenChange={(open) => {
        if (open) searchInput.current?.focus();
      }}
    >
      <label htmlFor={searchId} className="grid gap-[5px] text-[13px]">
        {t(type === 'agent' ? 'agentPickerLabel' : 'userSearch')}
        <Input
          ref={searchInput}
          id={searchId}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onPressEnter={() =>
            setQuery({ ...query, keyword: search.trim(), pageNum: 1 })
          }
          placeholder={t('pickerPlaceholder')}
        />
      </label>
      <QueryFeedback
        pending={active.isPending}
        error={active.error}
        retry={() => void active.refetch()}
      />
      {!active.isPending && !active.isError && (
        <>
          <div className={styles.picker}>
            {type === 'agent'
              ? agents.data?.records.map((agent) => (
                  <button
                    type="button"
                    key={agent.id}
                    onClick={() => onAgent?.(agent)}
                  >
                    <span>
                      <strong>{agent.name}</strong>
                      <small>
                        {agent.phone || '—'} · {agent.id}
                      </small>
                    </span>
                    <span>
                      {t(agent.id === currentId ? 'selected' : 'select')}
                    </span>
                  </button>
                ))
              : accounts.data?.records.map((account) => (
                  <button
                    type="button"
                    key={account.id}
                    disabled={account.status !== 1}
                    onClick={() =>
                      onAccount?.({
                        userId: account.id,
                        username: account.username,
                        status: account.status,
                        available: true,
                      })
                    }
                  >
                    <span>
                      <strong>
                        {account.realName || account.username || account.id}
                      </strong>
                      <small>
                        {account.username || '—'} · {account.id}
                      </small>
                    </span>
                    <span>
                      {t(
                        account.status !== 1
                          ? 'disabled'
                          : account.id === currentId
                            ? 'selected'
                            : 'select',
                      )}
                    </span>
                  </button>
                ))}
          </div>
          {!active.data?.records.length && (
            <p className={`p-5 text-center ${styles.muted}`}>
              {t('pickerEmpty')}
            </p>
          )}
          {(active.data?.total ?? 0) > query.pageSize && (
            <Pager
              unit="record"
              query={query}
              total={active.data?.total ?? 0}
              onChange={(pageNum, pageSize) =>
                setQuery({ ...query, pageNum, pageSize })
              }
            />
          )}
        </>
      )}
    </Modal>
  );
}
