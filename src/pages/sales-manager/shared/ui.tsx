import {
  FileSearchOutlined,
  PictureOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { history } from '@umijs/max';
import { App, Input, Tag } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFieldStyles } from '@/components/Field/index.style';
import { useI18n } from '@/hooks/useI18n';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import type zh from '@/locales/zh-CN/quotation';
import quotationZh from '@/locales/zh-CN/quotation';
import { currencySymbol, money } from '@/utils/money';
import { type Amounts, discountAmounts, rateToFold } from './model';
import { useStyles } from './style';

export { Field } from '@/components/Field';
export {
  Paginator,
  pageSize,
  paginationItemRender,
} from '@/components/Paginator';
export { Panel } from '@/components/Panel';
export { QueryStatus } from '@/components/QueryStatus';
export { dateText, taipei } from '@/utils/date';
export { errorMessage } from '@/utils/error';
export { currencySymbol, money } from '@/utils/money';
export { splitRowActions } from '@/utils/splitRowActions';

export const quotePath = '/sales-manager/quotation';
export const templatePath = '/sales-manager/quotation-template';
export const quoteDetailPath = (id: Sales.Id) =>
  `${quotePath}/${encodeURIComponent(id)}`;
export const templateDetailPath = (scope: Sales.Scope, id: Sales.Id) =>
  `${templatePath}/${scope}/${encodeURIComponent(id)}`;
export const quotePermission = (action: string) =>
  `sales-manager:quotation:${action}`;
export const templatePermission = (scope: Sales.Scope, action?: string) =>
  `sales-manager:quotation-template:${scope}${action ? `:${action}` : ''}`;
export const scopes = ['personal', 'public'] as const;
export const currencies = ['CNY', 'TWD'] as const;
export const customerFields = {
  customerName: 256,
  contactName: 64,
  contactPhone: 32,
  shippingAddress: 512,
} as const;
type TextKey = keyof typeof zh;

export function QuotationLinePrice({
  price,
  currency,
}: {
  price: string | number;
  currency: Sales.Currency;
}) {
  const { styles } = useStyles();
  return (
    <div className={`quote-line-price ${styles.money} whitespace-nowrap`}>
      {money(price, currency)}
    </div>
  );
}

export function ProductThumbnail({
  images,
  fallbackUrl,
  name,
}: {
  images?: {
    url?: string | null;
    isCover?: boolean;
    imageSource?: 'SKU' | 'PRODUCT';
  }[];
  fallbackUrl?: string | null;
  name: string;
}) {
  const { styles } = useStyles();
  const t = useI18n();
  const ordered = [...(images ?? [])].sort(
    (left, right) =>
      Number(Boolean(right.isCover)) - Number(Boolean(left.isCover)),
  );
  const rawCandidates = [
    ...ordered
      .filter((image) => image.url && image.imageSource !== 'PRODUCT')
      .map((image) => ({ url: image.url as string, source: 'SKU' as const })),
    ...ordered
      .filter((image) => image.url && image.imageSource === 'PRODUCT')
      .map((image) => ({
        url: image.url as string,
        source: 'PRODUCT' as const,
      })),
    ...(fallbackUrl ? [{ url: fallbackUrl, source: 'PRODUCT' as const }] : []),
  ];
  const seen = new Set<string>();
  const candidates = rawCandidates.filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
  const [failed, setFailed] = useState<string[]>([]);
  const current = candidates.find((item) => !failed.includes(item.url));
  return (
    <span
      className={styles.pickerThumb}
      role="img"
      aria-label={`${name} · ${
        current
          ? current.source === 'SKU'
            ? t('quotation.sku', '商品/SKU')
            : t('quotation.productImage', '商品图片')
          : t('quotation.noImage', '暂无图片')
      }`}
      title={name}
    >
      {current ? (
        <img
          src={current.url}
          alt=""
          loading="lazy"
          onError={() =>
            setFailed((previous) =>
              previous.includes(current.url)
                ? previous
                : [...previous, current.url],
            )
          }
        />
      ) : (
        <span aria-hidden="true">
          <PictureOutlined />
          {t('quotation.noImage', '暂无图片')}
        </span>
      )}
    </span>
  );
}

