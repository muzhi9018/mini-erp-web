# Mini ERP 前端架构优化专项整改 · 第三批实施报告

> 实施日期：2026-12-19。本报告只记录本批次实际执行的归位、调用方迁移、测试与检查结果。所有测试、类型检查、antd 检查都在仓库外白名单隔离副本中执行，使用 Mock 服务/Mock 数据，未连接真实后端、未执行真实财务写入。`vault-web/` 与 `src/pages/system-manage/` 全程未扫描、未读取、未修改。

## 第一章：总体实施结论

本批次完成了公共方法、Hook、UI 与样式的实际归位，并同步迁移允许范围内的真实调用方；旧业务入口只保留最小重导出或样式兼容包装，不再保留第二份业务实现。

- 实际归位通用组件 5 个：`GridTable`、`QueryStatus`、`Field`、`Panel`、`Paginator`（`paginationItemRender` 与 `pageSize` 移入 `Paginator` 所属模块）。
- 实际迁移/解耦 Hook 2 个：`useUnsavedChanges`（解除商品国际化与商品共享入口依赖）、`useProductCategories`（商品领域独立查询入口）。未新增全局公共 Hook 文件；`useUnsavedChanges.ts` 在第三批开始前已存在于 `src/hooks/`。
- 实际归位公共方法 9 个：`errorMessage`、`sameId`、`cleanInput`、`dateText`、`normalizeDecimal`、`money`、`currencySymbol`、`splitRowActions`、`paginationItemRender`；`pageSize`、`taipei` 常量随所属模块归位。
- 实际迁移样式 25 个键：`WorkspacePage` 通用布局/列表样式 19 键、`GridTable` 3 键、`Field` 2 键、`Paginator` 1 键；销售业务专属 17 键继续留在销售模块。旧销售样式入口通过组合同一份定义及 3 个别名保持兼容，没有复制第二份 CSS。
- 迁移生产调用文件 74 个（去重后）：销售 UI 通用能力 60 个文件、财务/采购样式 39 个文件、`cleanInput` 9 个文件、`useUnsavedChanges` 13 个文件、`useProductCategories` 2 个文件、`normalizeDecimal` 1 个文件（分类有重叠）。
- 允许范围内跨模块直接依赖：财务→销售公共 UI 32→0 个文件，财务→销售公共样式 26→0 个文件，采购→销售公共 UI 13→0 个文件，采购→销售公共样式 13→0 个文件，团队→销售/商品公共模块 3→0 个文件，商品共享模块外部依赖 14→0 个文件。财务→销售剩余 7 个文件全部是销售订单/问题单路径、状态文案与展示组件的领域依赖；采购→销售剩余 2 个文件是销售订单状态/路径的领域依赖；销售→商品剩余 2 个文件是商品分类 Hook 与分类选项转换的合理领域依赖。
- 保留的兼容导出：销售 `shared/ui.tsx` 保留 10 组旧导出（含 `Field/GridTable/Paginator/paginationItemRender/pageSize/Panel/QueryStatus/dateText/errorMessage/money/currencySymbol/splitRowActions`，按代码实际标识符计 12 个绑定）；销售 `shared/style.ts` 保留 `useStyles` 及 `quoteList/templatePager/templateActions` 别名；商品 `shared.tsx` 保留 `useUnsavedChanges`、`useProductCategories` 重导出；财务 `shared.tsx` 保留 `cleanInput` 重导出；商品 `utils.ts` 保留 `sameId`、`normalizeDecimal` 重导出。均为单一定位导出，无业务逻辑包装。
- 测试：开始前 94 个文件 / 649 用例全通过；完成后 107 个文件 / 689 用例全通过，0 失败、0 跳过、0 todo；最终代码连续 3 次全量运行均 689/689 通过。
- 静态检查：允许生产文件 Biome 150 个触及文件（104 生产 + 46 本地测试）0 诊断；隔离 TypeScript 0 错误；104 个修改/新增生产文件逐个 antd lint 0 发现；46 个触及测试文件全部被 `.gitignore` 忽略。
- 未完成/未验证：真实浏览器视觉回归（桌面/窄屏/浅深主题/三语言长文案/浮层/键盘）未执行；完整 Umi 隔离生产构建未执行（完整构建配置/路由会触及受保护页面边界，未越界执行）；真实后端 HTTP 联调与真实财务写入按禁止项未执行。
- 最终验收结论：**2. 部分通过，存在明确未完成验证内容**。所有本批次可执行的代码归位、调用方迁移、自动化行为回归与静态检查通过；真实浏览器视觉/构建验证尚未覆盖，风险见第六、十、十四章。

## 第二章：任务完成情况

