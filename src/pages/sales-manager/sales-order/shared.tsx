import { Tag } from 'antd';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import type zh from '@/locales/zh-CN/order';
import orderZh from '@/locales/zh-CN/order';
import { money } from '@/utils/money';

export const orderPath = '/sales-manager/sales-order';
export const orderDetailPath = (id: Sales.Id) =>
  `${orderPath}/${encodeURIComponent(id)}`;
export const orderPermission = (action: string) =>
  `sales-manager:sales-order:${action}`;
export const financePermission = (action: string) =>
  `finance-manager:${action}`;

export { money as orderMoney };

function formatOrderCny(
  value: string | number | null | undefined,
  decimals: 2 | 6,
) {
  if (value == null || value === '') return '—';
  const text =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? value.toFixed(decimals)
        : ''
      : value.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return '—';
  return money(text, 'CNY', decimals);
}

/** 订单模块内 CNY 金额统一以 ¥ 前缀展示（两位小数，负数格式为 − ¥ ...）。 */
export function orderCny(value?: string | number | null) {
  return formatOrderCny(value, 2);
}

/** 订单模块内提成六位中间值统一以 ¥ 前缀展示（不参与计算，最终金额仍用 orderCny）。 */
export function orderCny6(value?: string | number | null) {
  return formatOrderCny(value, 6);
}

export type TextKey = keyof typeof zh;

export function OrderStatusTag({ status }: { status: Sales.OrderStatus }) {
  const t = useI18n();
  const color =
    status === 'CANCELLED'
      ? 'default'
      : status === 'COMPLETED'
        ? 'green'
        : status === 'PENDING_COMPLETION'
          ? 'gold'
          : 'blue';
  return (
    <Tag color={color}>
      {t(
        `order.${statusKey(status)}`,
        (orderZh as Record<string, string>)[statusKey(status)],
      )}
    </Tag>
  );
}

export function PaymentStatusTag({
  status,
}: {
  status: Finance.SalesOrderPaymentStatus;
}) {
  const t = useI18n();
  const color =
    status === 'VOIDED'
      ? 'default'
      : status === 'EFFECTIVE'
        ? 'green'
        : status === 'REJECTED'
          ? 'red'
          : 'gold';
  return (
    <Tag color={color}>
      {status === 'VOIDED'
        ? t('order.paymentVoided', '已作废（订单取消）')
        : status === 'EFFECTIVE'
          ? t('order.paymentEffective', '已生效')
          : status === 'REJECTED'
            ? t('order.paymentRejected', '已驳回')
            : t('order.paymentPending', '待审核')}
    </Tag>
  );
}

export function statusKey(status: Sales.OrderStatus): TextKey {
  return status === 'CANCELLED'
    ? 'cancelled'
    : status === 'COMPLETED'
      ? 'completed'
      : status === 'PENDING_COMPLETION'
        ? 'pendingCompletion'
        : 'receiving';
}

export function paymentMethodKey(method: Sales.PaymentMethod): TextKey {
  return method === 'FULL'
    ? 'fullPayment'
    : method === 'CASH_ON_DELIVERY'
      ? 'cashOnDelivery'
      : 'depositBalance';
}

export function paymentCategoryKey(
  category: Finance.SalesOrderPaymentCategory,
): TextKey {
  return category === 'DEPOSIT'
    ? 'categoryDeposit'
    : category === 'BALANCE'
      ? 'categoryBalance'
      : category === 'FULL'
        ? 'categoryFull'
        : 'categoryCash';
}

export const PAYMENT_OVERPAY_ERROR_CODE =
  'order.payment.amount-exceeds-receivable';

/**
 * 后端以业务错误码为准；当前异常响应仍只带本地化 message 时，按三语固定文案兜底识别。
 */
export function isPaymentOverpayError(error: unknown): boolean {
  const detail = error as
    | {
        message?: string;
        info?: {
          code?: string | number;
          errorCode?: string;
          message?: string;
          data?: {
            code?: string | number;
            errorCode?: string;
            message?: string;
          };
        };
        response?: {
          data?: {
            code?: string | number;
            errorCode?: string;
            message?: string;
          };
        };
      }
    | undefined;
  const codes = [
    detail?.info?.code,
    detail?.info?.errorCode,
    detail?.info?.data?.code,
    detail?.info?.data?.errorCode,
    detail?.response?.data?.code,
    detail?.response?.data?.errorCode,
  ]
    .filter((value) => value != null)
    .map(String);
  if (codes.includes(PAYMENT_OVERPAY_ERROR_CODE)) return true;
  const messages = [
    detail?.message,
    detail?.info?.message,
    detail?.info?.data?.message,
    detail?.response?.data?.message,
  ]
    .filter((value): value is string => typeof value === 'string')
    .join(' ');
  return /本次收款金额超过订单剩余可收金额|本次收款金額超過訂單剩餘可收金額|The payment amount exceeds the remaining collectible amount/i.test(
    messages,
  );
}

export function invoiceKey(type: Sales.InvoiceType): TextKey {
  return type === 'TAX_RATE'
    ? 'invoiceRate'
    : type === 'TAX_AMOUNT'
      ? 'invoiceAmount'
      : 'invoiceNone';
}

export function lineName(line: Sales.OrderLine) {
  return line.itemSource === 'SKU'
    ? (line.snapshot?.productName ?? '')
    : (line.productName ?? '');
}

export function lineSpec(line: Sales.OrderLine) {
  return line.itemSource === 'SKU'
    ? (line.snapshot?.specificationText ?? '')
    : (line.specification ?? '');
}

export function lineCode(line: Sales.OrderLine) {
  return line.itemSource === 'SKU'
    ? (line.snapshot?.skuCode ?? '')
    : (line.unitName ?? '');
}

export function lineUnit(line: Sales.OrderLine) {
  return line.itemSource === 'SKU'
    ? (line.snapshot?.unitName ?? '')
    : (line.unitName ?? '');
}

export function imageCandidates(images?: Sales.OrderSnapshot['images'] | null) {
  const available = (images ?? []).filter((image) => image.url);
  const sku = available.filter((image) => image.imageSource !== 'PRODUCT');
  const product = available.filter((image) => image.imageSource === 'PRODUCT');
  return [
    ...new Set(
      [
        sku.find((image) => image.isCover) ?? sku[0],
        product.find((image) => image.isCover) ?? product[0],
      ]
        .map((image) => image?.url)
        .filter((url): url is string => Boolean(url)),
    ),
  ];
}

export function coverImage(images?: Sales.OrderSnapshot['images'] | null) {
  return imageCandidates(images)[0];
}

export function Thumbnail({
  url,
  images,
  label,
  size = 48,
}: {
  url?: string | null;
  images?: Sales.OrderSnapshot['images'] | null;
  label: string;
  size?: number;
}) {
  const sources = images ? imageCandidates(images) : url ? [url] : [];
  return (
    <ThumbnailImage
      key={sources.join('\n')}
      sources={sources}
      label={label}
      size={size}
    />
  );
}

function ThumbnailImage({
  sources,
  label,
  size,
}: {
  sources: string[];
  label: string;
  size: number;
}) {
  const t = useI18n();
  const [index, setIndex] = useState(0);
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-solid border-current/10 bg-black/[0.02] text-[11px]"
      style={{ width: size, height: size }}
    >
      {sources[index] ? (
        <img
          src={sources[index]}
          alt={label}
          className="h-full w-full object-contain"
          loading="lazy"
          onError={() => setIndex((current) => current + 1)}
        />
      ) : (
        <span>{t('order.noImage', '暂无图片')}</span>
      )}
    </div>
  );
}
