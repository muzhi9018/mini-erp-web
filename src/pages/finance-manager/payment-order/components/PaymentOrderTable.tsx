import { type ProColumns, ProTable } from '@ant-design/pro-components';
import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Empty, Input, Select } from 'antd';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { cny, createFinancePagination } from '@/pages/finance-manager/shared';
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
  const columns: ProColumns<Finance.PaymentOrder>[] = [
    {
      title:
        tabKey === 'EMPLOYEE'
          ? t('purchase.payColDocNo', '付款单号')
          : t('purchase.payColDoc', '付款单 / 类型'),
      dataIndex: 'paymentNumber',
      key: 'paymentNumber',
      width: tabKey === 'EMPLOYEE' ? 211 : 212,
      className: styles.listTitle,
      render: (_, row) => {
        const stage = row.paymentStage;
        return (
          <>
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
          </>
        );
      },
    },
    ...(tabKey === 'EMPLOYEE'
      ? ([
          {
            title: t('purchase.payColSourceReimb', '源报销单号'),
            dataIndex: 'reimbursementNumber',
            key: 'reimbursementNumber',
            width: 192,
            render: (_, row) => {
              const reimbursementId =
                row.sourceType === 'REIMBURSEMENT' ? row.sourceId : null;
              const reimbursementNumber =
                row.sourceType === 'REIMBURSEMENT'
                  ? (row.reimbursementNumber ?? row.sourceNumber ?? null)
                  : null;
              return reimbursementId && canReimbQuery ? (
                <Link to={reimbursementDetailPath(reimbursementId)}>
                  {reimbursementNumber || reimbursementId}
                </Link>
              ) : (
                reimbursementNumber || '—'
              );
            },
          },
          {
            title: t('purchase.payColSourcePurchase', '源采购单号'),
            dataIndex: 'purchaseNumber',
            key: 'purchaseNumber',
            width: 157,
            render: (_, row) =>
              row.purchaseOrderId && canPurchaseQuery ? (
                <Link to={purchaseDetailPath(row.purchaseOrderId)}>
                  {row.purchaseNumber || row.purchaseOrderId}
                </Link>
              ) : (
                row.purchaseNumber || '—'
              ),
          },
          {
            title: t('purchase.payEmpFilterPayee', '收款员工'),
            dataIndex: 'payeeName',
            key: 'payeeName',
            width: 80,
            className: 'whitespace-nowrap',
          },
        ] as ProColumns<Finance.PaymentOrder>[])
      : ([
          {
            title: t('purchase.payColPayee', '收款对象'),
            dataIndex: 'payeeName',
            key: 'payeeName',
            width: 196,
            render: (_, row) => (
              <>
                <div className="break-words">{row.payeeName}</div>
                <div className={`${styles.muted} text-xs`}>
                  {partyRoleKey(row.sourceType)}
                </div>
              </>
            ),
          },
          {
            title: t('purchase.payColSource', '业务来源'),
            dataIndex: 'sourceNumber',
            key: 'sourceNumber',
            width: 192,
            render: (_, row) => {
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
              return (
                <div className="grid gap-0.5 whitespace-nowrap">
                  {row.sourceType === 'REIMBURSEMENT' ? (
                    <>
                      <div>
                        {reimbursementId && canReimbQuery ? (
                          <Link to={reimbursementDetailPath(reimbursementId)}>
                            {reimbursementNumber || reimbursementId}
                          </Link>
                        ) : (
                          reimbursementNumber || '—'
                        )}
                      </div>
                      {purchaseNumber && (
                        <div className={styles.muted}>
                          {t('purchase.paySourcePurchaseLabel', '采购单')}{' '}
                          {purchaseOrderId && canPurchaseQuery ? (
                            <Link to={purchaseDetailPath(purchaseOrderId)}>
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
                          <Link to={purchaseDetailPath(purchaseOrderId)}>
                            {purchaseNumber || payableNumber || purchaseOrderId}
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
                            to={payoutDetailPath(row.sourceType, row.sourceId)}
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
                          {t('purchase.paySourceProblemOrderLabel', '原订单')}{' '}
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
              );
            },
          },
        ] as ProColumns<Finance.PaymentOrder>[])),
    {
      title: t('purchase.payColLocked', '锁定金额（CNY）'),
      dataIndex: 'amount',
      key: 'amount',
      width: tabKey === 'EMPLOYEE' ? 115 : 128,
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, row) => <strong>{cny(row.amount)}</strong>,
    },
    {
      title:
        tabKey === 'EMPLOYEE'
          ? t('purchase.payColPaidShort', '已付（CNY）')
          : t('purchase.payColPaid', '已执行（CNY）'),
      dataIndex: 'netPaidAmount',
      key: 'netPaidAmount',
      width: tabKey === 'EMPLOYEE' ? 115 : 128,
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, row) => cny(row.netPaidAmount),
    },
    {
      title:
        tabKey === 'EMPLOYEE'
          ? t('purchase.payColRemainingShort', '未付（CNY）')
          : t('purchase.payColRemaining', '未执行（CNY）'),
      dataIndex: 'remainingAmount',
      key: 'remainingAmount',
      width: tabKey === 'EMPLOYEE' ? 115 : 128,
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, row) => cny(row.remainingAmount),
    },
    {
      title:
        tabKey === 'EMPLOYEE'
          ? t('purchase.payFilterStatus', '付款状态')
          : t('purchase.status', '状态'),
      dataIndex: 'executionStatus',
      key: 'executionStatus',
      width: 132,
      render: (_, row) => (
        <PaymentExecutionStatusTag status={row.executionStatus} />
      ),
    },
    {
      title: t('purchase.actions', '操作'),
      key: 'actions',
      width: tabKey === 'EMPLOYEE' ? 122 : 212,
      align: 'right',
      valueType: 'option',
      render: (_, row) => (
        <PaymentOrderActions
          row={row}
          fromTab={tabKey}
          canExecutePay={canExecutePay}
          requirePositiveRemaining
          blockedFallback={t('purchase.payPaused', '采购变更暂停')}
          onExecute={onExecute}
          onResolve={onResolve}
        />
      ),
    },
  ];
  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows}`}
    >
      <form
        className={styles.queryFilters}
        onSubmit={(event) => {
          event.preventDefault();
          onAppliedChange({ ...draft, page: 1 });
        }}
      >
        <div className="erp-query-field">
          <span>
            {tabKey === 'EMPLOYEE'
              ? t('purchase.payEmpFilterKeyword', '付款单 / 报销 / 采购单号')
              : t('purchase.payFilterKeyword', '付款单 / 来源单号')}
          </span>
          <Input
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
          />
        </div>
        <div className="erp-query-field">
          <span>
            {tabKey === 'EMPLOYEE'
              ? t('purchase.payEmpFilterPayee', '收款员工')
              : t('purchase.payFilterPayee', '收款对象')}
          </span>
          <Input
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
          />
        </div>
        {tabKey === 'ALL' && (
          <div className="erp-query-field">
            <span>{t('purchase.payFilterType', '付款类型')}</span>
            <Select
              allowClear
              aria-label={t('purchase.payFilterType', '付款类型')}
              placeholder={t('purchase.payFilterType', '付款类型')}
              value={draft.sourceType}
              options={sourceTypeOptions}
              onChange={(val) => onDraftChange({ ...draft, sourceType: val })}
            />
          </div>
        )}
        <div className="erp-query-field">
          <span>{t('purchase.payFilterStatus', '付款状态')}</span>
          <PaymentStatusSelect
            value={draft.executionStatus}
            onChange={(val) =>
              onDraftChange({ ...draft, executionStatus: val })
            }
          />
        </div>
        <PaymentFilterButtons
          onReset={() => {
            const clean = emptyPaymentFilter();
            onDraftChange(clean);
            onAppliedChange(clean);
          }}
        />
      </form>

      {!(tabKey === 'EMPLOYEE' ? canPaymentList : canPaymentQuery) ? (
        <div className="p-4">
          <Alert
            showIcon
            type="warning"
            title={t('purchase.noAccess', '当前身份暂无可用采购功能权限')}
          />
        </div>
      ) : query.data?.records.length ? (
        <ProTable<Finance.PaymentOrder>
          className={styles.protoProTable}
          rowKey="id"
          columns={columns}
          dataSource={uniquePaymentOrders(query.data.records)}
          loading={query.isFetching}
          search={false}
          options={false}
          toolBarRender={false}
          cardProps={false}
          dateFormatter="string"
          pagination={createFinancePagination({
            current: applied.page,
            total: query.data.total,
            t,
            onChange: (nextPage) =>
              onAppliedChange({ ...applied, page: nextPage }),
          })}
          scroll={{ x: tabKey === 'EMPLOYEE' ? 1239 : 1328 }}
        />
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
