import { useInfiniteQuery } from '@tanstack/react-query';
import { App, Button, Select } from 'antd';
import { listOrderSkus } from '@/services/sales/salesOrder';
import { lineError, type OrderRow, switchSku } from './model';
import { useOrderText } from './shared';

export default function SkuSelect({
  row,
  currency,
  onChange,
}: {
  row: OrderRow;
  currency: Sales.Currency;
  onChange: (next: OrderRow) => void;
}) {
  const t = useOrderText();
  const { modal } = App.useApp();
  const query = useInfiniteQuery({
    queryKey: ['order-product-skus', row.productId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      listOrderSkus({
        productId: row.productId,
        pageNum: pageParam,
        pageSize: 50,
      }),
    getNextPageParam: (last, pages) =>
      pages.reduce((count, page) => count + page.records.length, 0) < last.total
        ? pages.length + 1
        : undefined,
    enabled: Boolean(row.productId),
    retry: false,
  });
  const options =
    query.data?.pages
      .flatMap((page) => page.records)
      .filter((sku) => String(sku.productId) === row.productId) ?? [];
  const change = (id: string) => {
    if (id === row.skuId) return;
    const sku = options.find((option) => String(option.skuId) === id);
    if (!sku) return;
    const apply = () => onChange(switchSku(row, sku, currency));
    if (row.priceEdited) {
      modal.confirm({
        title: t('skuChangeConfirm'),
        content: t('skuChangeHint'),
        okText: t('confirm'),
        cancelText: t('cancel'),
        onOk: apply,
      });
    } else apply();
  };
  return (
    <div className="grid min-w-0 gap-1">
      <Select
        className="w-full min-w-0"
        aria-label={t('skuSpecification')}
        value={row.skuId}
        loading={query.isPending}
        disabled={!row.productId || query.isPending || query.isError}
        options={[
          ...(!options.some((option) => String(option.skuId) === row.skuId)
            ? [
                {
                  value: row.skuId,
                  label: `${row.code ?? ''} · ${row.specification ?? ''}`,
                  disabled: true,
                },
              ]
            : []),
          ...options.map((option) => ({
            value: String(option.skuId),
            label: `${option.code} · ${option.specificationText || '—'}`,
          })),
        ]}
        onChange={change}
      />
      {query.hasNextPage && (
        <Button
          size="small"
          onClick={() => query.fetchNextPage()}
          loading={query.isFetchingNextPage}
        >
          {t('moreSkus')}
        </Button>
      )}
      {query.isError && (
        <Button size="small" onClick={() => query.refetch()}>
          {t('retrySkus')}
        </Button>
      )}
      {!query.hasNextPage &&
        options.length === 1 &&
        String(options[0].skuId) === row.skuId && <small>{t('onlySku')}</small>}
      {lineError(row) === 'quantity' && (
        <small role="alert">
          {t('quantityScaleHint', { count: row.quantityScale })}
        </small>
      )}
    </div>
  );
}
