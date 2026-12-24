import { Alert, App, Button, Form, Modal, Radio } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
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
  useFinanceText,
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
  const f = useFinanceText();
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
      setError(f('accountConflictChoiceRequired'));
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
        setError(f(amountErrorKey(parsed.reason, 'amountNonNegative')));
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
        message.success(f('accountOpened'));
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
        message.success(f('accountSaved'));
        allowNavigation();
        refreshAfterChange(account.id);
        onClose();
        return;
      }
      const saved = await createCompanyAccount(profile(values));
      setCreated(saved);
      refreshAfterChange(saved.id);
      if (!canOpening) {
        message.success(f('accountCreated'));
        allowNavigation();
        onClose();
        return;
      }
      try {
        await confirmOpening(saved.id, values, openingBalance as number);
        message.success(f('accountOpened'));
        allowNavigation();
        refreshAfterChange(saved.id);
        onClose();
      } catch (cause) {
        // 资料已保存，仅启账失败：保留已创建账户与表单，提示用户继续启账。
        setCreated(saved);
        setError(
          `${f('accountCreatedOpeningFailed')} ${errorMessage(cause, f('actionFailed'))}`,
        );
      }
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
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
      setError(errorMessage(cause, f('actionFailed')));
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
      return f(
        value === 'RECEIPT'
          ? 'purposeReceipt'
          : value === 'PAYMENT'
            ? 'purposePayment'
            : 'purposeBoth',
      );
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
          message.success(f('accountOpened'));
          allowNavigation();
          refreshAfterChange(existing.id);
          onClose();
          return;
        }
        setCreated(existing);
        message.info(f('createVerified'));
        refreshAfterChange(existing.id);
      } else {
        message.info(f('createNotCreatedVerified'));
      }
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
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
          ? f('companyAccountEdit')
          : created
            ? f('confirmOpeningForAccount')
            : f('companyAccountNew')
      }
      onCancel={close}
      onOk={() => void submit()}
      okText={
        created
          ? f('confirmOpening')
          : account
            ? f('save')
            : canOpening
              ? f('createAndOpen')
              : f('create')
      }
      cancelText={f('cancel')}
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
          {f('companyAccountFormHint')}
        </div>
        {account?.opened && (
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {f('confirmedOpeningBalanceHint')}
          </div>
        )}
        {created && (
          <Alert
            showIcon
            type="warning"
            title={f('accountCreatedOpeningFailed')}
            description={f('accountCreatedOpeningHint')}
          />
        )}
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('createResultUncertain')}
            action={
              <Button onClick={() => void verifyCreate()}>
                {f('verifyOriginalResult')}
              </Button>
            }
          />
        )}
        {latest && (
          <Alert
            showIcon
            type="info"
            title={f('latestVersionLoaded', { version: `V${latest.version}` })}
            description={`${latest.title} · ${latest.accountNo} · ${latest.accountName} · ${latest.bankName}`}
          />
        )}
        {conflict && account && (
          <Alert
            showIcon
            type="warning"
            title={f('accountConflictDetected')}
            action={
              <Button size="small" onClick={() => void reloadLatest()}>
                {f('reloadLatest')}
              </Button>
            }
          />
        )}
        {conflicts.length > 0 && (
          <Alert
            showIcon
            type="warning"
            title={f('accountConflictFieldsTitle')}
            description={
              <div className={styles.fields}>
                {conflicts.map((item) => (
                  <div key={item.field} className="col-span-2 grid gap-1">
                    <strong>{f(accountFieldKeys[item.field])}</strong>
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
                          label: `${f('keepMyValue')}: ${conflictValueText(
                            item.field,
                            item.user,
                          )}`,
                        },
                        {
                          value: 'server',
                          label: `${f('useServerValue')}: ${conflictValueText(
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
