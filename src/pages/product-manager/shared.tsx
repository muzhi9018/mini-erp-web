import { ModalForm } from '@ant-design/pro-components';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import {
  Button,
  Form,
  type FormInstance,
  Input,
  InputNumber,
  type PaginationProps,
  Result,
  Select,
  TreeSelect,
} from 'antd';
import type { NamePath } from 'antd/es/form/interface';
import type { ReactNode } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { listUnits } from '@/services/product/unit';
import { useStyles } from './index.style';
import { categoryOptions, unitOptions, validDecimal } from './utils';

export function ProductRecordModal<T extends Record<string, unknown>>({
  title,
  saving,
  initialValues,
  onClose,
  onSave,
  children,
}: {
  title: string;
  saving: boolean;
  initialValues: T;
  onClose: () => void;
  onSave: (values: T) => Promise<unknown>;
  children: ReactNode;
}) {
  const t = useI18n();
  useRestoreFocus();
  return (
    <ModalForm<T>
      open
      disabled={saving}
      width={520}
      title={title}
      initialValues={initialValues}
      grid
      rowProps={{ gutter: 13, style: { marginInline: 0 } }}
      modalProps={{
        destroyOnHidden: true,
        mask: { closable: false },
        closable: !saving,
        keyboard: !saving,
      }}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
      onFinish={async (values) => {
        try {
          await onSave(values);
          return true;
        } catch {
          return false;
        }
      }}
      submitter={{
        searchConfig: {
          submitText: t('product.save', '保存'),
          resetText: t('product.cancel', '取消'),
        },
        submitButtonProps: {
          disabled: saving,
        },
        resetButtonProps: { disabled: saving },
      }}
    >
      {children}
    </ModalForm>
  );
}

export function useDraftPagination(): PaginationProps {
  const t = useI18n();
  const { styles } = useStyles();
  return {
    className: styles.draftPagination,
    simple: { readOnly: true },
    showSizeChanger: false,
    hideOnSinglePage: true,
    itemRender: (_, type, original) => {
      if (type !== 'prev' && type !== 'next') return original;
      return (
        <button type="button" className="ant-pagination-item-link">
          {type === 'prev'
            ? t('product.previousPage', '上一页')
            : t('product.nextPage', '下一页')}
        </button>
      );
    },
  };
}

export { useProductCategories } from './useProductCategories';

export function useProductUnits() {
  const { hasPermission } = useAccess();
  return useQuery({
    queryKey: ['productUnits'],
    queryFn: listUnits,
    enabled: hasPermission('product-manager:product-unit:query'),
  });
}

export function useRefreshProduct(id: Product.Id) {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['productDetail', String(id)] }),
      client.invalidateQueries({ queryKey: ['productSkus', String(id)] }),
      client.invalidateQueries({ queryKey: ['products'] }),
    ]);
  };
}

export { useRestoreFocus } from '@/hooks/useRestoreFocus';
export { useUnsavedChanges } from '@/hooks/useUnsavedChanges';

