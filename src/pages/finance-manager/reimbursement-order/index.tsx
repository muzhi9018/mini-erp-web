import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import { Button, Input, Modal, Select } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import UnknownResolveModal from '@/pages/finance-manager/payment-order/UnknownResolveModal';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  useFinanceScopeKey,
  useFinanceWriter,
} from '@/pages/finance-manager/role';
import { cny, createFinancePagination } from '@/pages/finance-manager/shared';
import { PurchaseOrderInvoiceModal } from '@/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal';
import {
  ActionCell,
  purchaseDetailPath,
  type RowActionItem,
  reimbursementDetailPath,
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
  const t = useI18n();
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
        label: t('purchase.detail', '详情'),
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
        label: t('purchase.reimbActionReview', '财务报销核对'),
        disabled: row.hasPendingChange,
        disabledReason: row.hasPendingChange
          ? t('purchase.payPaused', '采购变更暂停')
          : undefined,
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
        label: t('purchase.reimbActionSupplement', '补正垫付凭证'),
        disabled: row.hasPendingChange,
        disabledReason: row.hasPendingChange
          ? t('purchase.payPaused', '采购变更暂停')
          : undefined,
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
          label: t('purchase.reimbActionResolveUnknown', '核对原结果'),
          onClick: () => setResolveId(targetPaymentId),
        });
      }
      const payDisabledReason = row.hasUnknownPayment
        ? t('purchase.reimbResolveFirst', '结果待核对，请先核对原付款结果')
        : !row.executable
          ? row.hasPendingChange
            ? t('purchase.payPaused', '采购变更暂停')
            : row.executionStatus === 'PAID'
              ? t('purchase.payPaid', '已支付')
              : t('purchase.reimbPayBlocked', '暂不满足执行支付条件')
          : undefined;
      items.push({
        key: 'pay',
        label: t('purchase.reimbActionPay', '执行支付'),
        disabled: !canExecutePay || Boolean(payDisabledReason),
        disabledReason: !canExecutePay
          ? t('purchase.financeRoleRequired', '仅财务或管理员角色可执行此操作')
          : payDisabledReason,
        onClick: () => setPayId(targetPaymentId),
      });
    }

    if (canInvoice && canPurchaseQuery) {
      items.push({
        key: 'invoice',
        label: t('purchase.reimbActionInvoice', '补充 / 补正发票'),
        disabled: row.hasPendingChange,
        disabledReason: row.hasPendingChange
          ? t('purchase.payPaused', '采购变更暂停')
          : undefined,
        onClick: () => setInvoicePoId(row.purchaseOrderId ?? row.sourceId),
      });
    }

    return items;
  };
  const columns: ProColumns<Finance.ReimbursementOrder>[] = [
    {
      title: t('purchase.reimbColDoc', '报销单 / 采购'),
      dataIndex: 'reimbursementNumber',
      key: 'reimbursementNumber',
      className: styles.listTitle,
      render: (_, row) => (
        <>
          <Link to={reimbursementDetailPath(row.id)}>
            {row.reimbursementNumber}
          </Link>
          <span className={styles.muted}>
            {canPurchaseQuery ? (
              <Link
                to={purchaseDetailPath(row.purchaseOrderId ?? row.sourceId)}
              >
                {row.purchaseNumber || row.purchaseOrderId || row.sourceId}
              </Link>
            ) : (
              row.purchaseNumber || row.purchaseOrderId || row.sourceId || '—'
            )}
          </span>
        </>
      ),
    },
    {
      title: t('purchase.reimbColEmployee', '垫付员工'),
      dataIndex: 'employeeName',
      key: 'employeeName',
      render: (_, row) => row.employeeName || '—',
    },
    {
      title: t('purchase.reimbColAmount', '报销金额（CNY）'),
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, row) => <strong>{cny(row.amount)}</strong>,
    },
    {
      title: t('purchase.reimbColPaid', '已付（CNY）'),
      dataIndex: 'paidAmount',
      key: 'paidAmount',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, row) => cny(row.paidAmount),
    },
    {
      title: t('purchase.reimbColUnpaid', '未付（CNY）'),
      dataIndex: 'unpaidAmount',
      key: 'unpaidAmount',
      align: 'right',
      className: 'quote-right whitespace-nowrap',
      render: (_, row) => cny(row.unpaidAmount),
    },
    {
      title: t('purchase.status', '状态'),
      dataIndex: 'status',
      key: 'status',
      render: (_, row) => (
        <ReimbursementLifecycleTag
          status={row.status}
          executionStatus={row.executionStatus}
        />
      ),
    },
    {
      title: t('purchase.actions', '操作'),
      key: 'actions',
      valueType: 'option',
      render: (_, row) => <ActionCell actions={buildActions(row)} />,
    },
  ];

  return (
    <WorkspacePage
      title={t('purchase.reimbursementsTitle', '报销单')}
      subtitle={
        financeWriter
          ? t(
              'purchase.reimbursementsSubtitle',
              '处理采购报销核对与凭证补正，核对通过后自动生成员工付款单。',
            )
          : t(
              'purchase.reimbursementsSubtitleSelf',
              '查看本人采购报销、补正凭证及实际到账回执。',
            )
      }
    >
      <div className={styles.stack}>
        <div className={styles.stats}>
          {[
            {
              key: 'total',
              label: financeWriter
                ? t('purchase.reimbStatTotal', '报销金额（CNY）')
                : t('purchase.reimbStatTotalSelf', '本人报销金额（CNY）'),
              value: cny(statQuery.data?.totalAmount),
              hint: t(
                'purchase.reimbStatTotalHint',
                '来自已审批采购的实际垫付',
              ),
            },
            {
              key: 'paid',
              label: t('purchase.reimbStatPaid', '已实际报销（CNY）'),
              value: cny(statQuery.data?.reimbursedAmount),
              hint: t('purchase.reimbStatPaidHint', '按员工付款单实付回写'),
            },
            {
              key: 'pending',
              label: t('purchase.reimbStatPending', '待报销核对'),
              value: statQuery.data?.pendingCount ?? '—',
              hint: t(
                'purchase.reimbStatPendingHint',
                '核对垫付凭证、金额和员工',
              ),
            },
            {
              key: 'rejected',
              label: t('purchase.reimbStatRejected', '已驳回'),
              value: statQuery.data?.rejectedCount ?? '—',
              hint: t(
                'purchase.reimbStatRejectedHint',
                '补正凭证后回原核对节点',
              ),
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
          {t(
            'purchase.reimbHint',
            '当前仅支持采购报销。采购审批通过且有员工实际垫付时自动生成；不等收货或发票。核对通过后自动生成员工付款单，可在本页或付款管理“员工报销”／“付款汇总”点击“执行支付”；原报销单继续保留并同步回写实付。',
          )}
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
              <span>{t('purchase.reimbFilterKeyword', '采购 / 单据编号')}</span>
              <Input
                allowClear
                aria-label={t('purchase.reimbFilterKeyword', '采购 / 单据编号')}
                placeholder={t(
                  'purchase.reimbFilterKeywordPlaceholder',
                  '输入采购单号或报销单号',
                )}
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
              />
            </div>
            {canFilterEmployees && (
              <div className="erp-query-field">
                <span>{t('purchase.reimbFilterEmployee', '垫付员工')}</span>
                <Select
                  allowClear
                  showSearch={{
                    filterOption: false,
                    onSearch: setEmployeeSearch,
                  }}
                  aria-label={t('purchase.reimbFilterEmployee', '垫付员工')}
                  placeholder={t('purchase.reimbFilterEmployee', '垫付员工')}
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
                <span>{t('purchase.reimbFilterEmployee', '垫付员工')}</span>
                <Input
                  disabled
                  aria-label={t('purchase.reimbFilterEmployee', '垫付员工')}
                  value={currentUser?.realName || currentUser?.username || ''}
                  placeholder={t(
                    'purchase.reimbFilterEmployeeSelf',
                    '仅查看本人',
                  )}
                />
              </div>
            )}
            <div className="erp-query-field">
              <span>{t('purchase.reimbFilterStatus', '单据状态')}</span>
              <Select
                aria-label={t('purchase.reimbFilterStatus', '单据状态')}
                allowClear
                placeholder={t('purchase.reimbFilterStatusAll', '全部状态')}
                value={statusInput}
                options={[
                  {
                    value: 'PENDING',
                    label: t('purchase.reimbPending', '待报销核对'),
                  },
                  {
                    value: 'REJECTED',
                    label: t('purchase.reimbRejected', '已驳回'),
                  },
                  {
                    value: 'APPROVED',
                    label: t('purchase.reimbApproved', '已核对通过'),
                  },
                  {
                    value: 'VOIDED',
                    label: t('purchase.reimbVoided', '已作废'),
                  },
                ]}
                onChange={setStatusInput}
              />
            </div>
            <div className="erp-query-actions">
              <Button type="primary" htmlType="submit">
                {t('purchase.query', '查询')}
              </Button>
              <Button htmlType="button" onClick={handleReset}>
                {t('purchase.reset', '重置筛选')}
              </Button>
            </div>
          </form>

          {listQuery.data?.records.length ? (
            <ProTable<Finance.ReimbursementOrder>
              className={styles.protoProTable}
              rowKey="id"
              columns={columns}
              dataSource={listQuery.data.records}
              loading={listQuery.isFetching}
              search={false}
              options={false}
              toolBarRender={false}
              cardProps={false}
              dateFormatter="string"
              pagination={createFinancePagination({
                current: page,
                total: listQuery.data.total,
                t,
                onChange: setPage,
              })}
              scroll={{ x: 920 }}
            />
          ) : listQuery.data ? (
            <div className="grid justify-items-center gap-3 px-4 py-10 text-center">
              <p className={`${styles.muted} m-0`}>
                {applied.keyword || applied.status || applied.employeeId
                  ? t('purchase.reimbEmpty', '暂无符合条件的采购报销单')
                  : t('purchase.reimbEmptyNoData', '暂无报销单')}
              </p>
              {(applied.keyword || applied.status || applied.employeeId) && (
                <Button size="small" onClick={handleReset}>
                  {t('purchase.reset', '重置筛选')}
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
            title={t('purchase.reimbDetailTitle', '报销单详情')}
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
                {t('purchase.close', '关闭')}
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
            title={t('purchase.reimbActionInvoice', '补充 / 补正发票')}
            onCancel={() => setInvoicePoId(undefined)}
            footer={
              <Button onClick={() => setInvoicePoId(undefined)}>
                {t('purchase.close', '关闭')}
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
