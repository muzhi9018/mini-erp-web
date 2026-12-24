import {
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Button, Input, type InputRef, Tag } from 'antd';
import { useEffect, useRef } from 'react';
import { GridTable } from '@/components/GridTable';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { calcLineAmountCents } from '../shared/model';
import { usePurchaseText } from '../shared/ui';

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
  const p = usePurchaseText();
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
              <h3 className="m-0 text-base font-semibold">{p('itemsCard')}</h3>
              <Tag>{p('itemsCount', { count: lines.length })}</Tag>
            </div>
            <div className={`${styles.muted} mt-1`}>
              {p('itemsCardSubtitle')}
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
            {p('reimportOrderItems')}
          </Button>
          <Button
            type="dashed"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={onAddLine}
          >
            {p('addPurchaseItem')}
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
              `${p('itemName')} *`,
              p('itemSpec'),
              `${p('itemQtyUnit')} *`,
              `${p('itemUnitPrice')} *`,
              p('itemSubtotal'),
              p('itemRemark'),
              p('actions'),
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
                          title={p('itemSourceOrder')}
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
                      placeholder={p('itemName')}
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
                      placeholder={p('itemSpec')}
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
                        placeholder={p('itemUnitPlaceholder')}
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
                      placeholder={p('waitingUnitPrice')}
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
                        {p('waitingUnitPrice')}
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
                      aria-label={p('removeItem')}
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
                {p('addAnotherItem')}
              </Button>
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
                {p('orderImportedLegend')}
              </span>
            </div>
            <div className="text-sm font-semibold">
              {p('itemsTotalLabel')}：
              <span className="text-base text-[var(--ant-color-primary)]">
                {cny(centsText(totalCents))}
              </span>
            </div>
          </div>
        </>
      ) : (
        <div className="grid justify-items-center gap-3 rounded border border-dashed border-[var(--ant-color-border-secondary)] px-4 py-8 text-center">
          <p className="m-0 max-w-lg text-sm text-[var(--ant-color-text-secondary)]">
            {p('emptyItemsHint')}
          </p>
          <div className="flex flex-wrap gap-2">
            {mode === 'create' && (
              <Button onClick={onPickOrder}>{p('selectOrderAction')}</Button>
            )}
            <Button type="primary" onClick={onAddLine}>
              {p('addFirstItem')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
