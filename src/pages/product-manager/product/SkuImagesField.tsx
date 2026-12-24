import { Form } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import { ProductCount } from '../shared';
import ImageEditor from './ImageEditor';

export default function SkuImagesField({
  prefix,
  onUploadingChange,
}: {
  prefix: (string | number)[];
  onUploadingChange: (uploading: boolean) => void;
}) {
  const t = useI18n();
  const name = [...prefix, 'images'];
  const images: Product.ImageDraft[] = Form.useWatch(name) ?? [];
  return (
    <details>
      <summary className="cursor-pointer">
        {t('product.skuImages', 'SKU 图片')}{' '}
        <ProductCount>
          {images.length
            ? t('product.imageCount', '{count} 张', { count: images.length })
            : t('product.optional', '选填')}
        </ProductCount>
      </summary>
      <p className="mt-3">
        {t(
          'product.skuImageFallback',
          '没有自定义图片时，SKU 缩略图显示商品主图。',
        )}
      </p>
      <Form.Item name={name} initialValue={[]}>
        <ImageEditor owner="sku" onUploadingChange={onUploadingChange} />
      </Form.Item>
    </details>
  );
}
