import { SearchOutlined } from '@ant-design/icons';
import { Button, DatePicker, Input, Select } from 'antd';
import type { Dayjs } from 'dayjs';
import type { RefObject } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';

export function PurchaseOrderBasicFields({
  mode,
  linkedOrderId,
  linkedOrderLabel,
  orderTriggerRef,
  onPickOrder,
  onClearOrder,
  supplierId,
  supplierOptions,
  onSupplierChange,
  purchaserLabel,
  businessDate,
  onBusinessDateChange,
  externalNumber,
  onExternalNumberChange,
  remark,
  onRemarkChange,
}: {
  mode: 'create' | 'edit' | 'change';
  linkedOrderId: Purchase.Id | null;
  linkedOrderLabel: string;
  orderTriggerRef: RefObject<HTMLButtonElement | null>;
  onPickOrder: () => void;
  onClearOrder: () => void;
  supplierId: string;
  supplierOptions: { value: string; label: string }[];
  onSupplierChange: (value: string) => void;
  purchaserLabel: string;
  businessDate: Dayjs;
  onBusinessDateChange: (value: Dayjs) => void;
  externalNumber: string;
  onExternalNumberChange: (value: string) => void;
  remark: string;
  onRemarkChange: (value: string) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <section className={`${styles.panel} ${styles.padded}`}>
      <div className="mb-3 flex items-start gap-3">
        <span
          className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-[var(--ant-color-primary)]"
          style={{ background: 'var(--ant-color-primary-bg)' }}
          aria-hidden="true"
        >
          1
        </span>
        <div>
          <h3 className="m-0 text-base font-semibold">
            {t('purchase.basicInfoCard', '基本信息')}
          </h3>
          <div className={`${styles.muted} mt-1`}>
            {mode === 'create'
              ? t(
                  'purchase.basicInfoSubtitleNew',
                  '草稿不提前取正式号，首次成功提交审批取得 PO-YYYYMMDD-流水',
                )
              : t(
                  'purchase.basicInfoSubtitleEdit',
                  '单号 {number} · 可独立维护明细与付款约定',
                )}
          </div>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <div>
          <Field label={t('purchase.linkedOrder', '关联订单（选填）')}>
            {() => (
              <div className="flex gap-1.5">
                <Button
                  ref={orderTriggerRef}
                  className="flex-1 justify-start overflow-hidden text-ellipsis"
                  icon={<SearchOutlined aria-hidden="true" />}
                  disabled={mode !== 'create'}
                  onClick={onPickOrder}
                >
                  {linkedOrderLabel ||
                    t(
                      'purchase.selectOrderPlaceholder',
                      '点击选择关联销售订单（留空则为独立采购）',
                    )}
                </Button>
                {mode === 'create' && linkedOrderId && (
                  <Button onClick={onClearOrder}>
                    {t('purchase.clearLinkedOrder', '清除关联')}
                  </Button>
                )}
              </div>
            )}
          </Field>
          <div className={`${styles.muted} mt-1`}>
            {t(
              'purchase.linkedOrderHint',
              '可不关联订单独立采购；选择订单仅作追溯并带入商品，不回写订单。',
            )}
          </div>
        </div>

        <Field label={t('purchase.colSupplier', '供应商')} required>
          {(id) => (
            <Select
              id={id}
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={t('purchase.colSupplier', '供应商')}
              value={supplierId || undefined}
              options={supplierOptions}
              onChange={onSupplierChange}
            />
          )}
        </Field>

        <div>
          <Field label={t('purchase.purchaser', '采购人')}>
            {(id) => <Input id={id} disabled value={purchaserLabel} />}
          </Field>
          <div className={`${styles.muted} mt-1`}>
            {t(
              'purchase.purchaserHint',
              '系统记录实际创建者，后续维护不改变归属。',
            )}
          </div>
        </div>

        <Field label={t('purchase.businessDate', '业务日期')} required>
          {(id) => (
            <DatePicker
              id={id}
              className="w-full"
              format="YYYY-MM-DD"
              value={businessDate}
              onChange={(val) => {
                if (val) onBusinessDateChange(val);
              }}
            />
          )}
        </Field>

        <Field label={t('purchase.externalNumber', '第三方采购单号')}>
          {(id) => (
            <Input
              id={id}
              maxLength={128}
              placeholder={t(
                'purchase.externalNumberPlaceholder',
                '如 1688 / 淘宝 / 供应商平台单号（选填）',
              )}
              value={externalNumber}
              onChange={(e) => onExternalNumberChange(e.target.value)}
            />
          )}
        </Field>

        <Field label={t('purchase.purchaseRemark', '采购备注')}>
          {(id) => (
            <Input
              id={id}
              maxLength={1024}
              value={remark}
              onChange={(e) => onRemarkChange(e.target.value)}
            />
          )}
        </Field>
      </div>
    </section>
  );
}
