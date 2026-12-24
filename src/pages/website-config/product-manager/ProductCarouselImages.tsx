import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  HolderOutlined,
  LeftOutlined,
  PictureOutlined,
  PlusOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { Button, Card, Carousel, Form, Input, Upload } from 'antd';
import type { CarouselRef } from 'antd/es/carousel';
import type { FormInstance } from 'antd/es/form';
import type { RcFile } from 'antd/es/upload/interface';
import { useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import type { ProductFormValues } from './formValues';
import { useStyles } from './index.style';
import {
  beforeProductImageUpload,
  createProductImageUploadRequest,
} from './productImageUpload';
import useImageReorder from './useImageReorder';

export default function ProductCarouselImages({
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
  const images: NonNullable<ProductFormValues['carouselImages']> =
    Form.useWatch('carouselImages', form) ??
    form.getFieldValue('carouselImages') ??
    [];
  const carousel = useRef<CarouselRef>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [uploading, setUploading] = useState(false);
  const { dropKey, dragProps } = useImageReorder(disabled);

  const beforeUpload = (file: RcFile) =>
    beforeProductImageUpload(file, t, showError);

  return (
    <Card
      size="small"
      title={t('productManager.carouselImages', '商品轮播图')}
      className={styles.imageSection}
    >
      <p className={styles.sectionHint}>
        {t(
          'productManager.carouselEditorHint',
          '至少上传 1 张图片，拖动下方图片调整顺序，点击缩略图预览。支持 JPG、PNG 格式，每张不超过 5 MB。',
        )}
        <br />
        {t(
          'productManager.carouselImageSizeHint',
          '图片比例 1:1，建议尺寸 1200px × 1200px。',
        )}
      </p>
      <Form.List
        name="carouselImages"
        rules={[
          {
            validator: async (
              _: unknown,
              items?: ProductFormValues['carouselImages'],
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
              ? [{ key: field.key, url: image.imageUrl }]
              : [];
          });
          const current = previews[Math.min(activeSlide, previews.length - 1)];
          const customRequest = createProductImageUploadRequest({
            t,
            showError,
            setUploading,
            onUploadingChange,
            onUploaded: (attachment) => {
              setActiveSlide(0);
              add({
                imageAttachmentId: attachment.id,
                imageUrl: attachment.previewUrl,
              });
            },
          });
          const reorder = (from: number, to: number) => {
            setActiveSlide(0);
            move(from, to);
          };
          const keys = fields.map(({ key }) => key);

          return (
            <>
              <div className={styles.carouselEditor}>
                <section
                  className={styles.carouselPreview}
                  aria-label={t('productManager.carouselPreview', '轮播预览')}
                >
                  {previews.length ? (
                    <>
                      <Carousel
                        key={previews.map(({ key }) => key).join(',')}
                        ref={carousel}
                        autoplay={previews.length > 1}
                        autoplaySpeed={4000}
                        afterChange={setActiveSlide}
                        className={styles.carouselSlider}
                      >
                        {previews.map(({ key, url }, index) => (
                          <div key={key}>
                            <img
                              src={url}
                              alt={t(
                                'productManager.carouselPreviewImage',
                                '轮播预览图片 {index}',
                                {
                                  index: index + 1,
                                },
                              )}
                              draggable={false}
                            />
                          </div>
                        ))}
                      </Carousel>
                      {previews.length > 1 && (
                        <>
                          <Button
                            shape="circle"
                            className={styles.carouselPrevious}
                            icon={<LeftOutlined />}
                            aria-label={t(
                              'productManager.previousImage',
                              '上一张图片',
                            )}
                            onClick={() => carousel.current?.prev()}
                          />
                          <Button
                            shape="circle"
                            className={styles.carouselNext}
                            icon={<RightOutlined />}
                            aria-label={t(
                              'productManager.nextImage',
                              '下一张图片',
                            )}
                            onClick={() => carousel.current?.next()}
                          />
                        </>
                      )}
                      <span
                        className={styles.carouselCounter}
                        aria-live="polite"
                      >
                        {Math.min(activeSlide, previews.length - 1) + 1} /{' '}
                        {previews.length}
                      </span>
                    </>
                  ) : (
                    <div className={styles.carouselEmpty}>
                      <PictureOutlined />
                      <strong>
                        {t('productManager.carouselPreview', '轮播预览')}
                      </strong>
                      <span>
                        {t(
                          'productManager.carouselPreviewEmpty',
                          '上传图片后，在这里实时预览轮播效果',
                        )}
                      </span>
                    </div>
                  )}
                </section>
                <ul
                  className={styles.carouselThumbnails}
                  aria-label={t(
                    'productManager.carouselImageOrder',
                    '轮播图片顺序',
                  )}
                >
                  {fields.map((field, index) => (
                    <li
                      key={field.key}
                      {...dragProps(keys, reorder, field.key, index)}
                      className={styles.carouselThumbnail}
                      data-active={current?.key === field.key}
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
                      <button
                        type="button"
                        className={styles.carouselThumbnailImage}
                        aria-label={t(
                          'productManager.selectCarouselImage',
                          '预览第 {index} 张轮播图',
                          { index: index + 1 },
                        )}
                        aria-pressed={current?.key === field.key}
                        onClick={() => {
                          const slide = previews.findIndex(
                            ({ key }) => key === field.key,
                          );
                          if (slide >= 0) carousel.current?.goTo(slide);
                        }}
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
                      <div className={styles.carouselThumbnailToolbar}>
                        <span
                          className={styles.carouselDragHandle}
                          title={t(
                            'productManager.carouselDragHint',
                            '拖动调整顺序',
                          )}
                        >
                          <HolderOutlined />
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className={styles.cardActions}>
                          <Button
                            size="small"
                            icon={<ArrowUpOutlined />}
                            aria-label={t('productManager.moveUp', '上移')}
                            title={t('productManager.moveUp', '上移')}
                            disabled={disabled || index === 0}
                            onClick={() => reorder(index, index - 1)}
                          />
                          <Button
                            size="small"
                            icon={<ArrowDownOutlined />}
                            aria-label={t('productManager.moveDown', '下移')}
                            title={t('productManager.moveDown', '下移')}
                            disabled={disabled || index === fields.length - 1}
                            onClick={() => reorder(index, index + 1)}
                          />
                          <Button
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            aria-label={t('productManager.remove', '删除')}
                            title={t('productManager.remove', '删除')}
                            disabled={disabled}
                            onClick={() => {
                              setActiveSlide(0);
                              remove(index);
                            }}
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                  <li className={styles.carouselUpload}>
                    <Upload
                      accept="image/jpeg,image/png"
                      showUploadList={false}
                      beforeUpload={beforeUpload}
                      customRequest={customRequest}
                      disabled={disabled}
                    >
                      <Button
                        type="dashed"
                        disabled={disabled}
                        loading={uploading}
                        icon={<PlusOutlined />}
                        className={styles.carouselAddButton}
                        aria-label={t('productManager.addImage', '添加图片')}
                      >
                        {t('productManager.addImage', '添加图片')}
                      </Button>
                    </Upload>
                  </li>
                </ul>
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
