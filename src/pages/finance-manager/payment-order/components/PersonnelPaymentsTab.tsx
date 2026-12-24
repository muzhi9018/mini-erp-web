import type { UseQueryResult } from '@tanstack/react-query';
import { history, Link } from '@umijs/max';
import { Alert, Button, Empty, Input, Select, Tag, Tooltip } from 'antd';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import {
  businessMonthText,
  cny,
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

  return (
    <div
      className={`${styles.listRows} ${styles.protoTableRows} ${styles.paymentRows}`}
    >
      <div className={styles.filters}>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {isPayroll
              ? t('purchase.payPayrollFilterQuery', '工资单号 / 来源单号')
              : t(
                  'purchase.payCommissionFilterQuery',
                  '佣金结算单号 / 来源单号',
                )}
          </span>
          <Input
            style={{ width: 230, maxWidth: '100%' }}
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
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {isPayroll
              ? t('purchase.payPayrollFilterParty', '销售员')
              : t('purchase.payCommissionFilterParty', '代理')}
          </span>
          <Input
            style={{ width: 190, maxWidth: '100%' }}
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
            onPressEnter={() => onAppliedChange({ ...draft, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.payPayrollStatusLabel', '发放状态')}
          </span>
          <Select
            style={{ width: 170 }}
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
        <PaymentFilterButtons
          onQuery={() => onAppliedChange({ ...draft, page: 1 })}
          onReset={reset}
        />
      </div>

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
        <>
          <GridTable
            minimum={1053}
            widths={
              isPayroll
                ? [154, 76, 271, 164, 119, 84, 185]
                : [154, 196, 174, 196, 99, 84, 150]
            }
            alignRight={[4]}
            headers={[
              isPayroll
                ? t('purchase.payColPayrollDoc', '工资单号')
                : t('purchase.payColCommissionDoc', '佣金结算单号'),
              isPayroll
                ? t('purchase.payColPayrollParty', '销售员')
                : t('purchase.payColCommissionParty', '代理'),
              t('purchase.payColAttribution', '归属与来源'),
              t('purchase.payColReceiptAccount', '收款资料'),
              t('purchase.payColTotalDue', '整单应发'),
              t('purchase.status', '状态'),
              t('purchase.actions', '操作'),
            ]}
          >
            {rows.map((row) => {
              const sourceId = validSourceId(row.sourceId);
              const sourceQuery = sourceId
                ? sourceQueries.get(sourceId)
                : undefined;
              const detail = canReadSource ? sourceQuery?.data : undefined;
              const sourceFailed =
                sourceId !== undefined &&
                canReadSource &&
                sourceQuery?.isError === true;
              const sourceLoading =
                sourceId !== undefined &&
                canReadSource &&
                detail == null &&
                !sourceFailed;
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
              const statusLabel = t(
                `purchase.${personnelStatusLabelKey(row)}`,
                (purchaseZh as Record<string, string>)[
                  personnelStatusLabelKey(row)
                ],
              );
              const canShowPay =
                canExecutePay &&
                !row.hasUnknownTransaction &&
                row.executionStatus !== 'PAID' &&
                row.executionStatus !== 'VOIDED' &&
                (toCents(row.remainingAmount) ?? 0n) > 0n;
              const sourceUrl = canReadSource
                ? payoutDetailPath(tabKey, sourceId ?? row.sourceId ?? '')
                : `${paymentDetailPath(row.id)}?from=${tabKey}`;
              const docText =
                canReadSource && sourceId
                  ? row.sourceNumber || sourceId
                  : row.paymentNumber;
              return (
                <tr key={String(row.id)}>
                  <td className={styles.listTitle}>
                    {canReadSource && sourceId ? (
                      <Link className="whitespace-nowrap" to={sourceUrl}>
                        {docText}
                      </Link>
                    ) : (
                      <span className="whitespace-nowrap font-mono">
                        {docText}
                      </span>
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
                  </td>
                  <td className="whitespace-nowrap">
                    <div>{personName || row.payeeName || '—'}</div>
                    {personId && (
                      <div className={`${styles.muted} text-xs`}>
                        {personId}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {detail ? (
                      <>
                        <div>
                          {t('purchase.payMonthMeta', '{month} 月结 · {type}', {
                            month: businessMonthText(detail.payoutMonth),
                            type: isPayroll
                              ? t('purchase.payPayrollSourceLabel', '销售薪资')
                              : t(
                                  'purchase.payCommissionSourceLabel',
                                  '代理发放',
                                ),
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
                    ) : sourceFailed ? (
                      <span className={styles.muted}>—</span>
                    ) : (
                      <span className={styles.muted}>
                        {sourceLoading ? '…' : '—'}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="text-xs">{row.accountName || '—'}</div>
                    <div className={`${styles.muted} text-xs`}>
                      {row.bankName || '—'} ·{' '}
                      <span className="font-mono">{row.accountNo || '—'}</span>
                    </div>
                  </td>
                  <td className="quote-right whitespace-nowrap">
                    <strong className="tabular-nums">{cny(row.amount)}</strong>
                  </td>
                  <td>
                    <Tag
                      color={
                        payoutStatusColor[row.executionStatus] ?? 'default'
                      }
                    >
                      {statusLabel}
                    </Tag>
                  </td>
                  <td>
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
                          {t(
                            'purchase.reimbActionResolveUnknown',
                            '核对原结果',
                          )}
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
                          history.push(
                            `${paymentDetailPath(row.id)}?from=${tabKey}`,
                          )
                        }
                      >
                        {t('purchase.payActionPaymentRecord', '发放记录')}
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </GridTable>
          <footer className={styles.listPager}>
            <span className={styles.muted}>
              {t('purchase.recordCount', '共 {count} 条', {
                count: query.data?.total ?? rows.length,
              })}
            </span>
            <Paginator
              page={applied.page}
              total={query.data?.total ?? rows.length}
              onChange={(nextPage) =>
                onAppliedChange({ ...applied, page: nextPage })
              }
            />
          </footer>
        </>
      )}
    </div>
  );
}
