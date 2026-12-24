import { PlusOutlined, SaveOutlined } from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { history } from '@umijs/max';
import { Alert, App, Button, Input } from 'antd';
import { useRef, useState } from 'react';
import { useFieldStyles } from '@/components/Field/index.style';
import WorkspacePage from '@/components/WorkspacePage';
import { getTemplate, saveTemplate } from '@/services/sales/quotationTemplate';
import { FoldInput } from '../shared/DiscountControl';
import { foldToRate, rateToFold } from '../shared/model';
import SkuPicker from '../shared/SkuPicker';
import { useStyles } from '../shared/style';
import {
  errorMessage,
  Field,
  GridTable,
  Panel,
  ProductLabel,
  TemplateEmpty,
  TemplateLineStatus,
  templateDetailPath,
  useLeave,
  useText,
} from '../shared/ui';

type Row = Sales.TemplateLine & { key: number; fold: string };
const fold = (rate?: number | null) =>
  rate == null ? '' : rateToFold(String(rate));
const rate = (value: string) => (value ? Number(foldToRate(value)) : null);
const toRows = (detail?: Sales.TemplateDetail): Row[] =>
  (detail?.items ?? []).map((line, key) => ({
    ...line,
    key,
    skuId: String(line.skuId),
    fold: fold(line.discountRate),
    issues: line.issues?.filter((issue) => issue !== 'CURRENCY_CONFLICT'),
  }));

