import { useQuery } from '@tanstack/react-query';
import { Alert, App, Button, Modal, type UploadFile } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { isUncertainError } from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import {
  completeOrder,
  getCompletion,
  getCompletionEligibility,
  previewCompletion,
} from '@/services/finance/salesOrderFinance';
import { useStyles } from '../shared/style';
import { errorMessage, money } from '../shared/ui';
import {
  buildSettlementBase,
  CompletionBlockers,
  errorCode,
  SettlementAccountStatus,
  SettlementFields,
  type SettlementFieldValues,
} from './completionShared';
import { SalesOrderCompletionPreview } from './SalesOrderCompletionPreview';
import { useOrderText } from './shared';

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
  const { message } = App.useApp();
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

  const accountsQuery = useCompanyAccountOptions('RECEIPT');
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
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel, {
    discardTitle: t('discardDraft'),
    discardDescription: t('discardDraftHint'),
    confirm: t('confirm'),
    cancel: t('cancel'),
  });

  const invalidatePreview = (markStale = true) => {
    sequence.current += 1;
    setPreview(undefined);
    setPreviewing(false);
    setPreviewError(undefined);
    setReconfirm(false);
    setStalePreview((current) => markStale && (current || Boolean(preview)));
  };

  const changeSettlementFields = (patch: Partial<SettlementFieldValues>) => {
    if (patch.settlementAmount !== undefined)
      setSettlementAmount(patch.settlementAmount);
    if (patch.accountId !== undefined) setAccountId(patch.accountId);
    if (patch.settledAt) setSettledAt(patch.settledAt);
    if (patch.referenceRate !== undefined)
      setReferenceRate(patch.referenceRate);
    if (patch.settlementRemark !== undefined)
      setSettlementRemark(patch.settlementRemark);
    if (patch.files) setFiles(patch.files);
    invalidatePreview(true);
    setError(undefined);
  };

  const buildForm = ():
    | { form: Finance.SalesOrderCompletionForm; error?: undefined }
    | { form?: undefined; error: string } => {
    const result = buildSettlementBase({
      orderId: order.id,
      settlementAmount,
      accountId,
      accounts,
      settledAt,
      referenceRate,
      settlementRemark,
      files,
    });
    if (!result.form) return { error: t(result.error) };
    return { form: result.form };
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
        <SettlementAccountStatus
          pending={accountsQuery.isPending}
          error={accountsQuery.error}
          hasAccounts={accounts.length > 0}
          retry={() => void accountsQuery.refetch()}
        />
        <SettlementFields
          orderCurrency={order.currency}
          values={{
            settlementAmount,
            accountId,
            settledAt,
            referenceRate,
            settlementRemark,
            files,
          }}
          onChange={changeSettlementFields}
          accounts={accounts}
          accountsPending={accountsQuery.isPending}
          disabled={submitting}
        />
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
          <SalesOrderCompletionPreview
            preview={preview}
            rateSource={rateSource}
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
