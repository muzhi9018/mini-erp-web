import { Alert, App, Button, Form, Modal, Radio } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import {
  createCompanyAccount,
  getCompanyAccountDetail,
  listCompanyAccounts,
  updateCompanyAccount,
} from '@/services/finance/companyAccount';
import { confirmCompanyAccountOpening } from '@/services/finance/companyAccountOpening';
import { errorMessage } from '@/utils/error';
import {
  amountErrorKey,
  type FinanceTextKey,
  isUncertainError,
  isVersionConflict,
  parseAmountResult,
} from '../shared';
import { AccountFormFields } from './AccountFormFields';

type AccountValues = {
  title: string;
  accountNo: string;
  accountName: string;
  bankCode?: string;
  bankName: string;
  branchName?: string;
  purpose: Finance.AccountPurpose;
  remark?: string;
  openingBalance?: string;
  cutoffAt?: Dayjs;
  openingRemark?: string;
};

type AccountProfile = {
  title: string;
  accountNo: string;
  accountName: string;
  bankCode: string | null;
  bankName: string;
  branchName: string | null;
  purpose: Finance.AccountPurpose;
  remark: string | null;
};

type AccountField = keyof AccountProfile;
type AccountConflict = {
  field: AccountField;
  user: string | null;
  server: string | null;
};
type ConflictChoice = 'user' | 'server';

const accountFieldKeys: Record<AccountField, FinanceTextKey> = {
  title: 'companyAccountName',
  accountNo: 'accountNo',
  accountName: 'accountName',
  bankCode: 'bankCode',
  bankName: 'bankName',
  branchName: 'branchName',
  purpose: 'purpose',
  remark: 'remark',
};

const accountFields = Object.keys(accountFieldKeys) as AccountField[];

function optionalText(value?: string | null) {
  const text = (value ?? '').trim();
  return text || null;
}

function profileFromAccount(account: Finance.CompanyAccount): AccountProfile {
  return {
    title: (account.title ?? '').trim(),
    accountNo: (account.accountNo ?? '').trim(),
    accountName: (account.accountName ?? '').trim(),
    bankCode: optionalText(account.bankCode),
    bankName: (account.bankName ?? '').trim(),
    branchName: optionalText(account.branchName),
    purpose: account.purpose,
    remark: optionalText(account.remark),
  };
}

function profileFromValues(values: Partial<AccountValues>): AccountProfile {
  return {
    title: (values.title ?? '').trim(),
    accountNo: (values.accountNo ?? '').trim(),
    accountName: (values.accountName ?? '').trim(),
    bankCode: optionalText(values.bankCode),
    bankName: (values.bankName ?? '').trim(),
    branchName: optionalText(values.branchName),
    purpose: values.purpose ?? 'BOTH',
    remark: optionalText(values.remark),
  };
}

function formValuesFromProfile(
  profile: AccountProfile,
): Partial<AccountValues> {
  return {
    title: profile.title,
    accountNo: profile.accountNo,
    accountName: profile.accountName,
    bankCode: profile.bankCode ?? '',
    bankName: profile.bankName,
    branchName: profile.branchName ?? '',
    purpose: profile.purpose,
    remark: profile.remark ?? '',
  };
}

