import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { Tag } from 'antd';
import type { ReactNode } from 'react';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { dateText } from '@/utils/date';
import { calcLineAmountCents, detectAdvanceMode } from '../shared/model';
import { termLabelKey, VoucherPreviewTrigger } from '../shared/ui';
import { usePurchaseFormModalStyles } from './purchaseFormModal.style';

type DiffCard = {
  key: string;
  label: string;
  before: ReactNode;
  after: ReactNode;
  changed: boolean;
};

export function PurchaseReviewSummary({
  order,
  isChange,
  targetRev,
  prevRev,
}: {
  order: Purchase.PurchaseOrder;
  isChange: boolean;
  targetRev: Purchase.PurchaseOrderRevision;
  prevRev?: Purchase.PurchaseOrderRevision | null;
}) {
  const t = useI18n();
  const { styles, cx } = usePurchaseFormModalStyles();

  const advanceModeLabel = (rev: Purchase.PurchaseOrderRevision) => {
    const mode = detectAdvanceMode(rev.totalAmount, rev.advanceAmount);
    if (mode === 'FULL') return t('purchase.advanceFull', '全额垫付');
    if (mode === 'PARTIAL') return t('purchase.advancePartial', '部分垫付');
    return t('purchase.advanceNone', '不垫付');
  };

  const baseTermLabel = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) {
      return t('purchase.noDirectPaymentNeeded', '无需公司直付');
    }
    return t(
      `purchase.${termLabelKey(rev.paymentTerm)}`,
      (purchaseZh as Record<string, string>)[termLabelKey(rev.paymentTerm)],
    );
  };

  const invoiceConditionText = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) {
      return t('purchase.notApplicable', '不适用');
    }
    if (!rev.invoiceRequired) {
      return t('purchase.invoiceNotRequired', '不要求见票付款');
    }
    return rev.paymentTerm === 'SPLIT'
      ? t('purchase.invoiceRequiredSplitLabel', '尾款须票后付款（订金不等票）')
      : t('purchase.invoiceRequiredLabel', '须票后付款');
  };

  const stageSummaryText = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) return '—';
    if (rev.paymentTerm === 'SPLIT') {
      return `${t('purchase.depositShort', '订金')} ${cny(rev.depositAmount)} + ${t('purchase.balanceShort', '尾款')} ${cny(rev.balanceAmount)}`;
    }
    return `${baseTermLabel(rev)} ${cny(rev.directAmount)}`;
  };

  const items = targetRev.items ?? [];
  const hasSplitDirect =
    (targetRev.directAmount ?? 0) > 0 && targetRev.paymentTerm === 'SPLIT';

  const diffCards: DiffCard[] =
    isChange && prevRev
      ? [
          {
            key: 'totalAmount',
            label: t('purchase.colTotalAmount', '采购总额（CNY）'),
            before: cny(prevRev.totalAmount),
            after: cny(targetRev.totalAmount),
            changed: prevRev.totalAmount !== targetRev.totalAmount,
          },
          {
            key: 'advance',
            label: t('purchase.colEmployeeAdvance', '员工垫付（CNY）'),
            before: (
              <>
                {cny(prevRev.advanceAmount)}
                {prevRev.employeeName ? ` · ${prevRev.employeeName}` : ''}
              </>
            ),
            after: (
              <>
                {cny(targetRev.advanceAmount)}
                {targetRev.employeeName ? ` · ${targetRev.employeeName}` : ''}
                {targetRev.advanceAttachments?.length ? (
                  <span className="ml-1.5">
                    <VoucherPreviewTrigger
                      attachments={targetRev.advanceAttachments}
                    />
                  </span>
                ) : null}
              </>
            ),
            changed:
              prevRev.advanceAmount !== targetRev.advanceAmount ||
              prevRev.employeeId !== targetRev.employeeId,
          },
          {
            key: 'directAmount',
            label: t('purchase.colCompanyDirect', '公司直付额（CNY）'),
            before: cny(prevRev.directAmount),
            after: cny(targetRev.directAmount),
            changed: prevRev.directAmount !== targetRev.directAmount,
          },
          {
            key: 'supplier',
            label: t('purchase.colSupplier', '供应商'),
            before: prevRev.supplierName,
            after: targetRev.supplierName,
            changed: prevRev.supplierId !== targetRev.supplierId,
          },
          {
            key: 'paymentTerm',
            label: t('purchase.supplierPaymentTerm', '供应商付款约定'),
            before: `${baseTermLabel(prevRev)} · ${invoiceConditionText(prevRev)}`,
            after: `${baseTermLabel(targetRev)} · ${invoiceConditionText(targetRev)}`,
            changed:
              prevRev.paymentTerm !== targetRev.paymentTerm ||
              Boolean(prevRev.invoiceRequired) !==
                Boolean(targetRev.invoiceRequired) ||
              (prevRev.directAmount ?? 0) > 0 !==
                (targetRev.directAmount ?? 0) > 0,
          },
          ...(prevRev.paymentTerm === 'SPLIT' ||
          targetRev.paymentTerm === 'SPLIT'
            ? [
                {
                  key: 'stageAmounts',
                  label: t(
                    'purchase.reviewStageAmountsDiff',
                    '订金 / 尾款阶段金额',
                  ),
                  before: stageSummaryText(prevRev),
                  after: stageSummaryText(targetRev),
                  changed:
                    prevRev.paymentTerm !== targetRev.paymentTerm ||
                    prevRev.depositAmount !== targetRev.depositAmount ||
                    prevRev.balanceAmount !== targetRev.balanceAmount,
                },
              ]
            : []),
        ]
      : [];

  type ItemRow = Purchase.PurchaseOrderItem & { _rowKey: string };
  const itemRows = (lines: Purchase.PurchaseOrderItem[]): ItemRow[] =>
    lines.map((line, index) => ({
      ...line,
      _rowKey: String(line.id ?? `${line.productName}-${index}`),
    }));

  const itemColumns: ProColumns<ItemRow>[] = [
    {
      title: t('purchase.itemSourceTitle', '来源 / 采购项'),
      key: 'productName',
      search: false,
      render: (_, line) => (
        <div>
          <strong className="font-semibold text-[var(--ant-color-text)]">
            {line.productName}
          </strong>
          <div className="text-xs text-[var(--ant-color-text-secondary)]">
            {line.orderItemId
              ? t('purchase.itemFromOrder', '订单带入')
              : t('purchase.itemManual', '手动录入')}
          </div>
        </div>
      ),
    },
    {
      title: t('purchase.itemSpec', '规格说明'),
      key: 'specification',
      search: false,
      render: (_, line) => line.specification || '—',
    },
    {
      title: t('purchase.itemQty', '数量'),
      key: 'quantity',
      search: false,
      className: 'whitespace-nowrap tabular-nums',
      render: (_, line) => `${line.quantity} ${line.unitName || ''}`.trim(),
    },
    {
      title: t('purchase.itemUnitPrice', '采购单价（CNY）'),
      key: 'unitPrice',
      align: 'right',
      search: false,
      className: 'whitespace-nowrap tabular-nums',
      render: (_, line) => cny(line.unitPrice),
    },
    {
      title: t('purchase.itemSubtotal', '小计（CNY）'),
      key: 'lineAmount',
      align: 'right',
      search: false,
      className: 'whitespace-nowrap tabular-nums font-semibold',
      render: (_, line) => {
        if (line.lineAmount != null) return cny(line.lineAmount);
        const cents = calcLineAmountCents(line.quantity, line.unitPrice);
        return cents != null ? cny(centsText(cents)) : '—';
      },
    },
    {
      title: t('purchase.remark', '备注'),
      key: 'remark',
      search: false,
      render: (_, line) => (
        <span className="whitespace-pre-wrap break-words">
          {line.remark || '—'}
        </span>
      ),
    },
  ];

  const poLabel =
    order.purchaseNumber || t('purchase.unnumberedDraft', '未编号草稿');

  const renderItems = (lines: Purchase.PurchaseOrderItem[]) => (
    <ProTable<ItemRow>
      rowKey="_rowKey"
      columns={itemColumns}
      dataSource={itemRows(lines)}
      search={false}
      options={false}
      dateFormatter="string"
      pagination={false}
      toolBarRender={false}
      cardProps={false}
      scroll={{ x: 640 }}
    />
  );

  return (
    <>
      <section
        className={styles.card}
        aria-label={t('purchase.reviewSummaryAria', '采购审批摘要')}
      >
        <header className={styles.reviewCardHeadBar}>
          <div className={styles.reviewDocMeta}>
            <Tag color="orange" className="!m-0">
              {isChange
                ? t('purchase.revPendingChange', '变更待审批')
                : t('purchase.revPending', '待审批')}
            </Tag>
            <span className={styles.reviewSupplierName}>
              {targetRev.supplierName}
            </span>
          </div>
          <div className={styles.reviewChips}>
            <span className={styles.reviewChip}>
              <span>{t('purchase.filterPurchaseNumber', '采购单')}</span>
              <strong className="font-mono">{poLabel}</strong>
            </span>
            {order.externalNumber && (
              <span className={styles.reviewChip}>
                <span>{t('purchase.reviewExternalNoShort', '第三方单号')}</span>
                <strong className="font-mono">{order.externalNumber}</strong>
              </span>
            )}
            <span className={styles.reviewChip}>
              <span>{t('purchase.payLockedRelatedOrder', '关联订单')}</span>
              <strong className={order.orderNumber ? 'font-mono' : undefined}>
                {order.orderNumber || t('purchase.standaloneShort', '独立采购')}
              </strong>
            </span>
            {order.purchaserName && (
              <span className={styles.reviewChip}>
                <span>{t('purchase.purchaser', '采购人')}</span>
                <strong>{order.purchaserName}</strong>
              </span>
            )}
          </div>
        </header>

        <div className={styles.reviewSummaryBody}>
          <div className={styles.reviewAmountGrid}>
            <div className={styles.reviewMetric}>
              <span>
                {isChange
                  ? t('purchase.reviewProposedTotal', '拟变更采购总额（CNY）')
                  : t('purchase.reviewApprovalTotal', '审批采购总额（CNY）')}
              </span>
              <strong>{cny(targetRev.totalAmount)}</strong>
              <small>
                {t(
                  'purchase.reviewTotalItemsLockHint',
                  '共 {count} 项明细 · 审批后锁定',
                  { count: items.length },
                )}
              </small>
            </div>

            <div className={styles.reviewMetric}>
              <span>
                <i className={styles.reviewDotEmp} aria-hidden="true" />
                {t('purchase.colEmployeeAdvance', '员工垫付（CNY）')} ·{' '}
                {advanceModeLabel(targetRev)}
              </span>
              <strong>{cny(targetRev.advanceAmount)}</strong>
              <small>
                {(targetRev.advanceAmount ?? 0) > 0 ? (
                  <>
                    {targetRev.employeeName || '—'}
                    {targetRev.advancedAt
                      ? ` · ${dateText(targetRev.advancedAt)}`
                      : ''}
                    {targetRev.advanceAttachments?.length ? (
                      <span className="ml-1.5">
                        <VoucherPreviewTrigger
                          attachments={targetRev.advanceAttachments}
                        />
                      </span>
                    ) : null}
                  </>
                ) : (
                  t('purchase.noEmployeeAdvance', '无员工垫付')
                )}
              </small>
            </div>

            <div className={styles.reviewMetric}>
              <span>
                <i className={styles.reviewDotComp} aria-hidden="true" />
                {t('purchase.splitSummaryDirect', '公司直付供应商（CNY）')}
              </span>
              <strong>{cny(targetRev.directAmount)}</strong>
              <small>
                <span>{baseTermLabel(targetRev)}</span>
                {(targetRev.directAmount ?? 0) > 0 && (
                  <>
                    {' · '}
                    <span>{invoiceConditionText(targetRev)}</span>
                  </>
                )}
              </small>
            </div>
          </div>

          {hasSplitDirect && (
            <section
              className={styles.reviewStageBox}
              aria-label={t(
                'purchase.reviewStageBreakdownAria',
                '订金与尾款拆分明细',
              )}
            >
              <div className={styles.reviewStageCol}>
                <span>
                  {t('purchase.reviewDirectTotalLabel', '公司直付总额（CNY）')}
                </span>
                <strong>{cny(targetRev.directAmount)}</strong>
                <small>
                  {t('purchase.termSplit', '订金加尾款')} ·{' '}
                  {t(
                    'purchase.reviewStageSplitSumHint',
                    '订金与尾款分两阶段生成付款单',
                  )}
                </small>
              </div>
              <div className={styles.reviewStageCol}>
                <span>{t('purchase.stageDeposit', '供应商订金')}（CNY）</span>
                <strong>{cny(targetRev.depositAmount)}</strong>
                <small>
                  {t(
                    'purchase.reviewDepositConditionHint',
                    '采购审批通过后生成（订金不等票）',
                  )}
                </small>
              </div>
              <div className={styles.reviewStageCol}>
                <span>{t('purchase.stageBalance', '供应商尾款')}（CNY）</span>
                <strong>{cny(targetRev.balanceAmount)}</strong>
                <small>
                  {targetRev.invoiceRequired
                    ? t(
                        'purchase.reviewBalanceConditionInvoiceHint',
                        '收货验收通过且发票核对完成后生成',
                      )
                    : t(
                        'purchase.reviewBalanceConditionHint',
                        '收货验收通过后生成（不要求先票）',
                      )}
                </small>
              </div>
            </section>
          )}
        </div>
      </section>

      {isChange && prevRev && (
        <section
          className={cx(styles.card, styles.changeCard)}
          aria-label={t('purchase.reviewChangeDiffAria', '采购变更对比')}
        >
          <header className={styles.cardHead}>
            <div className={styles.cardTitleWrap}>
              <div>
                <h3 className={styles.cardTitle}>
                  {t(
                    'purchase.reviewChangeDiffTitle',
                    '原批准内容 → 拟变更内容',
                  )}
                </h3>
                <p className={styles.cardSubtitle}>
                  {t('purchase.changeReason', '变更原因')}：
                  {targetRev.changeReason || '—'}
                </p>
              </div>
            </div>
            <span className={styles.countBadge}>
              {t('purchase.reviewChangePausedBadge', '变更审批期间暂停下游')}
            </span>
          </header>
          <div className={styles.reviewDiffBody}>
            <div className={styles.reviewDiffGrid}>
              {diffCards.map((item) => (
                <div
                  key={item.key}
                  className={cx(
                    styles.reviewDiffItem,
                    item.changed && styles.reviewDiffItemChanged,
                  )}
                >
                  <span>{item.label}</span>
                  <div className={styles.reviewDiffVals}>
                    {item.changed ? (
                      <>
                        <span className={styles.reviewDiffBefore}>
                          {item.before}
                        </span>
                        <span
                          className={styles.reviewDiffArrow}
                          aria-hidden="true"
                        >
                          →
                        </span>
                        <strong className={styles.reviewDiffAfter}>
                          {item.after}
                        </strong>
                      </>
                    ) : (
                      <span className={styles.reviewDiffUnchanged}>
                        {item.after}
                        {t('purchase.reviewUnchangedSuffix', '（未变更）')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section
        className={styles.card}
        aria-label={t('purchase.reviewItemsAria', '采购明细核对')}
      >
        <header className={styles.cardHead}>
          <div className={styles.cardTitleWrap}>
            <div>
              <h3 className={styles.cardTitle}>
                {isChange
                  ? t('purchase.reviewProposedItemsTitle', '拟变更采购明细')
                  : t('purchase.sectionItems', '采购明细')}
              </h3>
              <p className={styles.cardSubtitle}>
                {t(
                  'purchase.reviewItemsSubtitle',
                  '采购单价与小计按 CNY 汇总，审批通过后明细与拆分同步锁定',
                )}
              </p>
            </div>
          </div>
          <span className={styles.countBadge}>
            {t('purchase.reviewItemsTotalBadge', '{count} 项 · 合计 {total}', {
              count: items.length,
              total: cny(targetRev.totalAmount),
            })}
          </span>
        </header>
        <div className={cx(styles.cardBodyFlush, styles.reviewItemsTable)}>
          {isChange && prevRev && (
            <details className="mb-2">
              <summary className="cursor-pointer">
                {t('purchase.previousItems', '原批准采购明细')}
              </summary>
              {renderItems(prevRev.items ?? [])}
            </details>
          )}
          {renderItems(items)}
        </div>
      </section>
    </>
  );
}
