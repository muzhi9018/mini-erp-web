/** 结果不确定的付款提交；仅保存在本机会话，存续期间锁定原提交并阻止重复执行。 */
export type PendingExecution = {
  paymentId: string;
  paymentNumber: string;
  version: number;
  sourceVersion?: number | null;
  accountId: string;
  accountLabel: string;
  amount: number;
  netPaidBefore: number;
  occurredAt: string;
  attachmentIds: string[];
  vouchers: { id: string; name: string }[];
  remark?: string | null;
  requestId: string;
  recordedAt: string;
};

const key = (scopeKey: string, paymentId: string | number) =>
  `payment-execution-pending:${scopeKey}:${String(paymentId)}`;

export function readPendingExecution(
  paymentId: string | number,
  scopeKey = '',
): PendingExecution | undefined {
  try {
    const raw = sessionStorage.getItem(key(scopeKey, paymentId));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as PendingExecution;
    if (!parsed?.requestId || !parsed?.paymentId) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

export function savePendingExecution(pending: PendingExecution, scopeKey = '') {
  try {
    sessionStorage.setItem(
      key(scopeKey, pending.paymentId),
      JSON.stringify(pending),
    );
  } catch {
    // 会话存储不可用时仅依赖当前弹窗实例状态锁定
  }
}

export function clearPendingExecution(
  paymentId: string | number,
  scopeKey = '',
) {
  try {
    sessionStorage.removeItem(key(scopeKey, paymentId));
  } catch {
    // 会话存储不可用时忽略
  }
}
