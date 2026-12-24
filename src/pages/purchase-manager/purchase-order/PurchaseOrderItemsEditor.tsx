import {
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Button, Input, type InputRef, Tag } from 'antd';
import { useEffect, useRef } from 'react';
import { GridTable } from '@/components/GridTable';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { calcLineAmountCents } from '../shared/model';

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
  totalCents: bigint;
  onPickOrder: () => void;
  onReimportOrder: () => void;
  onAddLine: () => void;
  onUpdateLine: (key: string, patch: Partial<DraftLine>) => void;
  onRemoveLine: (key: string) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const nameInputRefs = useRef(new Map<string, InputRef>());
  const prevLenRef = useRef(lines.length);

  useEffect(() => {
    if (lines.length === prevLenRef.current + 1) {
      const last = lines[lines.length - 1];
      if (last && !last.orderItemId && !last.productName) {
        requestAnimationFrame(() => {
          nameInputRefs.current.get(last.key)?.focus();
        });
      }
    }
    prevLenRef.current = lines.length;
  }, [lines]);
  return (
    <section className={`${styles.panel} ${styles.padded}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-3">
          <span
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-[var(--ant-color-primary)]"
            style={{ background: 'var(--ant-color-primary-bg)' }}
            aria-hidden="true"
          >
            2
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="m-0 text-base font-semibold">
                {t('purchase.itemsCard', '采购明细')}
              </h3>
              <Tag>
                {t('purchase.itemsCount', '共 {count} 项', {
                  count: lines.length,
                })}
              </Tag>
            </div>
            <div className={`${styles.muted} mt-1`}>
              {t(
                'purchase.itemsCardSubtitle',
                '商品、材料及同供应商结算的运费、包装费均作为明细录入，按 CNY 汇总总额',
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            icon={<ReloadOutlined aria-hidden="true" />}
            disabled={!linkedOrderId || importingItems}
            loading={importingItems}
            onClick={onReimportOrder}
          >
            {t('purchase.reimportOrderItems', '重新带入订单商品')}
          </Button>
          <Button
            type="dashed"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={onAddLine}
          >
            {t('purchase.addPurchaseItem', '添加采购项')}
          </Button>
        </div>
      </div>

      {lines.length ? (
        <>
          <GridTable
            minimum={1040}
            alignRight={[5]}
            headers={[
              '#',
              `${t('purchase.itemName', '采购项名称')} *`,
              t('purchase.itemSpec', '规格说明'),
              `${t('purchase.itemQtyUnit', '数量 / 单位')} *`,
              `${t('purchase.itemUnitPrice', '采购单价（CNY）')} *`,
              t('purchase.itemSubtotal', '小计（CNY）'),
              t('purchase.itemRemark', '行备注'),
              t('purchase.actions', '操作'),
            ]}
          >
            {lines.map((line, idx) => {
              const lineCents = calcLineAmountCents(
                line.quantity,
                line.unitPrice,
              );
              const scaleHint =
                line.orderItemId && line.quantityScale != null
                  ? line.quantityScale
                  : 2;
              return (
                <tr key={line.key}>
                  <td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--ant-color-text-secondary)]">
                      {idx + 1}
                      {line.orderItemId && (
                        <span
                          className="inline-block h-2 w-2 rounded-full bg-blue-500"
                          title={t('purchase.itemSourceOrder', '订单带入')}
                        />
                      )}
                    </span>
                  </td>
                  <td>
                    <Input
                      ref={(node) => {
                        if (node) nameInputRefs.current.set(line.key, node);
                        else nameInputRefs.current.delete(line.key);
                      }}
                      maxLength={256}
                      value={line.productName}
                      placeholder={t('purchase.itemName', '采购项名称')}
                      onChange={(e) =>
                        onUpdateLine(line.key, {
                          productName: e.target.value,
                        })
                      }
                    />
                  </td>
                  <td>
                    <Input
                      maxLength={256}
                      value={line.specification}
                      placeholder={t('purchase.itemSpec', '规格说明')}
                      onChange={(e) =>
                        onUpdateLine(line.key, {
                          specification: e.target.value,
                        })
                      }
                    />
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <Input
                        className="w-[96px]"
                        inputMode="decimal"
                        value={line.quantity}
                        placeholder={`≤${scaleHint}位`}
                        onChange={(e) =>
                          onUpdateLine(line.key, {
                            quantity: e.target.value,
                          })
                        }
                      />
                      <Input
                        className="w-[82px]"
                        maxLength={64}
                        value={line.unitName}
                        placeholder={t(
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
                  </td>
                  <td>
                    <Input
                      inputMode="decimal"
                      prefix="¥"
                      allowClear
                      value={line.unitPrice}
                      placeholder={t('purchase.waitingUnitPrice', '待填单价')}
                      onChange={(e) =>
                        onUpdateLine(line.key, {
                          unitPrice: e.target.value,
                        })
                      }
                    />
                  </td>
                  <td className="quote-right whitespace-nowrap align-middle">
                    {line.unitPrice.trim() && lineCents != null ? (
                      <strong>¥ {centsText(lineCents)}</strong>
                    ) : (
                      <span className={styles.muted}>
                        {t('purchase.waitingUnitPrice', '待填单价')}
                      </span>
                    )}
                  </td>
                  <td>
                    <Input
                      maxLength={1024}
                      value={line.remark}
                      onChange={(e) =>
                        onUpdateLine(line.key, { remark: e.target.value })
                      }
                    />
                  </td>
                  <td className="text-right">
                    <Button
                      type="text"
                      danger
                      aria-label={t('purchase.removeItem', '移除采购项')}
                      icon={<DeleteOutlined aria-hidden="true" />}
                      onClick={() => onRemoveLine(line.key)}
                    />
                  </td>
                </tr>
              );
            })}
          </GridTable>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="small"
                type="link"
                icon={<PlusOutlined aria-hidden="true" />}
                onClick={onAddLine}
              >
                {t('purchase.addAnotherItem', '继续添加一项')}
              </Button>
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
                {t(
                  'purchase.orderImportedLegend',
                  '蓝点为订单带入项，采购单价请手工填写',
                )}
              </span>
            </div>
            <div className="text-sm font-semibold">
              {t('purchase.itemsTotalLabel', '采购项合计')}：
              <span className="text-base text-[var(--ant-color-primary)]">
                {cny(centsText(totalCents))}
              </span>
            </div>
          </div>
        </>
      ) : (
        <div className="grid justify-items-center gap-3 rounded border border-dashed border-[var(--ant-color-border-secondary)] px-4 py-8 text-center">
          <p className="m-0 max-w-lg text-sm text-[var(--ant-color-text-secondary)]">
            {t(
              'purchase.emptyItemsHint',
              '尚未添加采购项，可直接选择关联订单带入商品，或手工添加采购项（运费/包装费也作为采购项录入）。',
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {mode === 'create' && (
              <Button onClick={onPickOrder}>
                {t('purchase.selectOrderAction', '选择关联订单')}
              </Button>
            )}
            <Button type="primary" onClick={onAddLine}>
              {t('purchase.addFirstItem', '添加第一项采购')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
