import { CopyOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { history, useAccess, useModel } from '@umijs/max';
import { App, Button, Modal } from 'antd';
import { useState } from 'react';
import { deleteQuotation, getQuotation } from '@/services/sales/quotation';
import {
  quoteDetailPath,
  quotePath,
  quotePermission,
  useText,
} from '../shared/ui';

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

export function useQuotationActions(fromDetailPage: boolean) {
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
                await deleteQuotation({
                  id: String(row.id),
                  version: row.version,
                });
                await client.invalidateQueries({ queryKey: ['quotations'] });
                message.success(t('quoteDeleted'));
                if (fromDetailPage) history.replace(quotePath);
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
    <Modal
      open
      title={t('copy')}
      width={520}
      okText={t('copyDraft')}
      onCancel={() => setCopy(undefined)}
      onOk={() => {
        setCopy(undefined);
        history.push(
          `${quoteDetailPath(copy.id)}/copy?clearCustomer=${clearCustomer}${fromDetailPage ? '&from=detail' : ''}`,
        );
      }}
    >
      <div className="grid gap-3">
        <div>
          {t('source')} · {copy.quoteNumber} · {copy.title}
        </div>
        {([false, true] as const).map((clear) => (
          <label
            key={String(clear)}
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-solid border-current/15 p-3"
          >
            <input
              type="radio"
              name="copy-customer"
              className="mt-1"
              checked={clearCustomer === clear}
              onChange={() => setClearCustomer(clear)}
            />
            <span>
              <strong>{t(clear ? 'clearCustomer' : 'keepCustomer')}</strong>
              <br />
              {t(clear ? 'clearCustomerHint' : 'keepCustomerHint')}
            </span>
          </label>
        ))}
      </div>
    </Modal>
  );
  return { actions, dialog };
}
