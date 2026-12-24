import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import { Button, Input, Modal, Select } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import UnknownResolveModal from '@/pages/finance-manager/payment-order/UnknownResolveModal';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { cny } from '@/pages/finance-manager/shared';
import { PurchaseOrderInvoiceModal } from '@/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal';
import {
  ActionCell,
  purchaseDetailPath,
  type RowActionItem,
  reimbursementDetailPath,
  usePurchaseText,
} from '@/pages/purchase-manager/shared/ui';
import {
  getReimbursementOrder,
  listReimbursementOrders,
  statReimbursementOrders,
} from '@/services/finance/reimbursementOrder';
import { getPurchaseOrder } from '@/services/purchase/purchaseOrder';
import { findUsersByPage } from '@/services/user/user';
import { cleanInput } from '@/utils/string';
import { ReimbursementLifecycleTag } from './ReimbursementLifecycleTag';
import ReimbursementOrderReviewModal from './ReimbursementOrderReviewModal';
import ReimbursementOrderSupplementModal from './ReimbursementOrderSupplementModal';

type ReimbursementFilter = {
  keyword?: string;
  employeeId?: Finance.Id;
  employeeName?: string;
  status?: Finance.ReimbursementStatus;
};

type SavedReimbursementPageState = {
  keywordInput: string;
  employeeIdInput?: Finance.Id;
  employeeNameInput?: string;
  statusInput?: Finance.ReimbursementStatus;
  applied: ReimbursementFilter;
  page: number;
};

function loadReimbursementPageState(
  scopeKey: string,
): SavedReimbursementPageState {
  const defaults: SavedReimbursementPageState = {
    keywordInput: '',
    employeeIdInput: undefined,
    employeeNameInput: undefined,
    statusInput: undefined,
    applied: {},
    page: 1,
  };
  try {
    const raw = window.sessionStorage.getItem(`reimbursement-page:${scopeKey}`);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<SavedReimbursementPageState>;
    return {
      keywordInput: saved.keywordInput ?? defaults.keywordInput,
      employeeIdInput: saved.employeeIdInput,
      employeeNameInput: saved.employeeNameInput,
      statusInput: saved.statusInput,
      applied: saved.applied ?? defaults.applied,
      page: saved.page ?? defaults.page,
    };
  } catch {
    return defaults;
  }
}

export default function ReimbursementsPage() {
  const scopeKey = useFinanceScopeKey();
  return <ReimbursementsContent key={scopeKey} scopeKey={scopeKey} />;
}

