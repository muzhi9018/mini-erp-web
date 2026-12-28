import { useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, Form, Input, Modal } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import teamZhBase from '@/locales/zh-CN/team';
import teamAgentZh from '@/locales/zh-CN/teamAgent';
import teamMineZh from '@/locales/zh-CN/teamMySalespeople';
import teamSalesZh from '@/locales/zh-CN/teamSalesperson';
import { updateCommission } from '@/services/team/salesperson';
import { currencySymbol } from '@/utils/money';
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
} from './shared';

const teamZh: Record<string, string> = {
  ...teamZhBase,
  ...teamAgentZh,
  ...teamMineZh,
  ...teamSalesZh,
};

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
  const t = useI18n();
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
    message.success(t('team.saved', '资料与关系已一起保存。'));
    await refresh();
    if (mounted.current) onOpen(id);
  };
  const reload = (latest: Profile) =>
    modal.confirm({
      centered: true,
      width: 416,
      maskClosable: false,
      autoFocusButton: 'cancel',
      title: t('team.leave', '放弃尚未保存的修改？'),
      content: t(
        'team.conflict',
        '档案已被修改。请核对原值与当前值；重新读取会放弃当前草稿。',
      ),
      okText: t('team.reload', '重新读取'),
      cancelText: t('team.cancel', '取消'),
      okButtonProps: { danger: true },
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
        } else
          setFailure(
            t(
              'team.resultUnconfirmed',
              '尚无法确认保存结果。请保留草稿，联系管理员核对后再操作。',
            ),
          );
      } else {
        const page = await profileApi[kind].list({
          pageNum: 1,
          pageSize: 100,
          keyword: draft.name.trim(),
        });
        if (mounted.current) setResults(page.records);
      }
    } catch (error) {
      if (mounted.current)
        setFailure(
          errorMessage(error, t('team.loadFailed', '查询失败，请重试。')),
        );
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
      setFailure(
        errorMessage(error, t('team.saveFailed', '保存失败，输入已保留。')),
      );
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
      label={t(`team.${name}`, teamZh[`team.${name}`])}
      required={editable}
      extra={hint}
      rules={
        editable
          ? [
              {
                validator: async (_, value) => {
                  if (!validRate(value))
                    throw new Error(
                      t(
                        'team.rateInvalid',
                        '请填写 0～100 的百分数，最多两位小数，不可留空。',
                      ),
                    );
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
          {t('team.back', '返回')}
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
        onFinishFailed={() =>
          setFailure(
            t('team.validationFailed', '请检查标记的字段，所有输入已保留。'),
          )
        }
      >
        <div className={styles.formPanels}>
          {failure && (
            <Alert role="alert" type="error" title={failure} showIcon />
          )}
          {unknown && (
            <Alert
              role="alert"
              type="warning"
              title={t(
                'team.unknown',
                '保存结果尚未确认，已暂停重复提交。请先查询核对结果。',
              )}
              action={
                <Button disabled={busy} onClick={() => void readResult()}>
                  {t('team.checkResult', '查询保存结果')}
                </Button>
              }
              showIcon
            />
          )}
          {conflict && (
            <Alert
              role="alert"
              type="warning"
              title={t(
                'team.conflict',
                '档案已被修改。请核对原值与当前值；重新读取会放弃当前草稿。',
              )}
              description={
                <ProfileDiff
                  kind={kind}
                  before={base ?? conflict}
                  after={conflict}
                />
              }
              action={
                <Button disabled={busy} onClick={() => reload(conflict)}>
                  {t('team.reload', '重新读取')}
                </Button>
              }
            />
          )}
          <Panel
            title={t('team.basic', '基本资料')}
            hint={t('team.basicEditHint', '档案状态由独立启停操作维护。')}
          >
            <div className={`${styles.padded} ${styles.formGrid}`}>
              <Form.Item
                name="name"
                label={t(
                  `team.${`${kind}.name`}`,
                  teamZh[`team.${`${kind}.name`}`],
                )}
                extra={t(
                  'team.nameHint',
                  '首尾空白自动移除，最多 128 个字符。',
                )}
                rules={
                  basicEdit
                    ? [
                        {
                          validator: async (_, value) => {
                            if (
                              !value?.trim() ||
                              Array.from(value.trim()).length > 128
                            )
                              throw new Error(
                                t(
                                  'team.nameInvalid',
                                  '请填写 1～128 个字符的名称。',
                                ),
                              );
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
                label={t('team.phone', '联系电话')}
                extra={t('team.phoneHint', '选填，保留区号与分隔符。')}
                rules={[
                  {
                    validator: async (_, value) => {
                      if (Array.from(value ?? '').length > 64)
                        throw new Error(
                          t('team.phoneInvalid', '联系电话最多 64 个字符。'),
                        );
                    },
                  },
                ]}
              >
                <Input type="tel" readOnly={!basicEdit} />
              </Form.Item>
              <Form.Item
                name="remark"
                label={t('team.remark', '备注')}
                extra={t(
                  'team.remarkHint',
                  '选填，最多 1000 个字符，按纯文本保存。',
                )}
                className="col-span-full"
                rules={[
                  {
                    validator: async (_, value) => {
                      if (Array.from(value ?? '').length > 1000)
                        throw new Error(
                          t('team.remarkInvalid', '备注最多 1000 个字符。'),
                        );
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
                title={t('team.ownCommission', '销售员自身提成')}
                hint={
                  showSalary
                    ? t(
                        'team.commissionSalaryEditHint',
                        '与代理分配比例分别维护；同区维护固定人民币基本工资。',
                      )
                    : t('team.commissionEditHint', '与代理分配比例分别维护。')
                }
              >
                <div className={`${styles.padded} ${styles.formGrid}`}>
                  {showRates && (
                    <>
                      <Form.Item label={t('team.basis', '提成基数')}>
                        <div className={styles.staticField}>
                          <span>{t('team.profit', '利润')}</span>
                          <small>{t('team.fixed', '固定')}</small>
                        </div>
                      </Form.Item>
                      {rateField(
                        'commissionRate',
                        t(
                          'team.commissionFieldHint',
                          '0% 表示不计提销售员提成。',
                        ),
                        configuration,
                      )}
                    </>
                  )}
                  {showSalary && (
                    <Form.Item
                      name="baseSalary"
                      label={t('team.baseSalary', '基本工资（CNY）')}
                      extra={t(
                        'team.salaryEmptyHint',
                        '留空表示未配置，0 表示明确配置为零。',
                      )}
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
                                    throw new Error(
                                      t(
                                        'team.salaryInvalid',
                                        '基本工资须为非负人民币金额，整数最多 14 位、小数最多 2 位；留空表示未配置。',
                                      ),
                                    );
                                },
                              },
                            ]
                          : []
                      }
                    >
                      <Input
                        inputMode="decimal"
                        prefix={currencySymbol('CNY')}
                        autoComplete="off"
                        readOnly={!permissions.salaryWrite}
                        placeholder={t('team.salaryUnconfigured', '未配置')}
                      />
                    </Form.Item>
                  )}
                  {!showRates && !showSalary && (
                    <p className="col-span-full">
                      {base
                        ? t(
                            'team.noRates',
                            '当前权限不可查看提成比例，已有配置将保持不变。',
                          )
                        : t(
                            'team.defaultRates',
                            '新增销售员须有比例配置权限，并明确填写适用比例；0% 也须显式输入。',
                          )}
                    </p>
                  )}
                </div>
              </Panel>
              {operation !== 'commission' && (
                <Panel
                  title={t('team.allocation', '所属代理与分配设置')}
                  hint={t(
                    'team.allocationHint',
                    '一位销售员最多归属一位代理；两个比例的来源不同，不合并计算。',
                  )}
                >
                  <div className={`${styles.padded} grid gap-5`}>
                    <Form.Item
                      label={t('team.agent', '所属代理')}
                      extra={t(
                        'team.agentHint',
                        '仅可新关联启用代理；已有停用代理可保留。',
                      )}
                    >
                      <fieldset
                        className={styles.selection}
                        aria-label={t('team.agent', '所属代理')}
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
                              {t('team.chooseAgent', '选择代理')}
                            </Button>
                          )}
                          {relationEdit && draft.agentId && (
                            <Button
                              type="link"
                              danger
                              aria-label={t('team.unlinkAgent', '解除所属代理')}
                              onClick={() => setSelectedAgent()}
                            >
                              {t('team.unlink', '解除')}
                            </Button>
                          )}
                          {!relationEdit && (
                            <span className={styles.muted}>
                              {t('team.readOnly', '只读')}
                            </span>
                          )}
                        </div>
                      </fieldset>
                    </Form.Item>
                    {initial.agentId && initial.agentId !== draft.agentId && (
                      <div className={styles.changeNote} role="status">
                        <strong>
                          {draft.agentId
                            ? t(
                                'team.changeAgentTitle',
                                '更换代理 · 保存后生效',
                              )
                            : t(
                                'team.clearAgentTitle',
                                '解除代理 · 保存后生效',
                              )}
                        </strong>
                        <p>
                          {t('team.previousAgent', '原代理')}
                          ：
                          <AgentLabel profile={base ?? {}} />
                          {permissions.ratesRead && (
                            <>
                              ；{t('team.share', '销售员提成分配')}{' '}
                              <Rate value={base?.agentCommissionShareRate} /> /{' '}
                              {t('team.profitShare', '公司利润分配')}{' '}
                              <Rate value={base?.agentProfitShareRate} />
                            </>
                          )}
                        </p>
                        <p>
                          {draft.agentId && (
                            <>
                              {t('team.newAgent', '新代理')}
                              ：
                              <AgentLabel profile={selectedAgent} />。{' '}
                            </>
                          )}
                          {draft.agentId
                            ? t(
                                'team.changedAgent',
                                '请为新代理重新填写以下两项比例。',
                              )
                            : t(
                                'team.clearedAgent',
                                '解除时同时清空两项代理分配比例。',
                              )}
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
                              t(
                                'team.shareHint',
                                '代理从本销售员提成中取得的比例。',
                              ),
                              relationEdit,
                            )}
                            {rateField(
                              'agentProfitShareRate',
                              t(
                                'team.profitShareHint',
                                '代理从本销售员对应公司利润中取得的比例。',
                              ),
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
                              label={t(`team.${name}`, teamZh[`team.${name}`])}
                              extra={t(
                                'team.noAgentHint',
                                '未关联代理，不适用。',
                              )}
                            >
                              <Input
                                disabled
                                placeholder={t('team.noAgent', '未关联代理')}
                              />
                            </Form.Item>
                          ))
                        )}
                      </div>
                    ) : (
                      <p className={styles.muted}>
                        {base
                          ? t(
                              'team.noRates',
                              '当前权限不可查看提成比例，已有配置将保持不变。',
                            )
                          : t(
                              'team.defaultRates',
                              '新增销售员须有比例配置权限，并明确填写适用比例；0% 也须显式输入。',
                            )}
                      </p>
                    )}
                  </div>
                </Panel>
              )}
            </>
          )}
          {permissions.binding && operation !== 'commission' && (
            <Panel
              title={t('team.accountSection', '账号关联')}
              hint={t(
                'team.bindingEditHint',
                '业务档案可以独立存在，不要求具有登录账号。',
              )}
            >
              <div className={`${styles.padded} grid gap-3`}>
                <Form.Item
                  label={t('team.account', '关联账号')}
                  extra={t(
                    'team.accountHint',
                    '同一账号可各绑定一份销售员和代理档案；停用档案仍占用同类绑定。',
                  )}
                >
                  <fieldset
                    className={styles.selection}
                    aria-label={t('team.account', '关联账号')}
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
                          {t('team.chooseAccount', '选择账号')}
                        </Button>
                      )}
                      {binding && draft.userId && (
                        <Button
                          type="link"
                          danger
                          aria-label={t('team.unlinkAccount', '解除关联账号')}
                          onClick={() => {
                            updateDraft({ ...draft, userId: null });
                            setAccount(null);
                          }}
                        >
                          {t('team.unlink', '解除')}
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
            {busy
              ? t('team.saving', '保存中…')
              : dirty
                ? t('team.dirty', '有尚未保存的修改')
                : t('team.saveHint', '资料与关系在保存后统一生效')}
          </span>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => leave()}>
              {t('team.cancel', '取消')}
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={busy}
              disabled={unknown || Boolean(conflict)}
            >
              {busy ? t('team.saving', '保存中…') : t('team.save', '保存档案')}
            </Button>
          </div>
        </footer>
      </Form>
      <Modal
        open={Boolean(leaveTarget)}
        centered
        title={t('team.leave', '放弃尚未保存的修改？')}
        className={styles.modal}
        styles={teamModalStyles}
        width={520}
        closable={{
          'aria-label': t('team.close', '关闭'),
        }}
        mask={{ closable: false }}
        onCancel={() => setLeaveTarget(undefined)}
        afterOpenChange={(open) => {
          if (open) leaveCancel.current?.focus();
        }}
        footer={
          <>
            <Button ref={leaveCancel} onClick={() => setLeaveTarget(undefined)}>
              {t('team.cancel', '取消')}
            </Button>
            <Button
              type="primary"
              onClick={() => {
                allowNavigation();
                setLeaveTarget(undefined);
                leaveTarget?.();
              }}
            >
              {t('team.discard', '放弃修改')}
            </Button>
          </>
        }
      >
        <p>
          {t(
            'team.leaveHint',
            '当前填写内容尚未保存。放弃后将保留最近一次保存的档案与关系。',
          )}
        </p>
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
          title={t('team.checkResult', '查询保存结果')}
          onCancel={() => setResults(undefined)}
          footer={
            <Button onClick={() => setResults(undefined)}>
              {t('team.close', '关闭')}
            </Button>
          }
          centered
          styles={teamModalStyles}
        >
          <p>
            {t(
              'team.checkCreated',
              '请核对最近新增档案的 ID、资料与变化记录，确认是否已保存。',
            )}
          </p>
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
          {!results.length && (
            <QueryFeedback
              empty={t(
                'team.resultUnconfirmed',
                '尚无法确认保存结果。请保留草稿，联系管理员核对后再操作。',
              )}
            />
          )}
        </Modal>
      )}
    </TeamPage>
  );
}
