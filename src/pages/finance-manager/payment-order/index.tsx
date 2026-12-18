import { useQueries, useQuery } from '@tanstack/react-query';
import { history, Link, useAccess } from '@umijs/max';
import {
  Alert,
  Badge,
  Button,
  Empty,
  Input,
  Progress,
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
import {
  businessDateText,
  businessMonthText,
  cleanInput,
  cny,
  toCents,
  useFinanceText,
} from '@/pages/finance-manager/shared';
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
import {
  problemDetailPath,
  problemPath,
} from '@/pages/sales-manager/problem-order/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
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
import { getAgentPayout, getSalesPayroll } from '@/services/finance/payouts';
import { payoutDetailPath, payoutListPath } from '../payouts/path';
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
  compDraft: PaymentTabFilter;
  compApplied: PaymentTabFilter;
  payrollDraft: PaymentTabFilter;
  payrollApplied: PaymentTabFilter;
  commissionDraft: PaymentTabFilter;
  commissionApplied: PaymentTabFilter;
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
    compDraft: emptyPaymentFilter(),
    compApplied: emptyPaymentFilter(),
    payrollDraft: emptyPaymentFilter(),
    payrollApplied: emptyPaymentFilter(),
    commissionDraft: emptyPaymentFilter(),
    commissionApplied: emptyPaymentFilter(),
  };
  const params = new URLSearchParams(window.location.search);
  const tabParam = readInitialTab();
  const keywordParam = params.get('keyword')?.trim() || undefined;
  const withJump = (
    draft: PaymentTabFilter,
    applied: PaymentTabFilter,
    jump: boolean,
  ): [PaymentTabFilter, PaymentTabFilter] =>
    jump && keywordParam
      ? [
          { ...emptyPaymentFilter(), keyword: keywordParam },
          { ...emptyPaymentFilter(), keyword: keywordParam },
        ]
      : [draft, applied];
  const compJump = tabParam === 'COMPENSATION' && Boolean(keywordParam);
  const payrollJump = tabParam === 'PAYROLL' && Boolean(keywordParam);
  const commissionJump = tabParam === 'COMMISSION' && Boolean(keywordParam);
  try {
    const raw = window.sessionStorage.getItem(`payment-page:${scopeKey}`);
    if (!raw) {
      const [compDraft, compApplied] = withJump(
        defaults.compDraft,
        defaults.compApplied,
        compJump,
      );
      const [payrollDraft, payrollApplied] = withJump(
        defaults.payrollDraft,
        defaults.payrollApplied,
        payrollJump,
      );
      const [commissionDraft, commissionApplied] = withJump(
        defaults.commissionDraft,
        defaults.commissionApplied,
        commissionJump,
      );
      return {
        ...defaults,
        activeTab: tabParam ?? defaults.activeTab,
        compDraft,
        compApplied,
        payrollDraft,
        payrollApplied,
        commissionDraft,
        commissionApplied,
      };
    }
    const saved = JSON.parse(raw) as Partial<SavedPageState>;
    const [compDraft, compApplied] = withJump(
      { ...defaults.compDraft, ...saved.compDraft },
      { ...defaults.compApplied, ...saved.compApplied },
      compJump,
    );
    const [payrollDraft, payrollApplied] = withJump(
      { ...defaults.payrollDraft, ...saved.payrollDraft },
      { ...defaults.payrollApplied, ...saved.payrollApplied },
      payrollJump,
    );
    const [commissionDraft, commissionApplied] = withJump(
      { ...defaults.commissionDraft, ...saved.commissionDraft },
      { ...defaults.commissionApplied, ...saved.commissionApplied },
      commissionJump,
    );
    return {
      activeTab: tabParam ?? saved.activeTab ?? defaults.activeTab,
      allDraft: { ...defaults.allDraft, ...saved.allDraft },
      allApplied: { ...defaults.allApplied, ...saved.allApplied },
      empDraft: { ...defaults.empDraft, ...saved.empDraft },
      empApplied: { ...defaults.empApplied, ...saved.empApplied },
      supDraft: { ...defaults.supDraft, ...saved.supDraft },
      supApplied: { ...defaults.supApplied, ...saved.supApplied },
      compDraft,
      compApplied,
      payrollDraft,
      payrollApplied,
      commissionDraft,
      commissionApplied,
    };
  } catch {
    const [compDraft, compApplied] = withJump(
      defaults.compDraft,
      defaults.compApplied,
      compJump,
    );
    const [payrollDraft, payrollApplied] = withJump(
      defaults.payrollDraft,
      defaults.payrollApplied,
      payrollJump,
    );
    const [commissionDraft, commissionApplied] = withJump(
      defaults.commissionDraft,
      defaults.commissionApplied,
      commissionJump,
    );
    return {
      ...defaults,
      activeTab: tabParam ?? defaults.activeTab,
      compDraft,
      compApplied,
      payrollDraft,
      payrollApplied,
      commissionDraft,
      commissionApplied,
    };
  }
}

