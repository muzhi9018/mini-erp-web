import { Alert } from 'antd';
import { GridTable } from '@/components/GridTable';
import { cny } from '@/pages/finance-manager/shared';
import {
  termLabelKey,
  usePurchaseText,
  VoucherPreviewTrigger,
} from '../shared/ui';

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
  const p = usePurchaseText();
  const termText = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) return '—';
    const base = p(termLabelKey(rev.paymentTerm));
    if (rev.paymentTerm === 'SPLIT') {
      return `${base}：${p('stageDeposit')} ${cny(rev.depositAmount)} + ${p('stageBalance')} ${cny(rev.balanceAmount)}`;
    }
    return base;
  };
  const invoiceConditionText = (rev: Purchase.PurchaseOrderRevision) => {
    if (!((rev.directAmount ?? 0) > 0)) return '—';
    if (!rev.invoiceRequired) return p('invoiceNotRequired');
    return p(
      rev.paymentTerm === 'SPLIT'
        ? 'invoiceRequiredSplitLabel'
        : 'invoiceRequiredLabel',
    );
  };
  return (
    <>
      {isChange && targetRev.changeReason && (
        <Alert
          showIcon
          type="warning"
          title={`${p('changeReason')}：${targetRev.changeReason}`}
        />
      )}

      {isChange && prevRev ? (
        <GridTable
          minimum={560}
          headers={[p('diffField'), p('diffBefore'), p('diffAfter')]}
        >
          <tr>
            <td>{p('colSupplier')}</td>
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
            <td>{p('colTotalAmount')}</td>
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
            <td>{p('colEmployeeAdvance')}</td>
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
            <td>{p('colCompanyDirect')}</td>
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
                <td>{p('supplierPaymentTerm')}</td>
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
                <td>{p('invoiceRequiredLabel')}</td>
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
              {p('filterPurchaseNumber')}
            </dt>
            <dd className="m-0 font-semibold">
              {order.purchaseNumber || p('unnumberedDraft')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('externalNumber')}
            </dt>
            <dd className="m-0 font-mono">
              {order.externalNumber || p('notFilled')}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('colSupplier')}
            </dt>
            <dd className="m-0 font-semibold">{targetRev.supplierName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('colTotalAmount')}
            </dt>
            <dd className="m-0 font-semibold">{cny(targetRev.totalAmount)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {p('colEmployeeAdvance')}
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
                  {p('colCompanyDirect')}
                </dt>
                <dd className="m-0">{cny(targetRev.directAmount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('supplierPaymentTerm')}
                </dt>
                <dd className="m-0">{termText(targetRev)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ant-color-text-secondary)]">
                  {p('invoiceRequiredLabel')}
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
