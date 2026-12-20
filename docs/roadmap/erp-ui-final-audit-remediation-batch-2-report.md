# Mini ERP 前端架构优化独立终审整改 · 第二批实施报告

> 实施日期：2026-12-20。本报告全部数据均来自当前允许范围代码、仓库外隔离副本的实际执行结果及修改前后快照对比。测试使用匿名模拟服务和模拟登录权限，未连接真实后端、未执行真实付款、退款、过账、删除生产数据等业务操作。生产代码只统计 `src` 下非测试 `.ts/.tsx`（含类型声明、语言资源、手写服务和入口；测试单列），不将历史审计的全仓数字直接当作本批实时结果。

## 第一章：总体实施结论

- 计划任务数量：16（T00～T15）。
- 实际完成：11（T00、T01、T02、T03、T04、T05、T06、T07、T09、T12、T13）。
- 部分完成：2（T14 完成允许范围全部自动化回归，但未执行真实浏览器业务交互和真实后端联调；T15 完成允许范围 TypeScript、Biome、antd lint、Umi/Utoopack 隔离构建和依赖审计，但未执行会拉入受保护路由的完整主应用生产构建）。
- 经评估无需修改：3（T08 采购跨模块依赖、T10 公共能力价值复核、T11 额外原生组件迁移）。T09 已实际使用 ModalForm 原生提交 loading 能力，T11 未再强制增加迁移数量。
- 生产代码变化：修改 30 个生产文件、新增 2 个生产文件（`src/hooks/useDirtyClose.ts`、`src/pages/finance-manager/payment-order/components/PaymentOrderParts.tsx`）；合计新增 410 行、删除 439 行、**净减少 29 行**。新增文件、Hook、样式和调用方改造均已计入。
- 五大业务模块：生产文件 197 → 198（新增 1 个付款管理模块内组件），生产代码 57,455 → 57,382，**净减少 73 行**。
- 重复代码：连续 ≥15 行跨文件重复片段 49 → 41（**净减少 8 组**），最长片段 29 → 26 行；基于 Babel AST 的函数结构相似组 1 → 1（不将文本搬移误报为业务重复消除）。
- 冗余请求：默认进入付款管理且不切换页签时，模拟服务层调用 42 → 12，**减少 30 次**；其中工资来源详情 15 → 0、佣金来源详情 15 → 0。该数字为服务层 Mock 调用次数，不是实际 HTTP 请求数。
- 过度重构纠正：完成付款管理权限/配置传递精简、付款筛选与行操作复用、销售完结修订字段绑定复用、3 个下划线无用变量清理、未使用导入清理、财务关闭保护 Hook 归位、ModalForm 手动 loading 去除。未撤销有效业务抽象，未进行全仓回滚或 Git 恢复。
- 原生能力：未新增 ProTable/ModalForm 组件迁移；T09 将 2 处 ModalForm 封装的提交 loading 交回 ProComponents BaseForm 原生能力，保留字段禁用、关闭保护、失败保留输入和旧请求隔离；共 55 个相关测试通过。未为统计数量强改复杂业务组件。
- 最终结论：**允许白名单隔离范围内通过，取得真实生产代码精简、重复代码减少和默认页签请求减少；不能视为完整主应用生产构建、真实浏览器验收或生产上线通过。** 第一批遗留的历史越界核实、完整构建、真实浏览器验收、报价整单页面测试缺口等仍列在第十五章。

## 第二章：第一批成果复核

- 第一批报告：`docs/roadmap/erp-ui-final-audit-remediation-batch-1-report.md` 存在，本批重新读取。`docs/roadmap/erp-ui-remediation-batch-5-report.md`、`docs/roadmap/erp-ui-remediation-final-acceptance.md` 仍不存在，未伪造或补写。本报告不覆盖任何历史报告。
- 第一批实际代码：`src/handler/applicationHandler.ts` 已移除 `node:querystring`，使用 `URLSearchParams`；`requestErrorConfig.ts`、报价列表/模板/共享选择器、商品列表等第一批修改均在当前代码中。本批未回退这些实现。
- 登录构建兼容：在仓库外隔离目录用 Umi v4.6.75 / Utoopack v1.4.23 对包含真实 `applicationHandler.ts`、`requestErrorConfig.ts`、`app.tsx`、`global.tsx` 及本批新增/修改公共模块的最小入口执行生产构建，退出码 0，`utoo pack v1.4.23 built in 2528ms`，输出 6 个文件。该入口仅验证登录处理器和公共依赖打包，不是完整主应用构建。
- 登录回归：`applicationHandler.test.ts` 13 例、`requestErrorConfig.test.ts` 10 例、登录页 4 例全部通过，覆盖失效清理、登录页/已有 redirect 防重复、上下文路径、中文/空格/已编码查询参数解析和 401 退出。
- 报价末页删除和搜索请求：报价列表 34 例、报价模板 13 例、报价详情 2 例、共享 `SkuPicker`/`TemplateChooser` 用例全部通过；末页唯一记录回退、失败重试、取消、无权限、5 次旧关键词请求降为 4 次等第一批断言保留并通过。
- 本批修改前测试基线：119 个测试文件 / 760 个用例，全部通过，0 失败、0 跳过、0 todo。与第一批报告的 120 文件 / 762 用例相差 1 个语言相关测试文件/2 用例；本批通过显式导入图和允许目录建立白名单时未包含该额外语言测试文件，未删除任何当前允许范围测试。最终为 120 文件 / 767 用例。
- 尚未解决的第一批问题：历史全仓 Biome 写入影响无法核实；第一批记录的 `src/pages/` 根目录内容搜索过宽事件仍在；完整主应用构建、真实浏览器业务验收、报价新增/编辑/复制整单页面级测试缺口、测试代码既有类型债务和历史未跟踪生产文件交付风险未被本批掩盖。

## 第三章：目录保护和安全执行

- 文件白名单策略：只在仓库外临时目录建立 Node.js 清单工具，根目录严格限定为业务目录数组（finance/sales/purchase/product/team/website-config/user-login、components、hooks、utils、models、handler）和允许的工程/历史文档文件；通过显式相对导入解析补充手写 services、locales、类型和测试。禁止绝对路径、`..`、反斜杠、受保护路径段和符号链接；所有文件清单在交给 Vitest、TypeScript、Biome、antd lint 前经 `check-paths` 规范化和 `lstat` 校验。
- 白名单规模：修改前快照 537 个文件（生产 TS/TSX 347、测试文件 119，另有配置/文档/资源）；本批新增 2 个生产文件和 1 个测试文件后为 540 个，再新增本实施报告。所有新增测试文件仍由 `.gitignore` 本地忽略规则管理，未执行 Git 暂存或提交。
- 空参数保护自测：在仓库外虚拟目录测试了合法文件、空清单、`../` 穿越、虚拟 `vault-web`/`system-manage` 路径段、符号链接、不存在文件六类情况；仅合法文件退出码 0，其余全部非 0；空清单时下游命令未执行。虚拟目录仅为 `/tmp` 下临时测试夹具，不是实际项目受保护目录。
- 实际读取范围：允许配置与历史文档、上述允许业务目录、由显式导入图解析出的手写服务/语言/类型文件和对应测试；没有读取 `vault-web/` 或 `src/pages/system-manage/` 内部内容。`config/routes.ts` 属于允许文件，仅用于了解路由边界，未访问其中指向的受保护组件。
- 实际修改范围：32 个生产文件（30 修改 + 2 新增）、4 个测试文件（3 修改 + 1 新增）、本报告。修改文件与差异清单见第十二章；未修改 `package.json`、`package-lock.json`、依赖、后端、设计文档、`src/services/ant-design-pro/`、`.umi`、权限码、接口契约、原有业务路由或认证协议。
- 命令安全：未在原始项目运行无路径限制的测试/类型/lint/build/格式化命令，未运行 `npm run biome`、`biome --write`、`--unsafe`、`git reset/clean/checkout/restore/add/stash/commit/push` 等禁止命令；所有静态检查、测试、构建在仓库外隔离目录执行。未发生本批新的越界访问事件。
- 隔离环境：仓库外副本只包含白名单文件和必要的 `node_modules` 依赖副本（相同已安装版本；构建阶段为绕过 Utoopack 对外部符号链接的限制使用硬链接依赖副本），不含 `.git`、`.umi`、自动生成服务和真实环境变量；测试使用 `passWithNoTests: false`；为框架运行时提供的最小 `@umijs/max`/`@@/plugin-request/request` 适配声明仅位于隔离目录，不写入生产项目。
- 历史风险：历史全仓 Biome 事件与第一批过宽搜索事件仍无法在本次授权边界内确认影响，不标记为已解决。本批未通过任何方式重新访问受保护目录。

