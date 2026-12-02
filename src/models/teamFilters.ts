import { useState } from 'react';

export const defaultTeamQuery: Team.Query = { pageNum: 1, pageSize: 15 };

export default function useTeamFilters() {
  const [state, setState] = useState<{
    identity: string;
    queries: Partial<Record<Team.Kind | 'mine', Team.Query>>;
  }>({ identity: '', queries: {} });
  return {
    queryFor: (identity: string, kind: Team.Kind | 'mine') =>
      (state.identity === identity && state.queries[kind]) || defaultTeamQuery,
    setQuery: (identity: string, kind: Team.Kind | 'mine', query: Team.Query) =>
      setState((previous) => ({
        identity,
        queries: {
          ...(previous.identity === identity ? previous.queries : {}),
          [kind]: query,
        },
      })),
  };
}
