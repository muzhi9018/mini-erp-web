import { useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Button, Modal, Spin, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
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
import { absAmount, cny, useFinanceText } from '../shared';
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
  const f = useFinanceText();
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
    return key ? f(key) : code;
  };
  const refreshDetail = () => {
    void detailQuery.refetch();
    void refundStateQuery.refetch();
    void chainQuery.refetch();
  };
  const stateReady = refundStateQuery.isSuccess && Boolean(refundState);
  const correctionBlockReason =
    record && refundState
      ? correctionReason(record, refundState, f)
      : undefined;
  const refundBlockReason =
    record && refundState ? refundReason(record, refundState, f) : undefined;
  const canReverse = canCorrect && stateReady && !correctionBlockReason;
  const canRefundAction = canRefund && stateReady;
  const canRefundNow = canRefundAction && !refundBlockReason;
  const canAppend = canCorrect || canRefund;
  const directionBadge =
    record?.amount == null
      ? '—'
      : record.amount > 0
        ? f('actualIncome')
        : record.amount < 0
          ? f('actualExpense')
          : f('zeroAmount');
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
        ? f('refundedBadge', {
            count: refundState.refunds.length,
            amount: cny(refundState.refundedAmount),
          })
        : f('refundExhausted')
      : f('refundEmptyTitle')
    : '';
  const metadata = record
    ? [
        [f('ledgerNumber'), record.ledgerNumber ?? '—', 'mono'],
        [
          f('transactionType'),
          f(transactionTypeKey(record.transactionType)),
          '',
        ],
        [
          f('status'),
          <TransactionStatusTag key="status" status={record.status} />,
          '',
        ],
        [
          f('companyAccount'),
          `${record.accountTitle ?? '—'}${
            record.accountVersion != null ? ` · V${record.accountVersion}` : ''
          }`,
          '',
        ],
        [f('direction'), directionBadge, ''],
        [f('amount'), cny(absAmount(record.amount)), 'mono'],
        ...(canBalance
          ? [[f('balanceBefore'), cny(record.balanceBefore), 'mono']]
          : []),
        [
          f('occurredAt'),
          record.occurredAt ? dateText(record.occurredAt) : '—',
          'mono',
        ],
        [
          f('postedAt'),
          record.postedAt ? dateText(record.postedAt) : '—',
          'mono',
        ],
        [f('sourceId'), record.sourceId ?? '—', ''],
        [f('sourceNumber'), record.sourceNumber ?? '—', 'mono'],
        [f('sourceDetailId'), record.sourceDetailId ?? '—', ''],
        [f('orderNumber'), record.orderNumber ?? '—', 'mono'],
        [f('counterparty'), record.counterparty ?? '—', ''],
        [
          f('creator'),
          `${record.creatorName ?? '—'}${
            record.createRoleCode ? ` · ${roleName(record.createRoleCode)}` : ''
          }`,
          '',
        ],
        [
          f('confirmer'),
          `${record.confirmerName ?? '—'}${
            record.confirmRoleCode
              ? ` · ${roleName(record.confirmRoleCode)}`
              : ''
          }`,
          '',
        ],
        [
          f('confirmedAt'),
          record.confirmedAt ? dateText(record.confirmedAt) : '—',
          'mono',
        ],
        [f('reason'), record.reason ?? '—', ''],
        [f('remark'), record.remark ?? '—', ''],
      ]
    : [];
  const isCorrectionRecord =
    record?.transactionType === 'REVERSAL' ||
    record?.transactionType === 'REPLACEMENT';
  const isReadOnly = !canCorrect && !canRefund;
  const emptyRefundHint =
    isReadOnly || (!canCorrect && !canRefund)
      ? f('refundEmptyReadonlyHint')
      : record?.transactionType === 'REPLACEMENT' ||
          String(refundState?.effectiveTransactionId ?? '') !==
            String(record?.id)
        ? f('correctionNoRefundHint')
        : f('refundEmptyHint');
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
      title={f('transactionDetailTitle', {
        ledger: record?.ledgerNumber ?? String(currentId),
      })}
      onCancel={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>{f('close')}</Button>
          {record && canAppend && (
            <Button
              onClick={() => setAppendOpen(true)}
              title={f('appendVoucherHint', {
                ledger: record.ledgerNumber ?? '—',
              })}
            >
              {f('appendVoucher')}
            </Button>
          )}
          {record && canReverse && (
            <Button onClick={() => setReverseOpen(true)}>
              {f('reverseAction')}
            </Button>
          )}
          {record && canReverse && (
            <Button onClick={() => setCorrectOpen(true)}>
              {f('correctAction')}
            </Button>
          )}
          {record && canRefundAction && (
            <Button
              type="primary"
              disabled={!canRefundNow}
              title={refundBlockReason}
              onClick={() => setRefundOpen(true)}
            >
              {f('refundAction')}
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
          <section aria-label={f('amountCny')} className={cardClass}>
            <header className={cardHeadClass}>
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Tag color="blue">
                  {f(transactionTypeKey(record.transactionType))}
                </Tag>
                <Tag color={directionColor}>{directionBadge}</Tag>
                <TransactionStatusTag status={record.status} />
                {isCorrectionRecord && (
                  <Tag color="orange">{f('correctionBlockType')}</Tag>
                )}
                {record.transactionType === 'REFUND' && (
                  <Tag color="orange">{f('refundRecordHint')}</Tag>
                )}
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                <span className="inline-flex min-w-0 items-baseline gap-1.5 rounded-md border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {f('companyAccount')}
                  </span>
                  <strong className="truncate">
                    {record.accountTitle ?? '—'}
                  </strong>
                </span>
                <span className="inline-flex min-w-0 items-baseline gap-1.5 rounded-md border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-bg-container)] px-2 py-0.5">
                  <span className="text-[var(--ant-color-text-secondary)]">
                    {f('sourceNumber')}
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
                  {f('amountCny')}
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
                    {f('balanceAfter')}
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
                      {f('openOriginalTransaction', {
                        ledger: originRecord?.ledgerNumber ?? '—',
                      })}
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
                      {f('openEffectiveTransaction', {
                        ledger: effectiveRecord?.ledgerNumber ?? '—',
                      })}
                    </Button>
                  )}
              </div>
            )}
          </section>

          <section aria-label={f('accountingDetails')} className={cardClass}>
            <header className={cardHeadClass}>
              <h3 className="m-0 text-sm font-semibold">
                {f('accountingDetails')}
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
                    {f('proofLabel')}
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
                    <span className={styles.muted}>{f('noVouchers')}</span>
                  )}
                </div>
                <div className="rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3.5 py-3">
                  <div className="mb-1.5 text-xs font-medium text-[var(--ant-color-text-secondary)]">
                    {f('remarkNote')}
                  </div>
                  <p
                    className={`m-0 text-[13px] break-words ${
                      record.remark
                        ? ''
                        : 'text-[var(--ant-color-text-secondary)]'
                    }`}
                  >
                    {record.remark || f('noRemark')}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section aria-label={f('refundProgress')} className={cardClass}>
            <header className={cardHeadClass}>
              <div className="min-w-0">
                <h3 className="m-0 text-sm font-semibold">
                  {f('refundProgress')}
                </h3>
                <p className="mt-0.5 mb-0 text-xs text-[var(--ant-color-text-secondary)]">
                  {f('refundProgressHint')}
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
                        {f('originalAmount')}
                      </div>
                      <strong className="block text-lg leading-tight font-semibold tabular-nums">
                        {cny(refundState.originalAmount)}
                      </strong>
                      <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                        {directionBadge}
                        {refundState.effectiveTransactionId
                          ? ` · ${f('openEffectiveTransaction', {
                              ledger:
                                String(refundState.effectiveTransactionId) ===
                                String(record.id)
                                  ? (record.ledgerNumber ?? '—')
                                  : (effectiveRecord?.ledgerNumber ??
                                    refundState.effectiveTransactionId),
                            })}`
                          : ''}
                      </small>
                    </div>
                    <div className="rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {f('refundedAmount')}
                      </div>
                      <strong className="block text-lg leading-tight font-semibold tabular-nums">
                        {cny(refundState.refundedAmount)}
                      </strong>
                      <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                        {refundState.refunds.length
                          ? f('refundedBadge', {
                              count: refundState.refunds.length,
                              amount: cny(refundState.refundedAmount),
                            })
                          : f('refundEmptyTitle')}
                      </small>
                    </div>
                    <div className="col-span-2 rounded-lg border border-solid border-[var(--ant-color-border-secondary)] bg-[var(--ant-color-fill-alter)] px-3 py-2.5 sm:col-span-1">
                      <div className="text-xs text-[var(--ant-color-text-secondary)]">
                        {f('remainingAmount')}
                      </div>
                      <strong className="block text-lg leading-tight font-semibold tabular-nums text-[var(--ant-color-primary)]">
                        {cny(refundState.remainingAmount)}
                      </strong>
                      <small className="text-[11px] text-[var(--ant-color-text-secondary)]">
                        {refundState.remainingAmount &&
                        refundState.remainingAmount <= 0
                          ? f('refundExhausted')
                          : canRefundNow
                            ? f('refundRemainingHint', {
                                amount: cny(refundState.remainingAmount),
                              })
                            : f('refundBlockNotEligible')}
                      </small>
                    </div>
                  </div>
                  {refundState.refunds.length > 0 ? (
                    <>
                      <h4 className="m-0 text-sm font-semibold">
                        {f('refundRecords')}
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
                          f('ledgerNumber'),
                          f('companyAccount'),
                          f('occurredAt'),
                          f('refundAmount'),
                          f('voucher'),
                          f('refundReason'),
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
                                  {f(transactionTypeKey(item.transactionType))}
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
                        {f('refundEmptyTitle')}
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
                  {f('correctionChain')}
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
              <h3 className="m-0 text-sm font-semibold">{f('sourceLookup')}</h3>
              {!sourceOpen && (
                <Button
                  type="link"
                  size="small"
                  onClick={() => setSourceOpen(true)}
                >
                  {f('lookupSource')}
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
                        label: f('sourceNumber'),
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
                        label: f('sourceId'),
                        value: sourceQuery.data.sourceId ?? '—',
                      },
                      ...(sourceQuery.data.problemId ||
                      sourceQuery.data.problemNumber
                        ? [
                            {
                              key: 'problem',
                              label: f('problemNumber'),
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
                        label: f('orderNumber'),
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
                        label: f('customerName'),
                        value: sourceQuery.data.customerName ?? '—',
                      },
                      {
                        key: 'orderStatus',
                        label: f('orderStatus'),
                        value: sourceQuery.data.orderStatus ?? '—',
                      },
                      {
                        key: 'orderCurrency',
                        label: f('orderCurrency'),
                        value: sourceQuery.data.orderCurrency ?? '—',
                      },
                      {
                        key: 'counterparty',
                        label: f('counterparty'),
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
              <span>{f('ledgerReadonlyHint')}</span>
            ) : canCorrect && correctionBlockReason ? (
              <>
                <strong className="text-[var(--ant-color-warning)]">
                  {f('correctionBlocked')}
                </strong>
                <span>{correctionBlockReason}</span>
              </>
            ) : canRefund && refundBlockReason ? (
              <>
                <strong className="text-[var(--ant-color-warning)]">
                  {f('refundBlocked')}
                </strong>
                <span>{refundBlockReason}</span>
              </>
            ) : (
              <span>
                {isCorrectionRecord
                  ? f('correctionNoBankFlowHint')
                  : f('correctionNoRefundHint')}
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
  f: ReturnType<typeof useFinanceText>,
) {
  if (
    record.transactionType === 'REFUND' ||
    record.transactionType === 'REVERSAL' ||
    record.transactionType === 'OPENING_ADJUSTMENT'
  )
    return f('correctionBlockType');
  if (!record.amount) return f('correctionBlockZero');
  if (state.effectiveTransactionId == null) return f('correctionBlockReversed');
  if (String(state.effectiveTransactionId) !== String(record.id))
    return f('correctionBlockSuperseded');
  if ((state.refunds?.length ?? 0) > 0) return f('correctionBlockRefunded');
  if (!state.refundable) return f('correctionBlockNotEligible');
  return undefined;
}

function refundReason(
  record: Finance.FundTransaction,
  state: Finance.FundTransactionRefundState,
  f: ReturnType<typeof useFinanceText>,
) {
  if (record.transactionType === 'REFUND') {
    return f('refundBlockRefundRecord');
  }
  if (record.transactionType === 'REVERSAL') {
    return f('refundBlockReversal');
  }
  if (record.transactionType === 'OPENING_ADJUSTMENT') {
    return f('refundBlockOpening');
  }
  if (!record.amount) {
    return f('refundBlockNotEligible');
  }
  if (
    state.effectiveTransactionId == null ||
    String(state.effectiveTransactionId) !== String(record.id)
  )
    return f('refundBlockSuperseded');
  if (!state.remainingAmount || state.remainingAmount <= 0)
    return f('refundBlockExhausted');
  if (!state.refundable) return f('refundBlockNotEligible');
  return undefined;
}