## 第四章：代码精简总体统计

统计口径：生产代码为 `src` 非测试 `.ts/.tsx`；五大模块为 finance/sales/purchase/product/team；公共组件为 `src/components/`，Hooks 为 `src/hooks/`，工具为 `src/utils/`；测试代码单列。

| 指标 | 本批修改前 | 本批修改后 | 净变化 |
| --- | ---: | ---: | ---: |
| 生产 TS/TSX 文件 | 347 | 349 | +2 |
| 生产代码总行数 | 82,625 | 82,596 | -29 |
| 五大模块生产文件 | 197 | 198 | +1 |
| 五大模块生产代码 | 57,455 | 57,382 | -73 |
| 公共组件代码（30 文件） | 3,542 | 3,542 | 0 |
| 公共 Hooks 代码（1→2 文件） | 66 | 110 | +44 |
| 公共工具代码（11 文件） | 201 | 201 | 0 |
| 跨文件连续重复片段（≥15 行） | 49 | 41 | -8 |
| 最长重复片段 | 29 | 26 | -3 |
| 生产修改文件数 | — | 30 修改 + 2 新增 | — |
| 生产新增/删除行数 | — | +410 / -439 | -29 |
| 测试文件 | 119 | 120 | +1 |
| 测试用例 | 760 | 767 | +7 |

直接 JSX/Hook 调用位置（五大模块，正则直接调用口径；与历史审计部分数字口径不同，不混用）：

| 指标 | 修改前 | 修改后 |
| --- | ---: | ---: |
| ProTable | 5 | 5 |
| ModalForm | 2 | 2 |
| GridTable | 58 | 58 |
| Modal | 71 | 71 |
| Field | 132 | 132 |
| Fact | 93 | 93 |
| Paginator | 28 | 28 |
| QueryStatus | 78 | 78 |
| useState | 341 | 341 |
| useEffect | 47 | 47 |
| useQuery | 145 | 145 |
| useMutation | 42 | 42 |

- 历史累计口径说明：本批允许范围包含语言文件和部分手写服务/类型，且排除受保护页面，因此生产总行数与独立终审的全仓口径不可直接相减。五大模块 197 文件/57,455 行与本批开始前终审的 197 文件/57,411 行相差 +44 行，可由第一批已记录的生产修改解释；本批在该同口径上再减少 73 行。
- 新增生产文件全部纳入统计：2 个文件共 168 行（`useDirtyClose.ts` 44 行、`PaymentOrderParts.tsx` 124 行）；新增测试文件 1 个 148 行单独统计。

## 第五章：逐项整改实施记录（T00～T15）

### T00 建立安全基线并验证第一批整改成果

- 状态：已完成。
- 实际修改：无生产代码；建立仓库外快照、白名单清单/校验工具、隔离 Vitest/TypeScript/Umi 构建环境，记录 537 文件基线、119 测试文件/760 用例基线；记录修改文件差异。
- 功能验证：第一批登录处理器/请求配置/登录页 27 例通过；报价删除/搜索/模板/选择器回归通过；当前全量 119 文件/760 用例通过。Utoopack 最小生产入口构建成功。
- 代码变化：0。收益：获得可重复的前后快照、请求/重复/依赖统计和隔离验证证据。

### T01 优化付款管理默认页签冗余请求

- 状态：已完成。
- 原始问题：父页面始终挂载工资和佣金 `useQueries`，且 `enabled` 只看来源权限和 sourceId；默认打开 ALL 页时先取隐藏页列表再对 15+15 个来源逐个查询详情，模拟服务调用 42 次。
- 实际修改：`payment-order/index.tsx` 引入以初始页签初始化的 `visitedTabs` ref，仅在首次访问工资/佣金页签后启用来源详情查询；工资和佣金仍使用原有 React Query queryKey/缓存；新增 `uniqueSources` 在构造 `useQueries` 前按字符串 sourceId 去重并保留首次出现的原始 ID/键，空 sourceId 不建查询；付款执行/幂等/金额/权限逻辑未改。
- 验证：新增默认请求用例断言普通付款列表 5 次、统计 5 次、采购列表/统计各 1 次、工资/佣金详情各 0 次；进入工资后工资详情 15 次且佣金 0 次；进入佣金后佣金 15 次且工资仍 15 次；再回工资页复用缓存仍 15 次；新增空 ID/重复来源 ID 用例（详情请求 1 次且无重复 Query 警告）；新增来源详情失败用例（行仍可用、来源链接仍展示）；权限用例覆盖仅工资、仅佣金、两者均无、无执行权限和角色切换。相关 8 个付款测试文件/28 例通过。
- 代码变化：`index.tsx` 由 586 行变 584 行（净 -2，含 T02/T05）；默认服务调用 42 → 12。收益：减少 30 次模拟服务调用且不改变统计角标、页签列表和权限。

### T02 精简付款管理重复权限及组件参数传递

- 状态：已完成。
- 实际检查：`canReadSource` 与 `permissions.canReadPayrollSource/canReadCommissionSource` 语义重复；父组件重复构建两份 Personnel 权限对象并在两个页签重复调用 `hasPermission`；`canGoPayroll/canGoAgentPayout` 与来源权限、执行权限是不同授权，不能合并。`PaymentOrderTable` 的 `canReimbQuery/canPurchaseQuery/canPayableQuery/canProblemQuery/canOrderQuery` 仍被具体列表链接和操作使用，保留。
- 实际修改：删除 `PersonnelPaymentsTab` 的独立 `canReadSource` prop，由 `tabKey` 在当前页签具体来源权限中推导；父组件提升 `canGoPayroll/canGoAgentPayout` 计算，构建一次 `paymentTablePermissions` 与一次 `personnelPermissions` 供两个相邻页签复用；未使用 `useFinanceText` 导入一并清理。
- 验证：权限回归 9 个付款页用例及新权限矩阵用例通过，包括仅工资/仅佣金/两者均无、有列表无来源权限、有来源无执行权限、禁用状态、角色切换不残留旧权限；未增加服务请求。`canExecutePay`、记录状态禁用、来源链接和二次确认/幂等入口保持原逻辑。
- 代码变化：Personnel props 顶层减少 1 项（原 13 项变 12 项）；父级每渲染内联权限对象 4 个降为 2 个共享对象；净行数并入付款组统计。收益：减少重复权限字段和对象构造，权限语义不合并、不放宽。

