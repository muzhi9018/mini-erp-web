import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Input, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useDirtyClose } from '@/pages/finance-manager/dirtyClose';
import {
  cleanInput,
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  errorMessage,
  Field,
  GridTable,
} from '@/pages/sales-manager/shared/ui';
import {
  createSupplier,
  previewSupplierSync,
  updateSupplier,
} from '@/services/purchase/supplier';
import {
  SupplierStatusTag,
  stageLabelKey,
  usePurchaseText,
} from '../shared/ui';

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
  const [name, setName] = useState(supplier?.name ?? '');
  const [contactName, setContactName] = useState(supplier?.contactName ?? '');
  const [contactPhone, setContactPhone] = useState(
    supplier?.contactPhone ?? '',
  );
  const [accountName, setAccountName] = useState(supplier?.accountName ?? '');
  const [bankName, setBankName] = useState(supplier?.bankName ?? '');
  const [accountNo, setAccountNo] = useState(supplier?.accountNo ?? '');
  const [error, setError] = useState<string>();
  const [syncPreview, setSyncPreview] =
    useState<Purchase.SupplierSyncPreview>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const dirty = supplier
    ? name !== (supplier.name ?? '') ||
      contactName !== (supplier.contactName ?? '') ||
      contactPhone !== (supplier.contactPhone ?? '') ||
      accountName !== (supplier.accountName ?? '') ||
      bankName !== (supplier.bankName ?? '') ||
      accountNo !== (supplier.accountNo ?? '')
    : Boolean(
        name ||
          contactName ||
          contactPhone ||
          accountName ||
          bankName ||
          accountNo,
      );

  const bankChanged = Boolean(
    supplier &&
      (accountName.trim() !== (supplier.accountName ?? '') ||
        bankName.trim() !== (supplier.bankName ?? '') ||
        accountNo.trim() !== (supplier.accountNo ?? '')),
  );

  const buildPayload = (): Purchase.SupplierCreateInput => ({
    name: name.trim(),
    contactName: cleanInput(contactName) ?? null,
    contactPhone: cleanInput(contactPhone) ?? null,
    accountName: accountName.trim(),
    bankName: bankName.trim(),
    // 严格保留原始文本与前导零，严禁转为数字。
    accountNo: accountNo.trim(),
  });

  const validate = () => {
    if (!name.trim()) {
      setError(p('supplierNameRequired'));
      return false;
    }
    if (!accountName.trim()) {
      setError(p('accountNameRequired'));
      return false;
    }
    if (!bankName.trim()) {
      setError(p('bankNameRequired'));
      return false;
    }
    if (!accountNo.trim()) {
      setError(p('accountNoRequired'));
      return false;
    }
    setError(undefined);
    return true;
  };

  const previewMutation = useMutation({
    mutationFn: (payload: Purchase.SupplierUpdateInput) =>
      previewSupplierSync(payload),
  });

  const saveMutation = useMutation({
    mutationFn: async (opts: {
      syncUnpaidPayments?: boolean;
      syncTargets?: Pick<Purchase.PaymentSyncTarget, 'paymentId' | 'version'>[];
    }) => {
      const base = buildPayload();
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
      } else if (syncPreview?.affectedPayments.length) {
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

  const handlePrimarySave = async () => {
    if (busy || !validate()) return;
    if (!supplier || !bankChanged) {
      saveMutation.mutate({});
      return;
    }
    try {
      const preview = await previewMutation.mutateAsync({
        ...buildPayload(),
        id: supplier.id,
        version: supplier.version,
      });
      if (
        preview.paymentAccountChanged &&
        preview.affectedPayments.length > 0
      ) {
        setSyncPreview(preview);
      } else {
        saveMutation.mutate({ syncUnpaidPayments: false });
      }
    } catch (cause) {
      setError(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
      );
    }
  };

  return (
    <>
      <Modal
        open
        destroyOnHidden
        width={640}
        title={supplier ? p('editSupplier') : p('newSupplier')}
        onCancel={close}
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={close} disabled={busy}>
              {p('cancel')}
            </Button>
            <Button
              type="primary"
              loading={busy}
              onClick={() => void handlePrimarySave()}
            >
              {p('save')}
            </Button>
          </div>
        }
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
              <Field label={p('supplierName')} required>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={128}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <Field label={p('contactName')}>
              {(id) => (
                <Input
                  id={id}
                  maxLength={64}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              )}
            </Field>
            <Field label={p('contactPhone')}>
              {(id) => (
                <Input
                  id={id}
                  maxLength={64}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
              )}
            </Field>
            <div className="col-span-2">
              <Field label={p('accountName')} required>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={128}
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <Field label={p('bankName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              )}
            </Field>
            <Field label={p('accountNo')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={64}
                  className="font-mono"
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                />
              )}
            </Field>
          </div>
          {error && <Alert showIcon type="error" title={error} />}
        </div>
      </Modal>

      {syncPreview && (
        <Modal
          open
          destroyOnHidden
          width={780}
          title={p('supplierSyncTitle')}
          onCancel={() => !saveMutation.isPending && setSyncPreview(undefined)}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                disabled={saveMutation.isPending}
                onClick={() => setSyncPreview(undefined)}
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
                  saveMutation.mutate({ syncUnpaidPayments: false })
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
                    syncUnpaidPayments: true,
                    syncTargets: syncPreview.affectedPayments.map((item) => ({
                      paymentId: item.paymentId,
                      version: item.version,
                    })),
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
                  {syncPreview.oldAccountName || '—'}
                </div>
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {syncPreview.oldBankName || '—'} ·{' '}
                  <span className="font-mono">
                    {syncPreview.oldAccountNo || '—'}
                  </span>
                </div>
              </div>
              <div className="rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
                <div className="mb-1 text-xs font-semibold text-[var(--ant-color-primary-text)]">
                  {p('supplierSyncNew')}
                </div>
                <div className="font-medium">
                  {syncPreview.newAccountName || '—'}
                </div>
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {syncPreview.newBankName || '—'} ·{' '}
                  <span className="font-mono">
                    {syncPreview.newAccountNo || '—'}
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
              {syncPreview.affectedPayments.map((item) => (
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
