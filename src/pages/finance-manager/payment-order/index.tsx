import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import {
  Alert,
  Badge,
  Button,
  Empty,
  Input,
  Select,
  Tabs,
  Tag,
  Tooltip,
} from 'antd';
import { useEffect, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { cleanInput, cny } from '@/pages/finance-manager/shared';
import {
  PaymentExecutionStatusTag,
  payableDetailPath,
  paymentDetailPath,
  paymentTypeLabelKey,
  purchaseDetailPath,
  reimbursementDetailPath,
  reimbursementPath,
  stageLabelKey,
  usePurchaseText,
  WriteoffStatusTag,
} from '@/pages/purchase-manager/shared/ui';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  GridTable,
  Paginator,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  listPaymentOrders,
  listPurchasePayables,
  statPaymentOrders,
  statPurchasePayables,
} from '@/services/finance/paymentOrder';
import ExecutePaymentModal from './ExecutePaymentModal';
import SelectSupplierPaymentModal from './SelectSupplierPaymentModal';
import UnknownResolveModal from './UnknownResolveModal';

type TabKey =
  | 'ALL'
  | 'EMPLOYEE'
  | 'SUPPLIER'
  | 'COMPENSATION'
  | 'PAYROLL'
  | 'COMMISSION';

type PaymentTabFilter = {
  keyword: string;
  payeeName: string;
  sourceType?: Finance.PaymentSourceType;
  executionStatus?: Finance.PaymentExecutionStatus;
  page: number;
};

type PayableTabFilter = {
  keyword: string;
  supplierName: string;
  writeoffStatus?: Purchase.WriteoffStatus;
  page: number;
};

type SavedPageState = {
  activeTab: TabKey;
  allDraft: PaymentTabFilter;
  allApplied: PaymentTabFilter;
  empDraft: PaymentTabFilter;
  empApplied: PaymentTabFilter;
  supDraft: PayableTabFilter;
  supApplied: PayableTabFilter;
};

const emptyPaymentFilter = (): PaymentTabFilter => ({
  keyword: '',
  payeeName: '',
  sourceType: undefined,
  executionStatus: undefined,
  page: 1,
});

const emptyPayableFilter = (): PayableTabFilter => ({
  keyword: '',
  supplierName: '',
  writeoffStatus: undefined,
  page: 1,
});