### T03 合并付款管理重复筛选及操作展示

- 状态：已完成。
- 原始问题：`PaymentOrderTable`、`PersonnelPaymentsTab`、`CompensationTab` 重复状态筛选 options、查询/重置按钮及详情/核对未知/执行支付行操作；旧行操作分别约 45 行，状态筛选约 14～20 行。
- 实际修改：新增模块内 `PaymentOrderParts.tsx`（124 行），提供 `PaymentStatusSelect`、`PaymentFilterButtons`、`PaymentOrderActions`。保留业务差异：`PaymentOrderActions` 用 `requirePositiveRemaining` 保持汇总/赔付对剩余金额>0 的判断差异，用 `resolveDanger` 保持赔付“核对原结果”危险样式差异，用 `blockedFallback` 保持“采购变更暂停/赔付暂停提示”文案差异；权限、不可执行、未知交易、已付/作废状态判断原样保留。筛选状态和请求控制仍由调用方持有。
- 验证：付款 8 文件/28 例通过；新增 `PaymentOrderParts.test.tsx` 2 例覆盖剩余金额为 0、不可执行禁用、已付隐藏、未知交易危险按钮、详情跳转参数、筛选状态选择和查询/重置回调。全部原有付款筛选、重置、分页、来源权限、禁用提示与危险操作测试通过。
- 代码变化：原三组件 1,067 行 → 现三组件 921 行 + 新共享部分 124 行 = 1,045 行，**净减少 22 行**。收益：消除 3 个付款页签的状态筛选/按钮/行操作重复实现，没有新增通用配置框架或状态。

### T04 合并销售订单完结和修订重复区域

- 状态：已完成。
- 原始问题：完结/修订弹窗在 `SettlementFields` 调用处约 29 行契约/回调绑定重复，另有 17 行 `SettlementAccountStatus`/字段开头重复；两套提交、版本、金额精度、草稿、权限和未知结果状态机各自独立。
- 实际修改：`completionShared.tsx` 将 `SettlementFields` 的参数由 16 个单项值/回调收敛为 `orderCurrency`、`values: SettlementFieldValues`、`onChange(patch)`、`accounts`、`accountsPending`、`disabled`；完结/修订各维护一个 `changeSettlementFields` 处理各自状态（修订保留 `accountId` 变更时清除 `accountUnavailable`），仍保留各自 `invalidatePreview`、错误清理和禁用条件。未合并完结/修订提交函数、状态机或业务规则。
- 验证：完结/修订测试 25 例通过，覆盖零/负/精度/未来时间、版本冲突、旧请求迟到、失败保留输入、重复提交、未知结果、已过账锁定、手动成本、关闭确认、载荷字段；全量回归也通过。修改前后测试均通过，不制造失败断言。
- 代码变化：`SalesOrderCompletionModal` -12、`SalesOrderRevisionModal` -10、`completionShared` +3，**净减少 19 行**；29 行重复块被消除，仍保留 19 行稳定公共组件调用参数相似（非可安全删除的业务重复）。

### T05 清理未使用变量、无效状态和冗余计算

- 状态：已完成。
- 实际检查：确认 3 个终审候选仍存在且全文件仅定义未使用，均为纯读取表达式无副作用：`payment-order/index.tsx` 的 `_f = useFinanceText()`、`problem-order/detail/index.tsx` 的 `_currency = problem.orderCurrency ?? 'CNY'` 与 `_activeRevision = problem.confirmedRevision ?? problem.draftRevision`；删除因 T02/T06 不再使用的导入，保留所有实际 Hook/权限/样式/查询逻辑。
- 验证：相关付款、问题单详情、销售、财务、全量测试通过；TypeScript 严格检查（生产）和修改测试文件类型检查均通过；Biome 检查 36 个改动/新增文件 0 诊断。未用下划线机械删除任何有副作用 Hook。
- 代码变化：删除 3 个无用变量及 2 个失效导入相关语句；`problem-order/detail/index.tsx` 净 -2 行，其余并入付款/销售调整统计。收益：降低无效读取与变量维护噪声，无行为变化。

### T06 精简销售模块过重样式兼容入口

- 状态：已完成（低风险可证明范围；未做真实浏览器视觉验收）。
- 实际检查：销售生产文件仅使用 `useStyles()` 的 `styles` 字段，直接使用的公共键为 `field/error`（仅 6 个文件）和 Workspace/销售专属键；`GridTable`、`Paginator` 内部已各自调用自身样式 Hook；销售文件中没有直接使用 `tableScroll/table/editTable/pagination` 键；`quoteList/templatePager/templateActions` 三个历史别名在允许范围无调用方。
- 实际修改：`shared/style.ts` 移除 `useFieldStyles/useGridTableStyles/usePaginatorStyles` 的组合、展开和重复导出；`QuotationEditor`、`TemplateEditor`、`DiscountControl`、`shared/ui`、`SalesOrderPaymentModal`、`sales-order/SkuPicker` 6 个直接使用 `field/error` 的文件改为直接调用公共 `useFieldStyles`；保留 `useStyles` 导出及 3 个历史别名（因无法核实受保护区域/外部公开调用方是否依赖，按兼容性保留）。
- 验证：销售 35 文件/217 例全部通过；结构样式定义和主题 token 未改，未增加内联颜色或新的 createStyles；因未进行真实浏览器浅/深主题、窄屏、三语言视觉对照，仅确认样式规则归属和组件测试不变。
- 代码变化：`shared/style.ts` -12；6 个调用文件因新增导入/Hook 和最长行格式调整合计 +16，**生产净 +4 行**；普通 `useStyles` 调用不再额外初始化 Field/GridTable/Paginator 三个无关公共样式 Hook（实际渲染性能未单独计时）。收益：样式归属清晰、业务入口不再聚合无关样式；不将行数增加描述为精简收益。

### T07 纠正财务模块不合理跨模块依赖

- 状态：已完成（分类治理，保留合理的财务领域能力）。
- 分类结论：`finance/shared.tsx` 的 `cny/cny6/toCents/centsText/parseAmountResult/parseAmount/isUncertainError/isVersionConflict/nextSubmissionSafely/IdempotentSubmission/financeRoleAllowed/useFinanceText` 属于金额精度、提交不确定性和财务角色等领域能力，cny/toCents 还被销售/采购结算复用，但因涉及 CNY 精度/金额契约和后续变化来源，未为统计搬移到全局 utils；`refresh.ts` 是财务缓存刷新范围（含后续采购/问题单同步），保留财务领域；`VoucherUpload.tsx` 的凭证上传/转换属于财务凭证能力，保留；`cleanInput` 单一定位兼容重导出保留。
- 实际修改：将通用“未保存关闭确认”从 `finance-manager/dirtyClose.tsx` 归位到 `src/hooks/useDirtyClose.ts`，使用公共 `component` 语言的放弃修改确认文案并继续复用 `useUnsavedChanges`；财务原路径保留单行兼容重导出；采购/销售 12 个外部调用方直接改用公共 Hook。采购/销售/财务统一使用 `component` 通用确认文案（原财务专属“放弃未保存内容？”变为公共“放弃未保存的修改？”），功能语义不变但文案发生可见变化；已更新受影响的 `f2-flows` 断言并记录为剩余风险。
- 验证：采购、销售问题单弹窗、财务成本/账户/付款等受影响测试通过；全量 120/767 通过；`useDirtyClose` 公共 -> 公共 Hook/工具/语言，无公共组件反向依赖业务页面；`dirtyClose` 外部模块引用 12 → 0。
- 代码变化：新增公共 Hook +44、财务兼容文件 32 → 1（净 -31），12 个导入路径修改行数不变；**生产净 +13 行**。收益：消除 12 个跨模块运行时依赖，通用关闭保护归位公共层；保留必要的财务领域能力。

