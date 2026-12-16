import {
  Alert,
  App,
  Button,
  DatePicker,
  Form,
  Input,
  Modal,
  Radio,
  Select,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { errorMessage } from '@/pages/sales-manager/shared/ui';
import {
  createCompanyAccount,
  getCompanyAccountDetail,
  listCompanyAccounts,
  updateCompanyAccount,
} from '@/services/finance/companyAccount';
import { confirmCompanyAccountOpening } from '@/services/finance/companyAccountOpening';
import { useFinanceRefresh } from '../refresh';
import {
  amountErrorKey,
  cny,
  type FinanceTextKey,
  isUncertainError,
  isVersionConflict,
  parseAmountResult,
  useFinanceText,
} from '../shared';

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
  const { message, modal } = App.useApp();
  const refresh = useFinanceRefresh();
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
  const allowNavigation = useUnsavedChanges(
    dirty || submitting || uncertain,
    undefined,
    submitting,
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
    refresh(['account']);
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

  const close = () => {
    if (submitting) return;
    const leave = () => {
      allowNavigation();
      onClose();
    };
    if (dirty || uncertain)
      modal.confirm({
        title: f('discardDraft'),
        content: f('discardDraftHint'),
        okText: f('confirm'),
        cancelText: f('cancel'),
        onOk: leave,
      });
    else leave();
  };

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
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            loading={submitting}
            disabled={
              uncertain ||
              conflict ||
              conflicts.some((item) => !choices[item.field]) ||
              (!account && !canCreate) ||
              (Boolean(account) && !canUpdate)
            }
            onClick={() => void submit()}
          >
            {created
              ? f('confirmOpening')
              : account
                ? f('save')
                : canOpening
                  ? f('createAndOpen')
                  : f('create')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="info" title={f('companyAccountFormHint')} />
        {account?.opened && (
          <Alert
            showIcon
            type="info"
            title={f('confirmedOpeningBalanceHint')}
          />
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
          <Form.Item
            label={f('companyAccountName')}
            name="title"
            rules={[
              { required: true, message: f('required') },
              { max: 128, message: f('tooLong') },
            ]}
          >
            <Input maxLength={128} disabled={Boolean(created)} />
          </Form.Item>
          <Form.Item
            label={f('accountNo')}
            name="accountNo"
            rules={[
              { required: true, message: f('required') },
              { max: 64, message: f('tooLong') },
            ]}
          >
            <Input
              maxLength={64}
              className="font-mono"
              disabled={Boolean(created)}
            />
          </Form.Item>
          <Form.Item
            label={f('accountName')}
            name="accountName"
            rules={[
              { required: true, message: f('required') },
              { max: 128, message: f('tooLong') },
            ]}
          >
            <Input maxLength={128} disabled={Boolean(created)} />
          </Form.Item>
          <Form.Item label={f('currency')}>
            <Input value="CNY" disabled />
          </Form.Item>
          <Form.Item
            label={f('bankName')}
            name="bankName"
            rules={[
              { required: true, message: f('required') },
              { max: 128, message: f('tooLong') },
            ]}
          >
            <Input maxLength={128} disabled={Boolean(created)} />
          </Form.Item>
          <Form.Item
            label={f('bankCode')}
            name="bankCode"
            rules={[{ max: 32, message: f('tooLong') }]}
          >
            <Input
              maxLength={32}
              className="font-mono"
              disabled={Boolean(created)}
            />
          </Form.Item>
          <Form.Item
            label={f('branchName')}
            name="branchName"
            rules={[{ max: 128, message: f('tooLong') }]}
          >
            <Input maxLength={128} disabled={Boolean(created)} />
          </Form.Item>
          <Form.Item
            label={f('purpose')}
            name="purpose"
            rules={[{ required: true, message: f('required') }]}
          >
            <Select
              disabled={Boolean(created)}
              options={[
                { value: 'RECEIPT', label: f('purposeReceipt') },
                { value: 'PAYMENT', label: f('purposePayment') },
                { value: 'BOTH', label: f('purposeBoth') },
              ]}
            />
          </Form.Item>
          <Form.Item
            className="col-span-2"
            label={f('remark')}
            name="remark"
            rules={[{ max: 1024, message: f('tooLong') }]}
          >
            <Input.TextArea
              rows={2}
              maxLength={1024}
              disabled={Boolean(created)}
            />
          </Form.Item>
          {showOpening && (
            <>
              <Form.Item
                label={f('openingBalance')}
                name="openingBalance"
                rules={[
                  { required: true, message: f('required') },
                  {
                    validator: (_, value?: string) => {
                      const parsed = parseAmountResult(value ?? '', {
                        allowZero: true,
                      });
                      return parsed.value === undefined
                        ? Promise.reject(
                            new Error(
                              f(
                                amountErrorKey(
                                  parsed.reason,
                                  'amountNonNegative',
                                ),
                              ),
                            ),
                          )
                        : Promise.resolve();
                    },
                  },
                ]}
              >
                <Input inputMode="decimal" prefix="¥" />
              </Form.Item>
              <Form.Item
                label={f('cutoffAt')}
                name="cutoffAt"
                rules={[
                  { required: true, message: f('required') },
                  {
                    validator: (_, value?: Dayjs) =>
                      value?.isAfter(dayjs())
                        ? Promise.reject(new Error(f('cutoffFuture')))
                        : Promise.resolve(),
                  },
                ]}
              >
                <DatePicker showTime className="w-full" />
              </Form.Item>
              <Form.Item
                className="col-span-2"
                label={f('openingRemark')}
                name="openingRemark"
                rules={[{ max: 1024, message: f('tooLong') }]}
              >
                <Input.TextArea rows={2} maxLength={1024} />
              </Form.Item>
            </>
          )}
          {account?.opened && canBalance && (
            <Form.Item label={f('confirmedOpeningBalance')}>
              <Input
                value={cny(account.openingBalance)}
                readOnly
                aria-label={f('confirmedOpeningBalance')}
              />
            </Form.Item>
          )}
        </Form>
      </div>
    </Modal>
  );
}
