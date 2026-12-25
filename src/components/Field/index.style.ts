import { createStyles } from 'antd-style';

export const useFieldStyles = createStyles(({ css, token }) => ({
  field: css`
    display: grid; gap: 5px; min-width: 0; align-content: start; font-size: 13px;
    label { font-size: 12px; line-height: 18px; font-weight: 500; letter-spacing: 0.01em; }
    label [aria-hidden=true] { color: ${token.colorError}; }
    .ant-picker, .ant-select { width: 100%; }
  `,
  error: css`color: ${token.colorError}; font-size: 12px;`,
}));
