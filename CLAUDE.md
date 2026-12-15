# 项目开发规范

## 项目与运行环境

Ant Design Pro — 基于 Umi Max v4、antd v6 和 ProComponents v3 的 React 企业级项目脚手架。

- **TypeScript 严格模式**
- **Node ≥ 22**
- **使用 `package-lock.json`**，不使用 yarn/pnpm

## 修改边界与生成文件

- **禁止修改后端 Java 项目的代码** — 后端项目位于本仓库相对路径 `../../Java/mini-erp-api`
- **禁止编辑 `src/services/ant-design-pro/`** — 该目录由工具自动生成，请使用 `npm run openapi` 重新生成
- **`.umi` 目录由工具自动生成** — 如果开发服务器出现异常，删除 `src/.umi` 后重启

## 设计文档

- 当前项目的设计文档目录为 `/Users/muzhi/WorkSpace/PersonalProject/Design/mini-erp-design`，实施过程中可只读查阅。
- 禁止修改设计文档目录中的任何内容，包括新增、编辑、删除、重命名或移动文件。
- 实施过程中如确有必要调整设计文档，必须先说明原因并询问用户；获得用户同意后，再给出对应设计文档的具体修改方案，不直接修改设计文档。


### 公开仓库与个人信息

- 个人域名（包括开发域名）、个人账号标识、统计 ID、授权值和带用户名的本机路径不得写入代码、文档、日志示例或已跟踪配置中；实际运行值仅通过被 Git 忽略的 `.env.local` 或运行环境变量提供。
- `.env.example` 仅保留变量名与用途说明，实际地址及个人配置值一律留空；个人域名及真实后端地址不得提供硬编码默认值。
- NGINX 开发配置从环境变量生成到被 Git 忽略的本地文件，禁止提交生成后的真实配置。公开业务联系方式可以保留。

## 页面与国际化规范

### 页面文件与模拟数据

页面代码放在 `src/pages/` 中。每个页面目录以 `index.tsx` 为入口，可包含页面专属组件、样式、`_mock.ts` 和页面私有类型文件 `data.d.ts`。

模拟数据放在 `mock/`（全局）或 `src/pages/**/_mock.ts`（与页面放在同一目录），使用 Express 风格的处理函数。

### 国际化配置

国际化配置统一放在 `src/locales/` 中。

- 当前支持 3 种语言：`zh-CN`（简体中文）、`zh-TW`（繁体中文）、`en-US`（英语）。
- 每个页面都必须在这 3 种语言目录下分别配置对应的国际化文件，路径为 `src/locales/{语言编码}/{页面名称}.ts`，同一页面在各语言目录下的文件名保持一致。
- 例如：`src/pages/system-manage/user-manage/index.tsx` 对应 `src/locales/{语言编码}/systemUserManager.ts`。
- 新增或修改页面文案时，必须同步维护 3 种语言的配置，并保持国际化键一致。
- 新增配置文件后，需在对应的 `src/locales/{语言编码}.ts` 中导入并合并导出。
- 页面文案使用 `useIntl().formatMessage({ id, defaultMessage })`，其中 `id` 对应页面国际化配置文件中的键。

### 样式优先级

Tailwind CSS v4（布局）→ antd-style v4 / `createStyles`（主题设计令牌）→ CSS Modules → Less（仅限遗留代码）。

## 管理页面代码规范

主应用 `src/pages/` 下新增或修改管理页面时，按场景参考以下实现。参考页面中的硬编码文案、`any` 参数和遗留 Less 写法仍按本文件的国际化、类型和样式规范处理。

| 场景 | 参考实现 |
| --- | --- |
| 分页列表、新增与编辑共用弹窗、授权抽屉 | [角色管理](src/pages/system-manage/role-manage/index.tsx) |
| 树形列表、按需加载子节点、行内编辑 | [菜单管理](src/pages/system-manage/menu-manage/index.tsx) |

### 页面组织与类型

- `index.tsx` 默认导出以业务命名的函数组件。组件内依次组织权限与状态、查询和操作函数、列定义、页面 JSX。主列表和弹窗、抽屉放在同一个 `PageContainer` 中。
- 用 `useState` 管理页面局部状态。将查询、打开、重置、保存、删除和树节点处理写成职责明确的函数，JSX 中只绑定事件或做简单的状态切换。用注释说明级联选择、局部刷新等业务规则。
- `ProTable<T>` 和 `ProColumns<T>[]` 使用同一行类型，`ModalForm<T>` 使用提交对象类型。例如菜单列表用 `System.MenuVO`，表单用 `System.Menu`。查询参数使用业务查询类型，如 `Role.RoleQuery`。