export default function TemplateEditor({
  scope,
  initial,
  back,
}: {
  scope: Sales.Scope;
  initial?: Sales.TemplateDetail;
  back: string;
}) {
  const t = useText();
  const { styles } = useStyles();
  const { styles: fieldStyles } = useFieldStyles();
  const heading = t(initial ? 'editTemplate' : 'newTemplate');
  const { message, modal } = App.useApp();
  const client = useQueryClient();
  const [base, setBase] = useState(initial);
  const [name, setName] = useState(initial?.name ?? '');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [orderFold, setOrderFold] = useState(fold(initial?.discountRate));
  const [remark, setRemark] = useState(initial?.remark ?? '');
  const [rows, setRows] = useState<Row[]>(() => toRows(initial));
  const nextKey = useRef(rows.length);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<'loading' | 'submitted'>();
  const [error, setError] = useState('');
  const [picker, setPicker] = useState<{ replace?: number }>();
  const { cancel, allowNavigation } = useLeave(
    dirty,
    back,
    status === 'loading',
  );
  const markChanged = () => {
    setDirty(true);
    setError('');
  };
  const validCurrencies = new Set(
    rows
      .filter((row) => row.product && !row.issues?.length)
      .map((row) => row.referenceSaleCurrency),
  );
  const mixed = validCurrencies.size > 1;
  const hasIssue =
    mixed || rows.some((row) => !row.product || row.issues?.length);
  const allowedCurrencies = new Set(
    rows
      .filter(
        (row) =>
          row.key !== picker?.replace && row.product && !row.issues?.length,
      )
      .map((row) => row.referenceSaleCurrency),
  );
  const pickerCurrency =
    allowedCurrencies.size === 1
      ? ([...allowedCurrencies][0] ?? undefined)
      : undefined;
  const foldError = (value: string) =>
    value && foldToRate(value) === undefined ? t('foldInvalid') : undefined;
  const conflict =
    Boolean(base?.id) &&
    /更新|變更|变更|变化|衝突|冲突|version|conflict|changed/i.test(error);
  const reload = () => {
    if (!base?.id) return;
    modal.confirm({
      title: t('reloadTemplateConfirm'),
      content: t('reloadTemplateHint'),
      okText: t('reload'),
      cancelText: t('cancel'),
      onOk: async () => {
        try {
          const latest = await getTemplate(scope, String(base.id), {
            skipErrorHandler: true,
          });
          setBase(latest);
          setName(latest.name);
          setTitle(latest.title);
          setOrderFold(fold(latest.discountRate));
          setRemark(latest.remark ?? '');
          const nextRows = toRows(latest);
          nextKey.current = nextRows.length;
          setRows(nextRows);
          setStatus(undefined);
          setError('');
          setDirty(false);
          setPicker(undefined);
          message.success(t('templateReloaded'));
        } catch (reason) {
          setStatus('submitted');
          setError(errorMessage(reason, t('operationFailed')));
        }
      },
    });
  };

  const submit = async () => {
    if (status === 'loading') return;
    setStatus('submitted');
    const problem = !name.trim()
      ? 'templateNameRequired'
      : !title.trim()
        ? 'titleRequired'
        : !rows.length
          ? 'linesRequired'
          : hasIssue
            ? 'templateIssue'
            : foldError(orderFold) || rows.some((row) => foldError(row.fold))
              ? 'foldInvalid'
              : undefined;
    if (problem) {
      setError(t(problem));
      return;
    }
    setStatus('loading');
    setError('');
    try {
      const saved = await saveTemplate(
        scope,
        {
          name: name.trim(),
          title: title.trim(),
          discountRate: rate(orderFold),
          remark: remark || null,
          items: rows.map((row) => ({
            skuId: row.skuId,
            discountRate: rate(row.fold),
            remark: row.remark || null,
          })),
        },
        base ? { id: String(base.id), version: base.version } : undefined,
      );
      allowNavigation();
      void client.invalidateQueries({
        queryKey: ['quotation-templates', scope],
      });
      void client.invalidateQueries({
        queryKey: ['quotation-template', scope, String(saved.id)],
      });
      message.success(t('templateSaved'));
      history.replace(templateDetailPath(scope, String(saved.id)));
    } catch (reason) {
      setStatus('submitted');
      setError(errorMessage(reason, t('operationFailed')));
    }
  };
  return (
    <WorkspacePage
      title={heading}
      subtitle={t(scope)}
      actions={
        <>
          <Button disabled={status === 'loading'} onClick={cancel}>
            {t('cancel')}
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined aria-hidden="true" />}
            loading={status === 'loading'}
            onClick={() => void submit()}
          >
            {t('saveTemplate')}
          </Button>
        </>
      }
    >
      {error && (
        <Alert
          showIcon
          type="error"
          title={error}
          action={
            conflict ? (
              <Button type="link" onClick={reload}>
                {t('reload')}
              </Button>
            ) : undefined
          }
        />
      )}
      <Panel title={t('templateInfo')}>
        <div className={`${styles.fields} ${styles.templateFields}`}>
          <Field
            label={t('templateName')}
            required
            error={
              status === 'submitted' && !name.trim()
                ? t('templateNameRequired')
                : undefined
            }
          >
            {(id) => (
              <Input
                id={id}
                value={name}
                maxLength={128}
                onChange={(event) => {
                  setName(event.target.value);
                  markChanged();
                }}
              />
            )}
          </Field>
          <Field
            label={t('title')}
            required
            error={
              status === 'submitted' && !title.trim()
                ? t('titleRequired')
                : undefined
            }
          >
            {(id) => (
              <Input
                id={id}
                value={title}
                maxLength={256}
                onChange={(event) => {
                  setTitle(event.target.value);
                  markChanged();
                }}
              />
            )}
          </Field>
          <Field label={t('orderFold')} error={foldError(orderFold)}>
            {(id) => (
              <div className={styles.templateRate}>
                <FoldInput
                  id={id}
                  label={t('orderFold')}
                  value={orderFold}
                  error={foldError(orderFold)}
                  onChange={(value) => {
                    setOrderFold(value);
                    markChanged();
                  }}
                />
              </div>
            )}
          </Field>
        </div>
        <div className="mt-3">
          <Field label={t('orderRemark')}>
            {(id) => (
              <Input.TextArea
                id={id}
                value={remark}
                rows={3}
                style={{ height: 75 }}
                maxLength={1024}
                onChange={(event) => {
                  setRemark(event.target.value);
                  markChanged();
                }}
              />
            )}
          </Field>
        </div>
      </Panel>
      <section className={styles.panel}>
        <div className={styles.section}>
          <div className="flex items-center gap-3">
            <h2>{t('templateItems')}</h2>
            <span className={styles.muted}>
              {t('lineCount', { count: rows.length })} ·{' '}
              {t('templatePriceHint')}
            </span>
          </div>
          <Button
            icon={<PlusOutlined aria-hidden="true" />}
            onClick={() => setPicker({})}
          >
            {t('addSku')}
          </Button>
        </div>
        {rows.length ? (
          <GridTable
            edit
            minimum={830}
            widths={[52, undefined, 124, 142, 160, undefined, 108]}
            headers={[
              t('index'),
              t('templateSku'),
              t('templateCurrency'),
              t('lineFold'),
              t('templateStatus'),
              t('remark'),
              t('actions'),
            ]}
            alignRight={[6]}
          >
            {rows.map((row, index) => {
              const line = index + 1;
              const issues = row.issues?.length
                ? row.issues
                : !row.product
                  ? ['OPTION_UNAVAILABLE']
                  : mixed
                    ? ['CURRENCY_CONFLICT']
                    : [];
              return (
                <tr key={row.key}>
                  <td className={styles.index}>
                    {String(line).padStart(2, '0')}
                  </td>
                  <td>
                    {row.product ? (
                      <ProductLabel
                        name={row.product.productName}
                        code={row.product.code}
                        model={row.product.model}
                        specification={row.product.specificationText}
                      />
                    ) : (
                      <>
                        <strong>{row.skuId}</strong>
                        <div className={styles.muted}>
                          {t('templateLinePosition', {
                            line: line,
                          })}
                        </div>
                      </>
                    )}
                  </td>
                  <td className={styles.money}>
                    {row.referenceSaleCurrency || '—'}
                  </td>
                  <td>
                    <div className={styles.templateRate}>
                      <FoldInput
                        label={t('lineDiscountValue', { line })}
                        value={row.fold}
                        error={foldError(row.fold)}
                        onChange={(value) => {
                          setRows((previous) =>
                            previous.map((item) =>
                              item.key === row.key
                                ? { ...item, fold: value }
                                : item,
                            ),
                          );
                          markChanged();
                        }}
                      />
                    </div>
                    {foldError(row.fold) && (
                      <div className={fieldStyles.error}>
                        {foldError(row.fold)}
                      </div>
                    )}
                  </td>
                  <td>
                    <TemplateLineStatus issues={issues} />
                  </td>
                  <td>
                    <Input.TextArea
                      aria-label={t('lineRemark', { line })}
                      value={row.remark ?? ''}
                      rows={1}
                      maxLength={1024}
                      onChange={(event) => {
                        setRows((previous) =>
                          previous.map((item) =>
                            item.key === row.key
                              ? { ...item, remark: event.target.value }
                              : item,
                          ),
                        );
                        markChanged();
                      }}
                    />
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <Button
                        type="link"
                        size="small"
                        aria-label={t('replace', { line })}
                        onClick={() => setPicker({ replace: row.key })}
                      >
                        {t('templateReplaceLine')}
                      </Button>
                      <Button
                        type="link"
                        size="small"
                        aria-label={t('remove', { line })}
                        danger
                        onClick={() => {
                          setRows((previous) =>
                            previous.filter((item) => item.key !== row.key),
                          );
                          markChanged();
                        }}
                      >
                        {t('templateRemoveLine')}
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </GridTable>
        ) : (
          <TemplateEmpty
            title={t('templateNoItems')}
            hint={t('templateNoItemsHint')}
          />
        )}
      </section>
      {picker && (
        <SkuPicker
          scope={scope}
          currency={pickerCurrency}
          replace={picker.replace !== undefined}
          onCancel={() => setPicker(undefined)}
          onSelect={(products) => {
            const replacement = picker.replace;
            const picked: Row[] = products.map((product) => ({
              key: nextKey.current++,
              sortOrder: 0,
              skuId: String(product.skuId),
              product,
              referenceSaleCurrency: product.referenceSaleCurrency,
              fold: '',
              remark: '',
            }));
            setRows((previous) =>
              replacement === undefined
                ? [...previous, ...picked]
                : previous.map((row) =>
                    row.key === replacement
                      ? {
                          ...picked[0],
                          key: row.key,
                          fold: row.fold,
                          remark: row.remark,
                        }
                      : row,
                  ),
            );
            markChanged();
            setPicker(undefined);
          }}
        />
      )}
    </WorkspacePage>
  );
}
