import { App, Form, Input, Modal } from 'antd';
import React, { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { changePassword } from '@/services/user/user';

type ChangePasswordModalProps = {
  open: boolean;
  onClose: () => void;
};

type ChangePasswordFormValues = User.ChangePassword & {
  confirmPassword: string;
};

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  open,
  onClose,
}) => {
  const t = useI18n();
  const { message } = App.useApp();
  const [submitting, setSubmitting] = useState(false);

  const handleFinish = async (values: ChangePasswordFormValues) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await changePassword({
        oldPassword: values.oldPassword,
        password: values.password,
      });
      message.success(
        t('component.globalHeader.changePassword.success', '密码修改成功'),
      );
      onClose();
    } catch {
      // The global request handler displays the error; keep the form for retrying.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={t('component.globalHeader.changePassword', '修改密码')}
      open={open}
      onCancel={onClose}
      okText={t('component.globalHeader.changePassword.submit', '确定')}
      cancelText={t('component.globalHeader.changePassword.cancel', '取消')}
      okButtonProps={{ htmlType: 'submit', form: 'change-password-form' }}
      confirmLoading={submitting}
      cancelButtonProps={{ disabled: submitting }}
      closable={!submitting}
      keyboard={!submitting}
      mask={{ closable: false }}
      destroyOnHidden
    >
      <Form<ChangePasswordFormValues>
        id="change-password-form"
        name="change-password"
        layout="vertical"
        onFinish={handleFinish}
        disabled={submitting}
        clearOnDestroy
      >
        <Form.Item
          name="oldPassword"
          label={t(
            'component.globalHeader.changePassword.oldPassword',
            '原密码',
          )}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t(
                'component.globalHeader.changePassword.oldPasswordRequired',
                '请输入原密码',
              ),
            },
          ]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item
          name="password"
          label={t('component.globalHeader.changePassword.password', '新密码')}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t(
                'component.globalHeader.changePassword.passwordRequired',
                '请输入新密码',
              ),
            },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label={t(
            'component.globalHeader.changePassword.confirmPassword',
            '确认新密码',
          )}
          dependencies={['password']}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t(
                'component.globalHeader.changePassword.confirmPasswordRequired',
                '请再次输入新密码',
              ),
            },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || value === getFieldValue('password')) {
                  return Promise.resolve();
                }
                return Promise.reject(
                  new Error(
                    t(
                      'component.globalHeader.changePassword.passwordMismatch',
                      '两次输入的新密码不一致',
                    ),
                  ),
                );
              },
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default ChangePasswordModal;
