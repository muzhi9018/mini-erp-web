import { useMutation } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Modal,
  Radio,
  type UploadFile,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { Field } from '@/components/Field';
import { GridTable } from '@/components/GridTable';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  centsText,
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
  parseAmountResult,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import {
  checkPurchaseInvoice,
  savePurchaseInvoice,
} from '@/services/purchase/purchaseOrderInvoice';
import { PURCHASE_VOUCHER_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';
import {
  calcLineAmountCents,
  checkInvoiceTotalSum,
  validateNonNegativeDecimal,
} from '../shared/model';
import { usePurchaseText } from '../shared/ui';

type InvoiceDraftRow = {
  purchaseItemId: Purchase.Id;
  productName: string;
  specification?: string | null;
  unitName?: string | null;
  orderedQuantity: number;
  orderedUnitPrice: number;
  quantity: string;
  unitPrice: string;
};

export function PurchaseOrderInvoiceModal({
  order,
  onCancel,
  onSaved,
}: {
  order: Purchase.PurchaseOrder;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  useRestoreFocus();

  const existing = order.invoice;
  const rev = order.currentRevision;
  const approvedItems = rev?.items ?? [];

  const [invoiceNumber, setInvoiceNumber] = useState(
    existing?.invoiceNumber ?? '',
  );
  const [invoiceDate, setInvoiceDate] = useState<Dayjs>(
    existing?.invoiceDate ? dayjs(existing.invoiceDate) : dayjs(),
  );
  const [companyName, setCompanyName] = useState(
    existing?.companyName ?? '築綠',
  );
  const [supplierName, setSupplierName] = useState(
    existing?.supplierName ?? rev?.supplierName ?? '',
  );
  const [totalAmount, setTotalAmount] = useState(
    existing?.totalAmount != null
      ? String(existing.totalAmount)
      : rev?.totalAmount != null
        ? String(rev.totalAmount)
        : '',
  );
  const [rows, setRows] = useState<InvoiceDraftRow[]>(() => {
    const byItem = new Map(
      (existing?.items ?? []).map((item) => [
        String(item.purchaseItemId),
        item,
      ]),
    );
    return approvedItems.map((item) => {
      const prev = byItem.get(String(item.id));
      return {
        purchaseItemId: String(item.id ?? ''),
        productName: item.productName,
        specification: item.specification,
        unitName: item.unitName,
        orderedQuantity: item.quantity,
        orderedUnitPrice: item.unitPrice,
        quantity: prev != null ? String(prev.quantity) : String(item.quantity),
        unitPrice:
          prev != null ? String(prev.unitPrice) : String(item.unitPrice),
      };
    });
  });
  const [files, setFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(existing?.attachments),
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const sumCheck = checkInvoiceTotalSum(rows, totalAmount);

  const mutation = useMutation({
    mutationFn: () => {
      if (!invoiceNumber.trim()) {
        throw new Error(`${p('invoiceNumber')} *`);
      }
      if (!invoiceDate) {
        throw new Error(`${p('invoiceDate')} *`);
      }
      if (!companyName.trim()) {
        throw new Error(`${p('invoiceCompanyName')} *`);
      }
      if (!supplierName.trim()) {
        throw new Error(`${p('invoiceSupplierName')} *`);
      }
      const totalRes = parseAmountResult(totalAmount, { positive: true });
      if (totalRes.value == null) {
        throw new Error(`${p('invoiceTotalAmount')} *`);
      }
      const parsedItems: Purchase.PurchaseOrderInvoiceSaveInput['items'] = [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const qtyRes = validateNonNegativeDecimal(row.quantity, 6);
        if (!qtyRes.ok) {
          throw new Error(p('validationItemQtyInvalid', { index: i + 1 }));
        }
        const priceRes = validateNonNegativeDecimal(row.unitPrice, 6);
        if (!priceRes.ok) {
          throw new Error(p('validationItemPriceInvalid', { index: i + 1 }));
        }
        parsedItems.push({
          purchaseItemId: row.purchaseItemId,
          quantity: qtyRes.value,
          unitPrice: priceRes.value,
        });
      }
      const check = checkInvoiceTotalSum(rows, totalAmount);
      if (!check.ok) {
        throw new Error(
          p('invoiceTotalMismatch', {
            sum: check.sumCents != null ? cny(centsText(check.sumCents)) : '—',
            total:
              check.totalCents != null ? cny(centsText(check.totalCents)) : '—',
          }),
        );
      }
      if (!uploadsReady(files)) {
        throw new Error(`${p('invoiceVoucher')} *`);
      }

      const payload: Purchase.PurchaseOrderInvoiceSaveInput = {
        purchaseOrderId: order.id,
        version: existing?.version,
        invoiceNumber: invoiceNumber.trim(),
        invoiceDate: invoiceDate.format('YYYY-MM-DD'),
        companyName: companyName.trim(),
        supplierName: supplierName.trim(),
        totalAmount: totalRes.value,
        attachmentIds: uploadedIds(files),
        items: parsedItems,
      };
      const submission = nextSubmissionSafely(submissionRef.current, payload);
      if (!submission) throw new Error(p('randomUnavailable'));
      submissionRef.current = submission;
      return savePurchaseInvoice({
        ...payload,
        requestId: submission.requestId,
      });
    },
    onSuccess: () => {
      message.success(p('invoiceSaved'));
      allowNavigation();
      onSaved();
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
      );
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  return (
    <Modal
      open
      destroyOnHidden
      width="min(880px, calc(100vw - 32px))"
      styles={{
        body: { maxHeight: 'calc(100dvh - 200px)', overflowY: 'auto' },
      }}
      title={existing ? p('updateInvoice') : p('registerInvoice')}
      onCancel={close}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[var(--ant-color-text-secondary)]">
            {p('itemsTotalLabel')}：
            <strong
              className={
                sumCheck.ok
                  ? 'text-[var(--ant-color-success)]'
                  : 'text-[var(--ant-color-error)]'
              }
            >
              {sumCheck.sumCents != null
                ? cny(centsText(sumCheck.sumCents))
                : '—'}
            </strong>
          </div>
          <div className="flex gap-2">
            <Button onClick={close} disabled={mutation.isPending}>
              {p('cancel')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              onClick={() => {
                setError(undefined);
                mutation.mutate();
              }}
            >
              {p('save')}
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <Alert
          showIcon
          type="info"
          title={
            rev?.invoiceRequired
              ? p('invoiceRequiredYesHint')
              : p('invoiceRequiredNoHint')
          }
        />

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <Field label={p('invoiceNumber')} required>
            {(id) => (
              <Input
                id={id}
                maxLength={128}
                value={invoiceNumber}
                onChange={(e) => {
                  setInvoiceNumber(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field label={p('invoiceDate')} required>
            {(id) => (
              <DatePicker
                id={id}
                className="w-full"
                format="YYYY-MM-DD"
                value={invoiceDate}
                onChange={(val) => {
                  if (val) {
                    setInvoiceDate(val);
                    setDirty(true);
                  }
                }}
              />
            )}
          </Field>
          <Field label={p('invoiceTotalAmount')} required>
            {(id) => (
              <Input
                id={id}
                prefix="¥"
                inputMode="decimal"
                value={totalAmount}
                onChange={(e) => {
                  setTotalAmount(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field label={p('invoiceCompanyName')} required>
            {(id) => (
              <Input
                id={id}
                maxLength={256}
                value={companyName}
                onChange={(e) => {
                  setCompanyName(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <div className="md:col-span-2">
            <Field label={p('invoiceSupplierName')} required>
              {(id) => (
                <Input
                  id={id}
                  maxLength={128}
                  value={supplierName}
                  onChange={(e) => {
                    setSupplierName(e.target.value);
                    setDirty(true);
                  }}
                />
              )}
            </Field>
          </div>
        </div>

        <GridTable
          minimum={680}
          alignRight={[3]}
          headers={[
            p('itemName'),
            `${p('invoiceLineQty')} *`,
            `${p('invoiceLinePrice')} *`,
            p('invoiceLineAmount'),
          ]}
        >
          {rows.map((row) => {
            const lineCents = calcLineAmountCents(row.quantity, row.unitPrice);
            return (
              <tr key={String(row.purchaseItemId)}>
                <td>
                  <strong>{row.productName}</strong>
                  <div className={styles.muted}>
                    {p('orderedQty')}: {row.orderedQuantity}{' '}
                    {row.unitName || ''} · {cny(row.orderedUnitPrice)}
                  </div>
                </td>
                <td>
                  <Input
                    className="w-[120px]"
                    inputMode="decimal"
                    value={row.quantity}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((item) =>
                          item.purchaseItemId === row.purchaseItemId
                            ? { ...item, quantity: val }
                            : item,
                        ),
                      );
                      setDirty(true);
                    }}
                  />
                </td>
                <td>
                  <Input
                    className="w-[140px]"
                    prefix="¥"
                    inputMode="decimal"
                    value={row.unitPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((item) =>
                          item.purchaseItemId === row.purchaseItemId
                            ? { ...item, unitPrice: val }
                            : item,
                        ),
                      );
                      setDirty(true);
                    }}
                  />
                </td>
                <td className="quote-right whitespace-nowrap">
                  {lineCents != null ? cny(centsText(lineCents)) : '—'}
                </td>
              </tr>
            );
          })}
        </GridTable>

        <Field label={p('invoiceVoucher')} required>
          {() => (
            <VoucherUpload
              model={PURCHASE_VOUCHER_MODEL}
              files={files}
              onChange={(nextFiles) => {
                setFiles(nextFiles);
                setDirty(true);
              }}
            />
          )}
        </Field>

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}

export function PurchaseOrderInvoiceCheckModal({
  order,
  invoice,
  onCancel,
  onSaved,
}: {
  order: Purchase.PurchaseOrder;
  invoice: Purchase.PurchaseOrderInvoice;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  useRestoreFocus();
  const [headerMatched, setHeaderMatched] = useState(true);
  const [reason, setReason] = useState(invoice.differenceReason ?? '');
  const [error, setError] = useState<string>();
  const dirty = !headerMatched || reason !== (invoice.differenceReason ?? '');

  const mutation = useMutation({
    mutationFn: () => {
      if (!headerMatched && !reason.trim()) {
        throw new Error(p('invoiceCheckMismatchRequired'));
      }
      return checkPurchaseInvoice({
        id: invoice.id,
        purchaseOrderId: order.id,
        version: invoice.version,
        headerMatched,
        differenceReason: headerMatched ? null : reason.trim(),
      });
    },
    onSuccess: () => {
      message.success(p('invoiceChecked'));
      allowNavigation();
      onSaved();
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
      );
    },
  });
  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  return (
    <Modal
      open
      destroyOnHidden
      width="min(620px, calc(100vw - 32px))"
      styles={{
        body: { maxHeight: 'calc(100dvh - 200px)', overflowY: 'auto' },
      }}
      title={p('checkInvoice')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={p('confirm')}
      cancelText={p('cancel')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <dl className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('invoiceNumber')}
            </dt>
            <dd className="m-0 font-mono">{invoice.invoiceNumber}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('invoiceTotalAmount')}
            </dt>
            <dd className="m-0 font-semibold">{cny(invoice.totalAmount)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('invoiceCompanyName')}
            </dt>
            <dd className="m-0">{invoice.companyName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('invoiceSupplierName')}
            </dt>
            <dd className="m-0">{invoice.supplierName}</dd>
          </div>
        </dl>

        <Radio.Group
          value={headerMatched}
          onChange={(e) => setHeaderMatched(Boolean(e.target.value))}
          className="grid gap-2"
        >
          <Radio value={true}>{p('invoiceHeaderMatched')}</Radio>
          <Radio value={false}>{p('invoiceMismatch')}</Radio>
        </Radio.Group>

        {!headerMatched && (
          <Field label={p('invoiceCheckMismatchReason')} required>
            {(id) => (
              <Input.TextArea
                id={id}
                rows={3}
                maxLength={1024}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </Field>
        )}

        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
