import { useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { updateCommission } from '@/services/team/salesperson';
import { ProfileDiff } from './ChangeHistory';
import { teamModalStyles, useStyles } from './index.style';
import {
  changeAgent,
  type Draft,
  matchesInput,
  toDraft,
  toInput,
  uncertainWrite,
  validRate,
} from './model';
import ProfilePicker from './ProfilePicker';
import {
  AccountLabel,
  AgentLabel,
  errorMessage,
  Identity,
  Panel,
  type Profile,
  profileApi,
  QueryFeedback,
  Rate,
  TeamPage,
  useTeamIdentity,
  useTeamPermissions,
  useTeamText,
} from './shared';

export type Operation = 'profile' | 'commission' | 'binding';
export default function ProfileEditor({
  kind,
  profile,
  operation = 'profile',
  onBack,
  onList,
  onOpen,
}: {
  kind: Team.Kind;
  profile?: Profile;
  operation?: Operation;
  onBack: () => void;
  onList?: () => void;
  onOpen: (id: string) => void;
}) {
  const t = useTeamText();
  const { styles } = useStyles();
  const { modal, message } = App.useApp();
  const permissions = useTeamPermissions(kind);
  const identity = useTeamIdentity();
  const client = useQueryClient();
  const [base, setBase] = useState(profile);
  const initial = toDraft(base);
  const [draft, setDraft] = useState(initial);
  const [form] = Form.useForm<Draft>();
  const [selectedAgent, setAgent] = useState<
    Pick<Team.Salesperson, 'agentId' | 'agentName' | 'agentStatus'>
  >(base ?? {});
  const [selectedAccount, setAccount] = useState(base?.accountBinding);
  const [picker, setPicker] = useState<'agent' | 'account'>();
  const agentTrigger = useRef<HTMLButtonElement>(null);
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const previousPicker = useRef<typeof picker>(undefined);
  useEffect(() => {
    if (!picker && previousPicker.current)
      (previousPicker.current === 'agent'
        ? agentTrigger
        : accountTrigger
      ).current?.focus();
    previousPicker.current = picker;
  }, [picker]);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [failure, setFailure] = useState<string>();
  const [unknown, setUnknown] = useState(false);
  const [conflict, setConflict] = useState<Profile>();
  const [submitted, setSubmitted] = useState<Partial<Team.Input>>();
  const [results, setResults] = useState<Profile[]>();
  const [leaveTarget, setLeaveTarget] = useState<() => void>();
  const leaveCancel = useRef<HTMLButtonElement>(null);
  const basicEdit = operation === 'profile';
  const configuration =
    kind === 'salesperson' &&
    permissions.ratesWrite &&
    (operation === 'commission' ||
      (basicEdit && (!base || permissions.ratesRead)));
  const relationEdit = configuration && basicEdit;
  const binding = permissions.binding && (basicEdit || operation === 'binding');
  const showRates = permissions.ratesRead || configuration;
  const showSalary =
    kind === 'salesperson' &&
    operation !== 'commission' &&
    (permissions.salaryRead || permissions.salaryWrite);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const allowNavigation = useUnsavedChanges(
    dirty || busy || unknown,
    (next) => {
      if (!busy) setLeaveTarget(() => next);
    },
    busy,
  );
  const locked = busy || unknown || Boolean(conflict);
  const leave = (navigate = onBack) => {
    if (busy) return;
    if (!dirty && !unknown) {
      navigate();
      return;
    }
    setLeaveTarget(() => navigate);
  };
  const refresh = () =>
    client.invalidateQueries({ queryKey: ['team', identity] });
  const finish = async (id: string) => {
    if (!mounted.current) return;
    allowNavigation();
    message.success(t('saved'));
    await refresh();
    if (mounted.current) onOpen(id);
  };
  const reload = (latest: Profile) =>
    modal.confirm({
      title: t('leave'),
      content: t('conflict'),
      okText: t('reload'),
      cancelText: t('cancel'),
      width: 520,
      className: styles.modal,
      onOk: () => {
        setBase(latest);
        const next = toDraft(latest);
        setDraft(next);
        form.resetFields();
        form.setFieldsValue(next);
        setAgent(latest);
        setAccount(latest.accountBinding);
        setConflict(undefined);
        setUnknown(false);
        setFailure(undefined);
      },
    });
  const readResult = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (base) {
        const latest = await profileApi[kind].detail(base.id);
        if (!mounted.current) return;
        if (String(latest.version) !== String(base.version)) {
          if (submitted && matchesInput(latest, submitted))
            await finish(latest.id);
          else setConflict(latest);
        } else setFailure(t('resultUnconfirmed'));
      } else {
        const page = await profileApi[kind].list({
          pageNum: 1,
          pageSize: 100,
          keyword: draft.name.trim(),
        });
        if (mounted.current) setResults(page.records);
      }
    } catch (error) {
      if (mounted.current) setFailure(errorMessage(error, t('loadFailed')));
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const save = async () => {
    if (inFlight.current || locked) return;
    const input = toInput(
      draft,
      configuration &&
        (!base ||
          (
            [
              'commissionRate',
              'agentId',
              'agentCommissionShareRate',
              'agentProfitShareRate',
            ] as const
          ).some((key) => draft[key] !== initial[key])),
      binding && (!base || draft.userId !== initial.userId),
      kind === 'salesperson' &&
        basicEdit &&
        permissions.salaryWrite &&
        draft.baseSalary !== initial.baseSalary,
    );
    let sent: Partial<Team.Input> = input;
    if (operation === 'commission')
      sent = { commissionRate: draft.commissionRate };
    if (operation === 'binding')
      sent = { accountBinding: { userId: draft.userId } };
    setSubmitted(sent);
    setFailure(undefined);
    setResults(undefined);
    inFlight.current = true;
    setBusy(true);
    try {
      const api = profileApi[kind];
      const result = !base
        ? await api.create(input)
        : operation === 'commission'
          ? await updateCommission({
              id: base.id,
              version: base.version,
              commissionRate: draft.commissionRate,
            })
          : operation === 'binding'
            ? await api.bind({
                id: base.id,
                version: base.version,
                accountBinding: { userId: draft.userId },
              })
            : await api.update({
                ...input,
                id: base.id,
                version: base.version,
              });
      await finish(result.id);
    } catch (error) {
      if (!mounted.current) return;
      setFailure(errorMessage(error, t('saveFailed')));
      if (uncertainWrite(error)) setUnknown(true);
      else if (base) {
        try {
          const latest = await profileApi[kind].detail(base.id);
          if (
            mounted.current &&
            String(latest.version) !== String(base.version)
          )
            setConflict(latest);
        } catch {
          /* Keep the original draft and server error if comparison cannot load. */
        }
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const updateDraft = (next: Draft) => {
    form.setFieldsValue(next);
    setDraft(next);
  };
  const setSelectedAgent = (agent?: Team.Agent) => {
    updateDraft(changeAgent(draft, agent?.id ?? null));
    setAgent(
      agent
        ? {
            agentId: agent.id,
            agentName: agent.name,
            agentStatus: agent.status,
          }
        : {},
    );
    setPicker(undefined);
  };
  const rateField = (
    name:
      | 'commissionRate'
      | 'agentCommissionShareRate'
      | 'agentProfitShareRate',
    hint: string,
    editable: boolean,
  ) => (
    <Form.Item
      name={name}
      label={t(name)}
      required={editable}
      extra={hint}
      rules={
        editable
          ? [
              {
                validator: async (_, value) => {
                  if (!validRate(value)) throw new Error(t('rateInvalid'));
                },
              },
            ]
          : []
      }
    >
      <Input
        inputMode="decimal"
        suffix="%"
        autoComplete="off"
        readOnly={!editable}
      />
    </Form.Item>
  );
  return (
    <TeamPage
      kind={kind}
      mode={base ? 'edit' : 'create'}
      onList={() => leave(onList ?? onBack)}
      actions={
        <Button disabled={busy} onClick={() => leave()}>
          {t('back')}
        </Button>
      }
    >
      <Form
        form={form}
        initialValues={initial}
        layout="vertical"
        className={styles.form}
        disabled={locked}
        scrollToFirstError={{ focus: true }}
        onValuesChange={(_, values) => setDraft({ ...draft, ...values })}
        onFinish={save}
        onFinishFailed={() => setFailure(t('validationFailed'))}
      >
        <div className={styles.formPanels}>
          {failure && (
            <Alert role="alert" type="error" title={failure} showIcon />
          )}
          {unknown && (
            <Alert
              role="alert"
              type="warning"
              title={t('unknown')}
              action={
                <Button disabled={busy} onClick={() => void readResult()}>
                  {t('checkResult')}
                </Button>
              }
              showIcon
            />
          )}
          {conflict && (
            <Alert
              role="alert"
              type="warning"
              title={t('conflict')}
              description={
                <ProfileDiff
                  kind={kind}
                  before={base ?? conflict}
                  after={conflict}
                />
              }
              action={
                <Button disabled={busy} onClick={() => reload(conflict)}>
                  {t('reload')}
                </Button>
              }
            />
          )}
          <Panel title={t('basic')} hint={t('basicEditHint')}>
            <div className={`${styles.padded} ${styles.formGrid}`}>
              <Form.Item
                name="name"
                label={t(`${kind}.name`)}
                extra={t('nameHint')}
                rules={
                  basicEdit
                    ? [
                        {
                          validator: async (_, value) => {
                            if (
                              !value?.trim() ||
                              Array.from(value.trim()).length > 128
                            )
                              throw new Error(t('nameInvalid'));
                          },
                        },
                      ]
                    : []
                }
                required={basicEdit}
              >
                <Input
                  readOnly={!basicEdit}
                  count={{
                    max: 128,
                    strategy: (value) => Array.from(value).length,
                  }}
                />
              </Form.Item>
              <Form.Item
                name="phone"
                label={t('phone')}
                extra={t('phoneHint')}
                rules={[
                  {
                    validator: async (_, value) => {
                      if (Array.from(value ?? '').length > 64)
                        throw new Error(t('phoneInvalid'));
                    },
                  },
                ]}
              >
                <Input type="tel" readOnly={!basicEdit} />
              </Form.Item>
              <Form.Item
                name="remark"
                label={t('remark')}
                extra={t('remarkHint')}
                className="col-span-full"
                rules={[
                  {
                    validator: async (_, value) => {
                      if (Array.from(value ?? '').length > 1000)
                        throw new Error(t('remarkInvalid'));
                    },
                  },
                ]}
              >
                <Input.TextArea
                  rows={3}
                  readOnly={!basicEdit}
                  count={{
                    max: 1000,
                    strategy: (value) => Array.from(value).length,
                  }}
                />
              </Form.Item>
            </div>
          </Panel>
          {kind === 'salesperson' && (
            <>
              <Panel
                title={t('ownCommission')}
                hint={t(
                  showSalary
                    ? 'commissionSalaryEditHint'
                    : 'commissionEditHint',
                )}
              >
                <div className={`${styles.padded} ${styles.formGrid}`}>
                  {showRates && (
                    <>
                      <Form.Item label={t('basis')}>
                        <div className={styles.staticField}>
                          <span>{t('profit')}</span>
                          <small>{t('fixed')}</small>
                        </div>
                      </Form.Item>
                      {rateField(
                        'commissionRate',
                        t('commissionFieldHint'),
                        configuration,
                      )}
                    </>
                  )}
                  {showSalary && (
                    <Form.Item
                      name="baseSalary"
                      label={t('baseSalary')}
                      extra={t('salaryEmptyHint')}
                      className={showRates ? 'col-span-full' : ''}
                      rules={
                        permissions.salaryWrite
                          ? [
                              {
                                validator: async (_, value: string) => {
                                  const text = String(value ?? '').trim();
                                  if (
                                    text !== '' &&
                                    !/^\d{1,14}(\.\d{1,2})?$/.test(text)
                                  )
                                    throw new Error(t('salaryInvalid'));
                                },
                              },
                            ]
                          : []
                      }
                    >
                      <Input
                        inputMode="decimal"
                        prefix="CNY"
                        autoComplete="off"
                        readOnly={!permissions.salaryWrite}
                        placeholder={t('salaryUnconfigured')}
                      />
                    </Form.Item>
                  )}
                  {!showRates && !showSalary && (
                    <p className="col-span-full">
                      {t(base ? 'noRates' : 'defaultRates')}
                    </p>
                  )}
                </div>
              </Panel>
              {operation !== 'commission' && (
                <Panel title={t('allocation')} hint={t('allocationHint')}>
                  <div className={`${styles.padded} grid gap-5`}>
                    <Form.Item label={t('agent')} extra={t('agentHint')}>
                      <fieldset
                        className={styles.selection}
                        aria-label={t('agent')}
                      >
                        <AgentLabel profile={selectedAgent} />
                        <div className="flex gap-2">
                          {relationEdit && permissions.agents && (
                            <Button
                              type="link"
                              aria-haspopup="dialog"
                              ref={agentTrigger}
                              onClick={() => setPicker('agent')}
                            >
                              {t('chooseAgent')}
                            </Button>
                          )}
                          {relationEdit && draft.agentId && (
                            <Button
                              type="link"
                              danger
                              aria-label={t('unlinkAgent')}
                              onClick={() => setSelectedAgent()}
                            >
                              {t('unlink')}
                            </Button>
                          )}
                          {!relationEdit && (
                            <span className={styles.muted}>
                              {t('readOnly')}
                            </span>
                          )}
                        </div>
                      </fieldset>
                    </Form.Item>
                    {initial.agentId && initial.agentId !== draft.agentId && (
                      <div className={styles.changeNote} role="status">
                        <strong>
                          {t(
                            draft.agentId
                              ? 'changeAgentTitle'
                              : 'clearAgentTitle',
                          )}
                        </strong>
                        <p>
                          {t('previousAgent')}：
                          <AgentLabel profile={base ?? {}} />
                          {permissions.ratesRead && (
                            <>
                              ；{t('share')}{' '}
                              <Rate value={base?.agentCommissionShareRate} /> /{' '}
                              {t('profitShare')}{' '}
                              <Rate value={base?.agentProfitShareRate} />
                            </>
                          )}
                        </p>
                        <p>
                          {draft.agentId && (
                            <>
                              {t('newAgent')}：
                              <AgentLabel profile={selectedAgent} />。{' '}
                            </>
                          )}
                          {t(draft.agentId ? 'changedAgent' : 'clearedAgent')}
                        </p>
                      </div>
                    )}
                    {showRates ? (
                      <div
                        className={`${styles.allocation} ${styles.formGrid}`}
                      >
                        {draft.agentId ? (
                          <>
                            {rateField(
                              'agentCommissionShareRate',
                              t('shareHint'),
                              relationEdit,
                            )}
                            {rateField(
                              'agentProfitShareRate',
                              t('profitShareHint'),
                              relationEdit,
                            )}
                          </>
                        ) : (
                          (
                            [
                              'agentCommissionShareRate',
                              'agentProfitShareRate',
                            ] as const
                          ).map((name) => (
                            <Form.Item
                              key={name}
                              label={t(name)}
                              extra={t('noAgentHint')}
                            >
                              <Input disabled placeholder={t('noAgent')} />
                            </Form.Item>
                          ))
                        )}
                      </div>
                    ) : (
                      <p className={styles.muted}>
                        {t(base ? 'noRates' : 'defaultRates')}
                      </p>
                    )}
                  </div>
                </Panel>
              )}
            </>
          )}
          {permissions.binding && operation !== 'commission' && (
            <Panel title={t('accountSection')} hint={t('bindingEditHint')}>
              <div className={`${styles.padded} grid gap-3`}>
                <Form.Item label={t('account')} extra={t('accountHint')}>
                  <fieldset
                    className={styles.selection}
                    aria-label={t('account')}
                  >
                    <AccountLabel account={selectedAccount} />
                    <div className="flex gap-2">
                      {binding && (
                        <Button
                          type="link"
                          aria-haspopup="dialog"
                          ref={accountTrigger}
                          onClick={() => setPicker('account')}
                        >
                          {t('chooseAccount')}
                        </Button>
                      )}
                      {binding && draft.userId && (
                        <Button
                          type="link"
                          danger
                          aria-label={t('unlinkAccount')}
                          onClick={() => {
                            updateDraft({ ...draft, userId: null });
                            setAccount(null);
                          }}
                        >
                          {t('unlink')}
                        </Button>
                      )}
                    </div>
                  </fieldset>
                </Form.Item>
              </div>
            </Panel>
          )}
        </div>
        <footer className={styles.savebar}>
          <span role="status" className={styles.muted}>
            {t(busy ? 'saving' : dirty ? 'dirty' : 'saveHint')}
          </span>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => leave()}>
              {t('cancel')}
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={busy}
              disabled={unknown || Boolean(conflict)}
            >
              {t(busy ? 'saving' : 'save')}
            </Button>
          </div>
        </footer>
      </Form>
      <Modal
        open={Boolean(leaveTarget)}
        centered
        title={t('leave')}
        className={styles.modal}
        styles={teamModalStyles}
        width={520}
        closable={{ 'aria-label': t('close') }}
        mask={{ closable: false }}
        onCancel={() => setLeaveTarget(undefined)}
        afterOpenChange={(open) => {
          if (open) leaveCancel.current?.focus();
        }}
        footer={
          <>
            <Button ref={leaveCancel} onClick={() => setLeaveTarget(undefined)}>
              {t('cancel')}
            </Button>
            <Button
              type="primary"
              onClick={() => {
                allowNavigation();
                setLeaveTarget(undefined);
                leaveTarget?.();
              }}
            >
              {t('discard')}
            </Button>
          </>
        }
      >
        <p>{t('leaveHint')}</p>
      </Modal>
      {picker && (
        <ProfilePicker
          type={picker}
          currentId={picker === 'agent' ? draft.agentId : draft.userId}
          onClose={() => setPicker(undefined)}
          onAgent={setSelectedAgent}
          onAccount={(account) => {
            updateDraft({ ...draft, userId: account.userId });
            setAccount(account);
            setPicker(undefined);
          }}
        />
      )}
      {results && (
        <Modal
          className={styles.modal}
          open
          title={t('checkResult')}
          onCancel={() => setResults(undefined)}
          footer={
            <Button onClick={() => setResults(undefined)}>{t('close')}</Button>
          }
          centered
          styles={teamModalStyles}
        >
          <p>{t('checkCreated')}</p>
          <div className={styles.picker}>
            {results.map((item) => (
              <Button
                key={item.id}
                onClick={() => {
                  allowNavigation();
                  onOpen(item.id);
                }}
              >
                <Identity profile={item} />
              </Button>
            ))}
          </div>
          {!results.length && <QueryFeedback empty={t('resultUnconfirmed')} />}
        </Modal>
      )}
    </TeamPage>
  );
}
