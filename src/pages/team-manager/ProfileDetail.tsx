import { useQuery } from '@tanstack/react-query';
import { Button } from 'antd';
import { type ReactNode, useEffect, useRef, useState } from 'react';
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
  useTeamText,
} from './shared';

function RelatedPeople({
  profile,
  onSalesperson,
  focusRelated,
}: {
  profile: Profile;
  onSalesperson: (id: string, edit: boolean) => void;
  focusRelated?: boolean;
}) {
  const t = useTeamText();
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
    <section ref={target} tabIndex={-1} aria-label={t('related')}>
      <Panel
        title={
          profile.salespersonCount != null
            ? t('relatedCount', { count: profile.salespersonCount })
            : t('related')
        }
        hint={t('relatedHint')}
      >
        {!permissions.salespeople ? (
          <p className="p-6">
            {t('noRelatedPermission', {
              count: profile.salespersonCount ?? t('missing'),
            })}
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
              <QueryFeedback empty={t('emptyRelated')} />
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
  const t = useTeamText();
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
              {t(
                profile.status === 'ENABLED'
                  ? 'disableProfile'
                  : 'enableProfile',
              )}
            </Button>
          )}
          {permissions.edit && (
            <Button type="primary" onClick={() => onEdit('profile')}>
              {t('editInfo')}
            </Button>
          )}
          {kind === 'salesperson' &&
            permissions.ratesWrite &&
            (!permissions.edit || !permissions.ratesRead) && (
              <Button onClick={() => onEdit('commission')}>
                {t('editCommission')}
              </Button>
            )}
          {permissions.binding && !permissions.edit && (
            <Button onClick={() => onEdit('binding')}>
              {t('editBinding')}
            </Button>
          )}
        </>
      }
    >
      {onReturnAgent && (
        <div>
          <Button type="link" onClick={onReturnAgent}>
            {t('backAgent')}
          </Button>
        </div>
      )}
      <div className={styles.details}>
        <Panel
          title={t('basic')}
          hint={t('basicHint')}
          className="col-span-full"
        >
          {facts(
            [
              [t('id'), profile.id],
              [t(`${kind}.name`), profile.name],
              [t('phone'), profile.phone || '—'],
              [t('status'), <Status key="status" value={profile.status} />],
              [t('remark'), profile.remark || '—'],
              [
                t('created'),
                `${profile.gmtCreate ? dateText(profile.gmtCreate) : '—'} · ${profile.createUser || '—'}`,
              ],
              [
                t('updateInfo'),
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
                title={t('ownCommission')}
                hint={t(
                  permissions.salaryRead
                    ? 'commissionSalaryHint'
                    : 'commissionHint',
                )}
              >
                {facts([
                  ...(permissions.ratesRead
                    ? ([
                        [t('basis'), t('profit')],
                        [
                          t('commissionRate'),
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
                          t('baseSalary'),
                          <span key="salary">
                            <Salary value={profile.baseSalary} large />
                            <small
                              className={`${styles.block} ${styles.muted}`}
                            >
                              {t('salaryDetailNote')}
                            </small>
                          </span>,
                        ],
                      ] as [string, ReactNode][])
                    : []),
                ])}
              </Panel>
            )}
            <Panel title={t('allocation')} hint={t('allocationDetailHint')}>
              {facts([
                [t('agent'), <AgentLabel key="agent" profile={profile} />],
                ...(permissions.ratesRead
                  ? ([
                      [
                        t('agentCommissionShareRate'),
                        <Rate
                          key="share"
                          value={profile.agentCommissionShareRate}
                          applicable={Boolean(profile.agentId)}
                        />,
                      ],
                      [
                        t('agentProfitShareRate'),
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
                <p className={`px-6 pb-6 ${styles.muted}`}>{t('noRates')}</p>
              )}
            </Panel>
          </>
        )}
        {permissions.binding && (
          <Panel
            title={t('accountSection')}
            hint={t('bindingHint')}
            className={kind === 'agent' ? 'col-span-full' : ''}
          >
            {facts([
              [
                t('account'),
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
