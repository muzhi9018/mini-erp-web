import { normalizeBusinessMonth } from '@/pages/finance-manager/shared';

export type PayoutListFilter = {
  payoutMonth?: string;
  personName?: string;
  number?: string;
  orderNumber?: string;
  status?: Finance.PersonnelPayoutStatus;
  paymentState?: Finance.PersonnelPaymentState;
};

export type SavedPayoutListState = {
  draft: PayoutListFilter;
  applied: PayoutListFilter;
  page: number;
};

const emptyFilter = (): PayoutListFilter => ({});

export function loadPayoutListState(
  scopeKey: string,
  storagePrefix: string,
): SavedPayoutListState {
  const defaults: SavedPayoutListState = {
    draft: emptyFilter(),
    applied: emptyFilter(),
    page: 1,
  };
  try {
    const raw = window.sessionStorage.getItem(`${storagePrefix}:${scopeKey}`);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<SavedPayoutListState>;
    return {
      draft: { ...defaults.draft, ...saved.draft },
      applied: { ...defaults.applied, ...saved.applied },
      page: saved.page ?? 1,
    };
  } catch {
    return defaults;
  }
}

export function savePayoutListState(
  scopeKey: string,
  storagePrefix: string,
  state: SavedPayoutListState,
) {
  try {
    window.sessionStorage.setItem(
      `${storagePrefix}:${scopeKey}`,
      JSON.stringify(state),
    );
  } catch {
    // 会话存储不可用时仅保留当前页面内状态
  }
}

export function cleanPayoutFilter(filter: PayoutListFilter): PayoutListFilter {
  const clean: PayoutListFilter = {};
  const payoutMonth = normalizeBusinessMonth(filter.payoutMonth);
  if (payoutMonth) clean.payoutMonth = payoutMonth;
  if (filter.personName?.trim()) clean.personName = filter.personName.trim();
  if (filter.number?.trim()) clean.number = filter.number.trim();
  if (filter.orderNumber?.trim()) clean.orderNumber = filter.orderNumber.trim();
  if (filter.status) clean.status = filter.status;
  if (filter.paymentState) clean.paymentState = filter.paymentState;
  return clean;
}
