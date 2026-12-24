import { PictureOutlined } from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { history, useAccess } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Empty,
  Input,
  Modal,
  Radio,
  Tag,
} from 'antd';
import dayjs from 'dayjs';
import {
  Bookmark,
  Eye,
  Layers,
  Plus,
  Repeat2,
  Save,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useFieldStyles } from '@/components/Field/index.style';
import WorkspacePage from '@/components/WorkspacePage';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import {
  createQuotation,
  listQuotationSkus,
  previewQuotation,
  updateQuotation,
} from '@/services/sales/quotation';
import {
  applyTemplate,
  saveTemplate,
} from '@/services/sales/quotationTemplate';
import { DiscountControl } from '../shared/DiscountControl';
import {
  calculate,
  type Draft,
  type DraftLine,
  decimalText,
  foldToRate,
  getCurrency,
  replaceWithTemplate,
  selectLine,
  templateFromDraft,
  toForm,
} from '../shared/model';
import SkuPicker from '../shared/SkuPicker';
import { useStyles } from '../shared/style';
import TemplateChooser from '../shared/TemplateChooser';
import {
  customerFields,
  dateText,
  errorMessage,
  Field,
  GridTable,
  money,
  Panel,
  quoteDetailPath,
  quotePath,
  scopes,
  Totals,
  taipei,
  templatePermission,
  useLeave,
  useText,
} from '../shared/ui';
import QuotationPaper from './QuotationPaper';

const iconSize = 16;