### 列表与刷新

- 主列表使用 `ProTable`，以稳定的业务主键作为 `rowKey`（通常为 `id`）。通过 `headerTitle` 设置标题，默认设置 `options={false}` 和 `dateFormatter="string"`，新增主按钮放在 `toolBarRender` 中。
- 数据列声明 `title`、`dataIndex` 和列宽。无需参与查询的列设置 `search: false`，枚举或状态用 `valueEnum`，日期时间用 `valueType: 'dateTime'`，编码和权限码可用 `Tag` 展示。操作列放在末尾，使用 `valueType: 'option'`，为各操作提供稳定的 `key`。
- `request` 调用页面查询函数，由该函数调用业务服务，将 `Common.Page<T>` 转为 `{ data: records, total }` 返回。手动管理 `loading` 时用 `finally` 收尾，确保请求失败也能恢复操作。
- 普通分页列表默认从第 1 页开始，每页 15 条，开启快速跳页。缓存最近一次查询的筛选条件和分页参数，保存或删除成功后复用查询函数刷新当前列表。需要手动更新行数据时，同步维护 `dataSource` 和分页总数。

### 操作权限与表单

- 路由 `access` 使用页面权限码。通过 `useAccess()` 获取 `hasPermission`，用 `Access` 的 `accessible` 逐项控制工具栏和行操作。权限码与后端保持一致，例如页面 `system-manage:role-manage` 的授权操作为 `system-manage:role-manage:authorize`。
- 有权限的操作还需满足当前记录的业务条件，例如按钮和接口节点不能新增子菜单。删除入口使用危险样式和 `Popconfirm` 二次确认，在 `onConfirm` 中执行删除。
- 普通新增和编辑共用受控 `ModalForm`，用 `open`、`onOpenChange` 控制显隐，设置 `modalProps.destroyOnHidden`。新增时清空初值，编辑时通过 `initialValues` 回填并保留主键，根据主键区分标题和提交方法。
- 使用 `ProFormText`、`ProFormDigit`、`ProFormRadio.Group` 等匹配字段类型。根据业务条件联动 `hidden`、`disabled` 和 `rules`，避免隐藏字段阻塞提交。排序值为非负整数时设置最小值 0、精度 0。
- 取消时重置表单和关联状态。提交校验通过后再调用服务，成功后关闭、重置并刷新受影响的数据，失败时保留输入。

### 树表与授权

- **懒加载树表**只对顶层分页。展开时按父节点 ID 加载 `children`，用 `expandedRowKeys` 控制展开状态。收起时一并移除后代的展开键。子节点增删改后刷新所属父节点，顶层变更后重新查询顶层并清空展开状态。
- **行内编辑**使用 `editable.type = 'single'` 和受控 `editableKeys`，按记录类型限制可编辑列。保存前对比原值，无变化直接退出，有变化先校验再提交。取消或保存成功后清空编辑键。
- **角色授权类操作**使用独立 `Drawer`。加载详情后回填角色信息和已选菜单，用关闭搜索和分页的树表展示完整菜单，通过 `rowSelection.selectedRowKeys` 控制选中状态。勾选时补齐祖先和后代，取消时移除当前节点及后代。全选、Shift 多选也要同步选中状态，使用 `Set` 去重。提交角色 ID 和菜单 ID 列表，关闭时清空表单、树数据及选中项。

## 后端服务与接口类型规范

### 服务目录与模块划分

HTTP 后端接口调用文件及接口类型文件统一放在 `src/services/` 中。必须按业务模块创建目录，再按子模块拆分接口文件；接口调用及接口类型不放在页面目录中。

例如，系统管理模块使用 `src/services/system/` 目录：

```text
src/services/system/
├── locale.ts       # 调用后端 locale 相关接口
├── attachment.ts   # 调用后端附件相关接口
└── typings.d.ts    # 系统管理模块的接口类型定义
```

### HTTP 调用

**后端接口统一通过 `src/services/httpClient.ts` 调用**。业务服务文件从 `@/services/httpClient` 导入请求方法，不直接使用 `request`、`fetch` 或 axios 发起请求。

| 请求类型 | 方法 |
| --- | --- |
| GET 请求 | `doGet` |
| POST 请求 | `doPost` |
| 表单提交 | `doPostFrom`（沿用当前导出名称） |

底层基于 `@umijs/max` 的 `request`，全局请求配置位于 `src/requestErrorConfig.ts`。

