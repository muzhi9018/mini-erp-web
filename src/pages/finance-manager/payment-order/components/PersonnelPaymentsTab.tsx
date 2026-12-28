import { type ProColumns, ProTable } from '@ant-design/pro-components';
import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Empty, Input, Select, Tag, Tooltip } from 'antd';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import {
  businessMonthText,
  cny,
  createFinancePagination,
  toCents,
} from '@/pages/finance-manager/shared';
import {
  type PurchaseTextKey,
  paymentDetailPath,
} from '@/pages/purchase-manager/shared/ui';
import { payoutDetailPath, payoutListPath } from '../../payouts/path';
import {
  emptyPaymentFilter,
  type PaymentTabFilter,
  validSourceId,
} from '../paymentOrderFilters';
import { PaymentFilterButtons } from './PaymentOrderParts';

export type PersonnelSourceQuery =
  | UseQueryResult<Finance.SalesPayroll>
  | UseQueryResult<Finance.AgentPayout>;

const payoutStatusLabelKey: Record<
  Finance.PaymentExecutionStatus,
  PurchaseTextKey
> = {
  PENDING: 'payPayrollStatusPending',
  PARTIAL: 'payPayrollStatusPartial',
  PAID: 'payPayrollStatusPaid',
  UNKNOWN: 'payPayrollStatusUnknown',
  PAUSED: 'payPayrollStatusPaused',
  VOIDED: 'payPayrollStatusVoided',
};

const payoutStatusColor: Record<Finance.PaymentExecutionStatus, string> = {
  PENDING: 'warning',
  PARTIAL: 'processing',
  PAID: 'success',
  UNKNOWN: 'orange',
  PAUSED: 'warning',
  VOIDED: 'default',
};

export function personnelStatusLabelKey(
  row: Pick<
    Finance.PaymentOrder,
    'executionStatus' | 'netPaidAmount' | 'amount'
  >,
): PurchaseTextKey {
  if (
    row.executionStatus === 'PAID' &&
    (toCents(row.netPaidAmount) ?? 0n) < (toCents(row.amount) ?? 0n)
  ) {
    return 'payPayrollStatusPaidRefund';
  }
  return payoutStatusLabelKey[row.executionStatus] ?? 'payPayrollStatusPending';
}

