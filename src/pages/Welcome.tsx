import { Link, useAccess, useIntl } from '@umijs/max';
import WorkspaceBreadcrumb from '@/components/WorkspaceBreadcrumb';
import styles from './Welcome.module.css';

type ShortcutKey = 'product' | 'sales' | 'finance' | 'team';

const shortcuts: {
  key: ShortcutKey;
  path: string;
  titleId: string;
  descId: string;
  access: string;
}[] = [
  {
    key: 'product',
    path: '/product-manager/product',
    titleId: 'menu.product-manager',
    descId: 'welcome.product.desc',
    access: 'product-manager:product:query',
  },
  {
    key: 'sales',
    path: '/sales-manager/quotation',
    titleId: 'menu.sales-manager',
    descId: 'welcome.sales.desc',
    access: 'sales-manager:quotation',
  },
  {
    key: 'finance',
    path: '/finance-manager/sales-order-payment',
    titleId: 'menu.finance-manager',
    descId: 'welcome.finance.desc',
    access: 'finance-manager:sales-order-payment',
  },
  {
    key: 'team',
    path: '/team-manager/salesperson',
    titleId: 'menu.team-manager',
    descId: 'welcome.team.desc',
    access: 'team-manager:salesperson:query',
  },
];

function BrandMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 21h18M4 20v-7l5-4 5 4v7M14 12V4l5-2v18M7 20v-5h4v5M16 6h1m-1 3h1" />
    </svg>
  );
}

function ShortcutIcon({ name }: { name: ShortcutKey }) {
  const common = {
    viewBox: '0 0 24 24',
    width: 30,
    height: 30,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (name === 'product') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
      </svg>
    );
  }
  if (name === 'sales') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6" />
      </svg>
    );
  }
  if (name === 'finance') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="m5 12 4 4 10-10" />
      </svg>
    );
  }
  return (
    <svg {...common} aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.9M15 3.2a4 4 0 0 1 0 7.6" />
      <circle cx="9" cy="7" r="4" />
    </svg>
  );
}

export default function Welcome() {
  const intl = useIntl();
  const { hasPermission } = useAccess();
  const t = (id: string, defaultMessage: string) =>
    intl.formatMessage({ id, defaultMessage });
  const visibleShortcuts = shortcuts.filter((item) =>
    hasPermission(item.access),
  );

  return (
    <div className={`${styles.welcome} welcome`}>
      <div className={styles.crumb}>
        <WorkspaceBreadcrumb
          items={[
            { key: 'workspace', label: t('shell.workspace', '工作区') },
            { key: 'welcome', label: t('menu.welcome', '欢迎'), current: true },
          ]}
        />
      </div>
      <h1 tabIndex={-1}>{t('welcome.title', '欢迎使用 MINI ERP')}</h1>
      <p className={styles.intro}>
        {t('welcome.intro', '从左侧菜单进入业务模块，开始体验完整的操作流程。')}
      </p>
      <section className={styles.card} aria-labelledby="welcome-title">
        <div className={styles.eyebrow}>
          <BrandMark />
          <span>{t('welcome.eyebrow', '筑绿 MINI ERP')}</span>
        </div>
        <h2 id="welcome-title">
          {t('welcome.headline', '商品、销售与财务，')}
          <br />
          <span>{t('welcome.headlineAccent', '在一个工作区完成。')}</span>
        </h2>
        <p className={styles.description}>
          {t(
            'welcome.description',
            '维护商品档案、规格和 SKU，管理分类与计量单位；创建报价、复用常用模板，并预览客户版单据；跟进订单、收款审核与财务完结；维护销售员与代理档案。',
          )}
        </p>
        {visibleShortcuts.length > 0 && (
          <div className={styles.shortcuts}>
            {visibleShortcuts.map((item) => (
              <Link key={item.key} to={item.path} className={styles.shortcut}>
                <ShortcutIcon name={item.key} />
                <strong>
                  {t(item.titleId, intl.formatMessage({ id: item.titleId }))}
                </strong>
                <span>
                  {t(item.descId, intl.formatMessage({ id: item.descId }))}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