### T08 纠正采购模块不合理跨模块依赖

- 状态：经评估无需修改生产代码。
- 实际检查：`purchase-manager/shared/ui.tsx` 外部被 28 个文件引用（修改后含本批新增 `PaymentOrderParts` 为 29 个）；外部主要使用 `usePurchaseText`、付款执行状态标签、付款/核销/退款路径和阶段/类型文案键、`ActionCell/RowActionItem`、`VoucherPreviewTrigger/ChangeTimeline`。其中付款/核销标签和文案键依赖 `purchase` 语言包的现有业务契约，不能为降低数量简单搬移；`ActionCell` 已复用 antd Dropdown 和 `splitRowActions`，`ChangeTimeline` 已复用 antd Timeline，`VoucherPreviewTrigger` 复用真实 `Voucher` 预览和 antd Modal；无重复自研通用表格/空状态/提示实现。
- 收益评估：将 `ActionCell/VoucherPreviewTrigger` 移出采购会新增公共组件、语言键和兼容转发，且目标 3 个/9 个调用方仍依赖采购文案/凭证契约，不能取得明确净精简；保留采购/财务共享业务语义，不将通用外观误判为必须搬移的全局能力。
- 代码变化：本任务自身 0 行；本批新增 `PaymentOrderParts` 因复用财务付款标签/路径使采购 `shared/ui` 的文件级外部引用 28 → 29（+1），这是新增共享付款展示组件的业务引用而非新通用组件反向依赖，未通过搬移其他逻辑掩盖该变化。
- 保留规则：采购订单关联、应付/发票/供应商约束、采购权限、金额和付款业务规则继续归属采购；已验证采购 7 文件/34 例、销售/财务相关调用方测试通过。

### T09 复核商品和财务 ModalForm 封装

- 状态：已完成（精简原生能力使用，保持两套独立封装）。
- 实际检查：`ProductRecordModal`（520 宽、固定 grid）与 `FinanceRecordModalForm`（可传 width、可选 grid）都已有 open/modalProps/onFinish 提交保护；两套宽度/布局默认值、业务文案和入口不同，强行合并将引入宽度/grid/文案配置参数或 UniversalModalForm，不符合最小改动原则。查阅本地已安装 ProComponents `ModalForm`/`BaseForm` 实现，确认 `BaseForm` 在 `onFinish` 期间内部 loading 已能驱动提交按钮 loading 并拦截重复提交。
- 实际修改：两个封装删除 `submitter.submitButtonProps.loading = saving` 的手动重复 loading，仅保留 `disabled: saving`、重置禁用、关闭/遮罩/Esc 保护、`onFinish` 失败返回 false、`destroyOnHidden`、表单初值和 `onOpenChange` 关闭同步；不合并两套封装。
- 验证：商品分类/单位、财务成本项/收款账户 4 文件/55 例全部通过（含保存期间禁用/关闭、双击只写一次、失败保留输入、旧请求不关闭新会话、权限、初始值和缓存刷新）；全量通过。
- 代码变化：`product-manager/shared.tsx` -1 行、`finance-manager/shared.tsx` 净 0，**净减少 1 行**。收益：减少 2 处原生已提供的提交 loading 重复状态；未改变业务交互差异。

### T10 复核公共组件、Hook 和工具方法实际价值

- 状态：经评估无需修改（未删除/内联任何公共导出）。
- 实际检查：见第九章分类清单；公共组件 `WorkspacePage/Field/GridTable/Paginator/Panel/QueryStatus` 在允许范围大量直接使用；`src/components/index.ts` 及布局/装饰/Icons/ReactBits 等公共入口存在 0 或 1 个允许范围直接导入，但属于公共/脚手架导出，受保护区域和未允许调用方不可扫描，无法证明可安全删除。
- 新增 `useDirtyClose`：有采购/销售 12 个直接外部调用方及财务兼容路径，承担真实未保存关闭保护，保留；`useProductCategories` 被两个 SKU 选择器复用并保留商品共享重导出；`useCompanyAccountOptions` 被财务/销售多个页面使用；`useUnsavedChanges` 继续作为公共基础 Hook；`chinaDivision.ts`、`format.ts` 等无允许范围调用方的工具保留为兼容公共 API，未误删。
- 代码变化：本任务自身 0；`useDirtyClose` 归入 T07 统计。收益：确认现有抽象价值与兼容边界，避免继续以删除公共入口制造虚假精简。

### T11 低风险 Ant Design Pro 原生能力替代

- 状态：经评估无额外迁移，保留自定义能力。
- 评估：`Paginator` 已是对 antd Pagination 的薄封装并统一 15 条/简版/可访问标签行为；`QueryStatus` 统一加载/错误/重试/业务权限语义，直接换 Spin/Result 会增加调用方适配；`Fact` 已在历史阶段评估 Descriptions 无净收益；`GridTable`/复杂 Modal/付款执行/销售完结修订/采购多行编辑/问题单流转属于高风险或包含定制行编辑/焦点/精度要求，不强制迁移。T09 已完成 2 处 ModalForm 原生 loading 复用，属于本批实际原生能力精简；本任务不再制造迁移数量。
- 代码变化：0（T09 的 -1 已计入）。收益：避免无收益的大范围替换和交互回归风险。

### T12 剩余重复代码定向治理

- 状态：已完成（基于两种方法复测并保留合理重复）。
- 修改前：文本规范化跨文件连续 ≥15 行重复 49 组，最长 29 行；Babel AST 函数结构（≥60 节点、≥8 非空行、跨文件）1 组。
- 修改后：41 组，最长 26 行；AST 1 组（`cost-item` 与 `payment-account` 的 17 行权限/回调包装近似实现，属两个独立管理页的可变业务边界，不强行合并）。
- 消除：T03 付款状态筛选/按钮/行操作相关 7 组、T04 完结/修订 29 行和 17 行相关绑定重复；文本比较 10 个旧块消失、2 个新块因共享组件调用位置变化出现，净 -8 组。保留：问题单表单/确认弹窗（26/22 行）、代理发放/销售薪资统计操作（24/22 行）、采购发票/收货上传（20 行）、期初/对账字段（20 行）等跨页面相同业务片段因流程状态机和回归成本高暂未合并，列入第十五章；不是交付“重复为零”。
- 代码收益：付款组净 -22 行、销售完结修订组净 -19 行、其它任务见对应章节；测试和报告不混算。无新增生产依赖或扫描框架。

### T13 四大复杂业务页面过度拆分复核

- 状态：已完成复核并优化付款页局部结构。
- 付款管理：保留 `index.tsx`（584 行）状态/查询协调和 5 个子区域组件；`PaymentOrderParts` 为三页签真实共享的筛选/状态/行操作，新增文件有 3 个生产调用方（另加测试），支付组三组件+共享部分净 -22 行；未新增 Context/Reducer，未合并不同来源权限，未让子组件重复查询（来源查询仍只由父页面发起并按 `visitedTabs` 控制）。
- 问题单：`ProblemModals.tsx` 是 6 行转导出，被列表和详情 2 个允许文件直接使用；移除会迫使两处展开 6 个导入且不减少总行数，保留兼容导出；独立业务弹窗职责清晰，保留。
- 销售订单/采购订单：完结与修订独立提交/版本/草稿/权限保持；采购录入、核销、选择器、详情子组件保持独立职责，未为减少行数重新塞回主页面或做机械拆分；未发现本批可安全内联的纯 Props 转发层（付款 `canReadSource` 已删）。
- 代码变化：付款组总行数 586+422+373+272=1,653 → 584+372+323+226+124=1,629，净 -24 行（含 T05 `_f` 清理/T01 去重）；其余复杂页面无生产修改。

