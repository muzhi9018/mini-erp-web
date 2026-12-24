import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess } from '@umijs/max';
import { Tabs } from 'antd';
import { type ReactNode, useEffect, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import type { PurchaseTextKey } from '@/pages/purchase-manager/shared/ui';
import {
  listPaymentOrders,
  listPurchasePayables,
  statPaymentOrders,
  statPurchasePayables,
} from '@/services/finance/paymentOrder';
import { getAgentPayout, getSalesPayroll } from '@/services/finance/payouts';
import { cleanInput } from '@/utils/string';
import { CompensationTab } from './components/CompensationTab';
import { PaymentOrderSummary } from './components/PaymentOrderSummary';
import { PaymentOrderTable } from './components/PaymentOrderTable';
import {
  PersonnelPaymentsTab,
  type PersonnelSourceQuery,
} from './components/PersonnelPaymentsTab';
import { SupplierPayablesTab } from './components/SupplierPayablesTab';
import ExecutePaymentModal from './ExecutePaymentModal';
import {
  loadPageState,
  savePaymentPageState,
  type TabKey,
} from './paymentListState';
import {
  type PayableTabFilter,
  type PaymentTabFilter,
  uniquePaymentOrders,
  validSourceId,
} from './paymentOrderFilters';
import SelectSupplierPaymentModal from './SelectSupplierPaymentModal';
import UnknownResolveModal from './UnknownResolveModal';

export default function PaymentsPage() {
  const scopeKey = useFinanceScopeKey();
  return <PaymentsContent key={scopeKey} scopeKey={scopeKey} />;
}

function uniqueSources(rows: Finance.PaymentOrder[]) {
  const sources = new Set<string>();
  for (const row of rows) {
    const sourceId = validSourceId(row.sourceId);
    if (sourceId) sources.add(sourceId);
  }
  return [...sources];
}

function indexSourceQueries(
  sourceIds: string[],
  queries: PersonnelSourceQuery[],
) {
  const bySource = new Map<string, PersonnelSourceQuery>();
  sourceIds.forEach((sourceId, index) => {
    const query = queries[index];
    if (query) bySource.set(sourceId, query);
  });
  return bySource;
}

function PaymentsContent({ scopeKey }: { scopeKey: string }) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const refreshFinance = useFinanceRefresh();
  const client = useQueryClient();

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
    savePaymentPageState(scopeKey, {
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
    });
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
  const canGoPayroll = hasPermission('finance-manager:sales-payroll:query');
  const canGoAgentPayout = hasPermission('finance-manager:agent-payout:query');
  const paymentTablePermissions = {
    canPaymentList,
    canPaymentQuery,
    canExecutePay,
    canReimbQuery,
    canPurchaseQuery,
    canPayableQuery,
    canReadPayrollSource,
    canReadCommissionSource,
    canProblemQuery,
    canOrderQuery,
  };
  const personnelPermissions = {
    canPersonnelPayment,
    canReadPayrollSource,
    canReadCommissionSource,
    canGoPayroll,
    canGoAgentPayout,
    canExecutePay,
  };

  useEffect(() => {
    if (canReadPayrollSource) return;
    const queryKey = ['payment-order-source-payroll', scopeKey];
    void client.cancelQueries({ queryKey });
    client.removeQueries({ queryKey });
  }, [canReadPayrollSource, client, scopeKey]);

  useEffect(() => {
    if (canReadCommissionSource) return;
    const queryKey = ['payment-order-source-commission', scopeKey];
    void client.cancelQueries({ queryKey });
    client.removeQueries({ queryKey });
  }, [canReadCommissionSource, client, scopeKey]);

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
  const payrollSources = uniqueSources(payrollRows);
  const payrollSourceQueries = useQueries({
    queries: payrollSources.map((sourceId) => ({
      queryKey: ['payment-order-source-payroll', scopeKey, sourceId],
      queryFn: () => getSalesPayroll(String(sourceId)),
      enabled: activeTab === 'PAYROLL' && canReadPayrollSource,
      retry: false,
      staleTime: 30_000,
    })),
  });
  const commissionSources = uniqueSources(commissionRows);
  const commissionSourceQueries = useQueries({
    queries: commissionSources.map((sourceId) => ({
      queryKey: ['payment-order-source-commission', scopeKey, sourceId],
      queryFn: () => getAgentPayout(String(sourceId)),
      enabled: activeTab === 'COMMISSION' && canReadCommissionSource,
      retry: false,
      staleTime: 30_000,
    })),
  });
  const payrollSourceById: Map<string, PersonnelSourceQuery> =
    canReadPayrollSource
      ? indexSourceQueries(payrollSources, payrollSourceQueries)
      : new Map();
  const commissionSourceById: Map<string, PersonnelSourceQuery> =
    canReadCommissionSource
      ? indexSourceQueries(commissionSources, commissionSourceQueries)
      : new Map();

  const onActionDone = () => {
    setExecPaymentId(undefined);
    setResolvePaymentId(undefined);
    setPickingSupplierPayments(undefined);
    refreshFinance(['account', 'ledger', 'purchase', 'problem']);
  };

  const renderPaymentTable = (
    query: typeof allQuery,
    tabKey: 'ALL' | 'EMPLOYEE',
    draft: PaymentTabFilter,
    setDraft: (next: PaymentTabFilter) => void,
    applied: PaymentTabFilter,
    setApplied: (next: PaymentTabFilter) => void,
  ) => (
    <PaymentOrderTable
      query={query}
      tabKey={tabKey}
      draft={draft}
      applied={applied}
      onDraftChange={setDraft}
      onAppliedChange={setApplied}
      permissions={paymentTablePermissions}
      onExecute={setExecPaymentId}
      onResolve={setResolvePaymentId}
    />
  );

  const tabLabel = (text: string, count?: number) => (
    <span className="inline-flex items-center gap-1.5">
      <span>{text}</span>
      {count != null && count > 0 && (
        <span
          data-pay-badge
          role="status"
          aria-label={t('purchase.payTabBadgeAria', '待处理 {count} 笔', {
            count,
          })}
        >
          {count}
        </span>
      )}
    </span>
  );

  const withGroupHint = (hintKey: PurchaseTextKey, node: ReactNode) => (
    <>
      <div className={styles.groupHint}>
        {t(
          `purchase.${hintKey}`,
          (purchaseZh as Record<string, string>)[hintKey],
        )}
      </div>
      <section className={styles.panel}>{node}</section>
    </>
  );

  const allStat = allStatQuery.data;
  const empStat = empStatQuery.data;
  const payableStat = payableStatQuery.data;
  const compStat = compStatQuery.data;
  const payrollStat = payrollStatQuery.data;
  const commissionStat = commissionStatQuery.data;

  return (
    <WorkspacePage
      title={t('purchase.paymentsTitle', '付款管理')}
      subtitle={t(
        'purchase.paymentsSubtitle',
        '查看全部付款，按业务类型处理待付款项并核对实付记录。',
      )}
    >
      <div className={styles.stack}>
        {/* 顶部 4 张汇总指标卡（均读取后端统计结果） */}
        <PaymentOrderSummary
          payableStat={payableStat}
          allStat={allStat}
          canPayableQuery={canPayableQuery}
          canPaymentList={canPaymentList}
          compensationCount={
            compStat?.compensationExecutableCount ?? compStat?.executableCount
          }
        />

        {/* 固定 6 个同级独立页签（顺序严格固定，无数据仍保留显示） */}
        <Tabs
          className={styles.paymentTabs}
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as TabKey)}
          items={[
            {
              key: 'ALL',
              label: tabLabel(
                t('purchase.payTabAll', '付款汇总'),
                allStat?.executableCount,
              ),
              children: withGroupHint(
                'payGroupHintAll',
                renderPaymentTable(
                  allQuery,
                  'ALL',
                  allDraft,
                  setAllDraft,
                  allApplied,
                  setAllApplied,
                ),
              ),
            },
            {
              key: 'EMPLOYEE',
              label: tabLabel(
                t('purchase.payTabEmployee', '员工报销'),
                empStat?.employeeExecutableCount ?? empStat?.executableCount,
              ),
              children: withGroupHint(
                'payGroupHintEmployee',
                renderPaymentTable(
                  empQuery,
                  'EMPLOYEE',
                  empDraft,
                  setEmpDraft,
                  empApplied,
                  setEmpApplied,
                ),
              ),
            },
            {
              key: 'SUPPLIER',
              label: tabLabel(
                t('purchase.payTabSupplier', '采购货款'),
                payableStat?.openCount,
              ),
              children: withGroupHint(
                'payGroupHintSupplier',
                <SupplierPayablesTab
                  query={payableQuery}
                  draft={supDraft}
                  applied={supApplied}
                  onDraftChange={setSupDraft}
                  onAppliedChange={setSupApplied}
                  canPayableQuery={canPayableQuery}
                  canPurchaseQuery={canPurchaseQuery}
                  canExecutePay={canExecutePay}
                  onExecute={setExecPaymentId}
                  onPickPayments={setPickingSupplierPayments}
                  onResolve={setResolvePaymentId}
                />,
              ),
            },
            {
              key: 'COMPENSATION',
              label: tabLabel(
                t('purchase.payTabCompensation', '订单赔付'),
                compStat?.compensationExecutableCount,
              ),
              children: withGroupHint(
                'payGroupHintCompensation',
                <CompensationTab
                  query={compQuery}
                  draft={compDraft}
                  applied={compApplied}
                  onDraftChange={setCompDraft}
                  onAppliedChange={setCompApplied}
                  canCompensationPayment={canCompensationPayment}
                  canProblemQuery={canProblemQuery}
                  canOrderQuery={canOrderQuery}
                  canExecutePay={canExecutePay}
                  onExecute={setExecPaymentId}
                  onResolve={setResolvePaymentId}
                />,
              ),
            },
            {
              key: 'PAYROLL',
              label: tabLabel(
                t('purchase.payTabPayroll', '员工薪资'),
                payrollStat?.payrollExecutableCount ??
                  payrollStat?.executableCount,
              ),
              children: withGroupHint(
                'payGroupHintPayroll',
                <PersonnelPaymentsTab
                  tabKey="PAYROLL"
                  query={payrollQuery}
                  rows={payrollRows}
                  draft={payrollDraft}
                  applied={payrollApplied}
                  onDraftChange={setPayrollDraft}
                  onAppliedChange={setPayrollApplied}
                  sourceQueries={payrollSourceById}
                  permissions={personnelPermissions}
                  onExecute={setExecPaymentId}
                  onResolve={setResolvePaymentId}
                />,
              ),
            },
            {
              key: 'COMMISSION',
              label: tabLabel(
                t('purchase.payTabCommission', '代理佣金'),
                commissionStat?.commissionExecutableCount ??
                  commissionStat?.executableCount,
              ),
              children: withGroupHint(
                'payGroupHintCommission',
                <PersonnelPaymentsTab
                  tabKey="COMMISSION"
                  query={commissionQuery}
                  rows={commissionRows}
                  draft={commissionDraft}
                  applied={commissionApplied}
                  onDraftChange={setCommissionDraft}
                  onAppliedChange={setCommissionApplied}
                  sourceQueries={commissionSourceById}
                  permissions={personnelPermissions}
                  onExecute={setExecPaymentId}
                  onResolve={setResolvePaymentId}
                />,
              ),
            },
          ]}
        />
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