export function QuotationLineAmount({
  amount,
  original,
  currency,
}: {
  amount?: string | number;
  original?: string | number;
  currency: Sales.Currency;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const final = money(amount, currency);
  const before = money(original, currency);
  return (
    <div className="quote-line-amount whitespace-nowrap">
      <strong className="block">{final}</strong>
      {final !== '—' && before !== '—' && final !== before && (
        <div className={styles.amountCaption}>
          {t('quotation.originalShort', '原价 {amount}', { amount: before })}
        </div>
      )}
    </div>
  );
}

export function Search({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { styles } = useStyles();
  return (
    <Input
      className={styles.search}
      aria-label={label}
      maxLength={256}
      prefix={<SearchOutlined aria-hidden="true" />}
      placeholder={label}
      allowClear
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function useSearch(initial?: {
  value?: string;
  keyword?: string;
  page?: number;
}) {
  const [value, setValue] = useState(initial?.value ?? '');
  const [keyword, setKeyword] = useState(
    initial?.keyword ?? initial?.value?.trim() ?? '',
  );
  const [page, setPage] = useState(initial?.page ?? 1);
  const keywordRef = useRef(initial?.keyword ?? initial?.value?.trim() ?? '');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextKeyword = value.trim();
      if (nextKeyword === keywordRef.current) return;
      keywordRef.current = nextKeyword;
      setKeyword(nextKeyword);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [value]);
  return {
    value,
    setValue,
    keyword,
    page,
    setPage,
    reset: () => {
      keywordRef.current = '';
      setValue('');
      setKeyword('');
      setPage(1);
    },
  };
}

export function ProductLabel({
  name,
  code,
  model,
  specification,
  historical,
}: {
  name: string;
  code?: string;
  model?: string | null;
  specification?: string | null;
  historical?: boolean;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <div>
      <strong>{name}</strong>
      {(code || model) && (
        <div className={`${styles.muted} break-words font-mono`}>
          {[code, model].filter(Boolean).join(' · ')}
        </div>
      )}
      {(specification || historical) && (
        <div className={styles.muted}>
          {[
            specification,
            historical && t('quotation.historical', '原报价快照'),
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
      )}
    </div>
  );
}

export function QuoteStatus({ generated }: { generated: boolean }) {
  const { styles } = useStyles();
  const t = useI18n();
  return (
    <Tag
      className={styles.templateStatus}
      color={generated ? 'green' : 'default'}
    >
      {generated
        ? t('quotation.generated', '已生成订单')
        : t('quotation.open', '未生成订单')}
    </Tag>
  );
}

export function TemplateStatus({
  usable,
  issueCount,
}: Pick<Sales.TemplateSummary, 'usable' | 'issueCount'>) {
  const { styles } = useStyles();
  const t = useI18n();
  return (
    <Tag className={styles.templateStatus} color={usable ? 'green' : 'orange'}>
      {usable
        ? t('quotation.templateUsable', '可套用')
        : issueCount
          ? t('quotation.unusable', '{count} 行异常', { count: issueCount })
          : t('quotation.templateUnavailable', '不可套用')}
    </Tag>
  );
}

export function TemplateEmpty({
  title,
  hint,
}: {
  title: string;
  hint: string;
}) {
  const { styles } = useStyles();
  return (
    <div className={styles.templateEmpty}>
      <span aria-hidden="true">
        <FileSearchOutlined />
      </span>
      <h3>{title}</h3>
      <p>{hint}</p>
    </div>
  );
}

const issueKeys = new Set<string>([
  'SKU_MISSING',
  'PRODUCT_MISSING',
  'SKU_DISABLED',
  'PRODUCT_DISABLED',
  'PRICE_MISSING',
  'CURRENCY_INVALID',
  'CURRENCY_CONFLICT',
  'OPTION_UNAVAILABLE',
]);

export function TemplateLineStatus({ issues }: { issues?: string[] | null }) {
  const { styles } = useStyles();
  const { styles: fieldStyles } = useFieldStyles();
  const t = useI18n();
  return issues?.length ? (
    <div className={fieldStyles.error}>
      {issues.map((issue) => (
        <div key={issue}>
          {t(
            `quotation.${(issueKeys.has(issue) ? issue : 'OPTION_UNAVAILABLE') as TextKey}`,
            (quotationZh as Record<string, string>)[
              (issueKeys.has(issue) ? issue : 'OPTION_UNAVAILABLE') as TextKey
            ],
          )}
        </div>
      ))}
    </div>
  ) : (
    <Tag className={styles.templateStatus} color="green">
      {t('quotation.usable', '可用')}
    </Tag>
  );
}

export function DiscountText({
  discount,
  currency,
}: {
  discount?: Sales.Discount | null;
  currency?: Sales.Currency;
}) {
  const t = useI18n();
  if (discount?.discountRate != null)
    return t('quotation.foldFormat', '{value} 折', {
      value: rateToFold(String(discount.discountRate)),
    });
  if (discount?.discountedAmount != null)
    return money(discount.discountedAmount, currency);
  return '—';
}

export function Totals({
  values,
  currency,
}: {
  values: Amounts;
  currency?: Sales.Currency;
}) {
  const { styles } = useStyles();
  const t = useI18n();
  const discounts = discountAmounts(values);
  const final = money(values.totalAmount);
  const symbol = final !== '—' ? currencySymbol(currency) : undefined;
  return (
    <dl className={styles.total} aria-live="polite">
      <div>
        <dt>{t('quotation.original', '商品原价合计')}</dt>
        <dd>{money(values.originalAmount, currency)}</dd>
      </div>
      <div>
        <dt>{t('quotation.lineDiscount', '商品优惠')}</dt>
        <dd>{money(discounts.lineDiscountAmount, currency)}</dd>
      </div>
      <div>
        <dt>{t('quotation.subtotal', '商品小计')}</dt>
        <dd>{money(values.subtotalAmount, currency)}</dd>
      </div>
      <div>
        <dt>{t('quotation.orderDiscount', '整单优惠')}</dt>
        <dd>{money(discounts.orderDiscountAmount, currency)}</dd>
      </div>
      <div>
        <dt>{t('quotation.total', '报价总额')}</dt>
        <dd>
          <strong className={final.length > 13 ? styles.longTotal : undefined}>
            {symbol && (
              <>
                <small>{symbol}</small>{' '}
              </>
            )}
            {final}
          </strong>
        </dd>
      </div>
    </dl>
  );
}

export function useLeave(
  dirty: boolean,
  to: string,
  busy = false,
  kind: 'quotation' | 'template' = 'quotation',
) {
  const t = useI18n();
  const { modal } = App.useApp();
  const confirmLeave = useCallback(
    (proceed: () => void) => {
      modal.confirm({
        centered: true,
        width: 416,
        maskClosable: false,
        autoFocusButton: 'cancel',
        title:
          kind === 'template'
            ? t('quotation.templateDirtyTitle', '放弃模板修改？')
            : t('quotation.dirtyTitle', '放弃本次编辑？'),
        content:
          kind === 'template'
            ? t('quotation.templateDirtyHint', '本次修改尚未保存。')
            : t(
                'quotation.dirtyHint',
                '本次修改尚未保存。离开后将丢弃当前草稿。',
              ),
        okText: t('quotation.discard', '放弃编辑'),
        cancelText: t('quotation.continueEditing', '继续编辑'),
        okButtonProps: { danger: true },
        onOk: proceed,
      });
    },
    [kind, modal, t],
  );
  const allowNavigation = useUnsavedChanges(dirty || busy, confirmLeave, busy);
  return { cancel: () => history.push(to), allowNavigation };
}
