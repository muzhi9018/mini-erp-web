import {
  FileSearchOutlined,
  FileTextOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { history, Link, useIntl } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  ConfigProvider,
  Empty,
  Input,
  Pagination,
  Spin,
  Tag,
  type ThemeConfig,
} from 'antd';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { WorkspaceHeadline } from '@/components/WorkspaceHeader';
import WorkspacePage from '@/components/WorkspacePage';
import menu from '@/locales/zh-CN/menu';
import zh from '@/locales/zh-CN/quotation';
import { useUnsavedChanges } from '@/pages/product-manager/shared';
import { normalizeDecimal } from '@/pages/product-manager/utils';
import { rateToFold } from './model';
import { useStyles } from './style';

dayjs.extend(utc);
dayjs.extend(timezone);

export const quotePath = '/sales-manager/quotation';
export const templatePath = '/sales-manager/quotation-template';
export const quotePermission = (action: string) =>
  `sales-manager:quotation:${action}`;
export const templatePermission = (scope: Sales.Scope, action?: string) =>
  `sales-manager:quotation-template:${scope}${action ? `:${action}` : ''}`;
export const scopes = ['personal', 'public'] as const;
export const currencies = ['CNY', 'TWD'] as const;
export const pageSize = 15;
export const customerFields = {
  customerName: 256,
  contactName: 64,
  contactPhone: 32,
  shippingAddress: 512,
} as const;
export const taipei = 'Asia/Taipei';
export const dateText = (date: string) =>
  dayjs(date).tz(taipei).format('YYYY-MM-DD HH:mm');
export function currencySymbol(currency?: Sales.Currency) {
  if (currency === 'CNY') return '¥';
  if (currency === 'TWD') return 'NT$';
  return undefined;
}

export function money(
  value?: string | number | null,
  currency?: Sales.Currency,
) {
  if (value == null || value === '') return '—';
  const [whole, fraction = ''] = normalizeDecimal(value).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const amount = `${grouped}.${fraction.padEnd(2, '0')}`;
  const symbol = currencySymbol(currency);
  return symbol ? `${symbol} ${amount}` : amount;
}

type TextKey = keyof typeof zh;
export function useText() {
  const intl = useIntl();
  return (key: TextKey, values?: Record<string, string | number>) =>
    intl.formatMessage(
      { id: `quotation.${key}`, defaultMessage: zh[key] },
      values,
    );
}

const quotationTheme: ThemeConfig = {
  token: { controlHeight: 36, borderRadius: 8, fontSize: 14, lineHeight: 1.55 },
  components: { Button: { fontWeight: 550, paddingInline: 11 } },
};

export function QuotationTheme({ children }: { children: ReactNode }) {
  const { styles } = useStyles();
  return (
    <ConfigProvider
      variant="outlined"
      theme={quotationTheme}
      button={{ autoInsertSpace: false }}
      modal={{
        centered: true,
        classNames: {
          container: `${styles.modal} ${styles.controls}`,
          header: styles.modalHeader,
          title: styles.modalTitle,
          body: styles.modalBody,
          footer: styles.modalFooter,
        },
      }}
    >
      <App>{children}</App>
    </ConfigProvider>
  );
}

