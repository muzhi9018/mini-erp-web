import { Alert, App, Button, Form, Modal, Spin } from 'antd';
import { useEffect, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { getProduct, setStock } from '@/services/product/product';
import { useStyles } from '../index.style';
import { DecimalField, LoadError, useRestoreFocus } from '../shared';
import { normalizeDecimal, sameId } from '../utils';
export default function StockModal({
  productId,
  skuId,
  onClose,
  onSaved,
}: {
  productId: Product.Id;
  skuId: Product.Id;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  useRestoreFocus();
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [form] = Form.useForm<{
    stockQuantity: Product.Decimal;
  }>();
  const [sku, setSku] = useState<Product.Sku>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [missing, setMissing] = useState(false);
  const load = async (initial: boolean) => {
    setLoading(true);
    setLoadError(false);
    try {
      const product = await getProduct(productId);
      const latest = product.skus.find((item) => sameId(item.id, skuId));
      if (!latest) {
        setMissing(true);
        return;
      }
      setSku(latest);
      setConflict(false);
      setReviewed(!initial);
      if (initial)
        form.setFieldValue('stockQuantity', String(latest.stockQuantity));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load(true);
  }, [skuId]);
  return (
    <Modal
      open
      width={520}
      title={t('product.setStock', '设置库存')}
      okText={t('product.saveStock', '保存库存')}
      cancelText={t('product.cancel', '取消')}
      confirmLoading={saving}
      okButtonProps={{
        disabled: loading || loadError || conflict || missing || !sku,
      }}
      mask={{
        closable: false,
      }}
      onCancel={() => {
        if (!saving) onClose();
      }}
      onOk={() => form.submit()}
    >
      <Spin spinning={loading}>
        {loadError ? (
          <LoadError retry={() => void load(!sku)} />
        ) : missing ? (
          <Alert
            type="warning"
            showIcon
            title={t(
              'product.skuMissing',
              '此 SKU 已被删除，请关闭窗口并刷新商品。',
            )}
          />
        ) : (
          <div className="grid gap-3">
            <div>
              <strong>{sku?.code ?? '—'}</strong>
              {sku?.specificationText && (
                <p className={`m-0 text-xs ${styles.muted}`}>
                  {sku.specificationText}
                </p>
              )}
            </div>
            {conflict && (
              <div className={styles.warn} role="alert">
                <div>
                  {t(
                    'product.stockConflict',
                    '库存或 SKU 已被其他操作更新。你的输入已保留，请重新读取并确认。',
                  )}
                </div>
                <Button
                  type="link"
                  className={styles.recordAction}
                  onClick={() => void load(false)}
                >
                  {t('product.reloadStock', '读取最新库存')}
                </Button>
              </div>
            )}
            {reviewed && (
              <div className={styles.note}>
                {t(
                  'product.stockReviewed',
                  '已读取最新库存，请核对目标数量后再次确认保存。',
                )}
              </div>
            )}
            <Form
              className={styles.form}
              form={form}
              layout="vertical"
              disabled={saving || loading}
              onFinish={async (values) => {
                if (!sku || conflict) return;
                setSaving(true);
                try {
                  await setStock({
                    id: sku.id,
                    expectedVersion: sku.version,
                    stockQuantity: normalizeDecimal(values.stockQuantity),
                  });
                  message.success(t('product.saved', '保存成功'));
                  await onSaved();
                  onClose();
                } catch {
                  try {
                    const latest = (await getProduct(productId)).skus.find(
                      (item) => sameId(item.id, skuId),
                    );
                    if (!latest) setMissing(true);
                    else if (latest.version !== sku.version) {
                      setConflict(true);
                      setReviewed(false);
                    }
                  } catch {
                    /* Keep the original version and input; never retry a write automatically. */
                  }
                } finally {
                  setSaving(false);
                }
              }}
            >
              <div className="grid items-start gap-3 sm:grid-cols-2">
                <div className={`${styles.panel} ${styles.content}`}>
                  <div className={`mb-1 text-xs ${styles.muted}`}>
                    {t('product.currentStock', '当前库存')}
                    {sku && ` · SKU V${sku.version}`}
                  </div>
                  <div className="text-xl font-semibold tabular-nums">
                    {sku
                      ? `${normalizeDecimal(sku.stockQuantity)} ${sku.unitName}`
                      : '—'}
                  </div>
                </div>
                <DecimalField
                  name="stockQuantity"
                  label={
                    sku?.unitName
                      ? `${t('product.targetStock', '目标库存数量')} (${sku.unitName})`
                      : t('product.targetStock', '目标库存数量')
                  }
                  placeholder={t(
                    'product.targetStockPlaceholder',
                    '输入设置后的数量',
                  )}
                  scale={sku?.quantityScale ?? 0}
                  extra={t('product.quantityHint', '数量最多 {scale} 位小数', {
                    scale: sku?.quantityScale ?? 0,
                  })}
                  required
                />
              </div>
            </Form>
            {!conflict && !reviewed && (
              <div className={styles.note}>
                {t(
                  'product.stockAbsolute',
                  '填写保存后的库存总量。此操作直接设置当前数量，不生成出入库记录。',
                )}
              </div>
            )}
          </div>
        )}
      </Spin>
    </Modal>
  );
}
