import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import { history, Link, useAccess } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Space,
} from 'antd';
import { useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import productCatalogZh from '@/locales/zh-CN/productCatalog';
import productCategoryZh from '@/locales/zh-CN/productCategory';
import productUnitZh from '@/locales/zh-CN/productUnit';
import { createProduct } from '@/services/product/product';
import { useStyles } from '../../index.style';
import {
  LoadError,
  ProductFields,
  useProductCategories,
  useProductUnits,
} from '../../shared';
import {
  buildDraftSpecs,
  type DraftSpec,
  draftCombinations,
  normalizeDecimal,
  normalizeSku,
  unitOptions,
  validDecimal,
} from '../../utils';
import BatchFillModal from '../BatchFillModal';
import { validateDraftSku } from '../batchFill';
import CombinationPicker from '../CombinationPicker';
import ImageEditor from '../ImageEditor';
import SkuDraftRows from '../SkuDraftRows';

const productZh: Record<string, string> = {
  ...productCatalogZh,
  ...productCategoryZh,
  ...productUnitZh,
};

type CreateForm = Product.Values & {
  code: string;
  status: Product.Status;
  mode: 'single' | 'multiple';
  specs: DraftSpec[];
  skus: Product.SkuValues[];
};
type Combination = ReturnType<typeof draftCombinations>[number];
export default function CreateProduct() {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const { hasPermission } = useAccess();
  const categories = useProductCategories();
  const units = useProductUnits();
  const missingLookup =
    !hasPermission('product-manager:product-category:query') ||
    !hasPermission('product-manager:product-unit:query');
  const [form] = Form.useForm<CreateForm>();
  const [step, setStep] = useState(0);
  const [images, setImages] = useState<Product.ImageDraft[]>([]);
  const [uploads, setUploads] = useState<Record<string, boolean>>({});
  const uploading = Object.values(uploads).some(Boolean);
  const setUploading = (key: string, busy: boolean) =>
    setUploads((previous) =>
      previous[key] === busy ? previous : { ...previous, [key]: busy },
    );
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [{ specs: generatedSpecs, combinations }, setGenerated] = useState<{
    specs: Product.SpecInput[];
    combinations: Combination[];
  }>({ specs: [], combinations: [] });
  const [selected, setSelected] = useState<React.Key[]>([]);
  const [batchOpen, setBatchOpen] = useState(false);
  const [adjustedSelection, setAdjustedSelection] = useState<React.Key[]>();
  const [rowError, setRowError] = useState<{
    key: string;
    message: string;
    nonce: number;
  }>();
  const adjustTriggerRef = useRef<HTMLElement | null>(null);
  const [dialogTop, setDialogTop] = useState(16);
  const positionDialog = (trigger: HTMLElement) => {
    const space = Math.min(640, window.innerHeight * 0.84);
    setDialogTop(
      Math.max(
        12,
        Math.min(
          trigger.getBoundingClientRect().top - 150,
          window.innerHeight - space - 12,
          160,
        ),
      ),
    );
  };
  const nextSpecKey = useRef(0);
  const allowNavigation = useUnsavedChanges(dirty);
  const mode = Form.useWatch('mode', form) ?? 'single';
  const drafts: DraftSpec[] = Form.useWatch('specs', form) ?? [];
  const editing = step === (mode === 'multiple' ? 3 : 2);
  const choosing = mode === 'multiple' && step === 2;
  const activeCombinations = combinations.filter((row) =>
    selected.includes(row.key),
  );
  const changeSelection = (keys: React.Key[]) => {
    setSelected(keys);
    setDirty(true);
  };
  const newSku = (): Product.SkuValues => ({
    code: '',
    model: '',
    unitId: '',
    quantityScale: 0,
    status: 'ENABLED',
    sortOrder: 0,
    stockQuantity: '0',
  });
  const next = async () => {
    try {
      if (step === 0) {
        await form.validateFields([
          'name',
          'code',
          'categoryId',
          'brand',
          'sortOrder',
          'description',
          'status',
        ]);
        if (uploading) {
          message.info(t('product.uploading', '图片上传中，请稍候。'));
          return;
        }
        setStep(1);
      } else if (step === 1) {
        if (mode === 'multiple')
          await form.validateFields([['specs']], {
            recursive: true,
          });
        const specs =
          mode === 'multiple'
            ? buildDraftSpecs(form.getFieldValue('specs') ?? [])
            : [];
        const nextRows = draftCombinations(specs);
        const previous = form.getFieldValue('skus') ?? [];
        form.setFieldValue(
          'skus',
          nextRows.map((row) => {
            const index = combinations.findIndex((old) => old.key === row.key);
            return index >= 0 ? previous[index] : newSku();
          }),
        );
        setGenerated({ specs, combinations: nextRows });
        setSelected(
          mode === 'single'
            ? [nextRows[0].key]
            : selected.filter((key) => nextRows.some((row) => row.key === key)),
        );
        setStep(2);
      } else if (choosing) {
        if (selected.length) setStep(3);
      } else {
        if (!selected.length) {
          message.error(t('product.skuRequired', '请至少选择一条 SKU。'));
          return;
        }
        const indexes = combinations.flatMap((row, index) =>
          selected.includes(row.key) ? [index] : [],
        );
        if (mode === 'single')
          await form.validateFields(
            indexes.map((index) => ['skus', index]),
            { recursive: true },
          );
        const values = form.getFieldsValue(true);
        for (const index of indexes) {
          const error = validateDraftSku(
            values.skus[index],
            units.data ?? [],
            true,
          )[0];
          if (error) {
            const text = `${combinations[index].label || t('product.defaultSpec', '默认规格')}: ${t(`product.${error.key}`, productZh[`product.${error.key}`], error.values)}`;
            setRowError({
              key: combinations[index].key,
              message: text,
              nonce: Date.now(),
            });
            message.error(text);
            return;
          }
        }
        const skus = indexes.map((index) => ({
          ...normalizeSku(values.skus[index]),
          selections: combinations[index].selections,
        }));
        const seenCodes = new Map<string, number>();
        for (let i = 0; i < skus.length; i++) {
          const code = skus[i].code;
          const prev = seenCodes.get(code);
          if (prev != null) {
            const targetRow = combinations[indexes[i]];
            const conflictRow = combinations[indexes[prev]];
            const text = t(
              'product.batchCodeConflict',
              '编码“{code}”与草稿“{row}”重复。',
              {
                code,
                row: conflictRow.label || t('product.defaultSpec', '默认规格'),
              },
            );
            setRowError({
              key: targetRow.key,
              message: text,
              nonce: Date.now(),
            });
            message.error(
              t('product.duplicateCodes', '本次提交的 SKU 货号不能重复。'),
            );
            return;
          }
          seenCodes.set(code, i);
        }
        setRowError(undefined);
        setSaving(true);
        const result = await createProduct({
          name: values.name.trim(),
          code: values.code.trim(),
          categoryId: values.categoryId,
          brand: values.brand?.trim() || null,
          description: values.description?.trim() || null,
          sortOrder: values.sortOrder ?? 0,
          status: values.status,
          images: images.map(({ attachmentId, isCover }) => ({
            attachmentId,
            isCover,
          })),
          specs: generatedSpecs,
          skus,
        });
        message.success(t('product.saved', '保存成功'));
        setDirty(false);
        allowNavigation();
        // Load a fresh document so a stale bundle cannot stall the detail route.
        window.location.replace(
          `/product-manager/product/${encodeURIComponent(String(result.id))}`,
        );
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'combinationLimit')
        message.error(
          t(
            'product.combinationLimit',
            '单次最多预览 1000 个组合，请减少候选值。',
          ),
        );
      // Form and request handlers present other validation failures; retain the draft.
      setSaving(false);
    }
  };
  const lookupFailed = categories.isError || units.isError;
  const missingCategory = categories.data?.length === 0;
  const missingUnit = units.data?.length === 0;
  return (
    <WorkspacePage
      title={t('product.create', '新增商品')}
      subtitle={t(
        'product.createSubtitle',
        '填写资料并建立至少一条 SKU，最后一次保存。',
      )}
      actions={
        <Button
          disabled={saving || uploading}
          icon={<CloseOutlined />}
          onClick={() => history.push('/product-manager/product')}
        >
          {t('product.cancelCreate', '取消新增')}
        </Button>
      }
      extra={
        <ol
          className={styles.steps}
          aria-label={t('product.createSteps', '创建步骤')}
        >
          {(mode === 'multiple'
            ? ([
                'newSteps.info',
                'newSteps.specs',
                'newSteps.choose',
                'newSteps.skus',
              ] as const)
            : (['newSteps.info', 'newSteps.specs', 'newSteps.skus'] as const)
          ).map((key, index) => (
            <li
              key={key}
              className={styles.step}
              aria-current={index === step ? 'step' : undefined}
              data-complete={index < step}
            >
              <span aria-hidden="true">
                {index < step ? <CheckOutlined /> : index + 1}
              </span>
              {t(`product.${key}`, productZh[`product.${key}`])}
            </li>
          ))}
        </ol>
      }
    >
      {missingLookup ? (
        <Alert
          type="warning"
          showIcon
          title={t(
            'product.lookupPermission',
            '创建商品需要商品分类和计量单位的查询权限。',
          )}
        />
      ) : lookupFailed ? (
        <LoadError
          retry={() => {
            if (categories.isError) void categories.refetch();
            if (units.isError) void units.refetch();
          }}
        />
      ) : (
        <>
          {(missingCategory || missingUnit) && (
            <Alert
              className="mb-5"
              type="info"
              showIcon
              title={t(
                'product.missingSetup',
                '新增商品前，请先建立至少一个商品分类和一个计量单位。',
              )}
              description={
                <Space wrap>
                  {missingCategory && (
                    <Link to="/product-manager/product-category">
                      {t('product.category.title', '商品分类')}
                    </Link>
                  )}
                  {missingUnit && (
                    <Link to="/product-manager/product-unit">
                      {t('product.unit.title', '计量单位')}
                    </Link>
                  )}
                </Space>
              }
            />
          )}
          <Form
            className={styles.form}
            form={form}
            layout="vertical"
            initialValues={{
              status: 'ENABLED',
              sortOrder: 0,
              mode: 'single',
              specs: [],
              skus: [],
            }}
            disabled={saving}
            onValuesChange={() => {
              setDirty(true);
              if (rowError) setRowError(undefined);
            }}
          >
            <div
              hidden={step !== 0}
              className="grid grid-cols-1 items-start gap-3.5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
            >
              <section className={`${styles.panel} ${styles.content}`}>
                <h2 className="mb-4 text-[19px] font-semibold">
                  {t('product.info', '基本资料')}
                </h2>
                <ProductFields categories={categories.data ?? []} />
              </section>
              <section className={`${styles.panel} ${styles.content}`}>
                <h2 className="mb-4 text-[19px] font-semibold">
                  {t('product.images', '商品图片')}
                </h2>
                <ImageEditor
                  value={images}
                  onChange={(value) => {
                    setImages(value);
                    setDirty(true);
                  }}
                  disabled={saving}
                  onUploadingChange={(busy) => setUploading('product', busy)}
                />
              </section>
            </div>
            <section
              hidden={step !== 1}
              className={`${styles.panel} ${styles.content}`}
            >
              <h2 className="mb-1 text-[19px] font-semibold">
                {t('product.newSteps.specs', '设置规格')}
              </h2>
              <p className={`mb-4 ${styles.muted}`}>
                {t(
                  'product.specModeHint',
                  '有多种颜色或尺寸时，用结构化规格定义 SKU。',
                )}
              </p>
              <Form.Item name="mode">
                <Radio.Group className="grid w-full gap-3 sm:grid-cols-2">
                  <Radio className={styles.modeOption} value="single">
                    <strong>{t('product.single', '无规格')}</strong>
                    <br />
                    <small className={styles.muted}>
                      {t(
                        'product.singleHint',
                        '无规格商品只建立一条默认 SKU。',
                      )}
                    </small>
                  </Radio>
                  <Radio className={styles.modeOption} value="multiple">
                    <strong>{t('product.multiple', '多规格')}</strong>
                    <br />
                    <small className={styles.muted}>
                      {t('product.multiModeHint', '按候选值预览可经营的组合')}
                    </small>
                  </Radio>
                </Radio.Group>
              </Form.Item>
              {mode === 'single' ? (
                <div className={styles.note}>
                  {t('product.singleHint', '无规格商品只建立一条默认 SKU。')}
                </div>
              ) : (
                <Form.List
                  name="specs"
                  rules={[
                    {
                      validator: async (_, items: DraftSpec[]) => {
                        const names =
                          items?.map((item) => item?.name?.trim()) ?? [];
                        if (
                          !names.length ||
                          names.some((name) => !name) ||
                          new Set(names).size !== names.length
                        )
                          throw new Error(
                            t(
                              'product.specsInvalid',
                              '请添加至少一个维度，维度名称不能为空或重复。',
                            ),
                          );
                      },
                    },
                  ]}
                >
                  {(fields, { add, remove }, { errors }) => (
                    <>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="m-0 text-[15px] font-semibold">
                          {t('product.specDimensions', '规格维度')}
                        </h3>
                        <Button
                          type="link"
                          className={styles.recordAction}
                          onClick={() =>
                            add({
                              clientKey: `dimension-${nextSpecKey.current++}`,
                              name: '',
                              valueType: 'TEXT',
                              sortOrder: fields.length,
                              tokens: [],
                              values: [],
                            })
                          }
                        >
                          {t('product.addSpec', '新增维度')}
                        </Button>
                      </div>
                      {!fields.length && (
                        <p className={`my-5 text-center ${styles.muted}`}>
                          {t('product.emptySpecs', '暂无结构化规格')}
                        </p>
                      )}
                      {fields.map((field) => (
                        <section
                          key={field.key}
                          className={`border-b py-3 ${styles.divider}`}
                        >
                          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                            <Form.Item
                              name={[field.name, 'name']}
                              label={t('product.specName', '维度名称')}
                              rules={[
                                {
                                  required: true,
                                  whitespace: true,
                                },
                              ]}
                            >
                              <Input maxLength={64} />
                            </Form.Item>
                            <Form.Item
                              name={[field.name, 'valueType']}
                              label={t('product.valueType', '值类型')}
                            >
                              <Select
                                options={[
                                  {
                                    value: 'TEXT',
                                    label: t('product.textType', '文本'),
                                  },
                                  {
                                    value: 'NUMBER',
                                    label: t('product.numberType', '数值'),
                                  },
                                ]}
                                onChange={() => {
                                  form.setFieldValue(
                                    ['specs', field.name, 'tokens'],
                                    [],
                                  );
                                  form.setFieldValue(
                                    ['specs', field.name, 'unitId'],
                                    undefined,
                                  );
                                }}
                              />
                            </Form.Item>
                            {drafts[field.name]?.valueType === 'NUMBER' && (
                              <Form.Item
                                name={[field.name, 'unitId']}
                                label={t('product.specUnit', '数值单位')}
                              >
                                <Select
                                  allowClear
                                  placeholder={t('product.noUnit', '无单位')}
                                  showSearch={{ optionFilterProp: 'label' }}
                                  options={unitOptions(units.data)}
                                />
                              </Form.Item>
                            )}
                            <Form.Item
                              name={[field.name, 'sortOrder']}
                              label={t('product.sortOrder', '排序')}
                            >
                              <InputNumber
                                min={-2147483648}
                                max={2147483647}
                                precision={0}
                              />
                            </Form.Item>
                            <Form.Item
                              className="col-span-full"
                              name={[field.name, 'tokens']}
                              label={t('product.values', '候选值')}
                              extra={t(
                                'product.valuesHint',
                                '输入后按回车添加；可用逗号或顿号分隔多个值。',
                              )}
                              rules={[
                                {
                                  validator: async (_, tokens: string[]) => {
                                    const numeric =
                                      drafts[field.name]?.valueType ===
                                      'NUMBER';
                                    const normalized =
                                      tokens?.map((token) =>
                                        numeric
                                          ? normalizeDecimal(token)
                                          : token.trim(),
                                      ) ?? [];
                                    if (
                                      !normalized.length ||
                                      normalized.some(
                                        (value) =>
                                          !value ||
                                          (!numeric && value.length > 128),
                                      ) ||
                                      (numeric &&
                                        tokens.some(
                                          (value) =>
                                            !validDecimal(value, 6, true),
                                        )) ||
                                      new Set(normalized).size !==
                                        normalized.length
                                    )
                                      throw new Error(
                                        t(
                                          'product.valuesInvalid',
                                          '候选值不能为空或重复；文本最多 128 字，数值最多 14 位整数和 6 位小数。',
                                        ),
                                      );
                                  },
                                },
                              ]}
                            >
                              <Select
                                mode="tags"
                                tokenSeparators={[',', '，', '、']}
                                open={false}
                              />
                            </Form.Item>
                          </div>
                          <Button
                            type="link"
                            danger
                            className={styles.recordAction}
                            onClick={() => remove(field.name)}
                          >
                            {t('product.removeSpec', '移除维度')}
                          </Button>
                        </section>
                      ))}
                      <Form.ErrorList errors={errors} />
                      <div className={`mt-3 ${styles.note}`}>
                        {t(
                          'product.previewHint',
                          '生成组合后，先勾选需要建立 SKU 的组合。',
                        )}
                      </div>
                    </>
                  )}
                </Form.List>
              )}
            </section>
            {mode === 'multiple' && (
              <section
                hidden={!choosing}
                aria-label={t('product.chooseCombinations', '选择规格组合')}
                className={styles.panel}
              >
                <CombinationPicker
                  heading={t('product.chooseCombinations', '选择规格组合')}
                  rows={combinations}
                  specs={generatedSpecs}
                  units={units.data ?? []}
                  selected={selected}
                  disabled={saving || uploading}
                  onChange={changeSelection}
                />
              </section>
            )}
            <section
              hidden={!editing}
              aria-label={
                mode === 'multiple'
                  ? t('product.newSteps.skus', '填写 SKU')
                  : t('product.defaultSku', '默认 SKU')
              }
              className={
                mode === 'multiple'
                  ? styles.panel
                  : `${styles.panel} ${styles.content}`
              }
            >
              <header
                className={`${mode === 'multiple' ? `${styles.content} ${styles.draftHeading}` : 'mb-3'} flex flex-wrap items-center justify-between gap-2`}
              >
                <div>
                  <h2 className="m-0 text-[19px] font-semibold">
                    {mode === 'multiple'
                      ? t('product.newSteps.skus', '填写 SKU')
                      : t('product.defaultSku', '默认 SKU')}
                  </h2>
                  {mode === 'multiple' && (
                    <p className={styles.muted}>
                      {t(
                        'product.addedSkus',
                        '已添加 {count} 条 SKU · 点击一行展开填写',
                        { count: selected.length },
                      )}
                    </p>
                  )}
                </div>
                {mode === 'multiple' && (
                  <div className={styles.recordActions}>
                    <Button
                      type="link"
                      className={styles.recordAction}
                      disabled={saving || uploading}
                      onClick={(event) => {
                        adjustTriggerRef.current = event.currentTarget;
                        positionDialog(event.currentTarget);
                        setAdjustedSelection([...selected]);
                      }}
                    >
                      {t('product.adjustCombinations', '调整规格组合')}
                    </Button>
                    <Button
                      type="link"
                      className={styles.recordAction}
                      disabled={saving || uploading || !selected.length}
                      onClick={(event) => {
                        positionDialog(event.currentTarget);
                        setBatchOpen(true);
                      }}
                    >
                      {t('product.batchFill', '批量填充数据')}
                    </Button>
                  </div>
                )}
              </header>
              <SkuDraftRows
                compact={mode === 'multiple'}
                rows={combinations}
                selected={selected}
                units={units.data ?? []}
                selectable={false}
                disabled={saving || uploading}
                onSelect={changeSelection}
                onUploadingChange={setUploading}
                rowError={rowError}
              />
            </section>
          </Form>
          {adjustedSelection && (
            <Modal
              open
              width={850}
              centered={false}
              style={{ top: dialogTop }}
              title={t('product.adjustCombinations', '调整规格组合')}
              okText={t('product.confirmCombinations', '确认组合')}
              cancelText={t('product.cancel', '取消')}
              mask={{ closable: false }}
              onCancel={() => {
                setAdjustedSelection(undefined);
                window.setTimeout(
                  () =>
                    adjustTriggerRef.current?.focus({ preventScroll: true }),
                  0,
                );
              }}
              onOk={() => {
                changeSelection(adjustedSelection);
                setAdjustedSelection(undefined);
                window.setTimeout(
                  () =>
                    adjustTriggerRef.current?.focus({ preventScroll: true }),
                  0,
                );
              }}
            >
              <CombinationPicker
                hint={t(
                  'product.adjustCombinationsHint',
                  '确认后，填写页会按勾选结果更新。移除的组合在本次草稿中保留已填数据，重新勾选即可恢复。',
                )}
                rows={combinations}
                specs={generatedSpecs}
                units={units.data ?? []}
                selected={adjustedSelection}
                onChange={setAdjustedSelection}
              />
            </Modal>
          )}
          {batchOpen && (
            <BatchFillModal
              top={dialogTop}
              specs={generatedSpecs}
              combinations={activeCombinations}
              drafts={activeCombinations.map((row) =>
                form.getFieldValue([
                  'skus',
                  combinations.findIndex((item) => item.key === row.key),
                ]),
              )}
              units={units.data ?? []}
              onClose={() => setBatchOpen(false)}
              onApply={(rows) => {
                const values = [...form.getFieldValue('skus')];
                for (const row of rows)
                  values[
                    combinations.findIndex((item) => item.key === row.key)
                  ] = row.after;
                form.setFieldValue('skus', values);
                setDirty(true);
                setBatchOpen(false);
                message.success(
                  t('product.batchApplied', '已填充 {count} 条 SKU 草稿。', {
                    count: rows.length,
                  }),
                );
              }}
            />
          )}
          <div className="mt-4 flex justify-between gap-3 pt-[13px]">
            <div>
              {step > 0 && (
                <Button
                  icon={<ArrowLeftOutlined />}
                  disabled={saving || uploading}
                  onClick={() => setStep(step - 1)}
                >
                  {t('product.previous', '上一步')}
                </Button>
              )}
            </div>
            <Button
              type="primary"
              loading={saving}
              icon={editing ? <CheckOutlined /> : <ArrowRightOutlined />}
              iconPlacement="end"
              disabled={
                uploading ||
                !categories.data?.length ||
                !units.data?.length ||
                ((choosing || editing) && !selected.length)
              }
              onClick={() => void next()}
            >
              {editing
                ? t('product.saveProduct', '保存商品')
                : step === 1 && mode === 'multiple'
                  ? t('product.generateCombinations', '生成规格组合')
                  : choosing
                    ? t('product.nextToSkus', '下一步 · 填写 SKU')
                    : t('product.next', '下一步')}
            </Button>
          </div>
        </>
      )}
    </WorkspacePage>
  );
}