export default function AccountFormModal({
  account,
  canCreate,
  canUpdate,
  canOpening,
  canBalance,
  onClose,
  onSaved,
}: {
  account?: Finance.CompanyAccount;
  canCreate: boolean;
  canUpdate: boolean;
  canOpening: boolean;
  canBalance: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [form] = Form.useForm<AccountValues>();
  const editing = Boolean(account);
  const [version, setVersion] = useState<Finance.Version | undefined>(
    account?.version,
  );
  const [created, setCreated] = useState<Finance.CompanyAccount>();
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [latest, setLatest] = useState<Finance.CompanyAccount>();
  const [conflicts, setConflicts] = useState<AccountConflict[]>([]);
  const [choices, setChoices] = useState<
    Partial<Record<AccountField, ConflictChoice>>
  >({});
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const originalProfile = useRef(
    account ? profileFromAccount(account) : undefined,
  );
  const showOpening = !editing && canOpening;
  const initialValues: Partial<AccountValues> = account
    ? {
        title: account.title,
        accountNo: account.accountNo,
        accountName: account.accountName,
        bankCode: account.bankCode ?? '',
        bankName: account.bankName,
        branchName: account.branchName ?? '',
        purpose: account.purpose,
        remark: account.remark ?? '',
      }
    : {
        purpose: 'BOTH',
        openingBalance: '0',
        cutoffAt: dayjs().subtract(1, 'minute'),
      };

  const profile = (values: AccountValues) => ({
    title: values.title.trim(),
    accountNo: values.accountNo.trim(),
    accountName: values.accountName.trim(),
    bankCode: values.bankCode?.trim() || null,
    bankName: values.bankName.trim(),
    branchName: values.branchName?.trim() || null,
    currency: 'CNY' as const,
    purpose: values.purpose,
    remark: values.remark?.trim() || null,
  });

  const confirmOpening = async (
    accountId: Finance.Id,
    values: AccountValues,
    openingBalance: number,
  ) => {
    await confirmCompanyAccountOpening({
      accountId,
      cutoffAt: (values.cutoffAt as Dayjs).toISOString(),
      openingBalance,
      remark: values.openingRemark?.trim() || null,
    });
  };

  const refreshAfterChange = (_accountId?: Finance.Id) => {
    onSaved();
  };

  const submit = async () => {
    if (inFlight.current || submitting || uncertain || conflict) return;
    if (conflicts.some((item) => !choices[item.field])) {
      setError(
        t(
          'finance.accountConflictChoiceRequired',
          '请先选择所有冲突字段的最终值。',
        ),
      );
      return;
    }
    let values: AccountValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    let openingBalance: number | undefined;
    if (showOpening || created) {
      const parsed = parseAmountResult(values.openingBalance ?? '', {
        allowZero: true,
      });
      if (parsed.value === undefined) {
        setError(
          t(
            `finance.${amountErrorKey(parsed.reason, 'amountNonNegative')}`,
            (financeZh as Record<string, string>)[
              amountErrorKey(parsed.reason, 'amountNonNegative')
            ],
          ),
        );
        return;
      }
      openingBalance = parsed.value;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      if (created) {
        // 账户已经创建成功，这里只重试启账，禁止重复创建账户。
        await confirmOpening(created.id, values, openingBalance as number);
        message.success(t('finance.accountOpened', '公司账户已启账。'));
        allowNavigation();
        refreshAfterChange(created.id);
        onClose();
        return;
      }
      if (account) {
        await updateCompanyAccount({
          id: account.id,
          version: version as Finance.Version,
          ...profile(values),
        });
        message.success(t('finance.accountSaved', '公司账户资料已保存。'));
        allowNavigation();
        refreshAfterChange(account.id);
        onClose();
        return;
      }
      const saved = await createCompanyAccount(profile(values));
      setCreated(saved);
      refreshAfterChange(saved.id);
      if (!canOpening) {
        message.success(t('finance.accountCreated', '账户已创建。'));
        allowNavigation();
        onClose();
        return;
      }
      try {
        await confirmOpening(saved.id, values, openingBalance as number);
        message.success(t('finance.accountOpened', '公司账户已启账。'));
        allowNavigation();
        refreshAfterChange(saved.id);
        onClose();
      } catch (cause) {
        // 资料已保存，仅启账失败：保留已创建账户与表单，提示用户继续启账。
        setCreated(saved);
        setError(
          `${t('finance.accountCreatedOpeningFailed', '账户已创建，但启账确认失败：')} ${errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。'))}`,
        );
      }
    } catch (cause) {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
      const versionConflict = isVersionConflict(cause);
      setConflict(versionConflict);
      if (versionConflict) {
        setLatest(undefined);
        setConflicts([]);
        setChoices({});
      }
      if (!account && !created && isUncertainError(cause)) setUncertain(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const reloadLatest = async () => {
    if (!account) return;
    try {
      const serverAccount = await getCompanyAccountDetail(account.id);
      const base = originalProfile.current;
      if (!base) return;
      const current = profileFromValues(form.getFieldsValue());
      const server = profileFromAccount(serverAccount);
      const nextConflicts: AccountConflict[] = [];
      const merged: AccountProfile = { ...current };
      for (const field of accountFields) {
        const userChanged = current[field] !== base[field];
        const serverChanged = server[field] !== base[field];
        let value = current[field];
        if (!userChanged) {
          value = server[field];
        } else if (serverChanged && current[field] !== server[field]) {
          nextConflicts.push({
            field,
            user: current[field],
            server: server[field],
          });
        }
        (merged as unknown as Record<string, string | null>)[field] = value;
      }
      setVersion(serverAccount.version);
      setLatest(serverAccount);
      setConflict(false);
      setConflicts(nextConflicts);
      setChoices({});
      form.setFieldsValue(formValuesFromProfile(merged));
      setError(undefined);
      setDirty(true);
    } catch (cause) {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
    }
  };

  const chooseConflict = (
    conflict: AccountConflict,
    choice: ConflictChoice,
  ) => {
    setChoices((current) => ({ ...current, [conflict.field]: choice }));
    form.setFieldValue(
      conflict.field,
      choice === 'user' ? conflict.user : conflict.server,
    );
    setDirty(true);
    setError(undefined);
  };

  const conflictValueText = (field: AccountField, value: string | null) => {
    if (value == null || value === '') return '—';
    if (field === 'purpose') {
      return value === 'RECEIPT'
        ? t('finance.purposeReceipt', '仅收款')
        : value === 'PAYMENT'
          ? t('finance.purposePayment', '仅付款')
          : t('finance.purposeBoth', '收支两用');
    }
    return value;
  };

  const verifyCreate = async () => {
    const values = form.getFieldsValue();
    try {
      const page = await listCompanyAccounts({
        pageNum: 1,
        pageSize: 10,
        title: values.title?.trim() || undefined,
        accountNo: values.accountNo?.trim() || undefined,
      });
      const existing = page.records.find(
        (item) =>
          item.title === values.title?.trim() &&
          item.accountNo === values.accountNo?.trim() &&
          item.accountName === values.accountName?.trim() &&
          item.bankName === values.bankName?.trim(),
      );
      setUncertain(false);
      if (existing) {
        if (existing.opened) {
          message.success(t('finance.accountOpened', '公司账户已启账。'));
          allowNavigation();
          refreshAfterChange(existing.id);
          onClose();
          return;
        }
        setCreated(existing);
        message.info(
          t('finance.createVerified', '已核对到原账户创建结果，无需重复创建。'),
        );
        refreshAfterChange(existing.id);
      } else {
        message.info(
          t(
            'finance.createNotCreatedVerified',
            '已核对，未发现原创建结果，可继续创建。',
          ),
        );
      }
    } catch (cause) {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
    }
  };

  useRestoreFocus();
  const { allowNavigation, close } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );

  return (
    <Modal
      open
      width={720}
      title={
        account
          ? t('finance.companyAccountEdit', '编辑公司账户')
          : created
            ? t('finance.confirmOpeningForAccount', '确认账户期初')
            : t('finance.companyAccountNew', '新增公司账户')
      }
      onCancel={close}
      onOk={() => void submit()}
      okText={
        created
          ? t('finance.confirmOpening', '确认期初')
          : account
            ? t('finance.save', '保存')
            : canOpening
              ? t('finance.createAndOpen', '创建并确认启账')
              : t('finance.create', '创建账户')
      }
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={submitting}
      okButtonProps={{
        disabled:
          uncertain ||
          conflict ||
          conflicts.some((item) => !choices[item.field]) ||
          (!account && !canCreate) ||
          (Boolean(account) && !canUpdate),
      }}
      cancelButtonProps={{ disabled: submitting }}
      styles={{
        body: { maxHeight: 'calc(100dvh - 180px)', overflowY: 'auto' },
      }}
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'finance.companyAccountFormHint',
            '修改公司账户资料不会覆盖已保存的历史资金流水快照。',
          )}
        </div>
        {account?.opened && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {t(
              'finance.confirmedOpeningBalanceHint',
              '已确认的期初余额不能直接修改，请通过期初调整处理。',
            )}
          </div>
        )}
        {created && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.accountCreatedOpeningFailed',
              '账户已创建，但启账确认失败：',
            )}
            description={t(
              'finance.accountCreatedOpeningHint',
              '账户资料已保存。请在当前弹窗核对并继续确认期初，或稍后在列表中点击“确认期初”；无需也不应重复创建账户。',
            )}
          />
        )}
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.createResultUncertain',
              '提交结果不确定，请先刷新列表核对账户是否已创建，避免重复创建。',
            )}
            action={
              <Button onClick={() => void verifyCreate()}>
                {t('finance.verifyOriginalResult', '核对原结果')}
              </Button>
            }
          />
        )}
        {latest && (
          <Alert
            showIcon
            type="info"
            title={t(
              'finance.latestVersionLoaded',
              '已读取最新资料 {version}；未修改字段已采用服务器最新值，请核对后手动保存。',
              { version: `V${latest.version}` },
            )}
            description={`${latest.title} · ${latest.accountNo} · ${latest.accountName} · ${latest.bankName}`}
          />
        )}
        {conflict && account && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.accountConflictDetected',
              '账户资料已被其他人员修改，请重新读取最新资料并解决字段冲突后再保存。',
            )}
            action={
              <Button size="small" onClick={() => void reloadLatest()}>
                {t('finance.reloadLatest', '重新读取最新资料')}
              </Button>
            }
          />
        )}
        {conflicts.length > 0 && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.accountConflictFieldsTitle',
              '以下字段双方修改结果不同，请选择最终采用的值',
            )}
            description={
              <div className={styles.fields}>
                {conflicts.map((item) => (
                  <div key={item.field} className="col-span-2 grid gap-1">
                    <strong>
                      {t(
                        `finance.${accountFieldKeys[item.field]}`,
                        (financeZh as Record<string, string>)[
                          accountFieldKeys[item.field]
                        ],
                      )}
                    </strong>
                    <Radio.Group
                      value={choices[item.field]}
                      onChange={(event) =>
                        chooseConflict(
                          item,
                          event.target.value as ConflictChoice,
                        )
                      }
                      options={[
                        {
                          value: 'user',
                          label: `${t('finance.keepMyValue', '保留我的修改')}: ${conflictValueText(
                            item.field,
                            item.user,
                          )}`,
                        },
                        {
                          value: 'server',
                          label: `${t('finance.useServerValue', '采用服务器最新值')}: ${conflictValueText(
                            item.field,
                            item.server,
                          )}`,
                        },
                      ]}
                    />
                  </div>
                ))}
              </div>
            }
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <Form
          form={form}
          layout="vertical"
          initialValues={initialValues}
          disabled={submitting || uncertain}
          onValuesChange={(changedValues) => {
            setDirty(true);
            if (conflicts.length > 0) {
              setChoices((current) => {
                const next = { ...current };
                let changed = false;
                for (const field of Object.keys(changedValues)) {
                  const conflictField = field as AccountField;
                  if (next[conflictField]) {
                    delete next[conflictField];
                    changed = true;
                  }
                }
                return changed ? next : current;
              });
            }
          }}
          className={styles.fields}
        >
          <AccountFormFields
            created={Boolean(created)}
            showOpening={showOpening}
            account={account}
            canBalance={canBalance}
          />
        </Form>
      </div>
    </Modal>
  );
}
