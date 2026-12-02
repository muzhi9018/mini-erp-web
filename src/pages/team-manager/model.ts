export type Draft = {
  name: string;
  phone: string;
  remark: string;
  commissionRate: string;
  agentId: Team.Id | null;
  agentCommissionShareRate: string;
  agentProfitShareRate: string;
  userId: Team.Id | null;
};

export const sameQuery = (a: Team.Query, b: Team.Query) =>
  a.pageNum === b.pageNum &&
  a.pageSize === b.pageSize &&
  a.keyword === b.keyword &&
  a.status === b.status &&
  a.accountBound === b.accountBound &&
  a.agentId === b.agentId;

export const validRate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d+(\.\d{1,2})?$/.test(value) &&
  Number(value) <= 100;

export function toDraft(profile?: Team.Salesperson): Draft {
  return {
    name: profile?.name ?? '',
    phone: profile?.phone ?? '',
    remark: profile?.remark ?? '',
    commissionRate: profile ? String(profile.commissionRate ?? '') : '0',
    agentId: profile?.agentId ?? null,
    agentCommissionShareRate: String(profile?.agentCommissionShareRate ?? ''),
    agentProfitShareRate: String(profile?.agentProfitShareRate ?? ''),
    userId: profile?.accountBinding?.userId ?? null,
  };
}

export function changeAgent(
  draft: Draft,
  agentId: Team.Id | null,
  originalAgent?: Team.Id | null,
): Draft {
  if (draft.agentId === agentId) return draft;
  const rate = agentId && !draft.agentId && !originalAgent ? '0' : '';
  return {
    ...draft,
    agentId,
    agentCommissionShareRate: rate,
    agentProfitShareRate: rate,
  };
}

export function toInput(
  draft: Draft,
  configuration: boolean,
  binding: boolean,
): Team.Input {
  return {
    name: draft.name.trim(),
    phone: draft.phone,
    remark: draft.remark,
    ...(configuration
      ? {
          commissionRate: draft.commissionRate,
          agentId: draft.agentId,
          agentCommissionShareRate: draft.agentId
            ? draft.agentCommissionShareRate
            : null,
          agentProfitShareRate: draft.agentId
            ? draft.agentProfitShareRate
            : null,
        }
      : {}),
    ...(binding ? { accountBinding: { userId: draft.userId } } : {}),
  };
}

export const rateFields = [
  'commission_rate',
  'agent_commission_share_rate',
  'agent_profit_share_rate',
] as const;
export const snapshotFields = [
  'name',
  'phone',
  'remark',
  'status',
  'agent_id',
  ...rateFields,
  'user_id',
] as const;
export function visibleChanges(
  change: Pick<Team.Change, 'beforeData' | 'afterData'>,
  rates: boolean,
  binding: boolean,
) {
  const relationshipChanged =
    (change.beforeData?.agent_id ?? null) !==
    (change.afterData?.agent_id ?? null);
  const changed = (key: (typeof snapshotFields)[number]) => {
    const before = change.beforeData?.[key];
    const after = change.afterData?.[key];
    if (
      rateFields.some((field) => field === key) &&
      before != null &&
      after != null
    )
      return Number(before) !== Number(after);
    if (key === 'name' || key === 'phone' || key === 'remark')
      return (before ?? '') !== (after ?? '');
    return (before ?? null) !== (after ?? null);
  };
  return snapshotFields.filter(
    (key) =>
      (rates || !rateFields.some((field) => field === key)) &&
      (binding || key !== 'user_id') &&
      (changed(key) ||
        (relationshipChanged &&
          (key === 'agent_commission_share_rate' ||
            key === 'agent_profit_share_rate'))),
  );
}

export function profileSnapshot(profile: Team.Salesperson): Team.Snapshot {
  return {
    name: profile.name,
    phone: profile.phone,
    remark: profile.remark,
    status: profile.status,
    agent_id: profile.agentId,
    commission_rate: profile.commissionRate,
    agent_commission_share_rate: profile.agentCommissionShareRate,
    agent_profit_share_rate: profile.agentProfitShareRate,
    user_id: profile.accountBinding?.userId,
  };
}

export function responseCode(error: unknown): number | undefined {
  const e = error as {
    info?: { code?: number };
    response?: { status?: number };
  };
  return e?.info?.code ?? e?.response?.status;
}

export function uncertainWrite(error: unknown) {
  const e = error as { name?: string; response?: { status?: number } };
  return (
    e?.name !== 'BusinessError' &&
    (!e?.response || e.response.status == null || e.response.status >= 500)
  );
}

export function matchesInput(
  profile: Team.Salesperson,
  input: Partial<Team.Input>,
) {
  const textMatches = (['name', 'phone', 'remark'] as const).every(
    (key) => !(key in input) || (profile[key] ?? '') === input[key],
  );
  const ratesMatch = (
    [
      'commissionRate',
      'agentCommissionShareRate',
      'agentProfitShareRate',
    ] as const
  ).every(
    (key) =>
      !(key in input) ||
      (input[key] == null
        ? profile[key] == null
        : profile[key] != null && Number(profile[key]) === Number(input[key])),
  );
  return (
    textMatches &&
    ratesMatch &&
    (!('agentId' in input) || (profile.agentId ?? null) === input.agentId) &&
    (!input.accountBinding ||
      (profile.accountBinding?.userId ?? null) === input.accountBinding.userId)
  );
}