| 任务 | 原始问题 | 实际实施 | 依赖变化 | 回归验证 | 完成状态 |
| --- | --- | --- | --- | --- | --- |
| T00 | 需要真实基线，不能沿用历史审计数字 | 建立 `/tmp/erp-remediation-batch3/app` 白名单副本；运行基线 94 文件/649 用例；用允许范围静态解析器生成依赖矩阵、循环与反向依赖基线；核实前两批成果 | 基线销售 UI 跨模块 48 文件/23 符号，样式 39 文件，商品共享 14 文件，公共层反向依赖 0，运行时循环 0 | 基线 649/649 通过，退出码 0 | 完成 |
| T01 | 多个调用方从商品共享入口导入 Hook，Hook 依赖 `zh-CN/productCatalog` | 新增通用 `component.*` 离开确认键（3 语言）；Hook 改为通用文案并保持原签名/返回 cleanup；13 个业务文件改用 `@/hooks/useUnsavedChanges`；产品共享仅重导出；cleanup 增加幂等保护避免返回清理与卸载重复 unblock | 旧业务入口调用方 13→0；Hook 对商品模块依赖 1→0；新增直接业务调用 13；重复监听器基线不变 | 专用 Hook 测试 10 用例（dirty/clean、取消/确认、自定义回调、busy、cleanup、StrictMode、草稿；三语言）；全量业务回归通过 | 完成 |
| T02 | 通用错误、ID、字符串、日期、金额文本方法散落在业务共享文件 | 新增 `src/utils/error.ts`、`id.ts`、`string.ts`、`date.ts`、`decimal.ts`、`money.ts`、`splitRowActions.ts`；销售 UI/商品工具/财务共享保留兼容重导出；迁移真实调用方 | 财务→销售 UI 业务工具依赖清零；商品外部工具依赖仅剩分类转换；公共 utils 不依赖页面 React | 新增 utils 测试 8 用例 + 兼容断言；全量调用方测试通过 | 完成 |
| T03 | 商品分类 Hook 在商品共享 UI 文件中，销售为分类依赖整个共享模块 | 将 `useProductCategories` 原查询实现移到商品领域独立入口 `useProductCategories.ts`，保留 queryKey、queryFn、enabled 权限；销售两个 SKU 选择器直接导入；商品共享保留重导出 | 销售→商品共享模块 11 文件→0；剩余销售→商品 2 文件/4 边为分类 Hook 与分类选项转换；分类请求次数不增加 | 新增领域 Hook 测试 4 用例（缓存共享/单请求/权限不请求/失败/兼容）；SKU 分类筛选、跨页选择、焦点恢复、创建订单、分类权限既有测试通过 | 完成 |
| T04 | 财务共享文件混合查询 Hook、关闭保护与财务专属逻辑 | 复核并保留 `useCompanyAccountOptions.ts`、`dirtyClose.tsx`、`refresh.ts` 领域入口；`useDirtyClose` 继续委托公共 `useUnsavedChanges`；仅将通用 `cleanInput` 迁至公共 utils；财务金额/精度/幂等/缓存范围未改 | 财务→销售 UI 清零；财务共享外部依赖 32→31（仅移出通用 cleanInput）；财务→销售剩余为订单/问题单路径和状态展示的领域依赖 | `useCompanyAccountOptions.test`、财务刷新/精度/幂等测试、付款/报销/发放/账户调用方既有测试全部通过 | 完成（领域边界核查并合理保留；未重写财务业务） |
| T05 | GridTable 由销售共享 UI 独占，财务/采购为表格依赖销售 | 实际组件实现迁入 `src/components/GridTable/index.tsx` + 独立样式；销售 UI 仅重导出；迁移财务/采购/销售调用方直接导入 | 财务→销售 UI 表格依赖清零；采购→销售 UI 表格依赖清零；表格无新增包装 DOM | 新增 GridTable 测试 2 用例（语义/DOM/宽度/对齐/编辑/空行）；财务/销售/采购表格调用方既有测试全通过 | 完成 |
| T06 | QueryStatus 由销售共享 UI 提供且依赖销售文案 | 实现迁入 `src/components/QueryStatus/index.tsx`，改用 `@/utils/error` 与公共 `component.loadFailed/retry` 文案；保持 pending/error/retry/empty/emptyAction 分支与 DOM；销售 UI 重导出 | 财务→销售 UI 查询反馈依赖清零；采购→销售 UI 查询反馈依赖清零；组件不依赖销售页面 | 新增 QueryStatus 测试 8 用例（加载/错误/重试一次/缓存数据刷新失败/空态/三语言）及调用方既有测试通过 | 完成 |
| T07 | Field/Panel 在销售共享 UI 中，跨模块复用 | 将 Field 迁入公共组件并独立样式；Panel 迁入公共组件，复用 WorkspacePage 通用样式；迁移调用方；保留原 label/htmlFor/id/required/error/结构。Fact 仅在本模块内部各有不同实现，无共享导出，保留页面/领域私有 | 财务/采购/销售对 Field、Panel 的依赖改投公共组件；无新复杂抽象 | 新增 Field 1、Panel 1 用例及业务表单测试通过 | 完成 |
| T08 | 分页、页码渲染、行操作折叠等工具由销售共享 UI 提供 | `Paginator`、`paginationItemRender`、`pageSize` 归入公共分页组件；`splitRowActions` 归入通用纯函数；Search/useSearch 无跨模块调用保留销售私有；报价分页配置继续留报价域；`ActionCell` 的业务权限/菜单逻辑保留采购域 | 采购/团队对销售分页、pageSize、折叠工具依赖清零；保留页面查询触发差异 | 新增 Paginator 2 用例；既有分页边界、团队固定分页、代理下拉、报价分页、操作菜单测试全部通过 | 完成 |
| T09 | 销售样式跨 39 个财务/采购文件 | 42 个旧键逐一核对；19 键归入 WorkspacePage 通用样式、3 键归 GridTable、2 键归 Field、1 键归 Paginator；17 个销售专属键留销售；旧 `useStyles` 组合同一定义并保留 `quoteList/templatePager/templateActions` 别名；迁移财务/采购到公共样式入口并统一 `listRows/listPager/rowActions` | 财务→销售样式 26→0；采购→销售样式 13→0；重复 CSS 定义 0；旧 42 键覆盖率 42/42 | 静态键覆盖/唯一性检查；组件与调用方 689 用例通过；真实浏览器视觉未执行，见第六章 | 完成（代码与静态验证完成；真实浏览器视觉未执行） |
| T10 | 财务、采购、团队存在对销售/商品公共 UI 的不合理依赖 | 迁移财务/采购对销售 UI/样式的通用引用；财务/采购改用公共 WorkspacePage/字段/表格/反馈/组件与 utils；团队 dateText/errorMessage/paginationItemRender 改从公共入口；保留销售订单/问题单路径、状态标签、财务金额与幂等、商品分类、订单查询等合理领域依赖 | 财务→销售公共 UI/样式 0/0；采购→销售公共 UI/样式 0/0；团队→销售/商品 0；剩余领域依赖逐项在第四章说明 | 全量允许范围 689 用例通过；财务/采购/团队/商品/销售相关调用方测试全部通过 | 完成 |
| T11 | 公共 Hook 依赖商品文案；需三语言同步 | 复用现有 `component.ts`，新增 6 个通用键（confirm/cancel/retry/loadFailed/discardTitle/discardDescription），三语言键集合一致；未删除业务旧键；无后端 DTO 复制；公共组件 props 保持内联或原生类型 | 公共 Hook/QueryStatus 不再依赖商品/销售业务文案；`sameId` 使用通用 `EntityId`，不复制业务接口 | 新增 locale 2 用例、Hook 三语言 3 用例、QueryStatus 三语言 3 用例；现有三语言业务测试通过 | 完成 |
| T12 | 复查第二批新增组件是否仍反向依赖旧共享文件 | 核对报价分页、财务筛选/空态、发放统计/失败记录/员工流水、问题单赔偿/扣款/损失字段、结算字段、SKU 选择器/分类工具、操作折叠；业务组件保留各自领域；其引用的 GridTable/QueryStatus/Field/Panel/日期/错误/样式改投公共归属；未把问题单/发放/报价组件提升为全局 | 第二批组件复用成果保留；新增无意义公共层级 0；无业务专属组件被错误提升 | 第二批相关 36+ 用例及全量 689 用例通过 | 完成 |
| T13 | 需要复检循环、反向依赖和兼容入口 | 使用同一白名单解析器重算 342 文件/1215 条去重源到目标边；检查运行时循环、公共层→业务页面、旧入口重导出；识别 49 条非代码资源/配置/生成边界未解析项（均为 svg/css/config/@umijs 生成路径，无受保护目录引用） | 运行时循环 0→0；公共层反向依赖 0→0；无新 barrel 层；旧入口继续可解析 | 静态图检查通过；兼容导出断言通过 | 完成 |
| T14 | 迁移后旧入口存在重复定义、失效 import/包装 | 删除销售 UI 内的本地 Field/Panel/GridTable/Paginator/paginationItemRender/QueryStatus/errorMessage/money 等实现定义；销售样式不再保留通用 CSS 副本；商品/财务工具旧定义改为单一定义重导出；移除迁移产生未使用 import；未清理历史未知公共 API/样式键/国际化键 | 重复公共实现 0；样式重复定义 0；公共文件反向依赖 0；净代码变化见第八章 | Biome 150 文件 0 诊断；tsc 0；全量测试通过 | 完成 |
| T15 | 需要最终联合回归和真实报告 | 重新同步最终代码到隔离副本；全量 Vitest 连续 3 次；Biome、隔离 tsc、逐文件 antd lint、测试忽略、白名单 Git 状态/差异核查；重算依赖矩阵和代码变化；生成本报告 | 见第一、四、八章 | 3 次均 107 文件/689 用例全通过；静态检查全通过 | 自动化/静态完成；真实浏览器视觉、隔离完整构建未执行，整体部分通过 |

## 第三章：公共能力归位清单

### 3.1 通用组件

| 能力名称 | 原始文件 | 当前文件 | 原调用模块 | 当前调用模块 | 实际职责 |
| --- | --- | --- | --- | --- | --- |
| GridTable | `src/pages/sales-manager/shared/ui.tsx` | `src/components/GridTable/index.tsx` + `index.style.ts` | 销售、财务、采购 | 销售、财务、采购（公共入口） | 语义化 table/thead/tbody/th/td、列宽、右对齐、最小宽度、编辑样式标记；无业务规则 |
| QueryStatus | 同上 | `src/components/QueryStatus/index.tsx` | 销售、财务、采购 | 销售、财务、采购（公共入口） | 加载/错误/重试/空态展示；错误文本来自公共纯函数，不弹全局错误 |
| Field | 同上 | `src/components/Field/index.tsx` + `index.style.ts` | 销售、财务、采购 | 销售、财务、采购（公共入口） | label/htmlFor/id、必填星号、错误 role=alert、render-function 子控件 |
| Panel | 同上 | `src/components/Panel/index.tsx` | 销售、财务、采购 | 销售、财务、采购（公共入口） | section 容器、标题/hint/action/children；复用 WorkspacePage 通用样式 |
| Paginator | 同上 | `src/components/Paginator/index.tsx` + `index.style.ts` | 销售、财务、采购、团队（渲染配置） | 销售、财务、采购、团队（公共入口） | 固定页长 15 分页、无页长选择器、页码渲染无障碍名称 |

