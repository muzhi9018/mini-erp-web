import { AppstoreOutlined } from '@ant-design/icons';
import { Link } from '@umijs/max';
import { ConfigProvider, type ThemeConfig } from 'antd';
import type { ReactNode } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles } from './index.style';
import { useProductText } from './shared';

const productTheme: ThemeConfig = {
  token: { controlHeight: 36, borderRadius: 8, fontSize: 14, lineHeight: 1.55 },
  components: {
    Button: {
      fontWeight: 550,
      paddingInline: 11,
      contentFontSizeSM: 13,
      paddingInlineSM: 6,
    },
    Form: {
      itemMarginBottom: 13,
      verticalLabelPadding: '0 0 5px',
      labelFontSize: 13,
    },
    Table: {
      cellPaddingBlock: 10,
      cellPaddingInline: 12,
      cellPaddingBlockSM: 10,
      cellPaddingInlineSM: 8,
    },
  },
};

export default function ProductPage({
  label,
  nested = false,
  heading,
  steps,
  children,
}: {
  label: string;
  nested?: boolean;
  heading?: ReactNode;
  steps?: ReactNode;
  children: ReactNode;
}) {
  const t = useProductText();
  const { styles } = useStyles();
  const items = [
    {
      title: (
        <span className="inline-flex items-center gap-2">
          <AppstoreOutlined />
          {t('managerTitle')}
        </span>
      ),
    },
    ...(nested
      ? [
          {
            title: <Link to="/product-manager/product">{t('title')}</Link>,
          },
        ]
      : []),
    { title: <strong>{label}</strong> },
  ];
  return (
    <ConfigProvider
      variant="outlined"
      theme={productTheme}
      button={{ autoInsertSpace: false }}
      form={{
        requiredMark: (label, { required }) => (
          <>
            {label}
            {required && (
              <span className={styles.required} aria-hidden="true" />
            )}
          </>
        ),
      }}
      modal={{
        style: { top: 12 },
        classNames: {
          container: `${styles.modalContainer} ${styles.controls}`,
          header: styles.modalHeader,
          title: styles.modalTitle,
          body: styles.modalBody,
          footer: styles.modalFooter,
        },
      }}
    >
      <WorkspacePage
        items={items}
        className={`${styles.workspace} ${styles.controls}`}
        header={
          <>
            {heading}
            {steps}
          </>
        }
      >
        {children}
      </WorkspacePage>
    </ConfigProvider>
  );
}