export default function PaymentsPage() {
  const scopeKey = useFinanceScopeKey();
  return <PaymentsContent key={scopeKey} scopeKey={scopeKey} />;
}

function PaymentsContent({ scopeKey }: { scopeKey: string }) {
  const p = usePurchaseText();
  const f = useFinanceText();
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
  const [compDraft, setCompDraft] = useState<PaymentTabFilter>(
    initialState.compDraft,
  );
  const [compApplied, setCompApplied] = useState<PaymentTabFilter>(
    initialState.compApplied,
  );
  const [payrollDraft, setPayrollDraft] = useState<PaymentTabFilter>(
    initialState.payrollDraft,
  );
  const [payrollApplied, setPayrollApplied] = useState<PaymentTabFilter>(
    initialState.payrollApplied,
  );
  const [commissionDraft, setCommissionDraft] = useState<PaymentTabFilter>(
    initialState.commissionDraft,
  );
  const [commissionApplied, setCommissionApplied] = useState<PaymentTabFilter>(
    initialState.commissionApplied,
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
          compDraft,
          compApplied,
          payrollDraft,
          payrollApplied,
          commissionDraft,
          commissionApplied,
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
    compDraft,
    compApplied,
    payrollDraft,
    payrollApplied,
    commissionDraft,
    commissionApplied,
  ]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('tab') || params.has('keyword')) {
      history.replace('/finance-manager/payment-order');
    }
  }, []);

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
  const canReadPayrollSource =
    financeWriter &&
    canPaymentQuery &&
    hasPermission('finance-manager:sales-payroll:query');
  const canReadCommissionSource =
    financeWriter &&
    canPaymentQuery &&
    hasPermission('finance-manager:agent-payout:query');
  const canPersonnelPayment = financeWriter && canPaymentQuery;
  const canCompensationPayment = financeWriter && canPaymentQuery;
  const canProblemQuery = hasPermission(
    'sales-manager:sales-order-problem:query',
  );
  const canOrderQuery =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');

  // 付款汇总查询（统一付款单）
  const allQuery = useQuery({
    queryKey: ['payment-orders', 'ALL', scopeKey, allApplied],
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
    queryKey: ['payment-orders', 'EMPLOYEE', scopeKey, empApplied],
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
    queryKey: ['purchase-payables', scopeKey, supApplied],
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
    queryKey: ['payment-orders', 'stat', 'ALL', scopeKey],
    queryFn: () => statPaymentOrders({ tab: 'ALL' }),
    enabled: canPaymentList,
    retry: false,
  });
  const empStatQuery = useQuery({
    queryKey: ['payment-orders', 'stat', 'EMPLOYEE', scopeKey],
    queryFn: () => statPaymentOrders({ tab: 'EMPLOYEE' }),
    enabled: canPaymentList,
    retry: false,
  });
  const payableStatQuery = useQuery({
    queryKey: ['purchase-payables', 'stat', scopeKey],
    queryFn: () => statPurchasePayables(),
    enabled: canPayableQuery,
    retry: false,
  });

  const compQuery = useQuery({
    queryKey: ['payment-orders', 'COMPENSATION', scopeKey, compApplied],
    queryFn: () =>
      listPaymentOrders({
        tab: 'COMPENSATION',
        keyword: cleanInput(compApplied.keyword),
        payeeName: cleanInput(compApplied.payeeName),
        executionStatus: compApplied.executionStatus,
        pageNum: compApplied.page,
        pageSize: 15,
      }),
    enabled: canCompensationPayment,
    retry: false,
  });
  const compStatQuery = useQuery({
    queryKey: ['payment-orders', 'stat', 'COMPENSATION', scopeKey],
    queryFn: () => statPaymentOrders({ tab: 'COMPENSATION' }),
    enabled: canCompensationPayment,
    retry: false,
  });

  const payrollQuery = useQuery({
    queryKey: ['payment-orders', 'PAYROLL', scopeKey, payrollApplied],
    queryFn: () =>
      listPaymentOrders({
        tab: 'PAYROLL',
        keyword: cleanInput(payrollApplied.keyword),
        payeeName: cleanInput(payrollApplied.payeeName),
        executionStatus: payrollApplied.executionStatus,
        pageNum: payrollApplied.page,
        pageSize: 15,
      }),
    enabled: canPersonnelPayment,
    retry: false,
  });
  const commissionQuery = useQuery({
    queryKey: ['payment-orders', 'COMMISSION', scopeKey, commissionApplied],
    queryFn: () =>
      listPaymentOrders({
        tab: 'COMMISSION',
        keyword: cleanInput(commissionApplied.keyword),
        payeeName: cleanInput(commissionApplied.payeeName),
        executionStatus: commissionApplied.executionStatus,
        pageNum: commissionApplied.page,
        pageSize: 15,
      }),
    enabled: canPersonnelPayment,
    retry: false,
  });
  const payrollStatQuery = useQuery({
    queryKey: ['payment-orders', 'stat', 'PAYROLL', scopeKey],
    queryFn: () => statPaymentOrders({ tab: 'PAYROLL' }),
    enabled: canPersonnelPayment,
    retry: false,
  });
  const commissionStatQuery = useQuery({
    queryKey: ['payment-orders', 'stat', 'COMMISSION', scopeKey],
    queryFn: () => statPaymentOrders({ tab: 'COMMISSION' }),
    enabled: canPersonnelPayment,
    retry: false,
  });

  const payrollRows = uniquePaymentOrders(payrollQuery.data?.records ?? []);
  const commissionRows = uniquePaymentOrders(
    commissionQuery.data?.records ?? [],
  );
  const payrollSourceQueries = useQueries({
    queries: payrollRows.map((row) => ({
      queryKey: ['payment-order-source-payroll', scopeKey, row.sourceId],
      queryFn: () => getSalesPayroll(String(row.sourceId)),
      enabled: canReadPayrollSource && row.sourceId != null,
      retry: false,
      staleTime: 0,
    })),
  });
  const commissionSourceQueries = useQueries({
    queries: commissionRows.map((row) => ({
      queryKey: ['payment-order-source-commission', scopeKey, row.sourceId],
      queryFn: () => getAgentPayout(String(row.sourceId)),
      enabled: canReadCommissionSource && row.sourceId != null,
      retry: false,
      staleTime: 0,
    })),
  });
  const payrollDetailBySource = new Map<string, Finance.SalesPayroll>();
  const payrollFailedSources = new Set<string>();
  payrollRows.forEach((row, index) => {
    const result = payrollSourceQueries[index];
    const detail = result?.data;
    if (row.sourceId != null && detail)
      payrollDetailBySource.set(String(row.sourceId), detail);
    if (row.sourceId != null && result?.isError)
      payrollFailedSources.add(String(row.sourceId));
  });
  const commissionDetailBySource = new Map<string, Finance.AgentPayout>();
  const commissionFailedSources = new Set<string>();
  commissionRows.forEach((row, index) => {
    const result = commissionSourceQueries[index];
    const detail = result?.data;
    if (row.sourceId != null && detail)
      commissionDetailBySource.set(String(row.sourceId), detail);
    if (row.sourceId != null && result?.isError)
      commissionFailedSources.add(String(row.sourceId));
  });

  const onActionDone = () => {
    setExecPaymentId(undefined);
    setResolvePaymentId(undefined);
    setPickingSupplierPayments(undefined);
    refreshFinance(['account', 'ledger', 'purchase', 'problem']);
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
                            : row.sourceType === 'COMPENSATION'
                              ? 'bg-amber-500'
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
                          ) : row.sourceType === 'PAYROLL' ||
                            row.sourceType === 'COMMISSION' ? (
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
                        row.executionStatus !== 'PAID' &&
                        (toCents(row.remainingAmount) ?? 0n) > 0n && (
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

  const renderPersonnelTable = (
    tabKey: 'PAYROLL' | 'COMMISSION',
    query: typeof payrollQuery,
    draft: PaymentTabFilter,
    setDraft: (next: PaymentTabFilter) => void,
    applied: PaymentTabFilter,
    setApplied: (next: PaymentTabFilter) => void,
    canReadSource: boolean,
    detailBySource: Map<string, Finance.SalesPayroll | Finance.AgentPayout>,
    failedSources: Set<string>,
  ) => {
    const isPayroll = tabKey === 'PAYROLL';
    const rows = uniquePaymentOrders(query.data?.records ?? []);
    return (
      <div className={styles.quoteList}>
        <div className={styles.filters}>
          <Input
            className="w-[220px] max-w-full"
            allowClear
            aria-label={p('payFilterSourceKeyword')}
            placeholder={p('payFilterSourceKeyword')}
            value={draft.keyword}
            onChange={(event) =>
              setDraft({ ...draft, keyword: event.target.value })
            }
            onPressEnter={() => setApplied({ ...draft, page: 1 })}
          />
          <Input
            className="w-[150px] max-w-full"
            allowClear
            aria-label={p('payFilterPayee')}
            placeholder={p('payFilterPayee')}
            value={draft.payeeName}
            onChange={(event) =>
              setDraft({ ...draft, payeeName: event.target.value })
            }
            onPressEnter={() => setApplied({ ...draft, page: 1 })}
          />
          <Input
            className="w-[180px]"
            disabled
            aria-label={f('payoutMonth')}
            placeholder={p('payFilterMonthDisabled')}
            title={p('payFilterMonthDisabled')}
          />
          <Input
            className="w-[180px]"
            disabled
            aria-label={f('payoutFilterOrderNumber')}
            placeholder={p('payFilterOrderDisabled')}
            title={p('payFilterOrderDisabled')}
          />
          <Select
            className="w-[150px]"
            allowClear
            aria-label={p('payFilterStatus')}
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

        {!canPersonnelPayment ? (
          <div className="p-4">
            <Alert showIcon type="warning" title={p('noAccess')} />
          </div>
        ) : query.isPending ? (
          <QueryStatus pending />
        ) : query.error ? (
          <QueryStatus error={query.error} retry={() => void query.refetch()} />
        ) : !rows.length ? (
          <div className="grid justify-items-center gap-3 py-10">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={p(
                isPayroll ? 'payPayrollEmpty' : 'payCommissionEmpty',
              )}
            />
            {(isPayroll
              ? hasPermission('finance-manager:sales-payroll:query')
              : hasPermission('finance-manager:agent-payout:query')) && (
              <Button onClick={() => history.push(payoutListPath(tabKey))}>
                {p(isPayroll ? 'payGoPayroll' : 'payGoAgentPayout')}
              </Button>
            )}
          </div>
        ) : (
          <>
            <GridTable
              minimum={1500}
              alignRight={[6, 7, 8]}
              headers={[
                p('payColDoc'),
                p('paySourcePayout'),
                p('payColPeriod'),
                p('payColPayee'),
                p('payColReceiptAccount'),
                p(isPayroll ? 'payColPayrollSplit' : 'payColAgentCount'),
                p('payColLocked'),
                p('payColPaid'),
                p('payColRemaining'),
                p('payColProgress'),
                p('actions'),
              ]}
            >
              {rows.map((row) => {
                const detail =
                  row.sourceId != null
                    ? detailBySource.get(String(row.sourceId))
                    : undefined;
                const locked = toCents(row.amount) ?? 0n;
                const paid = toCents(row.netPaidAmount) ?? 0n;
                const percent =
                  locked > 0n
                    ? Math.min(100, Number((paid * 100n) / locked))
                    : 0;
                const sourceDetailLoading =
                  row.sourceId != null &&
                  canReadSource &&
                  detail == null &&
                  !failedSources.has(String(row.sourceId));
                return (
                  <tr key={String(row.id)}>
                    <td className={styles.listTitle}>
                      <Link to={`${paymentDetailPath(row.id)}?from=${tabKey}`}>
                        {row.paymentNumber}
                      </Link>
                      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            isPayroll ? 'bg-emerald-500' : 'bg-purple-500'
                          }`}
                        />
                        {p(paymentTypeLabelKey(row.sourceType))}
                      </span>
                    </td>
                    <td>
                      {row.sourceId != null && canReadSource ? (
                        <Link to={payoutDetailPath(tabKey, row.sourceId)}>
                          {row.sourceNumber || String(row.sourceId)}
                        </Link>
                      ) : (
                        row.sourceNumber || '—'
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {detail ? (
                        <>
                          <div>{businessMonthText(detail.payoutMonth)}</div>
                          <div className={styles.muted}>
                            {businessDateText(detail.plannedPaymentDate)}
                          </div>
                        </>
                      ) : (
                        <span className={styles.muted}>
                          {sourceDetailLoading ? '…' : '—'}
                        </span>
                      )}
                    </td>
                    <td>{row.payeeName}</td>
                    <td>
                      <div className="text-xs">{row.accountName || '—'}</div>
                      <div className={`${styles.muted} text-xs`}>
                        {row.bankName || '—'} ·{' '}
                        <span className="font-mono">
                          {row.accountNo || '—'}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      {isPayroll ? (
                        detail && 'baseSalary' in detail ? (
                          <div className="text-xs">
                            <div>
                              {f('payoutBaseSalaryShort')}{' '}
                              {cny(detail.baseSalary)}
                            </div>
                            <div className={styles.muted}>
                              {f('payoutCommissionShort')}{' '}
                              {cny(detail.commissionAmount)}
                            </div>
                          </div>
                        ) : (
                          <span
                            className={styles.muted}
                            title={
                              canReadPayrollSource
                                ? undefined
                                : p('payPayoutNoSourceDetail')
                            }
                          >
                            {sourceDetailLoading ? '…' : '—'}
                          </span>
                        )
                      ) : detail && 'items' in detail ? (
                        <span className="tabular-nums">
                          {detail.items?.length ?? 0}
                        </span>
                      ) : (
                        <span
                          className={styles.muted}
                          title={
                            canReadCommissionSource
                              ? undefined
                              : p('payPayoutNoSourceDetail')
                          }
                        >
                          {sourceDetailLoading ? '…' : '—'}
                        </span>
                      )}
                    </td>
                    <td className="quote-right">
                      <strong>{cny(row.amount)}</strong>
                    </td>
                    <td className="quote-right">{cny(row.netPaidAmount)}</td>
                    <td className="quote-right">{cny(row.remainingAmount)}</td>
                    <td>
                      <div className="grid gap-1">
                        <PaymentExecutionStatusTag
                          status={row.executionStatus}
                        />
                        <Progress
                          percent={percent}
                          size="small"
                          showInfo={false}
                        />
                      </div>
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
                {p('recordCount', { count: query.data?.total ?? rows.length })}
              </span>
              <Paginator
                page={applied.page}
                total={query.data?.total ?? rows.length}
                onChange={(nextPage) =>
                  setApplied({ ...applied, page: nextPage })
                }
              />
            </footer>
          </>
        )}
      </div>
    );
  };

  const renderCompensationTab = () => {
    const rows = uniquePaymentOrders(compQuery.data?.records ?? []);
    const hasFilter = Boolean(
      compApplied.keyword ||
        compApplied.payeeName ||
        compApplied.executionStatus,
    );
    return (
      <div className="grid gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="w-[220px] max-w-full"
            allowClear
            placeholder={p('compFilterPlaceholder')}
            value={compDraft.keyword}
            onChange={(e) =>
              setCompDraft({ ...compDraft, keyword: e.target.value })
            }
            onPressEnter={() => setCompApplied({ ...compDraft, page: 1 })}
          />
          <Input
            className="w-[170px] max-w-full"
            allowClear
            placeholder={p('payFilterPayee')}
            value={compDraft.payeeName}
            onChange={(e) =>
              setCompDraft({ ...compDraft, payeeName: e.target.value })
            }
            onPressEnter={() => setCompApplied({ ...compDraft, page: 1 })}
          />
          <Select
            className="w-[150px]"
            allowClear
            placeholder={p('payFilterStatus')}
            value={compDraft.executionStatus}
            options={[
              { value: 'PENDING', label: p('payPending') },
              { value: 'PARTIAL', label: p('payPartial') },
              { value: 'PAID', label: p('payPaid') },
              { value: 'UNKNOWN', label: p('payUnknown') },
              { value: 'PAUSED', label: p('payPaused') },
              { value: 'VOIDED', label: p('payVoided') },
            ]}
            onChange={(val) =>
              setCompDraft({ ...compDraft, executionStatus: val })
            }
          />
          <Button
            type="primary"
            onClick={() => setCompApplied({ ...compDraft, page: 1 })}
          >
            {p('query')}
          </Button>
          <Button
            onClick={() => {
              const empty = emptyPaymentFilter();
              setCompDraft(empty);
              setCompApplied(empty);
            }}
          >
            {p('reset')}
          </Button>
        </div>

        {!canCompensationPayment ? (
          <Alert showIcon type="warning" title={p('payPayoutNoPermission')} />
        ) : compQuery.isPending || compQuery.isError ? (
          <QueryStatus
            pending={compQuery.isPending}
            error={compQuery.error}
            retry={() => compQuery.refetch()}
          />
        ) : rows.length === 0 ? (
          <div className="p-8">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={p(hasFilter ? 'empty' : 'compTabEmpty')}
            >
              {hasFilter ? (
                <Button
                  onClick={() => {
                    const empty = emptyPaymentFilter();
                    setCompDraft(empty);
                    setCompApplied(empty);
                  }}
                >
                  {p('reset')}
                </Button>
              ) : canProblemQuery ? (
                <Button
                  type="primary"
                  onClick={() => history.push(problemPath)}
                >
                  {p('compGoProblemList')}
                </Button>
              ) : null}
            </Empty>
          </div>
        ) : (
          <>
            <GridTable
              minimum={1120}
              alignRight={[4, 5, 6]}
              headers={[
                p('payColDoc'),
                p('compColProblem'),
                p('compColOrder'),
                p('payColPayee'),
                p('payColLocked'),
                p('payColPaid'),
                p('payColRemaining'),
                p('payFilterStatus'),
                p('payPayoutChangeAction'),
              ]}
            >
              {rows.map((row) => (
                <tr key={String(row.id)}>
                  <td className={styles.listTitle}>
                    <Link
                      className="font-mono"
                      to={`${paymentDetailPath(row.id)}?from=COMPENSATION`}
                    >
                      {row.paymentNumber}
                    </Link>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ant-color-text-secondary)]">
                      <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
                      {p('payTabCompensation')}
                    </span>
                  </td>
                  <td className="font-mono text-xs">
                    {row.sourceId != null && canProblemQuery ? (
                      <Link to={problemDetailPath(row.sourceId)}>
                        {row.problemNumber ||
                          row.sourceNumber ||
                          String(row.sourceId)}
                      </Link>
                    ) : (
                      row.problemNumber || row.sourceNumber || '—'
                    )}
                  </td>
                  <td className="font-mono text-xs">
                    {row.orderId && canOrderQuery ? (
                      <Link to={orderDetailPath(row.orderId)}>
                        {row.orderNumber || String(row.orderId)}
                      </Link>
                    ) : (
                      row.orderNumber || '—'
                    )}
                  </td>
                  <td>
                    <div>{row.payeeName}</div>
                    {(row.accountName || row.bankName || row.accountNo) && (
                      <div className={`${styles.muted} font-mono text-xs`}>
                        {row.accountName || '—'} · {row.bankName || '—'} ·{' '}
                        {row.accountNo || '—'}
                      </div>
                    )}
                  </td>
                  <td className="quote-right tabular-nums">
                    <strong>{cny(row.amount)}</strong>
                  </td>
                  <td className="quote-right tabular-nums text-[var(--ant-color-success)]">
                    {cny(row.netPaidAmount)}
                  </td>
                  <td className="quote-right tabular-nums">
                    {cny(row.remainingAmount)}
                  </td>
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
                            `${paymentDetailPath(row.id)}?from=COMPENSATION`,
                          )
                        }
                      >
                        {p('detail')}
                      </Button>
                      {canExecutePay && row.hasUnknownTransaction && (
                        <Button
                          type="link"
                          size="small"
                          danger
                          onClick={() => setResolvePaymentId(row.id)}
                        >
                          {p('reimbActionResolveUnknown')}
                        </Button>
                      )}
                      {canExecutePay &&
                        !row.hasUnknownTransaction &&
                        row.executionStatus !== 'VOIDED' &&
                        row.executionStatus !== 'PAID' &&
                        (toCents(row.remainingAmount) ?? 0n) > 0n && (
                          <Tooltip
                            title={
                              !row.executable
                                ? row.blockReason || p('compPausedHint')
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
              ))}
            </GridTable>
            <footer className={styles.templatePager}>
              <span className={styles.muted}>
                {p('recordCount', {
                  count: compQuery.data?.total ?? rows.length,
                })}
              </span>
              <Paginator
                page={compApplied.page}
                total={compQuery.data?.total ?? rows.length}
                onChange={(nextPage) =>
                  setCompApplied({ ...compApplied, page: nextPage })
                }
              />
            </footer>
          </>
        )}
      </div>
    );
  };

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
  const compStat = compStatQuery.data;
  const payrollStat = payrollStatQuery.data;
  const commissionStat = commissionStatQuery.data;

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
                label: tabLabel(
                  p('payTabCompensation'),
                  compStat?.compensationExecutableCount,
                ),
                children: renderCompensationTab(),
              },
              {
                key: 'PAYROLL',
                label: tabLabel(
                  p('payTabPayroll'),
                  payrollStat?.payrollExecutableCount ??
                    payrollStat?.executableCount,
                ),
                children: renderPersonnelTable(
                  'PAYROLL',
                  payrollQuery,
                  payrollDraft,
                  setPayrollDraft,
                  payrollApplied,
                  setPayrollApplied,
                  canReadPayrollSource,
                  payrollDetailBySource,
                  payrollFailedSources,
                ),
              },
              {
                key: 'COMMISSION',
                label: tabLabel(
                  p('payTabCommission'),
                  commissionStat?.commissionExecutableCount ??
                    commissionStat?.executableCount,
                ),
                children: renderPersonnelTable(
                  'COMMISSION',
                  commissionQuery,
                  commissionDraft,
                  setCommissionDraft,
                  commissionApplied,
                  setCommissionApplied,
                  canReadCommissionSource,
                  commissionDetailBySource,
                  commissionFailedSources,
                ),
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