### T14 全面回归允许范围业务功能

- 状态：部分完成（自动化回归完成；真实浏览器/真实后端未执行）。
- 实际执行：隔离全量 120 测试文件 / 767 用例全部通过，0 失败、0 跳过、0 todo；关键 13 文件（登录处理 2、报价列表/详情/模板、商品列表、成本项、收款账户、付款页/新付款组件、销售完结/修订、采购 f2 流程）/185 用例连续 3 次独立执行全部通过。
- 覆盖：登录失效/redirect/Utoopack 构建；报价搜索防抖、翻页换词、删除末页回退/失败重试/权限；商品分类/单位/列表/SKU/保存禁用/重复提交/失败保留；团队分页/超过 50 条/权限；财务成本项/收款账户/公司账户/流水/付款六页签/来源权限/关闭保护/旧请求；销售订单完结修改/金额精度/版本/草稿；问题单/采购供应商及 f2 流程/官网图片上传工具等现有测试全部通过。未执行真实浏览器视觉、键盘屏幕阅读器、真实后端会话/支付链路，不将这些表述为已验证。

### T15 最终静态检查、构建和架构收益评估

- 状态：部分完成（允许范围静态/隔离构建完成；完整主应用构建和真实浏览器未完成）。
- 实际执行：349 个 `src` 生产文件 + 7 个配置 TS 文件 = 356 个白名单工程 TS/TSX（另 3 个隔离框架声明）严格 `tsc --noEmit` 0 错误；修改/新增 4 个测试文件在包含生产文件的严格 tsconfig 中 `tsc` 0 错误（不检查无关历史测试）；Biome 只读 `check` 36 个改动/新增文件 0 诊断、0 写入、无 `--unsafe`；`antd lint` 34 个改动/新增 TSX 文件 0 issues（deprecated/a11y/usage/performance/skipped 均 0）。
- 构建：Umi/Utoopack 隔离最小入口生产构建成功（真实 `applicationHandler`、`requestErrorConfig`、`app.tsx`、`global.tsx`、新 Hook、`PaymentOrderParts`、`SettlementFields`、`FinanceRecordModalForm`、`ProductRecordModal` 等进入依赖图），输出 6 文件；同时验证了额外 Webpack 隔离构建成功。最小入口使用隔离路由和空 Tailwind 占位，不是完整主应用生产构建。
- 依赖：允许范围生产图 347 文件/1,416 边 → 349 文件/1,425 边；既有循环依赖 1 组/2 文件（`problem-order/lossSources.ts` 与 `shared.tsx`）保持不变；新增循环 0；公共组件/Hook/工具反向依赖业务页面 0；本地模块解析未解析项 0；新增文件均有引用，无删除文件、无残留删除引用。
- 代码收益：见第四章和第十二章；测试代码变化（4 文件：+467/-3，净 +464，行数以最终差异为准）与生产代码分开统计。

## 第六章：付款管理请求优化

统计方式：Vitest 中 Mock 的付款/采购/薪资/代理发放服务函数调用次数；不是浏览器网络面板计数，也不是实际 HTTP 请求数。场景为完整财务权限、15 条不同工资来源和 15 条不同佣金来源记录、默认打开 ALL 页且不切换页签。

| 调用类型 | 修改前 | 修改后 | 减少次数 |
|---|---:|---:|---:|
| 普通付款列表 | 5 | 5 | 0 |
| 普通付款统计 | 5 | 5 | 0 |
| 采购付款列表 | 1 | 1 | 0 |
| 采购付款统计 | 1 | 1 | 0 |
| 工资来源详情 | 15 | 0 | 15 |
| 佣金来源详情 | 15 | 0 | 15 |
| 合计 | 42 | 12 | 30 |

- 保留 5 个付款列表/5 个统计和采购列表/统计的原因：统计角标仍由后端统计接口提供；列表请求保持原有预取/缓存行为，目标和实测已证明来源详情是默认页签的主要冗余来源，不进一步改变隐藏列表加载语义以减少行为风险。
- 页签切换：进入工资页签（PAYROLL）首次查询 15 个不同来源详情且另一来源为 0；进入 COMMISSION 首次查询 15 个且工资不重查；同一页再次进入复用 React Query 缓存，不再多查；从详情返回/刷新按原作用域恢复 activeTab；URL 初始页签为工资/佣金时 `visitedTabs` 以初始页签初始化，只加载该页签所需详情。
- 权限：仅工资来源权限、仅佣金来源权限、两者均无、角色从 FINANCE 切到 SALES、无查询权限均不产生越权来源详情；无来源权限时来源链接降级为文本；付款执行权限独立于来源读取权限。
- 异步/失败：旧来源请求迟到使用原 queryKey 缓存，不互相覆盖；来源详情失败时列表与来源链接仍可用，保留原 `retry: false` 和原错误降级（无新增独立重试按钮，原页面没有该入口；此项列为剩余验证风险）。付款执行/未知结果/幂等/状态刷新代码未改，相关原测试通过。

## 第七章：重复业务代码消除

| 原始位置 | 重复业务含义 | 原重复行数 | 最终实现 | 调用方 | 净减少 | 保留差异 | 测试 |
| --- | --- | ---: | --- | ---: | ---: | --- | --- |
| 付款表/人员页/赔付页的状态筛选、查询重置、行操作 | 付款筛选字段与详情/核对/执行支付操作 | 28/27/26/21/18 等 7 组 | `PaymentOrderParts.tsx` 中 3 个局部组件 | 3 个付款页签 | 22 行（三组件 1067→921+共享 124） | 汇总/赔付剩余金额校验、赔付危险按钮/提示、人员页禁用筛选字段 | 付款 8 文件/28 例，含新组件 2 例 |
| 销售完结/修订 `SettlementFields` 属性与回调绑定 | 结算金额/账户/时间/汇率/备注/凭证字段绑定 | 29 | `SettlementFields` 改为 values + 单一 patch 回调 | 2 个弹窗 | 19 行（含 `completionShared` +3） | 完结/修订草稿、计价、权限、提交版本、未知结果、`accountUnavailable` 清理 | 完结 10 例 + 修订 15 例 |
| 完结/修订账户状态与字段配置（部分） | 公共展示调用参数 | 17/19 | 复用 `SettlementAccountStatus`/`SettlementFields`，保留必要绑定 | 2 | 已包含在上行 | 禁用条件提交/锁定不同、修订账户异常提示额外逻辑 | 同上 |

保留的合理重复：问题单表单与确认弹窗、代理发放与销售薪资统计区、采购发票/收货/核销弹窗、公司账户期初/对账字段、销售完结/修订调用共享组件的必要参数行、独立管理页相似权限包装。它们具有不同状态机、路由或业务权限变化来源，本批不为重复数字合并。文本重复统计与 AST 结构统计口径、前后数字见 T12 和第四章。

## 第八章：过度重构纠正