export function ProductCount({
  children,
  accent = false,
}: {
  children: ReactNode;
  accent?: boolean;
}) {
  const { styles } = useStyles();
  return (
    <span className={`${styles.badge} ${accent ? styles.countBadge : ''}`}>
      {children}
    </span>
  );
}
export function StatusTag({ status }: { status: Product.Status }) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <span
      className={`${styles.badge} ${styles.status}`}
      data-enabled={status === 'ENABLED'}
    >
      {status === 'ENABLED'
        ? t('product.enabled', '启用')
        : t('product.disabled', '停用')}
    </span>
  );
}
export function LoadError({ retry }: { retry: () => void }) {
  const t = useI18n();
  return (
    <Result
      status="error"
      title={t('product.loadError', '加载失败，请重试')}
      extra={<Button onClick={retry}>{t('product.retry', '重试')}</Button>}
    />
  );
}
export function ProductFields({
  categories,
  editing = false,
}: {
  categories: Product.Category[];
  editing?: boolean;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <div className={`${styles.formGrid} grid grid-cols-1 sm:grid-cols-2`}>
      <Form.Item
        name="name"
        label={t('product.name', '商品名称')}
        rules={[
          {
            required: true,
            whitespace: true,
          },
        ]}
      >
        <Input
          maxLength={256}
          placeholder={t('product.namePlaceholder', '例如 两门金属衣柜')}
        />
      </Form.Item>
      <Form.Item
        name="code"
        label={t('product.code', '商品编码')}
        rules={
          editing
            ? []
            : [
                {
                  required: true,
                  whitespace: true,
                },
              ]
        }
        extra={
          editing ? t('product.codeFixed', '编码创建后不可修改。') : undefined
        }
      >
        <Input
          maxLength={64}
          disabled={editing}
          placeholder={
            editing ? undefined : t('product.codePlaceholder', '例如 CAB-002')
          }
        />
      </Form.Item>
      <Form.Item
        name="categoryId"
        label={t('product.category', '商品分类')}
        rules={[
          {
            required: true,
          },
        ]}
        extra={t('product.categoryHint', '可选择任意层级的分类。')}
      >
        <TreeSelect
          placeholder={t('product.chooseCategory', '请选择分类')}
          treeData={categoryOptions(categories)}
          showSearch={{
            treeNodeFilterProp: 'title',
          }}
          treeDefaultExpandAll
        />
      </Form.Item>
      <Form.Item name="brand" label={t('product.brand', '品牌')}>
        <Input maxLength={128} placeholder={t('product.optional', '选填')} />
      </Form.Item>
      {!editing && (
        <Form.Item
          name="status"
          label={t('product.productStatus', '商品状态')}
          rules={[
            {
              required: true,
            },
          ]}
        >
          <Select
            options={[
              {
                value: 'ENABLED',
                label: t('product.enabled', '启用'),
              },
              {
                value: 'DISABLED',
                label: t('product.disabled', '停用'),
              },
            ]}
          />
        </Form.Item>
      )}
      <Form.Item name="sortOrder" label={t('product.sortOrder', '排序')}>
        <InputNumber
          min={-2147483648}
          max={2147483647}
          precision={0}
          className="w-full"
        />
      </Form.Item>
      <Form.Item
        className="col-span-full"
        name="description"
        label={t('product.description', '简要说明')}
      >
        <Input.TextArea
          rows={3}
          maxLength={2048}
          placeholder={t('product.optional', '选填')}
        />
      </Form.Item>
    </div>
  );
}
export function DecimalField({
  name,
  label,
  scale = 6,
  signed = false,
  required = false,
  disabled = false,
  dependencies,
  extra,
  placeholder,
  onChange,
}: {
  name: NamePath;
  label: string;
  scale?: number | ((form: Pick<FormInstance, 'getFieldValue'>) => number);
  signed?: boolean;
  required?: boolean;
  disabled?: boolean;
  dependencies?: NamePath[];
  extra?: ReactNode;
  placeholder?: string;
  onChange?: (value: string) => void;
}) {
  const t = useI18n();
  return (
    <Form.Item
      name={name}
      label={label}
      dependencies={dependencies}
      extra={extra}
      rules={[
        {
          required,
        },
        (form) => ({
          validator: async (_, value) => {
            if ((value == null || value === '') && !required) return;
            const maxScale = typeof scale === 'function' ? scale(form) : scale;
            if (!validDecimal(value, maxScale, signed))
              throw new Error(
                signed
                  ? t(
                      'product.signedDecimalInvalid',
                      '请输入数值，最多 14 位整数和 {scale} 位小数。',
                      {
                        scale: maxScale,
                      },
                    )
                  : t(
                      'product.decimalInvalid',
                      '请输入非负数，最多 14 位整数和 {scale} 位小数，不会自动四舍五入。',
                      {
                        scale: maxScale,
                      },
                    ),
              );
          },
        }),
      ]}
    >
      <Input
        inputMode={scale === 0 ? 'numeric' : 'decimal'}
        disabled={disabled}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(event) => onChange?.(event.target.value)}
      />
    </Form.Item>
  );
}

export function SkuPriceFields({
  prefix,
  kind,
}: {
  prefix: (string | number)[];
  kind: 'Purchase' | 'Sale';
}) {
  const t = useI18n();
  const form = Form.useFormInstance();
  const { styles } = useStyles();
  const price = [...prefix, `reference${kind}Price`];
  const currency = [...prefix, `reference${kind}Currency`];
  const priceValue = Form.useWatch(price);
  const currencyValue = Form.useWatch(currency);
  const amountLabel =
    kind === 'Purchase'
      ? t('product.purchasePrice', '参考进价')
      : t('product.salePrice', '参考售价');
  return (
    <fieldset className={styles.priceGroup}>
      <legend>{amountLabel}</legend>
      <div className="grid grid-cols-2 gap-x-2">
        <DecimalField
          name={price}
          label={
            kind === 'Purchase'
              ? t('product.purchaseAmount', '采购金额')
              : t('product.saleAmount', '售价金额')
          }
          placeholder={t('product.optional', '选填')}
          onChange={(value) => {
            if (!value.trim()) form.setFieldValue(currency, undefined);
          }}
        />
        <Form.Item
          name={currency}
          label={
            kind === 'Purchase'
              ? t('product.purchaseCurrency', '采购币种')
              : t('product.saleCurrency', '销售币种')
          }
          dependencies={[price]}
          rules={[
            ({ getFieldValue }) => ({
              validator: async (_, value) => {
                const hasPrice =
                  String(getFieldValue(price) ?? '').trim() !== '';
                if (hasPrice !== Boolean(value))
                  throw new Error(
                    t('product.pricePair', '金额和币种须同时填写。'),
                  );
              },
            }),
          ]}
        >
          <Select
            allowClear
            placeholder={t('product.chooseCurrency', '请选择币种')}
            options={[
              {
                value: 'CNY',
                label: t('product.currencyCny', '人民币 · CNY'),
              },
              {
                value: 'TWD',
                label: t('product.currencyTwd', '新台币 · TWD'),
              },
            ]}
          />
        </Form.Item>
      </div>
      <Button
        type="link"
        className={styles.recordAction}
        disabled={!String(priceValue ?? '').trim() && !currencyValue}
        onClick={() => {
          form.setFieldValue(price, undefined);
          form.setFieldValue(currency, undefined);
        }}
      >
        {kind === 'Purchase'
          ? t('product.clearPurchase', '清除采购价')
          : t('product.clearSale', '清除售价')}
      </Button>
    </fieldset>
  );
}

