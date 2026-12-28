import { CopyOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useModel } from '@umijs/max';
import type { TablePaginationConfig } from 'antd';
import { App, Button, Modal, Radio, Tooltip } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { type TranslateFn, useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { deleteQuotation, getQuotation } from '@/services/sales/quotation';
import { orderDetailPath, orderPath } from '../sales-order/shared';
import { useStyles } from '../shared/style';
import { quoteDetailPath, quotePath, quotePermission } from '../shared/ui';

export type QuotationListSnapshot = {
  quoteNumber: string;
  title: string;
  customerName: string;
  state?: 'open' | 'generated';
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
  scrollY: number;
};

let savedListSnapshot: QuotationListSnapshot | undefined;

export function saveQuotationListSnapshot(snapshot: QuotationListSnapshot) {
  savedListSnapshot = snapshot;
}

export function consumeQuotationListSnapshot():
  | QuotationListSnapshot
  | undefined {
  const snapshot = savedListSnapshot;
  savedListSnapshot = undefined;
  return snapshot;
}

export function createQuotationPagination({
  current,
  pageSize,
  total,
  t,
  onPageChange,
  onPageSizeChange,
}: {
  current: number;
  pageSize: number;
  total: number;
  t: TranslateFn;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}): TablePaginationConfig {
  return {
    current,
    pageSize,
    total,
    showSizeChanger: {
      'aria-label': t('quotation.templatePageSize', '每页条数'),
      options: [5, 10, 20].map((value) => ({
        value,
        label: t('quotation.templatePageSizeOption', '{count} 条 / 页', {
          count: value,
        }),
      })),
    },
    showTotal: (count) =>
      t('quotation.templateRecordCount', '共 {count} 条记录', { count }),
    onChange: (nextPage, nextSize) => {
      if (nextSize !== pageSize) {
        onPageSizeChange(nextSize);
        onPageChange(1);
      } else onPageChange(nextPage);
    },
  };
}

export function useDeletePageFallback(
  page: number,
  recordCount: number,
  setPage: (page: number) => void,
) {
  const pageRef = useRef(page);
  pageRef.current = page;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  return () => {
    if (
      !mountedRef.current ||
      page <= 1 ||
      recordCount !== 1 ||
      pageRef.current !== page
    ) {
      return false;
    }
    setPage(page - 1);
    return true;
  };
}

export function useQuotationDetail(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['quotation', id],
    queryFn: () => getQuotation(id),
    enabled: Boolean(id && enabled),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

type ActionRecord = {
  id: Sales.Id;
  version: Sales.Version;
  quoteNumber?: string | null;
  title: string;
  orderGenerated: boolean;
  orderId?: Sales.Id | null;
};

export function useQuotationActions(
  fromDetailPage: boolean,
  onDeleted?: () => boolean,
) {
  const t = useI18n();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const canCreateOrder =
    initialState?.currentUser?.roleCode?.toUpperCase() === 'SALES' &&
    hasPermission('sales-manager:sales-order:create');
  const canQueryOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [copy, setCopy] = useState<ActionRecord>();
  const [clearCustomer, setClearCustomer] = useState(false);
  const actions = (row: ActionRecord) => (
    <>
      {hasPermission(quotePermission('update')) &&
        (row.orderGenerated ? (
          !fromDetailPage && (
            <Tooltip
              title={t('quotation.editLockedTip', '已生成订单，不可修改')}
            >
              <span>
                <Button type="link" size="small" disabled>
                  {t('quotation.edit', '修改')}
                </Button>
              </span>
            </Tooltip>
          )
        ) : (
          <Button
            type={fromDetailPage ? 'default' : 'link'}
            size={fromDetailPage ? 'middle' : 'small'}
            icon={fromDetailPage && <EditOutlined aria-hidden="true" />}
            onClick={() =>
              history.push(
                `${quoteDetailPath(row.id)}/edit${fromDetailPage ? '?from=detail' : ''}`,
              )
            }
          >
            {t('quotation.edit', '修改')}
          </Button>
        ))}
      {hasPermission(quotePermission('create')) &&
        hasPermission(quotePermission('query')) && (
          <Button
            type={fromDetailPage ? 'default' : 'link'}
            size={fromDetailPage ? 'middle' : 'small'}
            icon={fromDetailPage && <CopyOutlined aria-hidden="true" />}
            onClick={() => {
              setClearCustomer(false);
              setCopy(row);
            }}
          >
            {t('quotation.copy', '生成新报价')}
          </Button>
        )}
      {!row.orderGenerated && canCreateOrder && (
        <Button
          type={fromDetailPage ? 'default' : 'link'}
          size={fromDetailPage ? 'middle' : 'small'}
          onClick={() =>
            history.push(
              `/sales-manager/sales-order/create?quotationId=${encodeURIComponent(String(row.id))}`,
            )
          }
        >
          {t('quotation.toOrder', '生成订单')}
        </Button>
      )}
      {!fromDetailPage && row.orderGenerated && canQueryOrder && (
        <Button
          type="link"
          size="small"
          onClick={() =>
            history.push(
              row.orderId ? orderDetailPath(String(row.orderId)) : orderPath,
            )
          }
        >
          {t('quotation.viewOrder', '查看订单')}
        </Button>
      )}
      {hasPermission(quotePermission('delete')) &&
        (row.orderGenerated ? (
          !fromDetailPage && (
            <Tooltip
              title={t('quotation.deleteLockedTip', '已生成订单，不可删除')}
            >
              <span>
                <Button type="link" size="small" danger disabled>
                  {t('quotation.delete', '删除')}
                </Button>
              </span>
            </Tooltip>
          )
        ) : (
          <Button
            type={fromDetailPage ? 'default' : 'link'}
            size={fromDetailPage ? 'middle' : 'small'}
            danger
            icon={fromDetailPage && <DeleteOutlined aria-hidden="true" />}
            onClick={() =>
              modal.confirm({
                centered: true,
                width: 416,
                maskClosable: false,
                className: 'erp-alert-danger',
                autoFocusButton: 'cancel',
                title: t('quotation.deleteQuote', '删除报价单？'),
                content: t('quotation.deleteHint', '将删除「{name}」。', {
                  name: row.title,
                }),
                okText: t('quotation.confirmDelete', '确认删除'),
                cancelText: t('quotation.cancel', '取消'),
                okButtonProps: { danger: true },
                onOk: async () => {
                  try {
                    await deleteQuotation({
                      id: String(row.id),
                      version: row.version,
                    });
                    // 删除末页唯一记录后跳过旧页的立即重取，由新页码查询刷新列表。
                    if (onDeleted?.() === true) {
                      await client.invalidateQueries({
                        queryKey: ['quotations'],
                        refetchType: 'none',
                      });
                    } else {
                      await client.invalidateQueries({
                        queryKey: ['quotations'],
                      });
                    }
                    message.success(
                      t('quotation.quoteDeleted', '报价单已删除'),
                    );
                    if (fromDetailPage) history.replace(quotePath);
                  } catch {
                    /* Global request handler reports errors; keep the list unchanged for retry. */
                  }
                },
              })
            }
          >
            {t('quotation.delete', '删除')}
          </Button>
        ))}
    </>
  );
  const dialog = copy && (
    <CopyQuotationModal
      copy={copy}
      clearCustomer={clearCustomer}
      onChangeClear={setClearCustomer}
      onCancel={() => setCopy(undefined)}
      onConfirm={() => {
        setCopy(undefined);
        history.push(
          `${quoteDetailPath(copy.id)}/copy?clearCustomer=${clearCustomer}${fromDetailPage ? '&from=detail' : ''}`,
        );
      }}
    />
  );
  return { actions, dialog };
}

function CopyQuotationModal({
  copy,
  clearCustomer,
  onChangeClear,
  onCancel,
  onConfirm,
}: {
  copy: ActionRecord;
  clearCustomer: boolean;
  onChangeClear: (clear: boolean) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  useRestoreFocus();
  return (
    <Modal
      open
      title={t('quotation.copy', '生成新报价')}
      width={520}
      okText={t('quotation.copyDraft', '生成草稿')}
      onCancel={onCancel}
      onOk={onConfirm}
    >
      <div className="grid gap-3">
        <div className={styles.muted}>
          {t('quotation.source', '来源')} · {copy.quoteNumber} · {copy.title}
        </div>
        <Radio.Group
          name="copy-customer"
          className="grid gap-3"
          value={clearCustomer}
          onChange={(event) => onChangeClear(event.target.value === true)}
        >
          {([false, true] as const).map((clear) => {
            const active = clearCustomer === clear;
            return (
              <Radio
                key={String(clear)}
                value={clear}
                className={`${styles.copyOption} ${active ? styles.copyOptionSelected : ''}`}
                styles={{
                  root: { marginInlineEnd: 0 },
                  label: { flex: 1, minWidth: 0 },
                }}
              >
                <span>
                  <strong>
                    {clear
                      ? t('quotation.clearCustomer', '清空客户资料')
                      : t('quotation.keepCustomer', '保留客户资料')}
                  </strong>
                  <br />
                  <span className={styles.muted}>
                    {clear
                      ? t(
                          'quotation.clearCustomerHint',
                          '清空客户名称、联系人、联系电话和收货地址。',
                        )
                      : t(
                          'quotation.keepCustomerHint',
                          '带入原报价的客户资料和交易条件。',
                        )}
                  </span>
                </span>
              </Radio>
            );
          })}
        </Radio.Group>
      </div>
    </Modal>
  );
}
