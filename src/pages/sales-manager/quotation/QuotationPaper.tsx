import { Button } from 'antd';
import { ArrowLeft, Bookmark, Camera, Save, X } from 'lucide-react';
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  currencySymbol,
  DiscountText,
  dateText,
  money,
  useText,
} from '../shared/ui';
import styles from './QuotationPaper.module.css';

const paperWidth = 794;
const paperHeight = 1123;
const columns = [
  { label: 'index', width: 6 },
  { label: 'skuSpec', width: 37 },
  { label: 'quantityUnit', width: 14 },
  { label: 'price', width: 13 },
  { label: 'discount', width: 14 },
  { label: 'amount', width: 16 },
] as const;
type Piece = { index: number; remark?: string; continuation?: boolean };
type Page = {
  rows: Piece[];
  remark?: string;
  continuedRemark?: boolean;
  totals?: boolean;
};

function PaperLine({
  item,
  index,
  remark,
  continuation,
  currency,
}: Piece & {
  item: Sales.DocumentLine;
  currency: Sales.Currency;
}) {
  const t = useText();
  const sequence = String(index + 1).padStart(2, '0');
  const fixedDiscount = item.discount?.discountedAmount != null;
  const unitPrice = money(item.unitPrice, currency);
  const lineAmount = money(item.lineAmount, currency);
  const note = remark != null && (
    <p className={styles.note}>
      <strong>{t(continuation ? 'remarkContinuation' : 'remark')}</strong>{' '}
      <span data-note-text>{remark}</span>
    </p>
  );
  if (continuation)
    return (
      <tr data-continuation>
        <td className={styles.small}>{sequence}</td>
        <td colSpan={5}>{note}</td>
      </tr>
    );
  return (
    <tr>
      <td className={styles.small}>{sequence}</td>
      <td>
        <strong>{item.productName}</strong>
        {(item.model || item.specificationText) && (
          <div className={styles.small}>
            {[item.model, item.specificationText].filter(Boolean).join(' · ')}
          </div>
        )}
        {item.skuCode && (
          <div className={`${styles.small} ${styles.number}`}>
            {item.skuCode}
          </div>
        )}
        {note}
      </td>
      <td>
        {item.quantity} {item.unitName}
      </td>
      <td className={styles.sheetMoney}>
        {unitPrice}
        {unitPrice !== '—' && (
          <div className={styles.currencyCode}>{currency}</div>
        )}
      </td>
      <td className={fixedDiscount ? styles.sheetMoney : undefined}>
        <DiscountText discount={item.discount} currency={currency} />
        {fixedDiscount && <div className={styles.currencyCode}>{currency}</div>}
      </td>
      <td className={styles.sheetMoney}>
        <strong>{lineAmount}</strong>
        {lineAmount !== '—' && (
          <div className={styles.currencyCode}>{currency}</div>
        )}
      </td>
    </tr>
  );
}

function PaperSummary({
  document,
  remark,
  continued,
  totals,
}: {
  document: Sales.Document;
  remark?: string;
  continued?: boolean;
  totals?: boolean;
}) {
  const t = useText();
  const { currency, discount, totals: values } = document;
  const hasLineDiscount = Number(values.lineDiscountAmount) > 0;
  const hasOrderDiscount = Number(values.orderDiscountAmount) > 0;
  const total = money(values.totalAmount);
  return (
    <section className={styles.bottom}>
      <div data-order-note>
        {remark != null && (
          <>
            <strong data-note-label>
              {t(continued ? 'orderRemarkContinuation' : 'orderRemark')}
            </strong>
            <p className={styles.note} data-note-text>
              {remark}
            </p>
          </>
        )}
      </div>
      <dl className={styles.totals} data-summary-totals hidden={!totals}>
        <div>
          <dt>{t('original')}</dt>
          <dd>{money(values.originalAmount, currency)}</dd>
        </div>
        {hasLineDiscount && (
          <div>
            <dt>{t('lineDiscount')}</dt>
            <dd>−{money(values.lineDiscountAmount, currency)}</dd>
          </div>
        )}
        <div>
          <dt>{t('subtotal')}</dt>
          <dd>{money(values.subtotalAmount, currency)}</dd>
        </div>
        {(hasOrderDiscount || discount?.discountRate != null) && (
          <div>
            <dt>
              {t('orderDiscount')}
              {discount?.discountRate != null && (
                <>
                  {' '}
                  · <DiscountText discount={discount} />
                </>
              )}
            </dt>
            <dd>
              {hasOrderDiscount && '−'}
              {money(values.orderDiscountAmount, currency)}
            </dd>
          </div>
        )}
        <div className={styles.final}>
          <dt>{t('total')}</dt>
          <dd>
            {total !== '—' && (
              <>
                <small>{currencySymbol(currency)}</small>{' '}
              </>
            )}
            <strong
              className={total.length > 13 ? styles.longTotal : undefined}
            >
              {total}
            </strong>
          </dd>
        </div>
      </dl>
    </section>
  );
}

