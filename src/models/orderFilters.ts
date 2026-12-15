import { useState } from 'react';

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
