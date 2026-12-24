export type Draft = {
  name: string;
  phone: string;
  remark: string;
  commissionRate: string;
  baseSalary: string;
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
    commissionRate: String(profile?.commissionRate ?? ''),
    baseSalary: String(profile?.baseSalary ?? ''),
    agentId: profile?.agentId ?? null,
    agentCommissionShareRate: String(profile?.agentCommissionShareRate ?? ''),
    agentProfitShareRate: String(profile?.agentProfitShareRate ?? ''),
    userId: profile?.accountBinding?.userId ?? null,
  };
}

export function changeAgent(draft: Draft, agentId: Team.Id | null): Draft {
  if (draft.agentId === agentId) return draft;
  return {
    ...draft,
    agentId,
    agentCommissionShareRate: '',
    agentProfitShareRate: '',
  };
}

export function toInput(
  draft: Draft,
  configuration: boolean,
  binding: boolean,
  salary = false,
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
    ...(salary
      ? draft.baseSalary.trim() === ''
        ? { clearBaseSalary: true }
        : { baseSalary: draft.baseSalary.trim() }
      : {}),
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
  'base_salary',
  ...rateFields,
  'user_id',
] as const;
function decimalKey(value: Team.Rate) {
  const [whole, fraction = ''] = String(value).split('.');
  return `${whole.replace(/^0+(?=\d)/, '')}.${fraction.replace(/0+$/, '')}`;
}

export function visibleChanges(
  change: Pick<Team.Change, 'beforeData' | 'afterData'>,
  rates: boolean,
  binding: boolean,
  salary = false,
) {
  const relationshipChanged =
    (change.beforeData?.agent_id ?? null) !==
    (change.afterData?.agent_id ?? null);
  const changed = (key: (typeof snapshotFields)[number]) => {
    const before = change.beforeData?.[key];
    const after = change.afterData?.[key];
    if (key === 'base_salary' && before != null && after != null)
      return decimalKey(before) !== decimalKey(after);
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
      (salary || key !== 'base_salary') &&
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
    base_salary: profile.baseSalary,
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
    (!('baseSalary' in input) ||
      (profile.baseSalary != null &&
        input.baseSalary != null &&
        decimalKey(profile.baseSalary) === decimalKey(input.baseSalary))) &&
    (!input.clearBaseSalary || profile.baseSalary == null) &&
    (!('agentId' in input) || (profile.agentId ?? null) === input.agentId) &&
    (!input.accountBinding ||
      (profile.accountBinding?.userId ?? null) === input.accountBinding.userId)
  );
}
