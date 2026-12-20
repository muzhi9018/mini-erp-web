import { ModalForm, ProFormText } from '@ant-design/pro-components';
import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Form, Modal } from 'antd';
import { useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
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
  SupplierStatusTag,
  stageLabelKey,
  usePurchaseText,
} from '../shared/ui';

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
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { message } = App.useApp();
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
        message.success(
          p('supplierSyncDone', { count: vars.syncTargets?.length ?? 0 }),
        );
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
      if (isVersionConflict(cause)) {
        setError(p('versionConflict'));
      } else {
        setError(errorMessage(cause, p('actionFailed')));
      }
    },
  });

  const busy = previewMutation.isPending || saveMutation.isPending;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  const closeSyncPreview = () => {
    if (saveMutation.isPending) return;
    setSyncPreview(undefined);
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
        width={640}
        title={supplier ? p('editSupplier') : p('newSupplier')}
        initialValues={initialValues}
        loading={busy}
        disabled={busy}
        autoFocusFirstInput={false}
        onFinish={handlePrimarySave}
        modalProps={{
          destroyOnHidden: true,
          onCancel: close,
          okText: p('save'),
          cancelText: p('cancel'),
        }}
        submitter={{ resetButtonProps: { disabled: busy } }}
      >
        <div className={styles.stack} inert={busy}>
          {supplier && (
            <Alert
              showIcon
              type="info"
              title={
                <span className="inline-flex flex-wrap items-center gap-2">
                  <SupplierStatusTag status={supplier.status} />
                  <span>{p('supplierEditHint')}</span>
                </span>
              }
            />
          )}
          <div className={styles.fields}>
            <div className="col-span-2">
              <ProFormText
                name="name"
                label={p('supplierName')}
                fieldProps={{ maxLength: 128 }}
                rules={requiredRule(p('supplierNameRequired'))}
              />
            </div>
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
            <div className="col-span-2">
              <ProFormText
                name="accountName"
                label={p('accountName')}
                fieldProps={{ maxLength: 128 }}
                rules={requiredRule(p('accountNameRequired'))}
              />
            </div>
            <ProFormText
              name="bankName"
              label={p('bankName')}
              fieldProps={{ maxLength: 128 }}
              rules={requiredRule(p('bankNameRequired'))}
            />
            <ProFormText
              name="accountNo"
              label={p('accountNo')}
              fieldProps={{ maxLength: 64, className: 'font-mono' }}
              rules={requiredRule(p('accountNoRequired'))}
            />
          </div>
          {error && <Alert showIcon type="error" title={error} />}
        </div>
      </ModalForm>

      {syncPreview && (
        <Modal
          open
          destroyOnHidden
          width={780}
          title={p('supplierSyncTitle')}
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
          <div className={styles.stack}>
            <p className="m-0 text-[var(--ant-color-text-secondary)]">
              {p('supplierSyncSubtitle')}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded border border-[var(--ant-color-border-secondary)] p-3">
                <div className="mb-1 text-xs font-semibold text-[var(--ant-color-text-secondary)]">
                  {p('supplierSyncOld')}
                </div>
                <div className="font-medium">
                  {syncPreview.preview.oldAccountName || '—'}
                </div>
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {syncPreview.preview.oldBankName || '—'} ·{' '}
                  <span className="font-mono">
                    {syncPreview.preview.oldAccountNo || '—'}
                  </span>
                </div>
              </div>
              <div className="rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
                <div className="mb-1 text-xs font-semibold text-[var(--ant-color-primary-text)]">
                  {p('supplierSyncNew')}
                </div>
                <div className="font-medium">
                  {syncPreview.preview.newAccountName || '—'}
                </div>
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {syncPreview.preview.newBankName || '—'} ·{' '}
                  <span className="font-mono">
                    {syncPreview.preview.newAccountNo || '—'}
                  </span>
                </div>
              </div>
            </div>
            <Alert showIcon type="info" title={p('supplierSyncNotice')} />
            <GridTable
              minimum={620}
              alignRight={[2]}
              headers={[
                p('payColDoc'),
                p('scheduleStage'),
                p('payColLocked'),
                p('bankInfo'),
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
                    <div>{item.accountName || '—'}</div>
                    <div className={styles.muted}>
                      {item.bankName || '—'} ·{' '}
                      <span className="font-mono">{item.accountNo || '—'}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </GridTable>
          </div>
        </Modal>
      )}
    </>
  );
}
