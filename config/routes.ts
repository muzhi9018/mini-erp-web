// import { CONTEXT_PATH } from "./constants";

// function icon(path: string) {
//   return CONTEXT_PATH.concat('/icons', path);
// }

export default [
  {
    path: '/user',
    layout: false,
    routes: [
      {
        name: 'login',
        path: '/user/login',
        component: './user/login',
      },
    ],
  },
  {
    path: '/products/:slug',
    component: './website/products/detail',
    layout: false,
  },
  {
    path: '/products',
    component: './website/products',
    layout: false,
  },
  {
    path: '/',
    component: './website/home',
    layout: false,
  },
  {
    path: '/welcome',
    name: 'welcome',
    icon: 'smile',
    component: './Welcome',
  },
  {
    // 密码库
    path: '/vault',
    name: 'vault',
    icon: 'SafetyCertificateOutlined',
    access: 'vault',
    routes: [
      {
        path: '/vault',
        redirect: '/vault/personal-vault',
      },
      // 个人密码库
      {
        path: '/vault/personal-vault',
        name: 'personal-vault',
        component: './vault/personal-vault',
        access: 'vault:personal-vault',
      },
      // 密码库站点
      {
        path: '/vault/vault-site',
        name: 'vault-site',
        component: './vault/vault-site',
        access: 'vault:vault-site',
      },
    ],
  },
  {
    path: '/product-manager',
    name: 'product-manager',
    icon: 'AppstoreOutlined',
    access: 'product-manager',
    routes: [
      {
        path: '/product-manager',
        component: './product-manager',
        hideInMenu: true,
      },
      {
        path: '/product-manager/product',
        name: 'product',
        component: './product-manager/product',
        access: 'product-manager:product',
      },
      {
        path: '/product-manager/product/create',
        name: 'create',
        component: './product-manager/product/create',
        access: 'product-manager:product:create',
        hideInMenu: true,
        parentKeys: ['/product-manager/product'],
      },
      {
        path: '/product-manager/product/:id',
        name: 'detail',
        component: './product-manager/product/detail',
        access: 'product-manager:product:query',
        hideInMenu: true,
        parentKeys: ['/product-manager/product'],
      },
      {
        path: '/product-manager/product-category',
        name: 'product-category',
        component: './product-manager/product-category',
        access: 'product-manager:product-category',
      },
      {
        path: '/product-manager/product-unit',
        name: 'product-unit',
        component: './product-manager/product-unit',
        access: 'product-manager:product-unit',
      },
    ],
  },
  {
    // 销售管理目录，沿用角色配置的菜单权限。
    path: '/sales-manager',
    name: 'sales-manager',
    icon: 'FileTextOutlined',
    access: 'sales-manager',
    routes: [
      {
        // 访问销售管理根路径时，依据菜单权限选择默认页面。
        path: '/sales-manager',
        component: './sales-manager',
        hideInMenu: true,
      },
      {
        path: '/sales-manager/quotation',
        name: 'quotation',
        component: './sales-manager/quotation',
        access: 'sales-manager:quotation',
      },
      {
        path: '/sales-manager/quotation/create',
        name: 'quotation-create',
        component: './sales-manager/quotation/create',
        access: 'sales-manager:quotation',
        hideInMenu: true,
        parentKeys: ['/sales-manager/quotation'],
      },
      {
        path: '/sales-manager/quotation/:id',
        name: 'quotation-detail',
        component: './sales-manager/quotation/detail',
        access: 'sales-manager:quotation',
        hideInMenu: true,
        parentKeys: ['/sales-manager/quotation'],
      },
      {
        path: '/sales-manager/quotation/:id/edit',
        name: 'quotation-edit',
        component: './sales-manager/quotation/edit',
        access: 'sales-manager:quotation',
        hideInMenu: true,
        parentKeys: ['/sales-manager/quotation'],
      },
      {
        path: '/sales-manager/quotation/:id/copy',
        name: 'quotation-copy',
        component: './sales-manager/quotation/copy',
        access: 'sales-manager:quotation',
        hideInMenu: true,
        parentKeys: ['/sales-manager/quotation'],
      },
      {
        // 报价模板入口，个人和公共模板在同一页面切换。
        path: '/sales-manager/quotation-template',
        name: 'quotation-template',
        component: './sales-manager/quotation-template',
        access: 'sales-manager:quotation-template',
      },
      {
        // 订单列表对本人订单和全部订单两种查询授权都开放。
        path: '/sales-manager/order',
        name: 'order',
        component: './sales-manager/order',
        access: 'sales-manager:order',
      },
      {
        path: '/sales-manager/order/create',
        name: 'order-create',
        component: './sales-manager/order/create',
        access: 'sales-manager:order:create',
        hideInMenu: true,
        parentKeys: ['/sales-manager/order'],
      },
      {
        path: '/sales-manager/order/:id',
        name: 'order-detail',
        component: './sales-manager/order/detail',
        access: 'sales-manager:order:query',
        hideInMenu: true,
        parentKeys: ['/sales-manager/order'],
      },
    ],
  },
  {
    // 公共模板详情对已登录用户开放，列表和编辑由页面按范围检查权限。
    path: '/sales-manager/quotation-template/:scope',
    component: './sales-manager/quotation-template',
    hideInMenu: true,
    // 模板子页面沿用报价模板的菜单选中状态。
    parentKeys: ['/sales-manager/quotation-template'],
  },
  {
    path: '/sales-manager/quotation-template/:scope/create',
    name: 'template-create',
    component: './sales-manager/quotation-template/create',
    hideInMenu: true,
    parentKeys: ['/sales-manager/quotation-template'],
  },
  {
    path: '/sales-manager/quotation-template/:scope/:id',
    name: 'template-detail',
    component: './sales-manager/quotation-template/detail',
    hideInMenu: true,
    parentKeys: ['/sales-manager/quotation-template'],
  },
  {
    path: '/sales-manager/quotation-template/:scope/:id/edit',
    name: 'template-edit',
    component: './sales-manager/quotation-template/edit',
    hideInMenu: true,
    parentKeys: ['/sales-manager/quotation-template'],
  },
  {
    // 财务管理目录，页面按各自权限码单独授权。
    path: '/finance-manager',
    name: 'finance-manager',
    icon: 'AccountBookOutlined',
    access: 'finance-manager',
    routes: [
      {
        path: '/finance-manager',
        component: './finance-manager',
        hideInMenu: true,
      },
      {
        path: '/finance-manager/payment-review',
        name: 'payment-review',
        component: './finance-manager/payment-review',
        access: 'finance-manager:payment-review:query',
      },
      {
        path: '/finance-manager/payment-account',
        name: 'payment-account',
        component: './finance-manager/payment-account',
        access: 'finance-manager:payment-account:query',
      },
      {
        path: '/finance-manager/cost-item',
        name: 'cost-item',
        component: './finance-manager/cost-item',
        access: 'finance-manager:cost-item:query',
      },
      {
        path: '/finance-manager/company-account',
        name: 'company-account',
        component: './finance-manager/company-account',
        access: 'finance-manager:company-account',
      },
      {
        path: '/finance-manager/company-account/:id',
        name: 'company-account-detail',
        component: './finance-manager/company-account/detail',
        access: 'finance-manager:company-account',
        hideInMenu: true,
        parentKeys: ['/finance-manager/company-account'],
      },
      {
        path: '/finance-manager/fund-transaction',
        name: 'fund-transaction',
        component: './finance-manager/fund-transaction',
        access: 'finance-manager:fund-transaction',
      },
    ],
  },
  {
    path: '/team-manager',
    name: 'team-manager',
    icon: 'TeamOutlined',
    access: 'team-manager',
    routes: [
      { path: '/team-manager', component: './team-manager', hideInMenu: true },
      {
        path: '/team-manager/salesperson',
        name: 'salesperson',
        component: './team-manager/salesperson',
        access: 'team-manager:salesperson:query',
      },
      {
        path: '/team-manager/agent',
        name: 'agent',
        component: './team-manager/agent',
        access: 'team-manager:agent:query',
      },
      {
        path: '/team-manager/my-salespeople',
        name: 'my-salespeople',
        component: './team-manager/my-salespeople',
        access: 'team-manager:agent:my-salespeople:query',
      },
    ],
  },
  {
    // 官网配置
    path: '/website-config',
    name: 'website-config',
    icon: 'HomeOutlined',
    access: 'website-config',
    routes: [
      {
        path: '/website-config',
        redirect: '/website-config/category-manager',
      },
      {
        // 商品分类管理
        path: '/website-config/category-manager',
        name: 'category-manager',
        component: './website-config/category-manager',
        access: 'website-config:category-manager',
      },
      {
        // 商品管理
        path: '/website-config/product-manager',
        name: 'product-manager',
        component: './website-config/product-manager',
        access: 'website-config:product-manager',
      },
    ],
  },
  {
    // 系统管理
    path: '/system-manage',
    name: 'system-manage',
    // icon: icon('/menu/settings.svg'),
    icon: 'SettingOutlined',
    access: 'system-manage',
    routes: [
      {
        path: '/system-manage',
        redirect: '/system-manage/user-manage',
      },
      {
        // 用户管理
        path: '/system-manage/user-manage',
        name: 'user-manage',
        component: './system-manage/user-manage',
        access: 'system-manage:user-manage',
      },
      {
        // 角色管理
        path: '/system-manage/role-manage',
        name: 'role-manage',
        component: './system-manage/role-manage',
        access: 'system-manage:role-manage',
      },
      {
        // 菜单管理
        path: '/system-manage/menu-manage',
        name: 'menu-manage',
        component: './system-manage/menu-manage',
        access: 'system-manage:menu-manage',
      },
    ],
  },
  {
    component: './exception/404',
    layout: false,
    path: './*',
  },
];
