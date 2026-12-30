import { useQuery } from '@tanstack/react-query';
import { Alert, App, Button, Modal, type UploadFile } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import orderZh from '@/locales/zh-CN/order';
import { isUncertainError } from '@/pages/finance-manager/shared';
import { useCompanyAccountOptions } from '@/pages/finance-manager/useCompanyAccountOptions';
import {
  completeOrder,
  getCompletion,
  getCompletionEligibility,
  previewCompletion,
} from '@/services/finance/salesOrderFinance';
import { useStyles } from '../shared/style';
import { errorMessage } from '../shared/ui';
import {
  buildSettlementBase,
  CompletionBlockers,
  canCompleteOrder,
  errorCode,
  SettlementAccountStatus,
  SettlementFields,
  type SettlementFieldValues,
} from './completionShared';
import { SalesOrderCompletionPreview } from './SalesOrderCompletionPreview';
import { orderMoney } from './shared';
import { orderModalStyles, useOrderStyles } from './style';

export default function SalesOrderCompletionModal({
  order,
  onCancel,
  onSaved,
}: {
  order: Sales.Order;
  onCancel: () => void;
  onSaved: () => void;
}) {
  useRestoreFocus();
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: orderStyles } = useOrderStyles();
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
  const eligibilityBlocked =
    !eligibilityQuery.isSuccess ||
    eligibilityQuery.isFetching ||
    !canCompleteOrder(order, eligibilityQuery.data);
  const pendingPayments = Boolean(eligibilityQuery.data?.pendingPaymentCount);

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
    discardTitle: t('order.discardDraft', '放弃未保存的修改？'),
    discardDescription: t(
      'order.discardDraftHint',
      '关闭后将丢失当前输入，提交结果不明时请先核对结果。',
    ),
    confirm: t('order.confirm', '确认'),
    cancel: t('order.cancel', '取消'),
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
    if (!result.form)
      return {
        error: t(
          `order.${result.error}`,
          (orderZh as Record<string, string>)[result.error],
        ),
      };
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
      setPreviewError(
        errorMessage(cause, t('order.previewFailed', '预览失败，请重试。')),
      );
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
      setError(
        t('order.completeBlocked', '当前订单存在完结阻断项，处理后重新核对。'),
      );
      return;
    }
    const result = buildForm();
    if (!result.form) {
      setError(result.error);
      return;
    }
    if (!preview?.previewVersion) {
      setError(
        t('order.completionPreviewRequired', '请先获取并核对后端预览结果。'),
      );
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
      message.success(t('order.completedSuccess', '完结结果已保存。'));
      onSaved();
    } catch (cause) {
      if (isUncertainError(cause)) {
        try {
          const latest = await getCompletion(order.id);
          if (latest) {
            allowNavigation();
            message.success(t('order.completedSuccess', '完结结果已保存。'));
            onSaved();
            return;
          }
        } catch {
          // Keep the original uncertainty and let the user reconcile.
        }
        setUncertain(true);
        setError(
          t(
            'order.postingResultUncertain',
            '入账结果尚未确认，已重新读取订单真实状态；请核对后再操作，不要重复入账。',
          ),
        );
        invalidatePreview(false);
        return;
      }
      const code = errorCode(cause);
      setError(
        errorMessage(cause, t('order.completeFailed', '完结失败，请重试。')),
      );
      if (
        code === 'order.completion.exists' ||
        code === 'order.completion.not-pending'
      ) {
        try {
          const latest = await getCompletion(order.id);
          if (latest) {
            allowNavigation();
            message.success(t('order.completedSuccess', '完结结果已保存。'));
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
      ? t('order.rateManual', '手填')
      : preview?.referenceRateSource === 'DERIVED'
        ? t('order.rateDerived', '推导')
        : t('order.rateNotApplicable', '不适用');

  const receivable =
    order.receivableAmount ?? order.totalAmount + order.taxAmount;

  return (
    <Modal
      open
      className={orderStyles.orderModal}
      styles={orderModalStyles}
      closeIcon={<span>{t('order.close', '关闭')}</span>}
      width="min(880px, calc(100vw - 32px))"
      title={
        order.orderNumber
          ? `${t('order.completeOrder', '完结订单')} · ${order.orderNumber}`
          : t('order.completeOrder', '完结订单')
      }
      onCancel={close}
      footer={
        <>
          <Button onClick={close}>{t('order.cancel', '取消')}</Button>
          <Button
            disabled={busy || eligibilityBlocked}
            loading={previewing}
            onClick={startPreview}
          >
            {t('order.previewProfit', '预览利润（CNY）')}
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
            {t('order.confirmComplete', '确认完结（进入待入账）')}
          </Button>
        </>
      }
    >
      <div className={styles.stack} inert={busy}>
        <Alert
          showIcon
          type={pendingPayments ? 'warning' : 'info'}
          title={t(
            'order.completionOrderAmountsBanner',
            '客户有效收款 {paid} · 订单应收 {receivable} · 原币 {currency}',
            {
              paid: orderMoney(order.effectivePaymentAmount, order.currency),
              receivable: orderMoney(receivable, order.currency),
              currency: order.currency,
            },
          )}
          description={t(
            'order.completionImpactNotice',
            '完结仅保存结算、成本和利润预览并进入「待入账」，尚未增加公司余额、生成收入流水或正式提成；满 10 个自然日自动入账，财务或管理员可提前手动入账。',
          )}
        />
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
          showHints
          orderCurrency={order.currency}
          orderTotalAmount={order.totalAmount}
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
        {stalePreview && !preview && !previewing && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.settlementPreviewStale',
              '输入已变化，原预览已失效，请重新预览。',
            )}
          />
        )}
        {reconfirm && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.completionReconfirm',
              '完结未提交成功。请核对重新加载的预览后再次确认；原结算输入已保留。',
            )}
          />
        )}
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'order.postingResultUncertain',
              '入账结果尚未确认，已重新读取订单真实状态；请核对后再操作，不要重复入账。',
            )}
          />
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
