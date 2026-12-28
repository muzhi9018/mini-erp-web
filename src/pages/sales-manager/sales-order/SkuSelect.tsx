import { useInfiniteQuery } from '@tanstack/react-query';
import { App, Button, Select } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import { listOrderSkus } from '@/services/sales/salesOrder';
import { lineError, type OrderRow, switchSku } from './model';

export default function SkuSelect({
  row,
  currency,
  onChange,
}: {
  row: OrderRow;
  currency: Sales.Currency;
  onChange: (next: OrderRow) => void;
}) {
  const t = useI18n();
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
        centered: true,
        width: 416,
        maskClosable: false,
        autoFocusButton: 'cancel',
        title: t('order.skuChangeConfirm', '切换规格并重新核价？'),
        content: t(
          'order.skuChangeHint',
          '本行成交价已手动修改。确认后使用新规格的同币种参考价，缺价或异币种时留空；数量、行优惠与备注保留。',
        ),
        okText: t('order.confirmSwitchSku', '确认切换'),
        cancelText: t('order.cancel', '取消'),
        onOk: apply,
      });
    } else apply();
  };
  return (
    <div className="grid min-w-0 gap-1">
      <Select
        className="w-full min-w-0"
        aria-label={t('order.skuSpecification', '规格 / SKU')}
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
          {t('order.moreSkus', '加载更多规格')}
        </Button>
      )}
      {query.isError && (
        <Button size="small" onClick={() => query.refetch()}>
          {t('order.retrySkus', '规格加载失败，重试')}
        </Button>
      )}
      {!query.hasNextPage &&
        options.length === 1 &&
        String(options[0].skuId) === row.skuId && (
          <small>{t('order.onlySku', '暂无其他启用规格')}</small>
        )}
      {lineError(row) === 'quantity' && (
        <small role="alert">
          {t(
            'order.quantityScaleHint',
            '数量最多 {count} 位小数，请修正；原数量已保留。',
            { count: row.quantityScale },
          )}
        </small>
      )}
    </div>
  );
}
