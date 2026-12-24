import component from './en-US/component';
import finance from './en-US/finance';
import globalHeader from './en-US/globalHeader';
import login from './en-US/login';
import menu from './en-US/menu';
import network from './en-US/network';
import order from './en-US/order';
import pages from './en-US/pages';
import passwordVault from './en-US/passwordVault';
import problem from './en-US/problem';
import productCatalog from './en-US/productCatalog';
import productCategory from './en-US/productCategory';
import productUnit from './en-US/productUnit';
import purchase from './en-US/purchase';
import quotation from './en-US/quotation';
import settingDrawer from './en-US/settingDrawer';
import settings from './en-US/settings';
import shell from './en-US/shell';
import systemUserManager from './en-US/systemUserManager';
import team from './en-US/team';
import teamAgent from './en-US/teamAgent';
import teamMySalespeople from './en-US/teamMySalespeople';
import teamSalesperson from './en-US/teamSalesperson';
import vaultSite from './en-US/vaultSite';
import website from './en-US/website';
import websiteCategoryManager from './en-US/websiteCategoryManager';
import websiteProductManager from './en-US/websiteProductManager';
import welcome from './en-US/welcome';
import workspaceList from './en-US/workspaceList';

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
  'navBar.lang': 'Languages',
  'layout.user.link.help': 'Help',
  'layout.user.link.privacy': 'Privacy',
  'layout.user.link.terms': 'Terms',
  'app.preview.down.block': 'Download this page to your local project',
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
  ...pages,
  ...login,
  ...website,
  ...websiteCategoryManager,
  ...websiteProductManager,
};
