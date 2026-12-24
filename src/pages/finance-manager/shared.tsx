import { ModalForm } from '@ant-design/pro-components';
import { Select, type TablePaginationConfig } from 'antd';
import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { type TranslateFn, useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import type zh from '@/locales/zh-CN/finance';
import financeZh from '@/locales/zh-CN/finance';
import { createUuidV4, SecureRandomUnavailableError } from '@/utils/uuid';

export { cleanInput } from '@/utils/string';

export const financePath = '/finance-manager';
export type FinanceTextKey = keyof typeof zh;

export function accountStatusKey(status: Finance.Status): FinanceTextKey {
  return status === 'ENABLED' ? 'enabled' : 'disabled';
}

export function FinanceStatusSelect({
  value,
  onChange,
}: {
  value?: Finance.Status;
  onChange: (value?: Finance.Status) => void;
}) {
  const t = useI18n();
  useRestoreFocus();
  return (
    <Select
      aria-label={t('finance.status', '状态')}
      className="w-[130px]"
      allowClear
      placeholder={t('finance.allStatuses', '全部状态')}
      value={value}
      options={(['ENABLED', 'DISABLED'] as const).map((item) => ({
        value: item,
        label: t(
          `finance.${accountStatusKey(item)}`,
          (financeZh as Record<string, string>)[accountStatusKey(item)],
        ),
      }))}
      onChange={onChange}
    />
  );
}

export function FinanceStatusText({ status }: { status?: Finance.Status }) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <span className={status === 'ENABLED' ? 'text-green-600' : styles.muted}>
      {t(
        `finance.${accountStatusKey(status ?? 'DISABLED')}`,
        (financeZh as Record<string, string>)[
          accountStatusKey(status ?? 'DISABLED')
        ],
      )}
    </span>
  );
}

export function FinanceTableEmpty({
  error,
  retry,
  empty,
}: {
  error: unknown;
  retry: () => void;
  empty: string;
}) {
  const { styles } = useStyles();
  return error ? (
    <QueryStatus pending={false} error={error} retry={retry} />
  ) : (
    <p className={`${styles.muted} px-4 py-10 text-center`}>{empty}</p>
  );
}

export function createFinancePagination({
  current,
  total,
  t,
  onChange,
}: {
  current: number;
  total: number;
  t: TranslateFn;
  onChange: (page: number) => void;
}): TablePaginationConfig {
  return {
    current,
    pageSize: 15,
    total,
    showSizeChanger: false,
    showTotal: (count) => t('finance.recordCount', '共 {count} 条', { count }),
    onChange: (nextPage) => onChange(nextPage),
  };
}

export function FinanceRecordModalForm<T extends Record<string, unknown>>({
  title,
  width,
  grid = false,
  initialValues,
  saving,
  onClose,
  onSave,
  children,
}: {
  title: string;
  width: number;
  grid?: boolean;
  initialValues: T;
  saving: boolean;
  onClose: () => void;
  onSave: (values: T) => Promise<unknown>;
  children: ReactNode;
}) {
  const t = useI18n();
  useRestoreFocus();
  return (
    <ModalForm<T>
      open
      disabled={saving}
      width={width}
      grid={grid}
      rowProps={grid ? { gutter: 13, style: { marginInline: 0 } } : undefined}
      title={title}
      initialValues={initialValues}
      modalProps={{
        destroyOnHidden: true,
        mask: { closable: !saving },
        closable: !saving,
        keyboard: !saving,
      }}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
      onFinish={async (values) => {
        try {
          await onSave(values);
          return true;
        } catch {
          return false;
        }
      }}
      submitter={{
        searchConfig: {
          submitText: t('finance.save', '保存'),
          resetText: t('finance.cancel', '取消'),
        },
        submitButtonProps: { disabled: saving },
        resetButtonProps: { disabled: saving },
      }}
    >
      {children}
    </ModalForm>
  );
}

/** 后端月份契约为 YYYY-MM；兼容历史缓存里的月首日/时间后缀时不走时区转换。 */
export function normalizeBusinessMonth(value?: string | null) {
  const match = value?.trim().match(/^(\d{4})-(0[1-9]|1[0-2])(?:$|[-T\s])/);
  return match ? `${match[1]}-${match[2]}` : undefined;
}

export function monthToDayjs(month?: string) {
  const normalized = normalizeBusinessMonth(month);
  return normalized ? dayjs(`${normalized}-01`) : null;
}

export function businessMonthText(value?: string | null) {
  return normalizeBusinessMonth(value) ?? (value?.trim() || '—');
}

/** 计划发放日契约为 YYYY-MM-DD，直接截取日期部分避免时区跨日。 */
export function normalizeBusinessDate(value?: string | null) {
  const match = value
    ?.trim()
    .match(/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?:$|[T\s])/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : undefined;
}

export function businessDateText(value?: string | null) {
  return normalizeBusinessDate(value) ?? (value?.trim() || '—');
}

export function cny(value?: string | number | null) {
  if (value == null || value === '') return '—';
  const text =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? value.toFixed(2)
        : ''
      : value.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return '—';
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `CNY ${negative ? '−' : ''}${grouped}.${fraction.padEnd(2, '0').slice(0, 2)}`;
}

