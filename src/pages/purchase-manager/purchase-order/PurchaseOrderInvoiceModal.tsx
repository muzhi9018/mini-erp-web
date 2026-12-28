import { type ProColumns, ProTable } from '@ant-design/pro-components';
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
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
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
import { currencySymbol } from '@/utils/money';
import {
  calcLineAmountCents,
  checkInvoiceTotalSum,
  validateNonNegativeDecimal,
} from '../shared/model';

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
  const t = useI18n();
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
        throw new Error(`${t('purchase.invoiceNumber', '发票编号')} *`);
      }
      if (!invoiceDate) {
        throw new Error(`${t('purchase.invoiceDate', '发票日期')} *`);
      }
      if (!companyName.trim()) {
        throw new Error(
          `${t('purchase.invoiceCompanyName', '发票公司抬头')} *`,
        );
      }
      if (!supplierName.trim()) {
        throw new Error(`${t('purchase.invoiceSupplierName', '发票供应商')} *`);
      }
      const totalRes = parseAmountResult(totalAmount, { positive: true });
      if (totalRes.value == null) {
        throw new Error(
          `${t('purchase.invoiceTotalAmount', '发票全额（CNY）')} *`,
        );
      }
      const parsedItems: Purchase.PurchaseOrderInvoiceSaveInput['items'] = [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const qtyRes = validateNonNegativeDecimal(row.quantity, 6);
        if (!qtyRes.ok) {
          throw new Error(
            t(
              'purchase.validationItemQtyInvalid',
              '第 {index} 行数量必须大于 0',
              { index: i + 1 },
            ),
          );
        }
        const priceRes = validateNonNegativeDecimal(row.unitPrice, 6);
        if (!priceRes.ok) {
          throw new Error(
            t(
              'purchase.validationItemPriceInvalid',
              '第 {index} 行采购单价须为不小于 0 且最多 2 位小数的金额',
              { index: i + 1 },
            ),
          );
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
          t(
            'purchase.invoiceTotalMismatch',
            '逐行发票金额合计（{sum}）必须等于发票全额（{total}），请核对每行数量与单价',
            {
              sum:
                check.sumCents != null ? cny(centsText(check.sumCents)) : '—',
              total:
                check.totalCents != null
                  ? cny(centsText(check.totalCents))
                  : '—',
            },
          ),
        );
      }
      if (!uploadsReady(files)) {
        throw new Error(`${t('purchase.invoiceVoucher', '发票凭证')} *`);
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
      if (!submission)
        throw new Error(
          t(
            'purchase.randomUnavailable',
            '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
          ),
        );
      submissionRef.current = submission;
      return savePurchaseInvoice({
        ...payload,
        requestId: submission.requestId,
      });
    },
    onSuccess: () => {
      message.success(t('purchase.invoiceSaved', '发票资料已保存'));
      allowNavigation();
      onSaved();
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
      );
    },
  });

  const { allowNavigation, close } = useDirtyClose(
    dirty,
    mutation.isPending,
    onCancel,
  );

  const columns: ProColumns<InvoiceDraftRow>[] = [
    {
      title: t('purchase.itemName', '采购项名称'),
      key: 'productName',
      search: false,
      render: (_, row) => (
        <>
          <strong>{row.productName}</strong>
          <div className={styles.muted}>
            {t('purchase.orderedQty', '采购数量')}: {row.orderedQuantity}{' '}
            {row.unitName || ''} · {cny(row.orderedUnitPrice)}
          </div>
        </>
      ),
    },
    {
      title: `${t('purchase.invoiceLineQty', '发票数量')} *`,
      key: 'quantity',
      search: false,
      render: (_, row) => (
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
      ),
    },
    {
      title: `${t('purchase.invoiceLinePrice', '发票单价（CNY）')} *`,
      key: 'unitPrice',
      search: false,
      render: (_, row) => (
        <Input
          className="w-[140px]"
          prefix={currencySymbol('CNY')}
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
      ),
    },
    {
      title: t('purchase.invoiceLineAmount', '发票小计（CNY）'),
      key: 'lineAmount',
      align: 'right',
      search: false,
      className: 'whitespace-nowrap',
      render: (_, row) => {
        const lineCents = calcLineAmountCents(row.quantity, row.unitPrice);
        return lineCents != null ? cny(centsText(lineCents)) : '—';
      },
    },
  ];

  return (
    <Modal
      open
      destroyOnHidden
      width="min(880px, calc(100vw - 32px))"
      styles={{
        body: { maxHeight: 'calc(100dvh - 200px)', overflowY: 'auto' },
      }}
      title={
        existing
          ? t('purchase.updateInvoice', '补正发票')
          : t('purchase.registerInvoice', '登记发票')
      }
      onCancel={close}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.itemsTotalLabel', '采购项合计（CNY）')}：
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
              {t('purchase.cancel', '取消')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              onClick={() => {
                setError(undefined);
                mutation.mutate();
              }}
            >
              {t('purchase.save', '保存')}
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
              ? t(
                  'purchase.invoiceRequiredYesHint',
                  '本采购已约定见票付款，订金以外的供应商付款须先完成发票核对。',
                )
              : t(
                  'purchase.invoiceRequiredNoHint',
                  '本采购未约定见票付款，发票后补不阻断已满足条件的付款与报销。',
                )
          }
        />

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <Field label={t('purchase.invoiceNumber', '发票编号')} required>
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
          <Field label={t('purchase.invoiceDate', '发票日期')} required>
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
          <Field
            label={t('purchase.invoiceTotalAmount', '发票全额（CNY）')}
            required
          >
            {(id) => (
              <Input
                id={id}
                prefix={currencySymbol('CNY')}
                inputMode="decimal"
                value={totalAmount}
                onChange={(e) => {
                  setTotalAmount(e.target.value);
                  setDirty(true);
                }}
              />
            )}
          </Field>
          <Field
            label={t('purchase.invoiceCompanyName', '发票公司抬头')}
            required
          >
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
            <Field
              label={t('purchase.invoiceSupplierName', '发票供应商')}
              required
            >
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

        <ProTable<InvoiceDraftRow>
          className="erp-table-custom"
          rowKey={(row) => String(row.purchaseItemId)}
          columns={columns}
          dataSource={rows}
          search={false}
          options={false}
          dateFormatter="string"
          pagination={false}
          toolBarRender={false}
          cardProps={false}
          scroll={{ x: 680 }}
        />

        <Field label={t('purchase.invoiceVoucher', '发票凭证')} required>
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
  const t = useI18n();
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
        throw new Error(
          t(
            'purchase.invoiceCheckMismatchRequired',
            '判定不一致时必须填写差异原因',
          ),
        );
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
      message.success(t('purchase.invoiceChecked', '财务核票结果已保存'));
      allowNavigation();
      onSaved();
    },
    onError: (cause) => {
      setError(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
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
      title={t('purchase.checkInvoice', '财务核票')}
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={t('purchase.confirm', '确认')}
      cancelText={t('purchase.cancel', '取消')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <dl className="grid gap-2 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.invoiceNumber', '发票编号')}
            </dt>
            <dd className="m-0 font-mono">{invoice.invoiceNumber}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.invoiceTotalAmount', '发票全额（CNY）')}
            </dt>
            <dd className="m-0 font-semibold">{cny(invoice.totalAmount)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.invoiceCompanyName', '发票公司抬头')}
            </dt>
            <dd className="m-0">{invoice.companyName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.invoiceSupplierName', '发票供应商')}
            </dt>
            <dd className="m-0">{invoice.supplierName}</dd>
          </div>
        </dl>

        <Radio.Group
          value={headerMatched}
          onChange={(e) => setHeaderMatched(Boolean(e.target.value))}
          className="grid gap-2"
        >
          <Radio value={true}>
            {t(
              'purchase.invoiceHeaderMatched',
              '发票抬头及票面核心信息与本公司/采购一致',
            )}
          </Radio>
          <Radio value={false}>
            {t('purchase.invoiceMismatch', '差异待处理')}
          </Radio>
        </Radio.Group>

        {!headerMatched && (
          <Field
            label={t('purchase.invoiceCheckMismatchReason', '核票差异原因')}
            required
          >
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
