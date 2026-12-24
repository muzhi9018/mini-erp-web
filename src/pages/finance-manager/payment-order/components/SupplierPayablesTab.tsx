import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Input, Select, Tag, Tooltip } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '@/pages/finance-manager/shared';
import {
  payableDetailPath,
  purchasePath,
  WriteoffStatusTag,
} from '@/pages/purchase-manager/shared/ui';
import {
  emptyPayableFilter,
  type PayableTabFilter,
} from '../paymentOrderFilters';

export function SupplierPayablesTab({
  query,
  draft,
  applied,
  onDraftChange,
  onAppliedChange,
  canPayableQuery,
  canPurchaseQuery,
  canExecutePay,
  onExecute,
  onPickPayments,
  onResolve,
}: {
  query: UseQueryResult<Common.Page<Finance.PurchasePayable>>;
  draft: PayableTabFilter;
  applied: PayableTabFilter;
  onDraftChange: (next: PayableTabFilter) => void;
  onAppliedChange: (next: PayableTabFilter) => void;
  canPayableQuery: boolean;
  canPurchaseQuery: boolean;
  canExecutePay: boolean;
  onExecute: (id: Finance.Id) => void;
  onPickPayments: (payments: Finance.PaymentOrder[]) => void;
  onResolve: (id: Finance.Id) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const hasFilter = Boolean(
    applied.keyword || applied.supplierName || applied.writeoffStatus,
  );
  const reset = () => {
    const clean = emptyPayableFilter();
    onDraftChange(clean);
    onAppliedChange(clean);
  };

  const handlePayableExecuteClick = (payable: Finance.PurchasePayable) => {
    const executable = (payable.executableSupplierPayments ?? []).filter(
      (item) => item.sourceType === 'PURCHASE' && item.executable,
    );
    if (executable.length === 1) {
      onExecute(executable[0].id);
    } else if (executable.length >= 2) {
      onPickPayments(executable);
    }
  };

  const payableBlockedReason = (payable: Finance.PurchasePayable) => {
    if (payable.status === 'VOIDED' || payable.writeoffStatus === 'VOIDED') {
      return t('purchase.writeoffVoided', '已作废');
    }
    if (payable.writeoffStatus === 'SETTLED') {
      return t('purchase.writeoffPayableSettled', '已结清');
    }
    if (payable.hasPendingChange)
      return t('purchase.payPaused', '采购变更暂停');
    if (payable.hasUnknownPayment)
      return t(
        'purchase.unknownBlockPayHint',
        '存在结果待核对交易，禁止重复支付，请先点击「核对原结果」',
      );
    return t(
      'purchase.noExecutableSupplierPayment',
      '当前无满足付款条件的供应商阶段付款单',
    );
  };

  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows}`}
    >
      <div className={styles.filters}>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.payableFilterKeyword', '应付 / 采购单号')}
          </span>
          <Input
            style={{ width: 210, maxWidth: '100%' }}
            allowClear
            aria-label={t('purchase.payableFilterKeyword', '应付 / 采购单号')}
            placeholder={t(
              'purchase.payableFilterKeywordPlaceholder',
              '输入应付或采购单号',
            )}
            value={draft.keyword}
            onChange={(e) =>
              onDraftChange({ ...draft, keyword: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.payableFilterSupplier', '供应商')}
          </span>
          <Input
            style={{ width: 180, maxWidth: '100%' }}
            allowClear
            aria-label={t('purchase.payableFilterSupplier', '供应商')}
            placeholder={t(
              'purchase.payableFilterSupplierPlaceholder',
              '输入供应商名称',
            )}
            value={draft.supplierName}
            onChange={(e) =>
              onDraftChange({ ...draft, supplierName: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.payableFilterStatus', '核销状态')}
          </span>
          <Select
            style={{ width: 150 }}
            allowClear
            aria-label={t('purchase.payableFilterStatus', '核销状态')}
            placeholder={t('purchase.reimbFilterStatusAll', '全部状态')}
            value={draft.writeoffStatus}
            options={[
              {
                value: 'UNPAID',
                label: t('purchase.writeoffPayableUnpaid', '未核销'),
              },
              {
                value: 'PARTIAL',
                label: t('purchase.writeoffPayablePartial', '部分核销'),
              },
              {
                value: 'SETTLED',
                label: t('purchase.writeoffPayableSettled', '已结清'),
              },
            ]}
            onChange={(val) => onDraftChange({ ...draft, writeoffStatus: val })}
          />
        </div>
        <Button
          type="primary"
          onClick={() => onAppliedChange({ ...draft, page: 1 })}
        >
          {t('purchase.query', '查询')}
        </Button>
        <Button onClick={reset}>{t('purchase.reset', '重置筛选')}</Button>
      </div>

      {!canPayableQuery ? (
        <div className="p-4">
          <Alert
            showIcon
            type="warning"
            title={t('purchase.noAccess', '当前身份暂无可用采购功能权限')}
          />
        </div>
      ) : query.data?.records.length ? (
        <>
          <GridTable
            minimum={1175}
            widths={[180, 136, 128, 128, 128, 128, 96, 251]}
            alignRight={[2, 3, 4, 5]}
            headers={[
              t('purchase.payableColDoc', '供应商应付'),
              t('purchase.payableColSupplier', '往来供应商'),
              t('purchase.payableColTotal', '账面全额'),
              t('purchase.payableColPaid', '已核销'),
              t('purchase.payableColUnpaid', '未核销'),
              t('purchase.payableColPlanned', '已安排核销'),
              t('purchase.status', '状态'),
              t('purchase.actions', '操作'),
            ]}
          >
            {query.data.records.map((row) => {
              const executable = (row.executableSupplierPayments ?? []).filter(
                (item) => item.sourceType === 'PURCHASE' && item.executable,
              );
              const unknownPay = (row.payments ?? []).find(
                (item) =>
                  item.sourceType === 'PURCHASE' && item.hasUnknownTransaction,
              );
              return (
                <tr key={String(row.purchaseOrderId)}>
                  <td className={styles.listTitle}>
                    <Link
                      className="whitespace-nowrap"
                      to={payableDetailPath(row.purchaseOrderId)}
                    >
                      {row.payableNumber}
                    </Link>
                  </td>
                  <td>
                    <div className="whitespace-nowrap">
                      {row.supplierName || '—'}
                    </div>
                  </td>
                  <td className="quote-right">
                    <strong>{cny(row.totalAmount)}</strong>
                  </td>
                  <td className="quote-right">{cny(row.paidAmount)}</td>
                  <td className="quote-right">{cny(row.unpaidAmount)}</td>
                  <td className="quote-right">
                    {cny(row.plannedWriteoffAmount)}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      <WriteoffStatusTag
                        status={row.writeoffStatus}
                        mode="payable"
                      />
                      {row.hasPendingChange && (
                        <Tag color="orange">
                          {t('purchase.revPendingChange', '变更待审批')}
                        </Tag>
                      )}
                      {row.hasUnknownPayment && (
                        <Tag color="orange">
                          {t('purchase.payUnknown', '结果待核对')}
                        </Tag>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <Button
                        type="link"
                        size="small"
                        onClick={() =>
                          history.push(payableDetailPath(row.purchaseOrderId))
                        }
                      >
                        {t('purchase.viewWriteoffDetail', '查看核销明细')}
                      </Button>
                      {canExecutePay && unknownPay && (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => onResolve(unknownPay.id)}
                        >
                          {t(
                            'purchase.reimbActionResolveUnknown',
                            '核对原结果',
                          )}
                        </Button>
                      )}
                      {canExecutePay && !unknownPay && (
                        <Tooltip
                          title={
                            executable.length === 0
                              ? payableBlockedReason(row)
                              : undefined
                          }
                        >
                          <span>
                            <Button
                              type="link"
                              size="small"
                              disabled={executable.length === 0}
                              onClick={() => handlePayableExecuteClick(row)}
                            >
                              {t('purchase.reimbActionPay', '执行支付')}
                            </Button>
                          </span>
                        </Tooltip>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </GridTable>
          <footer className={styles.listPager}>
            <span className={styles.muted}>
              {t('purchase.recordCount', '共 {count} 条', {
                count: query.data.total,
              })}
            </span>
            <Paginator
              page={applied.page}
              total={query.data.total}
              onChange={(nextPage) =>
                onAppliedChange({ ...applied, page: nextPage })
              }
            />
          </footer>
        </>
      ) : query.data ? (
        <div className="grid justify-items-center gap-3 py-10">
          <p className={`${styles.muted} m-0 text-center`}>
            {hasFilter
              ? t('purchase.payableNoMatch', '暂无符合条件的供应商应付')
              : t('purchase.payableEmptyTitle', '暂无供应商应付')}
          </p>
          <span className={`${styles.muted} text-center`}>
            {hasFilter
              ? t(
                  'purchase.payableNoMatchHint',
                  '请调整应付单号、供应商或核销状态筛选条件，或重置筛选后查看。',
                )
              : t(
                  'purchase.payableEmptyHint',
                  '调整筛选条件，或从采购单完成对应上游环节。',
                )}
          </span>
          {hasFilter ? (
            <Button onClick={reset}>{t('purchase.reset', '重置筛选')}</Button>
          ) : canPurchaseQuery ? (
            <Button onClick={() => history.push(purchasePath)}>
              {t('purchase.payGoPurchases', '查看采购单')}
            </Button>
          ) : null}
        </div>
      ) : (
        <QueryStatus
          pending={query.isPending}
          error={query.error}
          retry={() => query.refetch()}
        />
      )}
    </div>
  );
}
