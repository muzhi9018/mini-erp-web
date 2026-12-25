import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { Alert, Form, Input, InputNumber, Modal, Select, Tag } from 'antd';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import productCatalogZh from '@/locales/zh-CN/productCatalog';
import productCategoryZh from '@/locales/zh-CN/productCategory';
import productUnitZh from '@/locales/zh-CN/productUnit';
import { useStyles } from '../index.style';
import {
  ProductCount,
  SkuPriceFields,
  useDraftPagination,
  useRestoreFocus,
} from '../shared';
import { sameId, unitOptions } from '../utils';
import {
  type DraftCombination,
  type FillTemplate,
  proposeBatchFill,
} from './batchFill';
import ImageEditor from './ImageEditor';

const productZh: Record<string, string> = {
  ...productCatalogZh,
  ...productCategoryZh,
  ...productUnitZh,
};

export default function BatchFillModal({
  top,
  specs,
  combinations,
  drafts,
  units,
  onClose,
  onApply,
}: {
  top: number;
  specs: Product.SpecInput[];
  combinations: DraftCombination[];
  drafts: Product.SkuValues[];
  units: Product.Unit[];
  onClose: () => void;
  onApply: (rows: ReturnType<typeof proposeBatchFill>['rows']) => void;
}) {
  useRestoreFocus();
  const t = useI18n();
  const pagination = useDraftPagination();
  const { styles } = useStyles();
  const [form] = Form.useForm<FillTemplate>();
  const template =
    Form.useWatch((values) => values, { form, preserve: true }) ?? {};
  const [filters, setFilters] = useState<Record<string, string | undefined>>(
    {},
  );
  const [uploading, setUploading] = useState(false);
  const proposal = proposeBatchFill(
    combinations,
    drafts,
    filters,
    template,
    units,
  );
  const labels = {
    code: t('product.skuCode', 'SKU 货号'),
    model: t('product.model', '型号'),
    unitId: t('product.unit', '计量单位'),
    quantityScale: t('product.quantityScale', '数量小数位'),
    stockQuantity: t('product.initialStock', '初始库存'),
    referencePurchasePrice: t('product.purchasePrice', '参考进价'),
    referencePurchaseCurrency: t('product.purchaseCurrency', '采购币种'),
    referenceSalePrice: t('product.salePrice', '参考售价'),
    referenceSaleCurrency: t('product.saleCurrency', '销售币种'),
    status: t('product.status', '状态'),
    sortOrder: t('product.sortOrder', '排序'),
    images: t('product.skuImages', 'SKU 图片'),
  };
  const valueLabel = (
    spec: Product.SpecInput,
    value: Product.SpecInput['values'][number],
  ) => {
    const unit = units.find((item) => sameId(item.id, spec.unitId));
    return `${value.textValue ?? value.numberValue}${unit ? ` ${unit.name}` : ''}`;
  };
  const range = specs
    .flatMap((spec) => {
      const value = spec.values.find(
        (item) => item.clientKey === filters[spec.clientKey ?? ''],
      );
      if (!value) return [];
      return [`${spec.name} ${valueLabel(spec, value)}`];
    })
    .join(' · ');
  const disabled =
    uploading ||
    !proposal.rows.length ||
    !proposal.fields.length ||
    !!proposal.errorCount;
  return (
    <Modal
      open
      title={t('product.batchFillTitle', '批量填充 SKU 数据')}
      width={1240}
      style={{ top }}
      centered={false}
      styles={{
        container: { maxHeight: `min(calc(100dvh - ${top}px - 12px), 900px)` },
      }}
      okText={t('product.batchApply', '应用到草稿')}
      cancelText={t('product.cancel', '取消')}
      okButtonProps={{ disabled }}
      cancelButtonProps={{ disabled: uploading }}
      closable={!uploading}
      keyboard={!uploading}
      mask={{ closable: false }}
      onCancel={onClose}
      onOk={() => {
        if (!disabled) onApply(proposal.rows);
      }}
    >
      <div className={styles.batchLayout}>
        <div className="grid min-w-0 gap-4">
          <section>
            <h3 className="mb-1 font-semibold">
              {t('product.batchMatch', '匹配规格')}
            </h3>
            <p className={`mb-3 text-xs ${styles.muted}`}>
              {t(
                'product.batchMatchHint',
                '所选条件需全部满足。留空的维度匹配所有候选值，仅匹配当前已添加的 SKU。',
              )}
            </p>
            <div className={styles.batchDimensions}>
              {specs.map((spec) => (
                <label
                  key={spec.clientKey}
                  htmlFor={`batch-match-${spec.clientKey}`}
                  className="grid min-w-0 gap-[5px] text-[13px] font-[590]"
                >
                  {spec.name}
                  <Select
                    id={`batch-match-${spec.clientKey}`}
                    aria-label={t('product.batchMatchDimension', '匹配{name}', {
                      name: spec.name,
                    })}
                    allowClear
                    placeholder={t('product.batchAllValues', '全部候选值')}
                    value={filters[spec.clientKey ?? '']}
                    options={spec.values.map((value) => ({
                      value: value.clientKey,
                      label: valueLabel(spec, value),
                    }))}
                    onChange={(value) =>
                      setFilters((previous) => ({
                        ...previous,
                        [spec.clientKey ?? '']: value,
                      }))
                    }
                  />
                </label>
              ))}
            </div>
          </section>
          <section className={`border-t pt-[13px] ${styles.divider}`}>
            <h3 className="mb-1 font-semibold">
              {t('product.batchFields', '填充字段')}
            </h3>
            <p className={`mb-3 text-xs ${styles.muted}`}>
              {t(
                'product.batchFieldsHint',
                '留空保留各行原值，填 0 会覆盖。编码与型号各自加上同一行序号。',
              )}
            </p>
            <Form
              name="product-batch-fill"
              form={form}
              layout="vertical"
              className={`${styles.form} grid gap-[9px]`}
              component="div"
            >
              <div className="grid grid-cols-2 gap-2">
                <Form.Item
                  name="codePrefix"
                  label={t('product.batchCodePrefix', 'SKU 编码前缀')}
                >
                  <Input placeholder="SKU-B" allowClear />
                </Form.Item>
                <Form.Item
                  name="modelPrefix"
                  label={t('product.batchModelPrefix', '型号前缀')}
                >
                  <Input placeholder="M-B" allowClear />
                </Form.Item>
              </div>
              <div className={styles.batchDimensions}>
                <Form.Item name="unitId" label={t('product.unit', '计量单位')}>
                  <Select
                    allowClear
                    placeholder={t('product.batchKeep', '保留原值')}
                    showSearch={{ optionFilterProp: 'label' }}
                    options={unitOptions(units)}
                  />
                </Form.Item>
                <Form.Item
                  name="quantityScale"
                  label={t('product.quantityScale', '数量小数位')}
                >
                  <Select
                    allowClear
                    placeholder={t('product.batchKeep', '保留原值')}
                    options={Array.from({ length: 7 }, (_, value) => ({
                      value,
                      label:
                        value === 0
                          ? t('product.quantityScaleZero', '0 位（仅整数）')
                          : t('product.quantityScaleOption', '{scale} 位小数', {
                              scale: value,
                            }),
                    }))}
                  />
                </Form.Item>
                <Form.Item
                  name="stockQuantity"
                  label={t('product.initialStock', '初始库存')}
                >
                  <Input
                    inputMode="decimal"
                    placeholder={t('product.batchKeep', '保留原值')}
                    allowClear
                  />
                </Form.Item>
                <Form.Item name="status" label={t('product.status', '状态')}>
                  <Select
                    allowClear
                    placeholder={t('product.batchKeep', '保留原值')}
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
                <Form.Item
                  name="sortOrder"
                  label={t('product.sortOrder', '排序')}
                >
                  <InputNumber
                    min={-2147483648}
                    max={2147483647}
                    precision={0}
                    placeholder={t('product.batchKeep', '保留原值')}
                  />
                </Form.Item>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <SkuPriceFields prefix={[]} kind="Purchase" />
                <SkuPriceFields prefix={[]} kind="Sale" />
              </div>
              <section className={`border-t pt-[13px] ${styles.divider}`}>
                <h3 className="mb-1 font-semibold">
                  {t('product.skuImages', 'SKU 图片')}
                </h3>
                <p className={`mb-2 text-xs ${styles.muted}`}>
                  {t(
                    'product.batchImagesHint',
                    '添加图片时整组替换，可设置主图。留空保留各行原图。',
                  )}
                </p>
                <Form.Item name="images" initialValue={[]}>
                  <ImageEditor
                    owner="sku"
                    compact
                    onUploadingChange={setUploading}
                    disabled={uploading}
                  />
                </Form.Item>
              </section>
            </Form>
          </section>
        </div>
        <section
          className={`${styles.batchPreview} min-w-0`}
          aria-label={t('product.batchPreview', '填充预览')}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 font-semibold">
              {t('product.batchPreview', '填充预览')}
            </h3>
            <span role="status">
              <ProductCount accent>
                {t('product.batchMatched', '命中 {count} 条', {
                  count: proposal.rows.length,
                })}
              </ProductCount>
            </span>
          </div>
          <div className="grid gap-[9px]">
            <p className="m-0 font-semibold">
              {range || t('product.batchAllSkus', '全部已添加 SKU')}
            </p>
            <div>
              <p className={`m-0 text-xs ${styles.muted}`}>
                {t('product.batchOverwriteFields', '将填充的字段')}
              </p>
              {proposal.fields.length ? (
                <div className="flex flex-wrap gap-1">
                  {proposal.fields.map((field) => (
                    <Tag key={field}>{labels[field]}</Tag>
                  ))}
                </div>
              ) : (
                <span>
                  {t('product.batchEmptyTemplate', '填写任一字段以预览变更。')}
                </span>
              )}
            </div>
          </div>
          {!!proposal.overwrite && (
            <Alert
              type="warning"
              title={t(
                'product.batchOverwrite',
                '{count} 条命中行将覆盖已有值。',
                { count: proposal.overwrite },
              )}
            />
          )}
          {!!proposal.errorCount && !!proposal.fields.length && (
            <Alert
              type="error"
              title={t(
                'product.batchErrors',
                '{count} 条命中行存在错误，请修改后应用。',
                { count: proposal.errorCount },
              )}
            />
          )}
          <ProTable<(typeof proposal.rows)[number]>
            className={styles.table}
            rowKey="key"
            size="small"
            tableLayout="fixed"
            search={false}
            options={false}
            dateFormatter="string"
            toolBarRender={false}
            cardProps={false}
            dataSource={proposal.rows}
            locale={{
              emptyText: t(
                'product.batchNoMatches',
                '已添加的 SKU 中没有匹配的组合。',
              ),
            }}
            pagination={{
              ...pagination,
              pageSize: 10,
            }}
            columns={[
              {
                title: t('product.batchSequence', '序号'),
                dataIndex: 'sequence',
                width: '11%',
              },
              {
                title: t('product.specification', '规格'),
                dataIndex: 'label',
                width: '39%',
                render: (_, row) => (
                  <div className="wrap-anywhere">
                    {combinations[row.index].selections
                      .flatMap(({ specClientKey, valueClientKey }) => {
                        const spec = specs.find(
                          (item) => item.clientKey === specClientKey,
                        );
                        const value = spec?.values.find(
                          (item) => item.clientKey === valueClientKey,
                        );
                        return spec && value
                          ? [`${spec.name} ${valueLabel(spec, value)}`]
                          : [];
                      })
                      .join(' · ')}
                    {!!proposal.fields.length &&
                      row.errors.map((error) => (
                        <p
                          key={JSON.stringify(error)}
                          className={styles.batchError}
                        >
                          {t(
                            `product.${error.key}`,
                            productZh[`product.${error.key}`],
                            error.values,
                          )}
                        </p>
                      ))}
                  </div>
                ),
              },
              ...(['code', 'model'] as const).map<
                ProColumns<(typeof proposal.rows)[number]>
              >((key) => ({
                title: labels[key],
                key,
                render: (_, row) => (
                  <div className="wrap-anywhere">
                    <span className={styles.mono}>{row.after[key] || '—'}</span>
                    {row.before[key] && row.before[key] !== row.after[key] && (
                      <small className={`block ${styles.muted}`}>
                        {t('product.batchBefore', '原值 {value}', {
                          value: row.before[key],
                        })}
                      </small>
                    )}
                  </div>
                ),
              })),
            ]}
          />
        </section>
      </div>
    </Modal>
  );
}
