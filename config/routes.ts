// import { CONTEXT_PATH } from "./constants";

// function icon(path: string) {
//   return CONTEXT_PATH.concat('/icons', path);
// }

export default [
  {
    // 用户认证
    path: '/user',
    layout: false,
    routes: [
      {
        // 登录页
        name: 'login',
        path: '/user/login',
        component: './user/login',
      },
    ],
  },
  {
    // 官网商品详情
    path: '/products/:slug',
    component: './website/products/detail',
    layout: false,
  },
  {
    // 官网商品列表
    path: '/products',
    component: './website/products',
    layout: false,
  },
  {
    // 官网首页
    path: '/',
    component: './website/home',
    layout: false,
  },
  {
    // 欢迎页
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
    // 商品管理
    path: '/product-manager',
    name: 'product-manager',
    icon: 'AppstoreOutlined',
    access: 'product-manager',
    routes: [
      {
        // 商品管理默认入口，按权限重定向
        path: '/product-manager',
        component: './product-manager',
        hideInMenu: true,
      },
      {
        // 商品档案列表
        path: '/product-manager/product',
        name: 'product',
        component: './product-manager/product',
        access: 'product-manager:product:query',
      },
      {
        // 新增商品
        path: '/product-manager/product/create',
        name: 'create',
        component: './product-manager/product/create',
        access: 'product-manager:product:create',
        hideInMenu: true,
        parentKeys: ['/product-manager/product'],
      },
      {
        // 商品详情
        path: '/product-manager/product/:id',
        name: 'detail',
        component: './product-manager/product/detail',
        access: 'product-manager:product:query',
        hideInMenu: true,
        parentKeys: ['/product-manager/product'],
      },
      {
        // 商品分类管理
        path: '/product-manager/product-category',
        name: 'product-category',
        component: './product-manager/product-category',
        access: 'product-manager:product-category:query',
      },
      {
        // 计量单位管理
        path: '/product-manager/product-unit',
        name: 'product-unit',
        component: './product-manager/product-unit',
        access: 'product-manager:product-unit:query',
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
        // 报价单列表
        path: '/sales-manager/quotation',
        name: 'quotation',
        component: './sales-manager/quotation',
        access: 'sales-manager:quotation',
      },
      {
        // 新建报价单
        path: '/sales-manager/quotation/create',
        name: 'quotation-create',
        component: './sales-manager/quotation/create',
        access: 'sales-manager:quotation',
        hideInMenu: true,
        parentKeys: ['/sales-manager/quotation'],
      },
      {
        // 报价单详情
        path: '/sales-manager/quotation/:id',
        name: 'quotation-detail',
        component: './sales-manager/quotation/detail',
        access: 'sales-manager:quotation',
        hideInMenu: true,
        parentKeys: ['/sales-manager/quotation'],
      },
      {
        // 修改报价单
        path: '/sales-manager/quotation/:id/edit',
        name: 'quotation-edit',
        component: './sales-manager/quotation/edit',
        access: 'sales-manager:quotation',
        hideInMenu: true,
        parentKeys: ['/sales-manager/quotation'],
      },
      {
        // 复制生成新报价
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
        path: '/sales-manager/sales-order',
        name: 'sales-order',
        component: './sales-manager/sales-order',
        access: 'sales-manager:sales-order',
      },
      {
        // 新建销售订单
        path: '/sales-manager/sales-order/create',
        name: 'sales-order-create',
        component: './sales-manager/sales-order/create',
        access: 'sales-manager:sales-order:create',
        hideInMenu: true,
        parentKeys: ['/sales-manager/sales-order'],
      },
      {
        // 销售订单详情
        path: '/sales-manager/sales-order/:id',
        name: 'sales-order-detail',
        component: './sales-manager/sales-order/detail',
        access: 'sales-manager:sales-order:query',
        hideInMenu: true,
        parentKeys: ['/sales-manager/sales-order'],
      },
      {
        // 问题订单列表
        path: '/sales-manager/problem-order',
        name: 'problem-order',
        component: './sales-manager/problem-order',
        access: 'sales-manager:sales-order-problem',
      },
      {
        // 新建问题单
        path: '/sales-manager/problem-order/create',
        name: 'problem-order-create',
        component: './sales-manager/problem-order/create',
        access: 'sales-manager:sales-order-problem:create',
        hideInMenu: true,
        parentKeys: ['/sales-manager/problem-order'],
      },
      {
        // 编辑问题单
        path: '/sales-manager/problem-order/:id/edit',
        name: 'problem-order-edit',
        component: './sales-manager/problem-order/edit',
        access: 'sales-manager:sales-order-problem:update',
        hideInMenu: true,
        parentKeys: ['/sales-manager/problem-order'],
      },
      {
        // 问题单详情
        path: '/sales-manager/problem-order/:id',
        name: 'problem-order-detail',
        component: './sales-manager/problem-order/detail',
        access: 'sales-manager:sales-order-problem:query',
        hideInMenu: true,
        parentKeys: ['/sales-manager/problem-order'],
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
    // 新建报价模板
    path: '/sales-manager/quotation-template/:scope/create',
    name: 'template-create',
    component: './sales-manager/quotation-template/create',
    hideInMenu: true,
    parentKeys: ['/sales-manager/quotation-template'],
  },
  {
    // 报价模板详情
    path: '/sales-manager/quotation-template/:scope/:id',
    name: 'template-detail',
    component: './sales-manager/quotation-template/detail',
    hideInMenu: true,
    parentKeys: ['/sales-manager/quotation-template'],
  },
  {
    // 修改报价模板
    path: '/sales-manager/quotation-template/:scope/:id/edit',
    name: 'template-edit',
    component: './sales-manager/quotation-template/edit',
    hideInMenu: true,
    parentKeys: ['/sales-manager/quotation-template'],
  },
  {
    // 采购管理目录，按供应商与采购权限码分别授权。
    path: '/purchase-manager',
    name: 'purchase-manager',
    icon: 'ShoppingCartOutlined',
    access: 'purchase-manager',
    routes: [
      {
        // 采购管理默认入口，按权限重定向
        path: '/purchase-manager',
        component: './purchase-manager',
        hideInMenu: true,
      },
      {
        // 采购单列表
        path: '/purchase-manager/purchase-order',
        name: 'purchase-order',
        component: './purchase-manager/purchase-order',
        access: 'purchase-manager:purchase-order',
      },
      {
        // 采购单详情
        path: '/purchase-manager/purchase-order/:id',
        name: 'purchase-order-detail',
        component: './purchase-manager/purchase-order/detail',
        access: 'purchase-manager:purchase-order:query',
        hideInMenu: true,
        parentKeys: ['/purchase-manager/purchase-order'],
      },
      {
        // 供应商管理
        path: '/purchase-manager/supplier',
        name: 'supplier',
        component: './purchase-manager/supplier',
        access: 'purchase-manager:supplier',
      },
    ],
  },
  {
    // 财务管理目录，页面按各自权限码单独授权。
    path: '/finance-manager',
    name: 'finance-manager',
    icon: 'AccountBookOutlined',
    access: 'finance-manager',
    routes: [
      {
        // 财务管理默认入口，按权限重定向
        path: '/finance-manager',
        component: './finance-manager',
        hideInMenu: true,
      },
      {
        // 公司账户列表
        path: '/finance-manager/company-account',
        name: 'company-account',
        component: './finance-manager/company-account',
        access: 'finance-manager:company-account',
      },
      {
        // 公司账户详情
        path: '/finance-manager/company-account/:id',
        name: 'company-account-detail',
        component: './finance-manager/company-account/detail',
        access: 'finance-manager:company-account',
        hideInMenu: true,
        parentKeys: ['/finance-manager/company-account'],
      },
      {
        // 报销单列表
        path: '/finance-manager/reimbursement-order',
        name: 'reimbursement-order',
        component: './finance-manager/reimbursement-order',
        access: 'finance-manager:reimbursement-order',
      },
      {
        // 报销单详情
        path: '/finance-manager/reimbursement-order/:id',
        name: 'reimbursement-order-detail',
        component: './finance-manager/reimbursement-order/detail',
        access: 'finance-manager:reimbursement-order:query',
        hideInMenu: true,
        parentKeys: ['/finance-manager/reimbursement-order'],
      },
      {
        // 统一付款管理（付款汇总与供应商应付）
        path: '/finance-manager/payment-order',
        name: 'payment-order',
        component: './finance-manager/payment-order',
        access: 'finance-manager:payment-order',
      },
      {
        // 付款单详情
        path: '/finance-manager/payment-order/:id',
        name: 'payment-order-detail',
        component: './finance-manager/payment-order/detail',
        access: 'finance-manager:payment-order-detail',
        hideInMenu: true,
        parentKeys: ['/finance-manager/payment-order'],
      },
      {
        // 供应商应付详情
        path: '/finance-manager/payable/:id',
        name: 'payable-detail',
        component: './finance-manager/payment-order/payable-detail',
        access: 'finance-manager:payment-order:query',
        hideInMenu: true,
        parentKeys: ['/finance-manager/payment-order'],
      },
      {
        // 资金流水
        path: '/finance-manager/fund-transaction',
        name: 'fund-transaction',
        component: './finance-manager/fund-transaction',
        access: 'finance-manager:fund-transaction',
      },
      {
        // 销售提成独立查询
        path: '/finance-manager/sales-commission',
        name: 'sales-commission',
        component: './finance-manager/sales-commission',
        access: 'finance-manager:sales-commission',
      },
      {
        // 代理佣金独立查询
        path: '/finance-manager/agent-commission',
        name: 'agent-commission',
        component: './finance-manager/agent-commission',
        access: 'finance-manager:agent-commission',
      },
      {
        // 销售薪资月度发放
        path: '/finance-manager/sales-payroll',
        name: 'sales-payroll',
        component: './finance-manager/sales-payroll',
        access: 'finance-manager:sales-payroll',
      },
      {
        // 销售薪资发放单详情
        path: '/finance-manager/sales-payroll/:id',
        name: 'sales-payroll-detail',
        component: './finance-manager/sales-payroll/detail',
        access: 'finance-manager:sales-payroll',
        hideInMenu: true,
        parentKeys: ['/finance-manager/sales-payroll'],
      },
      {
        // 代理发放月度发放
        path: '/finance-manager/agent-payout',
        name: 'agent-payout',
        component: './finance-manager/agent-payout',
        access: 'finance-manager:agent-payout',
      },
      {
        // 代理佣金发放单详情
        path: '/finance-manager/agent-payout/:id',
        name: 'agent-payout-detail',
        component: './finance-manager/agent-payout/detail',
        access: 'finance-manager:agent-payout',
        hideInMenu: true,
        parentKeys: ['/finance-manager/agent-payout'],
      },
      {
        // 销售订单收款审核
        path: '/finance-manager/sales-order-payment',
        name: 'sales-order-payment',
        component: './finance-manager/sales-order-payment',
        access: 'finance-manager:sales-order-payment',
      },
      {
        // 收款账户配置
        path: '/finance-manager/payment-account',
        name: 'payment-account',
        component: './finance-manager/payment-account',
        access: 'finance-manager:payment-account:query',
      },
      {
        // 成本项配置
        path: '/finance-manager/cost-item',
        name: 'cost-item',
        component: './finance-manager/cost-item',
        access: 'finance-manager:cost-item:query',
      },
    ],
  },
  {
    // 团队管理
    path: '/team-manager',
    name: 'team-manager',
    icon: 'TeamOutlined',
    access: 'team-manager',
    routes: [
      {
        // 团队管理默认入口，按权限重定向
        path: '/team-manager',
        component: './team-manager',
        hideInMenu: true,
      },
      {
        // 销售档案
        path: '/team-manager/salesperson',
        name: 'salesperson',
        component: './team-manager/salesperson',
        access: 'team-manager:salesperson:query',
      },
      {
        // 代理档案
        path: '/team-manager/agent',
        name: 'agent',
        component: './team-manager/agent',
        access: 'team-manager:agent:query',
      },
      {
        // 代理查看名下销售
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
    icon: 'GlobalOutlined',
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
    // 404 兜底页
    component: './exception/404',
    layout: false,
    path: './*',
  },
];
