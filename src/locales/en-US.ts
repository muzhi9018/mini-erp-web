import component from './en-US/component';
import globalHeader from './en-US/globalHeader';
import login from './en-US/login';
import menu from './en-US/menu';
import network from './en-US/network';
import pages from './en-US/pages';
import passwordVault from './en-US/passwordVault';
import productCatalog from './en-US/productCatalog';
import productCategory from './en-US/productCategory';
import productUnit from './en-US/productUnit';
import quotation from './en-US/quotation';
import settingDrawer from './en-US/settingDrawer';
import settings from './en-US/settings';
import systemUserManager from './en-US/systemUserManager';
import team from './en-US/team';
import teamAgent from './en-US/teamAgent';
import teamMySalespeople from './en-US/teamMySalespeople';
import teamSalesperson from './en-US/teamSalesperson';
import vaultSite from './en-US/vaultSite';
import website from './en-US/website';
import websiteCategoryManager from './en-US/websiteCategoryManager';
import websiteProductManager from './en-US/websiteProductManager';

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
  ...pages,
  ...login,
  ...website,
  ...websiteCategoryManager,
  ...websiteProductManager,
};
