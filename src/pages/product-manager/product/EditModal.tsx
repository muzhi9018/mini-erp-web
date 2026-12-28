import {
  Alert,
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
} from 'antd';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import productCatalogZh from '@/locales/zh-CN/productCatalog';
import productCategoryZh from '@/locales/zh-CN/productCategory';
import productUnitZh from '@/locales/zh-CN/productUnit';
import {
  createSpec,
  createSpecValue,
  deleteSpec,
  deleteSpecValue,
  getProduct,
  saveImages,
  saveSkuImages,
  updateProduct,
  updateSku,
  updateSpec,
  updateSpecValue,
} from '@/services/product/product';
import { useStyles } from '../index.style';
import {
  DecimalField,
  ProductFields,
  SkuFields,
  useRestoreFocus,
} from '../shared';
import {
  normalizeDecimal,
  sameId,
  skuPrices,
  unitOptions,
  validDecimal,
} from '../utils';
import ImageEditor from './ImageEditor';

const productZh: Record<string, string> = {
  ...productCatalogZh,
  ...productCategoryZh,
  ...productUnitZh,
};
export type ProductEdit =
  | {
      type: 'info';
    }
  | {
      type: 'images';
    }
  | {
      type: 'sku' | 'skuImages';
      sku: Product.Sku;
    }
  | {
      type: 'spec';
      spec?: Product.Spec;
    }
  | {
      type: 'value';
      spec: Product.Spec;
      value?: Product.SpecValue;
    };
type EditValues = Product.Values &
  Product.SkuValues &
  Product.SpecValueInput & {
    valueType: 'TEXT' | 'NUMBER';
    tokens: string[];
  };