### 接口类型与命名空间

各模块的接口类型统一放在该模块的 `typings.d.ts` 中，并使用与模块对应的命名空间。系统管理模块使用 `declare namespace System`，页面及服务通过 `System.Attachment`、`System.SystemLocale` 等名称引用类型。例如：

```ts
declare namespace System {
  type Attachment = {
    id: number | string;
    originalName: string;
    contentType: string;
    fileSize: number;
    objectKey: string;
    previewUrl: string;
  };

  type SystemLocale = {
    id: number;
    code: string;
    name: string;
    nativeName: string;
    defaultLocal: boolean;
  };
}
```

### 分页查询类型

- 主应用中返回 `records`、`total` 的分页查询接口，统一使用 `src/services/typings.d.ts` 中的 `Common.Page<T>`，其中 `T` 为列表记录类型；`records: T[]` 和 `total: number` 均为必填字段。
- 服务方法显式声明返回类型 `Promise<Common.Page<T>>`，例如 `Promise<Common.Page<Product.Item>>`。禁止在业务模块中重复定义 `ProductPage`、`RolePage` 等同结构的分页响应类型，也不再使用 `Common.BasePage & { records: T[] }` 或内联分页响应结构。
- `Common.Page<T>` 仅用于分页响应。分页状态及使用 `current`、`pageSize` 的查询参数使用 `Common.Pagination`；使用 `pageNum`、`pageSize` 的接口继续在所属业务模块中定义查询参数，并保持与后端实际参数一致。
- 本规则适用于主应用 `src/` 下的手写业务代码；自动生成的 `src/services/ant-design-pro/` 和独立子项目 `vault-web/` 不在本次统一范围内。

## 框架配置与运行机制

### 配置与约定文件

配置文件及 `src/` 下的约定文件：

| 文件 | 用途 |
| --- | --- |
| `config/config.ts` | 使用 defineConfig 定义项目配置 |
| `config/routes.ts` | 声明式路由 |
| `app.tsx` | 运行时配置 + `getInitialState` |
| `access.ts` | 权限 |
| `global.tsx` | 全局初始化，当前用于引入全局样式 |
| `loading.tsx` | 加载组件 |
| `typings.d.ts` | 类型声明 |

路由的 `name` 对应 `menu.xxx` 国际化键；`access` 字段控制可见性。

### 身份认证与权限

需要登录的页面由 `getInitialState()` 调用 `currentUser()` 获取用户信息，获取失败时跳转到登录页。`src/access.ts` 根据 `currentUser.permissionCodes` 生成路由权限和 `hasPermission`，未匹配的权限默认拒绝。模拟登录的账号/密码为 `admin`/`ant.design` 或 `user`/`ant.design`。

### 状态管理

通过 `useModel('filename')` 使用全局 Hook（`src/models/`）。通过 `useModel('@@initialState')` 获取 currentUser/settings。大多数数据加载使用 ProTable 的 `request` 属性。复杂的服务端状态使用 `@tanstack/react-query`。

### Cloudflare Worker

`cloudflare-worker/` 是独立的 Hono 应用，有自己的 `package.json`，不属于 npm 工作区。

## 命令与提交要求

### 测试文件命名与 Git 管理

- 单元测试、组件测试和集成测试统一命名为 `<被测文件名>.test.<扩展名>`，例如 `httpClient.test.ts`、`CategoryForm.test.tsx`、`dev-processes.test.mjs`；扩展名与使用的语言和模块格式保持一致。
- 端到端测试统一命名为 `<业务场景名>.e2e.ts`，放在所属项目的 `tests/` 目录中，例如 `vault-web/tests/browser/vault.e2e.ts`。
- 新增测试不再使用 `.spec.*` 或其他临时命名。已有 `.spec.*` 文件由忽略规则兼容，修改时再按上述规范命名，并同步更新测试配置或命令中的路径。
- 测试辅助脚本、fixtures 等放在所属项目的 `tests/` 或 `__tests__/` 目录中；快照放在 `__snapshots__/` 中。
- **测试文件及其辅助文件、快照、覆盖率和测试报告仅保留在本地，不加入 Git 管理**。根目录 `.gitignore` 统一维护忽略规则，适用于子项目；禁止使用 `git add -f` 强制添加这些文件。
- 创建或重命名测试后，使用 `git check-ignore -v <文件路径>` 确认已被忽略。已跟踪的测试需要使用 `git rm --cached -- <文件路径>` 取消跟踪并保留本地文件，仅修改 `.gitignore` 不会取消已有跟踪。
- 测试运行配置和 npm 测试命令仍纳入 Git 管理。

