import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Input, Modal } from 'antd';
import { useState } from 'react';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import {
  completeOrder,
  previewCompletion,
} from '@/services/finance/salesOrderFinance';
import { useStyles } from '../shared/style';
import { errorMessage, Field, money } from '../shared/ui';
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
  const { message, modal } = App.useApp();
  const blocked =
    (order.pendingPaymentAmount ?? 0) > 0 ||
    order.status !== 'PENDING_COMPLETION';
  const [settlementAmount, setSettlementAmount] = useState('');
  const [referenceRate, setReferenceRate] = useState('');
  const [error, setError] = useState<string>();
  const [reconfirm, setReconfirm] = useState(false);
  const form = () => ({
    orderId: order.id,
    settlementAmount: Number(settlementAmount),
    referenceRate: referenceRate.trim() ? Number(referenceRate) : null,
  });
  const valid = () => {
    if (!settlementAmount.trim()) {
      setError(t('settlementRequired'));
      return false;
    }
    const amount = Number(settlementAmount);
    if (
      !/^\d+(\.\d{1,2})?$/.test(settlementAmount) ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      setError(t('settlementInvalid'));
      return false;
    }
    if (referenceRate.trim()) {
      const rate = Number(referenceRate);
      if (
        !/^\d+(\.\d{1,6})?$/.test(referenceRate) ||
        !Number.isFinite(rate) ||
        rate <= 0
      ) {
        setError(t('rateInvalid'));
        return false;
      }
    }
    return true;
  };
  const previewMutation = useMutation({
    mutationFn: previewCompletion,
    onError: (cause) => setError(errorMessage(cause, t('previewFailed'))),
  });
  const completeMutation = useMutation({
    mutationFn: completeOrder,
    onSuccess: () => {
      message.success(t('completedSuccess'));
      allowNavigation();
      onSaved();
    },
    onError: (cause, input) => {
      setError(errorMessage(cause, t('completeFailed')));
      setReconfirm(true);
      previewMutation.reset();
      // 服务端只返回翻译后的 message，任何提交失败都重新预览，绝不自动重提。
      previewMutation.mutate({
        orderId: input.orderId,
        settlementAmount: input.settlementAmount,
        referenceRate: input.referenceRate,
      });
    },
  });
  const busy = previewMutation.isPending || completeMutation.isPending;
  const dirty = Boolean(settlementAmount || referenceRate);
  const allowNavigation = useUnsavedChanges(dirty || busy, undefined, busy);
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
  const preview = previewMutation.data;
  const rateSource =
    preview?.referenceRateSource === 'MANUAL'
      ? t('rateManual')
      : preview?.referenceRateSource === 'DERIVED'
        ? t('rateDerived')
        : t('rateNotApplicable');
  return (
    <Modal
      open
      width={680}
      title={t('completeOrder')}
      onCancel={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={close}>{t('cancel')}</Button>
          <Button
            disabled={busy || blocked}
            loading={previewMutation.isPending}
            onClick={() => valid() && previewMutation.mutate(form())}
          >
            {t('previewProfit')}
          </Button>
          <Button
            type="primary"
            disabled={
              blocked ||
              !preview?.previewVersion ||
              previewMutation.isPending ||
              completeMutation.isPending
            }
            loading={completeMutation.isPending}
            onClick={() =>
              preview?.previewVersion &&
              valid() &&
              completeMutation.mutate({
                ...form(),
                previewVersion: preview.previewVersion,
              })
            }
          >
            {t('confirmComplete')}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        {blocked && (
          <Alert
            showIcon
            type="warning"
            title={t('pendingReviewBlocksCompletion')}
          />
        )}
        <Alert showIcon type="warning" title={t('completionPhaseNotice')} />
        <Alert
          showIcon
          type="info"
          title={t('completionHint', {
            receivable: money(
              order.receivableAmount ?? order.totalAmount + order.taxAmount,
              order.currency,
            ),
            paid: money(order.effectivePaymentAmount ?? 0, order.currency),
          })}
        />
        <div className={styles.fields}>
          <Field label={t('settlementAmount')}>
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                prefix="¥"
                disabled={
                  completeMutation.isPending || previewMutation.isPending
                }
                value={settlementAmount}
                onChange={(event) => {
                  setSettlementAmount(event.target.value);
                  previewMutation.reset();
                }}
              />
            )}
          </Field>
          <Field label={t('referenceRate', { currency: order.currency })}>
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                disabled={
                  completeMutation.isPending || previewMutation.isPending
                }
                value={referenceRate}
                placeholder={t('ratePlaceholder')}
                onChange={(event) => {
                  setReferenceRate(event.target.value);
                  previewMutation.reset();
                }}
              />
            )}
          </Field>
        </div>
        {reconfirm && (
          <Alert showIcon type="warning" title={t('completionReconfirm')} />
        )}
        {preview && (
          <dl className={styles.total}>
            <div>
              <dt>{t('purchaseCost')}</dt>
              <dd>{money(preview.purchaseCostAmount, 'CNY')}</dd>
            </div>
            <div>
              <dt>{t('otherCost')}</dt>
              <dd>{money(preview.otherCostAmount, 'CNY')}</dd>
            </div>
            <div>
              <dt>{t('totalCost')}</dt>
              <dd>{money(preview.totalCostAmount, 'CNY')}</dd>
            </div>
            <div>
              <dt>{t('profit')}</dt>
              <dd>{money(preview.profitAmount, 'CNY')}</dd>
            </div>
            <div>
              <dt>{t('referenceRateLabel')}</dt>
              <dd>
                {preview.referenceRate == null
                  ? t('rateNotApplicable')
                  : `${preview.referenceRate} · ${rateSource}`}
              </dd>
            </div>
            {preview.referenceDifferenceAmount != null && (
              <div>
                <dt>{t('referenceDifference')}</dt>
                <dd>{money(preview.referenceDifferenceAmount, 'CNY')}</dd>
              </div>
            )}
          </dl>
        )}
        <Alert showIcon type="warning" title={t('completionNotice')} />
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
