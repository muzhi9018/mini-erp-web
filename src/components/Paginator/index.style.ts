import { createStyles } from 'antd-style';

export const usePaginatorStyles = createStyles(({ css }) => ({
  pagination: css`
    padding: 12px 16px; justify-content: flex-end;
    && .ant-pagination-item, && :is(.ant-pagination-prev, .ant-pagination-next) {
      min-width: 30px; height: 30px; line-height: 28px;
    }
  `,
}));
