import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import {
  cny,
  isUncertainError,
  parseAmountResult,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  uploadedIds,
} from '@/pages/finance-manager/VoucherUpload';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { listCompanyAccountOptions } from '@/services/finance/companyAccount';
import {
  completeOrder,
  getCompletion,
  getCompletionEligibility,
  previewCompletion,
} from '@/services/finance/salesOrderFinance';
import { ORDER_SETTLEMENT_VOUCHER_MODEL } from '@/services/system/attachment';
import { useStyles } from '../shared/style';
import { errorMessage, Field, money } from '../shared/ui';
import {
  CompletionBlockers,
  CompletionBreakdown,
  CompletionCostsTable,
  errorCode,
} from './completionShared';
import { useOrderText } from './shared';

function validRate(value: string) {
  const text = value.trim();
  if (!text) return true;
  const number = Number(text);
  return (
    /^\d+(?:\.\d{1,6})?$/.test(text) &&
    Number.isFinite(number) &&
    number > 0 &&
    number < 100000000000000
  );
}

export default function SalesOrderCompletionModal({
  order,
  onCancel,
  onSaved,
}: {
  order: Sales.Order;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useOrderText();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const [settlementAmount, setSettlementAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [settledAt, setSettledAt] = useState<Dayjs>(() => dayjs());
  const initialSettledAt = useRef(settledAt);
  const [referenceRate, setReferenceRate] = useState('');
  const [settlementRemark, setSettlementRemark] = useState('');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [preview, setPreview] = useState<Finance.SalesOrderCompletionPreview>();
  const [stalePreview, setStalePreview] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string>();
  const [reconfirm, setReconfirm] = useState(false);
  const [error, setError] = useState<string>();
  const [uncertain, setUncertain] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const sequence = useRef(0);

  const accountsQuery = useQuery({
    queryKey: ['company-account-options', 'RECEIPT'],
    queryFn: () => listCompanyAccountOptions('RECEIPT'),
    retry: false,
  });
  const eligibilityQuery = useQuery({
    queryKey: ['order-completion-eligibility', order.id],
    queryFn: () => getCompletionEligibility(order.id),
    retry: false,
  });
  const accounts = accountsQuery.data ?? [];
  const selectedAccount = accounts.find(
    (account) => String(account.id) === String(accountId),
  );
  const eligibilityBlocked = eligibilityQuery.data?.completable === false;
  const pendingPayments = (order.pendingPaymentAmount ?? 0) > 0;

  const dirty =
    Boolean(
      settlementAmount ||
        accountId ||
        referenceRate ||
        settlementRemark ||
        files.length,
    ) || !settledAt.isSame(initialSettledAt.current);
  const busy = previewing || submitting;
  const allowNavigation = useUnsavedChanges(dirty || busy, undefined, busy);

  const invalidatePreview = (markStale = true) => {
    sequence.current += 1;
    setPreview(undefined);
    setPreviewing(false);
    setPreviewError(undefined);
    setReconfirm(false);
    setStalePreview((current) => markStale && (current || Boolean(preview)));
  };

  const buildForm = ():
    | { form: Finance.SalesOrderCompletionForm; error?: undefined }
    | { form?: undefined; error: string } => {
    const parsed = parseAmountResult(settlementAmount, { allowZero: true });
    if (parsed.value == null) {
      if (!settlementAmount.trim()) return { error: t('settlementRequired') };
      return {
        error: t(
          parsed.reason === 'precision'
            ? 'amountPrecisionUnsafe'
            : parsed.reason === 'range'
              ? 'amountRangeInvalid'
              : 'settlementInvalid',
        ),
      };
    }
    if (!accountId || !selectedAccount) {
      return { error: t('postingAccountRequired') };
    }
    if (!settledAt.isValid()) {
      return { error: t('settledAtRequired') };
    }
    if (settledAt.isAfter(dayjs())) {
      return { error: t('settledAtFuture') };
    }
    if (
      selectedAccount.cutoffAt &&
      !settledAt.isAfter(dayjs(selectedAccount.cutoffAt))
    ) {
      return { error: t('settledAtBeforeOpening') };
    }
    if (!validRate(referenceRate)) {
      return { error: t('rateInvalid') };
    }
    if (files.some((file) => file.status !== 'done' || !file.response?.id)) {
      return { error: t('uploadInProgressOrFailed') };
    }
    const rateText = referenceRate.trim();
    return {
      form: {
        orderId: order.id,
        settlementAmount: parsed.value,
        accountId: selectedAccount.id,
        accountVersion: Number(selectedAccount.version),
        settledAt: settledAt.toISOString(),
        referenceRate: rateText ? Number(rateText) : null,
        settlementRemark: settlementRemark.trim() || null,
        attachmentIds: uploadedIds(files),
      },
    };
  };

  const runPreview = async (
    form: Finance.SalesOrderCompletionForm,
    options: { keepError?: boolean; reconfirm?: boolean } = {},
  ) => {
    const current = ++sequence.current;
    setPreviewing(true);
    setPreviewError(undefined);
    try {
      const result = await previewCompletion(form);
      if (current !== sequence.current) return;
      setPreview(result);
      setStalePreview(false);
      setReconfirm(Boolean(options.reconfirm));
      setUncertain(false);
      if (!options.keepError) setError(undefined);
    } catch (cause) {
      if (current !== sequence.current) return;
      setPreview(undefined);
      setPreviewError(errorMessage(cause, t('previewFailed')));
    } finally {
      if (current === sequence.current) setPreviewing(false);
    }
  };

  const startPreview = () => {
    const result = buildForm();
    if (!result.form) {
      setError(result.error);
      return;
    }
    setError(undefined);
    setUncertain(false);
    void runPreview(result.form);
  };

  const submit = async () => {
    if (submittingRef.current) return;
    if (eligibilityBlocked) {
      setError(t('completeBlocked'));
      return;
    }
    const result = buildForm();
    if (!result.form) {
      setError(result.error);
      return;
    }
    if (!preview?.previewVersion) {
      setError(t('completionPreviewRequired'));
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      await completeOrder({
        ...result.form,
        previewVersion: preview.previewVersion,
      });
      allowNavigation();
      message.success(t('completedSuccess'));
      onSaved();
    } catch (cause) {
      if (isUncertainError(cause)) {
        try {
          const latest = await getCompletion(order.id);
          if (latest) {
            allowNavigation();
            message.success(t('completedSuccess'));
            onSaved();
            return;
          }
        } catch {
          // Keep the original uncertainty and let the user reconcile.
        }
        setUncertain(true);
        setError(t('postingResultUncertain'));
        invalidatePreview(false);
        return;
      }
      const code = errorCode(cause);
      setError(errorMessage(cause, t('completeFailed')));
      if (
        code === 'order.completion.exists' ||
        code === 'order.completion.not-pending'
      ) {
        try {
          const latest = await getCompletion(order.id);
          if (latest) {
            allowNavigation();
            message.success(t('completedSuccess'));
            onSaved();
            return;
          }
        } catch {
          // Show the original business error below.
        }
      }
      invalidatePreview(true);
      if (
        code === 'order.completion.preview-changed' ||
        code === 'order.completion.account-version-conflict' ||
        code === 'order.completion.account-disabled' ||
        code === 'order.completion.not-opened' ||
        code === 'finance.company-account.not-opened' ||
        code === 'order.completion.settled-before-opening'
      ) {
        void eligibilityQuery.refetch();
        setReconfirm(true);
        void runPreview(result.form, { keepError: true, reconfirm: true });
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const close = () => {
    if (busy) return;
    const leave = () => {
      allowNavigation();
      onCancel();
    };
    if (dirty)
      modal.confirm({
        title: t('discardDraft'),
        content: t('discardDraftHint'),
        okText: t('confirm'),
        cancelText: t('cancel'),
        onOk: leave,
      });
    else leave();
  };
  const rateSource =
    preview?.referenceRateSource === 'MANUAL'
      ? t('rateManual')
      : preview?.referenceRateSource === 'DERIVED'
        ? t('rateDerived')
        : t('rateNotApplicable');

  return (
    <Modal
      open
      width={760}
      title={t('completeOrder')}
      onCancel={close}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={close}>{t('cancel')}</Button>
          <Button
            disabled={busy || eligibilityBlocked}
            loading={previewing}
            onClick={startPreview}
          >
            {t('previewProfit')}
          </Button>
          <Button
            type="primary"
            disabled={
              busy ||
              eligibilityBlocked ||
              !preview?.previewVersion ||
              previewing ||
              submitting
            }
            loading={submitting}
            onClick={() => void submit()}
          >
            {t('confirmComplete')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack} inert={busy}>
        <Alert showIcon type="info" title={t('completionImpactNotice')} />
        {pendingPayments && (
          <Alert
            showIcon
            type="warning"
            title={t('completionHint', {
              receivable: money(
                order.receivableAmount ?? order.totalAmount + order.taxAmount,
                order.currency,
              ),
              paid: money(order.effectivePaymentAmount ?? 0, order.currency),
            })}
          />
        )}
        <CompletionBlockers
          orderId={order.id}
          eligibility={eligibilityQuery.data}
          pending={eligibilityQuery.isPending}
          error={eligibilityQuery.error}
          retry={() => void eligibilityQuery.refetch()}
        />
        {!accountsQuery.isPending &&
          !accountsQuery.error &&
          !accounts.length && (
            <Alert
              showIcon
              type="warning"
              title={t('postingNoAccountOptions')}
            />
          )}
        {accountsQuery.error && (
          <Alert
            showIcon
            type="error"
            title={t('postingNoAccountPermission')}
            description={errorMessage(accountsQuery.error, t('actionFailed'))}
            action={
              <Button size="small" onClick={() => void accountsQuery.refetch()}>
                {t('reloadLatest')}
              </Button>
            }
          />
        )}
        <div className={styles.fields}>
          <Field label={t('settlementAmount')} required>
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                prefix="¥"
                disabled={submitting}
                value={settlementAmount}
                onChange={(event) => {
                  setSettlementAmount(event.target.value);
                  invalidatePreview(true);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('completionCompanyAccount')} required>
            {(id) => (
              <Select
                id={id}
                value={accountId || undefined}
                loading={accountsQuery.isPending}
                disabled={submitting}
                placeholder={t('postingAccount')}
                options={accounts.map((account) => ({
                  value: account.id,
                  label: `${account.title} · ${account.accountNo}`,
                }))}
                onChange={(value) => {
                  setAccountId(value);
                  invalidatePreview(true);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('settledAt')} required>
            {(id) => (
              <DatePicker
                id={id}
                showTime
                allowClear={false}
                className="w-full"
                disabled={submitting}
                value={settledAt}
                onChange={(value) => {
                  if (!value) return;
                  setSettledAt(value);
                  invalidatePreview(true);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Field label={t('referenceRate', { currency: order.currency })}>
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                disabled={submitting}
                value={referenceRate}
                placeholder={t('ratePlaceholder')}
                onChange={(event) => {
                  setReferenceRate(event.target.value);
                  invalidatePreview(true);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <div className="col-span-2">
            <Field label={t('settlementRemark')}>
              {(id) => (
                <Input.TextArea
                  id={id}
                  rows={3}
                  maxLength={1024}
                  disabled={submitting}
                  value={settlementRemark}
                  onChange={(event) => {
                    setSettlementRemark(event.target.value);
                    invalidatePreview(true);
                    setError(undefined);
                  }}
                />
              )}
            </Field>
          </div>
          <div className="col-span-2">
            <Field label={t('settlementVoucher')}>
              {() => (
                <VoucherUpload
                  files={files}
                  model={ORDER_SETTLEMENT_VOUCHER_MODEL}
                  disabled={submitting}
                  onChange={(next) => {
                    setFiles(next);
                    invalidatePreview(true);
                    setError(undefined);
                  }}
                />
              )}
            </Field>
            <p className={`${styles.muted} !mt-1`}>
              {t('settlementVoucherHint')}
            </p>
          </div>
        </div>
        {selectedAccount && (
          <Alert
            showIcon
            type="info"
            title={`${selectedAccount.title} · ${selectedAccount.accountName} · ${selectedAccount.accountNo}${selectedAccount.bankName ? ` · ${[selectedAccount.bankName, selectedAccount.branchName].filter(Boolean).join(' / ')}` : ''}`}
          />
        )}
        <p className={styles.muted}>{t('settlementAmountHint')}</p>
        <p className={styles.muted}>{t('referenceRateHint')}</p>
        {stalePreview && !preview && !previewing && (
          <Alert showIcon type="warning" title={t('settlementPreviewStale')} />
        )}
        {reconfirm && (
          <Alert showIcon type="warning" title={t('completionReconfirm')} />
        )}
        {uncertain && (
          <Alert showIcon type="warning" title={t('postingResultUncertain')} />
        )}
        {previewError && <Alert showIcon type="error" title={previewError} />}
        {preview && (
          <section className="grid gap-3">
            <h3 className="font-semibold">{t('settlementPreviewTitle')}</h3>
            <CompletionBreakdown data={preview} preview />
            <dl className="grid gap-2 text-[13px] sm:grid-cols-2">
              <div>
                <dt className={styles.muted}>{t('referenceRateLabel')}</dt>
                <dd>
                  {preview.referenceRate == null
                    ? t('rateNotApplicable')
                    : `${preview.referenceRate} · ${rateSource}`}
                </dd>
              </div>
              {preview.referenceDifferenceAmount != null && (
                <div>
                  <dt className={styles.muted}>{t('referenceDifference')}</dt>
                  <dd>{cny(preview.referenceDifferenceAmount)}</dd>
                </div>
              )}
            </dl>
            {preview.costs?.length ? (
              <div className="grid gap-2">
                <h4 className="font-semibold">{t('settlementCosts')}</h4>
                <CompletionCostsTable costs={preview.costs} />
              </div>
            ) : (
              <p className={styles.muted}>{t('settlementCostsEmpty')}</p>
            )}
          </section>
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
