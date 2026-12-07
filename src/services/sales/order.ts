import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listOrders = (
  query: Sales.OrderQuery,
): Promise<Common.Page<Sales.Order>> => doGet('/salesOrder/list', query);

export const getOrder = async (id: Sales.Id): Promise<Sales.Order> => {
  const detail: Sales.Order = await doGet('/salesOrder/detail', { id });
  return {
    ...detail,
    id: String(detail.id),
    items: (detail.items ?? []).map((line) => ({
      ...line,
      id: line.id == null ? undefined : String(line.id),
      skuId: line.skuId == null ? undefined : String(line.skuId),
    })),
  };
};

export const createOrder = (form: Sales.OrderForm): Promise<Sales.Order> =>
  doPost('/salesOrder/create', form, write);

export const listOrderSkus = (
  query: Sales.OrderSkuQuery,
): Promise<Common.Page<Sales.OrderSkuOption>> =>
  doGet('/salesOrder/sku/options', query);
