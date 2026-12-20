import { Pagination, type PaginationProps } from 'antd';
import { cloneElement, type ReactElement } from 'react';
import { usePaginatorStyles } from './index.style';

export const pageSize = 15;

export function Paginator({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const { styles } = usePaginatorStyles();
  if (!total) return null;
  return (
    <Pagination
      current={page}
      total={total}
      pageSize={pageSize}
      onChange={onChange}
      showSizeChanger={false}
      className={styles.pagination}
    />
  );
}

export function paginationItemRender({
  previous,
  next,
}: {
  previous: string;
  next: string;
}): PaginationProps['itemRender'] {
  return (_, type, original) => {
    if (type === 'prev')
      return cloneElement(original as ReactElement<Record<string, unknown>>, {
        'aria-label': previous,
      });
    if (type === 'next')
      return cloneElement(original as ReactElement<Record<string, unknown>>, {
        'aria-label': next,
      });
    return original;
  };
}
