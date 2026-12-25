import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useMutation } from '@tanstack/react-query';
import {
  Alert,
  App,
  DatePicker,
  Input,
  Modal,
  Select,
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
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import VoucherUpload, {
  toUploadFiles,
  uploadedIds,
  uploadsReady,
} from '@/pages/finance-manager/VoucherUpload';
import { savePurchaseReceipt } from '@/services/purchase/purchaseOrderReceipt';
import { PURCHASE_VOUCHER_MODEL } from '@/services/system/attachment';
import { errorMessage } from '@/utils/error';
import {
  receiptNeedsRemark,
  validateNonNegativeDecimal,
} from '../shared/model';

type ReceiptDraftRow = {
  purchaseItemId: Purchase.Id;
  productName: string;
  specification?: string | null;
  unitName?: string | null;
  quantityScale?: number | null;
  orderedQuantity: number;
  quantity: string;
  qualityPassed: boolean;
};

export default function PurchaseOrderReceiptModal({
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

  const existing = order.receipt;
  const approvedItems = order.currentRevision?.items ?? [];

  const [receivedDate, setReceivedDate] = useState<Dayjs>(
    existing?.receivedDate ? dayjs(existing.receivedDate) : dayjs(),
  );
  // 已有验收记录时必须保留上次实际填写的数量、质量与说明，严禁自动重置为采购数量。
  const [rows, setRows] = useState<ReceiptDraftRow[]>(() => {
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
        quantityScale: item.quantityScale,
        orderedQuantity: item.quantity,
        quantity: prev != null ? String(prev.quantity) : String(item.quantity),
        qualityPassed: prev != null ? prev.qualityPassed : true,
      };
    });
  });
  const [remark, setRemark] = useState(existing?.remark ?? '');
  const [files, setFiles] = useState<UploadFile[]>(() =>
    toUploadFiles(existing?.attachments),
  );
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);

  const overallQuality = rows.every((r) => r.qualityPassed) ? 'PASS' : 'FAIL';
  const needsRemark = receiptNeedsRemark(rows);

  const mutation = useMutation({
    mutationFn: () => {
      if (!receivedDate || receivedDate.isAfter(dayjs(), 'day')) {
        throw new Error(
          t('purchase.receiptDateRequired', '请选择实际收货日期且不得晚于今日'),
        );
      }
      const parsedItems: Purchase.PurchaseOrderReceiptSaveInput['items'] = [];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const maxScale = row.quantityScale != null ? row.quantityScale : 2;
        const checked = validateNonNegativeDecimal(row.quantity, maxScale);
        if (!checked.ok) {
          throw new Error(
            checked.reason === 'scale'
              ? t(
                  'purchase.validationItemQtyScale',
                  '第 {index} 行数量最多允许 {scale} 位小数，禁止自动舍入',
                  {
                    index: i + 1,
                    scale: checked.maxScale,
                  },
                )
              : t(
                  'purchase.validationItemQtyInvalid',
                  '第 {index} 行数量必须大于 0',
                  { index: i + 1 },
                ),
          );
        }
        parsedItems.push({
          purchaseItemId: row.purchaseItemId,
          quantity: checked.value,
          qualityPassed: row.qualityPassed,
        });
      }
      if (needsRemark && !remark.trim()) {
        throw new Error(
          t(
            'purchase.receiptRemarkRequired',
            '存在数量差异或质量异常时，必须填写异常 / 处理说明',
          ),
        );
      }
      if (!uploadsReady(files)) {
        throw new Error(
          t('purchase.receiptVoucherRequired', '请上传验收凭证并等待上传完成'),
        );
      }
      const payload: Purchase.PurchaseOrderReceiptSaveInput = {
        purchaseOrderId: order.id,
        version: existing?.version,
        receivedDate: receivedDate.format('YYYY-MM-DD'),
        remark: remark.trim() || null,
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
      return savePurchaseReceipt({
        ...payload,
        requestId: submission.requestId,
      });
    },
    onSuccess: () => {
      message.success(t('purchase.receiptSaved', '收货验收已保存'));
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

  const columns: ProColumns<ReceiptDraftRow>[] = [
    {
      title: t('purchase.itemName', '采购项名称'),
      key: 'productName',
      search: false,
      render: (_, row) => (
        <>
          <strong>{row.productName}</strong>
          {row.specification && (
            <div className={styles.muted}>{row.specification}</div>
          )}
        </>
      ),
    },
    {
      title: t('purchase.orderedQty', '采购数量'),
      key: 'orderedQuantity',
      search: false,
      className: 'whitespace-nowrap',
      render: (_, row) => `${row.orderedQuantity} ${row.unitName || ''}`,
    },
    {
      title: `${t('purchase.receivedQty', '实收 / 完成数量')} *`,
      key: 'quantity',
      search: false,
      render: (_, row) => (
        <Input
          className="w-[130px]"
          inputMode="decimal"
          suffix={row.unitName || undefined}
          value={row.quantity}
          onChange={(e) => {
            const nextVal = e.target.value;
            setRows((prev) =>
              prev.map((item) =>
                item.purchaseItemId === row.purchaseItemId
                  ? { ...item, quantity: nextVal }
                  : item,
              ),
            );
            setDirty(true);
          }}
        />
      ),
    },
    {
      title: t('purchase.qualityStatus', '规格及质量'),
      key: 'qualityPassed',
      search: false,
      render: (_, row) => (
        <Select
          className="w-[160px]"
          value={row.qualityPassed ? 'PASS' : 'FAIL'}
          options={[
            {
              value: 'PASS',
              label: t('purchase.qualityPassed', '符合采购约定'),
            },
            {
              value: 'FAIL',
              label: t('purchase.qualityFailed', '存在规格 / 质量问题'),
            },
          ]}
          onChange={(val) => {
            setRows((prev) =>
              prev.map((item) =>
                item.purchaseItemId === row.purchaseItemId
                  ? { ...item, qualityPassed: val === 'PASS' }
                  : item,
              ),
            );
            setDirty(true);
          }}
        />
      ),
    },
  ];

  return (
    <Modal
      open
      destroyOnHidden
      width="min(820px, calc(100vw - 32px))"
      styles={{
        body: { maxHeight: 'calc(100dvh - 200px)', overflowY: 'auto' },
      }}
      title={
        existing
          ? t('purchase.updateReceipt', '更新收货验收')
          : t('purchase.recordReceipt', '登记收货验收')
      }
      onCancel={close}
      onOk={() => {
        setError(undefined);
        mutation.mutate();
      }}
      okText={t('purchase.save', '保存')}
      cancelText={t('purchase.cancel', '取消')}
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
    >
      <div className={styles.stack} inert={mutation.isPending}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('purchase.receivedDate', '实际收货日期')} required>
            {(id) => (
              <DatePicker
                id={id}
                className="w-full"
                format="YYYY-MM-DD"
                value={receivedDate}
                disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                onChange={(val) => {
                  if (val) {
                    setReceivedDate(val);
                    setDirty(true);
                  }
                }}
              />
            )}
          </Field>
          <Field label={t('purchase.qualityStatus', '规格及质量')} required>
            {(id) => (
              <Select
                id={id}
                value={overallQuality}
                options={[
                  {
                    value: 'PASS',
                    label: t('purchase.qualityPassed', '符合采购约定'),
                  },
                  {
                    value: 'FAIL',
                    label: t('purchase.qualityFailed', '存在规格 / 质量问题'),
                  },
                ]}
                onChange={(val) => {
                  const passed = val === 'PASS';
                  setRows((prev) =>
                    prev.map((item) => ({ ...item, qualityPassed: passed })),
                  );
                  setDirty(true);
                }}
              />
            )}
          </Field>
        </div>

        <ProTable<ReceiptDraftRow>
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
          scroll={{ x: 620 }}
        />

        <Field
          label={t('purchase.receiptRemark', '异常 / 处理说明')}
          required={needsRemark}
        >
          {(id) => (
            <Input.TextArea
              id={id}
              rows={3}
              maxLength={1024}
              value={remark}
              onChange={(e) => {
                setRemark(e.target.value);
                setDirty(true);
              }}
            />
          )}
        </Field>

        <Field label={t('purchase.receiptVoucher', '验收凭证')} required>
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
