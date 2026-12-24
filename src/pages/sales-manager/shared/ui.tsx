import { FileSearchOutlined, SearchOutlined } from '@ant-design/icons';
import { history } from '@umijs/max';
import { Input, Tag } from 'antd';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useFieldStyles } from '@/components/Field/index.style';
import { GridTable } from '@/components/GridTable';
import { useI18n } from '@/hooks/useI18n';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import type zh from '@/locales/zh-CN/quotation';
import quotationZh from '@/locales/zh-CN/quotation';
import { currencySymbol, money } from '@/utils/money';
import { type Amounts, discountAmounts, rateToFold } from './model';
import { useStyles } from './style';

export { Field } from '@/components/Field';
export { GridTable } from '@/components/GridTable';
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

export function QuotationLineTable({
  edit = false,
  children,
}: {
  edit?: boolean;
  children: ReactNode;
}) {
  const t = useI18n();
  const headers = [
    t('quotation.index', '序号'),
    t('quotation.sku', '商品/SKU'),
    t('quotation.price', '单价'),
    t('quotation.quantity', '数量'),
    t('quotation.discount', '优惠'),
    t('quotation.amount', '金额'),
    t('quotation.remark', '备注'),
  ];
  const widths = [52, undefined, 112, 124, 260, 224, undefined];
  return (
    <GridTable
      edit={edit}
      minimum={edit ? 1224 : 1128}
      headers={edit ? [...headers, t('quotation.actions', '操作')] : headers}
      widths={edit ? [...widths, 96] : widths}
      alignRight={edit ? [2, 5, 7] : [2, 5]}
    >
      {children}
    </GridTable>
  );
}

export function QuotationLinePrice({
  price,
  currency,
}: {
  price: string | number;
  currency: Sales.Currency;
}) {
  const { styles } = useStyles();
  const formatted = money(price, currency);
  return (
    <td className="quote-right quote-line-price">
      <div>{formatted}</div>
      {formatted !== '—' && (
        <div className={styles.amountCaption}>{currency}</div>
      )}
    </td>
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
    <td className="quote-right quote-line-amount whitespace-nowrap">
      <strong className="block">{final}</strong>
      {final !== '—' && before !== '—' && final !== before && (
        <div className={styles.amountCaption}>
          {t('quotation.originalShort', '原价 {amount}', { amount: before })}
        </div>
      )}
    </td>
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

export function useLeave(dirty: boolean, to: string, busy = false) {
  const allowNavigation = useUnsavedChanges(dirty || busy, undefined, busy);
  return { cancel: () => history.push(to), allowNavigation };
}