### 3.2 通用 Hook / 领域 Hook

| 能力名称 | 原始文件 | 当前文件 | 原调用模块 | 当前调用模块 | 实际职责 |
| --- | --- | --- | --- | --- | --- |
| useUnsavedChanges | 实现已在 `src/hooks/useUnsavedChanges.ts`；调用方经商品共享入口；依赖商品文案 | `src/hooks/useUnsavedChanges.ts` | 商品、销售、财务、采购、团队经旧入口 | 商品、销售 9、财务 2、团队 1 等 13 个业务文件直接导入；商品共享仅重导出 | history.block、beforeunload、draftGuard 注册/清理、确认弹窗/自定义回调、busy 阻止导航、保存后主动释放；cleanup 幂等 |
| useProductCategories | `src/pages/product-manager/shared.tsx` | `src/pages/product-manager/useProductCategories.ts` | 商品内部、销售 SKU 选择 | 商品共享重导出；销售 2 个 SKU 选择器直接导入 | 商品领域分类查询，保持 `queryKey: ['productCategories']`、`listCategories`、查询权限 enabled |

### 3.3 通用纯函数与常量

| 能力名称 | 原始文件 | 当前文件 | 原调用模块 | 当前调用模块 | 实际职责 |
| --- | --- | --- | --- | --- | --- |
| errorMessage | 销售 `shared/ui.tsx` | `src/utils/error.ts` | 财务、采购、销售、团队 | 财务、采购、销售、团队（公共入口） | 按 info.message → response.data.message → message → fallback 提取，纯函数不提示 |
| sameId | 商品 `utils.ts` | `src/utils/id.ts` | 商品内部（旧商品 utils 对外提供） | 商品 utils 重导出，兼容旧调用 | 字符串/数字业务主键按字符串比较，不做 Number 强转，null/undefined 不相等 |
| cleanInput | 财务 `shared.tsx` | `src/utils/string.ts` | 财务、采购、销售 | 财务、采购、销售（公共入口）；财务共享重导出 | trim 后空串转 undefined，保留前导零 |
| dateText / taipei | 销售 `shared/ui.tsx` | `src/utils/date.ts` | 财务、采购、团队、销售 | 财务、采购、团队、销售（公共入口） | 时间戳按 Asia/Taipei 格式化 `YYYY-MM-DD HH:mm`；财务业务日期方法未搬 |
| normalizeDecimal | 商品 `utils.ts` | `src/utils/decimal.ts` | 商品、销售金额文本格式化 | 商品 utils 重导出；销售 QuotationPaper 直接使用公共入口 | 十进制文本去前导零/尾零，不经浮点计算；财务 BigInt 精度函数未搬 |
| money / currencySymbol | 销售 `shared/ui.tsx` | `src/utils/money.ts` | 财务、采购、销售 | 财务、采购、销售（公共入口） | 现有 CNY/TWD 展示符号、千分位、两位补零与空值 `—`；不替代财务 cny/cny6/toCents |
| splitRowActions | 销售 `shared/ui.tsx` | `src/utils/splitRowActions.ts` | 销售、采购 | 销售、采购（公共入口） | 按阈值/可见数量切分直显与更多操作，不决定权限或动作 |
| paginationItemRender / pageSize | 销售 `shared/ui.tsx` | `src/components/Paginator/index.tsx` | 商品、团队、采购、销售 | 商品、团队、采购、销售（公共入口） | 上一页/下一页 aria-label 注入；固定页长常量 15 |

### 3.4 领域业务方法与样式

| 能力名称 | 原始文件 | 当前文件 | 原调用模块 | 当前调用模块 | 实际职责 |
| --- | --- | --- | --- | --- | --- |
| 财务金额/精度/幂等/缓存 | `src/pages/finance-manager/shared.tsx`、`refresh.ts`、`useCompanyAccountOptions.ts`、`dirtyClose.tsx` | 原财务领域文件 | 财务、采购、销售（财务结算/付款/发放） | 财务、采购、销售（明确领域入口/财务共享） | cny/cny6/toCents/parseAmount/nextSubmission/refreshFinanceCaches/useCompanyAccountOptions/useDirtyClose；保持原规则 |
| 销售订单/问题单展示与路径 | 销售各业务 shared | 销售各业务 shared | 财务、采购、销售 | 财务、采购、销售 | orderDetailPath/problemDetailPath/ProblemChangeTimeline/OrderStatusTag/PaymentStatusTag/useOrderText 等销售领域语义 |
| 商品分类选项转换 | 商品 `utils.ts` | 商品 `utils.ts` | 商品、销售 SKU 选择 | 商品、销售 SKU 选择 | categoryOptions/flattenCategories/flattenCategoryOptions 等商品领域结构转换 |
| 公共样式（WorkspacePage/GridTable/Field/Paginator） | 销售 `shared/style.ts` | 对应组件 `index.style.ts` | 财务、采购、销售 | 财务、采购、销售 | 25 个通用布局/表格/字段/分页 CSS 键；使用主题 token，未硬编码亮色 |
| 销售专属样式 | 销售 `shared/style.ts` | 销售 `shared/style.ts` | 销售 | 销售 | template*/detail*/discount/total/longTotal/index/lineAction 等 17 键；旧键通过组合出口兼容 |

### 3.5 国际化资源与公共类型

| 能力名称 | 原始文件 | 当前文件 | 原调用模块 | 当前调用模块 | 实际职责 |
| --- | --- | --- | --- | --- | --- |
| 通用确认/重试/离开文案 | 商品 `productCatalog.ts` 的 leaveTitle/leaveDescription；销售 quotation 的 loadFailed/retry | `src/locales/{zh-CN,zh-TW,en-US}/component.ts` 新增 `component.*` 6 键 | Hook/QueryStatus 经业务资源 | Hook/QueryStatus 直接使用公共资源 | 确认、取消、重试、加载失败、放弃标题/说明；原业务国际化文件未删除任何键 |
| 通用公共 props/ID 类型 | 各组件内联 props；商品 `Product.Id` 在 sameId 上 | Props 保持组件内联；sameId 使用 `EntityId = string \| number` | 各调用方 | 各调用方 | 不复制 DTO；不新增公共 types 大文件；`Product.Id` 仍兼容传入 `EntityId` |

## 第四章：跨模块依赖矩阵

统计口径：仅统计允许白名单内的生产源码（不含测试/样式内联字符串）；文件名白名单解析相对路径与 `@/` 别名；一条源文件→目标文件去重依赖计 1 条边；表中单元格为“独立调用文件数 / 源到目标依赖边数”，运行时依赖（本次允许范围内所有已解析业务边均为运行时导入，纯类型边未单独检出）。`import type` 若解析成功归类型边，本次基线/最终业务矩阵未出现可分离的纯类型业务边。公共层=components/hooks/utils/models/locales；services 独立列示。以相同脚本、相同白名单、相同规则分别生成基线（326 文件/1067 边）和最终（342 文件/1215 边）图。

### 4.1 第三批开始前完整矩阵

