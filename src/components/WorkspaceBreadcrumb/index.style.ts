import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ token, css }) => ({
  crumbs: css`
    min-height: 20px;
    margin: 0;
    padding: 0;
    color: ${token.colorTextSecondary};
    font-size: 12px;
    line-height: 20px;
    letter-spacing: 0.01em;
    ol {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      max-width: 100%;
    }
    li + li::before {
      content: '';
      flex: none;
      width: 5px;
      height: 5px;
      margin-right: 2px;
      border-top: 1px solid currentColor;
      border-right: 1px solid currentColor;
      transform: rotate(45deg);
    }
    a,
    button {
      position: relative;
      min-height: 20px;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: transparent;
      color: ${token.colorLink};
      box-shadow: none;
      font: inherit;
      font-weight: 400;
      line-height: 20px;
      text-decoration: none;
      cursor: pointer;
    }
    a::before,
    button::before {
      content: '';
      position: absolute;
      inset: -8px -4px;
    }
    a:hover,
    button:hover {
      background: transparent;
      color: ${token.colorLink};
      text-decoration: underline;
    }
    a:focus-visible,
    button:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 3px;
      border-radius: 2px;
    }
    [aria-current='page'] {
      color: ${token.colorText};
      font-weight: 600;
    }
    span { overflow-wrap: anywhere; }
  `,
}));
