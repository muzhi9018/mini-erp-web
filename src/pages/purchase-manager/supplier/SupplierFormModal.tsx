import { ModalForm, ProFormText } from '@ant-design/pro-components';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, Form, Modal, Tooltip } from 'antd';
import { useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import {
  createSupplier,
  previewSupplierSync,
  updateSupplier,
} from '@/services/purchase/supplier';
import { errorMessage } from '@/utils/error';
import { cleanInput } from '@/utils/string';
import {
  PaymentExecutionStatusTag,
  SupplierStatusTag,
  stageLabelKey,
  usePurchaseText,
} from '../shared/ui';
import { useSupplierStyles } from './index.style';

type SupplierFormValues = {
  name: string;
  contactName: string;
  contactPhone: string;
  accountName: string;
  bankName: string;
  accountNo: string;
};

const requiredRule = (message: string) => [
  { required: true, whitespace: true, message },
];

function buildPayload(
  values: SupplierFormValues,
): Purchase.SupplierCreateInput {
  return {
    name: values.name.trim(),
    contactName: cleanInput(values.contactName) ?? null,
    contactPhone: cleanInput(values.contactPhone) ?? null,
    accountName: values.accountName.trim(),
    bankName: values.bankName.trim(),
    // 严格保留原始文本与前导零，严禁转为数字。
    accountNo: values.accountNo.trim(),
  };
}

export default function SupplierFormModal({
  supplier,
  onCancel,
  onSaved,
}: {
  supplier: Purchase.Supplier | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  useRestoreFocus();
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { styles: supStyles } = useSupplierStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [form] = Form.useForm<SupplierFormValues>();
  const initialValues: SupplierFormValues = {
    name: supplier?.name ?? '',
    contactName: supplier?.contactName ?? '',
    contactPhone: supplier?.contactPhone ?? '',
    accountName: supplier?.accountName ?? '',
    bankName: supplier?.bankName ?? '',
    accountNo: supplier?.accountNo ?? '',
  };
  const watchedValues = Form.useWatch((values) => values, form);
  const currentValues = { ...initialValues, ...watchedValues };
  const [error, setError] = useState<string>();
  const [syncPreview, setSyncPreview] = useState<{
    preview: Purchase.SupplierSyncPreview;
    payload: Purchase.SupplierCreateInput;
  }>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const syncReturnFocusRef = useRef<HTMLElement | null>(null);

  const dirty = supplier
    ? currentValues.name !== initialValues.name ||
      currentValues.contactName !== initialValues.contactName ||
      currentValues.contactPhone !== initialValues.contactPhone ||
      currentValues.accountName !== initialValues.accountName ||
      currentValues.bankName !== initialValues.bankName ||
      currentValues.accountNo !== initialValues.accountNo
    : Boolean(
        currentValues.name ||
          currentValues.contactName ||
          currentValues.contactPhone ||
          currentValues.accountName ||
          currentValues.bankName ||
          currentValues.accountNo,
      );

  const previewMutation = useMutation({
    mutationFn: (payload: Purchase.SupplierUpdateInput) =>
      previewSupplierSync(payload),
  });

  const saveMutation = useMutation({
    mutationFn: async (opts: {
      payload: Purchase.SupplierCreateInput;
      syncUnpaidPayments?: boolean;
      syncTargets?: Pick<Purchase.PaymentSyncTarget, 'paymentId' | 'version'>[];
    }) => {
      const base = opts.payload;
      const submission = nextSubmissionSafely(submissionRef.current, {
        ...base,
        id: supplier?.id,
        version: supplier?.version,
        syncUnpaidPayments: opts.syncUnpaidPayments ?? false,
        syncTargets: opts.syncTargets ?? [],
      });
      if (!submission) throw new Error(p('randomUnavailable'));
      submissionRef.current = submission;
      if (!supplier) {
        return createSupplier({ ...base, requestId: submission.requestId });
      }
      return updateSupplier({
        ...base,
        id: supplier.id,
        version: supplier.version,
        syncUnpaidPayments: opts.syncUnpaidPayments,
        syncTargets: opts.syncTargets,
        requestId: submission.requestId,
      });
    },
    onSuccess: (_saved, vars) => {
      if (vars.syncUnpaidPayments) {
        message.success(p('supplierSyncDoneSynced'));
      } else if (syncPreview?.preview.affectedPayments.length) {
        message.success(p('supplierSyncDoneOnly'));
      } else {
        message.success(p('saved'));
      }
      setSyncPreview(undefined);
      allowNavigation();
      onSaved();
    },
    onError: (cause) => {
      setSyncPreview(undefined);
      client.invalidateQueries({ queryKey: ['suppliers'] });
      if (isVersionConflict(cause)) {
        setError(p('versionConflict'));
      } else {
        setError(errorMessage(cause, p('actionFailed')));
      }
    },
  });

  const busy = previewMutation.isPending || saveMutation.isPending;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  const restoreEditFocus = () => {
    const target = syncReturnFocusRef.current;
    window.setTimeout(() => {
      if (target?.isConnected) {
        target.focus({ preventScroll: true });
        return;
      }
      const primary = document.querySelector<HTMLElement>(
        '.ant-modal:not(.ant-modal-confirm) .ant-modal-footer .ant-btn-primary',
      );
      primary?.focus({ preventScroll: true });
    }, 0);
  };

  const closeSyncPreview = () => {
    if (saveMutation.isPending) return;
    setSyncPreview(undefined);
    restoreEditFocus();
  };

  const handlePrimarySave = async (values: SupplierFormValues) => {
    if (busy) return false;
    setError(undefined);
    const payload = buildPayload(values);
    const bankChanged = Boolean(
      supplier &&
        (values.accountName.trim() !== (supplier.accountName ?? '') ||
          values.bankName.trim() !== (supplier.bankName ?? '') ||
          values.accountNo.trim() !== (supplier.accountNo ?? '')),
    );
    if (!supplier || !bankChanged) {
      try {
        await saveMutation.mutateAsync({ payload });
      } catch {
        /* onError keeps the form open with its original values. */
      }
      return false;
    }
    try {
      const preview = await previewMutation.mutateAsync({
        ...payload,
        id: supplier.id,
        version: supplier.version,
      });
      if (
        preview.paymentAccountChanged &&
        preview.affectedPayments.length > 0
      ) {
        if (document.activeElement instanceof HTMLElement) {
          syncReturnFocusRef.current = document.activeElement;
        }
        setSyncPreview({ preview, payload });
      } else {
        try {
          await saveMutation.mutateAsync({
            payload,
            syncUnpaidPayments: false,
          });
        } catch {
          /* onError keeps the form open with its original values. */
        }
      }
    } catch (cause) {
      client.invalidateQueries({ queryKey: ['suppliers'] });
      setError(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
      );
    }
    return false;
  };

  return (
    <>
      <ModalForm<SupplierFormValues>
        form={form}
        open
        width="min(880px, calc(100vw - 32px))"
        title={supplier ? p('editSupplier') : p('newSupplier')}
        initialValues={initialValues}
        loading={busy}
        disabled={busy}
        autoFocusFirstInput
        onFinish={handlePrimarySave}
        modalProps={{
          destroyOnHidden: true,
          centered: true,
          keyboard: !syncPreview,
          className: supStyles.formModal,
          onCancel: close,
          okText: p('save'),
          cancelText: p('cancel'),
        }}
        submitter={{ resetButtonProps: { disabled: busy } }}
      >
        <div className={styles.stack} inert={busy}>
          <div className={`${styles.groupHint} !mb-0`}>
            {supplier ? p('supplierEditHint') : p('supplierNewHint')}
          </div>
          <div className={`${styles.fields} !mt-0`}>
            <ProFormText
              name="name"
              label={p('supplierName')}
              fieldProps={{ maxLength: 128 }}
              rules={requiredRule(p('supplierNameRequired'))}
            />
            <ProFormText
              name="contactName"
              label={p('contactName')}
              fieldProps={{ maxLength: 64 }}
            />
            <ProFormText
              name="contactPhone"
              label={p('contactPhone')}
              fieldProps={{ maxLength: 64 }}
            />
            <ProFormText
              name="accountName"
              label={p('accountName')}
              fieldProps={{ maxLength: 256 }}
              rules={requiredRule(p('accountNameRequired'))}
            />
            <ProFormText
              name="bankName"
              label={p('bankName')}
              fieldProps={{ maxLength: 128 }}
              rules={requiredRule(p('bankNameRequired'))}
            />
            <ProFormText
              name="accountNo"
              label={p('accountNo')}
              fieldProps={{
                maxLength: 128,
                className: supStyles.monoAccount,
              }}
              rules={requiredRule(p('accountNoRequired'))}
            />
          </div>
          {supplier && (
            <dl className={supStyles.editMetaGrid}>
              <div>
                <dt>{p('supplierCurrentStatus')}</dt>
                <dd>
                  <SupplierStatusTag status={supplier.status} />
                </dd>
              </div>
              <div>
                <dt>{p('supplierBankChangeLabel')}</dt>
                <dd>{p('supplierBankChangeHint')}</dd>
              </div>
            </dl>
          )}
          {error && <Alert showIcon type="error" title={error} />}
        </div>
      </ModalForm>

      {syncPreview && (
        <Modal
          open
          centered
          destroyOnHidden
          className={supStyles.syncModal}
          width="min(820px, calc(100vw - 32px))"
          title={
            <div>
              <div>{p('supplierSyncTitle')}</div>
              <p className={supStyles.syncSubtitle}>
                {p('supplierSyncSubtitle', { name: supplier?.name ?? '' })}
              </p>
            </div>
          }
          onCancel={closeSyncPreview}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                disabled={saveMutation.isPending}
                onClick={closeSyncPreview}
              >
                {p('cancel')}
              </Button>
              <Button
                disabled={saveMutation.isPending}
                loading={
                  saveMutation.isPending &&
                  !saveMutation.variables?.syncUnpaidPayments
                }
                onClick={() =>
                  saveMutation.mutate({
                    payload: syncPreview.payload,
                    syncUnpaidPayments: false,
                  })
                }
              >
                {p('supplierSyncOnlyProfile')}
              </Button>
              <Button
                type="primary"
                disabled={saveMutation.isPending}
                loading={
                  saveMutation.isPending &&
                  Boolean(saveMutation.variables?.syncUnpaidPayments)
                }
                onClick={() =>
                  saveMutation.mutate({
                    payload: syncPreview.payload,
                    syncUnpaidPayments: true,
                    syncTargets: syncPreview.preview.affectedPayments.map(
                      (item) => ({
                        paymentId: item.paymentId,
                        version: item.version,
                      }),
                    ),
                  })
                }
              >
                {p('supplierSyncApply')}
              </Button>
            </div>
          }
        >
          <div className={supStyles.syncDiffGrid}>
            <div className={supStyles.syncDiffCard}>
              <span>{p('supplierSyncOld')}</span>
              <strong>{syncPreview.preview.oldAccountName || '—'}</strong>
              <small>
                {syncPreview.preview.oldBankName || '—'} ·{' '}
                <span className={supStyles.monoAccount}>
                  {syncPreview.preview.oldAccountNo || '—'}
                </span>
              </small>
            </div>
            <div
              className={`${supStyles.syncDiffCard} ${supStyles.syncDiffCardNew}`}
            >
              <span>{p('supplierSyncNew')}</span>
              <strong>{syncPreview.preview.newAccountName || '—'}</strong>
              <small>
                {syncPreview.preview.newBankName || '—'} ·{' '}
                <span className={supStyles.monoAccount}>
                  {syncPreview.preview.newAccountNo || '—'}
                </span>
              </small>
            </div>
          </div>

          <div className={supStyles.syncNote}>{p('supplierSyncNotice')}</div>

          <GridTable
            minimum={680}
            alignRight={[2]}
            headers={[
              p('supplierSyncColPaymentNo'),
              p('supplierSyncColStage'),
              p('payColLocked'),
              p('supplierSyncColStatus'),
              p('supplierSyncColBank'),
            ]}
          >
            {syncPreview.preview.affectedPayments.map((item) => (
              <tr key={String(item.paymentId)}>
                <td>
                  <strong>{item.paymentNumber || item.paymentId}</strong>
                  {item.purchaseNumber && (
                    <div className={styles.muted}>{item.purchaseNumber}</div>
                  )}
                </td>
                <td>{p(stageLabelKey(item.paymentStage))}</td>
                <td className="quote-right">{cny(item.amount)}</td>
                <td>
                  {item.status ? (
                    <PaymentExecutionStatusTag status={item.status} />
                  ) : (
                    <Tooltip title={p('supplierSyncStatusUnavailable')}>
                      <span className={styles.muted}>—</span>
                    </Tooltip>
                  )}
                </td>
                <td>
                  <div className={supStyles.cellPrimary}>
                    {item.accountName || '—'}
                  </div>
                  <div className={supStyles.cellSecondary}>
                    {item.bankName || '—'} ·{' '}
                    <span className={supStyles.monoAccount}>
                      {item.accountNo || '—'}
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </GridTable>
        </Modal>
      )}
    </>
  );
}