| 调用模块 | 财务 | 销售 | 采购 | 商品 | 团队 | 官网 | 公共组件 | 公共 Hook | 公共工具 | 国际化 | 服务层 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 财务 | — | 32/67 | 13/15 | 2/2 | 0/0 | 0/0 | 16/16 | 0/0 | 1/1 | 1/1 | 33/55 |
| 销售 | 21/48 | — | 6/7 | 12/15 | 0/0 | 0/0 | 18/18 | 0/0 | 2/2 | 3/3 | 33/55 |
| 采购 | 14/33 | 13/28 | — | 0/0 | 0/0 | 0/0 | 4/4 | 0/0 | 0/0 | 1/1 | 12/19 |
| 商品 | 0/0 | 1/1 | 0/0 | — | 0/0 | 0/0 | 5/5 | 1/1 | 0/0 | 1/3 | 11/13 |
| 团队 | 0/0 | 2/2 | 0/0 | 1/1 | — | 0/0 | 1/1 | 0/0 | 0/0 | 1/4 | 6/8 |
| 官网 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 | 0/0 | 0/0 | 0/0 | 5/11 |
| 公共组件 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 | 1/1 | 0/0 | 2/3 |
| 公共 Hook | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 1/1 | 1/1 | 0/0 |
| 公共工具 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 | 0/0 |
| 国际化 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 |
| 应用入口/根 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 1/1 | 0/0 | 0/0 | 0/0 | 1/1 |

### 4.2 第三批完成后完整矩阵

| 调用模块 | 财务 | 销售 | 采购 | 商品 | 团队 | 官网 | 公共组件 | 公共 Hook | 公共工具 | 国际化 | 服务层 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 财务 | — | 7/9 | 13/15 | 0/0 | 0/0 | 0/0 | 32/93 | 2/2 | 30/45 | 1/1 | 33/55 |
| 销售 | 21/48 | — | 6/7 | 2/4 | 0/0 | 0/0 | 28/52 | 9/9 | 12/21 | 3/3 | 33/55 |
| 采购 | 13/32 | 2/2 | — | 0/0 | 0/0 | 0/0 | 14/41 | 0/0 | 13/21 | 1/1 | 12/19 |
| 商品 | 0/0 | 0/0 | 0/0 | — | 0/0 | 0/0 | 5/6 | 2/2 | 1/2 | 1/3 | 12/13 |
| 团队 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 | 2/3 | 1/1 | 1/2 | 1/4 | 6/8 |
| 官网 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 | 0/0 | 0/0 | 0/0 | 5/11 |
| 公共组件 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 | 2/2 | 1/1 | 2/3 |
| 公共 Hook | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 1/1 | 1/1 | 0/0 |
| 公共工具 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 | 0/0 |
| 国际化 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | — | 0/0 |
| 应用入口/根 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 1/1 | 0/0 | 0/0 | 0/0 | 1/1 |

### 4.3 实际减少与剩余原因

| 依赖类别 | 本批次前 | 本批次后 | 减少 | 剩余原因 |
| --- | ---: | ---: | ---: | --- |
| 销售公共 UI 跨模块依赖 | 48 文件 / 23 符号 | 0 | 48 文件 | 其他模块对基础 UI/工具已改投公共归属；销售 UI 仅保留销售业务 UI 与兼容重导出 |
| 销售公共样式跨模块依赖 | 39 文件 | 0 | 39 文件 | 财务/采购改投 WorkspacePage/Field/GridTable/Paginator 样式入口；销售入口仅销售内部使用 |
| 商品共享模块跨模块依赖 | 14 文件 / 4 符号 | 0 | 14 文件 | 离开保护归公共 Hook、分类查询归商品领域独立 Hook；商品共享仅商品内部与兼容重导出 |
| 商品公共方法外部依赖 | 4 文件 / 2 符号 | 2 文件 / 1 符号 | 2 文件 | 剩余为销售 SKU 选择使用商品领域 `flattenCategoryOptions`，属合理领域能力 |
| 财务公共模块外部依赖 | 32 文件 / 23 符号 | 31 文件 / 21 符号 | 1 文件 / 2 符号 | 移出通用 cleanInput；剩余 cny/cny6/toCents/parseAmount/幂等/业务日期等财务领域方法，采购和销售结算/付款合理消费 |
| 财务 `useDirtyClose` 外部调用 | 采购 8、销售 1 | 采购 8、销售 1 | 0 | 现实现仅包装财务领域放弃文案与关闭确认并委托公共 Hook；改文案或调用方语义会改变既有行为，保留财务领域兼容；列为后续可选治理项 |
| 财务→销售公共 UI/样式 | UI 32 文件、样式 26 文件 | 0 / 0 | 58 文件类别依赖 | 财务→销售剩余 7 文件/9 边全部是销售订单/问题单路径、状态文案、订单展示组件领域依赖 |
| 采购→销售公共 UI/样式 | UI 13 文件、样式 13 文件 | 0 / 0 | 26 文件类别依赖 | 采购→销售剩余 2 文件/2 边（采购订单明细/选择器：orderDetailPath、OrderStatusTag/statusKey/useOrderText）为销售订单领域展示/路由依赖 |
| 团队→销售/商品公共模块 | 3 文件/3 边 | 0 | 3 文件 | 团队仅使用公共日期、错误提取、分页渲染与公共离开 Hook |
| 公共 Hook/工具/组件反向依赖业务页面 | 0 | 0 | 0 | 公共组件→locales/services/utils 均为允许方向；公共 Hook→公共 locales/utils；未发现公共层→页面 |
| 运行时循环依赖 | 0 | 0 | 0 | 允许范围白名单静态图未发现强连通环；受保护边界未知，不作无依赖推断 |
| 重复公共实现 | 错误消息、日期、金额、ID、字符串、分页渲染、5 类 UI 与 25 个样式键各由旧共享内联定义 | 每项单一实现 + 最小重导出/组合 | 消除重复定义（无第二套逻辑/CSS） | 兼容重导出不包装业务；销售样式包装仅组合已有 hooks 与别名 |

### 4.4 合理保留的领域依赖明细

| 调用方 | 依赖目标 | 具体符号/能力 | 归属与保留原因 |
| --- | --- | --- | --- |
| 财务、采购、销售 | `sales-manager/sales-order/shared`、`problem-order/shared` | `orderDetailPath`、`problemDetailPath`、`problemPath`、`useOrderText`、`OrderStatusTag`、`PaymentStatusTag`、`paymentCategoryKey`、`isPaymentOverpayError`、`ProblemChangeTimeline` 等 | 销售订单/问题单业务编号、状态文案、详情路径、付款/问题单业务判断；不是通用基础 UI/样式。财务展示销售单据、采购跳转销售订单属于真实业务域依赖 |
| 销售 | `product-manager/useProductCategories.ts`、`product-manager/utils.ts` | `useProductCategories`、`flattenCategoryOptions` | 销售 SKU/报价选品需查询商品分类及层级选项；保留商品领域归属，不提升为全局 Hook/通用 utils |
| 销售、财务、采购 | `finance-manager/shared.tsx`、`refresh.ts`、`useCompanyAccountOptions.ts`、`dirtyClose.tsx` | `cny/cny6/toCents/parseAmountResult/nextSubmissionSafely/isVersionConflict/useFinanceRefresh/useCompanyAccountOptions/useDirtyClose` 等 | 财务金额精度、BigInt 分、幂等、版本冲突、缓存范围、账户用途/权限与财务文案均具明确财务领域语义，禁止通用化或重写 |
| 财务、采购、销售 | `purchase-manager/shared/ui.tsx` | 状态标签、付款阶段/类型/凭证查看、路径、ActionCell | 采购/付款业务展示语义；`ActionCell` 的权限、危险态与动作由采购调用方决定，未提升为通用菜单 |
| 商品/销售/财务/采购/团队 | 公共层 | 组件、Hook、utils、locales、services | 按目标依赖方向由业务→公共；无公共→业务反向边 |

## 第五章：公共组件及 Hook 调用方

