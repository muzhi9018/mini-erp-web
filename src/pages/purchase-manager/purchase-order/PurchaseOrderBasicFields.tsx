import { SearchOutlined } from '@ant-design/icons';
import { DatePicker, Input, Select } from 'antd';
import type { Dayjs } from 'dayjs';
import type { RefObject } from 'react';
import { Field } from '@/components/Field';
import { useI18n } from '@/hooks/useI18n';
import { usePurchaseFormModalStyles } from './purchaseFormModal.style';

export function PurchaseOrderBasicFields({
  mode,
  orderNumber,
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
  orderNumber?: string;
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
  const { styles, cx } = usePurchaseFormModalStyles();
  const orderLocked = mode !== 'create';
  const [linkedOrderNum, ...linkedRest] = linkedOrderLabel
    ? linkedOrderLabel.split(' · ')
    : [''];
  const linkedOrderCustomer = linkedRest.join(' · ');

  return (
    <section className={styles.card} aria-labelledby="po-base-title">
      <header className={styles.cardHead}>
        <div className={styles.cardTitleWrap}>
          <span className={styles.stepBadge} aria-hidden="true">
            1
          </span>
          <div>
            <h3 id="po-base-title" className={styles.cardTitle}>
              {t('purchase.basicInfoCard', '基本信息')}
            </h3>
            <p className={styles.cardSubtitle}>
              {mode === 'create'
                ? t(
                    'purchase.basicInfoSubtitleNew',
                    '草稿不提前取正式号，首次成功提交审批取得 PO-YYYYMMDD-流水',
                  )
                : t(
                    'purchase.basicInfoSubtitleEdit',
                    '单号 {number} · 可独立维护明细与付款约定',
                    {
                      number:
                        orderNumber ||
                        t('purchase.unnumberedDraft', '未编号草稿'),
                    },
                  )}
            </p>
          </div>
        </div>
      </header>

      <div className={styles.cardBody}>
        <div className={styles.baseGrid}>
          <div className={styles.fieldBlock}>
            <div className={styles.fieldLabelRow}>
              <span>{t('purchase.linkedOrder', '关联订单（选填）')}</span>
              {!orderLocked && linkedOrderId && (
                <button
                  type="button"
                  className={styles.clearLinkBtn}
                  onClick={onClearOrder}
                >
                  {t('purchase.clearLinkedOrder', '清除关联')}
                </button>
              )}
            </div>
            <button
              ref={orderTriggerRef}
              type="button"
              className={styles.orderTrigger}
              disabled={orderLocked}
              aria-haspopup="dialog"
              aria-label={t('purchase.linkedOrder', '关联订单（选填）')}
              title={
                linkedOrderLabel ||
                t(
                  'purchase.linkedOrderHint',
                  '可不关联订单独立采购；选择订单仅作追溯并带入商品，不回写订单。',
                )
              }
              onClick={onPickOrder}
            >
              <span className={styles.orderValue}>
                {linkedOrderNum ? (
                  <>
                    <strong>{linkedOrderNum}</strong>
                    {linkedOrderCustomer && (
                      <span className={styles.orderCustomer}>
                        {linkedOrderCustomer}
                      </span>
                    )}
                  </>
                ) : (
                  <span className={styles.orderPlaceholder}>
                    {t('purchase.selectOrderPlaceholder', '点击选择关联订单…')}
                  </span>
                )}
              </span>
              <span
                className={cx(
                  styles.orderAction,
                  orderLocked && styles.orderActionLocked,
                )}
              >
                {orderLocked ? (
                  t('purchase.selectOrderLocked', '已锁定')
                ) : (
                  <>
                    <SearchOutlined aria-hidden="true" />
                    <span>
                      {linkedOrderId
                        ? t('purchase.selectOrderBtnChange', '更换')
                        : t('purchase.selectOrderBtnChoose', '选择')}
                    </span>
                  </>
                )}
              </span>
            </button>
            <p className={styles.fieldHint}>
              {t(
                'purchase.linkedOrderHint',
                '可不关联订单独立采购；选择订单仅作追溯并带入商品，不回写订单。',
              )}
            </p>
          </div>

          <Field label={t('purchase.colSupplier', '供应商')} required>
            {(id) => (
              <Select
                id={id}
                showSearch={{ optionFilterProp: 'label' }}
                placeholder={t(
                  'purchase.selectSupplierPlaceholder',
                  '请选择供应商',
                )}
                value={supplierId || undefined}
                options={supplierOptions}
                onChange={onSupplierChange}
              />
            )}
          </Field>

          <div className={styles.fieldBlock}>
            <Field label={t('purchase.purchaser', '采购人')}>
              {(id) => (
                <Input
                  id={id}
                  readOnly
                  className={styles.readonlyInput}
                  value={purchaserLabel}
                />
              )}
            </Field>
            <p className={styles.fieldHint}>
              {t(
                'purchase.purchaserHint',
                '系统记录实际创建者，后续维护不改变归属。',
              )}
            </p>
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
                placeholder={t(
                  'purchase.purchaseRemarkPlaceholder',
                  '补充交期、对账或其他采购说明（选填）',
                )}
                value={remark}
                onChange={(e) => onRemarkChange(e.target.value)}
              />
            )}
          </Field>
        </div>
      </div>
    </section>
  );
}
