import { useState } from 'react';

let scrollMemory: { identity: string; scrollTop: number } = {
  identity: '',
  scrollTop: 0,
};

type OrderDetailReturnState = {
  orderId: string;
  tab: string;
  purchaseOrderId?: string;
};

let detailReturnMemory: OrderDetailReturnState | null = null;

export function rememberOrderDetailReturn(state: OrderDetailReturnState) {
  if (!state.orderId) return;
  detailReturnMemory = state;
}

export function consumeOrderDetailReturn(
  orderId: string,
): OrderDetailReturnState | null {
  if (!detailReturnMemory || detailReturnMemory.orderId !== String(orderId)) {
    return null;
  }
  const saved = detailReturnMemory;
  detailReturnMemory = null;
  return saved;
}

export function rememberOrderListScroll(identity: string, scrollTop: number) {
  if (!identity) return;
  scrollMemory = { identity, scrollTop };
}

export function getOrderListScroll(identity: string) {
  return scrollMemory.identity === identity ? scrollMemory.scrollTop : 0;
}

export default function useOrderFilters() {
  const [state, setState] = useState<{
    identity: string;
    query: Sales.OrderQuery;
  }>({ identity: '', query: { pageNum: 1, pageSize: 15 } });
  return {
    queryFor: (identity: string): Sales.OrderQuery =>
      state.identity === identity ? state.query : { pageNum: 1, pageSize: 15 },
    setQuery: (identity: string, query: Sales.OrderQuery) =>
      setState({ identity, query }),
  };
}
