import { Button, Typography } from 'antd';
import { ArrowLeft, Bookmark, Camera, Save, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { normalizeDecimal } from '@/pages/product-manager/utils';
import { discountAmounts } from '../shared/model';
import {
  currencySymbol,
  customerFields,
  DiscountText,
  dateText,
  money,
  useText,
} from '../shared/ui';
import styles from './QuotationPaper.module.css';

const columns = [
  { label: 'index', width: 6 },
  { label: 'paperProduct', width: 30 },
  { label: 'price', width: 11 },
  { label: 'quantity', width: 9 },
  { label: 'discount', width: 10 },
  { label: 'amount', width: 14 },
  { label: 'remark', width: 20 },
] as const;

function PaperLine({
  item,
  index,
  currency,
  screenshot,
}: {
  item: Sales.DocumentLine;
  index: number;
  currency: Sales.Currency;
  screenshot: boolean;
}) {
  const t = useText();
  const [failedImage, setFailedImage] = useState<string>();
  const cover =
    item.images?.find(
      (image) => image.imageSource === 'SKU' && image.isCover,
    ) ??
    item.images?.find((image) => image.isCover) ??
    item.images?.[0];
  const imageUrl = cover?.url ?? item.productImageUrl;
  const specs = (item.specs ?? [])
    .filter((spec) => !/^(货号|貨號)$/.test(spec.specName.trim()))
    .map((spec) => ({
      name: spec.specName,
      value:
        spec.textValue ??
        [
          spec.numberValue == null
            ? undefined
            : normalizeDecimal(spec.numberValue),
          spec.unitName,
        ]
          .filter((part) => part != null && part !== '')
          .join(' '),
    }));
  if (
    item.model &&
    !specs.some((spec) => /^(型号|型號|model)$/i.test(spec.name.trim()))
  ) {
    specs.unshift({ name: t('model'), value: item.model });
  }
  const unitPrice = money(item.unitPrice, currency);
  return (
    <tr>
      <td className={styles.index}>{String(index + 1).padStart(2, '0')}</td>
      <td className={styles.product}>
        <div className={styles.productInfo}>
          {imageUrl && imageUrl !== failedImage && (
            <img
              key={imageUrl}
              className={styles.thumbnail}
              src={imageUrl}
              alt=""
              onError={() => setFailedImage(imageUrl)}
            />
          )}
          <div className={styles.productText}>
            <strong>{item.productName}</strong>
            {item.skuCode && <span className={styles.sku}>{item.skuCode}</span>}
            {specs.length > 0 && (
              <ul className={styles.specs}>
                {specs.map((spec) => (
                  <li key={spec.name}>
                    {spec.name} {spec.value}
                  </li>
                ))}
              </ul>
            )}
            {item.specs == null && item.specificationText && (
              <span>{item.specificationText}</span>
            )}
          </div>
        </div>
      </td>
      <td className={styles.numeric}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('price')}
        </span>
        {unitPrice}
        {unitPrice !== '—' && (
          <span className={styles.secondary}>{currency}</span>
        )}
      </td>
      <td className={styles.numeric}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('quantity')}
        </span>
        {item.quantity} {item.unitName}
      </td>
      <td className={styles.numeric}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('discount')}
        </span>
        <DiscountText discount={item} currency={currency} />
      </td>
      <td className={styles.numeric}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('amount')}
        </span>
        <strong>{money(item.lineAmount, currency)}</strong>
        {item.originalAmount > item.lineAmount && (
          <span className={styles.secondary}>
            {t('originalShort', {
              amount: money(item.originalAmount, currency),
            })}
          </span>
        )}
      </td>
      <td className={styles.lineNote}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('remark')}
        </span>
        <Typography.Paragraph
          className={styles.lineNoteText}
          classNames={{ actions: styles.remarkActions }}
          ellipsis={
            !screenshot && {
              rows: 2,
              expandable: 'collapsible',
              symbol: (expanded) => (
                <span data-expanded={expanded}>
                  {t(expanded ? 'collapseRemark' : 'expandRemark')}
                </span>
              ),
            }
          }
        >
          {item.remark || '—'}
        </Typography.Paragraph>
      </td>
    </tr>
  );
}

