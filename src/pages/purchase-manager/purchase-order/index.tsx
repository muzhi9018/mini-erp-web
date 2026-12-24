import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import { App, Button, Form, Input, Modal, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import purchaseZh from '@/locales/zh-CN/purchase';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceWriter } from '@/pages/finance-manager/role';
import { cny, isVersionConflict } from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { statReimbursementOrders } from '@/services/finance/reimbursementOrder';
import {
  getPurchaseOrder,
  listPurchaseOrders,
  updateExternalNumber,
} from '@/services/purchase/purchaseOrder';
import { errorMessage } from '@/utils/error';
import { cleanInput } from '@/utils/string';
import {
  canMaintainPurchase,
  computeCancelBlockers,
  detectAdvanceMode,
} from '../shared/model';
import {
  ActionCell,
  PurchaseBusinessTag,
  purchaseDetailPath,
  type RowActionItem,
} from '../shared/ui';
import CancelPurchaseOrderModal, {
  cancelBlockerTextKey,
} from './CancelPurchaseOrderModal';
import PurchaseOrderFormModal from './PurchaseOrderFormModal';
import { PurchaseOrderInvoiceModal } from './PurchaseOrderInvoiceModal';
import PurchaseOrderReceiptModal from './PurchaseOrderReceiptModal';
import PurchaseOrderReviewModal from './PurchaseOrderReviewModal';
import UnlinkOrderModal from './UnlinkOrderModal';

type RowModalAction =
  | 'edit'
  | 'review'
  | 'change'
  | 'receipt'
  | 'invoice'
  | 'cancel'
  | 'unlink';

type PurchaseFilterForm = {
  purchaseNumber?: string;
  externalNumber?: string;
  orderNumber?: string;
  supplierName?: string;
};

type PurchaseListSnapshot = {
  applied: PurchaseFilterForm;
  page: number;
  scrollTop: number;
};

const listSnapshots = new Map<string, PurchaseListSnapshot>();

export default function PurchaseListPage() {
  const scopeKey = useUserScopeKey();
  return <PurchaseListContent key={scopeKey} scopeKey={scopeKey} />;
}

