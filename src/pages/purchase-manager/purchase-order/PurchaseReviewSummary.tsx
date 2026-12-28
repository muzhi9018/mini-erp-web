import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { Alert } from 'antd';
import type { ReactNode } from 'react';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { cny } from '@/pages/finance-manager/shared';
import { termLabelKey, VoucherPreviewTrigger } from '../shared/ui';

type DiffRow = {
  key: string;
  field: string;
  before: ReactNode;
  after: ReactNode;
  changed?: boolean;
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

  const diffRows: DiffRow[] =
    isChange && prevRev
      ? [
          {
            key: 'supplier',
            field: t('purchase.colSupplier', '供应商'),
            before: prevRev.supplierName,
            after: targetRev.supplierName,
            changed: prevRev.supplierId !== targetRev.supplierId,
          },
          {
            key: 'totalAmount',
            field: t('purchase.colTotalAmount', '采购总额（CNY）'),
            before: cny(prevRev.totalAmount),
            after: cny(targetRev.totalAmount),
            changed: prevRev.totalAmount !== targetRev.totalAmount,
          },
          {
            key: 'advance',
            field: t('purchase.colEmployeeAdvance', '员工垫付（CNY）'),
            before: (
              <>
                {cny(prevRev.advanceAmount)}
                {prevRev.employeeName ? ` · ${prevRev.employeeName}` : ''}
                {prevRev.advanceAttachments?.length ? (
                  <span className="ml-2">
                    <VoucherPreviewTrigger
                      attachments={prevRev.advanceAttachments}
                    />
                  </span>
                ) : null}
              </>
            ),
            after: (
              <>
                {cny(targetRev.advanceAmount)}
                {targetRev.employeeName ? ` · ${targetRev.employeeName}` : ''}
                {targetRev.advanceAttachments?.length ? (
                  <span className="ml-2">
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
            field: t('purchase.colCompanyDirect', '公司直付额（CNY）'),
            before: cny(prevRev.directAmount),
            after: cny(targetRev.directAmount),
            changed: prevRev.directAmount !== targetRev.directAmount,
          },
          ...((prevRev.directAmount ?? 0) > 0 ||
          (targetRev.directAmount ?? 0) > 0
            ? [
                {
                  key: 'paymentTerm',
                  field: t('purchase.supplierPaymentTerm', '供应商付款约定'),
                  before: termText(prevRev),
                  after: termText(targetRev),
                  changed:
                    prevRev.paymentTerm !== targetRev.paymentTerm ||
                    prevRev.depositAmount !== targetRev.depositAmount,
                },
                {
                  key: 'invoiceRequired',
                  field: t('purchase.invoiceRequiredLabel', '须票后付款'),
                  before: invoiceConditionText(prevRev),
                  after: invoiceConditionText(targetRev),
                },
              ]
            : []),
        ]
      : [];

  const diffColumns: ProColumns<DiffRow>[] = [
    {
      title: t('purchase.diffField', '核对项'),
      dataIndex: 'field',
      key: 'field',
      search: false,
    },
    {
      title: t('purchase.diffBefore', '变更前（已锁版本）'),
      key: 'before',
      search: false,
      render: (_, row) => row.before,
    },
    {
      title: t('purchase.diffAfter', '变更后（待审版本）'),
      key: 'after',
      search: false,
      render: (_, row) => (
        <span
          className={
            row.changed
              ? 'font-semibold text-[var(--ant-color-primary-text)]'
              : ''
          }
        >
          {row.after}
        </span>
      ),
    },
  ];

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
        <ProTable<DiffRow>
          rowKey="key"
          columns={diffColumns}
          dataSource={diffRows}
          search={false}
          options={false}
          dateFormatter="string"
          pagination={false}
          toolBarRender={false}
          cardProps={false}
          scroll={{ x: 560 }}
        />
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
              {t('purchase.colTotalAmount', '采购总额（CNY）')}
            </dt>
            <dd className="m-0 font-semibold">{cny(targetRev.totalAmount)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.colEmployeeAdvance', '员工垫付（CNY）')}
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
                  {t('purchase.colCompanyDirect', '公司直付额（CNY）')}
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
