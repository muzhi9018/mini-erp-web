import { Alert } from 'antd';
import { GridTable } from '@/components/GridTable';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { cny } from '@/pages/finance-manager/shared';
import { termLabelKey, VoucherPreviewTrigger } from '../shared/ui';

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
  const termText = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) return '—';
    const base = t(
      `purchase.${termLabelKey(rev.paymentTerm)}`,
      (purchaseZh as Record<string, string>)[termLabelKey(rev.paymentTerm)],
    );
    if (rev.paymentTerm === 'SPLIT') {
      return `${base}：${t('purchase.stageDeposit', '供应商订金')} ${cny(rev.depositAmount)} + ${t('purchase.stageBalance', '供应商尾款')} ${cny(rev.balanceAmount)}`;
    }
    return base;
  };
  const invoiceConditionText = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) return '—';
    if (!rev.invoiceRequired)
      return t('purchase.invoiceNotRequired', '不要求见票付款');
    return rev.paymentTerm === 'SPLIT'
      ? t('purchase.invoiceRequiredSplitLabel', '尾款须票后付款（订金不等票）')
      : t('purchase.invoiceRequiredLabel', '须票后付款');
  };
  return (
    <>
      {isChange && targetRev.changeReason && (
        <Alert
          showIcon
          type="warning"
          title={`${t('purchase.changeReason', '变更原因')}：${targetRev.changeReason}`}
        />
      )}

      {isChange && prevRev ? (
        <GridTable
          minimum={560}
          headers={[
            t('purchase.diffField', '核对项'),
            t('purchase.diffBefore', '变更前（已锁版本）'),
            t('purchase.diffAfter', '变更后（待审版本）'),
          ]}
        >
          <tr>
            <td>{t('purchase.colSupplier', '供应商')}</td>
            <td>{prevRev.supplierName}</td>
            <td
              className={
                prevRev.supplierId !== targetRev.supplierId
                  ? 'font-semibold text-[var(--ant-color-primary-text)]'
                  : ''
              }
            >
              {targetRev.supplierName}
            </td>
          </tr>
          <tr>
            <td>{t('purchase.colTotalAmount', '采购总额')}</td>
            <td>{cny(prevRev.totalAmount)}</td>
            <td
              className={
                prevRev.totalAmount !== targetRev.totalAmount
                  ? 'font-semibold text-[var(--ant-color-primary-text)]'
                  : ''
              }
            >
              {cny(targetRev.totalAmount)}
            </td>
          </tr>
          <tr>
            <td>{t('purchase.colEmployeeAdvance', '员工垫付')}</td>
            <td>
              {cny(prevRev.advanceAmount)}
              {prevRev.employeeName ? ` · ${prevRev.employeeName}` : ''}
              {prevRev.advanceAttachments?.length ? (
                <span className="ml-2">
                  <VoucherPreviewTrigger
                    attachments={prevRev.advanceAttachments}
                  />
                </span>
              ) : null}
            </td>
            <td
              className={
                prevRev.advanceAmount !== targetRev.advanceAmount ||
                prevRev.employeeId !== targetRev.employeeId
                  ? 'font-semibold text-[var(--ant-color-primary-text)]'
                  : ''
              }
            >
              {cny(targetRev.advanceAmount)}
              {targetRev.employeeName ? ` · ${targetRev.employeeName}` : ''}
              {targetRev.advanceAttachments?.length ? (
                <span className="ml-2">
                  <VoucherPreviewTrigger
                    attachments={targetRev.advanceAttachments}
                  />
                </span>
              ) : null}
            </td>
          </tr>
          <tr>
            <td>{t('purchase.colCompanyDirect', '公司直付额')}</td>
            <td>{cny(prevRev.directAmount)}</td>
            <td
              className={
                prevRev.directAmount !== targetRev.directAmount
                  ? 'font-semibold text-[var(--ant-color-primary-text)]'
                  : ''
              }
            >
              {cny(targetRev.directAmount)}
            </td>
          </tr>
          {((prevRev.directAmount ?? 0) > 0 ||
            (targetRev.directAmount ?? 0) > 0) && (
            <>
              <tr>
                <td>{t('purchase.supplierPaymentTerm', '供应商付款约定')}</td>
                <td>{termText(prevRev)}</td>
                <td
                  className={
                    prevRev.paymentTerm !== targetRev.paymentTerm ||
                    prevRev.depositAmount !== targetRev.depositAmount
                      ? 'font-semibold text-[var(--ant-color-primary-text)]'
                      : ''
                  }
                >
                  {termText(targetRev)}
                </td>
              </tr>
              <tr>
                <td>{t('purchase.invoiceRequiredLabel', '须票后付款')}</td>
                <td>{invoiceConditionText(prevRev)}</td>
                <td>{invoiceConditionText(targetRev)}</td>
              </tr>
            </>
          )}
        </GridTable>
      ) : (
        <dl className="grid gap-3 rounded border border-[var(--ant-color-border-secondary)] p-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.filterPurchaseNumber', '采购单号')}
            </dt>
            <dd className="m-0 font-semibold">
              {order.purchaseNumber ||
                t('purchase.unnumberedDraft', '未编号草稿')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.externalNumber', '第三方采购单号')}
            </dt>
            <dd className="m-0 font-mono">
              {order.externalNumber || t('purchase.notFilled', '未填写')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.colSupplier', '供应商')}
            </dt>
            <dd className="m-0 font-semibold">{targetRev.supplierName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.colTotalAmount', '采购总额')}
            </dt>
            <dd className="m-0 font-semibold">{cny(targetRev.totalAmount)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.colEmployeeAdvance', '员工垫付')}
            </dt>
            <dd className="m-0">
              {cny(targetRev.advanceAmount)}
              {targetRev.employeeName ? ` · ${targetRev.employeeName}` : ''}
              {targetRev.advanceAttachments?.length ? (
                <span className="ml-2">
                  <VoucherPreviewTrigger
                    attachments={targetRev.advanceAttachments}
                  />
                </span>
              ) : null}
            </dd>
          </div>
          {(targetRev.directAmount ?? 0) > 0 && (
            <>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.colCompanyDirect', '公司直付额')}
                </dt>
                <dd className="m-0">{cny(targetRev.directAmount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.supplierPaymentTerm', '供应商付款约定')}
                </dt>
                <dd className="m-0">{termText(targetRev)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('purchase.invoiceRequiredLabel', '须票后付款')}
                </dt>
                <dd className="m-0">{invoiceConditionText(targetRev)}</dd>
              </div>
            </>
          )}
        </dl>
      )}
    </>
  );
}