| 能力/实现位置 | 迁移前调用方 | 迁移后调用方 | 直接调用数量 | 间接调用数量 | 保留兼容导出 | 重复实现 | 业务反向依赖 |
| --- | --- | --- | ---: | ---: | --- | --- | --- |
| useUnsavedChanges `src/hooks/useUnsavedChanges.ts` | 旧经 `src/pages/product-manager/shared.tsx`：商品创建 1、销售 9（含 useLeave/订单创建/付款/过账/完结/修订/成本/动作/问题单）、财务 2（dirtyClose/销售订单收款）、团队 1，共 13 业务文件；Hook 依赖 `zh-CN/productCatalog` | 上述 13 业务文件全部直接导入 `@/hooks/useUnsavedChanges`；商品共享保留 `export { useUnsavedChanges } from '@/hooks/useUnsavedChanges'` | 13（不含商品兼容导出文件） | 通过使用 `useLeave`/`useDirtyClose` 的业务组件间接使用；既有测试覆盖商品创建、销售订单创建/完结/修订/付款/过账/成本/动作/问题单、财务账户/付款/退款、团队档案与角色切换 | 是（商品共享最小重导出） | 0（清理掉本地/旧业务实现） | 否；依赖 `@/locales/zh-CN/component` 通用文案、`@/utils/draftGuard`、`@/hooks` 仅框架/Umi 与 antd App |
| useProductCategories `src/pages/product-manager/useProductCategories.ts` | 商品共享导出 + 销售订单/共享报价 2 个 SKU 选择器经共享 | 销售 2 个选择器直接导入新领域入口；商品页面/共享继续通过商品共享重导出同一函数 | 2 个外部销售文件 + 商品内部使用；共享兼容导出 1 | 订单/报价/模板 SKU 选择器与创建订单等集成测试 | 是（商品共享重导出） | 0 | 否；仅依赖商品分类服务和权限，不依赖页面/UI/销售 |
| GridTable `src/components/GridTable/index.tsx` | 财务 14、采购 8、销售 17、商品 1（经销售共享） | 财务、采购、销售调用方直接导入公共组件；旧销售共享重导出供兼容 | 公共组件直接调用数量为财务/采购/销售调用文件（见依赖矩阵分项）；销售内部 17 等 | 经财务/采购/销售页面与弹窗渲染 | 是（销售 UI 重导出） | 0 | 否；仅依赖自身样式与 React |
| QueryStatus `src/components/QueryStatus/index.tsx` | 财务 16、采购 4、销售 25 经销售共享 | 财务/采购/销售直接导入公共组件；旧共享重导出 | 财务/采购/销售使用文件（导入符号统计 45+，去重见矩阵） | 财务筛选/列表/详情、采购表单、销售列表/问题单等 | 是 | 0 | 否；依赖公共 error/locale，不依赖 sales locale |
| Field / Panel `src/components/Field/index.tsx`、`src/components/Panel/index.tsx` | 财务 Field 8、Panel 5；采购 Field 9、Panel 1；销售内部 | 财务、采购、销售直接导入公共组件；旧共享重导出 | 按文件去重：Field 17+、Panel 6+（含销售内部） | 业务表单/详情/筛选区块 | 是 | 0 | 否；Field 仅自身样式，Panel 仅 WorkspacePage 通用样式 |
| Paginator/paginationItemRender/pageSize `src/components/Paginator/index.tsx` | 财务 8、采购 2、团队 2 渲染配置、销售内部；商品导入 paginationItemRender | 财务、采购、团队、商品、销售直接导入公共分页入口；旧共享重导出 | 财务/采购/商品/团队/销售业务调用文件；具体见矩阵 | 列表、弹窗、下拉代理分页、表单草稿分页 | 是 | 0 | 否；仅 antd Pagination + 自身样式 |
| 通用 utils（`error/date/money/id/string/decimal/splitRowActions`） | 分散于销售 shared UI、财务 shared、商品 utils | 各业务直接导入公共 utils；各原业务文件保留最小重导出 | 财务/采购/销售/团队/商品生产调用（去重 60+ 文件，含样式/导入迁移重叠） | 财务金额/日期/错误展示、采购列表/表单、销售订单/问题单/报价、团队筛选/档案、商品表单 | 是（按能力逐项重导出） | 0 | 否；无页面/React 依赖（date 依赖 dayjs、money 依赖 decimal） |
| 公共样式 `WorkspacePage/index.style.ts`、`GridTable/index.style.ts`、`Field/index.style.ts`、`Paginator/index.style.ts` | 销售样式 42 键被财务/采购/销售共 67 文件引用 | 财务/采购直接导入对应公共组件样式/WorkspacePage 样式；销售内部继续经旧 `useStyles` 兼容包装组合同一定义 | 财务 26→0 旧样式路径；采购 13→0；销售 28 保留旧入口；公共样式直接引用见矩阵 | 页面布局、列表、工具栏、表单、表格、错误态、分页 | 是（销售 `useStyles` 组合 + 3 别名） | 0 CSS 重复 | 否；公共样式文件不导入业务页面 |

说明：上表“直接调用数量”按生产源码导入去重文件/符号口径记录；精确分模块文件数/边数以第四章矩阵与 T00/T15 静态图输出为准，未将同一 import 的多个符号混同为多个页面。

## 第六章：样式归位及视觉验证

### 6.1 原始样式跨模块使用

原 `src/pages/sales-manager/shared/style.ts` 共 42 个样式键。基线中 `useStyles` 被财务 26 个文件、采购 13 个文件、销售 28 个文件导入；财务使用键：`muted,panel,stack,templatePager,listTitle,quoteList,filters,templateActions,search,fields,prose,tabs,wrapTabs` 等；采购使用：`muted,stack,panel,padded,templatePager,templateActions,quoteList,filters,listTitle,fields` 等。直接文本搜索未发现动态 `styles[key]` 之外的隐藏键访问遗漏；本次通过完整键清单对照，旧 42 键全部仍由兼容出口可访问。

### 6.2 实际迁移与归属

| 原键 | 最终归属 | 处理 |
| --- | --- | --- |
| panel,padded,stack,columns,fields,customers,section,filters,search,muted,amountCaption,money,prose,tabs,wrapTabs,listTitle,quoteList(→listRows),templatePager(→listPager),templateActions(→rowActions) | `src/components/WorkspacePage/index.style.ts` | 原 CSS 声明原样迁移；增加通用语义名 `listRows/listPager/rowActions`；WorkspacePage 原 page/headline/title/subtitle/content 保留 |
| tableScroll,table,editTable | `src/components/GridTable/index.style.ts` | 原 CSS 声明原样迁移；保持 `.quote-right`、`.quote-line-amount`、编辑表格 textarea/select 规则及 `&&` 优先级 |
| field,error | `src/components/Field/index.style.ts` | 原 CSS 声明原样迁移；保留 error token 与 aria-hidden 星号颜色规则 |
| pagination | `src/components/Paginator/index.style.ts` | 原 CSS 声明原样迁移；保留分页高度/间距及 `&&` 优先级 |
| templateList,templateStatus,templateEmpty,templateFields,templateFacts,templateFactNotes,templateRate,templateConfirm,index,detailFacts,detailLineRemark,detailSummary,detailDiscount,lineAction,discount,total,longTotal | `src/pages/sales-manager/shared/style.ts` | 保留销售业务专属；未搬为通用；保留旧键名和 CSS 原定义 |
| quoteList/templatePager/templateActions 旧别名 | 销售 `useStyles` 兼容包装 | 映射到同一定义的 `listRows/listPager/rowActions`，未新增 CSS 副本 |

样式键覆盖验证：旧 42 键清单对最终定义取并集，缺失 0；旧 42 键中 25 键归公共归属、17 键保留销售专属；相同 CSS 键在多文件重复定义 0。`createStyles` 组合仍返回 `styles`（及原 hook 其他返回字段的展开），原销售调用方继续只解构 `{ styles }` 时工作；公共组件各自读取归属样式，未新增布局包装 div。

### 6.3 视觉验证矩阵

