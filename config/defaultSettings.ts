import type { ProLayoutProps } from '@ant-design/pro-components';
import { erpTheme } from './erpTheme';

/**
 * @name
 */
const Settings: ProLayoutProps & {
  logo?: string;
} = {
  navTheme: 'light',
  colorPrimary: erpTheme.prototypeBlue.color,
  layout: 'mix',
  contentWidth: 'Fluid',
  fixedHeader: false,
  fixSiderbar: true,
  colorWeak: false,
  title: 'MINI-ERP',
  logo: '/images/logo.png',
  iconfontUrl: '',
};

export default Settings;
