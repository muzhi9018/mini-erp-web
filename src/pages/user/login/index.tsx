import {
  ArrowRightOutlined,
  LockOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Helmet, SelectLang, useModel } from '@umijs/max';
import {
  Alert,
  App,
  Button,
  Checkbox,
  ConfigProvider,
  Divider,
  Form,
  Input,
} from 'antd';
import { ThemeProvider } from 'antd-style';
import React, { startTransition, useRef, useState } from 'react';
import { Footer } from '@/components';
import { useI18n } from '@/hooks/useI18n';
import { login } from '@/services/auth/auth';
import Settings from '../../../../config/defaultSettings';
import { loginFontFamily, useStyles } from './index.style';

const Login: React.FC = () => {
  const [loginError, setLoginError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const { initialState, setInitialState } = useModel('@@initialState');
  const { styles, theme } = useStyles();
  const { message } = App.useApp();
  const t = useI18n();

  const fetchUserInfo = async () => {
    const userInfo = await initialState?.fetchUserInfo?.();
    if (userInfo) {
      startTransition(() => {
        setInitialState((s) => ({ ...s, currentUser: userInfo }));
      });
    }
  };

  const handleSubmit = async (values: API.LoginParams) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setLoginError(undefined);
    localStorage.clear();
    try {
      const user = await login({ ...values });
      if (user?.enabled) {
        localStorage.setItem(LOCAL_TOKEN, JSON.stringify(user));
        message.success(t('pages.login.success', '登录成功！'));
        await fetchUserInfo();
        window.location.href = '/welcome';
        return;
      }
      setLoginError(
        t('pages.login.accountLogin.errorMessage', '账户或密码错误'),
      );
    } catch {
      const failureMessage = t('pages.login.failure', '登录失败，请重试！');
      setLoginError(failureMessage);
      message.error(failureMessage);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const unavailable = t('pages.login.unavailable', '暂未接入');

  return (
    <div className={`${styles.page} flex min-h-dvh flex-col`}>
      <Helmet>
        <title>
          {t('menu.login', '登录页')}
          {Settings.title && ` - ${Settings.title}`}
        </title>
      </Helmet>
      <header className={styles.utilities}>
        <div className={styles.lang} data-lang>
          {SelectLang && <SelectLang />}
        </div>
      </header>
      <main
        className={`${styles.main} flex flex-1 items-center justify-center`}
      >
        <div className={styles.shell}>
          <section className={styles.hero} aria-labelledby="login-hero-title">
            <div className={styles.heroContent}>
              <p className={styles.eyebrow}>
                {t('pages.login.hero.eyebrow', '高效协同 · 从这里开始')}
              </p>
              <div className={styles.rule} aria-hidden="true" />
              <h1 id="login-hero-title" className={styles.heroTitle}>
                {t('pages.login.hero.titleFirst', '业务有序，')}
                <br />
                {t('pages.login.hero.titleSecond', '管理从容。')}
              </h1>
              <p className={styles.description}>
                {t(
                  'pages.login.hero.descriptionFirst',
                  '连接采购、库存、销售与财务，',
                )}
                <br />
                {t(
                  'pages.login.hero.descriptionSecond',
                  '让每一天的工作更简单。',
                )}
              </p>
              <p className={styles.caption}>
                {t('pages.login.hero.caption', '一个入口，连接日常业务。')}
              </p>
            </div>
          </section>
          <section
            className={`${styles.loginRegion} flex items-center justify-center`}
            aria-labelledby="login-title"
          >
            <ConfigProvider
              variant="outlined"
              theme={{
                token: {
                  fontFamily: loginFontFamily,
                  colorPrimary: theme.isDarkMode
                    ? theme.colorPrimary
                    : '#2563eb',
                  colorText: theme.isDarkMode ? theme.colorText : '#223754',
                  colorTextDescription: theme.isDarkMode
                    ? theme.colorTextDescription
                    : '#667c9a',
                  colorBorder: theme.isDarkMode ? theme.colorBorder : '#dce4ef',
                  colorError: theme.isDarkMode ? theme.colorError : '#c13838',
                  controlHeightLG: 48,
                  borderRadiusLG: 8,
                },
              }}
            >
              <div className={styles.card}>
                <h2 id="login-title" className={styles.title}>
                  {t('pages.login.title', '欢迎回来')}
                </h2>
                <p className={styles.intro}>
                  {t('pages.login.intro', '登录 MINI ERP，开始今天的工作。')}
                </p>
                <Form<API.LoginParams>
                  name="login"
                  className={styles.form}
                  layout="vertical"
                  requiredMark={false}
                  initialValues={{ autoLogin: true }}
                  scrollToFirstError={{ focus: true }}
                  onFinish={handleSubmit}
                >
                  {loginError && (
                    <Alert
                      className={styles.error}
                      title={loginError}
                      type="error"
                      showIcon
                      role="alert"
                    />
                  )}
                  <Form.Item
                    name="username"
                    label={t('pages.login.username.label', '账户')}
                    rules={[
                      {
                        required: true,
                        message: t(
                          'pages.login.username.required',
                          '请输入账户',
                        ),
                      },
                    ]}
                  >
                    <Input
                      size="large"
                      prefix={<UserOutlined />}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder={t(
                        'pages.login.username.placeholder',
                        '请输入账户',
                      )}
                    />
                  </Form.Item>
                  <Form.Item
                    name="password"
                    label={t('pages.login.password.label', '密码')}
                    rules={[
                      {
                        required: true,
                        message: t(
                          'pages.login.password.required',
                          '请输入密码',
                        ),
                      },
                    ]}
                  >
                    <Input.Password
                      size="large"
                      prefix={<LockOutlined />}
                      autoComplete="current-password"
                      placeholder={t(
                        'pages.login.password.placeholder',
                        '请输入密码',
                      )}
                    />
                  </Form.Item>
                  <div className={styles.formOptions}>
                    <Form.Item name="autoLogin" valuePropName="checked" noStyle>
                      <Checkbox>
                        {t('pages.login.rememberMe', '自动登录')}
                      </Checkbox>
                    </Form.Item>
                    <Button
                      type="link"
                      htmlType="button"
                      disabled
                      title={unavailable}
                    >
                      {t('pages.login.forgotPassword', '忘记密码？')}
                    </Button>
                  </div>
                  <Button
                    className={styles.submit}
                    type="primary"
                    size="large"
                    htmlType="submit"
                    block
                    loading={submitting}
                    disabled={submitting}
                    aria-busy={submitting}
                  >
                    {submitting
                      ? t('pages.login.submitting', '登录中…')
                      : t('pages.login.submit', '登录')}
                    {!submitting && <ArrowRightOutlined />}
                  </Button>
                </Form>
                <Divider plain className={styles.divider}>
                  {t('pages.login.loginWith', '其他登录方式')}
                </Divider>
                <div className={styles.providers}>
                  {(['alipay', 'taobao', 'weibo'] as const).map((provider) => (
                    <Button
                      key={provider}
                      type="text"
                      htmlType="button"
                      disabled
                      title={unavailable}
                    >
                      {t(`pages.login.provider.${provider}`, provider)}
                    </Button>
                  ))}
                </div>
              </div>
            </ConfigProvider>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

const LoginPage: React.FC = () => {
  const { initialState } = useModel('@@initialState');

  return (
    <ThemeProvider
      appearance={
        initialState?.settings?.navTheme === 'realDark' ? 'dark' : 'light'
      }
    >
      <Login />
    </ThemeProvider>
  );
};

export default LoginPage;