| 维度 | 真实浏览器验证 | 已执行替代检查 | 风险 |
| --- | --- | --- | --- |
| 桌面列表/表单/详情/工具栏 | 未执行 | Vitest 组件 DOM/ARIA/交互、样式键覆盖唯一性、原 CSS 声明逐段迁移对照 | 真实 CSS 级联/antd v6 runtime 样式、容器查询尺寸未在浏览器测量 |
| 窄屏/容器查询/横向滚动 | 未执行 | GridTable 最小宽度/table-layout/colgroup 断言；原 `@container workspace`/`@media` 规则未改 | 真实窄屏溢出、表格滚动区域高度/列宽可能需浏览器确认 |
| 浅色主题 | 未执行 | 全部样式继续使用 `token.*`（未新增硬编码颜色）；组件渲染测试 | 真实 token 注入、antd-style 类名优先级未截图比对 |
| 深色主题 | 未执行 | 同上，原 token 表达式保持 | 暗色对比度、边框/悬停/弹窗实际外观未验证 |
| 简体/繁体/英文 | 单元级组件/Hook locale 测试覆盖公共新增 6 键和 QueryStatus/Hook 文案；既有业务三语言测试全通过 | 新增 locale.test 2 用例，三语言键一致；原有页面测试 | 真实浏览器长英文按钮宽度/换行未测 |
| 空状态/错误状态/重试 | 组件级覆盖 QueryStatus、既有业务空/错/重试测试 | QueryStatus 8 用例，财务/采购/销售/团队/商品全量回归 | 真实浮层/高度/颜色外观未测 |
| 表格/表单/弹窗/键盘 | 组件级覆盖原生语义、按钮、输入、禁止/错误态；未做真实浏览器键盘 E2E | GridTable/Field/Panel/Paginator/QueryStatus 测试；既有 Modal/Popover/键盘组件测试 | 真实 hover/focus-visible/遮罩/浮层/滚动行为未测 |

**诚实结论**：本批次未执行真实浏览器视觉回归，不能将 TypeScript/单元测试通过等同于视觉通过。已执行 CSS 归属与逐键保留核对、组件交互/语义测试及全量 Mock 业务回归；真实浏览器布局、主题、响应式、浮层、键盘和打印样式仍保留验收风险，后续应在完全隔离且不引用受保护页面的真实渲染入口补做截图/尺寸/computed style 对照。

## 第七章：循环依赖与兼容性

- 迁移前循环依赖：允许白名单静态图上运行时强连通环 0；未对无法静态分析的受保护目录作无依赖推断。
- 迁移后循环依赖：0；新增运行时循环 0；公共组件↔公共 Hook/样式/国际化之间未形成环。
- 公共层反向依赖：基线 0，最终 0；`components/hooks/utils/models/locales` 无对业务页面的直接/间接静态运行时依赖（services 依赖允许）。
- 兼容导出保留：销售 UI 旧导出、销售样式 `useStyles` 及 3 个别名、商品共享 `useUnsavedChanges`/`useProductCategories`、商品 utils `sameId`/`normalizeDecimal`、财务 shared `cleanInput` 继续存在；旧入口通过对象引用/同一 Hook 实现提供行为，不是第二套业务逻辑。
- 不新增 barrel：未新增 `src/common/shared/core/base/foundation` 或万能 `utils.ts`；新公共文件职责单一，按直接导入使用。
- 未解析边界：静态解析器报告 49 条未解析内部说明符，逐项为 `src/app.tsx` 的 config 路径、SVG/CSS 资源、生成/框架 `@/handler/applicationHandler` 等；没有 `system-manage`/受保护目录引用被解析或读取。受保护目录调用方未知，其兼容依赖仍以上述重导出保护，不作零引用判断。

## 第八章：代码精简实际成果

统计基线为第三批开始时工作树（沿用第二批隔离副本作基线对照），只统计本批次实际触及文件，不将前五阶段/前两批改动重复计入；测试代码单列。生产侧：

| 指标 | 实际值 |
| --- | ---: |
| 修改生产文件 | 88 |
| 新增生产文件 | 16 |
| 删除生产文件 | 0 |
| 生产代码新增行 | 873 |
| 生产代码删除行 | 813 |
| 生产代码净变化 | +60 |
| 新增生产文件中纯搬移/拆分实现规模 | 353 行（5 组件文件/样式 + 领域 Hook + 7 通用工具模块；含必要导出/导入与独立文件骨架，非全部净新增逻辑） |
| 真正消除的重复实现 | 1 套：旧共享文件内联定义全部删除，公共组件/工具/CSS 各保留唯一实现；兼容层仅重导出/组合现有实现 |
| 兼容导出/包装新增 | 销售 UI 重导出、销售样式组合与 3 别名、商品/财务/商品 utils 重导出；兼容包装无业务条件/状态复制 |
| 新增测试文件 | 13 |
| 修改测试文件 | 33（Mock 路径/用例增补与 Biome 格式化；测试均本地忽略） |
| 测试代码新增/删除/净变化 | +982 / -257 / +725 行 |
| 新增公共组件 | 5（GridTable、QueryStatus、Field、Panel、Paginator） |
| 新增全局公共 Hook 文件 | 0（useUnsavedChanges 此前已存在；useProductCategories 新增于商品领域，非全局） |
| 新增通用纯函数/常量模块 | 7 个 utils 文件（error/id/string/date/decimal/money/splitRowActions），8 个通用函数 + 2 个常量 |
| 已有公共能力复用/迁移 | 9 个公共方法（含 paginationItemRender）+ 2 个 Hook + 5 个组件 + 25 个样式键迁移，旧调用方直接改投公共/领域入口 |

说明：本批次是归位任务，生产代码净增 60 行主要来自独立公共模块的导入导出骨架、兼容组合出口与 JSDoc/类型；没有通过搬移代码宣称大幅减少行数。真实收益是单一实现、依赖方向收敛与跨模块引用清零，而不是总行数下降。

## 第九章：业务回归测试

| 业务模块 | 验证场景 | 修改前 | 修改后 | 执行方式 |
| --- | --- | --- | --- | --- |
| 商品 | 分类查询、商品创建、分类选择、单位/分类保存保护、三级删除规则、商品分页、SKU 草稿/批量填充/库存、只读/无权限 | 通过（649 基线） | 通过；新增分类缓存/权限/失败/兼容 4 用例 | 隔离 Vitest 真实组件/服务 Mock；既有商品 35 等测试 + 新 Hook 测试 |
| 销售 | 订单创建/明细/完结/修订/付款/过账/成本/动作/问题单；报价/模板分页与筛选；报价金额/日期/三语言；SKU 选择/分类/焦点恢复/跨页 | 通过 | 通过；Hook 10 用例，GridTable/QueryStatus/Field/Panel/Paginator 组件测试及兼容断言 | 隔离 Vitest 组件/集成；Mock 服务与控制 Promise；全量 689 用例 |
| 财务 | 成本项/收款账户弹窗异步与旧请求保护；公司账户/期初/对账；付款执行/未知结果；报销详情；发放/薪资；员工流水；缓存刷新；财务精度/幂等 | 通过 | 通过（未改财务业务规则/金额/幂等；公共 UI 与样式入口迁移后调用方全通过） | 隔离 Vitest；Mock 服务/可控 Promise/现有精度与权限测试；全量 689 用例 |
| 采购 | 供应商列表/筛选/分页/表单；采购订单表单/审核/收货/发票/核销/取消/详情；已付保护；操作菜单/表格/样式 | 通过 | 通过；旧路径/样式/Field/GridTable/QueryStatus 迁移后业务断言不变 | 隔离 Vitest；Mock 服务；全量 689 用例 |
| 团队 | 人员筛选/搜索/代理下拉分页；档案编辑/角色切换/草稿离开保护；权限/可访问名称/三语言 | 通过 | 通过；Hook 默认确认/清理与公共文案变更后原有测试仍通过 | 隔离 Vitest（ProfileEditor/Filters/pager/model/shared）；全量 689 用例 |
| 官网相关 | 产品图片上传公共工具、官网产品/分类服务 | 通过 | 通过；本批次未改官网业务代码/依赖 | 隔离 Vitest 既有测试 + 全量 689 |
| 第一批已修复功能 | 单位/分类提交字段保护、成本项/收款账户异步生命周期、固定页长选择器、代理下拉分页、SKU 焦点恢复、权限、分类删除、报价/模板页面级测试 | 通过（基线确认前两批成果仍在） | 通过（未回退；相关测试全部通过） | 隔离 Vitest 全量 689；基线 649 与新增 40 用例 |
| 第二批已抽取组件 | 报价分页、分页无障碍、财务列表复用、发放展示/失败记录/员工流水、问题单赔偿/扣款/损失、订单结算字段、SKU 复用、操作折叠 | 通过 | 通过；归属复查保留领域组件，仅内部通用入口改投公共能力 | 隔离 Vitest 全量 689；相关专项用例保留 |

