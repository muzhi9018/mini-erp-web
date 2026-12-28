import { Button, ConfigProvider, theme } from 'antd';
import { ArrowLeft, Bookmark, Camera, Minimize2, Save } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/hooks/useI18n';
import quotationZh from '@/locales/zh-CN/quotation';
import { normalizeDecimal } from '@/utils/decimal';
import { moneyParts } from '@/utils/money';
import { discountAmounts } from '../shared/model';
import { customerFields, DiscountText, dateText, money } from '../shared/ui';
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

function PaperRemark({
  text,
  screenshot,
}: {
  text?: string | null;
  screenshot: boolean;
}) {
  const t = useI18n();
  const remarkId = useId();
  const rowRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const trimmed = text?.trim() ? text : '';

  useLayoutEffect(() => {
    if (!trimmed || screenshot) {
      setOverflows(false);
      setExpanded(false);
      return;
    }
    const measure = () => {
      const remark = textRef.current;
      const toggle = toggleRef.current;
      if (!remark) return;
      const computedLineHeight =
        Number.parseFloat(window.getComputedStyle(remark).lineHeight) || 20;
      const collapsedHeight = Math.ceil(2 * computedLineHeight);
      const prevCollapsed = remark.classList.contains(styles.remarkCollapsed);
      remark.classList.remove(styles.remarkCollapsed);
      if (toggle) toggle.style.position = 'absolute';
      const isOverflowing = remark.scrollHeight > collapsedHeight + 1;
      if (toggle) toggle.style.removeProperty('position');
      if (prevCollapsed && isOverflowing) {
        remark.classList.add(styles.remarkCollapsed);
      }
      setOverflows(isOverflowing);
      if (!isOverflowing) setExpanded(false);
    };
    measure();
    if (typeof ResizeObserver === 'function' && rowRef.current) {
      const observer = new ResizeObserver(measure);
      observer.observe(rowRef.current);
      return () => observer.disconnect();
    }
    return undefined;
  }, [trimmed, screenshot]);

  if (!trimmed) return <>—</>;
  if (screenshot) {
    return (
      <div className={styles.remarkRow}>
        <p className={styles.remarkText}>{trimmed}</p>
      </div>
    );
  }
  return (
    <div ref={rowRef} className={styles.remarkRow}>
      <p
        ref={textRef}
        id={remarkId}
        className={`${styles.remarkText} ${overflows && !expanded ? styles.remarkCollapsed : ''}`}
      >
        {trimmed}
      </p>
      {overflows && (
        <button
          ref={toggleRef}
          type="button"
          className={styles.noteToggle}
          aria-controls={remarkId}
          aria-expanded={expanded}
          onClick={() => setExpanded((previous) => !previous)}
        >
          {expanded
            ? t('quotation.collapseRemark', '收起')
            : t('quotation.expandRemark', '展开')}
        </button>
      )}
    </div>
  );
}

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
  const t = useI18n();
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
    specs.unshift({
      name: t('quotation.model', '型号'),
      value: item.model,
    });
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
          {t('quotation.price', '单价')}
        </span>
        {unitPrice}
        {unitPrice !== '—' && (
          <span className={styles.secondary}>{currency}</span>
        )}
      </td>
      <td className={styles.numeric}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('quotation.quantity', '数量')}
        </span>
        {item.quantity} {item.unitName}
      </td>
      <td className={styles.numeric}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('quotation.discount', '优惠')}
        </span>
        <DiscountText discount={item} currency={currency} />
      </td>
      <td className={styles.numeric}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('quotation.amount', '金额')}
        </span>
        <strong>{money(item.lineAmount, currency)}</strong>
        {item.originalAmount > item.lineAmount && (
          <span className={styles.secondary}>
            {t('quotation.originalShort', '原价 {amount}', {
              amount: money(item.originalAmount, currency),
            })}
          </span>
        )}
      </td>
      <td className={styles.lineNote}>
        <span className={styles.cellLabel} aria-hidden="true">
          {t('quotation.remark', '备注')}
        </span>
        <PaperRemark text={item.remark} screenshot={screenshot} />
      </td>
    </tr>
  );
}

