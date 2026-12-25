import { DownOutlined, RightOutlined } from '@ant-design/icons';
import { ProTable } from '@ant-design/pro-components';
import { Alert, Button, Checkbox, Empty, Form } from 'antd';
import { type Key, useEffect, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useStyles } from '../index.style';
import { SkuFields, StatusTag, useDraftPagination } from '../shared';
import { formatSkuPrice, sameId } from '../utils';
import ImageEditor from './ImageEditor';
import SkuImagesField from './SkuImagesField';

export default function SkuDraftRows({
  rows,
  selected,
  units,
  selectable,
  disabled,
  onSelect,
  onUploadingChange,
  compact = false,
  rowError,
}: {
  rows: { key: string; label: string }[];
  selected: Key[];
  units: Product.Unit[];
  selectable: boolean;
  disabled: boolean;
  onSelect: (selected: Key[]) => void;
  onUploadingChange: (key: string, uploading: boolean) => void;
  compact?: boolean;
  rowError?: { key: string; message: string; nonce: number };
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const selectedKeys = new Set(selected);
  if (compact)
    return (
      <DraftTable
        rows={rows}
        selected={selected}
        units={units}
        disabled={disabled}
        onUploadingChange={onUploadingChange}
        rowError={rowError}
      />
    );
  return rows.map((row, index) => {
    const checked = selectedKeys.has(row.key);
    const label = row.label || t('product.defaultSpec', '默认规格');
    return (
      <section
        key={row.key}
        className={`border-b py-3 last:border-b-0 ${styles.divider}`}
      >
        <h3 className="m-0 text-[15px] font-semibold">
          {selectable ? (
            <Checkbox
              checked={checked}
              disabled={disabled}
              onChange={(event) =>
                onSelect(
                  event.target.checked
                    ? [...selected, row.key]
                    : selected.filter((key) => key !== row.key),
                )
              }
            >
              {label}
            </Checkbox>
          ) : (
            label
          )}
        </h3>
        {checked && (
          <div className="mt-3">
            <SkuFields prefix={['skus', index]} units={units} />
            <SkuImagesField
              prefix={['skus', index]}
              onUploadingChange={(busy) => onUploadingChange(row.key, busy)}
            />
          </div>
        )}
      </section>
    );
  });
}

function DraftTable({
  rows,
  selected,
  units,
  disabled,
  onUploadingChange,
  rowError,
}: {
  rows: { key: string; label: string }[];
  selected: Key[];
  units: Product.Unit[];
  disabled: boolean;
  onUploadingChange: (key: string, busy: boolean) => void;
  rowError?: { key: string; message: string; nonce: number };
}) {
  const t = useI18n();
  const pagination = useDraftPagination();
  const { styles } = useStyles();
  const form = Form.useFormInstance();
  const drafts: Product.SkuValues[] =
    Form.useWatch('skus', { form, preserve: true }) ?? [];
  const [expanded, setExpanded] = useState<readonly Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => {
    setExpanded((previous) => previous.filter((key) => selected.includes(key)));
  }, [selected]);
  const toggle = (key: string) =>
    setExpanded((previous) =>
      previous.includes(key)
        ? previous.filter((value) => value !== key)
        : [...previous, key],
    );
  const activeRows = rows.flatMap((row, index) =>
    selected.includes(row.key) ? [{ ...row, index, sku: drafts[index] }] : [],
  );
  useEffect(() => {
    if (!rowError) return;
    const position = activeRows.findIndex((row) => row.key === rowError.key);
    if (position < 0) return;
    setCurrentPage(Math.floor(position / 12) + 1);
    setExpanded((previous) =>
      previous.includes(rowError.key) ? previous : [...previous, rowError.key],
    );
  }, [rowError]);
  return (
    <ProTable<(typeof activeRows)[number]>
      className={`${styles.table} ${styles.draftGrid} ${styles.draftSkuGrid}`}
      rowKey="key"
      size="small"
      search={false}
      options={false}
      dateFormatter="string"
      toolBarRender={false}
      cardProps={false}
      dataSource={activeRows}
      locale={{
        emptyText: (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <>
                <strong>{t('product.emptyDrafts', '还没有 SKU')}</strong>
                <p className={styles.muted}>
                  {t(
                    'product.emptyDraftsHint',
                    '请通过“调整规格组合”添加需要的组合。',
                  )}
                </p>
              </>
            }
          />
        ),
      }}
      pagination={{
        ...pagination,
        current: currentPage,
        pageSize: 12,
        disabled,
        onChange: (pageNum) => setCurrentPage(pageNum),
        showTotal: (total, [from, to]) =>
          t('product.draftSkuRange', '第 {from}–{to} 条 · 共 {total} 条 SKU', {
            from,
            to,
            total,
          }),
      }}
      footer={
        activeRows.length && activeRows.length <= 12
          ? () => (
              <span className={`text-xs ${styles.muted}`}>
                {t(
                  'product.draftSkuRange',
                  '第 {from}–{to} 条 · 共 {total} 条 SKU',
                  {
                    from: 1,
                    to: activeRows.length,
                    total: activeRows.length,
                  },
                )}
              </span>
            )
          : undefined
      }
      rowClassName={() => 'cursor-pointer'}
      onRow={(row) => ({
        tabIndex: disabled ? -1 : 0,
        'aria-expanded': expanded.includes(row.key),
        onKeyDown: (event) => {
          if (
            !disabled &&
            event.target === event.currentTarget &&
            (event.key === 'Enter' || event.key === ' ')
          ) {
            event.preventDefault();
            toggle(row.key);
          }
        },
      })}
      expandable={{
        expandedRowKeys: expanded,
        onExpandedRowsChange: setExpanded,
        expandRowByClick: !disabled,
        columnWidth: 27,
        expandIcon: ({ expanded: open, onExpand, record }) => (
          <Button
            type="text"
            size="small"
            className={styles.draftCaret}
            disabled={disabled}
            icon={open ? <DownOutlined /> : <RightOutlined />}
            aria-label={
              open
                ? t('product.collapseDraft', '收起 SKU {name}', {
                    name: record.label,
                  })
                : t('product.expandDraft', '展开 SKU {name}', {
                    name: record.label,
                  })
            }
            aria-expanded={open}
            onClick={(event) => {
              event.stopPropagation();
              onExpand(record, event);
            }}
          />
        ),
        expandedRowRender: (row) => (
          <section
            className={styles.draftEditor}
            aria-label={t('product.draftEditorRegion', '填写 SKU {name}', {
              name: row.label,
            })}
          >
            {rowError?.key === row.key && (
              <div className="col-span-full">
                <Alert type="error" showIcon title={rowError.message} />
              </div>
            )}
            <SkuFields prefix={['skus', row.index]} units={units} inline />
            <div className={styles.draftImages}>
              <h3 className="mb-2 font-semibold">
                {t('product.skuImages', 'SKU 图片')}
              </h3>
              <p className={`mb-3 text-xs ${styles.muted}`}>
                {t(
                  'product.skuImageFallback',
                  '没有自定义图片时，SKU 缩略图显示商品主图。',
                )}
              </p>
              <Form.Item name={['skus', row.index, 'images']} initialValue={[]}>
                <ImageEditor
                  owner="sku"
                  disabled={disabled}
                  onUploadingChange={(busy) => onUploadingChange(row.key, busy)}
                />
              </Form.Item>
            </div>
          </section>
        ),
      }}
      columns={[
        {
          title: t('product.draftSpecification', '规格组合'),
          dataIndex: 'label',
          render: (_, row) => (
            <span className="font-semibold">
              {row.label || t('product.defaultSpec', '默认规格')}
            </span>
          ),
        },
        {
          title: `${t('product.skuCode', 'SKU 货号')} / ${t('product.model', '型号')}`,
          key: 'identity',
          render: (_, { sku }) => (
            <div>
              <strong className={styles.mono}>
                {sku?.code || t('product.draftPending', '待填写')}
              </strong>
              {sku?.model && (
                <small className={`block text-xs ${styles.muted}`}>
                  {sku.model}
                </small>
              )}
              {!!sku?.images?.length && (
                <small className={`block ${styles.muted}`}>
                  {t('product.imageCount', '{count} 张', {
                    count: sku.images.length,
                  })}
                </small>
              )}
            </div>
          ),
        },
        {
          title: t('product.draftUnitScale', '单位 / 精度'),
          key: 'unit',
          render: (_, { sku }) => (
            <div>
              {units.find((unit) => sameId(unit.id, sku?.unitId))?.name || '—'}
              <small className={`block text-xs ${styles.muted}`}>
                {t('product.quantityScaleShort', '{scale} 位小数', {
                  scale: sku?.quantityScale ?? 0,
                })}
              </small>
            </div>
          ),
        },
        {
          title: t('product.referencePrices', '参考价格'),
          key: 'price',
          render: (_, { sku }) => (
            <div className="gap-y-[3px] tabular-nums">
              <div>
                {t('product.purchaseShort', '采购')}{' '}
                {formatSkuPrice(
                  sku?.referencePurchasePrice,
                  sku?.referencePurchaseCurrency,
                )}
              </div>
              <div>
                {t('product.saleShort', '售价')}{' '}
                {formatSkuPrice(
                  sku?.referenceSalePrice,
                  sku?.referenceSaleCurrency,
                )}
              </div>
            </div>
          ),
        },
        {
          title: t('product.initialStock', '初始库存'),
          key: 'stock',
          render: (_, { sku }) => sku?.stockQuantity || '0',
        },
        {
          title: t('product.status', '状态'),
          key: 'status',
          render: (_, { sku }) => (
            <StatusTag status={sku?.status ?? 'ENABLED'} />
          ),
        },
      ]}
    />
  );
}