function PaperPage({
  document,
  first,
  page,
  count,
  children,
  bottom,
}: {
  document: Sales.Document;
  first: boolean;
  page?: number;
  count?: number;
  children?: ReactNode;
  bottom?: ReactNode;
}) {
  const t = useText();
  const { issuer, customer } = document;
  const recipient = [
    customer?.customerName,
    customer?.contactName,
    customer?.contactPhone,
  ].filter((value) => value?.trim());
  const address = customer?.shippingAddress?.trim();
  const number = document.quoteNumber || t('noNumber');
  return (
    <article className={styles.paper} data-quotation-paper>
      <div className={styles.body} data-paper-body>
        <header className={`${styles.header} ${first ? '' : styles.continued}`}>
          <div>
            <div className={styles.issuer}>
              {issuer.logoUrl && <img src={issuer.logoUrl} alt="" />}
              {issuer.name}
            </div>
            {first && issuer.contact && (
              <div className={styles.small}>{issuer.contact}</div>
            )}
          </div>
          <div className={styles.meta}>
            <h2>{document.title}</h2>
            <div className={styles.number}>{number}</div>
            <div className={styles.small}>{dateText(document.quotedAt)}</div>
          </div>
        </header>
        {first && (recipient.length > 0 || address) && (
          <div className={styles.recipient}>
            {recipient.length > 0 && (
              <>
                <div className={styles.small}>{t('recipient')}</div>
                <div>
                  {customer?.customerName?.trim() && (
                    <strong>{customer.customerName}</strong>
                  )}
                  <div>
                    {[customer?.contactName, customer?.contactPhone]
                      .filter((value) => value?.trim())
                      .join(' · ')}
                  </div>
                </div>
              </>
            )}
            {address && (
              <>
                <div className={styles.small}>{t('shippingAddress')}</div>
                <div>{address}</div>
              </>
            )}
          </div>
        )}
        <table className={styles.table}>
          <colgroup>
            {columns.map(({ label, width }) => (
              <col key={label} style={{ width: `${width}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map(({ label }) => (
                <th scope="col" key={label}>
                  {t(label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
        {bottom}
      </div>
      <footer className={styles.footer}>
        <span>
          {number} · {document.currency}
        </span>
        <span>
          {page} / {count}
        </span>
      </footer>
    </article>
  );
}

function paginate(measurement: HTMLElement, document: Sales.Document): Page[] {
  const [first, next] = [
    ...measurement.querySelectorAll<HTMLElement>('[data-paper-body]'),
  ];
  const [firstBody, nextBody] = [first, next].map(
    (body) => body.querySelector('tbody') as HTMLTableSectionElement,
  );
  const room = [first, next].map(
    (body) =>
      body.getBoundingClientRect().bottom -
      (body.querySelector('thead')?.getBoundingClientRect().bottom ?? 0) -
      2,
  );
  const rows = [...firstBody.rows];
  const continuation = nextBody.querySelector(
    '[data-continuation]',
  ) as HTMLTableRowElement;
  const summary = first.querySelector('section') as HTMLElement;
  const pages: Page[] = [{ rows: [] }];
  let used = 0;
  const page = () => pages[pages.length - 1];
  const remaining = () => room[pages.length === 1 ? 0 : 1] - used;
  function advance() {
    pages.push({ rows: [] });
    used = 0;
  }
  function measureRow(row: HTMLTableRowElement, text?: string) {
    const note = row.querySelector<HTMLElement>('[data-note-text]');
    const container = note?.parentElement;
    if (note && container) {
      container.hidden = !text;
      note.textContent = text ?? '';
    }
    return row.getBoundingClientRect().height;
  }
  function measureSummary(text: string, totals: boolean) {
    const note = summary.querySelector<HTMLElement>(
      '[data-note-text]',
    ) as HTMLElement;
    note.textContent = text;
    if (note.parentElement) note.parentElement.hidden = !text;
    const amounts = summary.querySelector<HTMLElement>(
      '[data-summary-totals]',
    ) as HTMLElement;
    amounts.hidden = !totals;
    return summary.getBoundingClientRect().height + 18;
  }
  function splitToFit(text: string, measure: (part: string) => number) {
    const characters = Array.from(text);
    let low = 0;
    let high = characters.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (measure(characters.slice(0, mid).join('')) <= remaining()) low = mid;
      else high = mid - 1;
    }
    const end = Math.max(1, low);
    return [
      characters.slice(0, end).join(''),
      characters.slice(end).join(''),
    ] as const;
  }
  document.items.forEach((item, index) => {
    let note = item.remark ?? '';
    const row = rows[index];
    const whole = measureRow(row, note);
    if (
      whole > remaining() &&
      (whole <= room[1] || measureRow(row) > remaining()) &&
      page().rows.length
    )
      advance();
    if (whole <= remaining()) {
      page().rows.push({ index, remark: note || undefined });
      used += whole;
      return;
    }
    if (!note) {
      page().rows.push({ index });
      used += measureRow(row);
      return;
    }
    const [part, rest] = splitToFit(note, (text) => measureRow(row, text));
    page().rows.push({ index, remark: part });
    used += measureRow(row, part);
    note = rest;
    while (note) {
      advance();
      const [chunk, tail] = splitToFit(note, (text) =>
        measureRow(continuation, text),
      );
      page().rows.push({ index, remark: chunk, continuation: true });
      used += measureRow(continuation, chunk);
      note = tail;
    }
  });
  let lastNote = document.remark ?? '';
  let continuedRemark = false;
  if (
    measureSummary(lastNote, true) > remaining() &&
    measureSummary(lastNote, true) <= room[1]
  )
    advance();
  while (lastNote && measureSummary(lastNote, true) > remaining()) {
    if (measureSummary('A', false) > remaining()) advance();
    const [chunk, tail] = splitToFit(lastNote, (text) =>
      measureSummary(text, false),
    );
    Object.assign(page(), { remark: chunk, continuedRemark });
    lastNote = tail;
    continuedRemark = true;
    advance();
  }
  Object.assign(page(), {
    totals: true,
    remark: lastNote || undefined,
    continuedRemark,
  });
  return pages;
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
  const [scale, setScale] = useState(1);
  const [pages, setPages] = useState<Page[]>([]);
  const measure = useRef<HTMLDivElement>(null);
  const docs = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const unnumbered = t('noNumber');
  useLayoutEffect(() => {
    const original = measure.current;
    if (!original) return;
    const scratch = original.cloneNode(true) as HTMLElement;
    original.after(scratch);
    try {
      setPages(paginate(scratch, document));
    } finally {
      scratch.remove();
    }
  }, [document, unnumbered]);
  useLayoutEffect(() => {
    const element = docs.current;
    const frame = viewport.current;
    const tools = toolbar.current;
    if (!element || !frame || !tools) return;
    const resize = () => {
      const availableHeight = Math.max(
        1,
        frame.clientHeight - tools.offsetHeight - 28,
      );
      setScale(
        Math.min(
          1,
          element.clientWidth / paperWidth,
          shot ? availableHeight / paperHeight : 1,
        ),
      );
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    observer.observe(element);
    observer.observe(tools);
    return () => observer.disconnect();
  }, [shot]);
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
        ref={toolbar}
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
      <div className={styles.documents} ref={docs}>
        {pages.map((page, index) => (
          <div
            className={styles.frame}
            // biome-ignore lint/suspicious/noArrayIndexKey: Page numbers define the displayed paper positions.
            key={`page-${index + 1}`}
            style={{ width: paperWidth * scale, height: paperHeight * scale }}
          >
            <div
              className={styles.scaled}
              style={{ transform: `scale(${scale})` }}
            >
              <PaperPage
                document={document}
                first={index === 0}
                page={index + 1}
                count={pages.length}
                bottom={
                  (page.remark || page.totals) && (
                    <PaperSummary
                      document={document}
                      remark={page.remark}
                      continued={page.continuedRemark}
                      totals={page.totals}
                    />
                  )
                }
              >
                {page.rows.map((piece) => (
                  <PaperLine
                    {...piece}
                    key={piece.index}
                    item={document.items[piece.index]}
                    currency={document.currency}
                  />
                ))}
              </PaperPage>
            </div>
          </div>
        ))}
      </div>
      <div className={styles.measure} ref={measure} aria-hidden="true">
        <PaperPage
          document={document}
          first
          bottom={
            <PaperSummary
              document={document}
              remark={document.remark ?? ''}
              totals
            />
          }
        >
          {document.items.map((item, index) => (
            <PaperLine
              // biome-ignore lint/suspicious/noArrayIndexKey: The server document is ordered and allows duplicate SKUs.
              key={`${index}-${item.skuCode}`}
              item={item}
              index={index}
              remark={item.remark ?? undefined}
              currency={document.currency}
            />
          ))}
        </PaperPage>
        <PaperPage document={document} first={false}>
          {document.items.length > 0 && (
            <PaperLine
              index={0}
              item={document.items[0]}
              currency={document.currency}
              remark="A"
              continuation
            />
          )}
        </PaperPage>
      </div>
    </div>,
    window.document.body,
  );
}