export function Workspace({
  area,
  title,
  subtitle,
  breadcrumb,
  badge,
  actions,
  children,
}: {
  area: 'list' | 'templates';
  title: string;
  subtitle?: ReactNode;
  breadcrumb?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const t = useText();
  const intl = useIntl();
  const { styles } = useStyles();
  return (
    <WorkspacePage
      className={`${styles.workArea} ${styles.controls}`}
      contentClassName={styles.stack}
      items={[
        {
          title: (
            <span className="inline-flex items-center gap-2">
              <FileTextOutlined aria-hidden="true" />
              {intl.formatMessage({
                id: 'menu.sales-manager',
                defaultMessage: menu['menu.sales-manager'],
              })}
            </span>
          ),
        },
        {
          title: (
            <Link to={area === 'list' ? quotePath : templatePath}>
              {t(area)}
            </Link>
          ),
        },
        ...(breadcrumb ? [{ title: breadcrumb }] : []),
      ]}
      header={
        <WorkspaceHeadline
          title={title}
          subtitle={subtitle}
          badge={badge}
          actions={actions}
        />
      }
    >
      {children}
    </WorkspacePage>
  );
}

export function Panel({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <section className={`${styles.panel} ${styles.padded}`}>
      <div className="flex flex-wrap items-center gap-3">
        <h2>{title}</h2>
        {hint && <span className={styles.muted}>{hint}</span>}
      </div>
      {children}
    </section>
  );
}

export function Field({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  const { styles } = useStyles();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children(id)}
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function GridTable({
  headers,
  widths,
  alignRight = [],
  minimum,
  edit,
  children,
}: {
  headers: string[];
  widths?: (number | undefined)[];
  alignRight?: number[];
  minimum?: number;
  edit?: boolean;
  children: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <div className={styles.tableScroll}>
      <table
        className={`${styles.table} ${edit ? styles.editTable : ''}`}
        style={{ minWidth: minimum, tableLayout: widths ? 'fixed' : undefined }}
      >
        {widths && (
          <colgroup>
            {widths.map((width, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: Column positions define the table schema.
              <col key={index} style={{ width }} />
            ))}
          </colgroup>
        )}
        <thead>
          <tr>
            {headers.map((label, index) => (
              <th
                key={label}
                scope="col"
                className={
                  alignRight.includes(index) ? 'quote-right' : undefined
                }
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function QuotationLineTable({
  edit = false,
  children,
}: {
  edit?: boolean;
  children: ReactNode;
}) {
  const t = useText();
  const headers = [
    t('index'),
    t('sku'),
    t('price'),
    t('quantity'),
    t('discount'),
    t('amount'),
    t('remark'),
  ];
  const widths = [52, undefined, 112, 124, 260, 224, undefined];
  return (
    <GridTable
      edit={edit}
      minimum={edit ? 1224 : 1128}
      headers={edit ? [...headers, t('actions')] : headers}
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
  price: string;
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
  amount?: string;
  original?: string;
  currency: Sales.Currency;
}) {
  const t = useText();
  const { styles } = useStyles();
  const final = money(amount, currency);
  const before = money(original, currency);
  return (
    <td className="quote-right quote-line-amount whitespace-nowrap">
      <strong className="block">{final}</strong>
      {final !== '—' && before !== '—' && final !== before && (
        <div className={styles.amountCaption}>
          {t('originalShort', { amount: before })}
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

export function useSearch() {
  const [value, setValue] = useState('');
  const [keyword, setKeyword] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setKeyword(value.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [value]);
  return {
    value,
    setValue,
    keyword,
    reset: () => {
      setValue('');
      setKeyword('');
    },
  };
}

export function Paginator({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const { styles } = useStyles();
  if (!total) return null;
  return (
    <Pagination
      current={page}
      total={total}
      pageSize={pageSize}
      onChange={onChange}
      showSizeChanger={false}
      className={styles.pagination}
    />
  );
}

export function QueryStatus({
  pending,
  error,
  retry,
  empty,
}: {
  pending?: boolean;
  error?: unknown;
  retry?: () => void;
  empty?: string;
}) {
  const t = useText();
  if (pending)
    return (
      <div className="p-8 text-center">
        <Spin />
      </div>
    );
  if (error)
    return (
      <Alert
        type="error"
        showIcon
        title={errorMessage(error, t('loadFailed'))}
        action={
          retry && (
            <Button type="link" onClick={retry}>
              {t('retry')}
            </Button>
          )
        }
      />
    );
  return empty ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={empty} />
  ) : null;
}

export function errorMessage(error: unknown, fallback: string) {
  const response = error as
    | {
        info?: { message?: string };
        response?: { status?: number; data?: { message?: string } };
        message?: string;
      }
    | undefined;
  return (
    response?.info?.message ||
    response?.response?.data?.message ||
    response?.message ||
    fallback
  );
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
  const t = useText();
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
          {[specification, historical && t('historical')]
            .filter(Boolean)
            .join(' · ')}
        </div>
      )}
    </div>
  );
}

export function QuoteStatus({ generated }: { generated: boolean }) {
  const { styles } = useStyles();
  const t = useText();
  return (
    <Tag
      className={styles.templateStatus}
      color={generated ? 'green' : 'default'}
    >
      {t(generated ? 'generated' : 'open')}
    </Tag>
  );
}

export function TemplateStatus({
  usable,
  issueCount,
}: Pick<Sales.TemplateSummary, 'usable' | 'issueCount'>) {
  const { styles } = useStyles();
  const t = useText();
  return (
    <Tag className={styles.templateStatus} color={usable ? 'green' : 'orange'}>
      {usable
        ? t('templateUsable')
        : issueCount
          ? t('unusable', { count: issueCount })
          : t('templateUnavailable')}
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
  const t = useText();
  return issues?.length ? (
    <div className={styles.error}>
      {issues.map((issue) => (
        <div key={issue}>
          {t((issueKeys.has(issue) ? issue : 'OPTION_UNAVAILABLE') as TextKey)}
        </div>
      ))}
    </div>
  ) : (
    <Tag className={styles.templateStatus} color="green">
      {t('usable')}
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
  const t = useText();
  if (discount?.discountRate != null)
    return t('foldFormat', {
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
  values: Sales.Totals;
  currency?: Sales.Currency;
}) {
  const { styles } = useStyles();
  const t = useText();
  const final = money(values.totalAmount);
  const symbol = final !== '—' ? currencySymbol(currency) : undefined;
  return (
    <dl className={styles.total} aria-live="polite">
      <div>
        <dt>{t('original')}</dt>
        <dd>{money(values.originalAmount, currency)}</dd>
      </div>
      <div>
        <dt>{t('lineDiscount')}</dt>
        <dd>{money(values.lineDiscountAmount, currency)}</dd>
      </div>
      <div>
        <dt>{t('subtotal')}</dt>
        <dd>{money(values.subtotalAmount, currency)}</dd>
      </div>
      <div>
        <dt>{t('orderDiscount')}</dt>
        <dd>{money(values.orderDiscountAmount, currency)}</dd>
      </div>
      <div>
        <dt>{t('total')}</dt>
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

export function useLeave(dirty: boolean, to: string) {
  const allowNavigation = useUnsavedChanges(dirty);
  return { cancel: () => history.push(to), allowNavigation };
}
