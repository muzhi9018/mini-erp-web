import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  DeleteOutlined,
  PictureOutlined,
} from '@ant-design/icons';
import { App, Button, Image } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { uploadProductImage } from '@/services/product/product';
import { useStyles } from '../index.style';

const imageTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
];

export default function ImageEditor({
  value = [],
  onChange,
  disabled = false,
  readOnly = false,
  onUploadingChange,
  owner = 'product',
  compact = false,
}: {
  value?: Product.ImageDraft[];
  onChange?: (images: Product.ImageDraft[]) => void;
  disabled?: boolean;
  readOnly?: boolean;
  owner?: 'product' | 'sku';
  compact?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const latest = useRef(value);
  latest.current = value;
  const dragged = useRef<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [pending, setPending] = useState(0);
  const uploading = pending > 0;
  const uploadStatus = useRef(onUploadingChange);
  uploadStatus.current = onUploadingChange;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    uploadStatus.current?.(uploading);
    return () => uploadStatus.current?.(false);
  }, [uploading]);
  const update = (images: Product.ImageDraft[]) => {
    if (images.length && !images.some((image) => image.isCover))
      images = images.map((image, index) => ({
        ...image,
        isCover: index === 0,
      }));
    latest.current = images;
    onChange?.(images);
  };
  const move = (from: number, to: number) => {
    if (disabled || from === to || to < 0 || to >= latest.current.length)
      return;
    const images = [...latest.current];
    images.splice(to, 0, ...images.splice(from, 1));
    update(images);
  };
  const upload = async (file: File) => {
    if (!imageTypes.includes(file.type)) {
      message.error(
        t('product.imageType', '支持 JPEG、PNG、WebP、GIF、AVIF 和 BMP 图片。'),
      );
      return;
    }
    setPending((count) => count + 1);
    try {
      const attachment = await uploadProductImage(file);
      if (attachment.id == null)
        throw new Error(t('product.uploadResponse', '上传接口未返回附件 ID。'));
      if (mounted.current)
        update([
          ...latest.current,
          {
            attachmentId: attachment.id,
            url: attachment.previewUrl,
            isCover: latest.current.length === 0,
          },
        ]);
    } catch {
      if (mounted.current)
        message.error(t('product.uploadError', '图片上传失败，请重试。'));
    } finally {
      if (mounted.current) setPending((count) => count - 1);
    }
  };
  return (
    <div>
      {!value.length && (
        <div
          className={
            compact
              ? `text-center text-[13px] ${styles.muted}`
              : 'grid justify-items-center gap-2 py-4'
          }
        >
          {!compact && <PictureOutlined className={styles.muted} />}
          <span className={compact ? undefined : 'font-semibold'}>
            {t('product.emptyImages', '暂无图片')}
          </span>
        </div>
      )}
      <Image.PreviewGroup>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,112px),1fr))] gap-2.5">
          {value.map((image, index) => (
            <div
              key={image.attachmentId}
              className={styles.galleryItem}
              data-cover={image.isCover}
              data-drop={dropIndex === index}
              draggable={!readOnly && !disabled}
              onDragStart={(event) => {
                dragged.current = index;
                event.dataTransfer.setData('text/plain', String(index));
              }}
              onDragOver={(event) => {
                if (dragged.current == null || disabled || readOnly) return;
                event.preventDefault();
                setDropIndex(index);
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragged.current != null) move(dragged.current, index);
                dragged.current = null;
                setDropIndex(null);
              }}
              onDragEnd={() => {
                dragged.current = null;
                setDropIndex(null);
              }}
            >
              {image.url ? (
                <Image
                  src={image.url}
                  alt={t('product.images', '商品图片')}
                  width="100%"
                />
              ) : (
                <div className="grid aspect-square place-items-center">
                  <PictureOutlined />
                </div>
              )}
              {image.isCover && (
                <span className={styles.coverBadge}>
                  {t('product.cover', '主图')}
                </span>
              )}
              <div
                className={styles.recordActions}
                style={{
                  justifyContent: 'center',
                  alignItems: 'center',
                  padding: 3,
                }}
              >
                <span className={`text-xs ${styles.muted}`}>
                  {t('product.imagePosition', '第 {index} 张', {
                    index: index + 1,
                  })}
                </span>
                {!readOnly && (
                  <>
                    <Button
                      type="link"
                      className={styles.recordAction}
                      icon={<ArrowLeftOutlined />}
                      aria-label={t('product.moveUp', '前移图片')}
                      title={t('product.moveUp', '前移图片')}
                      disabled={disabled || index === 0}
                      onClick={() => move(index, index - 1)}
                    />
                    <Button
                      type="link"
                      className={styles.recordAction}
                      icon={<ArrowRightOutlined />}
                      aria-label={t('product.moveDown', '后移图片')}
                      title={t('product.moveDown', '后移图片')}
                      disabled={disabled || index === value.length - 1}
                      onClick={() => move(index, index + 1)}
                    />
                  </>
                )}
                {!readOnly && !image.isCover && (
                  <Button
                    type="link"
                    className={styles.recordAction}
                    disabled={disabled}
                    onClick={() =>
                      update(
                        latest.current.map((item, itemIndex) => ({
                          ...item,
                          isCover: index === itemIndex,
                        })),
                      )
                    }
                  >
                    {t('product.setCover', '设为主图')}
                  </Button>
                )}
                {!readOnly && (
                  <Button
                    type="link"
                    className={styles.recordAction}
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={t('product.removeImage', '移除图片')}
                    title={t('product.removeImage', '移除图片')}
                    disabled={disabled}
                    onClick={() =>
                      update(
                        latest.current.filter(
                          (_, itemIndex) => itemIndex !== index,
                        ),
                      )
                    }
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </Image.PreviewGroup>
      {!readOnly && (
        <div className={`${compact ? 'mt-[9px]' : 'mt-4'} grid gap-2`}>
          <label className="grid gap-1 text-[13px]">
            <span>
              {owner === 'sku'
                ? t('product.addSkuImages', '添加 SKU 图片')
                : t('product.addProductImages', '添加商品图片')}
            </span>
            <input
              type="file"
              className={styles.fileInput}
              multiple
              accept={imageTypes.join(',')}
              disabled={disabled || uploading}
              onChange={(event) => {
                const input = event.currentTarget;
                const files = Array.from(input.files ?? []);
                input.value = '';
                for (const file of files) void upload(file);
              }}
            />
            <small className={styles.muted}>
              {t('product.imageOrdering', '可选择多张，拖动或使用箭头排序。')}
            </small>
          </label>
          <div className="flex flex-wrap justify-between gap-2">
            <small className={styles.muted} aria-live="polite">
              {uploading
                ? t('product.uploading', '图片上传中，请稍候。')
                : t(
                    'product.imageReplacement',
                    '移除主图后，按新顺序由第一张补位。',
                  )}
            </small>
            {!!value.length && (
              <Button
                type="link"
                className={styles.recordAction}
                disabled={disabled || uploading}
                onClick={() => update([])}
              >
                {t('product.clearImages', '清空图片')}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