### 开发与维护命令

| 命令 | 用途 |
| --- | --- |
| `npm start` | 开发模式 + 模拟数据 |
| `npm run dev` | 开发模式，不使用模拟数据 |
| `npm run build` | utoopack 构建 |
| `npm run openapi` | 重新生成 `src/services/` |
| `npm run simple` | **不可逆操作，执行前务必先提交或创建分支** |
| `npm run biome` | 自动修复 |

### 检查与提交

**仅使用 Biome**，不使用 ESLint 或 Prettier。

| 命令 | 用途与要求 |
| --- | --- |
| `npm run lint` | Biome + tsc 检查；**提交前必须通过** |
| `npx antd lint ./src` | antd 专项检查，检查已弃用或存在问题的用法；**提交前必须通过** |
| `npm run tsc` | 仅检查类型 |
| `npm run test` | Jest 测试 |

提交信息必须遵循 **Conventional Commits（约定式提交）** 规范，由 commitlint 强制检查。

## AI 技能

本项目内置两个 Claude Code 技能（`.claude/skills/`）。如果项目中已有这些技能，无需安装，直接运行即可。要更新到最新的技能定义，请执行 `npx skills add ant-design/ant-design-pro`。

### `/antd` — Ant Design 开发

处理任何 antd 相关任务时，在 Claude Code 中运行 `/antd`。它提供 `@ant-design/cli` 的使用能力，并包含 antd v3/v4/v5/v6 的离线元数据。

- **编写 antd 代码前，必须先执行 `npx antd info <Component>`** 查询属性/API，不要凭记忆猜测。
- `npx antd demo <Component> <demo>` — 获取可运行的代码示例。
- `npx antd migrate <from> <to>` — 获取跨主版本迁移的检查清单。

antd 专项检查及提交要求见“命令与提交要求”。

### `/pro-upgrade` — 项目升级

在 Claude Code 中运行 `/pro-upgrade`，可自动将项目升级到最新的 Ant Design Pro 版本。它会比较最新模板与当前项目的差异，在保留业务代码的同时合并框架变更。支持任意版本跨度（如 v5→v6、v6.x→最新版等）。

## 编码与执行原则

以下行为准则旨在减少大语言模型常见的编码错误，可与项目专属规范结合使用。**这些准则更重视谨慎，而非速度；对于简单任务，请自行判断。**

### 先思考，再编码

**不要擅自假设。不要隐瞒疑惑。明确说明取舍。**

实现之前：

- 明确说明你的假设。不确定时，先提问。
- 如果存在多种理解，请列出来，不要默默选定一种。
- 如果有更简单的方法，请说明。必要时提出异议。
- 如果有不清楚的地方，先停下来。指出疑惑，并提问。

### 简单优先

**用最少的代码解决问题。不做推测性的设计。**

- 不添加需求之外的功能。
- 不为只使用一次的代码引入抽象。
- 不添加未经要求的“灵活性”或“可配置性”。
- 不为不可能出现的场景添加错误处理。
- 如果写了 200 行，而 50 行就能实现，请重写。

问自己：“资深工程师会认为这过于复杂吗？”如果会，就简化。

### 精准修改

**只修改必要的部分。只清理自己造成的问题。**

编辑现有代码时：

- 不要顺手“改进”相邻的代码、注释或格式。
- 不要重构没有问题的代码。
- 遵循现有风格，即使你原本会采用不同写法。
- 如果发现无关的无用代码，请指出，不要删除。

当你的修改导致代码不再被使用时：

- 删除因你的修改而不再使用的导入、变量或函数。
- 除非用户要求，否则不要删除原本就存在的无用代码。

判断标准：每一行修改都应能直接对应用户的需求。

### 目标驱动执行

**定义成功标准。反复执行，直到验证通过。**

将任务转化为可验证的目标：

- “添加校验” → “为无效输入编写测试，然后让测试通过”
- “修复缺陷” → “编写能复现缺陷的测试，然后让测试通过”
- “重构 X” → “确保重构前后测试均通过”

对于多步骤任务，请列出简要计划：

```text
1. [步骤] → 验证：[检查项]
2. [步骤] → 验证：[检查项]
3. [步骤] → 验证：[检查项]
```

明确的成功标准能让你独立迭代。模糊的标准（如“让它能用”）则需要不断澄清。

**这些准则有效的表现是：** 差异中不必要的修改更少，因过度复杂而返工的情况更少，澄清问题发生在实现之前，而不是出错之后。
