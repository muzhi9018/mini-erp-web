import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ token, css }) => ({
  page: css`
    &.ant-pro-page-container .ant-pro-page-container-children-container { padding: 0; }
    && .ant-pro-page-container-warp-page-header {
      padding: 19px clamp(14px, 3.2vw, 36px);
      background: ${token.colorBgContainer};
      border-bottom: 1px solid ${token.colorBorderSecondary};
      line-height: 1.55;
      .ant-page-header-breadcrumb { padding-top: 0; font-size: 12px; line-height: 20px; }
      .ant-page-header-content { padding-top: 16px; }
    }
    container: workspace / inline-size;
    min-width: 0;
    background: ${token.colorBgLayout};
    color: ${token.colorText};
    font-family: ${token.fontFamily};
    font-size: 14px;
    line-height: 1.55;
    h1, h2, p, dl, dd { margin: 0; }
    h2 { line-height: 1.35; }
    h3 { font-size: 15px; }
  `,
  headline: css`
    display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
    gap: 12px;
  `,
  title: css`font-size: 29px; line-height: 1.3; font-weight: 720; overflow-wrap: anywhere;`,
  subtitle: css`margin-top: 4px; color: ${token.colorTextSecondary}; font-size: 12px; line-height: 1.55;`,
  content: css`
    display: grid; gap: 16px; min-width: 0;
    padding: 22px clamp(14px, 3.2vw, 36px) 28px;
  `,
}));
