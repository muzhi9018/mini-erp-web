import { ExclamationCircleOutlined, PictureOutlined } from '@ant-design/icons';
import { type ProColumns, ProTable } from '@ant-design/pro-components';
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
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import quotationZh from '@/locales/zh-CN/quotation';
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
  money,
  Panel,
  quoteDetailPath,
  quotePath,
  scopes,
  Totals,
  taipei,
  templatePermission,
  useLeave,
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
  const t = useI18n();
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
    initialError
      ? errorMessage(initialError, t('quotation.operationFailed', '操作失败'))
      : '',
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
    'quotation',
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
          centered: true,
          width: 416,
          maskClosable: false,
          title: t('quotation.refreshLine', '刷新此行'),
          content: current
            ? t(
                'quotation.skuCurrencyChanged',
                '最新售价币种为 {currency}，请选择本单币种的商品或移除此行。',
                {
                  currency: current.referenceSaleCurrency,
                },
              )
            : t(
                'quotation.skuUnavailable',
                '该 SKU 当前不可用，请替换商品或移除此行。',
              ),
          okText: t('quotation.replaceSku', '替换商品'),
          onOk: () => setPicker({ replace: line.key }),
        });
        return;
      }
      const rows = [
        {
          label: t('quotation.referencePrice', '参考售价'),
          before: money(line.price, line.currency),
          after: money(
            current.referenceSalePrice,
            current.referenceSaleCurrency,
          ),
        },
        {
          label: t('quotation.currency', '售价币种'),
          before: line.currency,
          after: current.referenceSaleCurrency,
        },
        {
          label: t('quotation.skuSpec', '商品 / 型号规格'),
          before: [line.model, line.specification].filter(Boolean).join(' · '),
          after: [current.model, current.specificationText]
            .filter(Boolean)
            .join(' · '),
        },
        {
          label: t('quotation.unitPrecision', '单位 / 精度'),
          before: `${line.unit} / ${line.scale}`,
          after: `${current.unitName} / ${current.quantityScale}`,
        },
      ];
      const refreshColumns: ProColumns<(typeof rows)[number]>[] = [
        {
          title: t('quotation.changedField', '变更项'),
          dataIndex: 'label',
          key: 'label',
        },
        {
          title: t('quotation.draftValue', '当前草稿'),
          dataIndex: 'before',
          key: 'before',
          render: (_, row) => row.before || '—',
        },
        {
          title: t('quotation.latestValue', '最新商品资料'),
          dataIndex: 'after',
          key: 'after',
          render: (_, row) => <strong>{row.after || '—'}</strong>,
        },
      ];
      modal.confirm({
        centered: true,
        width: 416,
        maskClosable: false,
        title: t('quotation.refreshTitle', '确认使用最新商品资料'),
        okText: t('quotation.refreshConfirm', '确认刷新'),
        cancelText: t('quotation.cancel', '取消'),
        content: (
          <ProTable<(typeof rows)[number]>
            rowKey="label"
            size="small"
            columns={refreshColumns}
            dataSource={rows}
            search={false}
            options={false}
            dateFormatter="string"
            pagination={false}
            toolBarRender={false}
            cardProps={false}
          />
        ),
        onOk: () => {
          changeLine(line.key, (previous) => selectLine(current, previous));
          setConflicts((previous) =>
            previous.filter((item) => item !== line.key),
          );
        },
      });
    } catch (reason) {
      setError(
        errorMessage(reason, t('quotation.operationFailed', '操作失败')),
      );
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
        !draft.lines.length
          ? t('quotation.linesRequired', '请至少添加一行可报价商品。')
          : conflicts.length
            ? t('quotation.skuChanged', '商品资料已变化')
            : draft.lines.some((line) => line.currency !== currency)
              ? t('quotation.currencyConflict', '所有商品须使用同一售价币种。')
              : t('quotation.checkFields', '请检查表单中标记的字段。'),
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
      message.success(
        t('quotation.quoteSaved', '报价单已保存 · {number}', {
          number: number ?? '',
        }),
      );
      if (canQuery) history.replace(quoteDetailPath(String(result.id)));
      else setPaper(result);
    } catch (reason) {
      setPaper(undefined);
      const serverMessage = errorMessage(
        reason,
        t('quotation.operationFailed', '操作失败'),
      );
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
      message.success(t('quotation.applied', '已套用模板'));
    } catch (reason) {
      setError(
        errorMessage(reason, t('quotation.operationFailed', '操作失败')),
      );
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
        !draft.lines.length
          ? t('quotation.linesRequired', '请至少添加一行可报价商品。')
          : !draft.title.trim()
            ? t('quotation.titleRequired', '请输入报价标题。')
            : t('quotation.foldInvalid', '请输入 0 至 10 折，最多三位小数。'),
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
        title={
          editing
            ? t('quotation.editQuote', '修改报价单')
            : t('quotation.newQuote', '新建报价单')
        }
        subtitle={
          quoteNumber
            ? `${t('quotation.quoteNumber', '单号')} ${quoteNumber}`
            : mode === 'copy' && sourceQuoteNumber
              ? t('quotation.copySubtitle', '复制自 {number} · 未编号', {
                  number: sourceQuoteNumber,
                })
              : t('quotation.numberPending', '未编号 · 保存后生成正式单号')
        }
        actions={
          <>
            <Button onClick={cancel} disabled={Boolean(busy)}>
              {saved
                ? t('quotation.back', '返回')
                : t('quotation.cancel', '取消')}
            </Button>
            <Button
              icon={<Eye size={iconSize} />}
              loading={busy === 'preview'}
              disabled={saved || Boolean(busy && busy !== 'preview')}
              onClick={() => void submit(false)}
            >
              {t('quotation.preview', '预览客户版')}
            </Button>
            <Button
              type="primary"
              icon={<Save size={iconSize} />}
              loading={busy === 'save'}
              disabled={saved || Boolean(busy && busy !== 'save')}
              onClick={() => void submit(true)}
            >
              {t('quotation.saveQuote', '保存报价单')}
            </Button>
          </>
        }
      >
        {mode === 'copy' && (
          <Alert
            showIcon
            type="info"
            title={t(
              'quotation.copyHint',
              '带入原报价的商品快照、单价和交易条件。替换商品时将读取当前资料。',
            )}
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <div className={styles.quoteColumns}>
          <div className={styles.stack}>
            <Panel title={t('quotation.info', '报价信息')}>
              <div className={styles.fields}>
                <Field
                  required
                  label={t('quotation.title', '报价标题')}
                  error={
                    submitted && !draft.title.trim()
                      ? t('quotation.titleRequired', '请输入报价标题。')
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
                  label={t('quotation.date', '报价时间')}
                  error={
                    submitted && !draft.quotedAt
                      ? t('quotation.dateRequired', '请选择报价时间。')
                      : undefined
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
            <Panel
              title={t('quotation.customer', '客户资料')}
              hint={t('quotation.customerHint', '选填 · 客户版可见')}
            >
              <div className={`${styles.fields} ${styles.customers}`}>
                {(Object.keys(customerFields) as (keyof Sales.Customer)[]).map(
                  (field) => (
                    <Field
                      key={field}
                      label={t(
                        `quotation.${field}`,
                        (quotationZh as Record<string, string>)[field],
                      )}
                    >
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
                  <h2>{t('quotation.lines', '商品明细')}</h2>
                  {currency ? (
                    <Tag color="blue">
                      {editing
                        ? t('quotation.lockedCurrency', '{currency} 原单币种', {
                            currency,
                          })
                        : t('quotation.quoteCurrency', '{currency} 报价币种', {
                            currency,
                          })}
                    </Tag>
                  ) : (
                    <span className={styles.muted}>
                      {t('quotation.firstCurrency', '首条商品确定币种')}
                    </span>
                  )}
                  <span className={styles.muted}>
                    {t('quotation.lineCount', '{count} 行', {
                      count: draft.lines.length,
                    })}
                  </span>
                  {draft.lines.length > 0 && (
                    <span className={styles.muted}>
                      {t('quotation.noteVisibleHint', '备注在客户版可见')}
                    </span>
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
                      {t('quotation.apply', '套用模板')}
                    </Button>
                  )}
                  <Button
                    icon={<Plus size={iconSize} />}
                    disabled={saved}
                    onClick={() => setPicker({})}
                  >
                    {t('quotation.addSku', '添加商品')}
                  </Button>
                </div>
              </div>
              {draft.lines.length ? (
                <div className={styles.quoteLines}>
                  <div className={styles.quoteEditHead} aria-hidden="true">
                    <span>#</span>
                    <span>{t('quotation.productInfo', '商品信息')}</span>
                    <span>
                      {t('quotation.price', '单价')} ({currency || '—'})
                    </span>
                    <span>{t('quotation.quantity', '数量')}</span>
                    <span>{t('quotation.discount', '优惠')}</span>
                    <span>{t('quotation.amount', '金额')}</span>
                    <span>{t('quotation.actions', '操作')}</span>
                  </div>
                  {draft.lines.map((line, index) => {
                    const result = computed.lines[index];
                    const position = index + 1;
                    const quantityError =
                      !result.quantityValid &&
                      (submitted || line.quantity !== '')
                        ? t(
                            'quotation.quantityInvalid',
                            '数量须大于 0，最多 14 位整数，并符合 SKU 的小数精度。',
                          )
                        : undefined;
                    const discountError =
                      result.error && (submitted || line.discount.value)
                        ? t(
                            `quotation.${result.error}`,
                            (quotationZh as Record<string, string>)[
                              result.error
                            ],
                          )
                        : undefined;
                    return (
                      <article
                        key={line.key}
                        className={styles.quoteEditLine}
                        aria-label={t(
                          'quotation.lineItem',
                          '第 {line} 项商品',
                          { line: position },
                        )}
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
                                  line.sourceItemId &&
                                    t('quotation.historical', '原报价快照'),
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className={styles.quoteEditPrice}>
                          <span className={styles.quoteEditLabel}>
                            {t('quotation.price', '单价')}
                          </span>
                          <div>{money(line.price, line.currency)}</div>
                        </div>
                        <div className={styles.quoteEditQuantity}>
                          <label
                            className={styles.quoteEditLabel}
                            htmlFor={`qty-${line.key}`}
                          >
                            {t('quotation.quantity', '数量')}
                          </label>
                          <div
                            className={styles.quoteQtyControl}
                            data-invalid={Boolean(quantityError)}
                          >
                            <Input
                              id={`qty-${line.key}`}
                              aria-label={t(
                                'quotation.lineQuantity',
                                '第 {line} 行数量',
                                { line: position },
                              )}
                              inputMode="decimal"
                              maxLength={32}
                              title={
                                line.scale
                                  ? t(
                                      'quotation.scale',
                                      '最多 {count} 位小数',
                                      { count: line.scale },
                                    )
                                  : t('quotation.integer', '整数')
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
                            {t('quotation.discount', '优惠')}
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
                            {t('quotation.amount', '金额')}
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
                                {t('quotation.originalShort', '原价 {amount}', {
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
                            aria-label={t(
                              'quotation.replace',
                              '替换第 {line} 行商品',
                              { line: position },
                            )}
                            title={t(
                              'quotation.replace',
                              '替换第 {line} 行商品',
                              { line: position },
                            )}
                            icon={<Repeat2 size={iconSize} />}
                            onClick={() => setPicker({ replace: line.key })}
                          />
                          <Button
                            aria-label={t(
                              'quotation.remove',
                              '移除第 {line} 行',
                              { line: position },
                            )}
                            title={t('quotation.remove', '移除第 {line} 行', {
                              line: position,
                            })}
                            danger
                            icon={<Trash2 size={iconSize} />}
                            onClick={() => remove(line.key)}
                          />
                        </div>
                        <div className={styles.quoteEditNote}>
                          <span>
                            {t('quotation.lineRemarkLabel', '行备注')}
                          </span>
                          <Input.TextArea
                            aria-label={t(
                              'quotation.lineRemark',
                              '第 {line} 行备注',
                              { line: position },
                            )}
                            value={line.remark}
                            rows={1}
                            style={{
                              height: 36,
                              minHeight: 36,
                              resize: 'vertical',
                            }}
                            maxLength={1024}
                            placeholder={t(
                              'quotation.lineRemarkPlaceholder',
                              '添加行备注（客户版可见）',
                            )}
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
                              {t('quotation.skuChanged', '商品资料已变化')}
                            </span>
                            <Button
                              size="small"
                              type="link"
                              onClick={() => void refresh(line)}
                            >
                              {t('quotation.refreshLine', '刷新此行')}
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
                      {t('quotation.noLines', '还没有商品明细')}
                      <div className={styles.muted}>
                        {t(
                          'quotation.noLinesHint',
                          '添加同币种 SKU，或套用已有报价模板。',
                        )}
                      </div>
                    </>
                  }
                />
              )}
            </section>
          </div>
          <aside className={`${styles.stack} ${styles.quoteSummary}`}>
            <Panel title={t('quotation.summary', '报价汇总')}>
              <div className="mt-4 grid gap-1.5">
                <strong>{t('quotation.orderDiscount', '整单优惠')}</strong>
                <DiscountControl
                  value={draft.discount}
                  currency={currency}
                  error={
                    computed.orderError && (submitted || draft.discount.value)
                      ? t(
                          `quotation.${computed.orderError}`,
                          (quotationZh as Record<string, string>)[
                            computed.orderError
                          ],
                        )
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
                  {t('quotation.saveAs', '另存为模板')}
                </Button>
              )}
            </Panel>
            <Panel title={t('quotation.orderRemark', '整单备注')}>
              <div className={`mt-2 ${styles.muted}`}>
                {t('quotation.remarkHint', '客户版可见 · 最多 1024 字')}
              </div>
              <Input.TextArea
                className="mt-2"
                aria-label={t('quotation.orderRemark', '整单备注')}
                rows={3}
                style={{ height: 75 }}
                placeholder={t(
                  'quotation.remarkPlaceholder',
                  '交付安排、补充说明等',
                )}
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
          backLabel={
            saved
              ? t('quotation.backList', '返回报价单列表')
              : t('quotation.backEdit', '返回编辑')
          }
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
  const t = useI18n();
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
    <span role="img" aria-label={t('quotation.noImage', '暂无图片')}>
      <PictureOutlined aria-hidden="true" />
      <span aria-hidden="true">{t('quotation.noImage', '暂无图片')}</span>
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
  const t = useI18n();
  useRestoreFocus(undefined, trigger);
  return (
    <Modal
      open
      centered
      width={416}
      className="erp-alert-modal"
      title={
        <span className="erp-alert-modal-heading">
          <ExclamationCircleOutlined
            className="erp-alert-modal-icon"
            aria-hidden="true"
          />
          <span>{t('quotation.applyConfirm', '替换报价内容')}</span>
        </span>
      }
      cancelText={t('quotation.cancel', '取消')}
      okText={t('quotation.applyConfirmAction', '确认套用')}
      closable={{ disabled: applying }}
      mask={{ closable: false }}
      confirmLoading={applying}
      cancelButtonProps={{ disabled: applying }}
      onCancel={onCancel}
      onOk={onConfirm}
    >
      {t(
        'quotation.applyHint',
        '套用后将替换报价标题、商品行及两级优惠。报价时间、客户资料和整单备注会保留。',
      )}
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
  const t = useI18n();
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
      title={t('quotation.saveAs', '另存为模板')}
      width={520}
      okText={t('quotation.saveTemplate', '保存模板')}
      confirmLoading={loading}
      zIndex={1300}
      onCancel={loading ? undefined : onClose}
      onOk={async () => {
        if (loading) return;
        if (!name.trim()) {
          setError(t('quotation.templateNameRequired', '请输入模板名称。'));
          return;
        }
        setLoading(true);
        setError('');
        try {
          await saveTemplate(scope, templateFromDraft(draft, name));
          void client.invalidateQueries({
            queryKey: ['quotation-templates', scope],
          });
          message.success(t('quotation.templateSaved', '模板已保存'));
          onClose();
        } catch (reason) {
          setError(
            errorMessage(reason, t('quotation.operationFailed', '操作失败')),
          );
        } finally {
          setLoading(false);
        }
      }}
    >
      <div className={styles.stack}>
        <Field label={t('quotation.templateName', '模板名称')} required>
          {(id) => (
            <Input
              id={id}
              value={name}
              maxLength={128}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Field label={t('quotation.templateScope', '模板范围')}>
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
                  {t(
                    `quotation.${value}`,
                    (quotationZh as Record<string, string>)[value],
                  )}
                </Radio>
              ))}
            </Radio.Group>
          )}
        </Field>
        <div className={styles.muted}>
          {t('quotation.saveAsSummary', '报价标题 · {title}　{count} 行', {
            title: draft.title || '—',
            count: draft.lines.length,
          })}
        </div>
        <div className={styles.muted}>
          {t(
            'quotation.saveAsHint',
            '模板保存 SKU 顺序、折扣和备注。套用时每行数量为 1，读取当前参考售价。',
          )}
        </div>
        {hasFixedDiscount && (
          <Alert
            showIcon
            type="info"
            title={t(
              'quotation.saveAsFixedExcluded',
              '模板只保存折扣比例，本单的固定优惠后金额不会写入模板。',
            )}
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  );
}
