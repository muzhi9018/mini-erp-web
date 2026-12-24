import { createStyles } from 'antd-style';
import type { ReactNode } from 'react';

const useStyles = createStyles(({ token, css }) => ({
  banner: css`
    display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap;
    padding: 12px 16px; border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px; background: ${token.colorBgContainer};
    font-size: 13px; line-height: 1.55; min-width: 0;
  `,
  label: css`
    display: inline-flex; align-items: center; padding: 2px 9px;
    border-radius: 999px; font-size: 12px; font-weight: 600; flex: none;
  `,
  text: css`margin: 0; min-width: 0; flex: 1; overflow-wrap: anywhere;`,
  info: css`
    border-color: color-mix(in srgb, ${token.colorPrimary} 28%, ${token.colorBorderSecondary});
    background: color-mix(in srgb, ${token.colorPrimary} 4.5%, ${token.colorBgContainer});
    > span { color: ${token.colorPrimary};
      background: color-mix(in srgb, ${token.colorPrimary} 12%, ${token.colorBgContainer}); }
  `,
  ok: css`
    border-color: color-mix(in srgb, ${token.colorSuccess} 32%, ${token.colorBorderSecondary});
    background: color-mix(in srgb, ${token.colorSuccess} 5%, ${token.colorBgContainer});
    > span { color: ${token.colorSuccess};
      background: color-mix(in srgb, ${token.colorSuccess} 13%, ${token.colorBgContainer}); }
  `,
  warn: css`
    border-color: color-mix(in srgb, ${token.colorWarning} 35%, ${token.colorBorderSecondary});
    background: color-mix(in srgb, ${token.colorWarning} 6%, ${token.colorBgContainer});
    > span { color: ${token.colorWarning};
      background: color-mix(in srgb, ${token.colorWarning} 14%, ${token.colorBgContainer}); }
  `,
  err: css`
    border-color: color-mix(in srgb, ${token.colorError} 35%, ${token.colorBorderSecondary});
    background: color-mix(in srgb, ${token.colorError} 5%, ${token.colorBgContainer});
    > span { color: ${token.colorError};
      background: color-mix(in srgb, ${token.colorError} 12%, ${token.colorBgContainer}); }
  `,
}));

export function PaymentBanner({
  tone = 'info',
  label,
  children,
}: {
  tone?: 'info' | 'ok' | 'warn' | 'err';
  label: string;
  children: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <div className={`${styles.banner} ${styles[tone]}`}>
      <span className={styles.label}>{label}</span>
      <p className={styles.text}>{children}</p>
    </div>
  );
}