function PaperSummary({ document }: { document: Sales.Document }) {
  const t = useText();
  const { currency } = document;
  const values = document;
  const discounts = discountAmounts(values);
  const hasLineDiscount = Number(discounts.lineDiscountAmount) > 0;
  const hasOrderDiscount = Number(discounts.orderDiscountAmount) > 0;
  const total = money(values.totalAmount);
  return (
    <div className={`${styles.section} ${styles.bottom}`}>
      <div>
        {document.remark && (
          <>
            <h2>{t('quoteRemark')}</h2>
            <p className={styles.note}>{document.remark}</p>
          </>
        )}
      </div>
      <dl className={styles.totals} aria-label={t('summary')}>
        <div>
          <dt>{t('original')}</dt>
          <dd>{money(values.originalAmount, currency)}</dd>
        </div>
        {hasLineDiscount && (
          <div>
            <dt>{t('lineDiscount')}</dt>
            <dd>−{money(discounts.lineDiscountAmount, currency)}</dd>
          </div>
        )}
        <div>
          <dt>{t('subtotal')}</dt>
          <dd>{money(values.subtotalAmount, currency)}</dd>
        </div>
        {(hasOrderDiscount || document.discountRate != null) && (
          <div>
            <dt>
              {t('orderDiscount')}
              {document.discountRate != null && (
                <>
                  {' '}
                  · <DiscountText discount={document} />
                </>
              )}
            </dt>
            <dd>
              {hasOrderDiscount && '−'}
              {money(discounts.orderDiscountAmount, currency)}
            </dd>
          </div>
        )}
        <div className={styles.final}>
          <dt>{t('total')}</dt>
          <dd>
            {total !== '—' && <small>{currencySymbol(currency)} </small>}
            {total}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function PaperDocument({
  document,
  screenshot,
}: {
  document: Sales.Document;
  screenshot: boolean;
}) {
  const t = useText();
  const id = useId();
  const fields = (
    Object.keys(customerFields) as (keyof Sales.Customer)[]
  ).filter((field) => document[field]?.trim());
  return (
    <article
      className={styles.paper}
      data-quotation-paper
      aria-labelledby={`${id}-title`}
    >
      <header className={styles.header}>
        <div>
          <div className={styles.issuer}>
            {document.issuerLogoUrl && (
              <img src={document.issuerLogoUrl} alt="" />
            )}
            {document.issuerName}
          </div>
          <h1 id={`${id}-title`}>{document.title}</h1>
          {document.issuerContact && (
            <p className={styles.contact}>{document.issuerContact}</p>
          )}
        </div>
        <dl className={styles.meta}>
          <div>
            <dt>{t('quoteNumber')}</dt>
            <dd>{document.quoteNumber || t('noNumber')}</dd>
          </div>
          <div>
            <dt>{t('date')}</dt>
            <dd>
              <time dateTime={document.quotedAt}>
                {dateText(document.quotedAt)}
              </time>
            </dd>
          </div>
        </dl>
      </header>
      {fields.length > 0 && (
        <section
          className={`${styles.section} ${styles.customer}`}
          aria-labelledby={`${id}-customer`}
        >
          <h2 id={`${id}-customer`}>{t('recipient')}</h2>
          <dl className={styles.customerFields}>
            {fields.map((field) => (
              <div
                key={field}
                className={
                  field === 'shippingAddress' ? styles.address : undefined
                }
              >
                <dt>{t(field)}</dt>
                <dd>{document[field]}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className={styles.section} aria-labelledby={`${id}-items`}>
        <h2 id={`${id}-items`}>{t('lines')}</h2>
        <table className={styles.table} aria-labelledby={`${id}-items`}>
          <colgroup>
            {columns.map(({ label, width }) => (
              <col key={label} style={{ width: `${width}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map(({ label }, index) => (
                <th
                  scope="col"
                  key={label}
                  className={
                    index === 0
                      ? styles.index
                      : index >= 2 && index <= 5
                        ? styles.numeric
                        : undefined
                  }
                >
                  {t(label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {document.items.map((item, index) => (
              <PaperLine
                // biome-ignore lint/suspicious/noArrayIndexKey: The server document is ordered and allows duplicate SKUs.
                key={`${index}-${item.skuCode}`}
                item={item}
                index={index}
                currency={document.currency}
                screenshot={screenshot}
              />
            ))}
          </tbody>
        </table>
      </section>
      <PaperSummary document={document} />
    </article>
  );
}

export default function QuotationPaper({
  document,
  backLabel,
  onBack,
  onSave,
  saving,
  onSaveTemplate,
}: {
  document: Sales.Document;
  backLabel?: string;
  onBack: () => void;
  onSave?: () => void;
  saving?: boolean;
  onSaveTemplate?: () => void;
}) {
  const t = useText();
  const [shot, setShot] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = window.document.activeElement;
    viewport.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('viewPaper')}
      className={styles.viewport}
      ref={viewport}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || saving) return;
        event.stopPropagation();
        if (shot) setShot(false);
        else onBack();
      }}
    >
      <div
        className={`${styles.toolbar} ${shot ? styles.screenshotTools : ''}`}
      >
        {shot ? (
          <Button icon={<X size={16} />} onClick={() => setShot(false)}>
            {t('exitScreenshot')}
          </Button>
        ) : (
          <>
            <Button
              icon={<ArrowLeft size={16} />}
              disabled={saving}
              onClick={onBack}
            >
              {backLabel ?? t('backDetail')}
            </Button>
            <div className={styles.tools}>
              <Button icon={<Camera size={16} />} onClick={() => setShot(true)}>
                {t('screenshot')}
              </Button>
              {onSaveTemplate && (
                <Button icon={<Bookmark size={16} />} onClick={onSaveTemplate}>
                  {t('saveAs')}
                </Button>
              )}
              {onSave && (
                <Button
                  type="primary"
                  icon={<Save size={16} />}
                  loading={saving}
                  onClick={onSave}
                >
                  {t('saveQuote')}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
      <div className={styles.documents}>
        <PaperDocument document={document} screenshot={shot} />
      </div>
    </div>,
    window.document.body,
  );
}