function PurchaseListContent({ scopeKey }: { scopeKey: string }) {
  const t = useI18n();
  const [filterForm] = Form.useForm<PurchaseFilterForm>();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;
  const { message } = App.useApp();
  const client = useQueryClient();
  const refreshFinance = useFinanceRefresh();

  const initialSnap = listSnapshots.get(scopeKey);
  const [applied, setApplied] = useState<PurchaseFilterForm>(
    () => initialSnap?.applied ?? {},
  );
  const [page, setPage] = useState(() => initialSnap?.page ?? 1);
  const scrollRestoredRef = useRef(false);

  const [creating, setCreating] = useState(false);
  const [activeAction, setActiveAction] = useState<{
    id: Purchase.Id;
    type: RowModalAction;
  }>();

  // 行内第三方采购单号编辑态
  const [editingExtId, setEditingExtId] = useState<Purchase.Id>();
  const [editingExtVal, setEditingExtVal] = useState('');
  const extTriggerRefs = useRef(new Map<string, HTMLElement>());
  const pendingExtFocusRef = useRef<string | undefined>(undefined);

  const canCreate = hasPermission('purchase-manager:purchase-order:create');
  const canUpdate = hasPermission('purchase-manager:purchase-order:update');
  const canReview =
    financeWriter && hasPermission('purchase-manager:purchase-order:review');
  const canChange = hasPermission('purchase-manager:purchase-order:change');
  const canReceipt = hasPermission('purchase-manager:purchase-order:receipt');
  const canInvoice = hasPermission('purchase-manager:purchase-order:invoice');
  const canCancel = hasPermission('purchase-manager:purchase-order:cancel');
  const canReimbQuery = hasPermission(
    'finance-manager:reimbursement-order:query',
  );
  const canOrderQuery =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');

  useEffect(() => {
    filterForm.setFieldsValue(applied);
  }, [applied, filterForm]);

  const queryParams: Purchase.PurchaseOrderQuery = {
    keyword: applied.purchaseNumber || applied.externalNumber,
    purchaseNumber: applied.purchaseNumber,
    externalNumber: applied.externalNumber,
    orderNumber: applied.orderNumber,
    supplierName: applied.supplierName,
    includeCancelled: true,
    pageNum: page,
    pageSize: 15,
  };

  const listQuery = useQuery({
    queryKey: ['purchase-orders', scopeKey, queryParams],
    queryFn: () => listPurchaseOrders(queryParams),
    retry: false,
  });

  // 顶部 4 张统计卡（按当前可见范围真实查询，不伪造数据；待收货含验收异常）
  const statAllQuery = useQuery({
    queryKey: ['purchase-order-counts', scopeKey, 'all'],
    queryFn: () =>
      listPurchaseOrders({ includeCancelled: true, pageNum: 1, pageSize: 1 }),
    retry: false,
  });
  const statPendingQuery = useQuery({
    queryKey: ['purchase-order-counts', scopeKey, 'pending'],
    queryFn: () =>
      listPurchaseOrders({
        revisionStatus: 'PENDING',
        includeCancelled: false,
        pageNum: 1,
        pageSize: 1,
      }),
    retry: false,
  });
  const statReceiptPendingQuery = useQuery({
    queryKey: ['purchase-order-counts', scopeKey, 'receipt-pending'],
    queryFn: () =>
      listPurchaseOrders({
        revisionStatus: 'APPROVED',
        receiptStatus: 'PENDING',
        includeCancelled: false,
        pageNum: 1,
        pageSize: 1,
      }),
    retry: false,
  });
  const statReceiptExceptionQuery = useQuery({
    queryKey: ['purchase-order-counts', scopeKey, 'receipt-exception'],
    queryFn: () =>
      listPurchaseOrders({
        revisionStatus: 'APPROVED',
        receiptStatus: 'EXCEPTION',
        includeCancelled: false,
        pageNum: 1,
        pageSize: 1,
      }),
    retry: false,
  });
  const statReimbQuery = useQuery({
    queryKey: ['reimbursement-order-stat', scopeKey, 'list-card'],
    queryFn: () => statReimbursementOrders({}),
    enabled: canReimbQuery,
    retry: false,
  });

  const pendingReceiptTotal =
    statReceiptPendingQuery.data != null &&
    statReceiptExceptionQuery.data != null
      ? statReceiptPendingQuery.data.total +
        statReceiptExceptionQuery.data.total
      : '—';

  // 列表返回保态：进入详情/关联订单前保存筛选、页码与滚动位置，按用户作用域隔离。
  const saveSnapshot = () => {
    const scroller =
      document.querySelector<HTMLElement>('.ant-pro-layout-content') ||
      document.documentElement;
    listSnapshots.set(scopeKey, {
      applied,
      page,
      scrollTop: scroller.scrollTop || window.scrollY || 0,
    });
  };

  useEffect(() => {
    if (scrollRestoredRef.current || !listQuery.data) return;
    scrollRestoredRef.current = true;
    const targetTop = initialSnap?.scrollTop ?? 0;
    if (targetTop > 0) {
      requestAnimationFrame(() => {
        const scroller = document.querySelector<HTMLElement>(
          '.ant-pro-layout-content',
        );
        if (scroller && scroller.scrollHeight > scroller.clientHeight) {
          scroller.scrollTop = targetTop;
        } else {
          window.scrollTo(0, targetTop);
        }
      });
    }
  }, [initialSnap?.scrollTop, listQuery.data]);

  // 末页唯一记录变化后自动回退到有效页。
  useEffect(() => {
    const data = listQuery.data;
    if (data && page > 1 && data.records.length === 0 && data.total > 0) {
      setPage(Math.max(1, Math.ceil(data.total / 15)));
    }
  }, [listQuery.data, page]);

  const actionDetailQuery = useQuery({
    queryKey: ['purchase-order-modal-detail', activeAction?.id],
    queryFn: () => getPurchaseOrder(activeAction?.id ?? ''),
    enabled: Boolean(activeAction?.id),
    retry: false,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  const extMutation = useMutation({
    mutationFn: (payload: {
      id: Purchase.Id;
      version: number;
      externalNumber: string | null;
    }) => updateExternalNumber(payload),
    onSuccess: (_updated, payload) => {
      message.success(
        t('purchase.externalNumberSaved', '第三方采购单号已更新'),
      );
      pendingExtFocusRef.current = String(payload.id);
      setEditingExtId(undefined);
      client.invalidateQueries({ queryKey: ['purchase-orders'] });
    },
    onError: (cause) => {
      message.error(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
      );
      client.invalidateQueries({ queryKey: ['purchase-orders'] });
    },
  });

  const handleSearch = (values: PurchaseFilterForm) => {
    setPage(1);
    setApplied({
      purchaseNumber: cleanInput(values.purchaseNumber),
      externalNumber: cleanInput(values.externalNumber),
      orderNumber: cleanInput(values.orderNumber),
      supplierName: cleanInput(values.supplierName),
    });
  };

  useEffect(() => {
    if (editingExtId != null) return;
    const targetId = pendingExtFocusRef.current;
    if (targetId == null) return;
    pendingExtFocusRef.current = undefined;
    extTriggerRefs.current.get(targetId)?.focus();
  }, [editingExtId, listQuery.data]);

  const handleReset = () => {
    setPage(1);
    setApplied({});
    listSnapshots.delete(scopeKey);
  };

  const onActionDone = () => {
    setActiveAction(undefined);
    setCreating(false);
    refreshFinance(['purchase']);
  };

  const renderOrderSubtext = (row: Purchase.PurchaseOrder) => {
    if (row.orderId && row.orderNumber) {
      return (
        <div className="flex flex-wrap items-center gap-1 text-xs text-[var(--ant-color-text-secondary)]">
          {canOrderQuery ? (
            <Link
              to={`${orderDetailPath(row.orderId)}?tab=purchases`}
              className="font-mono text-[var(--ant-color-text-secondary)] hover:text-[var(--ant-color-primary)]"
              onClick={saveSnapshot}
            >
              {row.orderNumber}
            </Link>
          ) : (
            <span className="font-mono">{row.orderNumber}</span>
          )}
          {row.orderStatus === 'CANCELLED' && (
            <Tag color="red" className="!m-0 !text-[11px]">
              {t('purchase.sourceOrderCancelledTag', '原订单已取消')}
            </Tag>
          )}
        </div>
      );
    }
    return (
      <div className={styles.muted}>
        {t('purchase.independentPurchase', '无关联订单 · 公司内部支出')}
      </div>
    );
  };

  const hasActiveFilters = Boolean(
    applied.purchaseNumber ||
      applied.externalNumber ||
      applied.orderNumber ||
      applied.supplierName,
  );

  const buildRowActions = (row: Purchase.PurchaseOrder): RowActionItem[] => {
    const rev = row.currentRevision;
    const revStatus = rev?.status;
    const maintainable = canMaintainPurchase(row, currentUser);
    const items: RowActionItem[] = [
      {
        key: 'detail',
        label: t('purchase.detail', '详情'),
        onClick: () => {
          saveSnapshot();
          history.push(purchaseDetailPath(row.id));
        },
      },
    ];

    if (row.cancelled) return items;

    // 1. 待审批 / 变更待审批（财务/管理员主操作）
    if (canReview && (row.hasPendingChange || revStatus === 'PENDING')) {
      items.push({
        key: 'review',
        label: row.hasPendingChange
          ? t('purchase.reviewChange', '审批变更')
          : t('purchase.reviewPurchase', '业务审批'),
        onClick: () => setActiveAction({ id: row.id, type: 'review' }),
      });
    }

    // 2. 草稿 / 驳回（维护权编辑）
    if (
      maintainable &&
      canUpdate &&
      (revStatus === 'DRAFT' || revStatus === 'REJECTED')
    ) {
      items.push({
        key: 'edit',
        label: t('purchase.editPurchase', '编辑采购单'),
        onClick: () => setActiveAction({ id: row.id, type: 'edit' }),
      });
    }

    // 3. 原订单已取消且未解除关联
    if (
      maintainable &&
      canUpdate &&
      row.orderId &&
      row.orderStatus === 'CANCELLED'
    ) {
      items.push({
        key: 'unlink',
        label: t('purchase.unlinkOrder', '解除订单关联'),
        onClick: () => setActiveAction({ id: row.id, type: 'unlink' }),
      });
    }

    // 4. 已审批通过且无待审变更：履约主操作优先
    if (
      revStatus === 'APPROVED' &&
      !row.hasPendingChange &&
      row.orderStatus !== 'COMPLETED'
    ) {
      const receiptNotAccepted = row.receiptStatus !== 'ACCEPTED';
      if (maintainable && canReceipt && receiptNotAccepted) {
        items.push({
          key: 'receipt',
          label:
            row.receiptStatus === 'EXCEPTION'
              ? t('purchase.updateReceipt', '更新收货验收')
              : t('purchase.recordReceipt', '登记收货验收'),
          onClick: () => setActiveAction({ id: row.id, type: 'receipt' }),
        });
      }
      if (maintainable && canInvoice && row.invoiceStatus !== 'MATCHED') {
        items.push({
          key: 'invoice',
          label:
            row.invoiceStatus && row.invoiceStatus !== 'MISSING'
              ? t('purchase.updateInvoice', '补正发票')
              : t('purchase.registerInvoice', '登记发票'),
          onClick: () => setActiveAction({ id: row.id, type: 'invoice' }),
        });
      }
      if (maintainable && canReceipt && !receiptNotAccepted) {
        items.push({
          key: 'receipt-update',
          label: t('purchase.updateReceipt', '更新收货验收'),
          onClick: () => setActiveAction({ id: row.id, type: 'receipt' }),
        });
      }
      if (maintainable && canInvoice && row.invoiceStatus === 'MATCHED') {
        items.push({
          key: 'invoice-update',
          label: t('purchase.updateInvoice', '补正发票'),
          onClick: () => setActiveAction({ id: row.id, type: 'invoice' }),
        });
      }
      if (maintainable && canChange) {
        items.push({
          key: 'change',
          label: t('purchase.changePurchase', '发起采购变更'),
          disabled: row.hasUnknownPayment,
          disabledReason: row.hasUnknownPayment
            ? t(
                'purchase.unknownBlockPayHint',
                '存在结果待核对交易，禁止重复支付，请先点击「核对原结果」',
              )
            : undefined,
          onClick: () => setActiveAction({ id: row.id, type: 'change' }),
        });
      }
    }

    // 5. 取消采购（危险操作，命中阻断时禁用并展示原因）
    if (maintainable && canCancel) {
      const blockers = computeCancelBlockers(row);
      items.push({
        key: 'cancel',
        label: t('purchase.cancelPurchase', '取消采购'),
        danger: true,
        disabled: blockers.length > 0,
        disabledReason:
          blockers.length > 0
            ? blockers
                .map((code) =>
                  t(
                    `purchase.${cancelBlockerTextKey(code)}`,
                    (purchaseZh as Record<string, string>)[
                      cancelBlockerTextKey(code)
                    ],
                  ),
                )
                .join('；')
            : undefined,
        onClick: () => setActiveAction({ id: row.id, type: 'cancel' }),
      });
    }

    return items;
  };

  return (
    <WorkspacePage
      title={t('purchase.purchasesTitle', '采购单')}
      subtitle={t(
        'purchase.purchasesSubtitle',
        '业务审批只在采购单完成；审批后锁定拆分，付款由下游自动生成。',
      )}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setCreating(true)}
          >
            {t('purchase.newPurchase', '新建采购单')}
          </Button>
        )
      }
    >
      <div className={styles.stack}>
        <div className={styles.stats}>
          {[
            {
              key: 'total',
              label: t('purchase.statTotalPurchases', '全部采购单'),
              value: statAllQuery.data?.total ?? '—',
              hint: 'list.purchase.totalHint',
            },
            {
              key: 'review',
              label: t('purchase.statPendingReview', '待业务审批'),
              value: statPendingQuery.data?.total ?? '—',
              hint: 'list.purchase.reviewHint',
            },
            {
              key: 'receipt',
              label: t('purchase.statPendingReceipt', '待收货验收'),
              value: pendingReceiptTotal,
              hint: 'list.purchase.receiptHint',
            },
            {
              key: 'reimburse',
              label: t('purchase.statPendingReimbursement', '待报销核对'),
              value: canReimbQuery
                ? (statReimbQuery.data?.pendingCount ?? '—')
                : '—',
              hint: 'list.purchase.reimburseHint',
            },
          ].map((item) => (
            <div key={item.key} className={styles.stat}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{t(item.hint, item.hint)}</small>
            </div>
          ))}
        </div>

        <section
          className={`${styles.panel} ${styles.listRows} ${styles.protoTableRows}`}
        >
          <Form<PurchaseFilterForm>
            form={filterForm}
            layout="vertical"
            className={`${styles.queryFilters} [&_.ant-form-item]:!min-w-[160px] [&_.ant-form-item]:!max-w-[240px] [&_.ant-form-item]:!flex-1`}
            onFinish={handleSearch}
            onReset={handleReset}
          >
            {[
              {
                name: 'purchaseNumber',
                label: t('purchase.filterPurchaseNumber', '采购单号'),
                placeholder: t(
                  'purchase.filterPurchaseNumberPlaceholder',
                  '输入采购单号',
                ),
              },
              {
                name: 'externalNumber',
                label: t('purchase.filterExternalNumber', '第三方采购单号'),
                placeholder: t(
                  'purchase.filterExternalNumberPlaceholder',
                  '输入第三方采购单号',
                ),
              },
              {
                name: 'orderNumber',
                label: t('purchase.filterOrderNumber', '订单编号'),
                placeholder: t(
                  'purchase.filterOrderNumberPlaceholder',
                  '输入订单编号',
                ),
              },
              {
                name: 'supplierName',
                label: t('purchase.filterSupplier', '供应商'),
                placeholder: t(
                  'purchase.filterSupplierPlaceholder',
                  '输入供应商名称',
                ),
              },
            ].map((field) => (
              <Form.Item key={field.name} name={field.name} label={field.label}>
                <Input
                  allowClear
                  aria-label={field.label}
                  placeholder={field.placeholder}
                  onPressEnter={() => filterForm.submit()}
                />
              </Form.Item>
            ))}
            <div className="erp-query-actions">
              <Button type="primary" htmlType="submit">
                {t('purchase.query', '查询')}
              </Button>
              <Button htmlType="reset">
                {t('purchase.reset', '重置筛选')}
              </Button>
            </div>
          </Form>

          {listQuery.data?.records.length ? (
            <>
              <GridTable
                minimum={1240}
                alignRight={[4, 6, 7]}
                headers={[
                  t('purchase.colPurchaseOrder', '采购 / 订单'),
                  t('purchase.colExternalNumber', '第三方采购单号'),
                  t('purchase.colSupplier', '供应商'),
                  t('purchase.colApprovalFulfillment', '审批 / 履约'),
                  t('purchase.colTotalAmount', '采购总额'),
                  t('purchase.colAdvanceMode', '垫付方式'),
                  t('purchase.colEmployeeAdvance', '员工垫付'),
                  t('purchase.colCompanyDirect', '公司直付额'),
                  t('purchase.actions', '操作'),
                ]}
              >
                {listQuery.data.records.map((row) => {
                  const rev = row.currentRevision;
                  const advMode = detectAdvanceMode(
                    rev?.totalAmount,
                    rev?.advanceAmount,
                  );
                  const canQuickEditExt =
                    !row.cancelled &&
                    canUpdate &&
                    canMaintainPurchase(row, currentUser);
                  const isEditingExt = editingExtId === row.id;

                  return (
                    <tr key={String(row.id)}>
                      <td className={styles.listTitle}>
                        <Link
                          to={purchaseDetailPath(row.id)}
                          className="whitespace-nowrap font-mono"
                          onClick={saveSnapshot}
                        >
                          {row.purchaseNumber ||
                            t('purchase.unnumberedDraft', '未编号草稿')}
                        </Link>
                        {renderOrderSubtext(row)}
                      </td>
                      <td>
                        {isEditingExt ? (
                          <div className="flex items-center gap-1">
                            <Input
                              size="small"
                              className="w-[168px] font-mono"
                              maxLength={128}
                              autoFocus
                              value={editingExtVal}
                              onFocus={(e) => e.currentTarget.select()}
                              onChange={(e) => setEditingExtVal(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (extMutation.isPending) return;
                                  extMutation.mutate({
                                    id: row.id,
                                    version: row.version,
                                    externalNumber:
                                      editingExtVal.trim() || null,
                                  });
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  pendingExtFocusRef.current = String(row.id);
                                  setEditingExtId(undefined);
                                }
                              }}
                            />
                            <Button
                              type="link"
                              size="small"
                              loading={extMutation.isPending}
                              disabled={extMutation.isPending}
                              onClick={() => {
                                if (extMutation.isPending) return;
                                extMutation.mutate({
                                  id: row.id,
                                  version: row.version,
                                  externalNumber: editingExtVal.trim() || null,
                                });
                              }}
                            >
                              {t('purchase.save', '保存')}
                            </Button>
                            <Button
                              type="link"
                              size="small"
                              disabled={extMutation.isPending}
                              onClick={() => {
                                pendingExtFocusRef.current = String(row.id);
                                setEditingExtId(undefined);
                              }}
                            >
                              {t('purchase.cancel', '取消')}
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 whitespace-nowrap">
                            <span
                              className={
                                row.externalNumber
                                  ? 'font-mono text-xs'
                                  : styles.muted
                              }
                            >
                              {row.externalNumber ||
                                t('purchase.notFilled', '未填写')}
                            </span>
                            {canQuickEditExt && (
                              <Button
                                type="link"
                                size="small"
                                className="!px-1"
                                aria-label={t(
                                  'purchase.editExternalNumber',
                                  '填写 / 修改第三方采购单号',
                                )}
                                ref={(node) => {
                                  if (node) {
                                    extTriggerRefs.current.set(
                                      String(row.id),
                                      node,
                                    );
                                  }
                                }}
                                onClick={() => {
                                  setEditingExtId(row.id);
                                  setEditingExtVal(row.externalNumber ?? '');
                                }}
                              >
                                <EditOutlined aria-hidden="true" />
                                {row.externalNumber
                                  ? t('purchase.editExternalEdit', '修改')
                                  : t('purchase.editExternalFill', '填写')}
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="min-w-[160px]">
                        {rev?.supplierName || '—'}
                      </td>
                      <td className="whitespace-nowrap">
                        <PurchaseBusinessTag order={row} />
                      </td>
                      <td className="quote-right whitespace-nowrap tabular-nums">
                        <strong>{cny(rev?.totalAmount)}</strong>
                      </td>
                      <td className="whitespace-nowrap">
                        {advMode === 'FULL'
                          ? t('purchase.advanceFull', '全额垫付')
                          : advMode === 'PARTIAL'
                            ? t('purchase.advancePartial', '部分垫付')
                            : t('purchase.advanceNone', '不垫付')}
                      </td>
                      <td className="quote-right whitespace-nowrap tabular-nums">
                        {cny(rev?.advanceAmount)}
                      </td>
                      <td className="quote-right whitespace-nowrap tabular-nums">
                        {cny(rev?.directAmount)}
                      </td>
                      <td>
                        <ActionCell actions={buildRowActions(row)} />
                      </td>
                    </tr>
                  );
                })}
              </GridTable>
              <footer className={styles.listPager}>
                <span className={styles.muted}>
                  {t('purchase.recordCount', '共 {count} 条', {
                    count: listQuery.data.total,
                  })}
                </span>
                <Paginator
                  page={page}
                  total={listQuery.data.total}
                  onChange={setPage}
                />
              </footer>
            </>
          ) : listQuery.data ? (
            <div className="grid justify-items-center gap-2 px-4 py-10 text-center">
              <p className={`${styles.muted} m-0`}>
                {hasActiveFilters
                  ? t('purchase.purchasesEmptyNoMatch', '没有符合条件的采购单')
                  : t('purchase.purchasesEmptyNoData', '暂无采购单')}
              </p>
              {hasActiveFilters && (
                <Button
                  size="small"
                  onClick={() => {
                    filterForm.resetFields();
                    handleReset();
                  }}
                >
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

      {creating && (
        <PurchaseOrderFormModal
          mode="create"
          onCancel={() => setCreating(false)}
          onSaved={onActionDone}
        />
      )}

      {activeAction &&
        (actionDetailQuery.isPending ||
        actionDetailQuery.error ||
        !actionDetailQuery.data ? (
          <Modal
            open
            title={t('purchase.purchaseDetailTitle', '采购单详情')}
            onCancel={() => setActiveAction(undefined)}
            footer={
              <Button onClick={() => setActiveAction(undefined)}>
                {t('purchase.close', '关闭')}
              </Button>
            }
          >
            <QueryStatus
              pending={actionDetailQuery.isPending}
              error={actionDetailQuery.error}
              retry={() => actionDetailQuery.refetch()}
            />
          </Modal>
        ) : activeAction.type === 'edit' ? (
          <PurchaseOrderFormModal
            mode="edit"
            order={actionDetailQuery.data}
            onCancel={() => setActiveAction(undefined)}
            onSaved={onActionDone}
          />
        ) : activeAction.type === 'change' ? (
          <PurchaseOrderFormModal
            mode="change"
            order={actionDetailQuery.data}
            onCancel={() => setActiveAction(undefined)}
            onSaved={onActionDone}
          />
        ) : activeAction.type === 'review' ? (
          <PurchaseOrderReviewModal
            order={actionDetailQuery.data}
            onCancel={() => setActiveAction(undefined)}
            onSaved={onActionDone}
          />
        ) : activeAction.type === 'receipt' ? (
          <PurchaseOrderReceiptModal
            order={actionDetailQuery.data}
            onCancel={() => setActiveAction(undefined)}
            onSaved={onActionDone}
          />
        ) : activeAction.type === 'invoice' ? (
          <PurchaseOrderInvoiceModal
            order={actionDetailQuery.data}
            onCancel={() => setActiveAction(undefined)}
            onSaved={onActionDone}
          />
        ) : activeAction.type === 'cancel' ? (
          <CancelPurchaseOrderModal
            order={actionDetailQuery.data}
            onCancel={() => setActiveAction(undefined)}
            onSaved={onActionDone}
          />
        ) : (
          <UnlinkOrderModal
            order={actionDetailQuery.data}
            onCancel={() => setActiveAction(undefined)}
            onSaved={onActionDone}
          />
        ))}
    </WorkspacePage>
  );
}