/** 展示后端六位中间值，不参与任何计算；最终金额仍使用 cny 两位展示。 */
export function cny6(value?: string | number | null) {
  if (value == null || value === '') return '—';
  const text =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? String(value)
        : ''
      : value.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return '—';
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `CNY ${negative ? '−' : ''}${grouped}.${fraction.padEnd(6, '0').slice(0, 6)}`;
}

export function absAmount(value?: string | number | null) {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return Math.abs(value);
  return value.startsWith('-') ? value.slice(1) : value;
}

/** 将金额文本或服务端数值转成整数分，避免界面比较时出现浮点误差。 */
export function toCents(value?: string | number | null): bigint | null {
  if (value == null || value === '') return null;
  const text =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? value.toFixed(2)
        : ''
      : value.trim();
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const cents =
    BigInt(match[2]) * 100n + BigInt((match[3] ?? '').padEnd(2, '0'));
  return match[1] === '-' ? -cents : cents;
}

export function centsText(cents: bigint) {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

const MAX_ABS_AMOUNT_CENTS = 100000000000000000000n;

export type AmountParse =
  | { value: number; reason?: undefined }
  | { value?: undefined; reason: 'format' | 'range' | 'precision' };

/**
 * 解析金额并验证 JSON 数字能原样回到同样的分值，避免大额在序列化后静默变化。
 */
export function parseAmountResult(
  value: string,
  options: {
    positive?: boolean;
    allowZero?: boolean;
    allowNegative?: boolean;
  } = {},
): AmountParse {
  const text = value.trim();
  const pattern = options.allowNegative
    ? /^-?\d+(?:\.\d{1,2})?$/
    : /^\d+(?:\.\d{1,2})?$/;
  if (!pattern.test(text)) return { reason: 'format' };
  const cents = toCents(text);
  if (cents == null) return { reason: 'format' };
  if (!options.allowNegative && cents < 0n) return { reason: 'format' };
  if (options.positive && cents <= 0n) return { reason: 'format' };
  if (!options.allowZero && cents === 0n && !options.positive)
    return { reason: 'format' };
  const absolute = cents < 0n ? -cents : cents;
  if (absolute >= MAX_ABS_AMOUNT_CENTS) return { reason: 'range' };
  const amount = Number(centsText(cents));
  if (!Number.isFinite(amount)) return { reason: 'precision' };
  // axios 使用 JSON.stringify 的数字文本提交，必须保证后端解析后仍是同一个分值。
  if (toCents(JSON.stringify(amount)) !== cents) return { reason: 'precision' };
  return { value: amount };
}

export function parseAmount(
  value: string,
  options: {
    positive?: boolean;
    allowZero?: boolean;
    allowNegative?: boolean;
  } = {},
) {
  return parseAmountResult(value, options).value;
}

export function amountErrorKey(
  reason: AmountParse['reason'],
  fallback: FinanceTextKey,
): FinanceTextKey {
  if (reason === 'precision') return 'amountPrecisionUnsafe';
  if (reason === 'range') return 'amountRangeInvalid';
  return fallback;
}

export function isBusinessError(error: unknown) {
  return error instanceof Error && error.name === 'BusinessError';
}

/** 本地表单校验失败，未发出请求，不能按结果不确定处理。 */
export class LocalValidationError extends Error {
  name = 'LocalValidationError';
}

/** HTTP 4xx 或业务响应是明确失败；网络超时、断线与 5xx 才属于结果不确定。 */
export function isUncertainError(error: unknown) {
  if (isBusinessError(error)) return false;
  if (error instanceof Error && error.name === 'LocalValidationError')
    return false;
  const response = (error as { response?: { status?: number } } | undefined)
    ?.response;
  if (response?.status && response.status < 500) return false;
  return true;
}

export function isVersionConflict(error: unknown) {
  const detail = error as
    | { info?: { code?: string; message?: string }; message?: string }
    | undefined;
  const code = detail?.info?.code ?? '';
  const text = `${code} ${detail?.info?.message ?? ''} ${detail?.message ?? ''}`;
  return (
    /version[-_ ]?conflict/i.test(code) ||
    /(版本|已更新|已變更|資料已被更新|has changed|has been updated|was updated)/i.test(
      text,
    )
  );
}

export type IdempotentSubmission = {
  requestId: string;
  signature: string;
};

/** 同一份业务内容重试沿用 requestId，内容变化后生成新的请求标识。 */
export function nextSubmission(
  previous: IdempotentSubmission | undefined,
  payload: Record<string, unknown>,
): IdempotentSubmission {
  const signature = JSON.stringify(payload);
  if (previous?.signature === signature) return previous;
  return { requestId: createUuidV4(), signature };
}

/** 无安全随机能力时返回 undefined，由调用方提示并阻止提交。 */
export function nextSubmissionSafely(
  previous: IdempotentSubmission | undefined,
  payload: Record<string, unknown>,
): IdempotentSubmission | undefined {
  try {
    return nextSubmission(previous, payload);
  } catch (cause) {
    if (cause instanceof SecureRandomUnavailableError) return undefined;
    throw cause;
  }
}

export function financeRoleAllowed(roleCode?: string | null) {
  return ['FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(
    (roleCode ?? '').toUpperCase(),
  );
}
