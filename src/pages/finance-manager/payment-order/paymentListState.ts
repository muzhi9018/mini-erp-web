import {
  emptyPayableFilter,
  emptyPaymentFilter,
  type PayableTabFilter,
  type PaymentTabFilter,
  type PaymentTabKey,
} from './paymentOrderFilters';

export type TabKey = PaymentTabKey;

export type SavedPageState = {
  activeTab: TabKey;
  allDraft: PaymentTabFilter;
  allApplied: PaymentTabFilter;
  empDraft: PaymentTabFilter;
  empApplied: PaymentTabFilter;
  supDraft: PayableTabFilter;
  supApplied: PayableTabFilter;
  compDraft: PaymentTabFilter;
  compApplied: PaymentTabFilter;
  payrollDraft: PaymentTabFilter;
  payrollApplied: PaymentTabFilter;
  commissionDraft: PaymentTabFilter;
  commissionApplied: PaymentTabFilter;
};

export function readInitialTab(): TabKey | undefined {
  const param = new URLSearchParams(window.location.search).get('tab');
  if (
    param === 'ALL' ||
    param === 'EMPLOYEE' ||
    param === 'SUPPLIER' ||
    param === 'COMPENSATION' ||
    param === 'PAYROLL' ||
    param === 'COMMISSION'
  ) {
    return param;
  }
  return undefined;
}

/** 会话内保留各页签筛选，从付款详情返回时恢复原页签与条件。 */
export function loadPageState(scopeKey: string): SavedPageState {
  const defaults: SavedPageState = {
    activeTab: 'ALL',
    allDraft: emptyPaymentFilter(),
    allApplied: emptyPaymentFilter(),
    empDraft: emptyPaymentFilter(),
    empApplied: emptyPaymentFilter(),
    supDraft: emptyPayableFilter(),
    supApplied: emptyPayableFilter(),
    compDraft: emptyPaymentFilter(),
    compApplied: emptyPaymentFilter(),
    payrollDraft: emptyPaymentFilter(),
    payrollApplied: emptyPaymentFilter(),
    commissionDraft: emptyPaymentFilter(),
    commissionApplied: emptyPaymentFilter(),
  };
  const params = new URLSearchParams(window.location.search);
  const tabParam = readInitialTab();
  const keywordParam = params.get('keyword')?.trim() || undefined;
  const withJump = (
    draft: PaymentTabFilter,
    applied: PaymentTabFilter,
    jump: boolean,
  ): [PaymentTabFilter, PaymentTabFilter] =>
    jump && keywordParam
      ? [
          { ...emptyPaymentFilter(), keyword: keywordParam },
          { ...emptyPaymentFilter(), keyword: keywordParam },
        ]
      : [draft, applied];
  const compJump = tabParam === 'COMPENSATION' && Boolean(keywordParam);
  const payrollJump = tabParam === 'PAYROLL' && Boolean(keywordParam);
  const commissionJump = tabParam === 'COMMISSION' && Boolean(keywordParam);
  let saved: Partial<SavedPageState> | undefined;
  try {
    const raw = window.sessionStorage.getItem(`payment-page:${scopeKey}`);
    if (raw) saved = JSON.parse(raw) as Partial<SavedPageState>;
  } catch {
    saved = undefined;
  }
  const [compDraft, compApplied] = withJump(
    { ...defaults.compDraft, ...saved?.compDraft },
    { ...defaults.compApplied, ...saved?.compApplied },
    compJump,
  );
  const [payrollDraft, payrollApplied] = withJump(
    { ...defaults.payrollDraft, ...saved?.payrollDraft },
    { ...defaults.payrollApplied, ...saved?.payrollApplied },
    payrollJump,
  );
  const [commissionDraft, commissionApplied] = withJump(
    { ...defaults.commissionDraft, ...saved?.commissionDraft },
    { ...defaults.commissionApplied, ...saved?.commissionApplied },
    commissionJump,
  );
  return {
    activeTab: tabParam ?? saved?.activeTab ?? defaults.activeTab,
    allDraft: { ...defaults.allDraft, ...saved?.allDraft },
    allApplied: { ...defaults.allApplied, ...saved?.allApplied },
    empDraft: { ...defaults.empDraft, ...saved?.empDraft },
    empApplied: { ...defaults.empApplied, ...saved?.empApplied },
    supDraft: { ...defaults.supDraft, ...saved?.supDraft },
    supApplied: { ...defaults.supApplied, ...saved?.supApplied },
    compDraft,
    compApplied,
    payrollDraft,
    payrollApplied,
    commissionDraft,
    commissionApplied,
  };
}

export function savePaymentPageState(scopeKey: string, state: SavedPageState) {
  try {
    window.sessionStorage.setItem(
      `payment-page:${scopeKey}`,
      JSON.stringify(state),
    );
  } catch {
    // 会话存储不可用时仅保留当前页面内状态
  }
}