export default function EditModal({
  editor,
  product,
  categories,
  units,
  onClose,
  onSaved,
}: {
  editor: ProductEdit;
  product: Product.Detail;
  categories: Product.Category[];
  units: Product.Unit[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  useRestoreFocus();
  const t = useI18n();
  const { styles } = useStyles();
  const { message, modal } = App.useApp();
  const [form] = Form.useForm<EditValues>();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [stale, setStale] = useState(false);
  const [images, setImages] = useState<Product.ImageDraft[]>(
    editor.type === 'skuImages' ? (editor.sku.images ?? []) : product.images,
  );
  const sku = 'sku' in editor ? editor.sku : undefined;
  const [baseline] = useState(sku?.version ?? product.version);
  const editingImages = editor.type === 'images' || editor.type === 'skuImages';
  const valueType = Form.useWatch('valueType', form) ?? 'TEXT';
  const used =
    editor.type === 'value' &&
    Boolean(
      editor.value &&
        product.skus.some((sku) =>
          sku.specValues.some((value) =>
            sameId(value.specValueId, editor.value?.id),
          ),
        ),
    );
  const titles = {
    info: 'editInfo',
    images: 'manageImages',
    skuImages: 'skuImages',
    sku: 'editSku',
    spec: editor.type === 'spec' && editor.spec ? 'editSpec' : 'addSpec',
    value: editor.type === 'value' && editor.value ? 'editValue' : 'addValue',
  } as const;
  const initialValues =
    editor.type === 'sku'
      ? {
          ...editor.sku,
          unitId: String(editor.sku.unitId),
        }
      : editor.type === 'info'
        ? {
            ...product,
            categoryId: String(product.categoryId),
          }
        : editor.type === 'spec'
          ? (editor.spec ?? {
              name: '',
              valueType: 'TEXT',
              sortOrder: 0,
              tokens: [],
            })
          : editor.type === 'value'
            ? (editor.value ?? {
                textValue: '',
                numberValue: '',
                sortOrder: 0,
              })
            : {};
  const finish = async (values: EditValues) => {
    setSaving(true);
    try {
      const expectedVersion = baseline;
      switch (editor.type) {
        case 'info':
          await updateProduct({
            id: product.id,
            expectedVersion,
            name: values.name.trim(),
            categoryId: values.categoryId,
            brand: values.brand?.trim() || null,
            description: values.description?.trim() || null,
            sortOrder: values.sortOrder ?? 0,
          });
          break;
        case 'images':
        case 'skuImages': {
          const payload = {
            id: editor.type === 'skuImages' ? editor.sku.id : product.id,
            expectedVersion,
            images: images.map(({ attachmentId, isCover }) => ({
              attachmentId,
              isCover,
            })),
          };
          await (editor.type === 'skuImages'
            ? saveSkuImages(payload)
            : saveImages(payload));
          break;
        }
        case 'sku':
          await updateSku({
            id: editor.sku.id,
            expectedVersion,
            model: values.model?.trim() || null,
            unitId: values.unitId,
            quantityScale: values.quantityScale,
            sortOrder: values.sortOrder ?? 0,
            ...skuPrices(values),
          });
          break;
        case 'spec':
          if (editor.spec)
            await updateSpec({
              id: editor.spec.id,
              expectedVersion,
              name: values.name.trim(),
              sortOrder: values.sortOrder ?? 0,
            });
          else
            await createSpec({
              productId: product.id,
              expectedVersion,
              name: values.name.trim(),
              valueType: values.valueType,
              unitId: values.valueType === 'NUMBER' ? values.unitId : undefined,
              sortOrder: values.sortOrder ?? 0,
              values: values.tokens.map((value, index) => ({
                sortOrder: index,
                ...(values.valueType === 'NUMBER'
                  ? {
                      numberValue: normalizeDecimal(value),
                    }
                  : {
                      textValue: value.trim(),
                    }),
              })),
            });
          break;
        case 'value': {
          const value = used
            ? {}
            : editor.spec.valueType === 'TEXT'
              ? {
                  textValue: values.textValue?.trim(),
                }
              : {
                  numberValue: values.numberValue,
                };
          if (editor.value)
            await updateSpecValue({
              id: editor.value.id,
              expectedVersion,
              sortOrder: values.sortOrder ?? 0,
              ...value,
            });
          else
            await createSpecValue({
              specId: editor.spec.id,
              expectedVersion,
              sortOrder: values.sortOrder ?? 0,
              ...value,
            });
          break;
        }
      }
      message.success(t('product.saved', '保存成功'));
      await onSaved();
      onClose();
    } catch {
      try {
        const latest = await getProduct(product.id);
        const version = sku
          ? latest.skus.find((item) => sameId(item.id, sku.id))?.version
          : latest.version;
        if (version !== baseline) setStale(true);
      } catch {
        /* Preserve input and version on read failure. */
      }
    } finally {
      setSaving(false);
    }
  };
  const valueUnit =
    editor.type === 'value'
      ? units.find((unit) => sameId(unit.id, editor.spec.unitId))
      : undefined;
  const removableSpec =
    editor.type === 'spec' && !product.skus.length ? editor.spec : undefined;
  const removableValue =
    editor.type === 'value' && !used ? editor.value : undefined;
  const remove = removableSpec || removableValue;
  return (
    <Modal
      open
      width={
        editor.type === 'info' || editor.type === 'sku' || editingImages
          ? 850
          : 560
      }
      title={t(
        `product.${titles[editor.type]}`,
        productZh[`product.${titles[editor.type]}`],
      )}
      mask={{
        closable: false,
      }}
      confirmLoading={saving}
      okButtonProps={{
        disabled: uploading || stale,
      }}
      onCancel={() => {
        if (!saving && !uploading) onClose();
      }}
      onOk={() => form.submit()}
      okText={
        editingImages
          ? t('product.saveImages', '保存图片')
          : t('product.save', '保存')
      }
      footer={
        remove
          ? (buttons) => (
              <>
                <Button
                  danger
                  type="link"
                  className={styles.recordAction}
                  disabled={saving || stale}
                  onClick={() =>
                    modal.confirm({
                      centered: true,
                      width: 416,
                      maskClosable: false,
                      className: 'erp-alert-danger',
                      autoFocusButton: 'cancel',
                      title: removableSpec
                        ? t(
                            'product.removeSpecConfirm',
                            '确认删除维度“{name}”及其候选值？',
                            { name: removableSpec.name },
                          )
                        : t(
                            'product.removeValueConfirm',
                            '确认删除候选值“{name}”？',
                            {
                              name: String(
                                removableValue?.textValue ??
                                  removableValue?.numberValue,
                              ),
                            },
                          ),
                      okText: t('product.confirmDelete', '确认删除'),
                      cancelText: t('product.cancel', '取消'),
                      okButtonProps: { danger: true },
                      onOk: async () => {
                        const payload = {
                          id: remove.id,
                          expectedVersion: baseline,
                        };
                        await (removableSpec
                          ? deleteSpec(payload)
                          : deleteSpecValue(payload));
                        message.success(t('product.deleted', '删除成功'));
                        await onSaved();
                        onClose();
                      },
                    })
                  }
                >
                  {t('product.delete', '删除')}
                </Button>
                {buttons}
              </>
            )
          : undefined
      }
      cancelText={t('product.cancel', '取消')}
    >
      {stale && (
        <Alert
          className="mb-4"
          type="warning"
          showIcon
          title={t(
            'product.stale',
            '资料已发生变化。当前输入已保留，请关闭编辑并刷新资料后重试。',
          )}
        />
      )}
      <Form
        className={styles.form}
        form={form}
        layout="vertical"
        initialValues={initialValues}
        disabled={saving || stale}
        onFinish={(values) => {
          if (!stale && !uploading) void finish(values);
        }}
      >
        {editor.type === 'info' && (
          <ProductFields categories={categories} editing />
        )}
        {editor.type === 'skuImages' && (
          <div className="mb-4">
            <div className="flex flex-wrap items-center gap-2">
              <strong>{editor.sku.code}</strong>
              <span className={`${styles.badge} ${styles.mono}`}>
                SKU V{editor.sku.version}
              </span>
            </div>
            <p className={`mt-1 text-xs ${styles.muted}`}>
              {t(
                'product.skuImageFallback',
                '没有自定义图片时，SKU 缩略图显示商品主图。',
              )}
            </p>
          </div>
        )}
        {editingImages && (
          <ImageEditor
            owner={editor.type === 'skuImages' ? 'sku' : 'product'}
            value={images}
            onChange={setImages}
            disabled={saving || stale}
            onUploadingChange={setUploading}
          />
        )}
        {editor.type === 'sku' && (
          <>
            {editor.sku.specificationText && (
              <p className={`mb-3 text-xs ${styles.muted}`}>
                {editor.sku.specificationText}
              </p>
            )}
            <SkuFields
              units={units}
              creating={false}
              unitLocked={normalizeDecimal(editor.sku.stockQuantity) !== '0'}
              currentStock={editor.sku.stockQuantity}
              currentUnitName={editor.sku.unitName}
            />
          </>
        )}
        {editor.type === 'spec' && (
          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <Form.Item
              name="name"
              label={t('product.specName', '维度名称')}
              rules={[
                {
                  required: true,
                  whitespace: true,
                },
              ]}
            >
              <Input maxLength={64} />
            </Form.Item>
            {editor.spec ? (
              <>
                <Form.Item label={t('product.valueType', '值类型')}>
                  <Input
                    value={
                      editor.spec.valueType === 'NUMBER'
                        ? t('product.numberType', '数值')
                        : t('product.textType', '文本')
                    }
                    disabled
                  />
                </Form.Item>
                {editor.spec.valueType === 'NUMBER' && (
                  <Form.Item label={t('product.specUnit', '数值单位')}>
                    <Input
                      value={
                        units.find((item) =>
                          sameId(item.id, editor.spec?.unitId),
                        )?.name ?? t('product.noUnit', '无单位')
                      }
                      disabled
                    />
                  </Form.Item>
                )}
              </>
            ) : (
              <>
                <Form.Item
                  name="valueType"
                  label={t('product.valueType', '值类型')}
                >
                  <Select
                    options={[
                      {
                        value: 'TEXT',
                        label: t('product.textType', '文本'),
                      },
                      {
                        value: 'NUMBER',
                        label: t('product.numberType', '数值'),
                      },
                    ]}
                    onChange={() => {
                      form.setFieldsValue({
                        tokens: [],
                        unitId: undefined,
                      });
                    }}
                  />
                </Form.Item>
                {valueType === 'NUMBER' && (
                  <Form.Item
                    name="unitId"
                    label={t('product.specUnit', '数值单位')}
                  >
                    <Select
                      allowClear
                      placeholder={t('product.noUnit', '无单位')}
                      showSearch={{ optionFilterProp: 'label' }}
                      options={unitOptions(units)}
                    />
                  </Form.Item>
                )}
                <Form.Item
                  name="tokens"
                  className="col-span-full"
                  label={t('product.values', '候选值')}
                  extra={t(
                    'product.valuesHint',
                    '输入后按回车添加；可用逗号或顿号分隔多个值。',
                  )}
                  rules={[
                    {
                      validator: async (_, tokens: string[]) => {
                        const values =
                          tokens?.map((token) =>
                            valueType === 'NUMBER'
                              ? normalizeDecimal(token)
                              : token.trim(),
                          ) ?? [];
                        if (
                          !values.length ||
                          new Set(values).size !== values.length ||
                          tokens.some((token) =>
                            valueType === 'NUMBER'
                              ? !validDecimal(token, 6, true)
                              : !token.trim() || token.trim().length > 128,
                          )
                        )
                          throw new Error(
                            t(
                              'product.valuesInvalid',
                              '候选值不能为空或重复；文本最多 128 字，数值最多 14 位整数和 6 位小数。',
                            ),
                          );
                      },
                    },
                  ]}
                >
                  <Select
                    mode="tags"
                    tokenSeparators={[',', '，', '、']}
                    open={false}
                  />
                </Form.Item>
              </>
            )}
            <Form.Item name="sortOrder" label={t('product.sortOrder', '排序')}>
              <InputNumber min={-2147483648} max={2147483647} precision={0} />
            </Form.Item>
          </div>
        )}
        {editor.type === 'value' && (
          <>
            <p className="mb-3 text-sm">
              {editor.spec.name} ·{' '}
              {editor.spec.valueType === 'NUMBER'
                ? t('product.numberType', '数值')
                : t('product.textType', '文本')}
              {valueUnit && ` / ${valueUnit.name}`}
            </p>
            {used && (
              <Alert
                className="mb-4"
                type="info"
                title={t(
                  'product.valueUsed',
                  '已被 SKU 使用，候选值只允许调整排序。',
                )}
              />
            )}
            {editor.spec.valueType === 'NUMBER' ? (
              <DecimalField
                name="numberValue"
                label={t('product.value', '候选值')}
                signed
                required
                disabled={used}
              />
            ) : (
              <Form.Item
                name="textValue"
                label={t('product.value', '候选值')}
                rules={[
                  {
                    required: true,
                    whitespace: true,
                  },
                ]}
              >
                <Input maxLength={128} disabled={used} />
              </Form.Item>
            )}
          </>
        )}
        {editor.type === 'value' && (
          <Form.Item name="sortOrder" label={t('product.sortOrder', '排序')}>
            <InputNumber min={-2147483648} max={2147483647} precision={0} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
