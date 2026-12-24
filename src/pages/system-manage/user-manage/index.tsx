import { CheckCircleFilled, InfoCircleOutlined } from '@ant-design/icons';
import {
  type ActionType,
  ModalForm,
  type ProColumns,
  ProFormRadio,
  ProFormSelect,
  ProFormText,
  ProTable,
} from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import {
  Button,
  Form,
  Input,
  Modal,
  message,
  Popconfirm,
  Select,
  Switch,
  Typography,
} from 'antd';
import { useRef, useState } from 'react';
import { Access, useAccess } from 'umi';
import WorkspacePage from '@/components/WorkspacePage';
import { useStyles as useWorkspaceStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import { listAllRoles } from '@/services/user/role';
import {
  authorizeUserRole,
  changeUserStatus,
  createUser,
  deleteUser,
  editUser,
  findUsersByPage,
  resetUserPassword,
} from '@/services/user/user';
import { useStyles } from './index.style';

const UserManage = () => {
  const t = useI18n();
  const { initialState } = useModel('@@initialState');
  const { styles } = useStyles();
  const { styles: workspaceStyles } = useWorkspaceStyles();
  const { hasPermission } = useAccess();
  const actionRef = useRef<ActionType>(undefined);
  const [filterForm] = Form.useForm<{
    username?: string;
    realName?: string;
    mobile?: string;
    status?: number;
  }>();
  const [appliedFilters, setAppliedFilters] = useState<{
    username?: string;
    realName?: string;
    mobile?: string;
    status?: number;
  }>({});
  const [users, setUsers] = useState<User.SysUser[]>([]);
  const [changingStatusFor, setChangingStatusFor] = useState<string>();
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User.SysUser>();
  const [authorizeUser, setAuthorizeUser] = useState<User.SysUser>();
  const [allRoles, setAllRoles] = useState<Role.RoleSummary[]>([]);
  const [loadingRolesFor, setLoadingRolesFor] = useState<string>();
  const [resetResult, setResetResult] = useState<{
    username: string;
    password: string;
  }>();
  const [messageApi, contextHolder] = message.useMessage();
  const handleChangeStatus = async (user: User.SysUser) => {
    if (changingStatusFor !== undefined) return;
    setChangingStatusFor(user.id);
    try {
      const status = await changeUserStatus(user.id);
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id ? { ...item, status } : item,
        ),
      );
      messageApi.success(
        t('userManager.changeStatusSuccess', '用户状态更新成功'),
      );
      await actionRef.current?.reload();
    } catch {
      // 请求错误已由全局处理器提示，切换失败时保留原状态。
    } finally {
      setChangingStatusFor(undefined);
    }
  };
  const handleDeleteUser = async (user: User.SysUser) => {
    try {
      await deleteUser(user.id);
      messageApi.success(t('userManager.deleteSuccess', '用户删除成功'));
      void actionRef.current?.reload();
    } catch {
      // 请求错误已由全局处理器提示，删除失败时保留当前列表。
    }
  };
  const handleResetPassword = async (user: User.SysUser) => {
    try {
      const password = await resetUserPassword(user.id);
      setResetResult({ username: user.username || user.id, password });
    } catch {
      // 请求错误已由全局处理器提示。
    }
  };
  const openAuthorize = async (user: User.SysUser) => {
    setLoadingRolesFor(user.id);
    try {
      const roles = await listAllRoles();
      setAllRoles(roles);
      setAuthorizeUser(user);
    } catch {
      // 请求错误已由全局处理器提示。
    } finally {
      setLoadingRolesFor(undefined);
    }
  };
  const currentRole = allRoles.find(
    (role) =>
      role.roleCode && role.roleCode === initialState?.currentUser?.roleCode,
  );
  const currentRoleId = currentRole ? BigInt(currentRole.id) : undefined;
  const roleOptions = allRoles.map((role) => ({
    label: role.roleCode
      ? `${role.roleName} (${role.roleCode})`
      : role.roleName,
    value: String(role.id),
    disabled: currentRoleId === undefined || BigInt(role.id) <= currentRoleId,
  }));
  const userFormTitle = editingUser
    ? t('userManager.edit', '编辑用户')
    : t('userManager.create', '新增用户');
  const columns: ProColumns<User.SysUser>[] = [
    {
      title: t('userManager.username', '用户名'),
      dataIndex: 'username',
    },
    {
      title: t('userManager.userNo', '用户编号'),
      dataIndex: 'userNo',
      search: false,
    },
    {
      title: t('userManager.realName', '昵称'),
      dataIndex: 'realName',
    },
    {
      title: t('userManager.mobile', '手机号'),
      dataIndex: 'mobile',
    },
    {
      title: t('userManager.roles', '已授权角色'),
      dataIndex: 'roles',
      search: false,
      renderText: (roles: User.SysUser['roles']) =>
        roles
          ?.map((role) => role.roleName)
          .filter(Boolean)
          .join(t('userManager.roleSeparator', '、')) || '-',
    },
    {
      title: t('userManager.remark', '备注'),
      dataIndex: 'remark',
      search: false,
    },
    {
      title: t('userManager.createdAt', '创建时间'),
      dataIndex: 'gmtCreate',
      valueType: 'dateTime',
      search: false,
    },
    {
      title: t('userManager.status', '状态'),
      dataIndex: 'status',
      valueEnum: {
        1: {
          text: t('userManager.enabled', '正常'),
          status: 'Success',
        },
        0: {
          text: t('userManager.disabled', '禁用'),
          status: 'Error',
        },
      },
      render: (_, user) => (
        <Switch
          checked={user.status === 1}
          loading={changingStatusFor === user.id}
          disabled={
            !hasPermission('system-manage:user-manage:change-status') ||
            changingStatusFor !== undefined
          }
          checkedChildren={t('userManager.enabled', '正常')}
          unCheckedChildren={t('userManager.disabled', '禁用')}
          aria-label={t(
            'userManager.changeStatusFor',
            '{username} 的用户状态',
            { username: user.username || user.id },
          )}
          onChange={() => void handleChangeStatus(user)}
        />
      ),
    },
    {
      title: t('userManager.actions', '操作'),
      valueType: 'option',
      render: (_, user) => [
        <Access
          key="edit-access"
          accessible={hasPermission('system-manage:user-manage:edit')}
        >
          <Button
            type="primary"
            size="small"
            onClick={() => {
              setEditingUser(user);
              setUserFormOpen(true);
            }}
          >
            {t('userManager.edit', '编辑用户')}
          </Button>
        </Access>,
        <Button
          key="authorize"
          type="primary"
          size="small"
          loading={loadingRolesFor === user.id}
          disabled={
            loadingRolesFor !== undefined && loadingRolesFor !== user.id
          }
          onClick={() => void openAuthorize(user)}
        >
          {t('userManager.authorizeRole', '授权角色')}
        </Button>,
        <Access
          key="reset-password-access"
          accessible={hasPermission('system-manage:user-manage:reset-password')}
        >
          <Popconfirm
            title={t('userManager.resetPasswordConfirmTitle', '确定重置密码？')}
            description={t(
              'userManager.resetPasswordConfirmDescription',
              '重置后 {username} 的原密码将立即失效。',
              { username: user.username || user.id },
            )}
            onConfirm={() => handleResetPassword(user)}
            okText={t('userManager.resetPassword', '重置密码')}
            cancelText={t('userManager.cancel', '取消')}
            okButtonProps={{ danger: true }}
          >
            <Button type="primary" size="small" danger>
              {t('userManager.resetPassword', '重置密码')}
            </Button>
          </Popconfirm>
        </Access>,
        <Access
          key="delete-access"
          accessible={hasPermission('system-manage:user-manage:delete')}
        >
          <Popconfirm
            title={t(
              'userManager.deleteConfirmTitle',
              '确定删除用户“{username}”？',
              { username: user.username || user.id },
            )}
            description={t(
              'userManager.deleteConfirmDescription',
              '该用户及其角色授权将被删除，且无法恢复。',
            )}
            onConfirm={() => handleDeleteUser(user)}
            okText={t('userManager.confirmDelete', '确认删除')}
            cancelText={t('userManager.cancel', '取消')}
            okButtonProps={{ danger: true }}
          >
            <Button type="primary" size="small" danger>
              {t('userManager.delete', '删除')}
            </Button>
          </Popconfirm>
        </Access>,
      ],
    },
  ];

  return (
    <WorkspacePage title={t('userManager.title', '用户管理')}>
      {contextHolder}
      <section className={workspaceStyles.panel}>
        <Form
          form={filterForm}
          layout="vertical"
          className={workspaceStyles.queryFilters}
          onFinish={(values) => {
            setAppliedFilters({
              username: values.username?.trim() || undefined,
              realName: values.realName?.trim() || undefined,
              mobile: values.mobile?.trim() || undefined,
              status: values.status,
            });
          }}
        >
          <Form.Item
            name="username"
            label={t('userManager.username', '用户名')}
          >
            <Input
              allowClear
              aria-label={t('userManager.username', '用户名')}
              placeholder={t('userManager.username', '用户名')}
            />
          </Form.Item>
          <Form.Item name="realName" label={t('userManager.realName', '昵称')}>
            <Input
              allowClear
              aria-label={t('userManager.realName', '昵称')}
              placeholder={t('userManager.realName', '昵称')}
            />
          </Form.Item>
          <Form.Item name="mobile" label={t('userManager.mobile', '手机号')}>
            <Input
              allowClear
              aria-label={t('userManager.mobile', '手机号')}
              placeholder={t('userManager.mobile', '手机号')}
            />
          </Form.Item>
          <Form.Item name="status" label={t('userManager.status', '状态')}>
            <Select
              allowClear
              aria-label={t('userManager.status', '状态')}
              placeholder={t('list.allStatuses', '全部状态')}
              options={[
                { value: 1, label: t('userManager.enabled', '正常') },
                { value: 0, label: t('userManager.disabled', '禁用') },
              ]}
            />
          </Form.Item>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {t('list.query', '查询')}
            </Button>
            <Button
              htmlType="button"
              onClick={() => {
                filterForm.resetFields();
                setAppliedFilters({});
              }}
            >
              {t('list.reset', '重置')}
            </Button>
          </div>
        </Form>
        <ProTable<User.SysUser>
          actionRef={actionRef}
          dataSource={users}
          onDataSourceChange={setUsers}
          rowKey="id"
          columns={columns}
          search={false}
          params={appliedFilters}
          headerTitle={t('userManager.list', '用户列表')}
          toolBarRender={() => [
            <Access
              key="add-access"
              accessible={hasPermission('system-manage:user-manage:add')}
            >
              <Button
                key="create"
                type="primary"
                onClick={() => {
                  setEditingUser(undefined);
                  setUserFormOpen(true);
                }}
              >
                {t('userManager.create', '新增用户')}
              </Button>
            </Access>,
          ]}
          request={async ({
            current = 1,
            pageSize = 15,
            username,
            realName,
            mobile,
            status,
          }) => {
            const page = await findUsersByPage({
              pageNum: current,
              pageSize,
              username,
              realName,
              mobile,
              status: status == null ? undefined : Number(status),
            });
            return { data: page.records, total: page.total, success: true };
          }}
          pagination={{ defaultPageSize: 15, showQuickJumper: true }}
          options={false}
        />
      </section>
      <ModalForm<User.CreateSysUser>
        key={editingUser?.id ?? 'create'}
        title={userFormTitle}
        open={userFormOpen}
        onOpenChange={setUserFormOpen}
        modalProps={{ destroyOnHidden: true }}
        initialValues={
          editingUser ? { ...editingUser, password: '88888888' } : { status: 1 }
        }
        submitter={{
          searchConfig: {
            submitText: editingUser
              ? t('userManager.save', '保存')
              : userFormTitle,
            resetText: t('userManager.cancel', '取消'),
          },
        }}
        onFinish={async (values) => {
          if (editingUser) {
            await editUser({
              id: editingUser.id,
              realName: values.realName ?? '',
              mobile: values.mobile ?? '',
              remark: values.remark ?? '',
            });
          } else {
            await createUser(values);
          }
          setUserFormOpen(false);
          messageApi.success(
            editingUser
              ? t('userManager.editSuccess', '用户更新成功')
              : t('userManager.createSuccess', '用户创建成功'),
          );
          void actionRef.current?.reload();
          return true;
        }}
      >
        <ProFormText
          name="username"
          disabled={!!editingUser}
          label={t('userManager.username', '用户名')}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t('userManager.usernameRequired', '请输入用户名'),
            },
          ]}
        />
        <ProFormText.Password
          name="password"
          disabled={!!editingUser}
          label={t('userManager.password', '密码')}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t('userManager.passwordRequired', '请输入密码'),
            },
          ]}
        />
        <ProFormText
          name="realName"
          fieldProps={{ maxLength: editingUser ? 64 : undefined }}
          label={t('userManager.realName', '昵称')}
        />
        <ProFormText
          name="mobile"
          fieldProps={{ maxLength: editingUser ? 32 : undefined }}
          label={t('userManager.mobile', '手机号')}
        />
        <ProFormRadio.Group
          name="status"
          disabled={!!editingUser}
          label={t('userManager.status', '状态')}
          options={[
            {
              label: t('userManager.enabled', '正常'),
              value: 1,
            },
            {
              label: t('userManager.disabled', '禁用'),
              value: 0,
            },
          ]}
        />
        <ProFormText
          name="remark"
          fieldProps={{ maxLength: editingUser ? 128 : undefined }}
          label={t('userManager.remark', '备注')}
        />
      </ModalForm>
      {authorizeUser && (
        <ModalForm<Pick<User.AuthorizeRole, 'roleIds'>>
          key={authorizeUser.id}
          title={t('userManager.authorizeRoleTitle', '为 {username} 授权角色', {
            username: authorizeUser.username || authorizeUser.id,
          })}
          open
          initialValues={{
            roleIds: authorizeUser.roles?.map((role) => String(role.id)) ?? [],
          }}
          onOpenChange={(open) => {
            if (!open) setAuthorizeUser(undefined);
          }}
          submitter={{
            searchConfig: {
              submitText: t('userManager.authorizeRole', '授权角色'),
              resetText: t('userManager.cancel', '取消'),
            },
            submitButtonProps: {
              disabled: !roleOptions.some((option) => !option.disabled),
            },
          }}
          onFinish={async ({ roleIds }) => {
            await authorizeUserRole({
              userId: authorizeUser.id,
              roleIds: roleIds ?? [],
            });
            setAuthorizeUser(undefined);
            messageApi.success(
              t('userManager.authorizeSuccess', '角色授权成功'),
            );
            void actionRef.current?.reload();
            return true;
          }}
        >
          <ProFormSelect
            name="roleIds"
            mode="multiple"
            label={t('userManager.selectRole', '选择角色')}
            placeholder={t('userManager.selectRolePlaceholder', '请选择角色')}
            options={roleOptions}
            fieldProps={{
              allowClear: false,
              showSearch: { optionFilterProp: 'label' },
              notFoundContent: t('userManager.noRoles', '暂无可用角色'),
            }}
            extra={t(
              'userManager.roleLevelHint',
              '可多选角色，权限高于或等于当前登录角色的选项不可修改。',
            )}
          />
        </ModalForm>
      )}
      {resetResult && (
        <Modal
          open
          centered
          width={440}
          title={
            <div className={styles.resetHeader}>
              <span className={styles.resetSuccessIcon} aria-hidden="true">
                <CheckCircleFilled />
              </span>
              <div>
                <h3 className={styles.resetTitle}>
                  {t('userManager.resetPasswordSuccess', '密码重置成功')}
                </h3>
                <p className={styles.resetSubtitle}>
                  {t(
                    'userManager.resetPasswordFor',
                    '已为 {username} 生成新密码',
                    { username: resetResult.username },
                  )}
                </p>
              </div>
            </div>
          }
          onCancel={() => setResetResult(undefined)}
          footer={null}
        >
          <div className={styles.passwordPanel}>
            <span className={styles.passwordLabel}>
              {t('userManager.newPassword', '新密码')}
            </span>
            <Typography.Paragraph
              className={styles.passwordValue}
              copyable={{
                text: resetResult.password,
                tooltips: [
                  t('userManager.copyPassword', '复制密码'),
                  t('userManager.passwordCopied', '密码已复制'),
                ],
              }}
            >
              {resetResult.password}
            </Typography.Paragraph>
          </div>
          <p className={styles.resetNotice}>
            <InfoCircleOutlined aria-hidden="true" />
            <span>
              {t(
                'userManager.savePasswordNotice',
                '请立即复制并保存，关闭后将不再显示。',
              )}
            </span>
          </p>
          <Button
            type="primary"
            size="large"
            block
            onClick={() => setResetResult(undefined)}
          >
            {t('userManager.close', '关闭')}
          </Button>
        </Modal>
      )}
    </WorkspacePage>
  );
};

export default UserManage;
