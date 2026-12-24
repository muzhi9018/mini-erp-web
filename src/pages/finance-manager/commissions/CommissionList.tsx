import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import { Alert, Button, DatePicker, Empty, Input, Select, Spin } from 'antd';
import { useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { type TranslateFn, useI18n } from '@/hooks/useI18n';
import { useFinanceScopeKey } from '@/pages/finance-manager/role';
import {
  businessMonthText,
  cny,
  cny6,
  createFinancePagination,
  monthToDayjs,
  normalizeBusinessMonth,
} from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import {
  getAgentCommissionStat,
  getSalesCommissionStat,
  listAgentCommissions,
  listSalesCommissions,
} from '@/services/finance/commissions';
import { dateText } from '@/utils/date';
import { errorMessage } from '@/utils/error';
import { payoutDetailPath } from '../payouts/path';
import CommissionDetailModal from './CommissionDetailModal';
import CommissionPayoutStatusTag from './PayoutStatusTag';

type CommissionKind = 'sales' | 'agent';

export type CommissionFilter = {
  orderNumber?: string;
  customerName?: string;
  salespersonName?: string;
  agentName?: string;
  completionMonth?: string;
  payoutMonth?: string;
  commissionStatus?: Finance.CommissionStatus;
};

type CommissionRow = Pick<
  Finance.SalesCommission,
  | 'completionId'
  | 'orderId'
  | 'orderNumber'
  | 'customerName'
  | 'salespersonId'
  | 'salespersonName'
  | 'agentId'
  | 'agentName'
  | 'completionMonth'
  | 'payoutMonth'
  | 'postedAt'
  | 'postingSource'
  | 'payoutStatus'
  | 'paidAmount'
>;

type CommissionTableProps<TRow extends CommissionRow> = {
  rows: TRow[];
  pagination: ReturnType<typeof createFinancePagination>;
  loading: boolean;
  canOpenOrder: boolean;
  canOpenPayout: boolean;
  onOpenPayout: (id: Finance.Id) => void;
  onView: (id: Finance.Id) => void;
};

export function buildCommissionQuery(
  applied: CommissionFilter,
  isSales: boolean,
): Finance.CommissionQuery {
  const completionMonth = normalizeBusinessMonth(applied.completionMonth);
  const payoutMonth = normalizeBusinessMonth(applied.payoutMonth);
  return {
    ...(applied.orderNumber ? { orderNumber: applied.orderNumber } : {}),
    ...(applied.customerName ? { customerName: applied.customerName } : {}),
    ...(applied.salespersonName
      ? { salespersonName: applied.salespersonName }
      : {}),
    ...(!isSales && applied.agentName ? { agentName: applied.agentName } : {}),
    ...(completionMonth ? { completionMonth } : {}),
    ...(payoutMonth ? { payoutMonth } : {}),
    ...(applied.commissionStatus
      ? { commissionStatus: applied.commissionStatus }
      : {}),
  };
}

/** 原型计划发放日：完结月份次月 15 日；仅用于展示，不参与后端筛选。 */
export function plannedPayoutDate(payoutMonth?: string | null) {
  const month = normalizeBusinessMonth(payoutMonth);
  return month ? `${month}-15` : '—';
}

export default function CommissionList({ kind }: { kind: CommissionKind }) {
  const scopeKey = useFinanceScopeKey();
  return <CommissionContent key={scopeKey} kind={kind} scopeKey={scopeKey} />;
}

function CommissionContent({
  kind,
  scopeKey,
}: {
  kind: CommissionKind;
  scopeKey: string;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const isSales = kind === 'sales';
  const permission = isSales
    ? 'finance-manager:sales-commission:query'
    : 'finance-manager:agent-commission:query';
  const allowed = hasPermission(permission);
  const canOpenOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const canOpenPayroll = hasPermission('finance-manager:sales-payroll:query');
  const canOpenAgentPayout = hasPermission(
    'finance-manager:agent-payout:query',
  );
  const canOpenPayout = isSales ? canOpenPayroll : canOpenAgentPayout;
  const openPayout = (payoutId: Finance.Id) => {
    history.push(
      payoutDetailPath(isSales ? 'PAYROLL' : 'COMMISSION', payoutId),
    );
  };
  const openTarget = () => {
    history.push(
      isSales
        ? '/finance-manager/sales-payroll'
        : '/finance-manager/agent-payout',
    );
  };

  const [draft, setDraft] = useState<CommissionFilter>({});
  const [applied, setApplied] = useState<CommissionFilter>({});
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<Finance.Id>();
  const [moreOpen, setMoreOpen] = useState(false);

  const queryBase = buildCommissionQuery(applied, isSales);
  const listKey = isSales ? 'sales-commissions' : 'agent-commissions';
  const statKey = isSales ? 'sales-commission-stat' : 'agent-commission-stat';
  const listQuery = useQuery({
    queryKey: [listKey, scopeKey, queryBase, page],
    queryFn: () =>
      isSales
        ? listSalesCommissions({
            ...queryBase,
            pageNum: page,
            pageSize: 15,
          })
        : listAgentCommissions({
            ...queryBase,
            pageNum: page,
            pageSize: 15,
          }),
    enabled: allowed,
    retry: false,
  });
  const statQuery = useQuery({
    queryKey: [statKey, scopeKey, queryBase],
    queryFn: () =>
      isSales
        ? getSalesCommissionStat(queryBase)
        : getAgentCommissionStat(queryBase),
    enabled: allowed,
    retry: false,
  });

  const trim = (value?: string) => value?.trim() || undefined;
  const applyFilters = (event?: { preventDefault: () => void }) => {
    event?.preventDefault();
    setApplied({
      orderNumber: trim(draft.orderNumber),
      customerName: trim(draft.customerName),
      salespersonName: trim(draft.salespersonName),
      agentName: !isSales ? trim(draft.agentName) : undefined,
      completionMonth: draft.completionMonth,
      payoutMonth: draft.payoutMonth,
      commissionStatus: draft.commissionStatus,
    });
    setPage(1);
  };
  const resetFilters = () => {
    setDraft({});
    setApplied({});
    setPage(1);
    setMoreOpen(false);
  };
  const openOrder = (orderId: Finance.Id) => {
    setDetailId(undefined);
    history.push(orderDetailPath(orderId));
  };
  const hasFilters = Object.keys(queryBase).length > 0;
  const salesStat = statQuery.data as Finance.SalesCommissionStat | undefined;
  const agentStat = statQuery.data as Finance.AgentCommissionStat | undefined;
  const totalAmount = isSales
    ? salesStat?.salespersonAmount
    : agentStat?.agentAmount;
  const pagination = createFinancePagination({
    current: page,
    total: listQuery.data?.total ?? 0,
    t,
    onChange: setPage,
  });
  const tableProps: Omit<CommissionTableProps<CommissionRow>, 'rows'> = {
    pagination,
    loading: listQuery.isFetching,
    canOpenOrder,
    canOpenPayout,
    onOpenPayout: openPayout,
    onView: setDetailId,
  };

  return (
    <WorkspacePage
      title={
        isSales
          ? t('finance.salesCommissionTitle', '销售提成')
          : t('finance.agentCommissionTitle', '代理佣金')
      }
      subtitle={
        isSales
          ? t(
              'finance.salesCommissionSubtitle',
              '按订单比例快照计提，核对逐单销售净提成及只读工资关联状态；不因问题订单损失自动扣减或追回。',
            )
          : t(
              'finance.agentCommissionSubtitle',
              '按订单比例快照计提，核对逐单代理转分 A1 与公司分配 A2 并独立月结；不因问题订单损失自动重算。',
            )
      }
      actions={
        canOpenPayout ? (
          <Button className="!h-9" onClick={openTarget}>
            {isSales
              ? t('finance.commissionNavPayroll', '销售薪资')
              : t('finance.commissionNavAgentPayout', '代理发放')}
          </Button>
        ) : undefined
      }
    >
      {!allowed ? (
        <Alert
          showIcon
          type="warning"
          title={t('finance.noAccess', '当前账号没有财务管理页面的访问权限。')}
        />
      ) : (
        <div className={styles.stack}>
          {statQuery.error ? (
            <Alert
              showIcon
              type="error"
              title={t('finance.commissionStatError', '汇总加载失败，请重试。')}
              description={errorMessage(
                statQuery.error,
                t('finance.commissionLoadFailed', '加载失败，请重试。'),
              )}
              action={
                <Button size="small" onClick={() => void statQuery.refetch()}>
                  {t('finance.commissionRetry', '重试')}
                </Button>
              }
            />
          ) : statQuery.isPending ? (
            <div className="flex justify-center py-2">
              <Spin size="small" />
            </div>
          ) : statQuery.data ? (
            <div className={styles.stats}>
              <Stat
                label={
                  isSales
                    ? t('finance.commissionStatTotalSales', '销售提成合计')
                    : t('finance.commissionStatTotalAgent', '代理佣金合计')
                }
                value={cny(totalAmount)}
                hint={t(
                  'finance.commissionListStatTotalHint',
                  '按原订单完结快照计提',
                )}
              />
              <Stat
                label={
                  isSales
                    ? t('finance.commissionStatPaidSales', '已随工资发放')
                    : t('finance.commissionStatPaidAgent', '已发佣金')
                }
                value="—"
                hint={t(
                  'finance.commissionStatPayoutUnavailable',
                  '发放汇总暂不可用。',
                )}
              />
              <Stat
                label={
                  isSales
                    ? t('finance.commissionStatPendingSales', '待随工资发放')
                    : t('finance.commissionStatPendingAgent', '待发佣金')
                }
                value="—"
                hint={t(
                  'finance.commissionStatPayoutUnavailable',
                  '发放汇总暂不可用。',
                )}
              />
              <Stat
                label={
                  isSales
                    ? t(
                        'finance.commissionStatExceptionSales',
                        '关联例外扣成（待处理）',
                      )
                    : t('finance.commissionStatRecoveryAgent', '历史追回余额')
                }
                value="—"
                hint={
                  isSales
                    ? t(
                        'finance.commissionStatExceptionUnavailable',
                        '默认公司承担损失，例外扣成暂不可用。',
                      )
                    : t(
                        'finance.commissionStatRecoveryUnavailable',
                        '历史追回暂不可用，不自动追回。',
                      )
                }
              />
            </div>
          ) : null}

          <div className="grid gap-[5px] rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-5 py-4 text-[13px]">
            <strong>
              {isSales
                ? t(
                    'finance.commissionGuideSalesTitle',
                    '11 月完结订单的全部销售提成 → 12 月 15 日工资（基本工资＋提成）→ 整单全额发放',
                  )
                : t(
                    'finance.commissionGuideAgentTitle',
                    '11 月完结订单的全部代理佣金 → 12 月 15 日佣金结算 → 整单全额发放',
                  )}
            </strong>
            <span className="text-xs text-[var(--ant-color-text-secondary)]">
              {isSales
                ? t(
                    'finance.commissionGuideSalesHint',
                    '默认问题订单损失由公司承担，不改写本页应得金额；例外扣成仅在独立“问题订单”记录待处理责任。',
                  )
                : t(
                    'finance.commissionGuideAgentHint',
                    '默认问题订单损失由公司承担，代理佣金按原比例快照独立月结。',
                  )}
            </span>
          </div>

          <section className={`${styles.panel} ${styles.listRows}`}>
            <form
              noValidate
              onSubmit={applyFilters}
              className="flex flex-wrap items-end gap-x-3 gap-y-3 border-b border-solid border-[var(--ant-color-border-secondary)] px-[22px] py-5 leading-[18.6px] max-[801px]:px-4 max-[801px]:py-4"
            >
              <div className="grid min-w-[200px] max-w-[320px] flex-[2] gap-[5px] text-xs leading-[18.6px] text-[var(--ant-color-text-secondary)] max-[801px]:min-w-0 max-[801px]:max-w-none max-[801px]:flex-[1_1_100%]">
                <span>{t('finance.commissionKeyword', '业务单号 / 名称')}</span>
                <Input
                  className="!h-9 w-full"
                  disabled
                  aria-label={t('finance.commissionKeyword', '业务单号 / 名称')}
                  placeholder={t(
                    'finance.commissionKeywordUnavailable',
                    '暂不可用（请用更多精确条件）',
                  )}
                  title={t(
                    'finance.commissionKeywordGap',
                    '业务单号与客户名称暂不支持合并查询，请展开更多精确条件分别输入。',
                  )}
                />
              </div>
              <div className="grid min-w-[125px] max-w-[200px] flex-1 gap-[5px] text-xs leading-[18.6px] text-[var(--ant-color-text-secondary)] max-[801px]:min-w-0 max-[801px]:max-w-none max-[801px]:flex-[1_1_calc(50%-12px)]">
                <span>{t('finance.commissionParty', '往来对象 / 人员')}</span>
                <Input
                  className="!h-9 w-full"
                  allowClear
                  aria-label={t('finance.commissionParty', '往来对象 / 人员')}
                  maxLength={128}
                  value={
                    isSales
                      ? (draft.salespersonName ?? '')
                      : (draft.agentName ?? '')
                  }
                  onChange={(event) =>
                    setDraft(
                      isSales
                        ? {
                            ...draft,
                            salespersonName: event.target.value,
                          }
                        : { ...draft, agentName: event.target.value },
                    )
                  }
                />
              </div>
              <div className="grid min-w-[125px] max-w-[200px] flex-1 gap-[5px] text-xs leading-[18.6px] text-[var(--ant-color-text-secondary)] max-[801px]:min-w-0 max-[801px]:max-w-none max-[801px]:flex-[1_1_calc(50%-12px)]">
                <span>
                  {t('finance.commissionCompletionMonth', '订单完结月份')}
                </span>
                <DatePicker
                  className="!h-9 w-full"
                  picker="month"
                  format="YYYY-MM"
                  aria-label={t(
                    'finance.commissionCompletionMonth',
                    '订单完结月份',
                  )}
                  value={monthToDayjs(draft.completionMonth)}
                  onChange={(value) =>
                    setDraft({
                      ...draft,
                      completionMonth: value
                        ? value.format('YYYY-MM')
                        : undefined,
                    })
                  }
                />
              </div>
              <div className="grid min-w-[125px] max-w-[200px] flex-1 gap-[5px] text-xs leading-[18.6px] text-[var(--ant-color-text-secondary)] max-[801px]:min-w-0 max-[801px]:max-w-none max-[801px]:flex-[1_1_calc(50%-12px)]">
                <span>
                  {t('finance.commissionPayoutMonth', '计划发放月份')}
                </span>
                <DatePicker
                  className="!h-9 w-full"
                  picker="month"
                  format="YYYY-MM"
                  aria-label={t(
                    'finance.commissionPayoutMonth',
                    '计划发放月份',
                  )}
                  value={monthToDayjs(draft.payoutMonth)}
                  onChange={(value) =>
                    setDraft({
                      ...draft,
                      payoutMonth: value ? value.format('YYYY-MM') : undefined,
                    })
                  }
                />
              </div>
              <div
                className="grid min-w-[125px] max-w-[200px] flex-1 gap-[5px] text-xs leading-[18.6px] text-[var(--ant-color-text-secondary)] max-[801px]:min-w-0 max-[801px]:max-w-none max-[801px]:flex-[1_1_calc(50%-12px)]"
                title={t(
                  'finance.commissionPayoutStatusGap',
                  '按发放状态筛选暂不可用，可在关联工资单中核对实际发放。',
                )}
              >
                <span>{t('finance.commissionPayoutStatus', '发放状态')}</span>
                <Select
                  className="!h-9 w-full"
                  disabled
                  aria-label={t('finance.commissionPayoutStatus', '发放状态')}
                  placeholder={t(
                    'finance.commissionPayoutStatusUnavailable',
                    '暂不可筛选',
                  )}
                />
              </div>
              <Button className="!h-9" type="primary" htmlType="submit">
                {t('finance.commissionSearch', '查询')}
              </Button>
              <Button className="!h-9" onClick={resetFilters}>
                {t('finance.commissionReset', '重置')}
              </Button>
              <Button
                type="link"
                className="!h-9 !px-0"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
              >
                {t('finance.commissionPreciseFilters', '更多精确条件')}
              </Button>
              {moreOpen && (
                <div className="flex w-full flex-wrap items-end gap-3 pt-1">
                  <Input
                    className="w-[170px]"
                    allowClear
                    aria-label={t('finance.commissionOrderNumber', '订单号')}
                    placeholder={t('finance.commissionOrderNumber', '订单号')}
                    maxLength={64}
                    value={draft.orderNumber ?? ''}
                    onChange={(event) =>
                      setDraft({ ...draft, orderNumber: event.target.value })
                    }
                  />
                  <Input
                    className="w-[170px]"
                    allowClear
                    aria-label={t('finance.commissionCustomerName', '客户名称')}
                    placeholder={t(
                      'finance.commissionCustomerName',
                      '客户名称',
                    )}
                    maxLength={256}
                    value={draft.customerName ?? ''}
                    onChange={(event) =>
                      setDraft({ ...draft, customerName: event.target.value })
                    }
                  />
                  <Select
                    className="w-[150px]"
                    allowClear
                    aria-label={t('finance.commissionStatus', '业务状态')}
                    placeholder={t('finance.commissionAllStatuses', '全部状态')}
                    value={draft.commissionStatus}
                    options={[
                      {
                        value: 'CONFIRMED',
                        label: t('finance.commissionConfirmed', '已计提'),
                      },
                    ]}
                    onChange={(value) =>
                      setDraft({ ...draft, commissionStatus: value })
                    }
                  />
                </div>
              )}
            </form>
            {listQuery.isPending ? (
              <div className="flex justify-center p-10">
                <Spin />
              </div>
            ) : listQuery.error ? (
              <div className="p-4">
                <Alert
                  showIcon
                  type="error"
                  title={t(
                    'finance.commissionListError',
                    '提成明细加载失败，请重试。',
                  )}
                  description={errorMessage(
                    listQuery.error,
                    t('finance.commissionLoadFailed', '加载失败，请重试。'),
                  )}
                  action={
                    <Button
                      size="small"
                      onClick={() => void listQuery.refetch()}
                    >
                      {t('finance.commissionRetry', '重试')}
                    </Button>
                  }
                />
              </div>
            ) : !listQuery.data?.records.length ? (
              <div className="grid justify-items-center gap-3 py-12">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <div className="grid gap-1">
                      <strong>
                        {hasFilters
                          ? isSales
                            ? t(
                                'finance.commissionSalesEmptyTitle',
                                '暂无符合条件的销售提成',
                              )
                            : t(
                                'finance.commissionAgentEmptyTitle',
                                '暂无符合条件的代理佣金',
                              )
                          : isSales
                            ? t(
                                'finance.commissionSalesNoRecordsTitle',
                                '尚未生成销售提成',
                              )
                            : t(
                                'finance.commissionAgentNoRecordsTitle',
                                '尚未生成代理佣金',
                              )}
                      </strong>
                      <span className="text-xs text-[var(--ant-color-text-secondary)]">
                        {hasFilters
                          ? t(
                              'finance.commissionEmptyDesc',
                              '调整单号、人员、月份或状态后重新查询。',
                            )
                          : t(
                              'finance.commissionNoRecordsDesc',
                              '订单财务完结后自动计提，归完结月份、次月 15 日整单全额发放。',
                            )}
                      </span>
                    </div>
                  }
                />
                {hasFilters ? (
                  <Button onClick={resetFilters}>
                    {t('finance.commissionResetFilters', '重置筛选')}
                  </Button>
                ) : canOpenOrder ? (
                  <Button
                    type="primary"
                    onClick={() => history.push('/sales-manager/sales-order')}
                  >
                    {t('finance.commissionGoOrderList', '前往订单列表')}
                  </Button>
                ) : null}
              </div>
            ) : isSales ? (
              <SalesTable
                rows={listQuery.data.records as Finance.SalesCommission[]}
                {...tableProps}
              />
            ) : (
              <AgentTable
                rows={listQuery.data.records as Finance.AgentCommission[]}
                {...tableProps}
              />
            )}
          </section>
        </div>
      )}
      {detailId && (
        <CommissionDetailModal
          kind={kind}
          completionId={detailId}
          scopeKey={scopeKey}
          canOpenOrder={canOpenOrder}
          onOpenOrder={openOrder}
          canOpenPayout={canOpenPayout}
          onOpenPayout={openPayout}
          onClose={() => setDetailId(undefined)}
        />
      )}
    </WorkspacePage>
  );
}

function createCommissionColumns<T extends CommissionRow>({
  t,
  styles,
  kind,
  canOpenOrder,
  onView,
}: {
  t: TranslateFn;
  styles: ReturnType<typeof useStyles>['styles'];
  kind: CommissionKind;
  canOpenOrder: boolean;
  onView: (id: Finance.Id) => void;
}) {
  const sourceText = (source?: Finance.PostingSource | null) =>
    source === 'AUTO'
      ? t('finance.commissionSourceAuto', '自动入账')
      : source === 'MANUAL'
        ? t('finance.commissionSourceManual', '手动入账')
        : '—';
  const order: ProColumns<T> = {
    title:
      kind === 'sales'
        ? t('finance.commissionOrder', '订单 / 客户')
        : t('finance.commissionOrderAgent', '订单 / 销售员'),
    key: 'order',
    render: (_, row) => (
      <div className={styles.listTitle}>
        {canOpenOrder ? (
          <Link
            className="!inline-flex !min-h-9 !items-center !py-1"
            to={orderDetailPath(row.orderId)}
          >
            {row.orderNumber}
          </Link>
        ) : (
          <strong className="inline-flex min-h-9 items-center">
            {row.orderNumber}
          </strong>
        )}
        <span className={`${styles.muted} !mt-1`}>
          {(kind === 'sales' ? row.customerName : row.salespersonName) || '—'}
          {row.postedAt
            ? ` · ${dateText(row.postedAt).slice(0, 10)} ${sourceText(row.postingSource)}`
            : ''}
        </span>
      </div>
    ),
  };
  const salesperson: ProColumns<T> = {
    title: t('finance.commissionSalesperson', '销售员工'),
    dataIndex: 'salespersonName',
    key: 'salespersonName',
    render: (_, row) => (
      <div className={styles.listTitle}>
        <span>{row.salespersonName || '—'}</span>
        {row.salespersonId ? (
          <span className={`${styles.muted} !mt-1`}>{row.salespersonId}</span>
        ) : null}
      </div>
    ),
  };
  const completionMonth: ProColumns<T> = {
    title: t('finance.commissionCompletionMonth', '订单完结月份'),
    dataIndex: 'completionMonth',
    key: 'completionMonth',
    render: (_, row) => (
      <span className="whitespace-nowrap">
        {businessMonthText(row.completionMonth)}
      </span>
    ),
  };
  const payoutDate: ProColumns<T> = {
    title: t('finance.commissionPayoutDate', '计划发放日期'),
    key: 'payoutDate',
    render: (_, row) => (
      <span className="whitespace-nowrap">
        {plannedPayoutDate(row.payoutMonth)}
      </span>
    ),
  };
  const payoutStatus: ProColumns<T> = {
    title: t('finance.commissionPayoutStatus', '发放状态'),
    dataIndex: 'payoutStatus',
    key: 'payoutStatus',
    render: (_, row) => (
      <CommissionPayoutStatusTag status={row.payoutStatus} kind={kindOf(row)} />
    ),
  };
  const actions: ProColumns<T> = {
    title: t('finance.commissionActions', '操作'),
    key: 'actions',
    valueType: 'option',
    render: (_, row) => (
      <Button
        type="link"
        size="small"
        className="!h-9"
        onClick={() => onView(row.completionId)}
      >
        {t('finance.commissionViewDetail', '查看详情')}
      </Button>
    ),
  };
  return {
    order,
    salesperson,
    completionMonth,
    payoutDate,
    payoutStatus,
    actions,
  };
}

function kindOf(row: CommissionRow): 'sales' | 'agent' {
  return 'agentName' in row ? 'agent' : 'sales';
}

const sharedTableProps = {
  rowKey: 'completionId',
  search: false,
  options: false,
} as const;

function SalesTable({
  rows,
  pagination,
  loading,
  canOpenOrder,
  canOpenPayout,
  onOpenPayout,
  onView,
}: CommissionTableProps<Finance.SalesCommission>) {
  const t = useI18n();
  const { styles } = useStyles();
  const shared = createCommissionColumns<Finance.SalesCommission>({
    t,
    styles,
    kind: 'sales',
    canOpenOrder,
    onView,
  });
  const columns: ProColumns<Finance.SalesCommission>[] = [
    shared.order,
    shared.salesperson,
    shared.completionMonth,
    shared.payoutDate,
    {
      title: t('finance.commissionSalesAmount', '销售提成金额'),
      dataIndex: 'salespersonAmount',
      key: 'salespersonAmount',
      align: 'right',
      render: (_, row) => (
        <strong className="whitespace-nowrap">
          {cny(row.salespersonAmount)}
        </strong>
      ),
    },
    {
      ...shared.payoutStatus,
      render: (_, row) => (
        <CommissionPayoutStatusTag status={row.payoutStatus} kind="sales" />
      ),
    },
    {
      title: t('finance.commissionPayrollNumber', '关联工资单'),
      dataIndex: 'payrollNumber',
      key: 'payrollNumber',
      render: (_, row) =>
        row.payrollId != null && canOpenPayout ? (
          <Button
            type="link"
            size="small"
            className="!p-0"
            onClick={() => onOpenPayout(row.payrollId as Finance.Id)}
          >
            {row.payrollNumber || String(row.payrollId)}
          </Button>
        ) : (
          row.payrollNumber || t('finance.commissionNotIncluded', '未纳入')
        ),
    },
    shared.actions,
  ];
  return (
    <ProTable<Finance.SalesCommission>
      className={styles.protoProTable}
      {...sharedTableProps}
      columns={columns}
      dataSource={rows}
      loading={loading}
      pagination={pagination}
      scroll={{ x: 1124 }}
    />
  );
}

function AgentTable({
  rows,
  pagination,
  loading,
  canOpenOrder,
  canOpenPayout,
  onOpenPayout,
  onView,
}: CommissionTableProps<Finance.AgentCommission>) {
  const t = useI18n();
  const { styles } = useStyles();
  const shared = createCommissionColumns<Finance.AgentCommission>({
    t,
    styles,
    kind: 'agent',
    canOpenOrder,
    onView,
  });
  const columns: ProColumns<Finance.AgentCommission>[] = [
    shared.order,
    {
      title: t('finance.commissionAgent', '代理'),
      dataIndex: 'agentName',
      key: 'agentName',
      render: (_, row) => (
        <div className={styles.listTitle}>
          <span>{row.agentName || '—'}</span>
          {row.agentId ? (
            <span className={`${styles.muted} !mt-1`}>{row.agentId}</span>
          ) : null}
        </div>
      ),
    },
    shared.completionMonth,
    shared.payoutDate,
    {
      title: t('finance.commissionA1', '销售提成转分 A1（六位）'),
      dataIndex: 'agentCommissionShare',
      key: 'agentCommissionShare',
      align: 'right',
      render: (_, row) => (
        <span className="whitespace-nowrap">
          {cny6(row.agentCommissionShare)}
        </span>
      ),
    },
    {
      title: t('finance.commissionA2', '公司分配 A2（六位）'),
      dataIndex: 'agentProfitShare',
      key: 'agentProfitShare',
      align: 'right',
      render: (_, row) => (
        <span className="whitespace-nowrap">{cny6(row.agentProfitShare)}</span>
      ),
    },
    {
      title: t('finance.commissionAgentAmount', '代理佣金合计'),
      dataIndex: 'agentAmount',
      key: 'agentAmount',
      align: 'right',
      render: (_, row) => (
        <strong className="whitespace-nowrap">{cny(row.agentAmount)}</strong>
      ),
    },
    {
      ...shared.payoutStatus,
      render: (_, row) => (
        <CommissionPayoutStatusTag status={row.payoutStatus} kind="agent" />
      ),
    },
    {
      title: t('finance.commissionPayoutNumber', '佣金结算单'),
      dataIndex: 'payoutNumber',
      key: 'payoutNumber',
      render: (_, row) =>
        row.payoutId != null && canOpenPayout ? (
          <Button
            type="link"
            size="small"
            className="!p-0"
            onClick={() => onOpenPayout(row.payoutId as Finance.Id)}
          >
            {row.payoutNumber || String(row.payoutId)}
          </Button>
        ) : (
          row.payoutNumber || t('finance.commissionNotIncluded', '未纳入')
        ),
    },
    shared.actions,
  ];
  return (
    <ProTable<Finance.AgentCommission>
      className={styles.protoProTable}
      {...sharedTableProps}
      columns={columns}
      dataSource={rows}
      loading={loading}
      pagination={pagination}
      scroll={{ x: 1540 }}
    />
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  const { styles } = useStyles();
  return (
    <div className={styles.stat}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}
