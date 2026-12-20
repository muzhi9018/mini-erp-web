import {
  CheckOutlined,
  CloseOutlined,
  EditOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { ProFormText, QueryFilter } from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import { App, Button, Input, Modal, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import { useFinanceWriter } from '@/pages/finance-manager/role';
import { cny, isVersionConflict } from '@/pages/finance-manager/shared';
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
  usePurchaseText,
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

export default function PurchaseListPage() {
  const scopeKey = useUserScopeKey();
  return <PurchaseListContent key={scopeKey} />;
}

function PurchaseListContent() {
  const p = usePurchaseText();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const financeWriter = useFinanceWriter();
  const { initialState } = useModel('@@initialState');
  const currentUser = initialState?.currentUser;
  const { message } = App.useApp();
  const client = useQueryClient();
  const refreshFinance = useFinanceRefresh();

  const [applied, setApplied] = useState<{
    purchaseNumber?: string;
    externalNumber?: string;
    orderNumber?: string;
    supplierName?: string;
  }>({});
  const [page, setPage] = useState(1);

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
    queryKey: ['purchase-orders', queryParams],
    queryFn: () => listPurchaseOrders(queryParams),
    retry: false,
  });

  // 顶部 4 张统计卡（按当前可见范围真实查询，不伪造数据）
  const statAllQuery = useQuery({
    queryKey: ['purchase-order-counts', 'all'],
    queryFn: () =>
      listPurchaseOrders({ includeCancelled: true, pageNum: 1, pageSize: 1 }),
    retry: false,
  });
  const statPendingQuery = useQuery({
    queryKey: ['purchase-order-counts', 'pending'],
    queryFn: () =>
      listPurchaseOrders({
        revisionStatus: 'PENDING',
        includeCancelled: false,
        pageNum: 1,
        pageSize: 1,
      }),
    retry: false,
  });
  const statReceiptQuery = useQuery({
    queryKey: ['purchase-order-counts', 'receipt'],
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
  const statReimbQuery = useQuery({
    queryKey: ['reimbursement-order-stat', 'list-card'],
    queryFn: () => statReimbursementOrders({}),
    enabled: canReimbQuery,
    retry: false,
  });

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
      message.success(p('externalNumberSaved'));
      pendingExtFocusRef.current = String(payload.id);
      setEditingExtId(undefined);
      client.invalidateQueries({ queryKey: ['purchase-orders'] });
    },
    onError: (cause) => {
      message.error(
        isVersionConflict(cause)
          ? p('versionConflict')
          : errorMessage(cause, p('actionFailed')),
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
          <span>{row.orderNumber}</span>
          {row.orderStatus === 'CANCELLED' && (
            <Tag color="red" className="!m-0 !text-[11px]">
              {p('sourceOrderCancelledTag')}
            </Tag>
          )}
        </div>
      );
    }
    return <div className={styles.muted}>{p('independentPurchase')}</div>;
  };

  const buildRowActions = (row: Purchase.PurchaseOrder): RowActionItem[] => {
    const rev = row.currentRevision;
    const revStatus = rev?.status;
    const maintainable = canMaintainPurchase(row, currentUser);
    const items: RowActionItem[] = [
      {
        key: 'detail',
        label: p('detail'),
        onClick: () => history.push(purchaseDetailPath(row.id)),
      },
    ];

    if (row.cancelled) return items;

    // 1. 待审批 / 变更待审批（财务/管理员主操作）
    if (canReview && (row.hasPendingChange || revStatus === 'PENDING')) {
      items.push({
        key: 'review',
        label: row.hasPendingChange ? p('reviewChange') : p('reviewPurchase'),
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
        label: p('editPurchase'),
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
        label: p('unlinkOrder'),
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
              ? p('updateReceipt')
              : p('recordReceipt'),
          onClick: () => setActiveAction({ id: row.id, type: 'receipt' }),
        });
      }
      if (maintainable && canInvoice && row.invoiceStatus !== 'MATCHED') {
        items.push({
          key: 'invoice',
          label:
            row.invoiceStatus && row.invoiceStatus !== 'MISSING'
              ? p('updateInvoice')
              : p('registerInvoice'),
          onClick: () => setActiveAction({ id: row.id, type: 'invoice' }),
        });
      }
      if (maintainable && canReceipt && !receiptNotAccepted) {
        items.push({
          key: 'receipt-update',
          label: p('updateReceipt'),
          onClick: () => setActiveAction({ id: row.id, type: 'receipt' }),
        });
      }
      if (maintainable && canInvoice && row.invoiceStatus === 'MATCHED') {
        items.push({
          key: 'invoice-update',
          label: p('updateInvoice'),
          onClick: () => setActiveAction({ id: row.id, type: 'invoice' }),
        });
      }
      if (maintainable && canChange) {
        items.push({
          key: 'change',
          label: p('changePurchase'),
          disabled: row.hasUnknownPayment,
          disabledReason: row.hasUnknownPayment
            ? p('unknownBlockPayHint')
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
        label: p('cancelPurchase'),
        danger: true,
        disabled: blockers.length > 0,
        disabledReason:
          blockers.length > 0
            ? blockers.map((code) => p(cancelBlockerTextKey(code))).join('；')
            : undefined,
        onClick: () => setActiveAction({ id: row.id, type: 'cancel' }),
      });
    }

    return items;
  };

  return (
    <WorkspacePage
      title={p('purchasesTitle')}
      subtitle={p('purchasesSubtitle')}
      actions={
        canCreate && (
          <Button
            type="primary"
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setCreating(true)}
          >
            {p('newPurchase')}
          </Button>
        )
      }
    >
      <div className={styles.stack}>
        {/* 顶部 4 张统计卡 */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('statTotalPurchases')}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {statAllQuery.data?.total ?? '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('statPendingReview')}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--ant-color-warning-text-active)]">
              {statPendingQuery.data?.total ?? '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('statPendingReceipt')}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--ant-color-primary)]">
              {statReceiptQuery.data?.total ?? '—'}
            </div>
          </div>
          <div className={`${styles.panel} p-4`}>
            <div className={styles.muted}>{p('statPendingReimbursement')}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--ant-color-success)]">
              {canReimbQuery ? (statReimbQuery.data?.pendingCount ?? '—') : '—'}
            </div>
          </div>
        </div>

        <section className={`${styles.panel} ${styles.listRows}`}>
          <div className={styles.filters}>
            <div className="w-full min-w-0">
              <QueryFilter<PurchaseFilterForm>
                defaultCollapsed={false}
                labelWidth="auto"
                searchText={p('query')}
                resetText={p('reset')}
                onFinish={handleSearch}
                onReset={handleReset}
              >
                <ProFormText
                  name="purchaseNumber"
                  fieldProps={{
                    allowClear: true,
                    'aria-label': p('filterPurchaseNumber'),
                    placeholder: p('filterPurchaseNumber'),
                  }}
                />
                <ProFormText
                  name="externalNumber"
                  fieldProps={{
                    allowClear: true,
                    'aria-label': p('filterExternalNumber'),
                    placeholder: p('filterExternalNumber'),
                  }}
                />
                <ProFormText
                  name="orderNumber"
                  fieldProps={{
                    allowClear: true,
                    'aria-label': p('filterOrderNumber'),
                    placeholder: p('filterOrderNumber'),
                  }}
                />
                <ProFormText
                  name="supplierName"
                  fieldProps={{
                    allowClear: true,
                    'aria-label': p('filterSupplier'),
                    placeholder: p('filterSupplier'),
                  }}
                />
              </QueryFilter>
            </div>
          </div>

          {listQuery.data?.records.length ? (
            <>
              <GridTable
                minimum={1140}
                alignRight={[4, 6, 7]}
                headers={[
                  p('colPurchaseOrder'),
                  p('colExternalNumber'),
                  p('colSupplier'),
                  p('colApprovalFulfillment'),
                  p('colTotalAmount'),
                  p('colAdvanceMode'),
                  p('colEmployeeAdvance'),
                  p('colCompanyDirect'),
                  p('actions'),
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
                        <Link to={purchaseDetailPath(row.id)}>
                          {row.purchaseNumber || p('unnumberedDraft')}
                        </Link>
                        {renderOrderSubtext(row)}
                      </td>
                      <td>
                        {isEditingExt ? (
                          <div className="flex items-center gap-1">
                            <Input
                              size="small"
                              className="w-[140px] font-mono"
                              maxLength={128}
                              autoFocus
                              value={editingExtVal}
                              onChange={(e) => setEditingExtVal(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  extMutation.mutate({
                                    id: row.id,
                                    version: row.version,
                                    externalNumber:
                                      editingExtVal.trim() || null,
                                  });
                                } else if (e.key === 'Escape') {
                                  pendingExtFocusRef.current = String(row.id);
                                  setEditingExtId(undefined);
                                }
                              }}
                            />
                            <Button
                              size="small"
                              type="primary"
                              loading={extMutation.isPending}
                              icon={<CheckOutlined aria-hidden="true" />}
                              aria-label={p('save')}
                              onClick={() =>
                                extMutation.mutate({
                                  id: row.id,
                                  version: row.version,
                                  externalNumber: editingExtVal.trim() || null,
                                })
                              }
                            />
                            <Button
                              size="small"
                              icon={<CloseOutlined aria-hidden="true" />}
                              aria-label={p('cancel')}
                              onClick={() => {
                                pendingExtFocusRef.current = String(row.id);
                                setEditingExtId(undefined);
                              }}
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span
                              className={
                                row.externalNumber
                                  ? 'font-mono text-xs'
                                  : styles.muted
                              }
                            >
                              {row.externalNumber || p('notFilled')}
                            </span>
                            {canQuickEditExt && (
                              <Button
                                type="text"
                                size="small"
                                aria-label={p('editExternalNumber')}
                                icon={<EditOutlined aria-hidden="true" />}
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
                              />
                            )}
                          </div>
                        )}
                      </td>
                      <td>{rev?.supplierName || '—'}</td>
                      <td>
                        <PurchaseBusinessTag order={row} />
                      </td>
                      <td className="quote-right">
                        <strong>{cny(rev?.totalAmount)}</strong>
                      </td>
                      <td>
                        {p(
                          advMode === 'FULL'
                            ? 'advanceFull'
                            : advMode === 'PARTIAL'
                              ? 'advancePartial'
                              : 'advanceNone',
                        )}
                      </td>
                      <td className="quote-right">{cny(rev?.advanceAmount)}</td>
                      <td className="quote-right">{cny(rev?.directAmount)}</td>
                      <td>
                        <ActionCell actions={buildRowActions(row)} />
                      </td>
                    </tr>
                  );
                })}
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
            <p className={`${styles.muted} px-4 py-10 text-center`}>
              {p('purchasesEmpty')}
            </p>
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
            title={p('purchaseDetailTitle')}
            onCancel={() => setActiveAction(undefined)}
            footer={
              <Button onClick={() => setActiveAction(undefined)}>
                {p('close')}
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