- 已移除的多余传递：`PersonnelPaymentsTab` 的 `canReadSource` 顶层 prop（由具体来源权限+`tabKey` 推导）；父级 4 个重复权限对象构造降为 2 个共享对象；`PaymentOrderParts` 消除 3 个付款页签重复 JSX，新增局部文件有明确 3 个生产调用方且净减少 22 行。
- 已精简的包装层：销售 `shared/style.ts` 不再组合 Field/GridTable/Paginator 样式 Hook，6 个直接使用 `field/error` 的文件直接使用公共 Hook；财务 `dirtyClose.tsx` 仅保留单行兼容重导出；财务/商品 ModalForm 不再重复传手动 loading。
- 已清理的无用实现：`payment-order/index.tsx` 的 `_f` 及失效导入；`problem-order/detail/index.tsx` 的 `_currency`、`_activeRevision`；无用的 `useFinanceText` 导入。均确认无 Hook 副作用后删除。
- 保留的必要业务抽象：销售完结/修订各自独立状态机、付款执行/未知结果、销售/采购复杂编辑、问题单独立弹窗、`ProblemModals` 6 行兼容 barrel、`useStyles` 历史别名、财务 `useFinanceText/cny/toCents` 等领域函数、公共组件导出。无法核实受保护/外部调用方的接口不做删除。
- 无收益撤销：本批没有保留“新增代码多于收益”的试验性重构；T08/T10/T11 在评估后保持原实现，未为完成任务数量制造修改。

## 第九章：公共组件及 Hook 复核

| 名称/范围 | 分类 | 允许范围使用证据 | 结论 |
| --- | --- | --- | --- |
| `WorkspacePage` | 保留 | 44 个允许生产文件直接引用 | 保留统一页面骨架 |
| `Field`/`GridTable`/`Paginator`/`Panel`/`QueryStatus` | 保留 | 直接引用 28/37/21/18/31 个文件；五大模块 JSX 使用 132/58/28/19/78 | 保留统一语义和可访问/重试行为 |
| `RightContent` 相关、`Footer`、`LangDropdown`、`LineBrandOutlined` 等 | 保留（兼容/脚手架） | app/login/官网等通过 barrel 或直接使用；部分未在允许范围直接出现 | 不能确认受保护/未允许调用方，保留导出 |
| `ArticleListContent`/`AvatarList`/`ErrorBoundary`/`OfflineBanner`/`StandardFormRow`/`TagSelect`/`Icons`/`ReactBits` | 因兼容性保留 | 允许范围 0 或 1 个直接导入，部分属于公共脚手架/懒加载资源 | 不删除公共导出；未误判为无用 |
| `useUnsavedChanges` | 保留 | 13 个允许文件直接引用，公共 `history.block`/beforeunload/角色切换保护 | 保留 |
| `useDirtyClose`（本批新增） | 保留（公共通用关闭确认） | 12 个外部调用文件 + 财务兼容重导出；复用 `useUnsavedChanges` | 保留，归位公共 Hook |
| `useProductCategories` | 保留 | 2 个 SKU 选择器直接使用，商品共享兼容重导出 | 保留统一查询/权限键 |
| `useCompanyAccountOptions` | 保留 | 财务/销售多个页面使用 | 保留 |
| `src/utils/date/money/error/decimal/uuid/string/id/draftGuard/splitRowActions` | 保留 | 允许范围有真实调用 | 保留 |
| `src/utils/chinaDivision.ts`、`src/utils/format.ts` | 因兼容性暂缓 | 允许范围无直接调用方 | 公共路径可能被未允许/受保护调用方使用，保留 |
| `ProblemModals.tsx` | 因兼容性保留 | 列表和详情 2 个允许文件使用 | 6 行导出一致，不删除 |

本批无公共组件/Hook/工具文件被删除或内联；唯一新增公共 Hook `useDirtyClose` 的收益与兼容性见 T07。

## 第十章：Ant Design Pro 原生能力使用

- 已完成：T09 删除商品/财务 ModalForm 封装中重复的 `submitButtonProps.loading = saving`，由 ProComponents `BaseForm` 对 `onFinish` Promise 的原生 loading 状态和重复提交拦截承担；保留 `disabled={saving}`、关闭/遮罩/Esc 禁用、reset 禁用、失败返回 false、`destroyOnHidden` 和旧请求隔离。相关 4 文件/55 例通过。
- 复用现有原生实现：付款新共享组件直接组合 antd `Select/Button/Tooltip` 和现有 `PaymentStatusSelect/PaymentFilterButtons/PaymentOrderActions` 业务边界；采购 `ActionCell` 继续使用 antd `Dropdown`，`ChangeTimeline` 使用 antd `Timeline`，`VoucherPreviewTrigger` 使用 antd Modal/现有 Voucher；`Paginator` 继续包装 antd Pagination；未新增一套自有分页/弹窗引擎。
- 保留自定义：`QueryStatus`（统一加载/错误/权限/重试）、`Fact`/明细表（金额六位/币种/密度/打印行编辑）、`GridTable`（业务列与行编辑）、复杂付款/销售/采购/问题单弹窗（状态机/幂等/版本/草稿）。未为提升 ProTable/ModalForm 数量强改高风险流程。
- 迁移收益与回归：实际生产净变化 -1 行（仅 T09），但没有引入新原生能力重复封装，且 55 个相关测试和全量回归通过；不将原生组件使用数量本身当作唯一收益。

## 第十一章：跨模块依赖治理

以下为“其他模块直接导入该文件的允许范围生产文件数”，不含定义模块内部自引用；测试和语言打包不计入模块文件数。

| 目标文件/能力 | 修改前 | 修改后 | 处理结论 |
| --- | ---: | ---: | --- |
| `sales-manager/shared/ui.tsx` | 0 | 0 | 已由公共组件/工具归位，保留兼容导出 |
| `sales-manager/shared/style.ts` | 0 | 0 | 归财务/采购/销售各归其位，保留历史别名兼容 |
| `product-manager/shared.tsx` | 0 | 0 | 商品能力无外部运行时依赖 |
| `finance-manager/shared.tsx` | 46 | 46 | 主要为财务金额精度/版本/幂等/角色领域能力，保留 |
| `purchase-manager/shared/ui.tsx` | 28 | 29 | 采购/财务结算共享业务文案和状态；新增付款共享组件带来 +1 财务引用，不作为通用页面反向依赖 |
| `finance-manager/dirtyClose.tsx` | 12 | 0 | 通用关闭确认归位 `src/hooks/useDirtyClose.ts`，原路径兼容重导出 |
| `finance-manager/refresh.ts` | 12 | 12 | 财务缓存刷新范围含财务及联动业务缓存，保留领域归属 |

- 已归位通用能力：未保存关闭保护（`useDirtyClose`）；销售字段/错误样式由直接调用公共样式 Hook 承担；`GridTable/Paginator/Field` 自身样式归属公共组件。
- 已消除不合理依赖：12 个外部文件不再直接依赖财务 `dirtyClose.tsx`；付款页签的重复权限对象/来源判断不再跨三个 tab 层层转发。
- 合理保留：财务金额/精度/幂等/角色/凭证上传与刷新、采购/财务付款及核销语义、销售完结与修订业务文案归属。未为把依赖数字降为零搬移领域逻辑或制造公共反向依赖。
- 循环与解析：347/1,416 → 349/1,425；循环 SCC 仍 1 组（`problem-order/lossSources.ts` 与 `shared.tsx` 原有循环），新增循环 0；公共组件/Hook/工具指向 `src/pages/` 的边 0；允许文件相对/alias 本地依赖未解析 0；无删除文件残余引用。

## 第十二章：逐文件代码变化

### 生产代码（32 文件）