function ReimbursementsContent({ scopeKey }: { scopeKey: string }) {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;
  const refreshFinance = useFinanceRefresh();

  const [pageState] = useState(() => loadReimbursementPageState(scopeKey));
  const [keywordInput, setKeywordInput] = useState(pageState.keywordInput);
  const [employeeIdInput, setEmployeeIdInput] = useState<string | undefined>(
    pageState.employeeIdInput,
  );
  const [employeeNameInput, setEmployeeNameInput] = useState<
    string | undefined
  >(pageState.employeeNameInput);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeSearchKeyword, setEmployeeSearchKeyword] = useState('');
  const [statusInput, setStatusInput] = useState<
    Finance.ReimbursementStatus | undefined
  >(pageState.statusInput);
  const [applied, setApplied] = useState<ReimbursementFilter>(
    pageState.applied,
  );
  const [page, setPage] = useState(pageState.page);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        `reimbursement-page:${scopeKey}`,
        JSON.stringify({
          keywordInput,
          employeeIdInput,
          employeeNameInput,
          statusInput,
          applied,
          page,
        } satisfies SavedReimbursementPageState),
      );
    } catch {
      // 会话存储不可用时仅保留当前页面内状态
    }
  }, [
    scopeKey,
    keywordInput,
    employeeIdInput,
    employeeNameInput,
    statusInput,
    applied,
    page,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setEmployeeSearchKeyword(employeeSearch.trim()),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [employeeSearch]);

  const [reviewId, setReviewId] = useState<Purchase.Id>();
  const [supplementId, setSupplementId] = useState<Purchase.Id>();
  const [payId, setPayId] = useState<Purchase.Id>();
  const [resolveId, setResolveId] = useState<Purchase.Id>();
  const [invoicePoId, setInvoicePoId] = useState<Purchase.Id>();
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const rememberTrigger = (row: Finance.ReimbursementOrder) => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && !active.closest('.ant-dropdown')) {
      restoreFocusRef.current = active;
      return;
    }
    // 从「更多」浮层打开时浮层项会卸载，关闭后回到行尾「更多」按钮。
    const rowElement = [...document.querySelectorAll('tbody tr')].find(
      (element) => element.textContent?.includes(row.reimbursementNumber),
    );
    restoreFocusRef.current =
      rowElement?.querySelector<HTMLElement>('button:last-of-type') ?? null;
  };

  const canReview =
    financeWriter &&
    hasPermission('finance-manager:reimbursement-order:review');
  const canSupplement = hasPermission(
    'finance-manager:reimbursement-order:supplement',
  );
  const canExecutePay =
    financeWriter && hasPermission('finance-manager:payment-order:execute');
  const canInvoice = hasPermission('purchase-manager:purchase-order:invoice');
  const canPurchaseQuery = hasPermission(
    'purchase-manager:purchase-order:query',
  );

  const canFilterEmployees = financeWriter;
  const employeeQuery = useQuery({
    queryKey: ['reimbursement-employee-options', employeeSearchKeyword],
    queryFn: async (): Promise<Common.Page<User.SysUser>> => {
      const base = { status: 1, pageNum: 1, pageSize: 15 };
      if (!employeeSearchKeyword) return findUsersByPage(base);
      const [byName, byUsername] = await Promise.all([
        findUsersByPage({ ...base, realName: employeeSearchKeyword }),
        findUsersByPage({ ...base, username: employeeSearchKeyword }),
      ]);
      const merged = new Map<string, User.SysUser>();
      for (const user of [...byName.records, ...byUsername.records]) {
        merged.set(String(user.id), user);
      }
      return { records: [...merged.values()], total: merged.size };
    },
    enabled: canFilterEmployees,
    retry: false,
  });
  const employeeOptions = [
    ...(employeeQuery.data?.records ?? []).map((user) => ({
      value: String(user.id),
      label: user.realName || user.username || String(user.id),
    })),
  ];
  if (
    employeeIdInput &&
    !employeeOptions.some((option) => option.value === String(employeeIdInput))
  ) {
    employeeOptions.unshift({
      value: String(employeeIdInput),
      label: employeeNameInput || String(employeeIdInput),
    });
  }

  const appliedQuery: Finance.ReimbursementOrderQuery = {
    keyword: applied.keyword,
    employeeId: canFilterEmployees ? applied.employeeId : undefined,
    status: applied.status,
  };
  const queryParams: Finance.ReimbursementOrderQuery = {
    ...appliedQuery,
    pageNum: page,
    pageSize: 15,
  };

  const listQuery = useQuery({
    queryKey: ['reimbursement-orders', queryParams],
    queryFn: () => listReimbursementOrders(queryParams),
    retry: false,
  });

  const statQuery = useQuery({
    queryKey: ['reimbursement-order-stat', appliedQuery],
    queryFn: () => statReimbursementOrders(appliedQuery),
    retry: false,
  });

  const detailForModalId = reviewId ?? supplementId;
  const modalDetailQuery = useQuery({
    queryKey: ['reimbursement-order-modal', detailForModalId],
    queryFn: () => getReimbursementOrder(detailForModalId ?? ''),
    enabled: Boolean(detailForModalId),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  const invoicePoQuery = useQuery({
    queryKey: ['purchase-order-for-reimb-invoice', invoicePoId],
    queryFn: () => getPurchaseOrder(invoicePoId ?? ''),
    enabled: Boolean(invoicePoId),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  const handleSearch = () => {
    setPage(1);
    setApplied({
      keyword: cleanInput(keywordInput),
      employeeId: canFilterEmployees
        ? cleanInput(employeeIdInput)
          ? employeeIdInput
          : undefined
        : undefined,
      employeeName: canFilterEmployees
        ? cleanInput(employeeIdInput)
          ? employeeNameInput
          : undefined
        : undefined,
      status: statusInput,
    });
  };

  const handleReset = () => {
    setKeywordInput('');
    setEmployeeIdInput(undefined);
    setEmployeeNameInput(undefined);
    setEmployeeSearch('');
    setEmployeeSearchKeyword('');
    setStatusInput(undefined);
    setPage(1);
    setApplied({});
  };

  const onActionDone = () => {
    setReviewId(undefined);
    setSupplementId(undefined);
    setPayId(undefined);
    setResolveId(undefined);
    setInvoicePoId(undefined);
    refreshFinance(['account', 'ledger', 'purchase']);
  };

  const buildActions = (row: Finance.ReimbursementOrder): RowActionItem[] => {
    const items: RowActionItem[] = [
      {
        key: 'detail',
        label: p('detail'),
        onClick: () => history.push(reimbursementDetailPath(row.id)),
      },
    ];
    if (row.status === 'VOIDED') return items;

    const isSelf =
      currentUser?.id != null &&
      String(row.employeeId) === String(currentUser.id);
    const allowSupplement = canSupplement && (financeWriter || isSelf);

    if (row.status === 'PENDING' && canReview) {
      items.push({
        key: 'review',
        label: p('reimbActionReview'),
        disabled: row.hasPendingChange,
        disabledReason: row.hasPendingChange ? p('payPaused') : undefined,
        onClick: () => {
          rememberTrigger(row);
          setReviewId(row.id);
        },
      });
    }
    if (
      (row.status === 'PENDING' || row.status === 'REJECTED') &&
      allowSupplement
    ) {
      items.push({
        key: 'supplement',
        label: p('reimbActionSupplement'),
        disabled: row.hasPendingChange,
        disabledReason: row.hasPendingChange ? p('payPaused') : undefined,
        onClick: () => {
          rememberTrigger(row);
          setSupplementId(row.id);
        },
      });
    }

    if (row.status === 'APPROVED' && row.paymentId && financeWriter) {
      const targetPaymentId = row.paymentId;
      if (row.hasUnknownPayment && canExecutePay) {
        items.push({
          key: 'resolve',
          label: p('reimbActionResolveUnknown'),
          onClick: () => setResolveId(targetPaymentId),
        });
      }
      const payDisabledReason = row.hasUnknownPayment
        ? p('reimbResolveFirst')
        : !row.executable
          ? row.hasPendingChange
            ? p('payPaused')
            : row.executionStatus === 'PAID'
              ? p('payPaid')
              : p('reimbPayBlocked')
          : undefined;
      items.push({
        key: 'pay',
        label: p('reimbActionPay'),
        disabled: !canExecutePay || Boolean(payDisabledReason),
        disabledReason: !canExecutePay
          ? p('financeRoleRequired')
          : payDisabledReason,
        onClick: () => setPayId(targetPaymentId),
      });
    }

    if (canInvoice && canPurchaseQuery) {
      items.push({
        key: 'invoice',
        label: p('reimbActionInvoice'),
        disabled: row.hasPendingChange,
        disabledReason: row.hasPendingChange ? p('payPaused') : undefined,
        onClick: () => setInvoicePoId(row.purchaseOrderId ?? row.sourceId),
      });
    }

    return items;
  };

  return (
    <WorkspacePage
      title={p('reimbursementsTitle')}
      subtitle={
        financeWriter
          ? p('reimbursementsSubtitle')
          : p('reimbursementsSubtitleSelf')
      }
    >
      <div className={styles.stack}>
        <div className={styles.stats}>
          {[
            {
              key: 'total',
              label: financeWriter
                ? p('reimbStatTotal')
                : p('reimbStatTotalSelf'),
              value: cny(statQuery.data?.totalAmount),
              hint: p('reimbStatTotalHint'),
            },
            {
              key: 'paid',
              label: p('reimbStatPaid'),
              value: cny(statQuery.data?.reimbursedAmount),
              hint: p('reimbStatPaidHint'),
            },
            {
              key: 'pending',
              label: p('reimbStatPending'),
              value: statQuery.data?.pendingCount ?? '—',
              hint: p('reimbStatPendingHint'),
            },
            {
              key: 'rejected',
              label: p('reimbStatRejected'),
              value: statQuery.data?.rejectedCount ?? '—',
              hint: p('reimbStatRejectedHint'),
            },
          ].map((item) => (
            <div key={item.key} className={styles.stat}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.hint}</small>
            </div>
          ))}
        </div>

        <div className={`${styles.groupHint} !mb-0`} role="note">
          {p('reimbHint')}
        </div>

        <section
          className={`${styles.panel} ${styles.listRows} ${styles.reimbRows}`}
        >
          <form
            className={styles.queryFilters}
            onSubmit={(event) => {
              event.preventDefault();
              handleSearch();
            }}
          >
            <div className="erp-query-field">
              <span>{p('reimbFilterKeyword')}</span>
              <Input
                allowClear
                aria-label={p('reimbFilterKeyword')}
                placeholder={p('reimbFilterKeywordPlaceholder')}
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
              />
            </div>
            {canFilterEmployees && (
              <div className="erp-query-field">
                <span>{p('reimbFilterEmployee')}</span>
                <Select
                  allowClear
                  showSearch={{
                    filterOption: false,
                    onSearch: setEmployeeSearch,
                  }}
                  aria-label={p('reimbFilterEmployee')}
                  placeholder={p('reimbFilterEmployee')}
                  value={employeeIdInput}
                  loading={employeeQuery.isFetching}
                  options={employeeOptions}
                  onChange={(value, option) => {
                    setEmployeeIdInput(value ? String(value) : undefined);
                    const selected = Array.isArray(option) ? option[0] : option;
                    setEmployeeNameInput(
                      value
                        ? String(selected?.label ?? employeeNameInput ?? value)
                        : undefined,
                    );
                  }}
                />
              </div>
            )}
            {!canFilterEmployees && (
              <div className="erp-query-field">
                <span>{p('reimbFilterEmployee')}</span>
                <Input
                  disabled
                  aria-label={p('reimbFilterEmployee')}
                  value={currentUser?.realName || currentUser?.username || ''}
                  placeholder={p('reimbFilterEmployeeSelf')}
                />
              </div>
            )}
            <div className="erp-query-field">
              <span>{p('reimbFilterStatus')}</span>
              <Select
                aria-label={p('reimbFilterStatus')}
                allowClear
                placeholder={p('reimbFilterStatusAll')}
                value={statusInput}
                options={[
                  { value: 'PENDING', label: p('reimbPending') },
                  { value: 'REJECTED', label: p('reimbRejected') },
                  { value: 'APPROVED', label: p('reimbApproved') },
                  { value: 'VOIDED', label: p('reimbVoided') },
                ]}
                onChange={setStatusInput}
              />
            </div>
            <div className="erp-query-actions">
              <Button type="primary" htmlType="submit">
                {p('query')}
              </Button>
              <Button htmlType="button" onClick={handleReset}>
                {p('reset')}
              </Button>
            </div>
          </form>

          {listQuery.data?.records.length ? (
            <>
              <GridTable
                minimum={920}
                alignRight={[2, 3, 4]}
                headers={[
                  p('reimbColDoc'),
                  p('reimbColEmployee'),
                  p('reimbColAmount'),
                  p('reimbColPaid'),
                  p('reimbColUnpaid'),
                  p('status'),
                  p('actions'),
                ]}
              >
                {listQuery.data.records.map((row) => (
                  <tr key={String(row.id)}>
                    <td className={styles.listTitle}>
                      <Link to={reimbursementDetailPath(row.id)}>
                        {row.reimbursementNumber}
                      </Link>
                      <span className={styles.muted}>
                        {canPurchaseQuery ? (
                          <Link
                            to={purchaseDetailPath(
                              row.purchaseOrderId ?? row.sourceId,
                            )}
                          >
                            {row.purchaseNumber ||
                              row.purchaseOrderId ||
                              row.sourceId}
                          </Link>
                        ) : (
                          row.purchaseNumber ||
                          row.purchaseOrderId ||
                          row.sourceId ||
                          '—'
                        )}
                      </span>
                    </td>
                    <td>{row.employeeName || '—'}</td>
                    <td className="quote-right">
                      <strong>{cny(row.amount)}</strong>
                    </td>
                    <td className="quote-right">{cny(row.paidAmount)}</td>
                    <td className="quote-right">{cny(row.unpaidAmount)}</td>
                    <td>
                      <ReimbursementLifecycleTag
                        status={row.status}
                        executionStatus={row.executionStatus}
                      />
                    </td>
                    <td>
                      <ActionCell actions={buildActions(row)} />
                    </td>
                  </tr>
                ))}
              </GridTable>
              <footer className={styles.listPager}>
                <span className={styles.muted}>
                  {p('recordCount', { count: listQuery.data.total })}
                </span>
                <Paginator
                  page={page}
                  total={listQuery.data.total}
                  onChange={setPage}
                />
              </footer>
            </>
          ) : listQuery.data ? (
            <div className="grid justify-items-center gap-3 px-4 py-10 text-center">
              <p className={`${styles.muted} m-0`}>
                {applied.keyword || applied.status || applied.employeeId
                  ? p('reimbEmpty')
                  : p('reimbEmptyNoData')}
              </p>
              {(applied.keyword || applied.status || applied.employeeId) && (
                <Button size="small" onClick={handleReset}>
                  {p('reset')}
                </Button>
              )}
            </div>
          ) : (
            <QueryStatus
              pending={listQuery.isPending}
              error={listQuery.error}
              retry={() => listQuery.refetch()}
            />
          )}
        </section>
      </div>

      {detailForModalId &&
        (modalDetailQuery.isPending ||
        modalDetailQuery.error ||
        !modalDetailQuery.data ? (
          <Modal
            open
            title={p('reimbDetailTitle')}
            onCancel={() => {
              setReviewId(undefined);
              setSupplementId(undefined);
            }}
            footer={
              <Button
                onClick={() => {
                  setReviewId(undefined);
                  setSupplementId(undefined);
                }}
              >
                {p('close')}
              </Button>
            }
          >
            <QueryStatus
              pending={modalDetailQuery.isPending}
              error={modalDetailQuery.error}
              retry={() => modalDetailQuery.refetch()}
            />
          </Modal>
        ) : reviewId ? (
          <ReimbursementOrderReviewModal
            reimbursement={modalDetailQuery.data}
            onCancel={() => setReviewId(undefined)}
            onSaved={onActionDone}
            restoreFocusTrigger={restoreFocusRef.current}
          />
        ) : (
          <ReimbursementOrderSupplementModal
            reimbursement={modalDetailQuery.data}
            onCancel={() => setSupplementId(undefined)}
            onSaved={onActionDone}
            restoreFocusTrigger={restoreFocusRef.current}
          />
        ))}

      {payId && (
        <ExecutePaymentModal
          paymentId={payId}
          onCancel={() => setPayId(undefined)}
          onSaved={onActionDone}
        />
      )}

      {resolveId && (
        <UnknownResolveModal
          paymentId={resolveId}
          onCancel={() => setResolveId(undefined)}
          onSaved={onActionDone}
        />
      )}

      {invoicePoId &&
        (invoicePoQuery.isPending ||
        invoicePoQuery.error ||
        !invoicePoQuery.data ? (
          <Modal
            open
            title={p('reimbActionInvoice')}
            onCancel={() => setInvoicePoId(undefined)}
            footer={
              <Button onClick={() => setInvoicePoId(undefined)}>
                {p('close')}
              </Button>
            }
          >
            <QueryStatus
              pending={invoicePoQuery.isPending}
              error={invoicePoQuery.error}
              retry={() => invoicePoQuery.refetch()}
            />
          </Modal>
        ) : (
          <PurchaseOrderInvoiceModal
            order={invoicePoQuery.data}
            onCancel={() => setInvoicePoId(undefined)}
            onSaved={onActionDone}
          />
        ))}
    </WorkspacePage>
  );
}
