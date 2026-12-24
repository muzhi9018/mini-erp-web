import component from './zh-TW/component';
import finance from './zh-TW/finance';
import globalHeader from './zh-TW/globalHeader';
import login from './zh-TW/login';
import menu from './zh-TW/menu';
import network from './zh-TW/network';
import order from './zh-TW/order';
import pages from './zh-TW/pages';
import passwordVault from './zh-TW/passwordVault';
import problem from './zh-TW/problem';
import productCatalog from './zh-TW/productCatalog';
import productCategory from './zh-TW/productCategory';
import productUnit from './zh-TW/productUnit';
import purchase from './zh-TW/purchase';
import quotation from './zh-TW/quotation';
import settingDrawer from './zh-TW/settingDrawer';
import settings from './zh-TW/settings';
import shell from './zh-TW/shell';
import systemUserManager from './zh-TW/systemUserManager';
import team from './zh-TW/team';
import teamAgent from './zh-TW/teamAgent';
import teamMySalespeople from './zh-TW/teamMySalespeople';
import teamSalesperson from './zh-TW/teamSalesperson';
import vaultSite from './zh-TW/vaultSite';
import website from './zh-TW/website';
import websiteCategoryManager from './zh-TW/websiteCategoryManager';
import websiteProductManager from './zh-TW/websiteProductManager';
import welcome from './zh-TW/welcome';
import workspaceList from './zh-TW/workspaceList';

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
  'navBar.lang': '語言',
  'layout.user.link.help': '幫助',
  'layout.user.link.privacy': '隱私',
  'layout.user.link.terms': '條款',
  'app.preview.down.block': '下載此頁面到本地項目',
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