| 文件 | 优化原因 | 原行数 | 当前行数 | 新增 | 删除 | 净变化 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `src/hooks/useDirtyClose.ts` | 通用关闭保护归位公共 Hook | 0 | 44 | 44 | 0 | +44 |
| `src/pages/finance-manager/dirtyClose.tsx` | 财务兼容重导出 | 32 | 1 | 1 | 32 | -31 |
| `src/pages/finance-manager/payment-order/components/CompensationTab.tsx` | 复用付款筛选/状态/行操作 | 272 | 226 | 22 | 68 | -46 |
| `src/pages/finance-manager/payment-order/components/PaymentOrderParts.tsx` | 付款三页签共享局部展示/操作 | 0 | 124 | 124 | 0 | +124 |
| `src/pages/finance-manager/payment-order/components/PaymentOrderTable.tsx` | 复用付款筛选/状态/行操作 | 422 | 372 | 21 | 71 | -50 |
| `src/pages/finance-manager/payment-order/components/PersonnelPaymentsTab.tsx` | 复用付款筛选/状态/行操作并删重复权限 prop | 373 | 323 | 22 | 72 | -50 |
| `src/pages/finance-manager/payment-order/index.tsx` | 按需来源详情、来源去重、权限对象复用、清无用变量 | 586 | 584 | 58 | 60 | -2 |
| `src/pages/finance-manager/shared.tsx` | FinanceRecordModalForm 使用原生提交 loading | 361 | 361 | 1 | 1 | 0 |
| `src/pages/product-manager/shared.tsx` | ProductRecordModal 使用原生提交 loading | 530 | 529 | 0 | 1 | -1 |
| `src/pages/purchase-manager/purchase-order/CancelPurchaseOrderModal.tsx` | 改用公共关闭确认 Hook | 178 | 178 | 1 | 1 | 0 |
| `src/pages/purchase-manager/purchase-order/CostReconcileModal.tsx` | 同上 | 99 | 99 | 1 | 1 | 0 |
| `src/pages/purchase-manager/purchase-order/PurchaseOrderFormModal.tsx` | 同上 | 1166 | 1166 | 1 | 1 | 0 |
| `src/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal.tsx` | 同上 | 552 | 552 | 1 | 1 | 0 |
| `src/pages/purchase-manager/purchase-order/PurchaseOrderReceiptModal.tsx` | 同上 | 328 | 328 | 1 | 1 | 0 |
| `src/pages/purchase-manager/purchase-order/PurchaseOrderReviewModal.tsx` | 同上 | 233 | 233 | 1 | 1 | 0 |
| `src/pages/purchase-manager/purchase-order/UnlinkOrderModal.tsx` | 同上 | 132 | 132 | 1 | 1 | 0 |
| `src/pages/purchase-manager/supplier/SupplierFormModal.tsx` | 同上 | 420 | 420 | 1 | 1 | 0 |
| `src/pages/sales-manager/problem-order/detail/index.tsx` | 删除 `_currency`/`_activeRevision` 无用读取 | 1082 | 1080 | 0 | 2 | -2 |
| `src/pages/sales-manager/problem-order/modals/ArrangeCompensationModal.tsx` | 改用公共关闭确认 Hook | 658 | 658 | 1 | 1 | 0 |
| `src/pages/sales-manager/problem-order/modals/FinanceConfirmModal.tsx` | 同上 | 442 | 442 | 1 | 1 | 0 |
| `src/pages/sales-manager/problem-order/modals/SupplementModal.tsx` | 同上 | 144 | 144 | 1 | 1 | 0 |
| `src/pages/sales-manager/problem-order/modals/VoidProblemModal.tsx` | 同上 | 122 | 122 | 1 | 1 | 0 |
| `src/pages/sales-manager/quotation-template/TemplateEditor.tsx` | 直接使用 Field 公共样式 Hook | 428 | 432 | 5 | 1 | +4 |
| `src/pages/sales-manager/quotation/QuotationEditor.tsx` | 同上 | 848 | 852 | 6 | 2 | +4 |
| `src/pages/sales-manager/sales-order/completionShared.tsx` | SettlementFields 值包/单一 patch 回调 | 535 | 538 | 33 | 30 | +3 |
| `src/pages/sales-manager/sales-order/SalesOrderCompletionModal.tsx` | 复用结算字段绑定 | 416 | 404 | 23 | 35 | -12 |
| `src/pages/sales-manager/sales-order/SalesOrderPaymentModal.tsx` | 直接使用 Field 公共样式 Hook | 553 | 555 | 3 | 1 | +2 |
| `src/pages/sales-manager/sales-order/SalesOrderRevisionModal.tsx` | 复用结算字段绑定 | 962 | 952 | 26 | 36 | -10 |
| `src/pages/sales-manager/sales-order/SkuPicker.tsx` | 直接使用 Field 公共样式 Hook | 231 | 233 | 3 | 1 | +2 |
| `src/pages/sales-manager/shared/DiscountControl.tsx` | 直接使用 Field 公共样式 Hook | 94 | 96 | 3 | 1 | +2 |
| `src/pages/sales-manager/shared/style.ts` | 移除无关样式 Hook 聚合/展开 | 142 | 130 | 0 | 12 | -12 |
| `src/pages/sales-manager/shared/ui.tsx` | 直接用 Field 错误样式 | 362 | 364 | 3 | 1 | +2 |
| **生产合计** | — | **12,703** | **12,674** | **410** | **439** | **-29** |

### 测试代码（4 文件）

| 文件 | 修改原因 | 原行数 | 当前行数 | 新增 | 删除 | 净变化 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `src/pages/finance-manager/payment-order/components/PaymentOrderParts.test.tsx` | 新增付款共享组件行为回归（2 例） | 0 | 148 | 148 | 0 | +148 |
| `src/pages/finance-manager/payment-order/index.test.tsx` | 默认请求、缓存/去重/失败、权限矩阵回归（新增 5 例） | 492 | 808 | 316 | 0 | +316 |
| `src/pages/purchase-manager/purchase-order/f2-flows.test.tsx` | 公共关闭确认文案断言同步 | 1002 | 1002 | 2 | 2 | 0 |
| `src/pages/sales-manager/problem-order/ProblemModals.test.tsx` | 关闭 Hook mock 路径随归位更新 | 153 | 153 | 1 | 1 | 0 |
| **测试合计** | — | **1,647** | **2,111** | **467** | **3** | **+464** |

### 实施报告（1 新增文件）

| 文件 | 修改原因 | 原行数 | 当前行数 | 新增 | 删除 | 净变化 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `docs/roadmap/erp-ui-final-audit-remediation-batch-2-report.md` | 第二批完整实施报告 | 0 | 376 | 376 | 0 | +376 |

## 第十三章：回归测试和静态检查

