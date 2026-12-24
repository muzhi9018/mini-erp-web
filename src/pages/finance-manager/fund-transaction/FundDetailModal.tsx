import { useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Button, Modal, Spin, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { type TranslateFn, useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import { paymentDetailPath } from '@/pages/purchase-manager/shared/ui';
import { problemDetailPath } from '@/pages/sales-manager/problem-order/shared';
import {
  getFundTransaction,
  getFundTransactionRefundState,
  getFundTransactionSource,
  listFundTransactions,
} from '@/services/finance/fundTransaction';
import { dateText } from '@/utils/date';
import { useFinanceScopeKey } from '../role';
import Voucher from '../sales-order-payment/Voucher';
import { absAmount, cny } from '../shared';
import {
  AppendVoucherModal,
  CorrectModal,
  RefundModal,
  ReverseModal,
} from './FundActionModals';
import {
  LedgerTable,
  roleTextKey,
  TransactionStatusTag,
  transactionTypeKey,
} from './shared';

const cardClass =
  'overflow-hidden rounded-xl border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)]';
const cardHeadClass =
  'flex flex-wrap items-center justify-between gap-2 border-b border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-[18px] py-3';

export default function FundDetailModal({
  id,
  canBalance,
  canCorrect,
  canRefund,
  onClose,
}: {
  id: Finance.Id;
  canBalance: boolean;
  canCorrect: boolean;
  canRefund: boolean;
  onClose: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const scopeKey = useFinanceScopeKey();
  const [currentId, setCurrentId] = useState(id);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [appendOpen, setAppendOpen] = useState(false);
  const [voucherAttempt, setVoucherAttempt] = useState(0);
  useRestoreFocus();
  useEffect(() => {
    setCurrentId(id);
  }, [id]);
  useEffect(() => {
    setSourceOpen(false);
  }, [currentId]);
  const detailQuery = useQuery({
    queryKey: ['fund-transaction', scopeKey, currentId],
    queryFn: () => getFundTransaction(currentId),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const record = detailQuery.data;
  const refundStateQuery = useQuery({
    queryKey: ['fund-refund-state', scopeKey, currentId],
    queryFn: () => getFundTransactionRefundState(currentId),
    enabled: Boolean(record),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const refundState = refundStateQuery.data;
  // 接口缺口：后端暂无更正链查询接口，这里按真实关联 ID 分页取全来源记录并沿 originalTransactionId 展开。
  const chainQuery = useQuery({
    queryKey: [
      'fund-transaction-chain',
      scopeKey,
      currentId,
      record?.sourceNumber,
      record?.originalTransactionId,
    ],
    queryFn: async () => {
      if (!record) throw new Error('Missing fund transaction');
      const map = new Map<string, Finance.FundTransaction>();
      const add = (item: Finance.FundTransaction) => {
        map.set(String(item.id), item);
      };
      add(record);
      let cursor = record;
      const climbed = new Set<string>([String(record.id)]);
      while (
        cursor.originalTransactionId &&
        !climbed.has(String(cursor.originalTransactionId))
      ) {
        const originId = String(cursor.originalTransactionId);
        climbed.add(originId);
        try {
          const origin = await getFundTransaction(originId);
          add(origin);
          cursor = origin;
        } catch {
          break;
        }
      }
      const sourceNumber =
        record.sourceNumber ??
        [...map.values()].find((item) => item.sourceNumber)?.sourceNumber;
      if (sourceNumber) {
        for (let pageNum = 1; ; pageNum += 1) {
          const page = await listFundTransactions({
            sourceNumber,
            pageNum,
            pageSize: 100,
          });
          page.records.forEach(add);
          if (page.records.length === 0 || pageNum * 100 >= page.total) break;
        }
      }
      const linkedIds = new Set<string>([String(record.id)]);
      if (record.originalTransactionId) {
        linkedIds.add(String(record.originalTransactionId));
      }
      let changed = true;
      while (changed) {
        changed = false;
        for (const item of map.values()) {
          if (linkedIds.has(String(item.id))) continue;
          const originId =
            item.originalTransactionId != null
              ? String(item.originalTransactionId)
              : undefined;
          const correction =
            item.transactionType === 'REVERSAL' ||
            item.transactionType === 'REPLACEMENT';
          if (correction && originId && linkedIds.has(originId)) {
            linkedIds.add(String(item.id));
            changed = true;
          }
        }
      }
      return [...map.values()]
        .filter((item) => linkedIds.has(String(item.id)))
        .sort(
          (left, right) =>
            String(left.postedAt ?? left.occurredAt ?? '').localeCompare(
              String(right.postedAt ?? right.occurredAt ?? ''),
            ) ||
            String(left.id).localeCompare(String(right.id), undefined, {
              numeric: true,
            }),
        );
    },
    enabled: Boolean(record),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const sourceQuery = useQuery({
    queryKey: ['fund-source', scopeKey, currentId],
    queryFn: () => getFundTransactionSource(currentId),
    enabled: sourceOpen && Boolean(record),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const canOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const chain = chainQuery.data ?? [];
  const chainRefundIds = (refundState?.refunds ?? [])
    .map((item) => String(item.id))
    .join(',');
  const refundDetailsQuery = useQuery({
    queryKey: ['fund-refund-details', scopeKey, chainRefundIds],
    queryFn: async () =>
      Promise.all(
        (refundState?.refunds ?? []).map((item) => getFundTransaction(item.id)),
      ),
    enabled: Boolean(chainRefundIds),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const originRecord = record?.originalTransactionId
    ? chain.find(
        (item) => String(item.id) === String(record.originalTransactionId),
      )
    : undefined;
  const effectiveRecord = refundState?.effectiveTransactionId
    ? chain.find(
        (item) =>
          String(item.id) === String(refundState.effectiveTransactionId),
      )
    : undefined;
  const refundDetailById = new Map(
    (refundDetailsQuery.data ?? []).map((item) => [String(item.id), item]),
  );
  const roleName = (code?: string | null) => {
    if (!code) return '—';
    const key = roleTextKey(code);
    return key
      ? t(`finance.${key}`, (financeZh as Record<string, string>)[key])
      : code;
  };
  const refreshDetail = () => {
    void detailQuery.refetch();
    void refundStateQuery.refetch();
    void chainQuery.refetch();
  };
  const stateReady = refundStateQuery.isSuccess && Boolean(refundState);
  const correctionBlockReason =
    record && refundState
      ? correctionReason(record, refundState, t)
      : undefined;
  const refundBlockReason =
    record && refundState ? refundReason(record, refundState, t) : undefined;
  const canReverse = canCorrect && stateReady && !correctionBlockReason;
  const canRefundAction = canRefund && stateReady;
  const canRefundNow = canRefundAction && !refundBlockReason;
  const canAppend = canCorrect || canRefund;
  const directionBadge =
    record?.amount == null
      ? '—'
      : record.amount > 0
        ? t('finance.actualIncome', '实际收入')
        : record.amount < 0
          ? t('finance.actualExpense', '实际支出')
          : t('finance.zeroAmount', '零金额');
  const directionColor =
    record?.amount == null
      ? 'default'
      : record.amount > 0
        ? 'success'
        : record.amount < 0
          ? 'error'
          : 'default';
  const refundBadge = refundState
    ? refundState.refunds.length
      ? refundState.remainingAmount && refundState.remainingAmount > 0
        ? t('finance.refundedBadge', '已退 {count} 笔 · {amount}', {
            count: refundState.refunds.length,
            amount: cny(refundState.refundedAmount),
          })
        : t('finance.refundExhausted', '已全额退回')
      : t('finance.refundEmptyTitle', '尚无真实退款 / 退回记录')
    : '';
  const metadata = record
    ? [
        [
          t('finance.ledgerNumber', '流水编号'),
          record.ledgerNumber ?? '—',
          'mono',
        ],
        [
          t('finance.transactionType', '流水类型'),
          t(
            `finance.${transactionTypeKey(record.transactionType)}`,
            (financeZh as Record<string, string>)[
              transactionTypeKey(record.transactionType)
            ],
          ),
          '',
        ],
        [
          t('finance.status', '状态'),
          <TransactionStatusTag key="status" status={record.status} />,
          '',
        ],
        [
          t('finance.companyAccount', '公司账户'),
          `${record.accountTitle ?? '—'}${
            record.accountVersion != null ? ` · V${record.accountVersion}` : ''
          }`,
          '',
        ],
        [t('finance.direction', '收支方向'), directionBadge, ''],
        [t('finance.amount', '金额'), cny(absAmount(record.amount)), 'mono'],
        ...(canBalance
          ? [
              [
                t('finance.balanceBefore', '入账前余额'),
                cny(record.balanceBefore),
                'mono',
              ],
            ]
          : []),
        [
          t('finance.occurredAt', '实际发生时间'),
          record.occurredAt ? dateText(record.occurredAt) : '—',
          'mono',
        ],
        [
          t('finance.postedAt', '系统入账时间'),
          record.postedAt ? dateText(record.postedAt) : '—',
          'mono',
        ],
        [t('finance.sourceId', '来源业务 ID'), record.sourceId ?? '—', ''],
        [
          t('finance.sourceNumber', '来源业务单号'),
          record.sourceNumber ?? '—',
          'mono',
        ],
        [
          t('finance.sourceDetailId', '来源明细 ID'),
          record.sourceDetailId ?? '—',
          '',
        ],
        [
          t('finance.orderNumber', '关联订单号'),
          record.orderNumber ?? '—',
          'mono',
        ],
        [t('finance.counterparty', '往来对象'), record.counterparty ?? '—', ''],
        [
          t('finance.creator', '登记人'),
          `${record.creatorName ?? '—'}${
            record.createRoleCode ? ` · ${roleName(record.createRoleCode)}` : ''
          }`,
          '',
        ],
        [
          t('finance.confirmer', '确认人'),
          `${record.confirmerName ?? '—'}${
            record.confirmRoleCode
              ? ` · ${roleName(record.confirmRoleCode)}`
              : ''
          }`,
          '',
        ],
        [
          t('finance.confirmedAt', '确认时间'),
          record.confirmedAt ? dateText(record.confirmedAt) : '—',
          'mono',
        ],
        [t('finance.reason', '原因'), record.reason ?? '—', ''],
        [t('finance.remark', '备注'), record.remark ?? '—', ''],
      ]
    : [];
  const isCorrectionRecord =
    record?.transactionType === 'REVERSAL' ||
    record?.transactionType === 'REPLACEMENT';
  const isReadOnly = !canCorrect && !canRefund;
  const emptyRefundHint =
    isReadOnly || (!canCorrect && !canRefund)
      ? t(
          'finance.refundEmptyReadonlyHint',
          '当前为只读权限，仅展示已发生的真实退回记录。',
        )
      : record?.transactionType === 'REPLACEMENT' ||
          String(refundState?.effectiveTransactionId ?? '') !==
            String(record?.id)
        ? t(
            'finance.correctionNoRefundHint',
            '当前有效收付尚无真实退款／退回记录；记账账户更正不计入真实退回。',
          )
        : t(
            'finance.refundEmptyHint',
            '如需登记真实资金退回，可通过底部「实际 CNY 退款 / 退回」办理。',
          );
  return (
    <Modal
      open
      width="min(860px, calc(100vw - 32px))"
      styles={{
        body: {
          maxHeight: 'min(800px, calc(100dvh - 150px))',
          overflowY: 'auto',
          padding: '16px 22px 18px',
        },
        footer: { padding: '13px 22px' },
      }}
      title={t('finance.transactionDetailTitle', '流水详情 · {ledger}', {
        ledger: record?.ledgerNumber ?? String(currentId),
      })}
      onCancel={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>{t('finance.close', '关闭')}</Button>
          {record && canAppend && (
            <Button
              onClick={() => setAppendOpen(true)}
              title={t(
                'finance.appendVoucherHint',
                '追加到流水 {ledger}，保留原有凭证及顺序。',
                {
                  ledger: record.ledgerNumber ?? '—',
                },
              )}
            >
              {t('finance.appendVoucher', '追加凭证')}
            </Button>
          )}
          {record && canReverse && (
            <Button onClick={() => setReverseOpen(true)}>
              {t('finance.reverseAction', '记账冲正')}
            </Button>
          )}
          {record && canReverse && (
            <Button onClick={() => setCorrectOpen(true)}>
              {t('finance.correctAction', '更正记账账户')}
            </Button>
          )}
          {record && canRefundAction && (
            <Button
              type="primary"
              disabled={!canRefundNow}
              title={refundBlockReason}
              onClick={() => setRefundOpen(true)}
            >
              {t('finance.refundAction', '实际 CNY 退款 / 退回')}
            </Button>
          )}
        </div>
      }
    >
      {detailQuery.isPending ? (
        <div className="p-8 text-center">
          <Spin />
        </div>
      ) : detailQuery.isError || !record ? (
        <QueryStatus
          error={detailQuery.error}
          retry={() => detailQuery.refetch()}
        />
      ) : (
        <div className="grid gap-3.5">
          <section
            aria-label={t('finance.amountCny', '本笔流水金额（CNY）')}
            className={cardClass}
          >
            <header className={cardHeadClass}>
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Tag color="blue">
                  {t(
                    `finance.${transactionTypeKey(record.transactionType)}`,
                    (financeZh as Record<string, string>)[
                      transactionTypeKey(record.transactionType)
                    ],
                  )}
                </Tag>
                <Tag color={directionColor}>{directionBadge}</Tag>
                <TransactionStatusTag status={record.status} />
                {isCorrectionRecord && (
                  <Tag color="orange">
                    {t(
                      'finance.correctionBlockType',
                      '退款、冲正、重记及期初调整流水不支持再次记账更正。',
                    )}
                  </Tag>
                )}
                {record.transactionType === 'REFUND' && (
                  <Tag color="orange">
                    {t(
                      'finance.refundRecordHint',
                      '该记录为真实退款流水，关联原有效流水并保留真实凭证。',
                    )}
                  </Tag>
                )}
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                <span className="inline-flex min-w-0 items-baseline gap-1.5 rounded-md border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {t('finance.companyAccount', '公司账户')}
                  </span>
                  <strong className="truncate">
                    {record.accountTitle ?? '—'}
                  </strong>
                </span>
                <span className="inline-flex min-w-0 items-baseline gap-1.5 rounded-md border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {t('finance.sourceNumber', '来源业务单号')}
                  </span>
                  <strong className="truncate">
                    {record.sourceNumber ?? '—'}
                  </strong>
                </span>
              </div>
            </header>
            <div className="flex flex-wrap items-end justify-between gap-4 px-[18px] py-4">
              <div className="min-w-0">
                <div className="text-xs text-[var(--ant-color-text-secondary)]">
                  {t('finance.amountCny', '本笔流水金额（CNY）')}
                </div>
                <strong
                  className={`block text-2xl leading-tight font-semibold tabular-nums ${
                    record.amount == null
                      ? ''
                      : record.amount > 0
                        ? 'text-[var(--ant-color-success)]'
                        : record.amount < 0
                          ? 'text-[var(--ant-color-error)]'
                          : ''
                  }`}
                >
                  {cny(record.amount)}
                </strong>
              </div>
              {canBalance && (
                <div>
                  <div className="text-xs text-[var(--ant-color-text-secondary)]">
                    {t('finance.balanceAfter', '入账后余额')}
                  </div>
                  <strong className="block text-lg leading-tight font-semibold tabular-nums">
                    {cny(record.balanceAfter)}
                  </strong>
                </div>
              )}
            </div>
            {(record.originalTransactionId ||
              (refundState?.effectiveTransactionId &&
                String(refundState.effectiveTransactionId) !==
                  String(record.id))) && (
              <div className="flex flex-wrap items-center gap-2 border-t border-solid border-[var(--ant-color-border-secondary)] px-[18px] py-2.5 text-xs">
                {record.originalTransactionId &&
                  String(record.originalTransactionId) !==
                    String(record.id) && (
                    <Button
                      type="link"
                      size="small"
                      onClick={() =>
                        setCurrentId(record.originalTransactionId as Finance.Id)
                      }
                    >
                      {t(
                        'finance.openOriginalTransaction',
                        '查看原流水 {ledger}',
                        {
                          ledger: originRecord?.ledgerNumber ?? '—',
                        },
                      )}
                    </Button>
                  )}
                {refundState?.effectiveTransactionId &&
                  String(refundState.effectiveTransactionId) !==
                    String(record.id) && (
                    <Button
                      type="link"
                      size="small"
                      onClick={() =>
                        setCurrentId(
                          refundState.effectiveTransactionId as Finance.Id,
                        )
                      }
                    >
                      {t(
                        'finance.openEffectiveTransaction',
                        '查看当前有效记录 {ledger}',
                        {
                          ledger: effectiveRecord?.ledgerNumber ?? '—',
                        },
                      )}
                    </Button>
                  )}
              </div>
            )}
          </section>

          <section
            aria-label={t('finance.accountingDetails', '账务与凭证明细')}
            className={cardClass}
          >
            <header className={cardHeadClass}>
              <h3 className="m-0 text-sm font-semibold">
                {t('finance.accountingDetails', '账务与凭证明细')}
              </h3>
            </header>
            <div className="grid gap-3 px-[18px] py-4">
              <dl className="m-0 grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                {metadata.map(([label, value, tone]) => (
                  <div key={String(label)} className="min-w-0">
                    <dt className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                      {label}
                    </dt>
                    <dd
                      className={`m-0 min-w-0 text-[13px] font-medium break-words ${
                        tone === 'mono' ? 'font-mono tabular-nums' : ''
                      }`}
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3.5 py-3">
                  <div className="mb-1.5 text-xs font-medium text-[var(--ant-color-text-secondary)]">
                    {t('finance.proofLabel', '回单 / 凭证')}
                  </div>
                  {record.attachments?.length ? (
                    <div className="grid gap-2">
                      {record.attachments.map((file) => (
                        <Voucher
                          key={`${currentId}:${file.id}:${file.previewUrl ?? ''}:${voucherAttempt}`}
                          file={file}
                          onStatus={() => {}}
                          onRetry={() => {
                            setVoucherAttempt((value) => value + 1);
                            void detailQuery.refetch();
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <span className={styles.muted}>
                      {t('finance.noVouchers', '暂无凭证')}
                    </span>
                  )}
                </div>
                <div className="rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3.5 py-3">
                  <div className="mb-1.5 text-xs font-medium text-[var(--ant-color-text-secondary)]">
                    {t('finance.remarkNote', '备注说明')}
                  </div>
                  <p
                    className={`m-0 text-[13px] break-words ${
                      record.remark
                        ? ''
                        : 'text-[var(--ant-color-text-secondary)]'
                    }`}
                  >
                    {record.remark || t('finance.noRemark', '无备注')}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section
            aria-label={t('finance.refundProgress', '退款进度')}
            className={cardClass}
          >
            <header className={cardHeadClass}>
              <div className="min-w-0">
                <h3 className="m-0 text-sm font-semibold">
                  {t('finance.refundProgress', '退款进度')}
                </h3>
                <p className="mt-0.5 mb-0 text-xs text-[var(--ant-color-text-secondary)]">
                  {t(
                    'finance.refundProgressHint',
                    '记账账户更正不计入真实退回，累计退回不超过原实际收付',
                  )}
                </p>
              </div>
              {refundBadge && (
                <Tag color={refundState?.refunds.length ? 'orange' : 'default'}>
                  {refundBadge}
                </Tag>
              )}
            </header>
            <div className="grid gap-3 px-[18px] py-4">
              {refundStateQuery.isPending && <Spin size="small" />}
              {refundStateQuery.isError && (
                <QueryStatus
                  error={refundStateQuery.error}
                  retry={() => refundStateQuery.refetch()}
                />
              )}
              {refundState && (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {t('finance.originalAmount', '原实际收付')}
                      </div>
                      <strong className="block text-lg leading-tight font-semibold tabular-nums">
                        {cny(refundState.originalAmount)}
                      </strong>
                      <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                        {directionBadge}
                        {refundState.effectiveTransactionId
                          ? ` · ${t(
                              'finance.openEffectiveTransaction',
                              '查看当前有效记录 {ledger}',
                              {
                                ledger:
                                  String(refundState.effectiveTransactionId) ===
                                  String(record.id)
                                    ? (record.ledgerNumber ?? '—')
                                    : (effectiveRecord?.ledgerNumber ??
                                      refundState.effectiveTransactionId),
                              },
                            )}`
                          : ''}
                      </small>
                    </div>
                    <div className="rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {t('finance.refundedAmount', '累计真实已退')}
                      </div>
                      <strong className="block text-lg leading-tight font-semibold tabular-nums">
                        {cny(refundState.refundedAmount)}
                      </strong>
                      <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                        {refundState.refunds.length
                          ? t(
                              'finance.refundedBadge',
                              '已退 {count} 笔 · {amount}',
                              {
                                count: refundState.refunds.length,
                                amount: cny(refundState.refundedAmount),
                              },
                            )
                          : t(
                              'finance.refundEmptyTitle',
                              '尚无真实退款 / 退回记录',
                            )}
                      </small>
                    </div>
                    <div className="col-span-2 rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5 sm:col-span-1">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {t('finance.remainingAmount', '剩余可退金额')}
                      </div>
                      <strong className="block text-lg leading-tight font-semibold tabular-nums text-[var(--ant-color-primary)]">
                        {cny(refundState.remainingAmount)}
                      </strong>
                      <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                        {refundState.remainingAmount &&
                        refundState.remainingAmount <= 0
                          ? t('finance.refundExhausted', '已全额退回')
                          : canRefundNow
                            ? t(
                                'finance.refundRemainingHint',
                                '本次可退上限 {amount}（正数，最多两位小数），支持分次退款。',
                                {
                                  amount: cny(refundState.remainingAmount),
                                },
                              )
                            : t(
                                'finance.refundBlockNotEligible',
                                '该流水不支持真实退款。',
                              )}
                      </small>
                    </div>
                  </div>
                  {refundState.refunds.length > 0 ? (
                    <>
                      <h4 className="m-0 text-sm font-semibold">
                        {t('finance.refundRecords', '真实退款记录')}
                      </h4>
                      {refundDetailsQuery.isPending && <Spin size="small" />}
                      {refundDetailsQuery.isError && (
                        <QueryStatus
                          error={refundDetailsQuery.error}
                          retry={() => refundDetailsQuery.refetch()}
                        />
                      )}
                      <GridTable
                        minimum={1040}
                        alignRight={[3]}
                        headers={[
                          t('finance.ledgerNumber', '流水编号'),
                          t('finance.companyAccount', '公司账户'),
                          t('finance.occurredAt', '实际发生时间'),
                          t('finance.refundAmount', '本次退款金额'),
                          t('finance.voucher', '凭证'),
                          t('finance.refundReason', '退款原因'),
                        ]}
                      >
                        {refundState.refunds.map((item) => {
                          const detail = refundDetailById.get(String(item.id));
                          const vouchers =
                            detail?.attachments
                              ?.map((file) => file.originalName)
                              .join('、') || '—';
                          return (
                            <tr key={String(item.id)}>
                              <td>
                                <Button
                                  type="link"
                                  size="small"
                                  style={{ padding: 0, height: 'auto' }}
                                  onClick={() => setCurrentId(item.id)}
                                >
                                  {item.ledgerNumber ?? '—'}
                                </Button>
                                <div className="text-xs">
                                  {t(
                                    `finance.${transactionTypeKey(item.transactionType)}`,
                                    (financeZh as Record<string, string>)[
                                      transactionTypeKey(item.transactionType)
                                    ],
                                  )}
                                </div>
                              </td>
                              <td>{item.accountTitle ?? '—'}</td>
                              <td>
                                {item.occurredAt
                                  ? dateText(item.occurredAt)
                                  : '—'}
                              </td>
                              <td className="quote-right">
                                {cny(absAmount(item.amount))}
                              </td>
                              <td>{vouchers}</td>
                              <td>{item.reason ?? item.remark ?? '—'}</td>
                            </tr>
                          );
                        })}
                      </GridTable>
                    </>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-4 py-4 text-center">
                      <strong className="block text-[13px]">
                        {t(
                          'finance.refundEmptyTitle',
                          '尚无真实退款 / 退回记录',
                        )}
                      </strong>
                      <span
                        className={`mt-1 inline-block text-xs ${styles.muted}`}
                      >
                        {emptyRefundHint}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          {(chainQuery.isPending ||
            chainQuery.isError ||
            chain.length > 1 ||
            record.originalTransactionId) && (
            <section className={cardClass}>
              <header className={cardHeadClass}>
                <h3 className="m-0 text-sm font-semibold">
                  {t('finance.correctionChain', '原流水、冲正与重记记录')}
                </h3>
              </header>
              <div className="grid gap-2 px-[18px] py-4">
                {chainQuery.isPending && <Spin size="small" />}
                {chainQuery.isError && (
                  <QueryStatus
                    error={chainQuery.error}
                    retry={() => chainQuery.refetch()}
                  />
                )}
                {chainQuery.isSuccess && (
                  <LedgerTable
                    records={chain}
                    canBalance={canBalance}
                    effectiveId={refundState?.effectiveTransactionId}
                    onView={setCurrentId}
                  />
                )}
              </div>
            </section>
          )}

          <section className={cardClass}>
            <header className={`${cardHeadClass} !bg-transparent`}>
              <h3 className="m-0 text-sm font-semibold">
                {t('finance.sourceLookup', '来源单据及关联订单回查')}
              </h3>
              {!sourceOpen && (
                <Button
                  type="link"
                  size="small"
                  onClick={() => setSourceOpen(true)}
                >
                  {t('finance.lookupSource', '回查来源')}
                </Button>
              )}
            </header>
            {sourceOpen && (
              <div className="grid gap-2 px-[18px] py-4">
                {sourceQuery.isPending && <Spin size="small" />}
                {sourceQuery.isError && (
                  <QueryStatus
                    error={sourceQuery.error}
                    retry={() => sourceQuery.refetch()}
                  />
                )}
                {sourceQuery.data && (
                  <dl className="m-0 grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        key: 'sourceNumber',
                        label: t('finance.sourceNumber', '来源业务单号'),
                        value:
                          sourceQuery.data.sourceDetailId &&
                          hasPermission(
                            'finance-manager:payment-order:query',
                          ) &&
                          (sourceQuery.data.problemId != null ||
                            sourceQuery.data.transactionType === 'PAYMENT' ||
                            sourceQuery.data.transactionType === 'PAYROLL' ||
                            sourceQuery.data.transactionType ===
                              'COMMISSION') ? (
                            <Link
                              to={paymentDetailPath(
                                String(sourceQuery.data.sourceDetailId),
                              )}
                            >
                              {sourceQuery.data.sourceNumber ??
                                sourceQuery.data.sourceDetailId}
                            </Link>
                          ) : (
                            (sourceQuery.data.sourceNumber ?? '—')
                          ),
                      },
                      {
                        key: 'sourceId',
                        label: t('finance.sourceId', '来源业务 ID'),
                        value: sourceQuery.data.sourceId ?? '—',
                      },
                      ...(sourceQuery.data.problemId ||
                      sourceQuery.data.problemNumber
                        ? [
                            {
                              key: 'problem',
                              label: t('finance.problemNumber', '关联问题单号'),
                              value:
                                sourceQuery.data.problemId &&
                                hasPermission(
                                  'sales-manager:sales-order-problem:query',
                                ) ? (
                                  <Link
                                    to={problemDetailPath(
                                      String(sourceQuery.data.problemId),
                                    )}
                                  >
                                    {sourceQuery.data.problemNumber ??
                                      sourceQuery.data.problemId}
                                  </Link>
                                ) : (
                                  (sourceQuery.data.problemNumber ??
                                  sourceQuery.data.problemId ??
                                  '—')
                                ),
                            },
                          ]
                        : []),
                      {
                        key: 'order',
                        label: t('finance.orderNumber', '关联订单号'),
                        value: sourceQuery.data.orderId ? (
                          canOrder ? (
                            <Link
                              to={`/sales-manager/sales-order/${encodeURIComponent(
                                String(sourceQuery.data.orderId),
                              )}`}
                            >
                              {sourceQuery.data.orderNumber ??
                                sourceQuery.data.orderId}
                            </Link>
                          ) : (
                            (sourceQuery.data.orderNumber ??
                            sourceQuery.data.orderId)
                          )
                        ) : (
                          '—'
                        ),
                      },
                      {
                        key: 'customer',
                        label: t('finance.customerName', '客户名称'),
                        value: sourceQuery.data.customerName ?? '—',
                      },
                      {
                        key: 'orderStatus',
                        label: t('finance.orderStatus', '订单状态'),
                        value: sourceQuery.data.orderStatus ?? '—',
                      },
                      {
                        key: 'orderCurrency',
                        label: t('finance.orderCurrency', '订单币种'),
                        value: sourceQuery.data.orderCurrency ?? '—',
                      },
                      {
                        key: 'counterparty',
                        label: t('finance.counterparty', '往来对象'),
                        value: sourceQuery.data.counterparty ?? '—',
                      },
                    ].map((item) => (
                      <div key={item.key} className="min-w-0">
                        <dt className="mb-1 text-xs text-[var(--ant-color-text-secondary)]">
                          {item.label}
                        </dt>
                        <dd className="m-0 text-[13px] font-medium break-words">
                          {item.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}
          </section>

          <div
            role="note"
            className="flex flex-wrap items-start gap-2 rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-4 py-3 text-[13px]"
          >
            {isReadOnly ? (
              <span>
                {t(
                  'finance.ledgerReadonlyHint',
                  '当前为只读查询权限，仅可查看资金流水、退款进度与来源凭证，不可执行记账更正或退款登记。',
                )}
              </span>
            ) : canCorrect && correctionBlockReason ? (
              <>
                <strong className="text-[var(--ant-color-warning)]">
                  {t('finance.correctionBlocked', '当前流水不可记账更正')}
                </strong>
                <span>{correctionBlockReason}</span>
              </>
            ) : canRefund && refundBlockReason ? (
              <>
                <strong className="text-[var(--ant-color-warning)]">
                  {t('finance.refundBlocked', '当前流水不可办理真实退款')}
                </strong>
                <span>{refundBlockReason}</span>
              </>
            ) : (
              <span>
                {isCorrectionRecord
                  ? t(
                      'finance.correctionNoBankFlowHint',
                      '记账更正不代表新增银行收付，原流水及其更正链会完整保留。',
                    )
                  : t(
                      'finance.correctionNoRefundHint',
                      '当前有效收付尚无真实退款／退回记录；记账账户更正不计入真实退回。',
                    )}
              </span>
            )}
          </div>
        </div>
      )}
      {record && reverseOpen && (
        <ReverseModal
          record={record}
          onClose={() => setReverseOpen(false)}
          onDone={refreshDetail}
        />
      )}
      {record && correctOpen && (
        <CorrectModal
          record={record}
          onClose={() => setCorrectOpen(false)}
          onDone={refreshDetail}
        />
      )}
      {record && refundOpen && (
        <RefundModal
          record={record}
          remainingAmount={refundState?.remainingAmount}
          refundState={refundState}
          onClose={() => setRefundOpen(false)}
          onDone={refreshDetail}
        />
      )}
      {record && appendOpen && (
        <AppendVoucherModal
          record={record}
          onClose={() => setAppendOpen(false)}
          onDone={() => {
            void detailQuery.refetch();
          }}
        />
      )}
    </Modal>
  );
}

function correctionReason(
  record: Finance.FundTransaction,
  state: Finance.FundTransactionRefundState,
  t: TranslateFn,
) {
  if (
    record.transactionType === 'REFUND' ||
    record.transactionType === 'REVERSAL' ||
    record.transactionType === 'OPENING_ADJUSTMENT'
  )
    return t(
      'finance.correctionBlockType',
      '退款、冲正、重记及期初调整流水不支持再次记账更正。',
    );
  if (!record.amount)
    return t('finance.correctionBlockZero', '零金额流水不支持记账更正。');
  if (state.effectiveTransactionId == null)
    return t(
      'finance.correctionBlockReversed',
      '该流水已被冲正且没有重记记录。',
    );
  if (String(state.effectiveTransactionId) !== String(record.id))
    return t(
      'finance.correctionBlockSuperseded',
      '该流水已被重记覆盖，请针对当前有效记录操作。',
    );
  if ((state.refunds?.length ?? 0) > 0)
    return t(
      'finance.correctionBlockRefunded',
      '该流水已有真实退款，请先核对退款链，不能直接更正记账账户。',
    );
  if (!state.refundable)
    return t(
      'finance.correctionBlockNotEligible',
      '该流水不符合记账更正条件。',
    );
  return undefined;
}

function refundReason(
  record: Finance.FundTransaction,
  state: Finance.FundTransactionRefundState,
  t: TranslateFn,
) {
  if (record.transactionType === 'REFUND') {
    return t(
      'finance.refundBlockRefundRecord',
      '此记录本身为真实退款流水，不能再次作为原收付款办理退款。',
    );
  }
  if (record.transactionType === 'REVERSAL') {
    return t(
      'finance.refundBlockReversal',
      '记账冲正记录无新增银行收付，不能作为退款来源。',
    );
  }
  if (record.transactionType === 'OPENING_ADJUSTMENT') {
    return t(
      'finance.refundBlockOpening',
      '期初调整不属于真实收付款，不能作为退款来源。',
    );
  }
  if (!record.amount) {
    return t('finance.refundBlockNotEligible', '该流水不支持真实退款。');
  }
  if (
    state.effectiveTransactionId == null ||
    String(state.effectiveTransactionId) !== String(record.id)
  )
    return t(
      'finance.refundBlockSuperseded',
      '该流水已更正，请针对当前有效记录办理退款。',
    );
  if (!state.remainingAmount || state.remainingAmount <= 0)
    return t('finance.refundBlockExhausted', '该流水已无可退金额。');
  if (!state.refundable)
    return t('finance.refundBlockNotEligible', '该流水不支持真实退款。');
  return undefined;
}
