import {
  AppstoreOutlined,
  ArrowDownOutlined,
  ArrowUpOutlined,
  BulbOutlined,
  DeleteOutlined,
  EditOutlined,
  FileTextOutlined,
  GlobalOutlined,
  PictureOutlined,
  PlusOutlined,
  ProfileOutlined,
  SettingOutlined,
  ShoppingOutlined,
} from '@ant-design/icons';
import { FooterToolbar, ProFormSelect } from '@ant-design/pro-components';
import { useIntl } from '@umijs/max';
import {
  App,
  Button,
  Card,
  Collapse,
  Form,
  Image,
  Input,
  InputNumber,
  message,
  Select,
  Spin,
  Switch,
  Upload,
} from 'antd';
import type { RcFile, UploadFile, UploadProps } from 'antd/es/upload/interface';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import WorkspaceBreadcrumb from '@/components/WorkspaceBreadcrumb';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { getSystemLocales } from '@/services/system/locale';
import {
  addProductI18n,
  createProduct,
  listProductLocales,
  updateProduct,
} from '@/services/website/product';
import { listCategories } from '@/services/website/productCategory';
import { type ProductFormValues, toProductTranslation } from './formValues';
import { useStyles } from './index.style';
import ProductCarouselImages from './ProductCarouselImages';
import ProductDetailImages from './ProductDetailImages';
import {
  beforeProductImageUpload,
  uploadProductImage,
} from './productImageUpload';

type FieldName = string | (string | number)[];

type FieldProps = {
  name: FieldName;
  label: string;
  required?: boolean;
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
};

function TextField({
  name,
  label,
  required,
  multiline,
  maxLength,
  placeholder,
}: FieldProps) {
  return (
    <Form.Item
      name={name}
      label={label}
      rules={[{ required, whitespace: true }]}
    >
      {multiline ? (
        <Input.TextArea
          autoSize={{ minRows: 2, maxRows: 6 }}
          maxLength={maxLength}
          placeholder={placeholder}
          showCount={Boolean(maxLength)}
        />
      ) : (
        <Input maxLength={maxLength} placeholder={placeholder} />
      )}
    </Form.Item>
  );
}

