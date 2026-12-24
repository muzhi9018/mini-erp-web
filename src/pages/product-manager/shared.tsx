import { ModalForm } from '@ant-design/pro-components';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess, useIntl } from '@umijs/max';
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
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import productCatalog from '@/locales/zh-CN/productCatalog';
import productCategory from '@/locales/zh-CN/productCategory';
import productUnit from '@/locales/zh-CN/productUnit';
import { listUnits } from '@/services/product/unit';
import { useStyles } from './index.style';
import { categoryOptions, unitOptions, validDecimal } from './utils';

const messages = {
  ...productCatalog,
  ...productCategory,
  ...productUnit,
};
type ShortKey<T> = T extends `product.${infer K}` ? K : never;
export function useProductText() {
  const intl = useIntl();
  return (
    key: ShortKey<keyof typeof messages>,
    values?: Record<string, string | number>,
  ) =>
    intl.formatMessage(
      {
        id: `product.${key}`,
        defaultMessage: messages[`product.${key}`],
      },
      values,
    );
}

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
  const t = useProductText();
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
        searchConfig: { submitText: t('save'), resetText: t('cancel') },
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
  const t = useProductText();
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
          {t(type === 'prev' ? 'previousPage' : 'nextPage')}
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
  const t = useProductText();
  const { styles } = useStyles();
  return (
    <span
      className={`${styles.badge} ${styles.status}`}
      data-enabled={status === 'ENABLED'}
    >
      {t(status === 'ENABLED' ? 'enabled' : 'disabled')}
    </span>
  );
}
export function LoadError({ retry }: { retry: () => void }) {
  const t = useProductText();
  return (
    <Result
      status="error"
      title={t('loadError')}
      extra={<Button onClick={retry}>{t('retry')}</Button>}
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
  const t = useProductText();
  const { styles } = useStyles();
  return (
    <div className={`${styles.formGrid} grid grid-cols-1 sm:grid-cols-2`}>
      <Form.Item
        name="name"
        label={t('name')}
        rules={[
          {
            required: true,
            whitespace: true,
          },
        ]}
      >
        <Input maxLength={256} placeholder={t('namePlaceholder')} />
      </Form.Item>
      <Form.Item
        name="code"
        label={t('code')}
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
        extra={editing ? t('codeFixed') : undefined}
      >
        <Input
          maxLength={64}
          disabled={editing}
          placeholder={editing ? undefined : t('codePlaceholder')}
        />
      </Form.Item>
      <Form.Item
        name="categoryId"
        label={t('category')}
        rules={[
          {
            required: true,
          },
        ]}
        extra={t('categoryHint')}
      >
        <TreeSelect
          placeholder={t('chooseCategory')}
          treeData={categoryOptions(categories)}
          showSearch={{
            treeNodeFilterProp: 'title',
          }}
          treeDefaultExpandAll
        />
      </Form.Item>
      <Form.Item name="brand" label={t('brand')}>
        <Input maxLength={128} placeholder={t('optional')} />
      </Form.Item>
      {!editing && (
        <Form.Item
          name="status"
          label={t('productStatus')}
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
                label: t('enabled'),
              },
              {
                value: 'DISABLED',
                label: t('disabled'),
              },
            ]}
          />
        </Form.Item>
      )}
      <Form.Item name="sortOrder" label={t('sortOrder')}>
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
        label={t('description')}
      >
        <Input.TextArea rows={3} maxLength={2048} placeholder={t('optional')} />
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
  const t = useProductText();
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
                t(signed ? 'signedDecimalInvalid' : 'decimalInvalid', {
                  scale: maxScale,
                }),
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
  const t = useProductText();
  const form = Form.useFormInstance();
  const { styles } = useStyles();
  const price = [...prefix, `reference${kind}Price`];
  const currency = [...prefix, `reference${kind}Currency`];
  const priceValue = Form.useWatch(price);
  const currencyValue = Form.useWatch(currency);
  const amountLabel = t(kind === 'Purchase' ? 'purchasePrice' : 'salePrice');
  return (
    <fieldset className={styles.priceGroup}>
      <legend>{amountLabel}</legend>
      <div className="grid grid-cols-2 gap-x-2">
        <DecimalField
          name={price}
          label={t(kind === 'Purchase' ? 'purchaseAmount' : 'saleAmount')}
          placeholder={t('optional')}
          onChange={(value) => {
            if (!value.trim()) form.setFieldValue(currency, undefined);
          }}
        />
        <Form.Item
          name={currency}
          label={t(kind === 'Purchase' ? 'purchaseCurrency' : 'saleCurrency')}
          dependencies={[price]}
          rules={[
            ({ getFieldValue }) => ({
              validator: async (_, value) => {
                const hasPrice =
                  String(getFieldValue(price) ?? '').trim() !== '';
                if (hasPrice !== Boolean(value))
                  throw new Error(t('pricePair'));
              },
            }),
          ]}
        >
          <Select
            allowClear
            placeholder={t('chooseCurrency')}
            options={[
              { value: 'CNY', label: t('currencyCny') },
              { value: 'TWD', label: t('currencyTwd') },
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
        {t(kind === 'Purchase' ? 'clearPurchase' : 'clearSale')}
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
  const t = useProductText();
  const scalePath = [...prefix, 'quantityScale'];
  const quantityScale = Form.useWatch(scalePath) ?? 0;
  const scaleOptions = Array.from({ length: 7 }, (_, value) => ({
    value,
    label:
      value === 0
        ? t('quantityScaleZero')
        : t('quantityScaleOption', { scale: value }),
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
        label={t('skuCode')}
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
          placeholder={creating ? t('requiredPlaceholder') : undefined}
        />
      </Form.Item>
      <Form.Item
        name={[...prefix, 'unitId']}
        label={t('unit')}
        rules={[
          {
            required: true,
          },
        ]}
        extra={unitLocked ? t('skuUnitLocked') : undefined}
      >
        <Select
          disabled={unitLocked}
          placeholder={t('chooseUnit')}
          showSearch={{
            optionFilterProp: 'label',
          }}
          options={unitOptions(units)}
        />
      </Form.Item>
      <Form.Item
        name={scalePath}
        label={t('quantityScale')}
        initialValue={0}
        extra={
          !creating && currentStock != null
            ? t('quantityScaleStockHint', {
                stock: String(currentStock),
                unit: currentUnitName ?? '',
              })
            : t('quantityHint', { scale: quantityScale })
        }
        rules={[
          {
            validator: async (_, scale) => {
              if (!Number.isInteger(scale) || scale < 0 || scale > 6)
                throw new Error(t('quantityScaleInvalid'));
              if (currentStock != null && !validDecimal(currentStock, scale))
                throw new Error(t('quantityScaleStock'));
            },
          },
        ]}
      >
        <Select options={scaleOptions} />
      </Form.Item>
      {creating && (
        <DecimalField
          name={[...prefix, 'stockQuantity']}
          label={t('initialStock')}
          scale={(form) => form.getFieldValue(scalePath) ?? 0}
          placeholder={t('defaultZero')}
          extra={t('initialStockDefault')}
          dependencies={[scalePath]}
        />
      )}
      <Form.Item name={[...prefix, 'model']} label={t('model')}>
        <Input maxLength={128} placeholder={t('optional')} />
      </Form.Item>
      {creating && (
        <Form.Item
          name={[...prefix, 'status']}
          label={t('status')}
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
                label: t('enabled'),
              },
              {
                value: 'DISABLED',
                label: t('disabled'),
              },
            ]}
          />
        </Form.Item>
      )}
      <Form.Item name={[...prefix, 'sortOrder']} label={t('sortOrder')}>
        <InputNumber min={-2147483648} max={2147483647} precision={0} />
      </Form.Item>
      <div className="col-span-full grid gap-[13px] sm:grid-cols-2">
        <SkuPriceFields prefix={prefix} kind="Purchase" />
        <SkuPriceFields prefix={prefix} kind="Sale" />
      </div>
    </div>
  );
}