function PaperSummary({
  document,
  screenshot,
}: {
  document: Sales.Document;
  screenshot: boolean;
}) {
  const t = useI18n();
  const { currency } = document;
  const values = document;
  const discounts = discountAmounts(values);
  const hasLineDiscount = Number(discounts.lineDiscountAmount) > 0;
  const hasOrderDiscount = Number(discounts.orderDiscountAmount) > 0;
  const { prefix, amount: total } = moneyParts(values.totalAmount, currency);
  return (
    <div className={`${styles.section} ${styles.bottom}`}>
      <div>
        {document.remark?.trim() && (
          <>
            <h2>{t('quotation.quoteRemark', '报价备注')}</h2>
            <PaperRemark text={document.remark} screenshot={screenshot} />
          </>
        )}
      </div>
      <dl
        className={styles.totals}
        aria-label={t('quotation.summary', '报价汇总')}
      >
        <div>
          <dt>{t('quotation.original', '商品原价合计')}</dt>
          <dd>{money(values.originalAmount, currency)}</dd>
        </div>
        {hasLineDiscount && (
          <div>
            <dt>{t('quotation.lineDiscount', '商品优惠')}</dt>
            <dd>− {money(discounts.lineDiscountAmount, currency)}</dd>
          </div>
        )}
        <div>
          <dt>{t('quotation.subtotal', '商品小计')}</dt>
          <dd>{money(values.subtotalAmount, currency)}</dd>
        </div>
        {(hasOrderDiscount || document.discountRate != null) && (
          <div>
            <dt>
              {t('quotation.orderDiscount', '整单优惠')}
              {document.discountRate != null && (
                <>
                  {' '}
                  · <DiscountText discount={document} />
                </>
              )}
            </dt>
            <dd>
              {hasOrderDiscount && '− '}
              {money(discounts.orderDiscountAmount, currency)}
            </dd>
          </div>
        )}
        <div className={styles.final}>
          <dt>{t('quotation.total', '报价总额')}</dt>
          <dd>
            {prefix && <small>{prefix} </small>}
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
  const t = useI18n();
  const id = useId();
  const fields = (
    Object.keys(customerFields) as (keyof Sales.Customer)[]
  ).filter((field) => document[field]?.trim());
  const issuerInitial =
    (document.issuerName || '築').trim().slice(0, 1) || '築';
  return (
    <article
      className={styles.paper}
      data-quotation-paper
      aria-labelledby={`${id}-title`}
    >
      <header className={styles.header}>
        <div>
          <div className={styles.issuer}>
            {document.issuerLogoUrl ? (
              <img src={document.issuerLogoUrl} alt="" />
            ) : (
              <span className={styles.issuerMark} aria-hidden="true">
                {issuerInitial}
              </span>
            )}
            <span>{document.issuerName}</span>
          </div>
          <h1 id={`${id}-title`}>{document.title}</h1>
          {document.issuerContact && (
            <p className={styles.contact}>{document.issuerContact}</p>
          )}
        </div>
        <dl className={styles.meta}>
          <div>
            <dt>{t('quotation.paperQuoteNumber', '报价单号')}</dt>
            <dd className={styles.mono}>
              {document.quoteNumber || t('quotation.noNumber', '未编号')}
            </dd>
          </div>
          <div>
            <dt>{t('quotation.date', '报价时间')}</dt>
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
          <h2 id={`${id}-customer`}>{t('quotation.recipient', '客户信息')}</h2>
          <dl className={styles.customerFields}>
            {fields.map((field) => (
              <div
                key={field}
                className={
                  field === 'shippingAddress' ? styles.address : undefined
                }
              >
                <dt>
                  {t(
                    `quotation.${field}`,
                    (quotationZh as Record<string, string>)[field],
                  )}
                </dt>
                <dd>{document[field]}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className={styles.section} aria-labelledby={`${id}-items`}>
        <h2 id={`${id}-items`}>{t('quotation.lines', '商品明细')}</h2>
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
                  {t(
                    `quotation.${label}`,
                    (quotationZh as Record<string, string>)[label],
                  )}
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
      <PaperSummary document={document} screenshot={screenshot} />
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
  const t = useI18n();
  const [shot, setShot] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = window.document.activeElement;
    viewport.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus();
      }
    };
  }, []);
  return createPortal(
    <ConfigProvider theme={{ algorithm: theme.defaultAlgorithm }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('quotation.viewPaper', '查看客户版')}
        className={`${styles.viewport} ${shot ? styles.screenshotViewport : ''}`}
        ref={viewport}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || saving) return;
          event.stopPropagation();
          if (shot) setShot(false);
          else onBack();
        }}
      >
        {shot ? (
          <div className={styles.shotBar}>
            <Button
              className={styles.exitShotBtn}
              icon={<Minimize2 size={15} />}
              onClick={() => setShot(false)}
            >
              {t('quotation.exitScreenshot', '退出截图视图')}
            </Button>
          </div>
        ) : (
          <div className={styles.toolbarBar}>
            <div className={styles.toolbar}>
              <div className={styles.tools}>
                <Button
                  icon={<ArrowLeft size={16} />}
                  disabled={saving}
                  onClick={onBack}
                >
                  {backLabel ?? t('quotation.backDetail', '返回详情')}
                </Button>
                <strong className={styles.toolbarTitle}>
                  {onSave
                    ? t('quotation.paperPreviewTitle', '客户版预览')
                    : t('quotation.paperDocTitle', '客户版报价单')}
                </strong>
                <span className={`${styles.toolbarMeta} ${styles.mono}`}>
                  {document.quoteNumber || t('quotation.noNumber', '未编号')}
                </span>
                <span className={styles.toolbarMeta}>
                  ·{' '}
                  {t('quotation.paperItemCount', '{count} 项商品', {
                    count: document.items.length,
                  })}
                </span>
              </div>
              <div className={styles.tools}>
                {onSaveTemplate && (
                  <Button
                    icon={<Bookmark size={16} />}
                    onClick={onSaveTemplate}
                  >
                    {t('quotation.saveAs', '另存为模板')}
                  </Button>
                )}
                <Button
                  icon={<Camera size={16} />}
                  onClick={() => setShot(true)}
                >
                  {t('quotation.screenshot', '进入截图视图')}
                </Button>
                {onSave && (
                  <Button
                    type="primary"
                    icon={<Save size={16} />}
                    loading={saving}
                    onClick={onSave}
                  >
                    {t('quotation.saveQuote', '保存报价单')}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
        <div className={styles.documents}>
          <PaperDocument document={document} screenshot={shot} />
        </div>
      </div>
    </ConfigProvider>,
    window.document.body,
  );
}