### 9.1 重点联合链路覆盖情况

| 链路 | 实现/验证结果 | 方式与限制 |
| --- | --- | --- |
| A 草稿及角色切换 | 编辑 dirty→离开 prompt→取消保留→确认/自定义 proceed→busy 阻止→cleanup/保存释放→StrictMode；角色切换/草稿既有团队、销售、财务测试通过 | Hook 测试 + 业务组件测试（happy-dom）；真实浏览器 beforeunload 行为未执行，仅监听器/defaultPrevented 组件验证 |
| B 商品及分类 | 分类查询/权限/空/失败/缓存共享/分类树选项/销售订单与报价 SKU 分类/跨页/焦点恢复/创建订单；采购相关商品选择既有测试通过 | Vitest + QueryClient 缓存断言；请求次数 1（共享 QueryClient 下）；未真实后端 |
| C 公共表格 | 财务列表/金额、销售订单明细/问题单表格、采购订单/问题单、动态编辑、空行、金额右对齐/列宽/横向滚动样式语义 | GridTable 单测 + 各业务调用方既有测试；没有真实浏览器布局截图；问题单/编辑表格业务逻辑未改 |
| D 查询反馈 | pending/loading、有数据刷新错误、请求失败、重试一次、恢复、空结果、无权限既有语义 | QueryStatus 单测 + 既有财务/采购/销售/团队反馈测试；未真实浏览器浮层 |
| E 财务账户 | useCompanyAccountOptions 权限/用途/scopeKey 查询键既有测试；成本项/收款账户保存保护、账户编辑/失败/成功/缓存刷新全量通过；金额精度/幂等未改 | Mock 服务 Vitest；未真实付款/退款/过账 |
| F 分页和筛选 | 商品分页/页长、团队固定 pager、代理下拉、报价/模板分页、供应商显式搜索、财务筛选重置、金额/日期/筛选保持 | 既有专项 + 公共 Paginator 测试；全量通过 |
| G 第二批业务组件 | 薪资/代理发放/员工流水/问题单赔偿/扣款/完结修订/SKU 跨页等既有专项 36+ 用例与全量通过；组件归属未提升错误 | Vitest 组件/表单测试；未真实浏览器选中浮层 |
| H 主题及国际化 | 公共 6 键三语言一致；Hook/QueryStatus 三语言断言；既有业务三语言测试通过；样式 token 表达式保留 | 单元/组件/静态；真实浅深主题、窄屏、表格弹窗视觉未执行 |

## 第十章：自动化测试及静态检查

| 指标 | 第三批开始前 | 第三批完成后 |
| --- | ---: | ---: |
| 测试文件数量 | 94 | 107 |
| 测试用例数量 | 649 | 689 |
| 通过数量 | 649 | 689 |
| 失败数量 | 0 | 0 |
| 跳过数量 | 0 | 0 |
| 待办 todo | 0 | 0 |
| 未处理异常 | 0 | 0 |
| 新增用例 | — | 40 |
| 修改/触及本地测试文件 | — | 33 修改 + 13 新增（46 总数，含本地忽略） |

执行命令与结果：

1. 基线：在 `/tmp/erp-remediation-batch3/app`（白名单隔离副本）执行 `./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json --outputFile=results/baseline.json`；94 文件 / 649 用例全通过，退出码 0。
2. 最终联合回归：重新从最终工作树同步允许目录到隔离副本后，连续执行 3 次 `./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json --outputFile=results/final{1,2,3}.json`；每次均 107 文件 / 689 用例 / 689 通过 / 0 失败 / 0 跳过，退出码均 0。草稿 Hook、异步弹窗、SKU 焦点、分类查询/缓存、代理下拉分页、查询重试、问题单赔偿/扣款联动均包含在全量三连中稳定通过。
3. Biome：`./node_modules/.bin/biome check <本批次 150 个修改/新增文件>`；Checked 150 files，0 diagnostics，退出码 0（此前 `--write` 只作用于这 150 个明确文件，未格式化无关文件）。
4. 隔离 TypeScript：隔离副本 `./node_modules/.bin/tsc -p tsconfig.isolated.json --pretty false`；332 个允许生产源文件入口受检（严格模式、无 `any`/`@ts-ignore` 新增），退出码 0，无错误。隔离副本未复制 `vault-web/`、`system-manage/`、`.umi`、生成服务代码；仅用本地 Umi 类型 shim，不解析受保护路径。
5. antd 专项：对 104 个本批次修改/新增生产文件逐个执行 `./node_modules/.bin/antd lint <file> --format json`；104 文件退出码 0、`summary.total=0`、无 deprecation/a11y/usage/performance 发现。修改前执行 `npx antd info Alert/Spin/Empty/Pagination/Button/Input/Tag` 核对当前安装版本 API（Alert 使用 v6 `title`、Pagination `onChange(page,pageSize)`、`showSizeChanger`/`simple.readOnly` 等）。
6. 依赖检查：同一白名单解析脚本 `/tmp/erp-batch3-deps.mjs`（仅枚举明确允许目录和文件，不探测/读取保护目录，目标不存在于白名单即跳过）基线/最终结果；运行时循环 0→0，公共层反向依赖 0→0，兼容旧入口可解析。
7. 测试忽略：46 个新增/修改测试文件执行 `git check-ignore -v <path>` 全部命中 `.gitignore` 的 `*.test.*` 规则；`git status --short -- <测试文件白名单>` 空输出，测试未纳入 Git。
8. Git 差异：仅对允许白名单路径执行 `git status --short -- <白名单目录>`/差异统计；未执行全仓 Git 状态/差异扫描。

未执行检查及原因：

- 真实浏览器视觉/E2E：未在允许范围建立安全的真实浏览器入口（完整应用启动/构建会涉及受保护页面路由和配置边界），未执行；不能以 happy-dom/单测代替视觉验收。
- 完整 Umi 隔离生产构建：完整 Umi 构建需要项目全部配置与路由/生成物，可能间接进入受保护页面目录或生成引用；按保护要求未执行。
- 真实后端 HTTP 联调、真实付款/退款/过账/冲正写入：禁止执行，全部用 Mock 服务/可控 Promise 验证。
- 真实浏览器原生 beforeunload 交互：仅验证监听器注册、事件 defaultPrevented、移除与 busy/cleanup；未做真实浏览器关闭提示验证。

## 第十一章：过度重构复查