export default function QuotationEditor({
  initial,
  mode,
  quoteNumber,
  sourceQuoteNumber,
  back,
  initialError,
  canQuery,
}: {
  initial: Draft;
  mode: 'edit' | 'copy' | 'new';
  quoteNumber?: string | null;
  sourceQuoteNumber?: string | null;
  back: string;
  initialError?: unknown;
  canQuery: boolean;
}) {
  const t = useText();
  const { styles } = useStyles();
  const { styles: fieldStyles } = useFieldStyles();
  const { modal, message } = App.useApp();
  const { hasPermission } = useAccess();
  const client = useQueryClient();
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [titleOrRemarkEdited, setTitleOrRemarkEdited] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState<'preview' | 'save' | 'apply'>();
  const [error, setError] = useState(
    initialError ? errorMessage(initialError, t('operationFailed')) : '',
  );
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [paper, setPaper] = useState<Sales.Document>();
  const [saved, setSaved] = useState(false);
  const [picker, setPicker] = useState<{ replace?: string }>();
  const [templateDialog, setTemplateDialog] = useState<
    'chooser' | { scope: Sales.Scope; id: Sales.Id }
  >();
  const templateTriggerRef = useRef<HTMLElement | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const { cancel, allowNavigation } = useLeave(
    dirty && !saved,
    back,
    Boolean(busy) || savingTemplate,
  );
  const editing = mode === 'edit';
  const applying = busy === 'apply';
  const currency = getCurrency(draft);
  const computed = calculate(draft);
  const templateCreators = scopes.filter((scope) =>
    hasPermission(templatePermission(scope, 'create')),
  );
  const canChooseTemplate = scopes.some((scope) =>
    hasPermission(templatePermission(scope, 'query')),
  );

  const change = (next: (previous: Draft) => Draft) => {
    setDraft(next);
    setDirty(true);
    setError('');
  };
  const changeLine = (key: string, next: (previous: DraftLine) => DraftLine) =>
    change((previous) => ({
      ...previous,
      lines: previous.lines.map((line) =>
        line.key === key ? next(line) : line,
      ),
    }));
  const remove = (key: string) => {
    change((previous) => ({
      ...previous,
      lines: previous.lines.filter((line) => line.key !== key),
    }));
    setConflicts((previous) => previous.filter((item) => item !== key));
  };
  const refresh = async (line: DraftLine) => {
    try {
      const current = (
        await listQuotationSkus({ skuId: line.skuId, pageNum: 1 })
      ).records[0];
      if (!current || current.referenceSaleCurrency !== currency) {
        modal.warning({
          title: t('refreshLine'),
          width: 520,
          content: current
            ? t('skuCurrencyChanged', {
                currency: current.referenceSaleCurrency,
              })
            : t('skuUnavailable'),
          okText: t('replaceSku'),
          onOk: () => setPicker({ replace: line.key }),
        });
        return;
      }
      const rows = [
        [
          t('referencePrice'),
          money(line.price, line.currency),
          money(current.referenceSalePrice, current.referenceSaleCurrency),
        ],
        [t('currency'), line.currency, current.referenceSaleCurrency],
        [
          t('skuSpec'),
          [line.model, line.specification].filter(Boolean).join(' · '),
          [current.model, current.specificationText]
            .filter(Boolean)
            .join(' · '),
        ],
        [
          t('unitPrecision'),
          `${line.unit} / ${line.scale}`,
          `${current.unitName} / ${current.quantityScale}`,
        ],
      ];
      modal.confirm({
        title: t('refreshTitle'),
        width: 520,
        okText: t('refreshConfirm'),
        cancelText: t('cancel'),
        content: (
          <GridTable
            headers={[t('changedField'), t('draftValue'), t('latestValue')]}
          >
            {rows.map(([label, before, after]) => (
              <tr key={label}>
                <td>{label}</td>
                <td>{before || '—'}</td>
                <td>
                  <strong>{after || '—'}</strong>
                </td>
              </tr>
            ))}
          </GridTable>
        ),
        onOk: () => {
          changeLine(line.key, (previous) => selectLine(current, previous));
          setConflicts((previous) =>
            previous.filter((item) => item !== line.key),
          );
        },
      });
    } catch (reason) {
      setError(errorMessage(reason, t('operationFailed')));
    }
  };

  const submit = async (save: boolean) => {
    if (busy || saved) return;
    setSubmitted(true);
    if (
      !draft.title.trim() ||
      !draft.quotedAt ||
      !computed.valid ||
      conflicts.length ||
      draft.lines.some((line) => line.currency !== currency)
    ) {
      setError(
        t(
          !draft.lines.length
            ? 'linesRequired'
            : conflicts.length
              ? 'skuChanged'
              : draft.lines.some((line) => line.currency !== currency)
                ? 'currencyConflict'
                : 'checkFields',
        ),
      );
      return;
    }
    setBusy(save ? 'save' : 'preview');
    setError('');
    const form = toForm(draft);
    try {
      if (!save) {
        setPaper(await previewQuotation(form, editing));
        return;
      }
      const result = editing
        ? await updateQuotation(form)
        : await createQuotation(form);
      const number = result.quoteNumber;
      setSaved(true);
      setDirty(false);
      allowNavigation();
      void client.invalidateQueries({ queryKey: ['quotations'] });
      message.success(t('quoteSaved', { number: number ?? '' }));
      if (canQuery) history.replace(quoteDetailPath(String(result.id)));
      else setPaper(result);
    } catch (reason) {
      setPaper(undefined);
      const serverMessage = errorMessage(reason, t('operationFailed'));
      const position = serverMessage.match(
        /第\s*(\d+)\s*行|(?:line|row)\s*#?\s*(\d+)/i,
      );
      const line = position
        ? draft.lines[Number(position[1] ?? position[2]) - 1]
        : undefined;
      if (
        line &&
        /变更|變更|变动|變動|变化|變化|不可用|changed|unavailable|refresh|version/i.test(
          serverMessage,
        )
      ) {
        setConflicts((previous) => [...new Set([...previous, line.key])]);
      }
      setError(serverMessage);
    } finally {
      setBusy(undefined);
    }
  };

  const apply = async (scope: Sales.Scope, id: Sales.Id) => {
    const keepOrderRemark = typeof templateDialog === 'object';
    setBusy('apply');
    try {
      const template = await applyTemplate(scope, id);
      change((previous) =>
        replaceWithTemplate(previous, template, { keepOrderRemark }),
      );
      setConflicts([]);
      setSubmitted(false);
      message.success(t('applied'));
    } catch (reason) {
      setError(errorMessage(reason, t('operationFailed')));
    } finally {
      setTemplateDialog(undefined);
      setBusy(undefined);
    }
  };

  const openTemplateSave = () => {
    if (
      !draft.title.trim() ||
      !draft.lines.length ||
      [draft.discount, ...draft.lines.map((line) => line.discount)].some(
        (discount) =>
          discount.mode === 'fold' && foldToRate(discount.value) === undefined,
      )
    ) {
      setSubmitted(true);
      setError(
        t(
          !draft.lines.length
            ? 'linesRequired'
            : !draft.title.trim()
              ? 'titleRequired'
              : 'foldInvalid',
        ),
      );
      setPaper(undefined);
      return;
    }
    setSavingTemplate(true);
  };

  const displayDate = draft.quotedAt
    ? dayjs(dateText(draft.quotedAt), 'YYYY-MM-DD HH:mm')
    : null;
  return (
    <>
      <WorkspacePage
        title={t(editing ? 'editQuote' : 'newQuote')}
        subtitle={
          quoteNumber
            ? `${t('quoteNumber')} ${quoteNumber}`
            : mode === 'copy' && sourceQuoteNumber
              ? t('copySubtitle', { number: sourceQuoteNumber })
              : t('numberPending')
        }
        actions={
          <>
            <Button onClick={cancel} disabled={Boolean(busy)}>
              {t(saved ? 'back' : 'cancel')}
            </Button>
            <Button
              icon={<Eye size={iconSize} />}
              loading={busy === 'preview'}
              disabled={saved || Boolean(busy && busy !== 'preview')}
              onClick={() => void submit(false)}
            >
              {t('preview')}
            </Button>
            <Button
              type="primary"
              icon={<Save size={iconSize} />}
              loading={busy === 'save'}
              disabled={saved || Boolean(busy && busy !== 'save')}
              onClick={() => void submit(true)}
            >
              {t('saveQuote')}
            </Button>
          </>
        }
      >
        {mode === 'copy' && (
          <Alert showIcon type="info" title={t('copyHint')} />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <div className={styles.quoteColumns}>
          <div className={styles.stack}>
            <Panel title={t('info')}>
              <div className={styles.fields}>
                <Field
                  required
                  label={t('title')}
                  error={
                    submitted && !draft.title.trim()
                      ? t('titleRequired')
                      : undefined
                  }
                >
                  {(id) => (
                    <Input
                      id={id}
                      maxLength={256}
                      value={draft.title}
                      status={
                        submitted && !draft.title.trim() ? 'error' : undefined
                      }
                      onChange={(event) => {
                        setTitleOrRemarkEdited(true);
                        change((previous) => ({
                          ...previous,
                          title: event.target.value,
                        }));
                      }}
                    />
                  )}
                </Field>
                <Field
                  required
                  label={t('date')}
                  error={
                    submitted && !draft.quotedAt ? t('dateRequired') : undefined
                  }
                >
                  {(id) => (
                    <DatePicker
                      id={id}
                      showTime={{ format: 'HH:mm' }}
                      format="YYYY-MM-DD HH:mm"
                      value={displayDate}
                      status={
                        submitted && !draft.quotedAt ? 'error' : undefined
                      }
                      onChange={(value) =>
                        change((previous) => ({
                          ...previous,
                          quotedAt: value
                            ? dayjs
                                .tz(value.format('YYYY-MM-DD HH:mm:ss'), taipei)
                                .format()
                            : '',
                        }))
                      }
                    />
                  )}
                </Field>
              </div>
            </Panel>
            <Panel title={t('customer')} hint={t('customerHint')}>
              <div className={`${styles.fields} ${styles.customers}`}>
                {(Object.keys(customerFields) as (keyof Sales.Customer)[]).map(
                  (field) => (
                    <Field key={field} label={t(field)}>
                      {(id) => (
                        <Input
                          id={id}
                          type={field === 'contactPhone' ? 'tel' : 'text'}
                          maxLength={customerFields[field]}
                          value={draft.customer[field] ?? ''}
                          onChange={(event) =>
                            change((previous) => ({
                              ...previous,
                              customer: {
                                ...previous.customer,
                                [field]: event.target.value,
                              },
                            }))
                          }
                        />
                      )}
                    </Field>
                  ),
                )}
              </div>
            </Panel>
            <section className={styles.panel}>
              <div className={styles.section}>
                <div className="flex flex-wrap items-center gap-2">
                  <h2>{t('lines')}</h2>
                  {currency ? (
                    <Tag color="blue">
                      {t(editing ? 'lockedCurrency' : 'quoteCurrency', {
                        currency,
                      })}
                    </Tag>
                  ) : (
                    <span className={styles.muted}>{t('firstCurrency')}</span>
                  )}
                  <span className={styles.muted}>
                    {t('lineCount', { count: draft.lines.length })}
                  </span>
                  {draft.lines.length > 0 && (
                    <span className={styles.muted}>{t('noteVisibleHint')}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!editing && canChooseTemplate && (
                    <Button
                      icon={<Layers size={iconSize} />}
                      disabled={saved}
                      onClick={(event) => {
                        templateTriggerRef.current = event.currentTarget;
                        setTemplateDialog('chooser');
                      }}
                    >
                      {t('apply')}
                    </Button>
                  )}
                  <Button
                    icon={<Plus size={iconSize} />}
                    disabled={saved}
                    onClick={() => setPicker({})}
                  >
                    {t('addSku')}
                  </Button>
                </div>
              </div>
              {draft.lines.length ? (
                <div className={styles.quoteLines}>
                  <div className={styles.quoteEditHead} aria-hidden="true">
                    <span>#</span>
                    <span>{t('productInfo')}</span>
                    <span>
                      {t('price')} ({currency || '—'})
                    </span>
                    <span>{t('quantity')}</span>
                    <span>{t('discount')}</span>
                    <span>{t('amount')}</span>
                    <span>{t('actions')}</span>
                  </div>
                  {draft.lines.map((line, index) => {
                    const result = computed.lines[index];
                    const position = index + 1;
                    const quantityError =
                      !result.quantityValid &&
                      (submitted || line.quantity !== '')
                        ? t('quantityInvalid')
                        : undefined;
                    const discountError =
                      result.error && (submitted || line.discount.value)
                        ? t(result.error)
                        : undefined;
                    return (
                      <article
                        key={line.key}
                        className={styles.quoteEditLine}
                        aria-label={t('lineItem', { line: position })}
                      >
                        <span className={styles.quoteEditIndex}>
                          {String(position).padStart(2, '0')}
                        </span>
                        <div className={styles.quoteEditInfo}>
                          <div className={styles.quoteEditImage}>
                            <QuoteLineImage
                              images={line.images}
                              name={line.name}
                            />
                          </div>
                          <div className={styles.quoteEditProduct}>
                            <strong>{line.name}</strong>
                            {(line.code || line.model) && (
                              <span className={`${styles.muted} font-mono`}>
                                {[line.code, line.model]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                            {(line.specification || line.sourceItemId) && (
                              <span className={styles.muted}>
                                {[
                                  line.specification,
                                  line.sourceItemId && t('historical'),
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className={styles.quoteEditPrice}>
                          <span className={styles.quoteEditLabel}>
                            {t('price')}
                          </span>
                          <div>{money(line.price, line.currency)}</div>
                        </div>
                        <div className={styles.quoteEditQuantity}>
                          <label
                            className={styles.quoteEditLabel}
                            htmlFor={`qty-${line.key}`}
                          >
                            {t('quantity')}
                          </label>
                          <div
                            className={styles.quoteQtyControl}
                            data-invalid={Boolean(quantityError)}
                          >
                            <Input
                              id={`qty-${line.key}`}
                              aria-label={t('lineQuantity', { line: position })}
                              inputMode="decimal"
                              maxLength={32}
                              title={
                                line.scale
                                  ? t('scale', { count: line.scale })
                                  : t('integer')
                              }
                              value={line.quantity}
                              status={quantityError ? 'error' : undefined}
                              onChange={(event) =>
                                changeLine(line.key, (previous) => ({
                                  ...previous,
                                  quantity: event.target.value,
                                }))
                              }
                            />
                            <span
                              className={styles.quoteQtyUnit}
                              aria-hidden="true"
                            >
                              {line.unit}
                            </span>
                          </div>
                          {quantityError && (
                            <div role="alert" className={fieldStyles.error}>
                              {quantityError}
                            </div>
                          )}
                        </div>
                        <div className={styles.quoteEditDiscount}>
                          <span className={styles.quoteEditLabel}>
                            {t('discount')}
                          </span>
                          <DiscountControl
                            value={line.discount}
                            currency={line.currency}
                            line={position}
                            error={discountError}
                            onChange={(discount) =>
                              changeLine(line.key, (previous) => ({
                                ...previous,
                                discount,
                              }))
                            }
                          />
                        </div>
                        <div className={styles.quoteEditAmount}>
                          <span className={styles.quoteEditLabel}>
                            {t('amount')}
                          </span>
                          <strong>
                            {money(
                              result.amount === undefined
                                ? undefined
                                : decimalText(result.amount),
                              line.currency,
                            )}
                          </strong>
                          {result.original !== undefined &&
                            result.amount !== undefined &&
                            result.original !== result.amount && (
                              <span className={styles.quoteAmountSub}>
                                {t('originalShort', {
                                  amount: money(
                                    decimalText(result.original),
                                    line.currency,
                                  ),
                                })}
                              </span>
                            )}
                        </div>
                        <div className={styles.quoteEditActions}>
                          <Button
                            aria-label={t('replace', { line: position })}
                            title={t('replace', { line: position })}
                            icon={<Repeat2 size={iconSize} />}
                            onClick={() => setPicker({ replace: line.key })}
                          />
                          <Button
                            aria-label={t('remove', { line: position })}
                            title={t('remove', { line: position })}
                            danger
                            icon={<Trash2 size={iconSize} />}
                            onClick={() => remove(line.key)}
                          />
                        </div>
                        <div className={styles.quoteEditNote}>
                          <span>{t('lineRemarkLabel')}</span>
                          <Input.TextArea
                            aria-label={t('lineRemark', { line: position })}
                            value={line.remark}
                            rows={1}
                            style={{
                              height: 36,
                              minHeight: 36,
                              resize: 'vertical',
                            }}
                            maxLength={1024}
                            placeholder={t('lineRemarkPlaceholder')}
                            onChange={(event) =>
                              changeLine(line.key, (previous) => ({
                                ...previous,
                                remark: event.target.value,
                              }))
                            }
                          />
                        </div>
                        {conflicts.includes(line.key) && (
                          <div className={styles.quoteEditConflict}>
                            <span className={fieldStyles.error}>
                              {t('skuChanged')}
                            </span>
                            <Button
                              size="small"
                              type="link"
                              onClick={() => void refresh(line)}
                            >
                              {t('refreshLine')}
                            </Button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <>
                      {t('noLines')}
                      <div className={styles.muted}>{t('noLinesHint')}</div>
                    </>
                  }
                />
              )}
            </section>
          </div>
          <aside className={`${styles.stack} ${styles.quoteSummary}`}>
            <Panel title={t('summary')}>
              <div className="mt-4 grid gap-1.5">
                <strong>{t('orderDiscount')}</strong>
                <DiscountControl
                  value={draft.discount}
                  currency={currency}
                  error={
                    computed.orderError && (submitted || draft.discount.value)
                      ? t(computed.orderError)
                      : undefined
                  }
                  onChange={(discount) =>
                    change((previous) => ({ ...previous, discount }))
                  }
                />
              </div>
              <Totals values={computed.totals} currency={currency} />
              {!editing && templateCreators.length > 0 && (
                <Button
                  className="mt-4"
                  icon={<Bookmark size={iconSize} />}
                  onClick={openTemplateSave}
                >
                  {t('saveAs')}
                </Button>
              )}
            </Panel>
            <Panel title={t('orderRemark')}>
              <div className={`mt-2 ${styles.muted}`}>{t('remarkHint')}</div>
              <Input.TextArea
                className="mt-2"
                aria-label={t('orderRemark')}
                rows={3}
                style={{ height: 75 }}
                placeholder={t('remarkPlaceholder')}
                maxLength={1024}
                value={draft.remark}
                onChange={(event) => {
                  setTitleOrRemarkEdited(true);
                  change((previous) => ({
                    ...previous,
                    remark: event.target.value,
                  }));
                }}
              />
            </Panel>
          </aside>
        </div>
      </WorkspacePage>
      {picker && (
        <SkuPicker
          currency={currency}
          replace={Boolean(picker.replace)}
          onCancel={() => setPicker(undefined)}
          onSelect={(products) => {
            const replacement = picker.replace;
            if (replacement) {
              changeLine(replacement, (previous) =>
                selectLine(products[0], previous),
              );
              setConflicts((previous) =>
                previous.filter((item) => item !== replacement),
              );
            } else
              change((previous) => ({
                ...previous,
                lines: [
                  ...previous.lines,
                  ...products.map((product) => selectLine(product)),
                ],
              }));
            setPicker(undefined);
          }}
        />
      )}
      {templateDialog === 'chooser' ? (
        <TemplateChooser
          busy={applying}
          onCancel={() => setTemplateDialog(undefined)}
          onApply={(scope, id) => {
            if (
              draft.lines.length ||
              titleOrRemarkEdited ||
              draft.discount.mode !== 'none'
            ) {
              setTemplateDialog({ scope, id });
            } else void apply(scope, id);
          }}
        />
      ) : templateDialog ? (
        <TemplateReplaceModal
          applying={applying}
          trigger={templateTriggerRef.current}
          onCancel={() => setTemplateDialog(undefined)}
          onConfirm={() => void apply(templateDialog.scope, templateDialog.id)}
        />
      ) : null}
      {paper && (
        <QuotationPaper
          document={paper}
          backLabel={t(saved ? 'backList' : 'backEdit')}
          onBack={() => {
            if (saved) history.replace(quotePath);
            else setPaper(undefined);
          }}
          onSave={saved ? undefined : () => void submit(true)}
          saving={busy === 'save'}
          onSaveTemplate={
            !editing && templateCreators.length ? openTemplateSave : undefined
          }
        />
      )}
      {savingTemplate && (
        <SaveAsModal
          draft={draft}
          scopes={templateCreators}
          onClose={() => setSavingTemplate(false)}
        />
      )}
    </>
  );
}

function QuoteLineImage({
  images,
  name,
}: {
  images?: Sales.SkuOption['images'];
  name: string;
}) {
  const t = useText();
  const ordered = [...(images ?? [])].sort(
    (left, right) =>
      Number(Boolean(right.isCover)) - Number(Boolean(left.isCover)),
  );
  const candidates = [
    ...ordered.filter((image) => image.url && image.imageSource !== 'PRODUCT'),
    ...ordered.filter((image) => image.url && image.imageSource === 'PRODUCT'),
  ].map((image) => image.url as string);
  const [failed, setFailed] = useState<string[]>([]);
  const current = candidates.find((url) => !failed.includes(url));
  if (current)
    return (
      <img
        src={current}
        alt={name}
        loading="lazy"
        onError={() =>
          setFailed((previous) =>
            previous.includes(current) ? previous : [...previous, current],
          )
        }
      />
    );
  return (
    <span role="img" aria-label={t('noImage')}>
      <PictureOutlined aria-hidden="true" />
      <span aria-hidden="true">{t('noImage')}</span>
    </span>
  );
}

function TemplateReplaceModal({
  applying,
  trigger,
  onCancel,
  onConfirm,
}: {
  applying: boolean;
  trigger: HTMLElement | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useText();
  const { styles } = useStyles();
  useRestoreFocus(undefined, trigger);
  return (
    <Modal
      open
      width={520}
      className={styles.templateConfirm}
      title={t('applyConfirm')}
      cancelText={t('cancel')}
      okText={t('applyConfirmAction')}
      closable={{ disabled: applying }}
      mask={{ closable: false }}
      confirmLoading={applying}
      cancelButtonProps={{ disabled: applying }}
      onCancel={onCancel}
      onOk={onConfirm}
    >
      {t('applyHint')}
    </Modal>
  );
}

function SaveAsModal({
  draft,
  scopes: available,
  onClose,
}: {
  draft: Draft;
  scopes: Sales.Scope[];
  onClose: () => void;
}) {
  const t = useText();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  useRestoreFocus();
  const [name, setName] = useState('');
  const [scope, setScope] = useState(available[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const hasFixedDiscount =
    draft.discount.mode === 'fixed' ||
    draft.lines.some((line) => line.discount.mode === 'fixed');
  return (
    <Modal
      open
      title={t('saveAs')}
      width={520}
      okText={t('saveTemplate')}
      confirmLoading={loading}
      zIndex={1300}
      onCancel={loading ? undefined : onClose}
      onOk={async () => {
        if (loading) return;
        if (!name.trim()) {
          setError(t('templateNameRequired'));
          return;
        }
        setLoading(true);
        setError('');
        try {
          await saveTemplate(scope, templateFromDraft(draft, name));
          void client.invalidateQueries({
            queryKey: ['quotation-templates', scope],
          });
          message.success(t('templateSaved'));
          onClose();
        } catch (reason) {
          setError(errorMessage(reason, t('operationFailed')));
        } finally {
          setLoading(false);
        }
      }}
    >
      <div className={styles.stack}>
        <Field label={t('templateName')} required>
          {(id) => (
            <Input
              id={id}
              value={name}
              maxLength={128}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Field label={t('templateScope')}>
          {(id) => (
            <Radio.Group
              id={id}
              value={scope}
              className="flex flex-wrap gap-2"
              onChange={(event) => setScope(event.target.value)}
            >
              {available.map((value) => (
                <Radio
                  key={value}
                  value={value}
                  className={`${styles.saveScopeChoice} ${
                    scope === value ? styles.saveScopeChoiceSelected : ''
                  }`}
                >
                  {t(value)}
                </Radio>
              ))}
            </Radio.Group>
          )}
        </Field>
        <div className={styles.muted}>
          {t('saveAsSummary', {
            title: draft.title || '—',
            count: draft.lines.length,
          })}
        </div>
        <div className={styles.muted}>{t('saveAsHint')}</div>
        {hasFixedDiscount && (
          <Alert showIcon type="info" title={t('saveAsFixedExcluded')} />
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