export function SkuFields({
  prefix = [],
  units,
  creating = true,
  unitLocked = false,
  currentStock,
  currentUnitName,
  inline = false,
}: {
  prefix?: (string | number)[];
  units: Product.Unit[];
  creating?: boolean;
  unitLocked?: boolean;
  currentStock?: Product.Decimal;
  currentUnitName?: string;
  inline?: boolean;
}) {
  const t = useI18n();
  const scalePath = [...prefix, 'quantityScale'];
  const quantityScale = Form.useWatch(scalePath) ?? 0;
  const scaleOptions = Array.from({ length: 7 }, (_, value) => ({
    value,
    label:
      value === 0
        ? t('product.quantityScaleZero', '0 位（仅整数）')
        : t('product.quantityScaleOption', '{scale} 位小数', { scale: value }),
  }));
  return (
    <div
      className={
        inline
          ? 'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,128px),1fr))] items-start gap-[13px]'
          : creating
            ? 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,145px),1fr))] gap-x-3'
            : 'grid grid-cols-1 gap-x-4 sm:grid-cols-2'
      }
    >
      <Form.Item
        name={[...prefix, 'code']}
        label={t('product.skuCode', 'SKU 货号')}
        rules={
          creating
            ? [
                {
                  required: true,
                  whitespace: true,
                },
              ]
            : []
        }
      >
        <Input
          maxLength={64}
          disabled={!creating}
          placeholder={
            creating ? t('product.requiredPlaceholder', '必填') : undefined
          }
        />
      </Form.Item>
      <Form.Item
        name={[...prefix, 'unitId']}
        label={t('product.unit', '计量单位')}
        rules={[
          {
            required: true,
          },
        ]}
        extra={
          unitLocked
            ? t(
                'product.skuUnitLocked',
                '非零库存不能修改单位；已被单据引用时也不可修改。',
              )
            : undefined
        }
      >
        <Select
          disabled={unitLocked}
          placeholder={t('product.chooseUnit', '请选择单位')}
          showSearch={{
            optionFilterProp: 'label',
          }}
          options={unitOptions(units)}
        />
      </Form.Item>
      <Form.Item
        name={scalePath}
        label={t('product.quantityScale', '数量小数位')}
        initialValue={0}
        extra={
          !creating && currentStock != null
            ? t(
                'product.quantityScaleStockHint',
                '当前库存 {stock} {unit}。减少小数位前需符合目标精度。',
                {
                  stock: String(currentStock),
                  unit: currentUnitName ?? '',
                },
              )
            : t('product.quantityHint', '数量最多 {scale} 位小数', {
                scale: quantityScale,
              })
        }
        rules={[
          {
            validator: async (_, scale) => {
              if (!Number.isInteger(scale) || scale < 0 || scale > 6)
                throw new Error(
                  t(
                    'product.quantityScaleInvalid',
                    '数量小数位须为 0～6 的整数。',
                  ),
                );
              if (currentStock != null && !validDecimal(currentStock, scale))
                throw new Error(
                  t(
                    'product.quantityScaleStock',
                    '当前库存不符合目标精度，请先通过独立库存操作调整库存，再修改数量小数位。',
                  ),
                );
            },
          },
        ]}
      >
        <Select options={scaleOptions} />
      </Form.Item>
      {creating && (
        <DecimalField
          name={[...prefix, 'stockQuantity']}
          label={t('product.initialStock', '初始库存')}
          scale={(form) => form.getFieldValue(scalePath) ?? 0}
          placeholder={t('product.defaultZero', '默认 0')}
          extra={t('product.initialStockDefault', '留空时按 0 保存。')}
          dependencies={[scalePath]}
        />
      )}
      <Form.Item name={[...prefix, 'model']} label={t('product.model', '型号')}>
        <Input maxLength={128} placeholder={t('product.optional', '选填')} />
      </Form.Item>
      {creating && (
        <Form.Item
          name={[...prefix, 'status']}
          label={t('product.status', '状态')}
          rules={[
            {
              required: true,
            },
          ]}
        >
          <Select
            options={[
              {
                value: 'ENABLED',
                label: t('product.enabled', '启用'),
              },
              {
                value: 'DISABLED',
                label: t('product.disabled', '停用'),
              },
            ]}
          />
        </Form.Item>
      )}
      <Form.Item
        name={[...prefix, 'sortOrder']}
        label={t('product.sortOrder', '排序')}
      >
        <InputNumber min={-2147483648} max={2147483647} precision={0} />
      </Form.Item>
      <div className="col-span-full grid gap-[13px] sm:grid-cols-2">
        <SkuPriceFields prefix={prefix} kind="Purchase" />
        <SkuPriceFields prefix={prefix} kind="Sale" />
      </div>
    </div>
  );
}