export function PersonnelPaymentsTab({
  tabKey,
  query,
  rows,
  draft,
  applied,
  onDraftChange,
  onAppliedChange,
  sourceQueries,
  permissions,
  onExecute,
  onResolve,
}: {
  tabKey: 'PAYROLL' | 'COMMISSION';
  query: UseQueryResult<Common.Page<Finance.PaymentOrder>>;
  rows: Finance.PaymentOrder[];
  draft: PaymentTabFilter;
  applied: PaymentTabFilter;
  onDraftChange: (next: PaymentTabFilter) => void;
  onAppliedChange: (next: PaymentTabFilter) => void;
  sourceQueries: Map<string, PersonnelSourceQuery>;
  permissions: {
    canPersonnelPayment: boolean;
    canReadPayrollSource: boolean;
    canReadCommissionSource: boolean;
    canGoPayroll: boolean;
    canGoAgentPayout: boolean;
    canExecutePay: boolean;
  };
  onExecute: (id: Finance.Id) => void;
  onResolve: (id: Finance.Id) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const {
    canPersonnelPayment,
    canReadPayrollSource,
    canReadCommissionSource,
    canGoPayroll,
    canGoAgentPayout,
    canExecutePay,
  } = permissions;
  const isPayroll = tabKey === 'PAYROLL';
  const canReadSource = isPayroll
    ? canReadPayrollSource
    : canReadCommissionSource;
  const hasFilter = Boolean(
    applied.keyword || applied.payeeName || applied.executionStatus,
  );
  const reset = () => {
    const clean = emptyPaymentFilter();
    onDraftChange(clean);
    onAppliedChange(clean);
  };
  const getRowContext = (row: Finance.PaymentOrder) => {
    const sourceId = validSourceId(row.sourceId);
    const sourceQuery = sourceId ? sourceQueries.get(sourceId) : undefined;
    const detail = canReadSource ? sourceQuery?.data : undefined;
    const sourceFailed =
      sourceId !== undefined && canReadSource && sourceQuery?.isError === true;
    const sourceLoading =
      sourceId !== undefined &&
      canReadSource &&
      detail == null &&
      !sourceFailed;
    return { sourceId, sourceQuery, detail, sourceFailed, sourceLoading };
  };
  const columns: ProColumns<Finance.PaymentOrder>[] = [
    {
      title: isPayroll
        ? t('purchase.payColPayrollDoc', '工资单号')
        : t('purchase.payColCommissionDoc', '佣金结算单号'),
      dataIndex: 'paymentNumber',
      key: 'paymentNumber',
      width: 154,
      className: styles.listTitle,
      render: (_, row) => {
        const { sourceId, sourceQuery, detail, sourceFailed, sourceLoading } =
          getRowContext(row);
        const sourceUrl = canReadSource
          ? payoutDetailPath(tabKey, sourceId ?? row.sourceId ?? '')
          : `${paymentDetailPath(row.id)}?from=${tabKey}`;
        const docText =
          canReadSource && sourceId
            ? row.sourceNumber || sourceId
            : row.paymentNumber;
        return (
          <>
            {canReadSource && sourceId ? (
              <Link className="whitespace-nowrap" to={sourceUrl}>
                {docText}
              </Link>
            ) : (
              <span className="whitespace-nowrap font-mono">{docText}</span>
            )}
            <span className="text-xs text-[var(--ant-color-text-secondary)]">
              {detail?.plannedPaymentDate ? (
                t('purchase.payPlannedPayout', '计划 {date} 发放', {
                  date: detail.plannedPaymentDate,
                })
              ) : sourceFailed ? (
                <Button
                  type="link"
                  size="small"
                  className="!h-auto !p-0 text-xs"
                  onClick={() => void sourceQuery?.refetch()}
                >
                  {t('component.retry', '重试')}
                </Button>
              ) : (
                <span
                  title={
                    canReadSource
                      ? undefined
                      : t(
                          'purchase.payPayoutNoSourceDetail',
                          '缺少来源发放单查询权限，无法展开底薪/笔数明细',
                        )
                  }
                >
                  {sourceLoading ? '…' : '—'}
                </span>
              )}
            </span>
          </>
        );
      },
    },
    {
      title: isPayroll
        ? t('purchase.payColPayrollParty', '销售员')
        : t('purchase.payColCommissionParty', '代理'),
      dataIndex: 'payeeName',
      key: 'payeeName',
      width: isPayroll ? 76 : 196,
      className: 'whitespace-nowrap',
      render: (_, row) => {
        const { detail } = getRowContext(row);
        const personName = isPayroll
          ? detail && 'salespersonName' in detail
            ? detail.salespersonName
            : ''
          : detail && 'agentName' in detail
            ? detail.agentName
            : '';
        const personId = isPayroll
          ? detail && 'salespersonId' in detail
            ? detail.salespersonId
            : ''
          : detail && 'agentId' in detail
            ? detail.agentId
            : '';
        return (
          <>
            <div>{personName || row.payeeName || '—'}</div>
            {personId && (
              <div className={`${styles.muted} text-xs`}>{personId}</div>
            )}
          </>
        );
      },
    },
    {
      title: t('purchase.payColAttribution', '归属与来源'),
      key: 'attribution',
      width: isPayroll ? 271 : 174,
      className: 'whitespace-nowrap',
      render: (_, row) => {
        const { detail, sourceFailed, sourceLoading } = getRowContext(row);
        if (detail) {
          return (
            <>
              <div>
                {t('purchase.payMonthMeta', '{month} 月结 · {type}', {
                  month: businessMonthText(detail.payoutMonth),
                  type: isPayroll
                    ? t('purchase.payPayrollSourceLabel', '销售薪资')
                    : t('purchase.payCommissionSourceLabel', '代理发放'),
                })}
              </div>
              <div className={`${styles.muted} text-xs`}>
                {isPayroll && 'baseSalary' in detail
                  ? t(
                      'purchase.paySalarySplit',
                      '基本工资 {base} ＋ 提成 {commission}',
                      {
                        base: cny(detail.baseSalary),
                        commission: cny(detail.commissionAmount),
                      },
                    )
                  : detail && 'items' in detail
                    ? t(
                        'purchase.payCommissionItems',
                        '共 {count} 笔订单佣金',
                        {
                          count: detail.items?.length ?? 0,
                        },
                      )
                    : '—'}
              </div>
            </>
          );
        }
        return (
          <span className={styles.muted}>
            {sourceFailed ? '—' : sourceLoading ? '…' : '—'}
          </span>
        );
      },
    },
    {
      title: t('purchase.payColReceiptAccount', '收款资料'),
      dataIndex: 'accountNo',
      key: 'accountNo',
      width: isPayroll ? 164 : 196,
      render: (_, row) => (
        <>
          <div className="text-xs">{row.accountName || '—'}</div>
          <div className={`${styles.muted} text-xs`}>
            {row.bankName || '—'} ·{' '}
            <span className="font-mono">{row.accountNo || '—'}</span>
          </div>
        </>
      ),
    },
    {
      title: t('purchase.payColTotalDue', '整单应发（CNY）'),
      dataIndex: 'amount',
      key: 'amount',
      width: isPayroll ? 119 : 99,
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, row) => (
        <strong className="tabular-nums">{cny(row.amount)}</strong>
      ),
    },
    {
      title: t('purchase.status', '状态'),
      dataIndex: 'executionStatus',
      key: 'executionStatus',
      width: 84,
      render: (_, row) => {
        const statusLabel = t(
          `purchase.${personnelStatusLabelKey(row)}`,
          (purchaseZh as Record<string, string>)[personnelStatusLabelKey(row)],
        );
        return (
          <Tag color={payoutStatusColor[row.executionStatus] ?? 'default'}>
            {statusLabel}
          </Tag>
        );
      },
    },
    {
      title: t('purchase.actions', '操作'),
      key: 'actions',
      width: isPayroll ? 185 : 150,
      align: 'right',
      valueType: 'option',
      render: (_, row) => {
        const sourceId = validSourceId(row.sourceId);
        const canShowPay =
          canExecutePay &&
          !row.hasUnknownTransaction &&
          row.executionStatus !== 'PAID' &&
          row.executionStatus !== 'VOIDED' &&
          (toCents(row.remainingAmount) ?? 0n) > 0n;
        return (
          <div className="flex flex-wrap items-start justify-end gap-x-2">
            <Button
              type="link"
              size="small"
              onClick={() =>
                history.push(
                  canReadSource && sourceId
                    ? payoutDetailPath(tabKey, sourceId)
                    : `${paymentDetailPath(row.id)}?from=${tabKey}`,
                )
              }
            >
              {t('purchase.detail', '详情')}
            </Button>
            {canExecutePay && row.hasUnknownTransaction && (
              <Button
                type="link"
                size="small"
                onClick={() => onResolve(row.id)}
              >
                {t('purchase.reimbActionResolveUnknown', '核对原结果')}
              </Button>
            )}
            {canShowPay && (
              <Tooltip
                title={
                  !row.executable
                    ? row.blockReason ||
                      t(
                        'purchase.payPayoutNotApproved',
                        '来源发放单尚未复核通过',
                      )
                    : undefined
                }
              >
                <span>
                  <Button
                    type="link"
                    size="small"
                    disabled={!row.executable}
                    onClick={() => onExecute(row.id)}
                  >
                    {t('purchase.payActionFullPay', '整单全额发放')}
                  </Button>
                </span>
              </Tooltip>
            )}
            <Button
              type="link"
              size="small"
              onClick={() =>
                history.push(`${paymentDetailPath(row.id)}?from=${tabKey}`)
              }
            >
              {t('purchase.payActionPaymentRecord', '发放记录')}
            </Button>
          </div>
        );
      },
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
            {isPayroll
              ? t('purchase.payPayrollFilterQuery', '工资单号 / 来源单号')
              : t(
                  'purchase.payCommissionFilterQuery',
                  '佣金结算单号 / 来源单号',
                )}
          </span>
          <Input
            allowClear
            aria-label={
              isPayroll
                ? t('purchase.payPayrollFilterQuery', '工资单号 / 来源单号')
                : t(
                    'purchase.payCommissionFilterQuery',
                    '佣金结算单号 / 来源单号',
                  )
            }
            placeholder={
              isPayroll
                ? t(
                    'purchase.payPayrollFilterQueryPlaceholder',
                    '输入工资单号或来源单号',
                  )
                : t(
                    'purchase.payCommissionFilterQueryPlaceholder',
                    '输入佣金结算单号或来源单号',
                  )
            }
            value={draft.keyword}
            onChange={(event) =>
              onDraftChange({ ...draft, keyword: event.target.value })
            }
          />
        </div>
        <div className="erp-query-field">
          <span>
            {isPayroll
              ? t('purchase.payPayrollFilterParty', '销售员')
              : t('purchase.payCommissionFilterParty', '代理')}
          </span>
          <Input
            allowClear
            aria-label={
              isPayroll
                ? t('purchase.payPayrollFilterParty', '销售员')
                : t('purchase.payCommissionFilterParty', '代理')
            }
            placeholder={
              isPayroll
                ? t(
                    'purchase.payPayrollFilterPartyPlaceholder',
                    '输入销售员姓名',
                  )
                : t(
                    'purchase.payCommissionFilterPartyPlaceholder',
                    '输入代理名称',
                  )
            }
            value={draft.payeeName}
            onChange={(event) =>
              onDraftChange({ ...draft, payeeName: event.target.value })
            }
          />
        </div>
        <div className="erp-query-field">
          <span>{t('purchase.payPayrollStatusLabel', '发放状态')}</span>
          <Select
            allowClear
            aria-label={t('purchase.payPayrollStatusLabel', '发放状态')}
            placeholder={t('purchase.reimbFilterStatusAll', '全部状态')}
            value={draft.executionStatus}
            options={(
              Object.keys(
                payoutStatusLabelKey,
              ) as Finance.PaymentExecutionStatus[]
            ).map((value) => ({
              value,
              label: t(
                `purchase.${payoutStatusLabelKey[value]}`,
                (purchaseZh as Record<string, string>)[
                  payoutStatusLabelKey[value]
                ],
              ),
            }))}
            onChange={(val) =>
              onDraftChange({ ...draft, executionStatus: val })
            }
          />
        </div>
        <PaymentFilterButtons onReset={reset} />
      </form>

      {!canPersonnelPayment ? (
        <div className="p-4">
          <Alert
            showIcon
            type="warning"
            title={t('purchase.noAccess', '当前身份暂无可用采购功能权限')}
          />
        </div>
      ) : query.isPending ? (
        <QueryStatus pending />
      ) : query.error ? (
        <QueryStatus error={query.error} retry={() => void query.refetch()} />
      ) : !rows.length ? (
        <div className="grid justify-items-center gap-3 py-10">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              hasFilter
                ? isPayroll
                  ? t(
                      'purchase.payPayrollNoMatch',
                      '暂无符合条件的销售工资发放单',
                    )
                  : t(
                      'purchase.payCommissionNoMatch',
                      '暂无符合条件的代理佣金发放单',
                    )
                : isPayroll
                  ? t('purchase.payPayrollEmpty', '暂无销售工资发放单')
                  : t('purchase.payCommissionEmpty', '暂无代理佣金发放单')
            }
          />
          {hasFilter ? (
            <Button onClick={reset}>{t('purchase.reset', '重置筛选')}</Button>
          ) : (
            <>
              <span className={`${styles.muted} max-w-[520px] text-center`}>
                {isPayroll
                  ? t(
                      'purchase.payPayrollEmptyHint',
                      '销售工资按完结月份在“销售薪资”生成，基本工资＋上月完结订单销售提成复核通过后，次月 15 日整单全额发放；此处不手工建单。',
                    )
                  : t(
                      'purchase.payCommissionEmptyHint',
                      '代理佣金按完结月份在“代理发放”归集生成结算单，复核通过后次月 15 日整单全额发放；此处不手工建单。',
                    )}
              </span>
              {(isPayroll ? canGoPayroll : canGoAgentPayout) && (
                <Button onClick={() => history.push(payoutListPath(tabKey))}>
                  {isPayroll
                    ? t('purchase.payGoPayroll', '前往销售薪资')
                    : t('purchase.payGoAgentPayout', '前往代理发放')}
                </Button>
              )}
            </>
          )}
        </div>
      ) : (
        <ProTable<Finance.PaymentOrder>
          className={styles.protoProTable}
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={query.isFetching}
          search={false}
          options={false}
          toolBarRender={false}
          cardProps={false}
          dateFormatter="string"
          pagination={createFinancePagination({
            current: applied.page,
            total: query.data?.total ?? rows.length,
            t,
            onChange: (nextPage) =>
              onAppliedChange({ ...applied, page: nextPage }),
          })}
          scroll={{ x: 1053 }}
        />
      )}
    </div>
  );
}
