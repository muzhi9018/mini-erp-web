import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { errorMessage, QueryStatus } from '@/pages/sales-manager/shared/ui';
import { getCompanyAccountDetail } from '@/services/finance/companyAccount';
import {
  adjustCompanyAccountOpening,
  confirmCompanyAccountOpening,
} from '@/services/finance/companyAccountOpening';
import {
  listAllCompanyAccountReconciliations,
  previewCompanyAccountReconciliation,
  saveCompanyAccountReconciliation,
} from '@/services/finance/companyAccountReconciliation';
import { listFundTransactions } from '@/services/finance/fundTransaction';
import {
  amountErrorKey,
  cny,
  type IdempotentSubmission,
  isUncertainError,
  nextSubmissionSafely,
  parseAmount,
  parseAmountResult,
  toCents,
  useFinanceText,
} from '../shared';
import VoucherUpload, { uploadedIds, uploadsReady } from '../VoucherUpload';

const purposeKeys = {
  RECEIPT: 'purposeReceipt',
  PAYMENT: 'purposePayment',
  BOTH: 'purposeBoth',
} as const;

export function ConfirmOpeningModal({
  account,
  onClose,
  onSaved,
}: {
  account: Finance.CompanyAccount;
  onClose: () => void;
  onSaved: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const [form] = Form.useForm<{
    openingBalance: string;
    cutoffAt: Dayjs;
    remark?: string;
  }>();
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const allowNavigation = useUnsavedChanges(
    dirty || submitting || uncertain,
    undefined,
    submitting,
  );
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
  const submit = async () => {
    if (inFlight.current || submitting) return;
    let values: {
      openingBalance: string;
      cutoffAt: Dayjs;
      remark?: string;
    };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedOpening = parseAmountResult(values.openingBalance, {
      allowZero: true,
    });
    if (parsedOpening.value === undefined) {
      setError(f(amountErrorKey(parsedOpening.reason, 'amountNonNegative')));
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      await confirmCompanyAccountOpening({
        accountId: account.id,
        cutoffAt: values.cutoffAt.toISOString(),
        openingBalance: parsedOpening.value,
        remark: values.remark?.trim() || null,
      });
      message.success(f('accountOpened'));
      allowNavigation();
      onSaved();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
      if (isUncertainError(cause)) setUncertain(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  const verifyOpening = async () => {
    try {
      const latest = await getCompanyAccountDetail(account.id);
      if (latest.opened) {
        message.success(f('accountOpened'));
        setUncertain(false);
        allowNavigation();
        onSaved();
        onClose();
      } else {
        setUncertain(false);
        message.info(f('openingNotApplied'));
      }
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
    }
  };
  return (
    <Modal
      open
      width={560}
      title={f('confirmOpeningForAccount')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            loading={submitting}
            disabled={uncertain}
            onClick={() => void submit()}
          >
            {f('confirmOpening')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="info" title={f('confirmOpeningReviewHint')} />
        <Descriptions
          bordered
          size="small"
          column={{ xs: 1, md: 2 }}
          items={[
            {
              key: 'title',
              label: f('companyAccountName'),
              children: account.title,
            },
            {
              key: 'accountNo',
              label: f('accountNo'),
              children: <span className="font-mono">{account.accountNo}</span>,
            },
            {
              key: 'accountName',
              label: f('accountName'),
              children: account.accountName,
            },
            {
              key: 'bank',
              label: f('bankName'),
              children: `${account.bankName}${
                account.branchName ? ` · ${account.branchName}` : ''
              }`,
            },
            {
              key: 'purpose',
              label: f('purpose'),
              children: f(purposeKeys[account.purpose] ?? 'purposeBoth'),
            },
            {
              key: 'status',
              label: f('status'),
              children: f(
                account.status === 'ENABLED' ? 'enabled' : 'disabled',
              ),
            },
            {
              key: 'currency',
              label: f('currency'),
              children: 'CNY',
            },
            {
              key: 'opened',
              label: f('opened'),
              children: f('notOpened'),
            },
          ]}
        />
        <Alert showIcon type="info" title={f('openingZeroHint')} />
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('confirmOpeningUncertain')}
            action={
              <Button onClick={() => void verifyOpening()}>
                {f('verifyOriginalResult')}
              </Button>
            }
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <Form
          form={form}
          layout="vertical"
          className={styles.fields}
          disabled={submitting || uncertain}
          initialValues={{
            openingBalance: '0',
            cutoffAt: dayjs().subtract(1, 'minute'),
          }}
          onValuesChange={() => setDirty(true)}
        >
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
                          f(amountErrorKey(parsed.reason, 'amountNonNegative')),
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
            name="remark"
            rules={[{ max: 1024, message: f('tooLong') }]}
          >
            <Input.TextArea rows={2} maxLength={1024} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}

export function AdjustOpeningModal({
  account,
  canVerify,
  onClose,
  onSaved,
}: {
  account: Finance.CompanyAccount;
  canVerify: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const [form] = Form.useForm<{
    amount: string;
    reason: string;
    remark?: string;
  }>();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const submission = useRef<IdempotentSubmission | undefined>(undefined);
  const inFlight = useRef(false);
  const accountRef = useRef(account);
  accountRef.current = account;
  const allowNavigation = useUnsavedChanges(
    dirty || submitting || uncertain,
    undefined,
    submitting,
  );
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
  const submit = async () => {
    if (inFlight.current || submitting || uncertain) return;
    let values: { amount: string; reason: string; remark?: string };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedAmount = parseAmountResult(values.amount, {
      allowNegative: true,
      allowZero: false,
    });
    if (parsedAmount.value === undefined) {
      setError(
        f(
          parsedAmount.reason === 'format'
            ? 'adjustAmountInvalid'
            : amountErrorKey(parsedAmount.reason, 'adjustAmountInvalid'),
        ),
      );
      return;
    }
    const amount = parsedAmount.value;
    if (files.length > 0 && !uploadsReady(files)) {
      setError(f('uploadInProgressOrFailed'));
      return;
    }
    const attachmentIds = uploadedIds(files);
    const body = {
      accountId: account.id,
      amount,
      reason: values.reason.trim(),
      remark: values.remark?.trim() || null,
      attachmentIds,
    };
    const next = nextSubmissionSafely(submission.current, body);
    if (!next) {
      setError(f('secureRandomUnavailable'));
      return;
    }
    submission.current = next;
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      const tx = await adjustCompanyAccountOpening({
        ...body,
        requestId: next.requestId,
      });
      message.success(f('openingAdjusted', { ledger: tx.ledgerNumber ?? '—' }));
      allowNavigation();
      onSaved();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
      if (isUncertainError(cause)) setUncertain(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  const verifyAdjustment = async () => {
    const pending = submission.current;
    if (!pending || !canVerify) {
      setError(f('verifyRequiresLedgerPermission'));
      return;
    }
    try {
      for (let pageNum = 1; ; pageNum += 1) {
        const page = await listFundTransactions({
          accountId: accountRef.current.id,
          transactionType: 'OPENING_ADJUSTMENT',
          pageNum,
          pageSize: 100,
        });
        const found = page.records.find(
          (item) => String(item.requestId ?? '') === pending.requestId,
        );
        if (found) {
          message.success(
            f('openingAdjusted', {
              ledger: found.ledgerNumber ?? '—',
            }),
          );
          setUncertain(false);
          allowNavigation();
          onSaved();
          onClose();
          return;
        }
        if (page.records.length === 0 || pageNum * 100 >= page.total) break;
      }
      setUncertain(false);
      message.info(f('verifyResultNotFound'));
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
    }
  };
  return (
    <Modal
      open
      width={600}
      title={f('openingAdjustTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          <Button
            type="primary"
            loading={submitting}
            disabled={uncertain}
            onClick={() => void submit()}
          >
            {f('save')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="info" title={f('openingAdjustHint')} />
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('submissionUncertain')}
            action={
              <Button onClick={() => void verifyAdjustment()}>
                {f('verifyOriginalResult')}
              </Button>
            }
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <Form
          form={form}
          layout="vertical"
          className={styles.fields}
          disabled={submitting || uncertain}
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            label={f('adjustAmount')}
            name="amount"
            rules={[{ required: true, message: f('required') }]}
          >
            <Input inputMode="decimal" prefix="¥" />
          </Form.Item>
          <Form.Item
            label={f('reason')}
            name="reason"
            rules={[
              { required: true, message: f('required') },
              { max: 1024, message: f('tooLong') },
            ]}
          >
            <Input maxLength={1024} />
          </Form.Item>
          <Form.Item
            className="col-span-2"
            label={f('remark')}
            name="remark"
            rules={[{ max: 1024, message: f('tooLong') }]}
          >
            <Input.TextArea rows={2} maxLength={1024} />
          </Form.Item>
          <Form.Item className="col-span-2" label={f('voucher')}>
            <VoucherUpload
              files={files}
              disabled={submitting || uncertain}
              onChange={(nextFiles) => {
                setFiles(nextFiles);
                setDirty(true);
              }}
            />
            <span className={styles.muted}>{f('voucherHint')}</span>
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}

export function ReconciliationModal({
  accountId,
  canSave,
  onClose,
  onSaved,
}: {
  accountId: Finance.Id;
  canSave: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const [form] = Form.useForm<{
    checkedAt: Dayjs;
    bankBalance: string;
    remark: string;
  }>();
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const [previewParams, setPreviewParams] = useState<{
    checkedAt: string;
    bankBalance?: number;
  }>();
  const submitted = useRef<
    | {
        checkedAt: string;
        bankBalance: number;
        remark: string;
      }
    | undefined
  >(undefined);
  const inFlight = useRef(false);
  const checkedAt = Form.useWatch('checkedAt', form);
  const bankText = Form.useWatch('bankBalance', form);
  const currentCheckedAt = checkedAt?.toISOString();
  const parsedBank = bankText?.trim()
    ? parseAmount(bankText, { allowZero: true })
    : undefined;
  const previewAligned =
    Boolean(previewParams) &&
    previewParams?.checkedAt === currentCheckedAt &&
    previewParams?.bankBalance === parsedBank;
  const allowNavigation = useUnsavedChanges(
    dirty || submitting || uncertain,
    undefined,
    submitting,
  );
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!checkedAt) {
        setPreviewParams(undefined);
        return;
      }
      const bankBalance =
        bankText?.trim() &&
        parseAmount(bankText, { allowZero: true }) !== undefined
          ? parseAmount(bankText, { allowZero: true })
          : undefined;
      setPreviewParams({ checkedAt: checkedAt.toISOString(), bankBalance });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [checkedAt, bankText]);
  const preview = useQuery({
    queryKey: ['reconciliation-preview', accountId, previewParams],
    queryFn: () => {
      if (!previewParams) throw new Error('Missing preview parameters');
      return previewCompanyAccountReconciliation({
        accountId,
        checkedAt: previewParams.checkedAt,
        bankBalance: previewParams.bankBalance,
      });
    },
    enabled: Boolean(previewParams),
    retry: false,
    refetchOnWindowFocus: false,
  });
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
  const submit = async () => {
    if (!canSave || inFlight.current || submitting || uncertain) return;
    let values: { checkedAt: Dayjs; bankBalance: string; remark: string };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedBank = parseAmountResult(values.bankBalance, {
      allowZero: true,
    });
    if (parsedBank.value === undefined) {
      setError(f(amountErrorKey(parsedBank.reason, 'amountNonNegative')));
      return;
    }
    const bankBalance = parsedBank.value;
    if (!preview.data || preview.isError || !previewAligned) {
      setError(f('reconciliationPreviewRequired'));
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    const body = {
      accountId,
      checkedAt: values.checkedAt.toISOString(),
      bankBalance,
      remark: values.remark.trim(),
    };
    submitted.current = body;
    try {
      await saveCompanyAccountReconciliation(body);
      message.success(f('reconciliationSaved'));
      allowNavigation();
      onSaved();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
      if (isUncertainError(cause)) setUncertain(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  const verifyReconciliation = async () => {
    const pending = submitted.current;
    if (!pending) return;
    try {
      const records = await listAllCompanyAccountReconciliations(accountId);
      const found = records.some(
        (item) =>
          new Date(item.checkedAt).getTime() ===
            new Date(pending.checkedAt).getTime() &&
          toCents(item.bankBalance) === toCents(pending.bankBalance) &&
          (item.remark ?? '') === pending.remark,
      );
      if (found) {
        message.success(f('reconciliationSaved'));
        setUncertain(false);
        allowNavigation();
        onSaved();
        onClose();
      } else {
        setUncertain(false);
        message.info(f('verifyResultNotFound'));
      }
    } catch (cause) {
      setError(errorMessage(cause, f('actionFailed')));
    }
  };
  return (
    <Modal
      open
      width={640}
      title={f('reconciliationTitle')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button disabled={submitting} onClick={close}>
            {f('cancel')}
          </Button>
          {canSave && (
            <Button
              type="primary"
              loading={submitting}
              disabled={
                uncertain ||
                !preview.data ||
                preview.isFetching ||
                !previewAligned
              }
              onClick={() => void submit()}
            >
              {f('saveReconciliation')}
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        <Alert showIcon type="info" title={f('reconciliationHint')} />
        {!canSave && (
          <Alert showIcon type="warning" title={f('reconciliationReadOnly')} />
        )}
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={f('saveResultUncertain')}
            action={
              <Button onClick={() => void verifyReconciliation()}>
                {f('verifyOriginalResult')}
              </Button>
            }
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <Form
          form={form}
          layout="vertical"
          className={styles.fields}
          disabled={submitting || uncertain}
          initialValues={{
            checkedAt: dayjs(),
            bankBalance: '',
            remark: '',
          }}
          onValuesChange={() => setDirty(true)}
        >
          <Form.Item
            label={f('checkedAt')}
            name="checkedAt"
            rules={[
              { required: true, message: f('required') },
              {
                validator: (_, value?: Dayjs) =>
                  value?.isAfter(dayjs())
                    ? Promise.reject(new Error(f('checkedAtFuture')))
                    : Promise.resolve(),
              },
            ]}
          >
            <DatePicker showTime className="w-full" />
          </Form.Item>
          <Form.Item
            label={f('bankBalance')}
            name="bankBalance"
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
                          f(amountErrorKey(parsed.reason, 'amountNonNegative')),
                        ),
                      )
                    : Promise.resolve();
                },
              },
            ]}
          >
            <Input inputMode="decimal" prefix="¥" />
          </Form.Item>
          <div className="col-span-2 grid gap-2 rounded border border-current/10 p-3 sm:grid-cols-3">
            <div>
              <div className={styles.muted}>{f('periodBookBalance')}</div>
              <strong>{cny(preview.data?.bookBalance)}</strong>
            </div>
            <div>
              <div className={styles.muted}>{f('accountSequence')}</div>
              <strong>{preview.data?.accountSequence ?? '—'}</strong>
            </div>
            <div>
              <div className={styles.muted}>{f('differenceAmount')}</div>
              <strong>{cny(preview.data?.differenceAmount)}</strong>
            </div>
          </div>
          {previewParams && (
            <div className="col-span-2">
              <QueryStatus
                pending={preview.isPending}
                error={preview.error}
                retry={() => preview.refetch()}
              />
            </div>
          )}
          <Form.Item
            className="col-span-2"
            label={f('reconciliationRemark')}
            name="remark"
            rules={[
              { required: true, message: f('required') },
              { max: 1024, message: f('tooLong') },
            ]}
          >
            <Input.TextArea rows={3} maxLength={1024} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
