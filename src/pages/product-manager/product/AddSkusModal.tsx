import { Alert, App, Button, Checkbox, Empty, Form, Modal } from 'antd';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import {
  createSkus,
  getProduct,
  previewSkus,
} from '@/services/product/product';
import { useStyles } from '../index.style';
import { useRestoreFocus } from '../shared';
import { combinationKey, normalizeSku, sameId } from '../utils';
import SkuDraftRows from './SkuDraftRows';
export default function AddSkusModal({
  product,
  units,
  onClose,
  onSaved,
}: {
  product: Product.Detail;
  units: Product.Unit[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  useRestoreFocus();
  const t = useI18n();
  const { styles } = useStyles();
  const [previewed, setPreviewed] = useState(false);
  const { message } = App.useApp();
  const [form] = Form.useForm<{
    skus: Product.SkuValues[];
  }>();
  const [dimensions, setDimensions] = useState(
    product.specs.map((spec) => ({
      specId: spec.id,
      specValueIds: spec.values.map((value) => value.id),
    })),
  );
  const [rows, setRows] = useState<
    {
      key: string;
      label: string;
      selections: Product.Selection[];
    }[]
  >([]);
  const [selected, setSelected] = useState<React.Key[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState<Record<string, boolean>>({});
  const uploading = Object.values(uploads).some(Boolean);
  const setUploading = (key: string, busy: boolean) =>
    setUploads((previous) =>
      previous[key] === busy ? previous : { ...previous, [key]: busy },
    );
  const [stale, setStale] = useState(false);
  const [version] = useState(product.version);
  const preview = async () => {
    if (dimensions.some((dimension) => !dimension.specValueIds.length)) {
      message.error(
        t(
          'product.valuesInvalid',
          '候选值不能为空或重复；文本最多 128 字，数值最多 14 位整数和 6 位小数。',
        ),
      );
      return;
    }
    if (
      dimensions.reduce(
        (count, dimension) => count * dimension.specValueIds.length,
        1,
      ) > 1000
    ) {
      message.error(
        t(
          'product.combinationLimit',
          '单次最多预览 1000 个组合，请减少候选值。',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const combinations = product.specs.length
        ? await previewSkus(product.id, dimensions)
        : [[]];
      const existing = new Set(
        product.skus.map((sku) => combinationKey(sku.specValues)),
      );
      const next = combinations
        .filter((items) => !existing.has(combinationKey(items)))
        .map((items) => ({
          key: combinationKey(items) || 'default',
          selections: items,
          label:
            items
              .map((selection) => {
                const spec = product.specs.find((item) =>
                  sameId(item.id, selection.specId),
                );
                const value = spec?.values.find((item) =>
                  sameId(item.id, selection.specValueId),
                );
                const unit = units.find((item) =>
                  sameId(item.id, spec?.unitId),
                );
                return `${spec?.name}: ${value?.textValue ?? value?.numberValue}${unit ? ` ${unit.name}` : ''}`;
              })
              .join(' · ') || t('product.defaultSpec', '默认规格'),
        }));
      const oldValues = form.getFieldValue('skus') ?? [];
      form.setFieldValue(
        'skus',
        next.map((row) => {
          const index = rows.findIndex((item) => item.key === row.key);
          return index >= 0
            ? oldValues[index]
            : {
                code: '',
                unitId: '',
                quantityScale: 0,
                stockQuantity: '0',
                status: 'ENABLED',
                sortOrder: 0,
              };
        }),
      );
      setRows(next);
      setPreviewed(true);
      setSelected(
        next.length === 1
          ? [next[0].key]
          : selected.filter((key) => next.some((row) => row.key === key)),
      );
      if (!next.length)
        message.info(
          t(
            'product.noNewCombinations',
            '这些规格组合已存在，请新增候选值或调整选择。',
          ),
        );
    } catch {
      /* Global request handler reports failures. */
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      width={850}
      title={t('product.newSku', '新增 SKU')}
      confirmLoading={busy}
      okButtonProps={{
        disabled: stale || uploading || (previewed && !selected.length),
      }}
      okText={
        previewed
          ? t('product.saveSelected', '保存所选 SKU')
          : t('product.preview', '预览组合')
      }
      cancelText={t('product.cancel', '取消')}
      mask={{
        closable: false,
      }}
      onCancel={() => {
        if (!busy && !uploading) onClose();
      }}
      onOk={() => {
        if (previewed) form.submit();
        else void preview();
      }}
    >
      {stale && (
        <Alert
          className="mb-4"
          type="warning"
          title={t(
            'product.stale',
            '资料已发生变化。当前输入已保留，请关闭编辑并刷新资料后重试。',
          )}
        />
      )}
      {!previewed ? (
        <div>
          <p className={`mb-3 ${styles.muted}`}>
            {product.specs.length
              ? t(
                  'product.batchHint',
                  '选择候选值，预览尚未建档的组合。停用 SKU 仍占用原规格组合。',
                )
              : t('product.singleHint', '无规格商品只建立一条默认 SKU。')}
          </p>
          {product.specs.map((spec, index) => {
            const unit = units.find((item) => sameId(item.id, spec.unitId));
            return (
              <section
                key={spec.id}
                className={`border-b py-3 last:border-b-0 ${styles.divider}`}
              >
                <h3 className="mb-2 text-[15px] font-semibold">
                  {spec.name}
                  {unit && ` · ${unit.name}`}
                </h3>
                <Checkbox.Group
                  className="flex flex-wrap gap-2"
                  disabled={busy}
                  value={dimensions[index].specValueIds}
                  options={spec.values.map((value) => ({
                    value: value.id,
                    label: String(value.textValue ?? value.numberValue),
                  }))}
                  onChange={(values) =>
                    setDimensions((previous) =>
                      previous.map((item, itemIndex) =>
                        index === itemIndex
                          ? { ...item, specValueIds: values }
                          : item,
                      ),
                    )
                  }
                />
              </section>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={styles.muted}>
            {t('product.selectedOf', '已选择 {count} / {total} 条 SKU', {
              count: selected.length,
              total: rows.length,
            })}
          </span>
          <Button
            type="link"
            className={styles.recordAction}
            disabled={busy || uploading}
            onClick={() => setPreviewed(false)}
          >
            {t('product.backToValues', '返回选择候选值')}
          </Button>
        </div>
      )}
      {previewed && !rows.length && (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t(
            'product.noNewCombinations',
            '这些规格组合已存在，请新增候选值或调整选择。',
          )}
        />
      )}
      <Form
        className={styles.form}
        form={form}
        layout="vertical"
        hidden={!previewed}
        disabled={busy || stale}
        onFinish={async (values) => {
          if (!previewed || !selected.length || stale || uploading) return;
          const indexes = rows.flatMap((row, index) =>
            selected.includes(row.key) ? [index] : [],
          );
          const skus = indexes.map((index) => ({
            ...normalizeSku(values.skus[index]),
            specValues: rows[index].selections.map(
              ({ specId, specValueId }) => ({
                specId,
                specValueId,
              }),
            ),
          }));
          if (new Set(skus.map((sku) => sku.code)).size !== skus.length) {
            message.error(
              t('product.duplicateCodes', '本次提交的 SKU 货号不能重复。'),
            );
            return;
          }
          setBusy(true);
          try {
            await createSkus({
              id: product.id,
              expectedVersion: version,
              skus,
            });
            message.success(t('product.saved', '保存成功'));
            await onSaved();
            onClose();
          } catch {
            try {
              if ((await getProduct(product.id)).version !== version)
                setStale(true);
            } catch {
              /* Keep original version. */
            }
          } finally {
            setBusy(false);
          }
        }}
      >
        <SkuDraftRows
          rows={rows}
          selected={selected}
          units={units}
          selectable={!!product.specs.length}
          disabled={busy || stale || uploading}
          onSelect={setSelected}
          onUploadingChange={setUploading}
        />
      </Form>
    </Modal>
  );
}
