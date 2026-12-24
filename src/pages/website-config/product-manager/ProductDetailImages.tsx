import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  HolderOutlined,
  InfoCircleFilled,
  PictureOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Button, Card, Form, Input, Upload } from 'antd';
import type { FormInstance } from 'antd/es/form';
import type { RcFile, UploadProps } from 'antd/es/upload/interface';
import { useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import type { ProductFormValues } from './formValues';
import { useStyles } from './index.style';
import {
  beforeProductImageUpload,
  createProductImageUploadRequest,
} from './productImageUpload';
import useImageReorder from './useImageReorder';

export default function ProductDetailImages({
  form,
  disabled,
  showError,
  onUploadingChange,
}: {
  form: FormInstance<ProductFormValues>;
  disabled: boolean;
  showError: (content: string) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const images: NonNullable<ProductFormValues['detailImages']> =
    Form.useWatch('detailImages', form) ??
    form.getFieldValue('detailImages') ??
    [];
  const viewer = useRef<HTMLElement>(null);
  const previewNodes = useRef(new Map<number, HTMLDivElement>());
  const [selectedKey, setSelectedKey] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const { dropKey, dragProps } = useImageReorder(disabled);

  const beforeUpload = (file: RcFile) =>
    beforeProductImageUpload(file, t, showError);

  const locateImage = (key: number) => {
    setSelectedKey(key);
    const container = viewer.current;
    const target = previewNodes.current.get(key);
    if (container && target) {
      container.scrollTo({
        top:
          container.scrollTop +
          target.getBoundingClientRect().top -
          container.getBoundingClientRect().top -
          container.clientTop,
        behavior: 'smooth',
      });
    }
  };

  return (
    <Card
      size="small"
      className={styles.imageSection}
      title={
        <span className={styles.cardTitle}>
          {t('productManager.detailImages', '商品详情图')}
          <span className={styles.previewBadge}>
            {t('productManager.livePreview', '实时预览')}
          </span>
        </span>
      }
    >
      <p className={styles.sectionHint}>
        {t(
          'productManager.detailEditorHint',
          '至少上传 1 张图片。支持 JPG、PNG 格式，每张不超过 5 MB。',
        )}{' '}
        {t(
          'productManager.detailImageSizeHint',
          '请统一图片宽度，建议宽度保持 1200px。',
        )}
      </p>
      <Form.List
        name="detailImages"
        rules={[
          {
            validator: async (
              _: unknown,
              items?: ProductFormValues['detailImages'],
            ) => {
              if (!items?.some((item) => item?.imageAttachmentId != null)) {
                throw new Error(
                  t('productManager.minimumImages', '至少上传 1 张图片'),
                );
              }
            },
          },
        ]}
      >
        {(fields, { add, remove, move }, { errors }) => {
          const previews = fields.flatMap((field) => {
            const image = images[field.name];
            return image?.imageAttachmentId != null && image.imageUrl
              ? [{ key: field.key, url: image.imageUrl, index: field.name }]
              : [];
          });
          const activeKey = previews.some(({ key }) => key === selectedKey)
            ? selectedKey
            : previews[0]?.key;
          const customRequest = createProductImageUploadRequest({
            t,
            showError,
            setUploading,
            onUploadingChange,
            onUploaded: (attachment) => {
              add({
                imageAttachmentId: attachment.id,
                imageUrl: attachment.previewUrl,
              });
            },
          });
          const uploadProps: UploadProps = {
            accept: 'image/jpeg,image/png',
            showUploadList: false,
            beforeUpload,
            customRequest,
            disabled: disabled || uploading,
          };
          const keys = fields.map(({ key }) => key);

          return (
            <>
              <div
                className={`${styles.productPresentation} ${styles.detailPresentation}`}
              >
                <section
                  className={`${styles.detailPanel} ${styles.detailPreviewPanel}`}
                >
                  <div className={styles.detailPanelHeader}>
                    <h3>{t('productManager.detailPreview', '详情预览')}</h3>
                    <span>
                      {t('productManager.detailPreviewOrder', '按上传顺序展示')}
                    </span>
                  </div>
                  <section
                    ref={viewer}
                    className={styles.detailViewer}
                    aria-label={t('productManager.detailPreview', '详情预览')}
                    // biome-ignore lint/a11y/noNoninteractiveTabindex: The scrollable preview needs keyboard access.
                    tabIndex={0}
                  >
                    {previews.length ? (
                      previews.map(({ key, url, index }) => (
                        <div
                          key={key}
                          ref={(node) => {
                            if (node) previewNodes.current.set(key, node);
                            else previewNodes.current.delete(key);
                          }}
                          className={styles.detailPreviewImage}
                          data-active={activeKey === key}
                        >
                          <img
                            src={url}
                            alt={t(
                              'productManager.detailPreviewImage',
                              '详情预览图片 {index}',
                              {
                                index: index + 1,
                              },
                            )}
                            draggable={false}
                          />
                        </div>
                      ))
                    ) : (
                      <div className={styles.detailEmpty}>
                        <PictureOutlined />
                        <strong>
                          {t('productManager.detailPreview', '详情预览')}
                        </strong>
                        <span>
                          {t(
                            'productManager.detailPreviewEmpty',
                            '上传图片后，在这里连续预览商品详情',
                          )}
                        </span>
                      </div>
                    )}
                  </section>
                </section>
                <section
                  className={`${styles.detailPanel} ${styles.detailManagementPanel}`}
                >
                  <div className={styles.detailPanelHeader}>
                    <div className={styles.detailManagementTitle}>
                      <h3>{t('productManager.imageManagement', '图片管理')}</h3>
                      <span>
                        {t('productManager.imageCount', '共 {count} 张', {
                          count: fields.length,
                        })}
                      </span>
                    </div>
                    <Upload {...uploadProps}>
                      <Button
                        icon={<PlusOutlined />}
                        disabled={disabled || uploading}
                        loading={uploading}
                        aria-label={t(
                          'productManager.uploadDetailImage',
                          '上传详情图片',
                        )}
                      >
                        {t('productManager.itemImage', '上传图片')}
                      </Button>
                    </Upload>
                  </div>
                  <p className={styles.sectionHint}>
                    {t(
                      'productManager.detailManagementHint',
                      '拖动调整顺序，点击缩略图定位预览',
                    )}
                  </p>
                  <ul
                    className={styles.detailThumbnails}
                    aria-label={t(
                      'productManager.detailImageOrder',
                      '详情图片顺序',
                    )}
                  >
                    {fields.map((field, index) => (
                      <li
                        key={field.key}
                        {...dragProps(keys, move, field.key, index)}
                        className={`${styles.carouselThumbnail} ${styles.detailThumbnail}`}
                        data-active={activeKey === field.key}
                        data-drop-target={dropKey === field.key}
                      >
                        <Form.Item name={[field.name, 'imageUrl']} hidden>
                          <Input />
                        </Form.Item>
                        <Form.Item
                          name={[field.name, 'imageAttachmentId']}
                          hidden
                          rules={[{ required: true }]}
                        >
                          <Input />
                        </Form.Item>
                        <div className={styles.detailThumbnailHeader}>
                          <span>{String(index + 1).padStart(2, '0')}</span>
                          {activeKey === field.key && (
                            <span className={styles.previewBadge}>
                              {t('productManager.currentPreview', '当前预览')}
                            </span>
                          )}
                          <HolderOutlined
                            title={t(
                              'productManager.carouselDragHint',
                              '拖动调整顺序',
                            )}
                          />
                        </div>
                        <button
                          type="button"
                          className={styles.detailThumbnailImage}
                          aria-label={t(
                            'productManager.selectDetailImage',
                            '预览第 {index} 张详情图',
                            {
                              index: index + 1,
                            },
                          )}
                          aria-pressed={activeKey === field.key}
                          onClick={() => locateImage(field.key)}
                        >
                          {images[field.name]?.imageUrl ? (
                            <img
                              src={images[field.name].imageUrl}
                              alt={t('productManager.itemImage', '上传图片')}
                              draggable={false}
                            />
                          ) : (
                            <PictureOutlined />
                          )}
                        </button>
                        <div className={styles.detailThumbnailActions}>
                          <Button
                            size="small"
                            icon={<ArrowUpOutlined />}
                            aria-label={t('productManager.moveUp', '上移')}
                            title={t('productManager.moveUp', '上移')}
                            disabled={disabled || index === 0}
                            onClick={() => move(index, index - 1)}
                          />
                          <Button
                            size="small"
                            icon={<ArrowDownOutlined />}
                            aria-label={t('productManager.moveDown', '下移')}
                            title={t('productManager.moveDown', '下移')}
                            disabled={disabled || index === fields.length - 1}
                            onClick={() => move(index, index + 1)}
                          />
                          <Button
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            aria-label={t('productManager.remove', '删除')}
                            title={t('productManager.remove', '删除')}
                            disabled={disabled}
                            onClick={() => remove(index)}
                          />
                        </div>
                      </li>
                    ))}
                    <li className={styles.detailUpload}>
                      <Upload {...uploadProps}>
                        <Button
                          type="dashed"
                          icon={<PlusOutlined />}
                          className={styles.detailAddButton}
                          disabled={disabled || uploading}
                          loading={uploading}
                          aria-label={t(
                            'productManager.addDetailImage',
                            '添加详情图片',
                          )}
                        >
                          {t('productManager.itemImage', '上传图片')}
                        </Button>
                      </Upload>
                    </li>
                  </ul>
                  <p className={styles.detailSyncHint}>
                    <InfoCircleFilled />
                    {t(
                      'productManager.detailSyncHint',
                      '上传、排序或删除后，左侧预览实时更新',
                    )}
                  </p>
                </section>
              </div>
              <div className={styles.carouselErrors}>
                <Form.ErrorList errors={errors} />
              </div>
            </>
          );
        }}
      </Form.List>
    </Card>
  );
}
