import { useIntl } from '@umijs/max';
import { createStyles } from 'antd-style';
import React from 'react';

const useStyles = createStyles(({ token, css }) => ({
  footer: css`
    padding: 32px 16px;
    text-align: center;
    color: ${token.colorTextSecondary};
    font-size: 12px;
    line-height: 1.55;
    background: transparent;
  `,
  copyright: css`
    margin: 0;
  `,
}));

const Footer: React.FC<{ className?: string }> = ({ className }) => {
  const intl = useIntl();
  const { styles } = useStyles();
  const year = new Date().getFullYear();

  return (
    <div className={`${styles.footer} ${className ?? ''}`}>
      <div className={styles.copyright}>
        {intl.formatMessage({ id: 'website.footer.copyright' })}
      </div>
    </div>
  );
};

export default Footer;
