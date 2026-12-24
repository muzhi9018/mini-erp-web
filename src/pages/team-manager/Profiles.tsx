import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useModel } from '@umijs/max';
import { Alert, App, Button, Modal } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { ProfileDiff } from './ChangeHistory';
import Filters from './Filters';
import { teamModalStyles, useStyles } from './index.style';
import { sameQuery, uncertainWrite } from './model';
import PeopleTable from './PeopleTable';
import ProfileDetail from './ProfileDetail';
import ProfileEditor, { type Operation } from './ProfileEditor';
import {
  errorMessage,
  Pager,
  type Profile,
  type ProfileView,
  pendingView,
  profileApi,
  QueryFeedback,
  TeamPage,
  teamPath,
  useTeamIdentity,
  useTeamPermissions,
  useTeamText,
} from './shared';

type View =
  | { mode: 'list' | 'create' }
  | (ProfileView & { operation?: Operation; relations?: boolean });
function Profiles({ kind, identity }: { kind: Team.Kind; identity: string }) {
  const t = useTeamText();
  const { styles } = useStyles();
  const permissions = useTeamPermissions(kind);
  const { message } = App.useApp();
  const client = useQueryClient();
  const { queryFor, setQuery } = useModel('teamFilters');
  const query = queryFor(identity, kind);
  const [view, setView] = useState<View>(() => {
    if (pendingView.kind !== kind) return { mode: 'list' };
    const next = pendingView.view;
    pendingView.view = undefined;
    pendingView.kind = undefined;
    return next ?? { mode: 'list' };
  });
  const [statusTarget, setStatusTarget] = useState<Profile>();
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string>();
  const [statusUnknown, setStatusUnknown] = useState(false);
  const [statusLatest, setStatusLatest] = useState<Profile>();
  const statusTrigger = useRef<HTMLElement | null>(null);
  const statusInFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const api = profileApi[kind];
  const list = useQuery({
    queryKey: ['team', identity, kind, 'list', query],
    queryFn: ({ signal }) => api.list(query, signal),
    enabled: permissions.read && view.mode === 'list',
    retry: false,
    gcTime: 0,
  });
  const id = 'id' in view ? view.id : undefined;
  const detail = useQuery({
    queryKey: ['team', identity, kind, 'detail', id],
    queryFn: ({ signal }) => api.detail(id as string, signal),
    enabled: permissions.read && Boolean(id),
    retry: false,
    gcTime: 0,
  });
  const refresh = () =>
    client.invalidateQueries({ queryKey: ['team', identity] });
  const crossList = (nextKind: Team.Kind, nextView: ProfileView) => {
    pendingView.kind = nextKind;
    pendingView.view = nextView;
    history.push(teamPath(nextKind));
  };
  const openStatus = (profile: Profile, trigger?: HTMLElement) => {
    statusTrigger.current =
      trigger ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setStatusTarget(profile);
    setStatusError(undefined);
    setStatusUnknown(false);
    setStatusLatest(undefined);
  };
  const targetStatus =
    statusTarget?.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
  const restoreStatusFocus = () => {
    const target = statusTrigger.current;
    statusTrigger.current = null;
    if (target?.isConnected) {
      window.setTimeout(() => target.focus({ preventScroll: true }), 0);
    }
  };
  const closeStatusDialog = () => {
    if (statusBusy) return;
    setStatusTarget(undefined);
    restoreStatusFocus();
  };
  const changeStatus = async (check = false) => {
    if (!statusTarget || statusInFlight.current) return;
    statusInFlight.current = true;
    setStatusBusy(true);
    try {
      if (check) {
        const latest = await api.detail(statusTarget.id);
        if (!mounted.current) return;
        if (latest.status !== targetStatus) {
          setStatusLatest(latest);
          setStatusError(t('resultUnconfirmed'));
          return;
        }
      } else
        await api.status({
          id: statusTarget.id,
          version: statusTarget.version,
          status: targetStatus,
        });
      if (!mounted.current) return;
      setStatusTarget(undefined);
      restoreStatusFocus();
      message.success(t('statusSaved'));
      await refresh();
    } catch (error) {
      if (!mounted.current) return;
      setStatusError(errorMessage(error, t('saveFailed')));
      if (uncertainWrite(error)) setStatusUnknown(true);
      else {
        try {
          const latest = await api.detail(statusTarget.id);
          if (String(latest.version) !== String(statusTarget.version))
            setStatusLatest(latest);
        } catch {
          /* Preserve the failed operation until it can be reloaded. */
        }
      }
    } finally {
      statusInFlight.current = false;
      if (mounted.current) setStatusBusy(false);
    }
  };
  const statusDialog = statusTarget && (
    <Modal
      className={styles.modal}
      styles={teamModalStyles}
      centered
      open
      title={t('statusConfirm', {
        name: statusTarget.name,
        id: statusTarget.id,
        status: t(targetStatus === 'ENABLED' ? 'enabled' : 'disabled'),
      })}
      onCancel={closeStatusDialog}
      cancelText={t('cancel')}
      okText={t(statusUnknown ? 'checkResult' : 'confirm')}
      confirmLoading={statusBusy}
      okButtonProps={{
        danger: targetStatus === 'DISABLED',
        disabled: Boolean(statusLatest) && !statusUnknown,
      }}
      onOk={() => void changeStatus(statusUnknown)}
      width={520}
    >
      <p>{t('statusHint')}</p>
      {kind === 'agent' && (
        <p className="mt-3">
          {t('agentStatusHint', {
            count: statusTarget.salespersonCount ?? t('missing'),
          })}
        </p>
      )}
      {statusError && (
        <Alert className="mt-4" role="alert" type="error" title={statusError} />
      )}
      {statusUnknown && (
        <Alert className="mt-4" type="warning" title={t('unknown')} />
      )}
      {statusLatest && (
        <Alert
          className="mt-4"
          type="warning"
          title={t('conflict')}
          description={
            <ProfileDiff
              kind={kind}
              before={statusTarget}
              after={statusLatest}
            />
          }
          action={
            <Button
              onClick={() => {
                setStatusTarget(undefined);
                void refresh();
              }}
            >
              {t('reload')}
            </Button>
          }
        />
      )}
    </Modal>
  );
  if (!permissions.read)
    return (
      <TeamPage kind={kind}>
        <QueryFeedback denied />
      </TeamPage>
    );
  if (view.mode === 'create' || view.mode === 'edit') {
    const operation =
      view.mode === 'edit' ? (view.operation ?? 'profile') : 'profile';
    const allowed =
      view.mode === 'create'
        ? permissions.create
        : operation === 'profile'
          ? permissions.edit
          : operation === 'binding'
            ? permissions.binding
            : permissions.ratesWrite;
    if (!allowed)
      return (
        <TeamPage kind={kind}>
          <QueryFeedback denied />
        </TeamPage>
      );
    if (view.mode === 'create' || detail.data)
      return (
        <ProfileEditor
          key={`${kind}-${id ?? 'new'}-${operation}`}
          kind={kind}
          profile={view.mode === 'edit' ? detail.data : undefined}
          operation={operation}
          onList={() => setView({ mode: 'list' })}
          onBack={() =>
            setView(
              id
                ? {
                    mode: 'detail',
                    id,
                    returnAgent:
                      'returnAgent' in view ? view.returnAgent : undefined,
                  }
                : { mode: 'list' },
            )
          }
          onOpen={(savedId) =>
            setView({
              mode: 'detail',
              id: savedId,
              returnAgent: 'returnAgent' in view ? view.returnAgent : undefined,
            })
          }
        />
      );
  }
  if (view.mode === 'detail' && detail.data && !detail.isError)
    return (
      <>
        <ProfileDetail
          kind={kind}
          profile={detail.data}
          focusRelated={view.relations}
          onBack={() => setView({ mode: 'list' })}
          onEdit={(operation) => setView({ ...view, mode: 'edit', operation })}
          onStatus={() => openStatus(detail.data)}
          onSalesperson={(salesId, edit) =>
            crossList('salesperson', {
              mode: edit ? 'edit' : 'detail',
              id: salesId,
              returnAgent: id,
            })
          }
          onReturnAgent={
            view.returnAgent
              ? () =>
                  crossList('agent', {
                    mode: 'detail',
                    id: view.returnAgent as string,
                  })
              : undefined
          }
        />
        {statusDialog}
      </>
    );
  if (id)
    return (
      <TeamPage
        kind={kind}
        mode="detail"
        onList={() => setView({ mode: 'list' })}
      >
        <QueryFeedback
          pending={detail.isPending}
          error={detail.error}
          retry={() => void detail.refetch()}
        />
      </TeamPage>
    );
  return (
    <TeamPage
      kind={kind}
      actions={
        permissions.create && (
          <Button type="primary" onClick={() => setView({ mode: 'create' })}>
            {`+ ${t(`${kind}.create`)}`}
          </Button>
        )
      }
    >
      <Filters
        kind={kind}
        query={query}
        onQuery={(next) => {
          if (sameQuery(query, next)) void list.refetch();
          else setQuery(identity, kind, next);
        }}
      />
      <section className={styles.panel}>
        <div className={styles.listTitle}>
          <h2>{t(`${kind}.listTitle`)}</h2>
          <span>{t(`${kind}.listHint`)}</span>
        </div>
        {list.isPending || list.isError ? (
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
              <PeopleTable
                kind={kind}
                records={list.data.records}
                onView={(profile) =>
                  setView({ mode: 'detail', id: profile.id })
                }
                onEdit={(profile) => setView({ mode: 'edit', id: profile.id })}
                onRelated={(profile) =>
                  setView({ mode: 'detail', id: profile.id, relations: true })
                }
                onStatus={openStatus}
              />
            ) : (
              <QueryFeedback
                empty={t(
                  query.keyword ||
                    query.status ||
                    query.agentId ||
                    query.accountBound !== undefined
                    ? 'noResults'
                    : `${kind}.empty`,
                )}
                hint={t(
                  query.keyword ||
                    query.status ||
                    query.agentId ||
                    query.accountBound !== undefined
                    ? 'noResultsHint'
                    : 'emptyHint',
                )}
                action={
                  query.keyword ||
                  query.status ||
                  query.agentId ||
                  query.accountBound !== undefined ? (
                    <Button
                      onClick={() =>
                        setQuery(identity, kind, {
                          pageNum: 1,
                          pageSize: query.pageSize,
                        })
                      }
                    >
                      {t('resetFilters')}
                    </Button>
                  ) : permissions.create ? (
                    <Button
                      type="primary"
                      onClick={() => setView({ mode: 'create' })}
                    >
                      {t(`${kind}.create`)}
                    </Button>
                  ) : undefined
                }
              />
            )}
            <Pager
              query={query}
              total={list.data?.total ?? 0}
              onChange={(pageNum, pageSize) =>
                setQuery(identity, kind, {
                  ...query,
                  pageNum: pageSize === query.pageSize ? pageNum : 1,
                  pageSize,
                })
              }
            />
          </>
        )}
      </section>
      {statusDialog}
      <p className={styles.muted}>{t(`${kind}.footnote`)}</p>
    </TeamPage>
  );
}
export default function TeamProfiles({ kind }: { kind: Team.Kind }) {
  const identity = useTeamIdentity();
  return <Profiles key={identity} kind={kind} identity={identity} />;
}