/** 付款汇总按付款单 ID 去重，避免聚合结果重复展示同一张付款单。 */
function uniquePaymentOrders(records: Finance.PaymentOrder[]) {
  const seen = new Set<string>();
  return records.filter((row) => {
    const key = String(row.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const paymentSourceTypes: Finance.PaymentSourceType[] = [
  'REIMBURSEMENT',
  'PURCHASE',
  'COMPENSATION',
  'PAYROLL',
  'COMMISSION',
];

function readInitialTab(): TabKey | undefined {
  const param = new URLSearchParams(window.location.search).get('tab');
  if (
    param === 'ALL' ||
    param === 'EMPLOYEE' ||
    param === 'SUPPLIER' ||
    param === 'COMPENSATION' ||
    param === 'PAYROLL' ||
    param === 'COMMISSION'
  ) {
    return param;
  }
  return undefined;
}

/** 会话内保留各页签筛选，从付款详情返回时恢复原页签与条件。 */
function loadPageState(scopeKey: string): SavedPageState {
  const defaults: SavedPageState = {
    activeTab: 'ALL',
    allDraft: emptyPaymentFilter(),
    allApplied: emptyPaymentFilter(),
    empDraft: emptyPaymentFilter(),
    empApplied: emptyPaymentFilter(),
    supDraft: emptyPayableFilter(),
    supApplied: emptyPayableFilter(),
  };
  const tabParam = readInitialTab();
  try {
    const raw = window.sessionStorage.getItem(`payment-page:${scopeKey}`);
    if (!raw) {
      return { ...defaults, activeTab: tabParam ?? defaults.activeTab };
    }
    const saved = JSON.parse(raw) as Partial<SavedPageState>;
    return {
      activeTab: tabParam ?? saved.activeTab ?? defaults.activeTab,
      allDraft: { ...defaults.allDraft, ...saved.allDraft },
      allApplied: { ...defaults.allApplied, ...saved.allApplied },
      empDraft: { ...defaults.empDraft, ...saved.empDraft },
      empApplied: { ...defaults.empApplied, ...saved.empApplied },
      supDraft: { ...defaults.supDraft, ...saved.supDraft },
      supApplied: { ...defaults.supApplied, ...saved.supApplied },
    };
  } catch {
    return { ...defaults, activeTab: tabParam ?? defaults.activeTab };
  }
}

export default function PaymentsPage() {
  const scopeKey = useFinanceScopeKey();
  return <PaymentsContent key={scopeKey} scopeKey={scopeKey} />;
}

function PaymentsContent({ scopeKey }: { scopeKey: string }) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const refreshFinance = useFinanceRefresh();

  const [initialState] = useState(() => loadPageState(scopeKey));
  const [activeTab, setActiveTab] = useState<TabKey>(initialState.activeTab);

  // 各页签独立保留筛选草稿、已应用筛选与页码
  const [allDraft, setAllDraft] = useState<PaymentTabFilter>(
    initialState.allDraft,
  );
  const [allApplied, setAllApplied] = useState<PaymentTabFilter>(
    initialState.allApplied,
  );
  const [empDraft, setEmpDraft] = useState<PaymentTabFilter>(
    initialState.empDraft,
  );
  const [empApplied, setEmpApplied] = useState<PaymentTabFilter>(
    initialState.empApplied,
  );
  const [supDraft, setSupDraft] = useState<PayableTabFilter>(
    initialState.supDraft,
  );
  const [supApplied, setSupApplied] = useState<PayableTabFilter>(
    initialState.supApplied,
  );

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        `payment-page:${scopeKey}`,
        JSON.stringify({
          activeTab,
          allDraft,
          allApplied,
          empDraft,
          empApplied,
          supDraft,
          supApplied,
        } satisfies SavedPageState),
      );
    } catch {
      // 会话存储不可用时仅保留当前页面内状态
    }
  }, [
    scopeKey,
    activeTab,
    allDraft,
    allApplied,
    empDraft,
    empApplied,
    supDraft,
    supApplied,
  ]);

  const [execPaymentId, setExecPaymentId] = useState<Finance.Id>();
  const [resolvePaymentId, setResolvePaymentId] = useState<Finance.Id>();
  const [pickingSupplierPayments, setPickingSupplierPayments] =
    useState<Finance.PaymentOrder[]>();

  const canPaymentQuery = hasPermission('finance-manager:payment-order:query');
  const canPayableQuery = hasPermission('finance-manager:payment-order:query');
  const canExecutePay =
    financeWriter && hasPermission('finance-manager:payment-order:execute');
  const canPurchaseQuery = hasPermission(
    'purchase-manager:purchase-order:query',
  );
  const canReimbQuery = hasPermission(
    'finance-manager:reimbursement-order:query',
  );
  const canPaymentList = canPaymentQuery || canReimbQuery;

  // 付款汇总查询（统一付款单）
  const allQuery = useQuery({
    queryKey: ['payment-orders', 'ALL', allApplied],
    queryFn: () =>
      listPaymentOrders({
        tab: 'ALL',
        keyword: cleanInput(allApplied.keyword),
        payeeName: cleanInput(allApplied.payeeName),
        sourceType: allApplied.sourceType,
        executionStatus: allApplied.executionStatus,
        pageNum: allApplied.page,
        pageSize: 15,
      }),
    enabled: canPaymentQuery,
    retry: false,
  });

  // 员工报销页签查询（来源为 REIMBURSEMENT 的付款单）
  const empQuery = useQuery({
    queryKey: ['payment-orders', 'EMPLOYEE', empApplied],
    queryFn: () =>
      listPaymentOrders({
        tab: 'EMPLOYEE',
        sourceType: 'REIMBURSEMENT',
        keyword: cleanInput(empApplied.keyword),
        payeeName: cleanInput(empApplied.payeeName),
        executionStatus: empApplied.executionStatus,
        pageNum: empApplied.page,
        pageSize: 15,
      }),
    enabled: canPaymentList,
    retry: false,
  });

  // 采购货款（供应商应付）查询
  const payableQuery = useQuery({
    queryKey: ['purchase-payables', supApplied],
    queryFn: () =>
      listPurchasePayables({
        keyword: cleanInput(supApplied.keyword),
        supplierName: cleanInput(supApplied.supplierName),
        writeoffStatus: supApplied.writeoffStatus,
        pageNum: supApplied.page,
        pageSize: 15,
      }),
    enabled: canPayableQuery,
    retry: false,
  });

  // 全量统计与页签角标均使用后端统计接口，不按分页记录或分类之和估算
  const allStatQuery = useQuery({
    queryKey: ['payment-orders', 'stat', 'ALL'],
    queryFn: () => statPaymentOrders({ tab: 'ALL' }),
    enabled: canPaymentList,
    retry: false,
  });
  const empStatQuery = useQuery({
    queryKey: ['payment-orders', 'stat', 'EMPLOYEE'],
    queryFn: () => statPaymentOrders({ tab: 'EMPLOYEE' }),
    enabled: canPaymentList,
    retry: false,
  });
  const payableStatQuery = useQuery({
    queryKey: ['purchase-payables', 'stat'],
    queryFn: () => statPurchasePayables(),
    enabled: canPayableQuery,
    retry: false,
  });

  const onActionDone = () => {
    setExecPaymentId(undefined);
    setResolvePaymentId(undefined);
    setPickingSupplierPayments(undefined);
    refreshFinance(['account', 'ledger', 'purchase']);
  };

  const handlePayableExecuteClick = (payable: Finance.PurchasePayable) => {
    const executable = (payable.executableSupplierPayments ?? []).filter(
      (item) => item.sourceType === 'PURCHASE' && item.executable,
    );
    if (executable.length === 1) {
      setExecPaymentId(executable[0].id);
    } else if (executable.length >= 2) {
      setPickingSupplierPayments(executable);
    }
  };

  const findPayableUnknownPayment = (payable: Finance.PurchasePayable) =>
    (payable.payments ?? []).find(
      (item) => item.sourceType === 'PURCHASE' && item.hasUnknownTransaction,
    );

  const payableBlockedReason = (payable: Finance.PurchasePayable) => {
    if (payable.status === 'VOIDED' || payable.writeoffStatus === 'VOIDED') {
      return p('writeoffVoided');
    }
    if (payable.writeoffStatus === 'SETTLED') {
      return p('writeoffPayableSettled');
    }
    if (payable.hasPendingChange) return p('payPaused');
    if (payable.hasUnknownPayment) return p('unknownBlockPayHint');
    return p('noExecutableSupplierPayment');
  };

  const sourceTypeOptions = paymentSourceTypes.map((value) => ({
    value,
    label: p(paymentTypeLabelKey(value)),
  }));

  const renderPaymentTable = (
    query: typeof allQuery,
    tabKey: 'ALL' | 'EMPLOYEE',
    draft: PaymentTabFilter,
    setDraft: (next: PaymentTabFilter) => void,
    applied: PaymentTabFilter,
    setApplied: (next: PaymentTabFilter) => void,
  ) => (
    <div className={styles.quoteList}>
      <div className={styles.filters}>
        <Input
          className="w-[210px] max-w-full"
          allowClear
          placeholder={p('payFilterKeyword')}
          value={draft.keyword}
          onChange={(e) => setDraft({ ...draft, keyword: e.target.value })}
          onPressEnter={() => setApplied({ ...draft, page: 1 })}
        />
        <Input
          className="w-[170px] max-w-full"
          allowClear
          placeholder={p('payFilterPayee')}
          value={draft.payeeName}
          onChange={(e) => setDraft({ ...draft, payeeName: e.target.value })}
          onPressEnter={() => setApplied({ ...draft, page: 1 })}
        />
        {tabKey === 'ALL' && (
          <Select
            className="w-[160px]"
            allowClear
            placeholder={p('payFilterType')}
            value={draft.sourceType}
            options={sourceTypeOptions}
            onChange={(val) => setDraft({ ...draft, sourceType: val })}
          />
        )}
        <Select
          className="w-[150px]"
          allowClear
          placeholder={p('payFilterStatus')}
          value={draft.executionStatus}
          options={[
            { value: 'PENDING', label: p('payPending') },
            { value: 'PARTIAL', label: p('payPartial') },
            { value: 'PAID', label: p('payPaid') },
            { value: 'UNKNOWN', label: p('payUnknown') },
            { value: 'PAUSED', label: p('payPaused') },
            { value: 'VOIDED', label: p('payVoided') },
          ]}
          onChange={(val) => setDraft({ ...draft, executionStatus: val })}
        />
        <Button
          type="primary"
          onClick={() => setApplied({ ...draft, page: 1 })}
        >
          {p('query')}
        </Button>
        <Button
          onClick={() => {
            const clean = emptyPaymentFilter();
            setDraft(clean);
            setApplied(clean);
          }}
        >
          {p('reset')}
        </Button>
      </div>

      {!(tabKey === 'EMPLOYEE' ? canPaymentList : canPaymentQuery) ? (
        <div className="p-4">
          <Alert showIcon type="warning" title={p('noAccess')} />
        </div>
      ) : query.data?.records.length ? (
        <>
          <GridTable
            minimum={1020}
            alignRight={tabKey === 'EMPLOYEE' ? [4, 5, 6] : [3, 4, 5]}
            headers={
              tabKey === 'EMPLOYEE'
                ? [
                    p('payColDoc'),
                    p('reimbColDoc'),
                    p('filterPurchaseNumber'),
                    p('payColPayee'),
                    p('payColLocked'),
                    p('payColPaid'),
                    p('payColRemaining'),
                    p('status'),
                    p('actions'),
                  ]
                : [
                    p('payColDoc'),
                    p('payColPayee'),
                    p('payColSource'),
                    p('payColLocked'),
                    p('payColPaid'),
                    p('payColRemaining'),
                    p('status'),
                    p('actions'),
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
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          row.sourceType === 'REIMBURSEMENT'
                            ? 'bg-emerald-500'
                            : 'bg-blue-500'
                        }`}
                      />
                      {p(paymentTypeLabelKey(row.sourceType))}
                      {stage ? ` · ${p(stageLabelKey(stage))}` : ''}
                    </span>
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
                      <td>{row.payeeName}</td>
                    </>
                  ) : (
                    <>
                      <td>{row.payeeName}</td>
                      <td>
                        <div className="grid gap-0.5">
                          {row.sourceType === 'REIMBURSEMENT' ? (
                            <div>
                              {reimbursementId && canReimbQuery ? (
                                <Link
                                  to={reimbursementDetailPath(reimbursementId)}
                                >
                                  {reimbursementNumber || reimbursementId}
                                </Link>
                              ) : (
                                reimbursementNumber || '—'
                              )}
                            </div>
                          ) : row.sourceType === 'PURCHASE' ? (
                            <div>
                              {purchaseOrderId && canPayableQuery ? (
                                <Link to={payableDetailPath(purchaseOrderId)}>
                                  {payableNumber ||
                                    purchaseNumber ||
                                    purchaseOrderId}
                                </Link>
                              ) : (
                                payableNumber || '—'
                              )}
                            </div>
                          ) : (
                            <div>{row.sourceNumber || '—'}</div>
                          )}
                          {purchaseNumber && (
                            <div className={styles.muted}>
                              {purchaseOrderId && canPurchaseQuery ? (
                                <Link to={purchaseDetailPath(purchaseOrderId)}>
                                  {purchaseNumber}
                                </Link>
                              ) : (
                                purchaseNumber
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </>
                  )}

                  <td className="quote-right">
                    <strong>{cny(row.amount)}</strong>
                  </td>
                  <td className="quote-right">{cny(row.netPaidAmount)}</td>
                  <td className="quote-right">{cny(row.remainingAmount)}</td>
                  <td>
                    <PaymentExecutionStatusTag status={row.executionStatus} />
                  </td>
                  <td>
                    <div className={styles.templateActions}>
                      <Button
                        type="link"
                        size="small"
                        onClick={() =>
                          history.push(
                            `${paymentDetailPath(row.id)}?from=${tabKey}`,
                          )
                        }
                      >
                        {p('detail')}
                      </Button>
                      {canExecutePay && row.hasUnknownTransaction && (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => setResolvePaymentId(row.id)}
                        >
                          {p('reimbActionResolveUnknown')}
                        </Button>
                      )}
                      {canExecutePay &&
                        !row.hasUnknownTransaction &&
                        row.executionStatus !== 'VOIDED' &&
                        row.executionStatus !== 'PAID' && (
                          <Tooltip
                            title={
                              !row.executable
                                ? row.blockReason || p('payPaused')
                                : undefined
                            }
                          >
                            <span>
                              <Button
                                type="link"
                                size="small"
                                disabled={!row.executable}
                                onClick={() => setExecPaymentId(row.id)}
                              >
                                {p('reimbActionPay')}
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
          <footer className={styles.templatePager}>
            <span className={styles.muted}>
              {p('recordCount', { count: query.data.total })}
            </span>
            <Paginator
              page={applied.page}
              total={query.data.total}
              onChange={(nextPage) =>
                setApplied({ ...applied, page: nextPage })
              }
            />
          </footer>
        </>
      ) : query.data ? (
        <div className="grid justify-items-center gap-3 py-10">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={tabKey === 'EMPLOYEE' ? p('payEmpEmpty') : p('empty')}
          />
          {tabKey === 'EMPLOYEE' && canReimbQuery && (
            <Button onClick={() => history.push(reimbursementPath)}>
              {p('goReimbursements')}
            </Button>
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

  const renderSupplierPayablesTab = () => (
    <div className={styles.quoteList}>
      <div className={styles.filters}>
        <Input
          className="w-[210px] max-w-full"
          allowClear
          placeholder={p('payableFilterKeyword')}
          value={supDraft.keyword}
          onChange={(e) =>
            setSupDraft({ ...supDraft, keyword: e.target.value })
          }
          onPressEnter={() => setSupApplied({ ...supDraft, page: 1 })}
        />
        <Input
          className="w-[180px] max-w-full"
          allowClear
          placeholder={p('payableFilterSupplier')}
          value={supDraft.supplierName}
          onChange={(e) =>
            setSupDraft({ ...supDraft, supplierName: e.target.value })
          }
          onPressEnter={() => setSupApplied({ ...supDraft, page: 1 })}
        />
        <Select
          className="w-[150px]"
          allowClear
          placeholder={p('payableFilterStatus')}
          value={supDraft.writeoffStatus}
          options={[
            { value: 'UNPAID', label: p('writeoffPayableUnpaid') },
            { value: 'PARTIAL', label: p('writeoffPayablePartial') },
            { value: 'SETTLED', label: p('writeoffPayableSettled') },
            { value: 'VOIDED', label: p('writeoffVoided') },
          ]}
          onChange={(val) => setSupDraft({ ...supDraft, writeoffStatus: val })}
        />
        <Button
          type="primary"
          onClick={() => setSupApplied({ ...supDraft, page: 1 })}
        >
          {p('query')}
        </Button>
        <Button
          onClick={() => {
            const clean = emptyPayableFilter();
            setSupDraft(clean);
            setSupApplied(clean);
          }}
        >
          {p('reset')}
        </Button>
      </div>

      {!canPayableQuery ? (
        <div className="p-4">
          <Alert showIcon type="warning" title={p('noAccess')} />
        </div>
      ) : payableQuery.data?.records.length ? (
        <>
          <GridTable
            minimum={1020}
            alignRight={[2, 3, 4, 5]}
            headers={[
              p('payableColDoc'),
              p('payableColSupplier'),
              p('payableColTotal'),
              p('payableColPaid'),
              p('payableColUnpaid'),
              p('payableColPlanned'),
              p('status'),
              p('actions'),
            ]}
          >
            {payableQuery.data.records.map((row) => {
              const executable = (row.executableSupplierPayments ?? []).filter(
                (item) => item.sourceType === 'PURCHASE' && item.executable,
              );
              const unknownPay = findPayableUnknownPayment(row);
              const stages = (row.payments ?? [])
                .filter(
                  (item) =>
                    item.sourceType === 'PURCHASE' &&
                    item.paymentStage &&
                    item.status !== 'VOIDED',
                )
                .map((item) => item.paymentStage as Finance.PaymentStage);
              return (
                <tr key={String(row.purchaseOrderId)}>
                  <td className={styles.listTitle}>
                    <Link to={payableDetailPath(row.purchaseOrderId)}>
                      {row.payableNumber}
                    </Link>
                    <span className={styles.muted}>
                      {canPurchaseQuery ? (
                        <Link to={purchaseDetailPath(row.purchaseOrderId)}>
                          {row.purchaseNumber || row.purchaseOrderId}
                        </Link>
                      ) : (
                        row.purchaseNumber || '—'
                      )}
                    </span>
                  </td>
                  <td>
                    <div>{row.supplierName || '—'}</div>
                    <div className={styles.muted}>
                      {p('splitSummaryEmployee')} {cny(row.advanceAmount)} ·{' '}
                      {p('splitSummaryDirect')} {cny(row.directAmount)}
                    </div>
                    {stages.length > 0 && (
                      <div className={styles.muted}>
                        {p('scheduleStage')}：
                        {[...new Set(stages)]
                          .map((stage) => p(stageLabelKey(stage)))
                          .join(' / ')}
                      </div>
                    )}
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
                        <Tag color="orange">{p('revPendingChange')}</Tag>
                      )}
                      {row.hasUnknownPayment && (
                        <Tag color="orange">{p('payUnknown')}</Tag>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className={styles.templateActions}>
                      <Button
                        type="link"
                        size="small"
                        onClick={() =>
                          history.push(payableDetailPath(row.purchaseOrderId))
                        }
                      >
                        {p('viewWriteoffDetail')}
                      </Button>
                      {canExecutePay && unknownPay && (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => setResolvePaymentId(unknownPay.id)}
                        >
                          {p('reimbActionResolveUnknown')}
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
                              {p('reimbActionPay')}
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
          <footer className={styles.templatePager}>
            <span className={styles.muted}>
              {p('recordCount', { count: payableQuery.data.total })}
            </span>
            <Paginator
              page={supApplied.page}
              total={payableQuery.data.total}
              onChange={(nextPage) =>
                setSupApplied({ ...supApplied, page: nextPage })
              }
            />
          </footer>
        </>
      ) : payableQuery.data ? (
        <p className={`${styles.muted} py-10 text-center`}>{p('empty')}</p>
      ) : (
        <QueryStatus
          pending={payableQuery.isPending}
          error={payableQuery.error}
          retry={() => payableQuery.refetch()}
        />
      )}
    </div>
  );

  const renderFutureTab = () => (
    <div className="p-8">
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={p('futureTabNotice')}
      />
    </div>
  );

  const tabLabel = (text: string, count?: number) => (
    <span className="inline-flex items-center gap-1.5">
      <span>{text}</span>
      {count != null && count > 0 && (
        <Badge count={count} size="small" color="blue" />
      )}
    </span>
  );

  const allStat = allStatQuery.data;
  const empStat = empStatQuery.data;
  const payableStat = payableStatQuery.data;

  return (
    <WorkspacePage title={p('paymentsTitle')} subtitle={p('paymentsSubtitle')}>
      <div className={styles.stack}>
        {/* 顶部 4 张汇总指标卡（均读取后端统计结果） */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payStatPayableTotal')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {canPayableQuery ? cny(payableStat?.totalAmount) : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payStatWriteoff')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {canPayableQuery ? cny(payableStat?.paidAmount) : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payStatPaymentCount')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">
              {canPaymentList ? (allStat?.totalCount ?? '—') : '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('payStatExecutableCount')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[var(--ant-color-warning-text-active)]">
              {canPaymentList ? (allStat?.executableCount ?? '—') : '—'}
            </div>
          </div>
        </div>

        {/* 固定 6 个同级页签（顺序严格固定，无数据仍保留显示） */}
        <section className={styles.panel}>
          <Tabs
            className={`${styles.tabs} ${styles.wrapTabs}`}
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key as TabKey)}
            items={[
              {
                key: 'ALL',
                label: tabLabel(p('payTabAll'), allStat?.executableCount),
                children: renderPaymentTable(
                  allQuery,
                  'ALL',
                  allDraft,
                  setAllDraft,
                  allApplied,
                  setAllApplied,
                ),
              },
              {
                key: 'EMPLOYEE',
                label: tabLabel(
                  p('payTabEmployee'),
                  empStat?.employeeExecutableCount ?? empStat?.executableCount,
                ),
                children: renderPaymentTable(
                  empQuery,
                  'EMPLOYEE',
                  empDraft,
                  setEmpDraft,
                  empApplied,
                  setEmpApplied,
                ),
              },
              {
                key: 'SUPPLIER',
                label: tabLabel(p('payTabSupplier'), payableStat?.openCount),
                children: renderSupplierPayablesTab(),
              },
              {
                key: 'COMPENSATION',
                label: p('payTabCompensation'),
                children: renderFutureTab(),
              },
              {
                key: 'PAYROLL',
                label: p('payTabPayroll'),
                children: renderFutureTab(),
              },
              {
                key: 'COMMISSION',
                label: p('payTabCommission'),
                children: renderFutureTab(),
              },
            ]}
          />
        </section>
      </div>

      {pickingSupplierPayments && (
        <SelectSupplierPaymentModal
          payments={pickingSupplierPayments}
          onCancel={() => setPickingSupplierPayments(undefined)}
          onConfirm={(id) => {
            setPickingSupplierPayments(undefined);
            setExecPaymentId(id);
          }}
        />
      )}

      {execPaymentId && (
        <ExecutePaymentModal
          paymentId={execPaymentId}
          onCancel={() => setExecPaymentId(undefined)}
          onSaved={onActionDone}
        />
      )}

      {resolvePaymentId && (
        <UnknownResolveModal
          paymentId={resolvePaymentId}
          onCancel={() => setResolvePaymentId(undefined)}
          onSaved={onActionDone}
        />
      )}
    </WorkspacePage>
  );
}
