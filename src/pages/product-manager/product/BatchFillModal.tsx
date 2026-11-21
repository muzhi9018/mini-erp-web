import {
  Alert,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Table,
  Tag,
} from 'antd';
import { type CSSProperties, useState } from 'react';
import { useStyles } from '../index.style';
import {
  ProductCount,
  SkuPriceFields,
  useDraftPagination,
  useProductText,
} from '../shared';
import { sameId } from '../utils';
import {
  type DraftCombination,
  type FillTemplate,
  proposeBatchFill,
} from './batchFill';
import ImageEditor from './ImageEditor';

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
  const t = useProductText();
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
    code: t('skuCode'),
    model: t('model'),
    unitId: t('unit'),
    quantityScale: t('quantityScale'),
    stockQuantity: t('initialStock'),
    referencePurchasePrice: t('purchasePrice'),
    referencePurchaseCurrency: t('purchaseCurrency'),
    referenceSalePrice: t('salePrice'),
    referenceSaleCurrency: t('saleCurrency'),
    status: t('status'),
    sortOrder: t('sortOrder'),
    images: t('skuImages'),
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
      title={t('batchFillTitle')}
      width={1240}
      style={{ top, '--product-modal-top': `${top}px` } as CSSProperties}
      classNames={{
        container: `${styles.batchModalContainer} ${styles.controls}`,
        header: styles.modalHeader,
        title: styles.modalTitle,
        body: styles.modalBody,
        footer: styles.modalFooter,
      }}
      okText={t('batchApply')}
      cancelText={t('cancel')}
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
            <h3 className="mb-1 font-semibold">{t('batchMatch')}</h3>
            <p className={`mb-3 text-xs ${styles.muted}`}>
              {t('batchMatchHint')}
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
                    aria-label={t('batchMatchDimension', { name: spec.name })}
                    allowClear
                    placeholder={t('batchAllValues')}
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
            <h3 className="mb-1 font-semibold">{t('batchFields')}</h3>
            <p className={`mb-3 text-xs ${styles.muted}`}>
              {t('batchFieldsHint')}
            </p>
            <Form
              name="product-batch-fill"
              form={form}
              layout="vertical"
              className={`${styles.form} grid gap-[9px]`}
              component="div"
            >
              <div className="grid grid-cols-2 gap-2">
                <Form.Item name="codePrefix" label={t('batchCodePrefix')}>
                  <Input placeholder="SKU-B" allowClear />
                </Form.Item>
                <Form.Item name="modelPrefix" label={t('batchModelPrefix')}>
                  <Input placeholder="M-B" allowClear />
                </Form.Item>
              </div>
              <div className={styles.batchDimensions}>
                <Form.Item name="unitId" label={t('unit')}>
                  <Select
                    allowClear
                    placeholder={t('batchKeep')}
                    options={units.map((unit) => ({
                      value: String(unit.id),
                      label: unit.name,
                    }))}
                  />
                </Form.Item>
                <Form.Item name="quantityScale" label={t('quantityScale')}>
                  <Select
                    allowClear
                    placeholder={t('batchKeep')}
                    options={Array.from({ length: 7 }, (_, value) => ({
                      value,
                      label: value,
                    }))}
                  />
                </Form.Item>
                <Form.Item name="stockQuantity" label={t('initialStock')}>
                  <Input
                    inputMode="decimal"
                    placeholder={t('batchKeep')}
                    allowClear
                  />
                </Form.Item>
                <Form.Item name="status" label={t('status')}>
                  <Select
                    allowClear
                    placeholder={t('batchKeep')}
                    options={[
                      { value: 'ENABLED', label: t('enabled') },
                      { value: 'DISABLED', label: t('disabled') },
                    ]}
                  />
                </Form.Item>
                <Form.Item name="sortOrder" label={t('sortOrder')}>
                  <InputNumber
                    min={-2147483648}
                    max={2147483647}
                    precision={0}
                    placeholder={t('batchKeep')}
                  />
                </Form.Item>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <SkuPriceFields prefix={[]} kind="Purchase" />
                <SkuPriceFields prefix={[]} kind="Sale" />
              </div>
              <section className={`border-t pt-[13px] ${styles.divider}`}>
                <h3 className="mb-1 font-semibold">{t('skuImages')}</h3>
                <p className={`mb-2 text-xs ${styles.muted}`}>
                  {t('batchImagesHint')}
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
          aria-label={t('batchPreview')}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 font-semibold">{t('batchPreview')}</h3>
            <span role="status">
              <ProductCount>
                {t('batchMatched', { count: proposal.rows.length })}
              </ProductCount>
            </span>
          </div>
          <div className="grid gap-[9px]">
            <p className="m-0 font-semibold">{range || t('batchAllSkus')}</p>
            <div>
              <p className={`m-0 text-xs ${styles.muted}`}>
                {t('batchOverwriteFields')}
              </p>
              {proposal.fields.length ? (
                <div className="flex flex-wrap gap-1">
                  {proposal.fields.map((field) => (
                    <Tag key={field}>{labels[field]}</Tag>
                  ))}
                </div>
              ) : (
                <span>{t('batchEmptyTemplate')}</span>
              )}
            </div>
          </div>
          {!!proposal.overwrite && (
            <Alert
              type="warning"
              title={t('batchOverwrite', { count: proposal.overwrite })}
            />
          )}
          {!!proposal.errorCount && !!proposal.fields.length && (
            <Alert
              type="error"
              title={t('batchErrors', { count: proposal.errorCount })}
            />
          )}
          <Table
            className={styles.table}
            rowKey="key"
            size="small"
            tableLayout="fixed"
            dataSource={proposal.rows}
            locale={{ emptyText: t('batchNoMatches') }}
            pagination={{
              ...pagination,
              pageSize: 10,
            }}
            columns={[
              {
                title: t('batchSequence'),
                dataIndex: 'sequence',
                width: '11%',
              },
              {
                title: t('specification'),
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
                          {t(error.key, error.values)}
                        </p>
                      ))}
                  </div>
                ),
              },
              ...(['code', 'model'] as const).map((key) => ({
                title: labels[key],
                key,
                render: (_: unknown, row: (typeof proposal.rows)[number]) => (
                  <div className="wrap-anywhere">
                    <span className={styles.mono}>{row.after[key] || '—'}</span>
                    {row.before[key] && row.before[key] !== row.after[key] && (
                      <small className={`block ${styles.muted}`}>
                        {t('batchBefore', { value: row.before[key] })}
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
