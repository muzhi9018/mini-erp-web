import { useQuery } from '@tanstack/react-query';
import { useAccess } from '@umijs/max';
import { listCategories } from '@/services/product/category';

export function useProductCategories() {
  const { hasPermission } = useAccess();
  return useQuery({
    queryKey: ['productCategories'],
    queryFn: listCategories,
    enabled: hasPermission('product-manager:product-category:query'),
  });
}