- 有收益的抽象：`GridTable/QueryStatus/Field/Panel/Paginator` 均有跨模块真实复用，职责为纯展示/基础交互；`errorMessage/dateText/money/normalizeDecimal/sameId/cleanInput/splitRowActions/paginationItemRender` 均为稳定输入输出纯函数/小型配置；WorkspacePage 样式汇总的是既有通用布局 token 样式而非万能样式文件。
- 保留在业务模块：`Fact` 在财务发放/佣金详情与销售订单详情各有不同 props/布局且无跨模块共享导出，未机械抽成公共组件；`Search/useSearch` 仅销售内部使用，保留销售私有；`ActionCell` 的可见操作、危险态、权限与确认留采购域；`useDirtyClose` 的财务文案与关闭语义保留财务领域；财务 BigInt/cny/cny6/缓存范围、销售订单状态/路径、商品分类转换、报价分页配置均保留领域归属。
- 复用原生能力：保持 antd `Pagination` 原生 `showSizeChanger=false`、`simple.readOnly`、`itemRender`、Alert/Spin/Empty/Input/Tag；未替换为 ProTable 万能配置或新建分页组件框架。
- 无价值候选：没有把 `Fact`、Section 或销售订单操作菜单升格为公共组件；没有把所有业务工具塞入 `src/utils.ts`；没有新建全局 `styles.ts` 或 `common/shared/core/base/foundation`。
- 清理的中间包装：销售 UI 删除本地重复组件/工具定义；销售样式删除通用 CSS 副本并用 hooks 组合；商品/财务纯工具旧定义改为重导出；移除迁移引起未使用导入（如财务 shared 的 cleanInput 导入、采购测试未使用 within 导入）。
- 状态/请求/依赖复查：没有新增全局状态、React Query、请求、缓存失效、useState/useEffect、useMemo/useCallback/React.memo、any、@ts-ignore 或类型断言；新公共纯函数不依赖页面组件，公共展示组件不承载业务服务，通用 Hook 不依赖业务国际化，公共样式不依赖业务页面。
- 新增无实际调用方公共组件：0；16 个新增生产文件均有真实调用方或测试直接覆盖。

## 第十二章：遗留问题及第四批建议

本批次不提前实施第四批大型页面拆分；以下为后续候选与风险：

- 仍较大/职责集中文件：财务付款管理、问题单、销售订单、采购订单页面仍为大型业务页面；`finance-manager/shared.tsx`（363 行）仍承载财务领域常量、金额、幂等、展示与弹窗能力，虽为明确财务域但可按展示/精度/提交工具继续只读拆分，且必须保留金额精度与幂等测试。
- `useDirtyClose` 仍位于财务模块并被采购/销售调用；当前保持财务文案与既有行为兼容，后续若第四批需要统一离开确认，应先明确三语言业务文案差异与弹窗交互回归再迁移，不能直接换公共文案。
- 财务→销售订单/问题单展示、采购→销售订单状态/路径为合理领域依赖，但跨业务展示组件较大；后续可评估销售订单领域只读查询/标签入口，不改变订单状态机。
- 第二批新增的发放、问题单、结算领域组件已合理留在领域，后续应继续保持；优先为大型页面补充真实浏览器/键盘/窄屏回归，而不是继续提升业务组件到全局。
- 真实浏览器视觉、深色主题、容器查询/横向滚动、浮层/遮罩真实行为、三语言长文案换行是当前最大验收风险；第四批前应建立隔离真实渲染入口（不复制受保护目录）执行截图/尺寸/computed style/键盘回归。
- 默认高并发 Vitest 在全量测试中曾出现历史时序超时风险（前批报告记录）；本批最终采用 `--maxWorkers=2` 三连稳定通过，建议 CI 固定资源/并发或在后续单独治理既有测试时序脆弱点，不得通过跳过用例掩盖。
- 复杂页面（付款未知结果、问题单赔偿/扣款、销售订单完结/修订、财务账户期初/对账）如需拆分，必须保留原有状态机、幂等标识、权限码、金额精度与失败输入保留行为，并优先补业务链路测试。

## 第十三章：目录保护及操作边界

- 实际允许白名单：`src/pages/finance-manager/`、`src/pages/sales-manager/`、`src/pages/purchase-manager/`、`src/pages/product-manager/`、`src/pages/team-manager/`、`src/pages/website-config/`、`src/components/`、`src/hooks/`、`src/utils/`、`src/models/`、`src/locales/`、`src/services/` 中明确手写业务服务与 `httpClient`、必要的 `src/` 根入口/类型文件、`config/routes.ts`（测试依赖）、测试文件及本地忽略测试报告、最终报告文件。所有搜索、枚举、依赖分析、测试、Biome、tsc、antd lint、Git 检查均只作用于上述明确白名单或仓库外隔离副本。
- 是否发生越界读取：**未发生**。未扫描、搜索、读取、修改、复制、格式化、删除、移动、重命名 `vault-web/` 或 `src/pages/system-manage/`；隔离副本创建时按明确目录逐个 rsync，未复制上述目录；最终检查确认隔离副本中受保护目录/生成服务目录数量 0（此前阶段性输出也显示 `system-manage`/`ant-design-pro` 命中 0）。
- 是否发生间接类型检查越界：**未发生**。隔离 `tsc` 的 `tsconfig.isolated.json` 使用白名单 `files` 列表和无受保护路径的本地 `type-shims/umi.d.ts`；未生成 `.umi`，未通过路径别名解析到受保护目录。
- 后端 Java：未修改。
- 设计文档目录（按项目规范只读）：未修改（本报告仅写入项目内允许的 `docs/roadmap/`；前五阶段与第一批/第二批报告未修改）。
- 自动生成代码：未编辑 `src/services/ant-design-pro/`，未手改 `.umi`，未执行 `npm run openapi`/`npm run simple`。
- 依赖与业务：未升级依赖、未新增依赖、未修改接口契约、权限码、财务金额/精度/付款幂等/订单状态流转；未执行真实付款/退款/过账/冲正或生产数据写入。
- Git：未执行 git reset/clean、未提交、未推送；保留工作区原有用户/前批修改，仅修改白名单触及文件；新增/修改测试文件及测试结果全部本地忽略。
- 测试忽略：46 个触及测试文件全部命中 `.gitignore` 忽略规则，未强制加入 Git。

## 第十四章：最终验收结论

**选择：2. 部分通过，存在明确未完成验证内容。**

已通过的证据：

- 公共能力实际归位：5 个跨模块 UI 组件、2 个 Hook（1 个真实解耦 + 1 个领域独立入口）、9 个公共方法、25 个样式键；旧业务入口只保留最小重导出或同定义组合，未保留第二份业务实现/重复 CSS。
- 目标调用方已迁移：74 个生产文件去重迁移；销售公共 UI/样式跨模块导入 0；商品共享模块跨模块导入 0；财务/采购/团队不再为通用基础能力依赖销售 UI/样式；商品分类由明确领域入口提供，销售/采购使用合理领域依赖。
- 原有 API 兼容：旧销售 UI/样式、商品共享、商品 utils、财务共享兼容出口保留；旧 Hook 签名/返回值/清理行为保持且修复 cleanup 幂等；原有国际化业务键未删除；财务精度/幂等/权限/订单流程未改。
- 回归与静态证据：基线 649/649、最终 689/689，连续 3 次全通过；新增 40 用例覆盖公共实现/调用方/兼容层；Biome 150 文件 0 诊断；隔离严格 tsc 0 错误；104 生产文件 antd lint 0 发现；46 测试文件全部忽略；运行时循环 0、公共层反向依赖 0。

明确未完成/未验证内容（因此不宣称“全部通过”）：

1. 真实浏览器视觉回归（桌面/窄屏、浅色/深色、简中/繁中/英文长文案、空/错状态、表格滚动、表单/弹窗/浮层、键盘）未执行；已用组件/语义/Mock 测试和 CSS 定义逐键核对作替代，剩余真实布局/主题/响应式/打印风险需后续真实渲染入口验收。
2. 完整 Umi 隔离生产构建未执行；本次仅执行允许范围隔离 TypeScript、Biome、antd lint 与 Vitest。
3. 真实后端 HTTP、真实浏览器原生 beforeunload 行为、真实付款/退款/过账/冲正写入按禁止项或安全边界未执行；财务写入均 Mock，未记录任何真实账号/域名/密钥/带用户名路径。
4. `useDirtyClose` 仍保留财务领域入口供采购/销售消费；这是按既有文案与行为兼容的合理保留，但若后续要求完全通用化，需作为独立小任务处理。

在上述证据基础上，本批次允许范围内的架构解耦目标、原有正确业务行为自动化回归、兼容性保护和代码质量检查均通过；由于真实浏览器视觉与完整隔离构建未覆盖，最终结论按实际证据记为“部分通过，存在明确未完成验证内容”。
