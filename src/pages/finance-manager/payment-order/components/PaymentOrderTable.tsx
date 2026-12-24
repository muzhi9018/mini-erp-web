import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Empty, Input, Select } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  paymentDetailPath,
  purchaseDetailPath,
  reimbursementDetailPath,
  reimbursementPath,
  stageLabelKey,
} from '@/pages/purchase-manager/shared/ui';
import { problemDetailPath } from '@/pages/sales-manager/problem-order/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { payoutDetailPath } from '../../payouts/path';
import {
  emptyPaymentFilter,
  type PaymentTabFilter,
  paymentBusinessTypeKey,
  paymentSourceTypes,
  uniquePaymentOrders,
} from '../paymentOrderFilters';
import {
  PaymentFilterButtons,
  PaymentOrderActions,
  PaymentStatusSelect,
} from './PaymentOrderParts';

export function PaymentOrderTable({
  query,
  tabKey,
  draft,
  applied,
  onDraftChange,
  onAppliedChange,
  permissions,
  onExecute,
  onResolve,
}: {
  query: UseQueryResult<Common.Page<Finance.PaymentOrder>>;
  tabKey: 'ALL' | 'EMPLOYEE';
  draft: PaymentTabFilter;
  applied: PaymentTabFilter;
  onDraftChange: (next: PaymentTabFilter) => void;
  onAppliedChange: (next: PaymentTabFilter) => void;
  permissions: {
    canPaymentList: boolean;
    canPaymentQuery: boolean;
    canExecutePay: boolean;
    canReimbQuery: boolean;
    canPurchaseQuery: boolean;
    canPayableQuery: boolean;
    canReadPayrollSource: boolean;
    canReadCommissionSource: boolean;
    canProblemQuery: boolean;
    canOrderQuery: boolean;
  };
  onExecute: (id: Finance.Id) => void;
  onResolve: (id: Finance.Id) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const {
    canPaymentList,
    canPaymentQuery,
    canExecutePay,
    canReimbQuery,
    canPurchaseQuery,
    canReadPayrollSource,
    canReadCommissionSource,
    canProblemQuery,
    canOrderQuery,
  } = permissions;
  const sourceTypeOptions = paymentSourceTypes.map((value) => ({
    value,
    label: t(
      `purchase.${paymentBusinessTypeKey(value)}`,
      (purchaseZh as Record<string, string>)[paymentBusinessTypeKey(value)],
    ),
  }));
  const hasFilter = Boolean(
    applied.keyword ||
      applied.payeeName ||
      applied.sourceType ||
      applied.executionStatus,
  );
  const partyRoleKey = (sourceType: Finance.PaymentSourceType) => {
    if (sourceType === 'PURCHASE')
      return t('purchase.payPartySupplier', '供应商');
    if (sourceType === 'REIMBURSEMENT')
      return t('purchase.payPartyEmployee', '垫付员工');
    if (sourceType === 'COMPENSATION')
      return t('purchase.payPartyCompensation', '赔付收款人');
    if (sourceType === 'PAYROLL')
      return t('purchase.payPartyPayroll', '销售员');
    return t('purchase.payPartyCommission', '代理');
  };
  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows}`}
    >
      <div className={styles.filters}>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {tabKey === 'EMPLOYEE'
              ? t('purchase.payEmpFilterKeyword', '付款单 / 报销 / 采购单号')
              : t('purchase.payFilterKeyword', '付款单 / 来源单号')}
          </span>
          <Input
            style={{ width: 210, maxWidth: '100%' }}
            allowClear
            placeholder={
              tabKey === 'EMPLOYEE'
                ? t('purchase.payEmpFilterKeyword', '付款单 / 报销 / 采购单号')
                : t(
                    'purchase.payFilterKeywordPlaceholder',
                    '付款单、问题单、报销、采购或工资单号',
                  )
            }
            value={draft.keyword}
            onChange={(e) =>
              onDraftChange({ ...draft, keyword: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {tabKey === 'EMPLOYEE'
              ? t('purchase.payEmpFilterPayee', '收款员工')
              : t('purchase.payFilterPayee', '收款对象')}
          </span>
          <Input
            style={{ width: 170, maxWidth: '100%' }}
            allowClear
            placeholder={
              tabKey === 'EMPLOYEE'
                ? t('purchase.payEmpFilterPayee', '收款员工')
                : t(
                    'purchase.payFilterPayeePlaceholder',
                    '供应商、员工、代理或赔付收款人',
                  )
            }
            value={draft.payeeName}
            onChange={(e) =>
              onDraftChange({ ...draft, payeeName: e.target.value })
            }
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        {tabKey === 'ALL' && (
          <div className="grid gap-1.5">
            <span className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.payFilterType', '付款类型')}
            </span>
            <Select
              style={{ width: 160 }}
              allowClear
              aria-label={t('purchase.payFilterType', '付款类型')}
              placeholder={t('purchase.payFilterType', '付款类型')}
              value={draft.sourceType}
              options={sourceTypeOptions}
              onChange={(val) => onDraftChange({ ...draft, sourceType: val })}
            />
          </div>
        )}
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.payFilterStatus', '付款状态')}
          </span>
          <PaymentStatusSelect
            value={draft.executionStatus}
            onChange={(val) =>
              onDraftChange({ ...draft, executionStatus: val })
            }
          />
        </div>
        <PaymentFilterButtons
          onQuery={() => onAppliedChange({ ...draft, page: 1 })}
          onReset={() => {
            const clean = emptyPaymentFilter();
            onDraftChange(clean);
            onAppliedChange(clean);
          }}
        />
      </div>

      {!(tabKey === 'EMPLOYEE' ? canPaymentList : canPaymentQuery) ? (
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
            minimum={tabKey === 'EMPLOYEE' ? 1239 : 1328}
            widths={
              tabKey === 'EMPLOYEE'
                ? [211, 192, 157, 80, 115, 115, 115, 132, 122]
                : [212, 196, 192, 128, 128, 128, 132, 212]
            }
            alignRight={tabKey === 'EMPLOYEE' ? [4, 5, 6] : [3, 4, 5]}
            headers={
              tabKey === 'EMPLOYEE'
                ? [
                    t('purchase.payColDocNo', '付款单号'),
                    t('purchase.payColSourceReimb', '源报销单号'),
                    t('purchase.payColSourcePurchase', '源采购单号'),
                    t('purchase.payEmpFilterPayee', '收款员工'),
                    t('purchase.payColLocked', '锁定金额'),
                    t('purchase.payColPaidShort', '已付'),
                    t('purchase.payColRemainingShort', '未付'),
                    t('purchase.payFilterStatus', '付款状态'),
                    t('purchase.actions', '操作'),
                  ]
                : [
                    t('purchase.payColDoc', '付款单 / 类型'),
                    t('purchase.payColPayee', '收款对象'),
                    t('purchase.payColSource', '业务来源'),
                    t('purchase.payColLocked', '锁定金额'),
                    t('purchase.payColPaid', '已执行'),
                    t('purchase.payColRemaining', '未执行'),
                    t('purchase.status', '状态'),
                    t('purchase.actions', '操作'),
                  ]
            }
          >
            {uniquePaymentOrders(query.data.records).map((row) => {
              const reimbursementId =
                row.sourceType === 'REIMBURSEMENT' ? row.sourceId : null;
              const reimbursementNumber =
                row.sourceType === 'REIMBURSEMENT'
                  ? (row.reimbursementNumber ?? row.sourceNumber ?? null)
                  : null;
              const purchaseOrderId = row.purchaseOrderId;
              const payableNumber =
                row.payableNumber ??
                (row.sourceType === 'PURCHASE'
                  ? (row.purchaseNumber ?? row.sourceNumber)
                  : null);
              const purchaseNumber = row.purchaseNumber;
              const stage = row.paymentStage;
              return (
                <tr key={String(row.id)}>
                  <td className={styles.listTitle}>
                    <Link to={`${paymentDetailPath(row.id)}?from=${tabKey}`}>
                      {row.paymentNumber}
                    </Link>
                    {tabKey === 'ALL' && (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-[var(--ant-color-text-secondary)]">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            row.sourceType === 'REIMBURSEMENT'
                              ? 'bg-emerald-500'
                              : row.sourceType === 'COMPENSATION'
                                ? 'bg-amber-500'
                                : row.sourceType === 'PURCHASE'
                                  ? 'bg-blue-500'
                                  : 'bg-violet-500'
                          }`}
                        />
                        {t(
                          `purchase.${paymentBusinessTypeKey(row.sourceType)}`,
                          (purchaseZh as Record<string, string>)[
                            paymentBusinessTypeKey(row.sourceType)
                          ],
                        )}
                        {stage
                          ? ` · ${t(`purchase.${stageLabelKey(stage)}`, (purchaseZh as Record<string, string>)[stageLabelKey(stage)])}`
                          : row.sourceType === 'PAYROLL' ||
                              row.sourceType === 'COMMISSION'
                            ? ` · ${t('purchase.payActionFullPay', '整单全额发放')}`
                            : ''}
                      </span>
                    )}
                  </td>

                  {tabKey === 'EMPLOYEE' ? (
                    <>
                      <td>
                        {reimbursementId && canReimbQuery ? (
                          <Link to={reimbursementDetailPath(reimbursementId)}>
                            {reimbursementNumber || reimbursementId}
                          </Link>
                        ) : (
                          reimbursementNumber || '—'
                        )}
                      </td>
                      <td>
                        {purchaseOrderId && canPurchaseQuery ? (
                          <Link to={purchaseDetailPath(purchaseOrderId)}>
                            {purchaseNumber || purchaseOrderId}
                          </Link>
                        ) : (
                          purchaseNumber || '—'
                        )}
                      </td>
                      <td className="whitespace-nowrap">{row.payeeName}</td>
                    </>
                  ) : (
                    <>
                      <td>
                        <div className="break-words">{row.payeeName}</div>
                        <div className={`${styles.muted} text-xs`}>
                          {partyRoleKey(row.sourceType)}
                        </div>
                      </td>
                      <td>
                        <div className="grid gap-0.5 whitespace-nowrap">
                          {row.sourceType === 'REIMBURSEMENT' ? (
                            <>
                              <div>
                                {reimbursementId && canReimbQuery ? (
                                  <Link
                                    to={reimbursementDetailPath(
                                      reimbursementId,
                                    )}
                                  >
                                    {reimbursementNumber || reimbursementId}
                                  </Link>
                                ) : (
                                  reimbursementNumber || '—'
                                )}
                              </div>
                              {purchaseNumber && (
                                <div className={styles.muted}>
                                  {t(
                                    'purchase.paySourcePurchaseLabel',
                                    '采购单',
                                  )}{' '}
                                  {purchaseOrderId && canPurchaseQuery ? (
                                    <Link
                                      to={purchaseDetailPath(purchaseOrderId)}
                                    >
                                      {purchaseNumber}
                                    </Link>
                                  ) : (
                                    purchaseNumber
                                  )}
                                </div>
                              )}
                            </>
                          ) : row.sourceType === 'PURCHASE' ? (
                            <>
                              <div>
                                {purchaseOrderId && canPurchaseQuery ? (
                                  <Link
                                    to={purchaseDetailPath(purchaseOrderId)}
                                  >
                                    {purchaseNumber ||
                                      payableNumber ||
                                      purchaseOrderId}
                                  </Link>
                                ) : (
                                  purchaseNumber || payableNumber || '—'
                                )}
                              </div>
                              <div className={styles.muted}>
                                {row.orderNumber ? (
                                  <>
                                    {t('purchase.paySourceOrderLabel', '订单')}{' '}
                                    {row.orderId && canOrderQuery ? (
                                      <Link to={orderDetailPath(row.orderId)}>
                                        {row.orderNumber}
                                      </Link>
                                    ) : (
                                      row.orderNumber
                                    )}
                                  </>
                                ) : (
                                  t('purchase.payNoLinkedOrder', '无关联订单')
                                )}
                              </div>
                            </>
                          ) : row.sourceType === 'PAYROLL' ||
                            row.sourceType === 'COMMISSION' ? (
                            <>
                              <div>
                                {row.sourceId != null &&
                                ((row.sourceType === 'PAYROLL' &&
                                  canReadPayrollSource) ||
                                  (row.sourceType === 'COMMISSION' &&
                                    canReadCommissionSource)) ? (
                                  <Link
                                    to={payoutDetailPath(
                                      row.sourceType,
                                      row.sourceId,
                                    )}
                                  >
                                    {row.sourceNumber || String(row.sourceId)}
                                  </Link>
                                ) : (
                                  row.sourceNumber || '—'
                                )}
                              </div>
                              <div className={styles.muted}>
                                {row.sourceType === 'PAYROLL'
                                  ? t('purchase.payTabPayroll', '员工薪资')
                                  : t('purchase.payTabCommission', '代理佣金')}
                              </div>
                            </>
                          ) : row.sourceType === 'COMPENSATION' ? (
                            <>
                              <div>
                                {row.sourceId != null && canProblemQuery ? (
                                  <Link to={problemDetailPath(row.sourceId)}>
                                    {row.problemNumber ||
                                      row.sourceNumber ||
                                      String(row.sourceId)}
                                  </Link>
                                ) : (
                                  row.problemNumber || row.sourceNumber || '—'
                                )}
                              </div>
                              {row.orderNumber && (
                                <div className={styles.muted}>
                                  {t(
                                    'purchase.paySourceProblemOrderLabel',
                                    '原订单',
                                  )}{' '}
                                  {row.orderId && canOrderQuery ? (
                                    <Link to={orderDetailPath(row.orderId)}>
                                      {row.orderNumber}
                                    </Link>
                                  ) : (
                                    row.orderNumber
                                  )}
                                </div>
                              )}
                            </>
                          ) : (
                            <div>{row.sourceNumber || '—'}</div>
                          )}
                        </div>
                      </td>
                    </>
                  )}

                  <td className="quote-right whitespace-nowrap">
                    <strong>{cny(row.amount)}</strong>
                  </td>
                  <td className="quote-right whitespace-nowrap">
                    {cny(row.netPaidAmount)}
                  </td>
                  <td className="quote-right whitespace-nowrap">
                    {cny(row.remainingAmount)}
                  </td>
                  <td>
                    <PaymentExecutionStatusTag status={row.executionStatus} />
                  </td>
                  <td>
                    <PaymentOrderActions
                      row={row}
                      fromTab={tabKey}
                      canExecutePay={canExecutePay}
                      requirePositiveRemaining
                      blockedFallback={t('purchase.payPaused', '采购变更暂停')}
                      onExecute={onExecute}
                      onResolve={onResolve}
                    />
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
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              tabKey === 'EMPLOYEE'
                ? hasFilter
                  ? t('purchase.payEmpNoMatch', '暂无符合条件的报销付款单')
                  : t('purchase.payEmpEmpty', '暂无报销付款单')
                : hasFilter
                  ? t('purchase.payAllNoMatch', '暂无符合条件的付款单')
                  : t('purchase.payAllEmptyTitle', '暂无付款单')
            }
          />
          {hasFilter ? (
            <Button
              onClick={() => {
                const clean = emptyPaymentFilter();
                onDraftChange(clean);
                onAppliedChange(clean);
              }}
            >
              {t('purchase.reset', '重置筛选')}
            </Button>
          ) : tabKey === 'EMPLOYEE' ? (
            <>
              <span className={`${styles.muted} text-center`}>
                {t(
                  'purchase.payEmpEmptyHint',
                  '采购报销须先在“报销单”完成财务核对通过后，才会自动生成员工报销付款单进入本页签；此处不提供手工新建付款单。',
                )}
              </span>
              {canReimbQuery && (
                <Button onClick={() => history.push(reimbursementPath)}>
                  {t('purchase.goReimbursements', '前往报销单')}
                </Button>
              )}
            </>
          ) : (
            <span className={`${styles.muted} text-center`}>
              {t(
                'purchase.payAllEmptyHint',
                '采购审批、报销核对、问题单赔付安排或工资／佣金月结生成后，对应付款与发放单会自动汇总到此处。',
              )}
            </span>
          )}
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
