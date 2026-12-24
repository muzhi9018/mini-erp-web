import { CopyOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useModel } from '@umijs/max';
import type { TablePaginationConfig } from 'antd';
import { App, Button, Modal, Radio } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { deleteQuotation, getQuotation } from '@/services/sales/quotation';
import { useStyles } from '../shared/style';
import {
  quoteDetailPath,
  quotePath,
  quotePermission,
  useText,
} from '../shared/ui';

export type QuotationListSnapshot = {
  search: string;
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
  t: ReturnType<typeof useText>;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}): TablePaginationConfig {
  return {
    current,
    pageSize,
    total,
    showSizeChanger: {
      'aria-label': t('templatePageSize'),
      options: [5, 10, 20].map((value) => ({
        value,
        label: t('templatePageSizeOption', { count: value }),
      })),
    },
    showTotal: (count) => t('templateRecordCount', { count }),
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
};

export function useQuotationActions(
  fromDetailPage: boolean,
  onDeleted?: () => boolean,
) {
  const t = useText();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const canCreateOrder =
    initialState?.currentUser?.roleCode?.toUpperCase() === 'SALES' &&
    hasPermission('sales-manager:sales-order:create');
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [copy, setCopy] = useState<ActionRecord>();
  const [clearCustomer, setClearCustomer] = useState(false);
  const actions = (row: ActionRecord) => (
    <>
      {!row.orderGenerated && hasPermission(quotePermission('update')) && (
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
          {t('edit')}
        </Button>
      )}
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
            {t('copy')}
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
          {t('toOrder')}
        </Button>
      )}
      {!row.orderGenerated && hasPermission(quotePermission('delete')) && (
        <Button
          type={fromDetailPage ? 'default' : 'link'}
          size={fromDetailPage ? 'middle' : 'small'}
          danger
          icon={fromDetailPage && <DeleteOutlined aria-hidden="true" />}
          onClick={() =>
            modal.confirm({
              title: t('deleteQuote'),
              content: t('deleteHint', { name: row.title }),
              okText: t('delete'),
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
                  message.success(t('quoteDeleted'));
                  if (fromDetailPage) history.replace(quotePath);
                } catch {
                  /* Global request handler reports errors; keep the list unchanged for retry. */
                }
              },
            })
          }
        >
          {t('delete')}
        </Button>
      )}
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
  const t = useText();
  const { styles } = useStyles();
  useRestoreFocus();
  return (
    <Modal
      open
      title={t('copy')}
      width={520}
      okText={t('copyDraft')}
      onCancel={onCancel}
      onOk={onConfirm}
    >
      <div className="grid gap-3">
        <div className={styles.muted}>
          {t('source')} · {copy.quoteNumber} · {copy.title}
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
                  <strong>{t(clear ? 'clearCustomer' : 'keepCustomer')}</strong>
                  <br />
                  <span className={styles.muted}>
                    {t(clear ? 'clearCustomerHint' : 'keepCustomerHint')}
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
