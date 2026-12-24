import { SearchOutlined } from '@ant-design/icons';
import { Button, DatePicker, Input, Select } from 'antd';
import type { Dayjs } from 'dayjs';
import type { RefObject } from 'react';
import { Field } from '@/components/Field';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { usePurchaseText } from '../shared/ui';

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
  const p = usePurchaseText();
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
          <h3 className="m-0 text-base font-semibold">{p('basicInfoCard')}</h3>
          <div className={`${styles.muted} mt-1`}>
            {mode === 'create'
              ? p('basicInfoSubtitleNew')
              : p('basicInfoSubtitleEdit')}
          </div>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <div>
          <Field label={p('linkedOrder')}>
            {() => (
              <div className="flex gap-1.5">
                <Button
                  ref={orderTriggerRef}
                  className="flex-1 justify-start overflow-hidden text-ellipsis"
                  icon={<SearchOutlined aria-hidden="true" />}
                  disabled={mode !== 'create'}
                  onClick={onPickOrder}
                >
                  {linkedOrderLabel || p('selectOrderPlaceholder')}
                </Button>
                {mode === 'create' && linkedOrderId && (
                  <Button onClick={onClearOrder}>
                    {p('clearLinkedOrder')}
                  </Button>
                )}
              </div>
            )}
          </Field>
          <div className={`${styles.muted} mt-1`}>{p('linkedOrderHint')}</div>
        </div>

        <Field label={p('colSupplier')} required>
          {(id) => (
            <Select
              id={id}
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={p('colSupplier')}
              value={supplierId || undefined}
              options={supplierOptions}
              onChange={onSupplierChange}
            />
          )}
        </Field>

        <div>
          <Field label={p('purchaser')}>
            {(id) => <Input id={id} disabled value={purchaserLabel} />}
          </Field>
          <div className={`${styles.muted} mt-1`}>{p('purchaserHint')}</div>
        </div>

        <Field label={p('businessDate')} required>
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

        <Field label={p('externalNumber')}>
          {(id) => (
            <Input
              id={id}
              maxLength={128}
              placeholder={p('externalNumberPlaceholder')}
              value={externalNumber}
              onChange={(e) => onExternalNumberChange(e.target.value)}
            />
          )}
        </Field>

        <Field label={p('purchaseRemark')}>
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
