import component from './zh-CN/component';
import finance from './zh-CN/finance';
import globalHeader from './zh-CN/globalHeader';
import login from './zh-CN/login';
import menu from './zh-CN/menu';
import network from './zh-CN/network';
import order from './zh-CN/order';
import pages from './zh-CN/pages';
import passwordVault from './zh-CN/passwordVault';
import problem from './zh-CN/problem';
import productCatalog from './zh-CN/productCatalog';
import productCategory from './zh-CN/productCategory';
import productUnit from './zh-CN/productUnit';
import purchase from './zh-CN/purchase';
import quotation from './zh-CN/quotation';
import settingDrawer from './zh-CN/settingDrawer';
import settings from './zh-CN/settings';
import shell from './zh-CN/shell';
import systemUserManager from './zh-CN/systemUserManager';
import team from './zh-CN/team';
import teamAgent from './zh-CN/teamAgent';
import teamMySalespeople from './zh-CN/teamMySalespeople';
import teamSalesperson from './zh-CN/teamSalesperson';
import vaultSite from './zh-CN/vaultSite';
import website from './zh-CN/website';
import websiteCategoryManager from './zh-CN/websiteCategoryManager';
import websiteProductManager from './zh-CN/websiteProductManager';
import welcome from './zh-CN/welcome';
import workspaceList from './zh-CN/workspaceList';

export default {
  ...team,
  ...teamSalesperson,
  ...teamAgent,
  ...teamMySalespeople,

  ...productCatalog,
  ...productCategory,
  ...productUnit,
  ...Object.fromEntries(
    Object.entries(quotation).map(([key, value]) => [
      `quotation.${key}`,
      value,
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(order).map(([key, value]) => [`order.${key}`, value]),
  ),
  ...Object.fromEntries(
    Object.entries(problem).map(([key, value]) => [`problem.${key}`, value]),
  ),
  ...Object.fromEntries(
    Object.entries(finance).map(([key, value]) => [`finance.${key}`, value]),
  ),
  ...Object.fromEntries(
    Object.entries(purchase).map(([key, value]) => [`purchase.${key}`, value]),
  ),
  ...passwordVault,
  'navBar.lang': '语言',
  'layout.user.link.help': '帮助',
  'layout.user.link.privacy': '隐私',
  'layout.user.link.terms': '条款',
  'app.preview.down.block': '下载此页面到本地项目',
  ...pages,
  ...login,
  ...globalHeader,
  ...menu,
  ...settingDrawer,
  ...settings,
  ...systemUserManager,
  ...vaultSite,
  ...network,
  ...component,
  ...shell,
  ...welcome,
  ...workspaceList,
  ...website,
  ...websiteCategoryManager,
  ...websiteProductManager,
};
