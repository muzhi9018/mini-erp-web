import { PlusOutlined } from '@ant-design/icons';
import {
  type ActionType,
  type ProColumns,
  ProTable,
} from '@ant-design/pro-components';
import { useIntl } from '@umijs/max';
import { Button, message } from 'antd';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { getSystemLocales } from '@/services/system/locale';
import { listCategories } from '@/services/website/productCategory';
import CategoryForm from './CategoryForm';

const CategoryManager = () => {
  const intl = useIntl();
  const t = useI18n();
  const actionRef = useRef<ActionType>(undefined);
  const [messageApi, contextHolder] = message.useMessage();
  const [form, setForm] = useState<{ category?: Website.Category }>();
  const [languages, setLanguages] = useState<System.SystemLocale[]>([]);
  useEffect(() => {
    let active = true;
    getSystemLocales()
      .then((locales) => {
        if (active) setLanguages(locales);
      })
      .catch(() => {
        // 加载失败时保留语言编码展示，接口错误由全局请求处理器提示。
      });
    return () => {
      active = false;
    };
  }, []);
  const columns: ProColumns<Website.Category>[] = [
    {
      title: t('categoryManager.id', '分类 ID'),
      dataIndex: 'id',
      width: 100,
    },
    {
      title: t('categoryManager.name', '分类名称'),
      dataIndex: 'name',
    },
    {
      title: t('categoryManager.code', '分类编码'),
      dataIndex: 'code',
    },
    {
      title: t('categoryManager.language', '语言'),
      dataIndex: 'locale',
      width: 120,
      valueEnum: Object.fromEntries(
        languages.map(({ code, nativeName, name }) => [
          code,
          nativeName || name,
        ]),
      ),
    },
    {
      title: t('categoryManager.sortOrder', '排序'),
      dataIndex: 'sortOrder',
      width: 100,
    },
    {
      title: t('categoryManager.status', '状态'),
      dataIndex: 'isShow',
      width: 120,
      valueEnum: {
        true: {
          text: t('categoryManager.enabled', '启用'),
          status: 'Success',
        },
        false: {
          text: t('categoryManager.disabled', '停用'),
          status: 'Default',
        },
      },
    },
  ];

  return (
    <WorkspacePage title={t('categoryManager.title', '分类管理')}>
      {contextHolder}
      <ProTable<Website.Category>
        actionRef={actionRef}
        rowKey="id"
        headerTitle={t('categoryManager.list', '分类列表')}
        columns={[
          ...columns,
          {
            title: t('categoryManager.actions', '操作'),
            valueType: 'option',
            width: 120,
            render: (_, category) => [
              <Button
                key="add-language"
                type="link"
                onClick={() => setForm({ category })}
              >
                {t('categoryManager.addLanguage', '添加语言')}
              </Button>,
            ],
          },
        ]}
        tooltip={t(
          'categoryManager.listHint',
          '列表按当前界面语言展示；其他语言内容可切换界面语言后查看。',
        )}
        toolBarRender={() => [
          <Button
            key="create"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setForm({})}
          >
            {t('categoryManager.create', '新增分类')}
          </Button>,
        ]}
        params={{ locale: intl.locale }}
        request={async ({ current = 1, pageSize = 10 }) => {
          const page = await listCategories({ pageNum: current, pageSize });
          return { data: page.records, total: page.total, success: true };
        }}
        search={false}
        options={false}
        pagination={{
          defaultPageSize: 10,
          showTotal: (total) =>
            t('categoryManager.total', '共 {total} 条', { total }),
        }}
        scroll={{ x: 840 }}
      />
      {form && (
        <CategoryForm
          category={form.category}
          onClose={() => setForm(undefined)}
          onSuccess={(_locale, languageName) => {
            messageApi.success(
              form.category
                ? t(
                    'categoryManager.addLanguageSuccess',
                    '语言已添加（{language}）',
                    { language: languageName },
                  )
                : t(
                    'categoryManager.createSuccess',
                    '分类已创建（{language}）',
                    { language: languageName },
                  ),
            );
            void actionRef.current?.reload();
          }}
        />
      )}
    </WorkspacePage>
  );
};

export default CategoryManager;
