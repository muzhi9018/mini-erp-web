import {
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Button, Input, type InputRef } from 'antd';
import { useEffect, useRef } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { currencySymbol } from '@/utils/money';
import {
  evaluatePurchaseLine,
  resolvePurchaseLineScale,
} from '../shared/model';
import { usePurchaseFormModalStyles } from './purchaseFormModal.style';

export type DraftLine = {
  key: string;
  orderItemId?: Purchase.Id | null;
  snapshotId?: Purchase.Id | null;
  productName: string;
  specification: string;
  unitName: string;
  quantityScale?: number | null;
  quantity: string;
  unitPrice: string;
  remark: string;
};

export function PurchaseOrderItemsEditor({
  mode,
  lines,
  linkedOrderId,
  importingItems,
  totalCents,
  onPickOrder,
  onReimportOrder,
  onAddLine,
  onUpdateLine,
  onRemoveLine,
}: {
  mode: 'create' | 'edit' | 'change';
  lines: DraftLine[];
  linkedOrderId: Purchase.Id | null;
  importingItems: boolean;
  totalCents: bigint | null;
  onPickOrder: () => void;
  onReimportOrder: () => void;
  onAddLine: () => void;
  onUpdateLine: (key: string, patch: Partial<DraftLine>) => void;
  onRemoveLine: (key: string) => void;
}) {
  const t = useI18n();
  const { styles, cx } = usePurchaseFormModalStyles();
  const nameInputRefs = useRef(new Map<string, InputRef>());
  const addBtnRef = useRef<HTMLButtonElement>(null);
  const pendingFocusRef = useRef<
    { type: 'line'; key: string } | { type: 'add' } | null
  >(null);
  const prevLenRef = useRef(lines.length);

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (pending) {
      pendingFocusRef.current = null;
      requestAnimationFrame(() => {
        if (pending.type === 'line') {
          nameInputRefs.current
            .get(pending.key)
            ?.focus({ preventScroll: true });
        } else {
          addBtnRef.current?.focus({ preventScroll: true });
        }
      });
    } else if (lines.length === prevLenRef.current + 1) {
      const last = lines[lines.length - 1];
      if (last && !last.orderItemId && !last.productName) {
        requestAnimationFrame(() => {
          nameInputRefs.current.get(last.key)?.focus({ preventScroll: true });
        });
      }
    }
    prevLenRef.current = lines.length;
  }, [lines]);

  const handleRemove = (idx: number, key: string) => {
    const remaining = lines.filter((_, i) => i !== idx);
    if (remaining.length === 0) {
      pendingFocusRef.current = { type: 'add' };
    } else {
      const targetLine = remaining[Math.min(idx, remaining.length - 1)];
      pendingFocusRef.current = { type: 'line', key: targetLine.key };
    }
    onRemoveLine(key);
  };

  return (
    <section className={styles.card} aria-labelledby="po-lines-title">
      <header className={styles.cardHead}>
        <div className={styles.cardTitleWrap}>
          <span className={styles.stepBadge} aria-hidden="true">
            2
          </span>
          <div>
            <div className={styles.cardTitleRow}>
              <h3 id="po-lines-title" className={styles.cardTitle}>
                {t('purchase.itemsCard', '采购明细')}
              </h3>
              <span className={styles.countBadge}>
                {t('purchase.itemsCount', '{count} 项', {
                  count: lines.length,
                })}
              </span>
            </div>
            <p className={styles.cardSubtitle}>
              {t(
                'purchase.itemsCardSubtitle',
                '商品、材料及同供应商结算的运费、包装费均作为明细录入，按 CNY 汇总总额',
              )}
            </p>
          </div>
        </div>
        <div className={styles.cardActions}>
          <Button
            icon={<ReloadOutlined aria-hidden="true" />}
            disabled={!linkedOrderId || importingItems}
            loading={importingItems}
            onClick={onReimportOrder}
          >
            {t('purchase.reimportOrderItems', '重新带入订单商品')}
          </Button>
          <Button
            ref={addBtnRef}
            className={styles.accentBtn}
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={onAddLine}
          >
            {t('purchase.addPurchaseItem', '添加采购项')}
          </Button>
        </div>
      </header>

      <div className={styles.cardBodyFlush}>
        {lines.length ? (
          <>
            <div className={styles.itemsScroll}>
              <div className={styles.itemsGrid}>
                <div
                  className={cx(styles.itemsRowLayout, styles.itemsHead)}
                  aria-hidden="true"
                >
                  <span className={styles.itemsHeadAct}>#</span>
                  <span>
                    {t('purchase.itemName', '采购项名称')}
                    <span className={styles.requiredMark}>*</span>
                  </span>
                  <span>{t('purchase.itemSpec', '规格说明')}</span>
                  <span>{t('purchase.itemQtyUnit', '数量 * / 单位')}</span>
                  <span>
                    {t('purchase.itemUnitPrice', '采购单价（CNY）')}
                    <span className={styles.requiredMark}>*</span>
                  </span>
                  <span className={styles.itemsHeadNum}>
                    {t('purchase.itemSubtotal', '小计（CNY）')}
                  </span>
                  <span>{t('purchase.itemRemark', '行备注')}</span>
                  <span className={styles.itemsHeadAct}>
                    {t('purchase.actions', '操作')}
                  </span>
                </div>

                {lines.map((line, idx) => {
                  const scaleHint = resolvePurchaseLineScale(line);
                  const qtyScaleTitle =
                    scaleHint === 0
                      ? t('purchase.itemQtyIntegerOnly', '仅支持整数')
                      : t(
                          'purchase.itemQtyMaxDecimals',
                          '最多 {scale} 位小数',
                          {
                            scale: scaleHint,
                          },
                        );
                  const lineEval = evaluatePurchaseLine(line);
                  const qtyInvalid =
                    !lineEval.ok &&
                    (lineEval.reason === 'qty_invalid' ||
                      lineEval.reason === 'qty_scale');
                  const priceInvalid =
                    !lineEval.ok && lineEval.reason === 'price_invalid';
                  const originTitle = line.orderItemId
                    ? t('purchase.itemSourceOrder', '订单带入')
                    : t('purchase.itemSourceManual', '手动录入');

                  return (
                    <div
                      key={line.key}
                      className={cx(styles.itemsRowLayout, styles.itemsRow)}
                    >
                      <div className={styles.rowIdx} title={originTitle}>
                        <span>{idx + 1}</span>
                        {line.orderItemId && (
                          <i className={styles.originDot} aria-hidden="true" />
                        )}
                      </div>

                      <Input
                        ref={(node) => {
                          if (node) nameInputRefs.current.set(line.key, node);
                          else nameInputRefs.current.delete(line.key);
                        }}
                        aria-label={t('purchase.itemName', '采购项名称')}
                        maxLength={256}
                        value={line.productName}
                        placeholder={t(
                          'purchase.itemNamePlaceholder',
                          '输入商品、材料或费用名称',
                        )}
                        title={originTitle}
                        onChange={(e) =>
                          onUpdateLine(line.key, {
                            productName: e.target.value,
                          })
                        }
                      />

                      <Input
                        aria-label={t('purchase.itemSpec', '规格说明')}
                        maxLength={256}
                        value={line.specification}
                        placeholder={t(
                          'purchase.itemSpecPlaceholder',
                          '规格 / 材质 / 型号',
                        )}
                        onChange={(e) =>
                          onUpdateLine(line.key, {
                            specification: e.target.value,
                          })
                        }
                      />

                      <div className={styles.qtyEntry}>
                        <Input
                          aria-label={t('purchase.itemQtyPlaceholder', '数量')}
                          aria-invalid={qtyInvalid}
                          status={qtyInvalid ? 'error' : undefined}
                          inputMode="decimal"
                          value={line.quantity}
                          placeholder={t('purchase.itemQtyPlaceholder', '数量')}
                          title={qtyScaleTitle}
                          onChange={(e) =>
                            onUpdateLine(line.key, {
                              quantity: e.target.value,
                            })
                          }
                        />
                        <Input
                          aria-label={t(
                            'purchase.itemUnitPlaceholder',
                            '单位（选填）',
                          )}
                          maxLength={64}
                          value={line.unitName}
                          placeholder={t(
                            'purchase.itemUnitShortPlaceholder',
                            '单位',
                          )}
                          title={t(
                            'purchase.itemUnitPlaceholder',
                            '单位（选填）',
                          )}
                          onChange={(e) =>
                            onUpdateLine(line.key, {
                              unitName: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div
                        className={styles.moneyEntry}
                        data-invalid={priceInvalid}
                      >
                        <span className={styles.moneyPrefix} aria-hidden="true">
                          {currencySymbol('CNY')}
                        </span>
                        <Input
                          variant="borderless"
                          aria-label={t(
                            'purchase.itemUnitPrice',
                            '采购单价（CNY）',
                          )}
                          aria-invalid={priceInvalid}
                          inputMode="decimal"
                          allowClear
                          value={line.unitPrice}
                          placeholder={t(
                            'purchase.itemUnitPricePlaceholder',
                            '请输入单价',
                          )}
                          onChange={(e) =>
                            onUpdateLine(line.key, {
                              unitPrice: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className={styles.itemSubtotal}>
                        {lineEval.ok ? (
                          <output>
                            {cny(centsText(lineEval.amountCents))}
                          </output>
                        ) : lineEval.reason === 'price_missing' ? (
                          <output className={styles.itemSubtotalEmpty}>
                            {t('purchase.waitingUnitPrice', '待填单价')}
                          </output>
                        ) : lineEval.reason === 'qty_scale' ? (
                          <output
                            className={styles.itemSubtotalError}
                            title={qtyScaleTitle}
                          >
                            {t('purchase.lineQtyScaleError', '数量超精度')}
                          </output>
                        ) : lineEval.reason === 'qty_invalid' ? (
                          <output className={styles.itemSubtotalError}>
                            {t('purchase.lineQtyInvalidError', '数量无效')}
                          </output>
                        ) : (
                          <output className={styles.itemSubtotalError}>
                            {t('purchase.linePriceInvalidError', '单价无效')}
                          </output>
                        )}
                      </div>

                      <Input
                        aria-label={t('purchase.itemRemark', '行备注')}
                        maxLength={1024}
                        value={line.remark}
                        placeholder={t(
                          'purchase.itemRemarkPlaceholder',
                          '选填备注',
                        )}
                        onChange={(e) =>
                          onUpdateLine(line.key, { remark: e.target.value })
                        }
                      />

                      <button
                        type="button"
                        className={styles.removeBtn}
                        aria-label={t('purchase.removeItem', '移除采购项')}
                        title={t('purchase.removeItem', '移除采购项')}
                        onClick={() => handleRemove(idx, line.key)}
                      >
                        <DeleteOutlined aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <footer className={styles.itemsFoot}>
              <div className={styles.itemsFootLeft}>
                <button
                  type="button"
                  className={styles.inlineAddBtn}
                  onClick={onAddLine}
                >
                  <PlusOutlined aria-hidden="true" />
                  <span>{t('purchase.addAnotherItem', '继续添加一项')}</span>
                </button>
                <span className={styles.itemsFootMeta}>
                  <span>
                    {t('purchase.itemsFooterCount', '共 {count} 项', {
                      count: lines.length,
                    })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <i className={styles.originDot} aria-hidden="true" />
                  <span>
                    {t('purchase.orderImportedLegend', '蓝点为订单带入项')}
                  </span>
                </span>
              </div>
              <div className={styles.itemsFootTotal}>
                <span>{t('purchase.itemsTotalLabel', '采购项合计')}</span>
                <output
                  className={
                    totalCents == null ? styles.itemsFootTotalEmpty : undefined
                  }
                  aria-live="polite"
                >
                  {totalCents != null
                    ? cny(centsText(totalCents))
                    : t('purchase.itemsTotalPending', '待填写')}
                </output>
              </div>
            </footer>
          </>
        ) : (
          <div className={styles.emptyLines}>
            <p className={styles.emptyLinesCopy}>
              <strong>{t('purchase.emptyItemsTitle', '暂无采购明细')}</strong>
              <span>
                {t(
                  'purchase.emptyItemsHint',
                  '请选择关联订单自动带入商品，或直接手动添加采购项（含运费、包装费等）。',
                )}
              </span>
            </p>
            <div className={styles.cardActions}>
              {mode === 'create' && !linkedOrderId && (
                <Button
                  icon={<SearchOutlined aria-hidden="true" />}
                  onClick={onPickOrder}
                >
                  {t('purchase.selectOrderAction', '选择关联订单')}
                </Button>
              )}
              <Button
                className={styles.accentBtn}
                icon={<PlusOutlined aria-hidden="true" />}
                onClick={onAddLine}
              >
                {t('purchase.addFirstItem', '添加第一项采购')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
