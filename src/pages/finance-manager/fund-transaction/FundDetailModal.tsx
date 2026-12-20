import { useQuery } from '@tanstack/react-query';
import { Link, useAccess } from '@umijs/max';
import { Alert, Button, Descriptions, Modal, Spin } from 'antd';
import { useEffect, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { paymentDetailPath } from '@/pages/purchase-manager/shared/ui';
import { problemDetailPath } from '@/pages/sales-manager/problem-order/shared';
import {
  getFundTransaction,
  getFundTransactionRefundState,
  getFundTransactionSource,
  listFundTransactions,
} from '@/services/finance/fundTransaction';
import { dateText } from '@/utils/date';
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
  const [currentId, setCurrentId] = useState(id);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [appendOpen, setAppendOpen] = useState(false);
  const [voucherAttempt, setVoucherAttempt] = useState(0);
  useEffect(() => {
    setCurrentId(id);
  }, [id]);
  useEffect(() => {
    setSourceOpen(false);
  }, [currentId]);
  const detailQuery = useQuery({
    queryKey: ['fund-transaction', currentId],
    queryFn: () => getFundTransaction(currentId),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const record = detailQuery.data;
  const refundStateQuery = useQuery({
    queryKey: ['fund-refund-state', currentId],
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
    queryKey: ['fund-source', currentId],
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
    queryKey: ['fund-refund-details', chainRefundIds],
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
  const stateReady = refundStateQuery.isSuccess && Boolean(refundState);
  const correctionBlockReason =
    record && refundState
      ? correctionReason(record, refundState, f)
      : undefined;
  const refundBlockReason =
    record && refundState ? refundReason(record, refundState, f) : undefined;
  const canReverse = canCorrect && stateReady && !correctionBlockReason;
  const canRefundNow = canRefund && stateReady && !refundBlockReason;
  const canAppend = canCorrect || canRefund;
  const direction =
    record?.amount == null
      ? '—'
      : record.amount > 0
        ? f('income')
        : record.amount < 0
          ? f('expense')
          : f('zeroAmount');
  const details = record
    ? [
        {
          key: 'ledger',
          label: f('ledgerNumber'),
          children: record.ledgerNumber ?? '—',
        },
        {
          key: 'type',
          label: f('transactionType'),
          children: f(transactionTypeKey(record.transactionType)),
        },
        {
          key: 'status',
          label: f('status'),
          children: <TransactionStatusTag status={record.status} />,
        },
        {
          key: 'account',
          label: f('companyAccount'),
          children: `${record.accountTitle ?? '—'}${
            record.accountVersion != null ? ` · V${record.accountVersion}` : ''
          }`,
        },
        {
          key: 'direction',
          label: f('direction'),
          children: direction,
        },
        {
          key: 'amount',
          label: f('amount'),
          children: cny(absAmount(record.amount)),
        },
        ...(canBalance
          ? [
              {
                key: 'balanceBefore',
                label: f('balanceBefore'),
                children: cny(record.balanceBefore),
              },
              {
                key: 'balanceAfter',
                label: f('balanceAfter'),
                children: cny(record.balanceAfter),
              },
            ]
          : []),
        {
          key: 'occurredAt',
          label: f('occurredAt'),
          children: record.occurredAt ? dateText(record.occurredAt) : '—',
        },
        {
          key: 'postedAt',
          label: f('postedAt'),
          children: record.postedAt ? dateText(record.postedAt) : '—',
        },
        {
          key: 'sourceId',
          label: f('sourceId'),
          children: record.sourceId ?? '—',
        },
        {
          key: 'sourceNumber',
          label: f('sourceNumber'),
          children: record.sourceNumber ?? '—',
        },
        {
          key: 'sourceDetailId',
          label: f('sourceDetailId'),
          children: record.sourceDetailId ?? '—',
        },
        {
          key: 'orderNumber',
          label: f('orderNumber'),
          children: record.orderNumber ?? '—',
        },
        {
          key: 'counterparty',
          label: f('counterparty'),
          children: record.counterparty ?? '—',
        },
        {
          key: 'creator',
          label: f('creator'),
          children: `${record.creatorName ?? '—'}${
            record.createRoleCode ? ` · ${roleName(record.createRoleCode)}` : ''
          }`,
        },
        {
          key: 'confirmer',
          label: f('confirmer'),
          children: `${record.confirmerName ?? '—'}${
            record.confirmRoleCode
              ? ` · ${roleName(record.confirmRoleCode)}`
              : ''
          }`,
        },
        {
          key: 'confirmedAt',
          label: f('confirmedAt'),
          children: record.confirmedAt ? dateText(record.confirmedAt) : '—',
        },
        {
          key: 'reason',
          label: f('reason'),
          children: record.reason ?? '—',
          span: 2,
        },
        {
          key: 'remark',
          label: f('remark'),
          children: record.remark ?? '—',
          span: 2,
        },
      ]
    : [];
  return (
    <Modal
      open
      width={960}
      title={f('transactionDetailTitle', {
        ledger: record?.ledgerNumber ?? String(currentId),
      })}
      onCancel={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>{f('close')}</Button>
          {record && canAppend && (
            <Button onClick={() => setAppendOpen(true)}>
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
          {record && canRefundNow && (
            <Button type="primary" onClick={() => setRefundOpen(true)}>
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
        <div className={styles.stack}>
          {(record.transactionType === 'REVERSAL' ||
            record.transactionType === 'REPLACEMENT') && (
            <Alert
              showIcon
              type="warning"
              title={f('correctionNoBankFlowHint')}
            />
          )}
          {record.transactionType === 'REFUND' && (
            <Alert showIcon type="info" title={f('refundRecordHint')} />
          )}
          <Descriptions
            bordered
            size="small"
            column={{ xs: 1, md: 2 }}
            items={details}
          />
          {refundStateQuery.isPending && <Spin size="small" />}
          {refundStateQuery.isError && (
            <QueryStatus
              error={refundStateQuery.error}
              retry={() => refundStateQuery.refetch()}
            />
          )}
          {refundState && (
            <section className="grid gap-2">
              <h3 className="font-semibold">{f('refundProgress')}</h3>
              <div className="grid gap-2 sm:grid-cols-3">
                <div>
                  <div className={styles.muted}>{f('originalAmount')}</div>
                  <strong>{cny(refundState.originalAmount)}</strong>
                </div>
                <div>
                  <div className={styles.muted}>{f('refundedAmount')}</div>
                  <strong>{cny(refundState.refundedAmount)}</strong>
                </div>
                <div>
                  <div className={styles.muted}>{f('remainingAmount')}</div>
                  <strong>{cny(refundState.remainingAmount)}</strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                {refundState.effectiveTransactionId &&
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
              {refundState.refunds.length > 0 && (
                <>
                  <h4 className="font-semibold">{f('refundRecords')}</h4>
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
                            {item.occurredAt ? dateText(item.occurredAt) : '—'}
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
              )}
            </section>
          )}
          {canCorrect && correctionBlockReason && (
            <Alert
              showIcon
              type="warning"
              title={f('correctionBlocked')}
              description={correctionBlockReason}
            />
          )}
          {canRefund && refundBlockReason && (
            <Alert
              showIcon
              type="warning"
              title={f('refundBlocked')}
              description={refundBlockReason}
            />
          )}
          {(chainQuery.isPending ||
            chainQuery.isError ||
            chain.length > 1 ||
            record.originalTransactionId) && (
            <section className="grid gap-2">
              <h3 className="font-semibold">{f('correctionChain')}</h3>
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
            </section>
          )}
          <section className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{f('sourceLookup')}</h3>
              {!sourceOpen && (
                <Button
                  type="link"
                  size="small"
                  onClick={() => setSourceOpen(true)}
                >
                  {f('lookupSource')}
                </Button>
              )}
            </div>
            {sourceOpen && sourceQuery.isPending && <Spin size="small" />}
            {sourceOpen && sourceQuery.isError && (
              <QueryStatus
                error={sourceQuery.error}
                retry={() => sourceQuery.refetch()}
              />
            )}
            {sourceOpen && sourceQuery.data && (
              <Descriptions
                bordered
                size="small"
                column={{ xs: 1, md: 2 }}
                items={[
                  {
                    key: 'sourceNumber',
                    label: f('sourceNumber'),
                    children:
                      sourceQuery.data.sourceDetailId &&
                      hasPermission('finance-manager:payment-order:query') &&
                      (sourceQuery.data.problemId != null ||
                        sourceQuery.data.transactionType === 'PAYMENT' ||
                        sourceQuery.data.transactionType === 'PAYROLL' ||
                        sourceQuery.data.transactionType === 'COMMISSION') ? (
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
                    children: sourceQuery.data.sourceId ?? '—',
                  },
                  ...(sourceQuery.data.problemId ||
                  sourceQuery.data.problemNumber
                    ? [
                        {
                          key: 'problem',
                          label: f('problemNumber'),
                          children:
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
                    children: sourceQuery.data.orderId ? (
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
                    children: sourceQuery.data.customerName ?? '—',
                  },
                  {
                    key: 'orderStatus',
                    label: f('orderStatus'),
                    children: sourceQuery.data.orderStatus ?? '—',
                  },
                  {
                    key: 'orderCurrency',
                    label: f('orderCurrency'),
                    children: sourceQuery.data.orderCurrency ?? '—',
                  },
                  {
                    key: 'counterparty',
                    label: f('counterparty'),
                    children: sourceQuery.data.counterparty ?? '—',
                  },
                ]}
              />
            )}
          </section>
          <section className="grid gap-2">
            <h3 className="font-semibold">{f('voucher')}</h3>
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
          </section>
        </div>
      )}
      {record && reverseOpen && (
        <ReverseModal
          record={record}
          onClose={() => setReverseOpen(false)}
          onDone={() => {}}
        />
      )}
      {record && correctOpen && (
        <CorrectModal
          record={record}
          onClose={() => setCorrectOpen(false)}
          onDone={() => {}}
        />
      )}
      {record && refundOpen && (
        <RefundModal
          record={record}
          remainingAmount={refundState?.remainingAmount}
          refundState={refundState}
          onClose={() => setRefundOpen(false)}
          onDone={() => {}}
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