- 测试基线：119 文件 / 760 用例，全部通过，0 失败、0 跳过、0 todo。
- 最终测试：120 文件 / 767 用例，767 通过、0 失败、0 跳过、0 todo；本批新增 1 个测试文件/7 个用例（付款页新增 5 例：默认请求与缓存复用、空/重复来源、失败降级、来源权限矩阵、角色切换；新共享组件 2 例；另同步 2 处关闭确认文案断言和 1 处 mock 路径）。
- 关键回归三次独立执行：13 个测试文件（`applicationHandler.test.ts`、`requestErrorConfig.test.ts`、`quotation/index.test.tsx`、`quotation/detail/index.test.tsx`、`quotation-template/index.test.tsx`、`product/index.test.tsx`、`cost-item/index.test.tsx`、`payment-account/index.test.tsx`、`payment-order/index.test.tsx`、`PaymentOrderParts.test.tsx`、`SalesOrderCompletionModal.test.tsx`、`SalesOrderRevisionModal.test.tsx`、`f2-flows.test.tsx`）/185 用例连续 3 次均 185/185 通过、0 失败、0 跳过、0 todo；无 `only`/`skip`/`todo`/retry 掩盖。
- TypeScript：隔离严格配置（`strict: true`、`noImplicitReturns: true`、`skipLibCheck: true`，TS 7.0.2）检查 356 个白名单工程 TS/TSX（349 个 `src` 生产文件 + 6 个 config 文件 + `vitest.config.ts`；另含 3 个仓库外框架适配声明），0 错误；另外对 4 个改动/新增测试文件连同生产文件执行严格 tsc，0 错误。框架适配仅用于隔离目录，业务代码未使用 `any` 绕过错误。
- Biome：2.5.3，只读 `biome check`，36 个改动/新增文件 `Checked 36 files ... No fixes applied`，0 诊断；未运行自动写入、未使用 `--unsafe`。
- antd lint：`@ant-design/cli` 6.5.1，对 34 个改动/新增 TSX 文件逐个 `lint --format json`，全部退出码 0、`summary.total=0`、无 deprecated/a11y/usage/performance/skipped 问题。
- 构建：隔离最小入口 Umi/Utoopack 构建成功（`utoo pack v1.4.23 built in 2528ms`，输出 6 文件）；额外 Webpack 隔离构建也成功。构建入口包含真实登录处理器/请求配置、`app.tsx`、本批新公共 Hook、`PaymentOrderParts`、`SettlementFields`、商品/财务 ModalForm 封装；隔离路由和空 Tailwind 占位用于最小验证，不能描述为完整主应用生产构建。
- 浏览器：本批未执行真实浏览器视觉/交互验证；仅复用第一批已有登录重定向隔离浏览器证据，本批报价/付款/销售/财务页面真实浏览器验收未完成。happy-dom 测试不能证明全部视觉、键盘读屏、三语言窄屏和真实 antd 渲染等价。
- 已知环境警告：Vitest stderr 仍有 happy-dom 伪元素/getComputedStyle、iframe/blob 导航未实现提示及既有 antd/React `act` 警告；这些运行退出码均 0、无失败用例。新增来源重复 ID 用例中曾出现的 `[QueriesObserver]: Duplicate Queries found` 警告已通过 `uniqueSources` 真正去重查询定义消除，最终该用例无重复 Query 警告。
- 当前测试限制：未连接真实后端、未执行真实付款/退款/过账/删除；未验证真实会话过期；未运行会拉入受保护路由的完整主应用 build/type discovery；未全量检查无关历史测试类型债务；未修复历史越界事件。

## 第十四章：功能等价性对照

| 业务功能 | 修改前行为 | 修改后行为 | 验证方式 | 是否一致 |
| --- | --- | --- | --- | --- |
| 登录/退出/失效 | 清 localStorage、保留 redirect、防重复、401 退出、Utoopack 打包 | 未改生产逻辑；Utoopack 最小入口构建成功、27 例通过 | 单测+隔离构建 | 一致（真实后端会话未测） |
| 报价管理 | 搜索防抖、翻页换词 5→4 次、末页删除回退、失败重试/权限/模板 | 未改相关生产实现，34+13+2 等测试通过 | 全量+关键三连 | 一致（整单编辑页面级历史缺口仍在） |
| 商品管理 | 分类/单位/列表/ModalForm 保存禁用/失败保留/权限/分类复用 | 仅 ModalForm 提交 loading 交回原生，55 例相关通过 | 组件+类型+全量 | 一致 |
| 团队管理 | 分页/固定 15/超过 50 条/权限 | 未改，全量通过 | 既有测试 | 一致 |
| 付款管理 | 六页签、来源权限、筛选/操作、默认 42 次模拟调用、未知结果/幂等 | 默认 12 次模拟调用、按需详情、空/重复来源安全、权限不放大；付款执行/幂等/状态未改 | 付款 8 文件/28 例+新组件+全量 | 一致（默认调用按预期改变；失败手动重试无独立 UI） |
| 财务其他 | 成本/账户/期初/流水/凭证/刷新/关闭保护/缓存 | 关闭确认归位公共 Hook，确认文案变公共文案；成本/账户/ModalForm 原生 loading；刷新/金额/凭证未改 | 财务 37 文件/179 例+全量 | 功能一致；关闭确认文案变化已披露 |
| 销售订单完结/修订 | 金额精度、载荷、版本/未知结果/草稿/权限、SettlementFields | 字段绑定复用，提交载荷/计算/规则未改；完结 10+修订 15 例通过 | 组件差分+全量 | 一致 |
| 问题单 | 列表/表单/独立弹窗/详情/关闭保护/状态 | 删除 2 个无用变量、关闭 Hook 路径更新；业务逻辑未改 | 问题单测试+关键 f2/全量 | 一致（真实浏览器未测） |
| 采购订单/供应商 | 供应商/订单/选择/发票/收货/应付/关闭保护 | 关闭 Hook 路径更新，其余未改；f2 16 例、采购 7 文件/34 例通过 | 组件+全量 | 一致（真实浏览器未测） |
| 官网配置 | 图片上传校验/排序/替换/删除/上传中禁提交 | 未改，相关测试通过 | 全量 | 一致（真实浏览器未测） |

## 第十五章：剩余问题与第三批验收建议

1. 未完成事项：完整主应用生产构建（受保护目录导致无法安全生成完整依赖图）、真实浏览器业务交互/主题/窄屏/三语言视觉验收、真实后端会话与支付/过账链路、无关历史测试的全量 TypeScript 清理。T14/T15 因此仅记部分完成。
2. 仍存在代码冗余：41 组 ≥15 行重复文本和 1 组 AST 结构相似（最大 26 行）；重点为问题单表单/确认、代理发放/销售薪资统计操作、采购发票/收货/核销上传、公司账户期初/对账字段；本批评估为高状态机/权限差异，未强行合并。
3. 仍保留高风险实现：付款执行/未知结果复核/幂等、销售完结修订版本与金额精度、采购复杂多行编辑/已付款保护、问题单状态流转、官网图片上传；本批未改其核心算法，不能以本报告替代生产级联调。
4. 未完成的真实浏览器验证：T06 销售样式 Hook 归属调整仅通过静态与 happy-dom 测试，未做浅/深主题、窄屏、三语言和真实 antd 布局对照；付款筛选/新共享操作、销售弹窗、财务公共关闭确认也未做真实浏览器视觉对照。
5. 尚未核实的历史风险：历史全仓 Biome 写入事件及第一批 `src/pages` 根搜索事件仍无法在授权边界内确认受保护目录影响；本批未新增越界访问，但不得声称历史风险已关闭。
6. 需第三批确认的事项：公共关闭确认文案由财务专属变为 `component` 公共文案（财务/采购/销售）；`finance-manager/dirtyClose.tsx` 兼容重导出和销售 3 个样式别名是否仍有受保护调用方；采购 `shared/ui` 外部引用 28→29；来源详情失败无独立重试入口；历史未跟踪生产文件交付状态；完整主应用构建与真实浏览器矩阵的补做方案。
7. 第三批建议：先由维护者审查历史保护事件并明确受保护调用边界；在不扫描受保护目录的前提下，用真实浏览器隔离 Mock 页面验收样式与新付款交互；补全保护范围内的生产构建方案（必要时由维护者移除/替换受保护路由依赖）和真实后端测试环境；再决定是否合并剩余高风险重复流程。**本批具备进入第三批“最终验收确认”的条件，但不具备无条件生产上线条件。**