function ProductImageUpload({
  value,
  initialUrl,
  onChange,
  label,
  disabled,
  showError,
  onUploadingChange,
}: {
  value?: number | string;
  initialUrl?: string;
  onChange?: (attachmentId?: number | string) => void;
  label: string;
  disabled?: boolean;
  showError: (content: string) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const [fileList, setFileList] = useState<UploadFile[]>(() =>
    value !== undefined && initialUrl
      ? [
          {
            uid: String(value),
            name: label,
            status: 'done',
            url: initialUrl,
            thumbUrl: initialUrl,
          },
        ]
      : [],
  );
  const [previewImage, setPreviewImage] = useState('');

  const beforeUpload = (file: RcFile) =>
    beforeProductImageUpload(file, t, showError);

  const customRequest: UploadProps['customRequest'] = async ({
    file,
    onError,
    onSuccess,
  }) => {
    onChange?.(undefined);
    onUploadingChange(true);
    try {
      const attachment = await uploadProductImage(file as File, t, showError);
      onChange?.(attachment.id);
      onSuccess?.(attachment);
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    } finally {
      onUploadingChange(false);
    }
  };

  return (
    <div className={styles.imageUpload}>
      <Upload
        accept="image/jpeg,image/png"
        beforeUpload={beforeUpload}
        customRequest={customRequest}
        disabled={disabled}
        fileList={fileList}
        listType="picture-card"
        maxCount={1}
        onChange={({ fileList: nextFileList }) => {
          setFileList(
            nextFileList.map((file) => {
              const attachment = file.response as System.Attachment | undefined;
              return attachment?.previewUrl
                ? {
                    ...file,
                    url: attachment.previewUrl,
                    thumbUrl: attachment.previewUrl,
                  }
                : file;
            }),
          );
        }}
        onPreview={(file) => setPreviewImage(file.url ?? file.thumbUrl ?? '')}
        onRemove={() => {
          onChange?.(undefined);
          setFileList([]);
        }}
      >
        {fileList.length ? null : (
          <button
            type="button"
            className={styles.uploadButton}
            disabled={disabled}
            aria-label={t(
              'productManager.uploadImageLabel',
              label.startsWith('上传') ? label : `上传${label}`,
            )}
          >
            {fileList.some(({ status }) => status === 'uploading') ? (
              <Spin size="small" />
            ) : (
              <PictureOutlined />
            )}
            <span>{t('productManager.uploadImage', '点击上传')}</span>
          </button>
        )}
      </Upload>
      {previewImage && (
        <Image
          alt={label}
          src={previewImage}
          styles={{ root: { display: 'none' } }}
          preview={{
            open: true,
            onOpenChange: (open) => !open && setPreviewImage(''),
          }}
        />
      )}
    </div>
  );
}

function ImageField({
  name,
  label,
  initialUrl,
  required,
  disabled,
  showError,
  onUploadingChange,
}: {
  name: FieldName;
  label: string;
  initialUrl?: string;
  required?: boolean;
  disabled?: boolean;
  showError: (content: string) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  return (
    <Form.Item name={name} label={label} rules={[{ required }]}>
      <ProductImageUpload
        label={label}
        initialUrl={initialUrl}
        disabled={disabled}
        showError={showError}
        onUploadingChange={onUploadingChange}
      />
    </Form.Item>
  );
}

const ProductForm = ({
  product,
  editProduct,
  onClose,
  onSuccess,
}: {
  product?: Website.Product;
  editProduct?: Website.PublicProduct;
  onClose: () => void;
  onSuccess: (locale: string, languageName: string) => void;
}) => {
  const intl = useIntl();
  const t = useI18n();
  const { styles } = useStyles();
  const [form] = Form.useForm<ProductFormValues>();
  const selectedLocale = Form.useWatch('locale', form);
  const { modal } = App.useApp();
  const [messageApi, messageContext] = message.useMessage();
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(0);
  const [languages, setLanguages] = useState<System.SystemLocale[]>([]);
  const [productLocales, setProductLocales] = useState<System.SystemLocale[]>(
    [],
  );
  const [loadingLanguages, setLoadingLanguages] = useState(true);
  const [currentStep, setCurrentStep] = useState(0);
  const pending = useRef(false);
  const isEditing = Boolean(editProduct);
  const isAddingLanguage = Boolean(product) && !isEditing;
  const isCreating = !isEditing && !isAddingLanguage;
  const currentProduct = editProduct ?? product;
  const productId = product?.id;
  const existingLocaleCodes = new Set([
    ...(isAddingLanguage && product?.locale ? [product.locale] : []),
    ...productLocales.map(({ code }) => code),
  ]);
  const defaultLanguage = languages.find(({ defaultLocal }) => defaultLocal);
  const selectedLanguage = languages.find(
    ({ code }) => code === selectedLocale,
  );
  const languageUnavailable =
    !languages.length || (isCreating && !defaultLanguage);
  const busy = submitting || uploadingImages > 0;
  const handleUploadingChange = (uploading: boolean) => {
    setUploadingImages((count) => Math.max(0, count + (uploading ? 1 : -1)));
  };
  const featureSection = {
    key: 'features',
    title: t('productManager.features', '特点与优势'),
  } as const;
  const panels = [
    {
      key: 'base',
      title: t('productManager.base', '基础设置'),
      icon: <SettingOutlined />,
      description: t(
        'productManager.baseDescription',
        '设置商品的基础信息，用于页面标题和分类管理。',
      ),
    },
    {
      key: 'card',
      title: t('productManager.card', '商品卡片与营销'),
      icon: <ShoppingOutlined />,
      description: t(
        'productManager.cardDescription',
        '设置产品在列表和详情页内的基础营销信息。',
      ),
    },
    {
      key: 'specifications',
      title: t('productManager.specifications', '技术参数'),
      icon: <ProfileOutlined />,
      description: t(
        'productManager.specificationsDescription',
        '展示产品的技术规格与详细参数。',
      ),
      intro: 'specificationIntroduction',
      media: false,
    },
    {
      key: 'applications',
      title: t('productManager.applications', '应用场景'),
      icon: <AppstoreOutlined />,
      description: t(
        'productManager.applicationsDescription',
        '展示产品的典型应用场景。',
      ),
      intro: 'applicationIntroduction',
      media: true,
    },
    {
      key: 'cases',
      title: t('productManager.cases', '案例展示'),
      icon: <FileTextOutlined />,
      description: t(
        'productManager.casesDescription',
        '展示真实的客户案例与项目成果。',
      ),
      intro: 'caseIntroduction',
      media: true,
    },
  ] as const;
  const [activeKeys, setActiveKeys] = useState<string[]>(
    panels.map(({ key }) => key),
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      getSystemLocales(),
      isAddingLanguage && productId !== undefined
        ? listProductLocales(productId)
        : Promise.resolve<System.SystemLocale[]>([]),
    ])
      .then(([locales, configuredLocales]) => {
        if (!active) return;
        setLanguages(locales);
        setProductLocales(configuredLocales);
        if (isCreating) {
          form.setFieldValue(
            'locale',
            locales.find(({ defaultLocal }) => defaultLocal)?.code,
          );
        }
      })
      .catch(() => {
        // 接口错误由全局请求处理器提示，语言未就绪时禁止提交。
      })
      .finally(() => {
        if (active) setLoadingLanguages(false);
      });
    return () => {
      active = false;
    };
  }, [form, isAddingLanguage, isCreating, productId]);

  const close = () => {
    if (pending.current || uploadingImages > 0) return;
    if (!form.isFieldsTouched()) return onClose();
    modal.confirm({
      centered: true,
      width: 416,
      maskClosable: false,
      autoFocusButton: 'cancel',
      title: t('productManager.discardTitle', '放弃尚未保存的内容？'),
      content: t(
        'productManager.discardDescription',
        '返回列表后，本次填写的内容将不会保存。',
      ),
      okText: t('productManager.discard', '放弃并返回'),
      cancelText: t('productManager.continue', '继续填写'),
      okButtonProps: { danger: true },
      onOk: onClose,
    });
  };

  const submit = async (values: ProductFormValues) => {
    const submittedLocale = editProduct?.locale ?? values.locale;
    const language = isCreating
      ? defaultLanguage
      : languages.find(({ code }) => code === submittedLocale);
    if (
      pending.current ||
      uploadingImages > 0 ||
      loadingLanguages ||
      !language ||
      (isAddingLanguage && existingLocaleCodes.has(language.code))
    )
      return;
    pending.current = true;
    setSubmitting(true);
    try {
      const productI18n = toProductTranslation({
        ...values,
        featureImageAttachmentId: editProduct?.featureImageAttachmentId,
        locale: editProduct?.locale ?? language.code,
      });
      if (editProduct) {
        await updateProduct({
          ...productI18n,
          id: editProduct.id,
          productI18nId: editProduct.productI18nId,
          categoryId: values.categoryId,
          slug: values.slug.trim(),
          sortOrder: values.sortOrder ?? 0,
          isShow: values.isShow ?? false,
          isRecommended: values.isRecommended ?? false,
        });
      } else if (product) {
        await addProductI18n({ ...productI18n, productId: product.id });
      } else {
        await createProduct({
          categoryId: values.categoryId,
          slug: values.slug.trim(),
          sortOrder: values.sortOrder ?? 0,
          isRecommended: values.isRecommended ?? false,
          productI18n,
        });
      }
    } catch {
      return;
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
    onSuccess(language.code, language.nativeName || language.name);
  };

  const goToPanel = (index: number) => {
    const key = panels[index].key;
    setCurrentStep(index);
    setActiveKeys((keys) => (keys.includes(key) ? keys : [...keys, key]));
    requestAnimationFrame(() => {
      document
        .getElementById(`product-editor-${key}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const panelLabel = (
    index: number,
    title: string,
    description: string,
    key: string,
  ) => (
    <div
      id={`product-editor-${key}`}
      className={styles.panelLabel}
      onClick={() => setCurrentStep(index)}
    >
      <span className={styles.panelIcon}>{panels[index].icon}</span>
      <span className={styles.panelHeading}>
        <span className={styles.panelTitle}>{title}</span>
        <span className={styles.panelDescription}>{description}</span>
      </span>
      <span className={styles.panelNumber}>
        {String(index + 1).padStart(2, '0')}
      </span>
    </div>
  );

  const listRules = [
    {
      validator: async (_: unknown, items: unknown[]) => {
        if (!items || items.length < 4)
          throw new Error(
            t('productManager.minimumItems', '至少填写 4 条内容'),
          );
      },
    },
  ];

  const cardActions = (
    index: number,
    length: number,
    move: (from: number, to: number) => void,
    remove: (index: number | number[]) => void,
    minimumItems = 4,
  ) => (
    <div className={styles.cardActions}>
      <Button
        size="small"
        icon={<ArrowUpOutlined />}
        aria-label={t('productManager.moveUp', '上移')}
        title={t('productManager.moveUp', '上移')}
        disabled={busy || index === 0}
        onClick={() => move(index, index - 1)}
      />
      <Button
        size="small"
        icon={<ArrowDownOutlined />}
        aria-label={t('productManager.moveDown', '下移')}
        title={t('productManager.moveDown', '下移')}
        disabled={busy || index === length - 1}
        onClick={() => move(index, index + 1)}
      />
      <Button
        size="small"
        danger
        icon={<DeleteOutlined />}
        aria-label={t('productManager.remove', '删除')}
        title={t('productManager.remove', '删除')}
        disabled={busy || length <= minimumItems}
        onClick={() => remove(index)}
      />
    </div>
  );

  const renderDetailList = (
    section: typeof featureSection | (typeof panels)[2],
  ) => (
    <Form.List name={section.key} rules={listRules}>
      {(fields, { add, remove, move }, { errors }) => (
        <div
          className={
            section.key === 'features' ? styles.featureList : styles.itemGrid
          }
        >
          {fields.map((field, index) => (
            <Card
              key={field.key}
              size="small"
              className={styles.itemCard}
              title={
                <span className={styles.cardTitle}>
                  <span className={styles.itemNumber}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {section.title}
                </span>
              }
              extra={cardActions(index, fields.length, move, remove)}
            >
              <TextField
                name={[field.name, 'title']}
                label={
                  section.key === 'specifications'
                    ? t('productManager.parameterName', '参数名称')
                    : t('productManager.itemTitle', '标题')
                }
                placeholder={
                  section.key === 'specifications'
                    ? t(
                        'productManager.parameterNamePlaceholder',
                        '例如：产品尺寸',
                      )
                    : t(
                        'productManager.featureTitlePlaceholder',
                        '请输入优势标题',
                      )
                }
                required
                maxLength={256}
              />
              <TextField
                name={[field.name, 'content']}
                label={
                  section.key === 'specifications'
                    ? t('productManager.parameterValue', '参数值')
                    : t('productManager.featureContent', '特点说明')
                }
                placeholder={
                  section.key === 'specifications'
                    ? t(
                        'productManager.parameterValuePlaceholder',
                        '例如：1200 × 800 mm',
                      )
                    : t(
                        'productManager.featureContentPlaceholder',
                        '请输入详细说明',
                      )
                }
                required
                multiline={section.key !== 'specifications'}
              />
            </Card>
          ))}
          <Button
            type="dashed"
            block
            className={styles.addButton}
            icon={<PlusOutlined />}
            onClick={() => add({})}
          >
            {t('productManager.addItem', '添加条目')}
          </Button>
          <Form.ErrorList errors={errors} />
        </div>
      )}
    </Form.List>
  );

  const renderMediaList = (
    section: (typeof panels)[3] | (typeof panels)[4],
  ) => (
    <Form.List name={section.key} rules={listRules}>
      {(fields, { add, remove, move }, { errors }) => (
        <div className={styles.itemGrid}>
          {fields.map((field, index) => (
            <Card
              key={field.key}
              size="small"
              className={styles.itemCard}
              title={
                <span className={styles.cardTitle}>
                  <span className={styles.itemNumber}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {section.title}
                </span>
              }
              extra={cardActions(index, fields.length, move, remove)}
            >
              <div className={styles.mediaLayout}>
                <ImageField
                  name={[field.name, 'imageAttachmentId']}
                  label={t('productManager.itemImage', '上传图片')}
                  initialUrl={editProduct?.[section.key]?.[index]?.imageUrl}
                  required
                  disabled={busy}
                  showError={(content) => messageApi.error(content)}
                  onUploadingChange={handleUploadingChange}
                />
                <div>
                  <TextField
                    name={[field.name, 'title']}
                    label={t('productManager.itemTitle', '标题')}
                    placeholder={t(
                      'productManager.itemTitlePlaceholder',
                      '请输入标题',
                    )}
                    required
                    maxLength={256}
                  />
                  <TextField
                    name={[field.name, 'description']}
                    label={t('productManager.description', '描述')}
                    placeholder={t(
                      'productManager.descriptionPlaceholder',
                      '请输入简短描述',
                    )}
                    multiline
                  />
                </div>
              </div>
            </Card>
          ))}
          <Button
            type="dashed"
            block
            className={styles.addButton}
            icon={<PlusOutlined />}
            onClick={() => add({})}
          >
            {t('productManager.addItem', '添加条目')}
          </Button>
          <Form.ErrorList errors={errors} />
        </div>
      )}
    </Form.List>
  );

  const collapseItems = panels.map((panel, index) => {
    let children: ReactNode;
    if (panel.key === 'base') {
      children = (
        <>
          <Form.Item
            name="locale"
            label={
              isEditing
                ? t('productManager.language', '内容语言')
                : isAddingLanguage
                  ? t('productManager.targetLanguage', '目标语言')
                  : t('productManager.initialLanguage', '首种语言')
            }
            extra={
              !loadingLanguages && languageUnavailable
                ? t(
                    'productManager.languageUnavailable',
                    '系统语言不可用或未配置默认语言，请检查配置后重新打开表单。',
                  )
                : isCreating
                  ? t(
                      'productManager.defaultLanguageHint',
                      '新增商品固定使用系统默认语言，创建后可添加其他语言。',
                    )
                  : undefined
            }
            rules={[{ required: true }]}
          >
            <Select
              allowClear={isAddingLanguage}
              disabled={
                isCreating || isEditing || loadingLanguages || submitting
              }
              loading={loadingLanguages}
              placeholder={t('productManager.selectLanguage', '请选择内容语言')}
              options={languages
                .filter((language) => !isCreating || language.defaultLocal)
                .map((language) => ({
                  label: language.nativeName || language.name,
                  value: language.code,
                  disabled:
                    isAddingLanguage && existingLocaleCodes.has(language.code),
                }))}
            />
          </Form.Item>
          {isAddingLanguage ? (
            <p>
              {t(
                'productManager.sharedProduct',
                '当前商品：{name} · {slug} · ID {id}',
                {
                  name: currentProduct?.name ?? '',
                  slug: currentProduct?.slug ?? '',
                  id: currentProduct?.id ?? '',
                },
              )}
            </p>
          ) : (
            <div className="grid gap-x-5 md:grid-cols-2">
              <Form.Item
                name="slug"
                label={t('productManager.slug', '商品标识')}
                extra={t(
                  `productManager.${isEditing ? 'editSlugHint' : 'slugHint'}`,
                  isEditing
                    ? '用于官网详情页地址；修改后原地址将失效。'
                    : '用于官网详情页地址，例如 /products/wpc。',
                )}
                rules={[
                  { required: true },
                  {
                    pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                    message: t(
                      'productManager.slugInvalid',
                      '仅支持小写字母、数字和中划线，不能以中划线开头或结尾',
                    ),
                  },
                ]}
              >
                <Input placeholder="wpc" maxLength={128} />
              </Form.Item>
              <ProFormSelect
                name="categoryId"
                label={t('productManager.category', '所属分类')}
                rules={[{ required: true }]}
                params={{ locale: intl.locale }}
                showSearch
                fieldProps={{ optionFilterProp: 'label' }}
                extra={t(
                  'productManager.categoryHint',
                  '按当前界面语言加载分类；没有所需分类时，请先在分类管理中添加。',
                )}
                request={async () => {
                  const categories: Website.Category[] = [];
                  let pageNum = 1;
                  while (true) {
                    const page = await listCategories({
                      pageNum,
                      pageSize: 100,
                    });
                    categories.push(...page.records);
                    if (!page.records.length || categories.length >= page.total)
                      break;
                    pageNum += 1;
                  }
                  return categories.map((category) => ({
                    label: t(
                      'productManager.categoryOption',
                      '{name} ({code})',
                      {
                        name: category.name,
                        code: category.code,
                      },
                    ),
                    value: category.id,
                  }));
                }}
              />
              <Form.Item
                name="sortOrder"
                label={t('productManager.sortOrder', '展示排序')}
                extra={t('productManager.sortHint', '数值越小越靠前。')}
              >
                <InputNumber
                  className="w-full"
                  min={-2147483648}
                  max={2147483647}
                  precision={0}
                />
              </Form.Item>
              <Form.Item
                name="isRecommended"
                label={t('productManager.recommended', '全局推荐')}
                valuePropName="checked"
                extra={t(
                  'productManager.recommendedHint',
                  '是否用于官网全局推荐展示位。',
                )}
              >
                <Switch />
              </Form.Item>
              {isEditing && (
                <Form.Item
                  name="isShow"
                  label={t('productManager.status', '官网状态')}
                  valuePropName="checked"
                  extra={t(
                    'productManager.statusHint',
                    '是否在官网公开展示此商品。',
                  )}
                >
                  <Switch />
                </Form.Item>
              )}
            </div>
          )}
        </>
      );
    } else if (panel.key === 'card') {
      children = (
        <div className={styles.marketingLayout}>
          <div className={styles.coverSection}>
            <ImageField
              name="coverImageAttachmentId"
              label={t('productManager.coverImageUrl', '商品卡片封面')}
              initialUrl={editProduct?.coverImageUrl}
              disabled={busy}
              showError={(content) => messageApi.error(content)}
              onUploadingChange={handleUploadingChange}
            />
            <p className={styles.uploadHint}>
              {t(
                'productManager.coverUploadHint',
                '支持 JPG、PNG 格式，大小不超过 5 MB。',
              )}
            </p>
          </div>
          <div>
            <div className="grid gap-x-5 md:grid-cols-2">
              <TextField
                name="name"
                label={t('productManager.name', '商品名称')}
                placeholder={t(
                  'productManager.namePlaceholder',
                  '请输入商品名称',
                )}
                required
                maxLength={128}
              />
              <TextField
                name="subtitle"
                label={t('productManager.subtitle', '副标题')}
                placeholder={t(
                  'productManager.subtitlePlaceholder',
                  '例如英文名称或营销短语',
                )}
                maxLength={128}
              />
            </div>
            <TextField
              name="summary"
              label={t('productManager.summary', '卡片摘要')}
              placeholder={t(
                'productManager.summaryPlaceholder',
                '用于商品列表及关联商品卡片的简短介绍',
              )}
              multiline
              maxLength={300}
            />
            <TextField
              name="tagline"
              label={t('productManager.tagline', '详情页首屏文案')}
              placeholder={t(
                'productManager.taglinePlaceholder',
                '展示在详情页商品名称下方',
              )}
              multiline
              maxLength={500}
            />
          </div>
          <div className={styles.imageSections}>
            <div className={styles.productPresentation}>
              <ProductCarouselImages
                form={form}
                disabled={busy}
                showError={(content) => messageApi.error(content)}
                onUploadingChange={handleUploadingChange}
              />
              <Card
                size="small"
                title={
                  <span className={styles.cardTitle}>
                    <BulbOutlined />
                    {featureSection.title}
                  </span>
                }
                className={styles.featureSection}
              >
                <TextField
                  name="featureIntroduction"
                  label={t('productManager.sectionIntroduction', '板块介绍')}
                  placeholder={t(
                    'productManager.sectionIntroductionPlaceholder',
                    '请输入该模块的简要介绍',
                  )}
                  multiline
                  maxLength={300}
                />
                <p className={styles.sectionHint}>
                  {t(
                    'productManager.itemsHint',
                    '至少填写 4 条，可继续添加，并通过上移、下移调整官网展示顺序。',
                  )}
                </p>
                {renderDetailList(featureSection)}
              </Card>
            </div>
            <ProductDetailImages
              form={form}
              disabled={busy}
              showError={(content) => messageApi.error(content)}
              onUploadingChange={handleUploadingChange}
            />
          </div>
        </div>
      );
    } else {
      children = (
        <>
          <TextField
            name={panel.intro}
            label={t('productManager.sectionIntroduction', '板块介绍')}
            placeholder={t(
              'productManager.sectionIntroductionPlaceholder',
              '请输入该模块的简要介绍',
            )}
            multiline
            maxLength={300}
          />
          <p className={styles.sectionHint}>
            {t(
              'productManager.itemsHint',
              '至少填写 4 条，可继续添加，并通过上移、下移调整官网展示顺序。',
            )}
          </p>
          {panel.media ? renderMediaList(panel) : renderDetailList(panel)}
        </>
      );
    }
    return {
      key: panel.key,
      label: panelLabel(index, panel.title, panel.description, panel.key),
      children,
      forceRender: true,
    };
  });

  const initialValues = editProduct
    ? {
        categoryId: editProduct.categoryId,
        slug: editProduct.slug,
        sortOrder: editProduct.sortOrder,
        isShow: editProduct.isShow,
        isRecommended: editProduct.isRecommended,
        locale: editProduct.locale,
        name: editProduct.name,
        subtitle: editProduct.subtitle,
        summary: editProduct.summary,
        tagline: editProduct.tagline,
        featureIntroduction: editProduct.featureIntroduction,
        specificationIntroduction: editProduct.specificationIntroduction,
        applicationIntroduction: editProduct.applicationIntroduction,
        caseIntroduction: editProduct.caseIntroduction,
        coverImageAttachmentId: editProduct.coverImageAttachmentId,
        carouselImages:
          editProduct.carouselImages?.map(
            ({ imageAttachmentId, imageUrl }) => ({
              imageAttachmentId,
              imageUrl,
            }),
          ) ?? [],
        detailImages:
          editProduct.detailImages?.map(({ imageAttachmentId, imageUrl }) => ({
            imageAttachmentId,
            imageUrl,
          })) ?? [],
        features: editProduct.features?.map(({ title, content }) => ({
          title,
          content,
        })),
        specifications: editProduct.specifications?.map(
          ({ title, content }) => ({ title, content }),
        ),
        applications: editProduct.applications?.map(
          ({ title, imageAttachmentId, description }) => ({
            title,
            imageAttachmentId,
            description,
          }),
        ),
        cases: editProduct.cases?.map(
          ({ title, imageAttachmentId, description }) => ({
            title,
            imageAttachmentId,
            description,
          }),
        ),
      }
    : {
        sortOrder: 0,
        isShow: false,
        isRecommended: false,
        carouselImages: [],
        detailImages: [],
        features: Array.from({ length: 4 }, () => ({})),
        specifications: Array.from({ length: 4 }, () => ({})),
        applications: Array.from({ length: 4 }, () => ({})),
        cases: Array.from({ length: 4 }, () => ({})),
      };

  const pageTitle = isEditing
    ? t('productManager.edit', '修改商品')
    : isAddingLanguage
      ? t('productManager.addLanguage', '添加商品语言')
      : t('productManager.create', '新增商品');

  return (
    <WorkspacePage
      className={styles.editorPage}
      title={pageTitle}
      subtitle={
        currentProduct
          ? `${currentProduct.name} · ${currentProduct.slug}`
          : t(
              'productManager.editorSubtitle',
              '按照官网展示顺序，组织商品的完整内容',
            )
      }
      breadcrumb={
        <WorkspaceBreadcrumb
          items={[
            {
              key: 'website-config',
              label: t('menu.website-config', '官网配置'),
            },
            {
              key: 'product-manager',
              label: t('menu.website-config.product-manager', '商品管理'),
              onClick: close,
            },
            { key: 'current', label: pageTitle, current: true },
          ]}
        />
      }
    >
      {messageContext}
      <Form<ProductFormValues>
        className={styles.editorForm}
        form={form}
        layout="vertical"
        variant="outlined"
        onFinish={submit}
        disabled={busy}
        scrollToFirstError={{ block: 'center', focus: true }}
        validateMessages={{
          required: t('productManager.required', '此项为必填项'),
          whitespace: t('productManager.whitespace', '不能只填写空格'),
        }}
        initialValues={initialValues}
      >
        <section
          className={styles.editorNotice}
          aria-labelledby="editor-notice-title"
        >
          <span className={styles.noticeIcon} aria-hidden="true">
            {isEditing ? (
              <EditOutlined />
            ) : isAddingLanguage ? (
              <GlobalOutlined />
            ) : (
              <ShoppingOutlined />
            )}
          </span>
          <div className={styles.noticeContent}>
            <h2 id="editor-notice-title" className={styles.noticeTitle}>
              {isEditing
                ? t('productManager.editHint', '修改当前语言的商品内容')
                : isAddingLanguage
                  ? t(
                      'productManager.translationHint',
                      '为此商品添加一种新的语言内容',
                    )
                  : t('productManager.createHint', '创建商品及首种语言内容')}
            </h2>
            <p className={styles.noticeDescription}>
              {isEditing
                ? t(
                    'productManager.editDescription',
                    '可修改商品设置及当前语言内容；内容语言不可更换。',
                  )
                : isAddingLanguage
                  ? t(
                      'productManager.translationDescription',
                      '分类、商品标识和展示设置由所有语言共用。每种语言只能添加一次，已有语言不会被覆盖。',
                    )
                  : t(
                      'productManager.createDescription',
                      '请完整填写各模块内容；新商品默认隐藏，可在内容确认后再安排官网展示。',
                    )}
            </p>
          </div>
          <span className={styles.languageBadge}>
            <GlobalOutlined />
            {selectedLanguage?.nativeName ||
              selectedLanguage?.name ||
              t('productManager.language', '内容语言')}
          </span>
        </section>
        <div className={styles.editorLayout}>
          <nav
            className={styles.sectionNavigation}
            aria-label={t('productManager.sectionNavigation', '商品内容导航')}
          >
            {panels.map(({ key, title }, index) => (
              <button
                key={key}
                type="button"
                className={styles.navigationItem}
                aria-current={currentStep === index ? 'step' : undefined}
                onClick={() => goToPanel(index)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                {title}
              </button>
            ))}
          </nav>
          <Collapse
            className={styles.collapse}
            activeKey={activeKeys}
            expandIconPlacement="end"
            items={collapseItems}
            onChange={(key) => {
              const keys = (Array.isArray(key) ? key : [key]).map(String);
              const opened = keys.find((item) => !activeKeys.includes(item));
              if (opened) {
                const index = panels.findIndex((panel) => panel.key === opened);
                if (index >= 0) setCurrentStep(index);
              }
              setActiveKeys(keys);
            }}
          />
        </div>
      </Form>
      <FooterToolbar className={styles.editorFooter}>
        <Button key="cancel" size="large" disabled={busy} onClick={close}>
          {t('productManager.cancel', '取消')}
        </Button>
        <Button
          key="submit"
          type="primary"
          size="large"
          loading={submitting}
          disabled={
            loadingLanguages || languageUnavailable || uploadingImages > 0
          }
          onClick={() => form.submit()}
        >
          {isEditing
            ? t('productManager.updateSubmit', '保存修改')
            : isAddingLanguage
              ? t('productManager.addLanguage', '添加商品语言')
              : t('productManager.createSubmit', '创建商品')}
        </Button>
      </FooterToolbar>
    </WorkspacePage>
  );
};

export default ProductForm;
