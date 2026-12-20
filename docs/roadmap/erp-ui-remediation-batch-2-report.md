# Mini ERP 前端架构优化专项整改 · 第二批实施报告

> 实施日期：2026-12-19。本文仅记录本批次实际执行的代码修改、测试结果和检查证据。所有自动化测试均在仓库外隔离副本中执行，使用模拟服务和模拟数据，不连接真实后端或生产环境。

## 第一章：总体实施结论

- 本批次目标：在第一批整改成果上消除已确认的重复业务代码，复用已有公共能力与原生组件，补齐必要测试并完成逐项及联合回归。
- 实际处理任务：T00～T15 全部执行；其中 T00～T12、T14、T15 完成可执行整改，T13 经语义比对后评估保留（未合并语义不同的反馈组件）。
- 新增生产文件：4 个，均为问题单/公司账户业务模块内组件：`OpeningFields.tsx`、`CompensationFields.tsx`、`DeductionFields.tsx`、`LossAmountFields.tsx`。
- 新增公共实现：业务组件 16 个、纯函数 8 个、新增 Hook 0 个。
- 复用已有公共能力：`PayoutSummary`、`PayoutFilters`、`PayoutTransactionsTable`、`EmployeePayoutTable`、`ProblemDiffTable`、`QueryStatus`、`errorMessage`、`useDirtyClose`、`useCompanyAccountOptions`、`useProductCategories` 等。
- 消除重复维护点：14 组（历史清单 13 组 + 成本项/收款账户异步 ModalForm 配置 1 组）。
- 生产代码变化（相对本批次开始时工作树快照）：涉及 35 个生产文件，新增 1,649 行、删除 1,589 行、净增加 60 行；其中调用页面减少 754 行，共享/公共实现增加 814 行。净行数略有增加，但同一业务规则只保留一处，重复实现和同步维护成本明显下降。
- 测试变化：新增本地测试文件 9 个、修改既有本地测试文件 3 个；测试代码新增 1,047 行、删除 5 行、净增加 1,042 行（测试代码未计入生产统计）。
- 未完成/未验证：未执行真实浏览器 E2E、真实后端 HTTP 联调、真实财务写入和隔离生产构建。默认高并发全量运行中观察到 2 次既有测试时序失败（单测隔离及限并发全量均通过），见第七章。
- 最终验收结论：**部分通过，存在明确遗留内容**（自动化功能回归、静态检查与保护边界检查通过；真实浏览器/后端及默认高并发时序稳定性仍需后续独立环境确认）。

## 第二章：任务完成情况

| 编号 | 原优化任务 | 实际实施内容 | 优化收益 | 回归结果 | 完成状态 |
| --- | --- | --- | --- | --- | --- |
| T00 | 建立测试与重复代码基线 | 仓库外白名单隔离副本；运行基线全量测试；只读检测连续重复块；建立开始快照 | 基线 85 文件 / 627 用例；确认 14 组重复区域 | 基线 627/627 通过 | 完成 |
| T01 | 复用报价与模板分页 | 新增 `createQuotationPagination`，两个列表实际接入 | 分页配置维护点 2→1；两页减少约 24 行 | 报价 11、模板 11、公共函数 2 全部通过 | 完成 |
| T02 | 消除 Pagination 无障碍重复 | 核对 antd v6 `Pagination`：原生图标按钮缺少可访问名称，保留最小 `paginationItemRender` 并在商品/团队公共分页/团队代理下拉 3 处复用 | 无障碍处理维护点 3→1；删除 3 处 `cloneElement` 重复 | 商品 35、Pager 17、团队筛选 9 通过；三语言名称保持 | 完成 |
| T03 | 成本项与收款账户筛选及列表复用 | 新增 `FinanceStatusSelect`、`FinanceStatusText`、`FinanceTableEmpty`、`createFinancePagination`、`FinanceRecordModalForm`；两页接入 | 筛选/状态/分页/空态及异步 ModalForm 生命周期各 2→1，无通用 CRUD | 成本项 11、收款账户 12、财务共享测试通过 | 完成 |
| T04 | 销售薪资与代理发放重复代码抽取 | 保留 `PayoutSummary`/`PayoutFilters`；新增并接入 `PayoutFailureList`、`PayoutRowActions`、`PayoutListFeedback`、`payoutListHeaders`、`PayoutListFooter`、`PayoutPendingPostingAlert` | 失败展示、付款操作、加载/错误/空态、列表头尾各 2→1 | 薪资 6、代理 9、发放相关 36 用例通过 | 完成 |
| T05 | 付款单与报销单员工流水展示 | 复用既有 `EmployeePayoutTable`；扩展既有 `PayoutTransactionsTable` 的可选列显示能力，付款/报销详情财务视图接入 | 财务流水表重复实现 2→1；无新增查询与权限推断 | 发放详情 5、付款/报销详情新增 6 用例通过 | 完成 |
| T06 | 问题单赔偿字段组件 | 新增受控 `CompensationFields`，`ProblemForm` 与 `FinanceConfirmModal` 接入；修复损失为 0 时子 Radio 覆盖父级禁用的交互缺陷 | 67 行连续字段 JSX 2→1；父子状态不复制 | 新组件 3 用例、表单与弹窗调用方各 2/1 用例通过 | 完成 |
| T07 | 问题单扣款字段组件 | 新增受控 `DeductionFields`，两处调用方接入；摘要与业务校验仍由调用方提供 | 32 行扣款字段与摘要容器重复消除；金额校验/提示仍来自原 `validateFinancialDraft` | 新组件 2 用例、 ProblemForm/ProblemModals 调用方测试通过 | 完成 |
| T08 | 问题单差异展示与重复重置 | 复用既有 `ProblemDiffTable`（详情/重确认弹窗已使用）；新增 `LossAmountFields`，统一零损失字段块与重置触发，调用方各自保留重置动作和受保护明细判断 | 27 行重复字段/重置块 2→1；原业务保护分支保留 | 新组件 1 用例、表单/弹窗调用方测试及既有 shared/lossSources 测试通过 | 完成（T08-A 复用既有；T08-B 按调用方差异保留重置动作） |
| T09 | 销售订单完结与修订结算展示 | 在既有 `completionShared.tsx` 新增 `SettlementAccountStatus`、`SettlementFields`，完结/修订弹窗接入 | 账户状态提示与 5 个结算字段重复 JSX 2→1；提交/幂等/预览逻辑各自保留 | 完结 10、修订 15、完结面板 7 及共享汇率测试通过 | 完成 |
| T10 | SKU 选择器公共展示与交互 | 新增 `flattenCategoryOptions`、`isSkuSelected`、`toggleSkuSelection`；销售订单与共享报价 SKU 选择器接入；保留 `useProductCategories` | 分类选项转换、按业务主键去重/切换 2→1；两套服务/列/限制保持独立 | 订单 SKU 3、分类 3、共享 SKU 3、创建订单 11、SkuSelect 1 及模型/工具测试通过 | 完成 |
| T11 | 复查公司账户和期初处理 | 新增 `OpeningFormItems`，公司账户新增/启账弹窗接入；复用既有 `useDirtyClose`，提交/冲突/幂等流程保留 | 27 行期初字段与校验规则 2→1 | 公司账户表单 7、期初 4、账户页 7、详情通过 | 完成（重复字段已抽取；高风险写入流程评估后保留） |
| T12 | 复查销售与采购重复操作菜单 | 新增纯函数 `splitRowActions`，`ActionCell` 与 `SalesOrderActions` 接入；保留各自阈值可见数与业务动作生成 | 折叠规则 2→1，不引入公共菜单组件 | 销售订单操作 9、采购 f2 流程 16 通过 | 完成（纯函数复用） |
| T13 | 复查查询反馈、空状态与错误提示 | 核对 `QueryStatus`、`LoadError`、`QueryFeedback` 及本批次新增反馈实现；确认三者在 denied/401/403、全页 Result、保留缓存数据语义上不同，未机械合并；新增组件均复用现有 `QueryStatus`/`errorMessage` | 避免语义错误合并；新抽取无重复结果组件 | 既有团队/商品/财务查询反馈测试全部通过 | 评估后保留 |
| T14 | 复查新增抽象与清理失效代码 | 复核 14 组公共实现均有 ≥2 真实调用方；删除本批次临时导出 `isZeroLossAmountInput`（移为 `LossAmountFields` 内部函数）；清理未使用导入与无效 Fragment；无新全局框架 | 无仅一个调用方的新公共实现；无未使用公共导出 | Biome、隔离 tsc、全量测试通过 | 完成 |
| T15 | 全批次联合回归与验收 | 隔离环境重新同步最终代码；全量测试、限并发三连稳定回归、Biome、隔离 tsc、antd lint、忽略规则、白名单 Git 差异检查、重复复检、报告产出 | 94 文件 / 649 用例全部通过（限并发 3/3） | 见第七、十章 | 完成可执行验收；整体部分通过 |

## 第三章：重复代码消除清单

说明：统计口径为去掉首尾空白、空行及纯单行注释后的连续相同行。历史审计数字仅作线索，以下“优化前”为本批次开始工作树实测结果；若与历史数字不同，以本批次实测为准。公共调用的 props 绑定/回调透传会保留少量相同行，但业务字段、权限组合、校验与展示规则不再分别维护。

| 原始重复位置 | 重复内容 | 处理方式 | 优化前 | 优化后 | 剩余原因 |
| --- | --- | --- | ---: | ---: | --- |
| `problem-order/ProblemForm.tsx` ↔ `ProblemModals.tsx` | 赔偿开关、零可赔偿提示、金额/说明字段 | 受控 `CompensationFields`，两处实际接入 | 67 | 0（业务字段实现） | 仅保留调用方 props/回调绑定 |
| 同上 | 扣款开关、对象/额度摘要容器、金额/原因/依据 | 受控 `DeductionFields`，业务摘要与校验由调用方传入 | 32 | 0（业务字段实现） | 摘要字段数量因表单有“计划公司承担”而不同，保留调用方组合 |
| 同上 | 损失金额/说明字段及归零重置块 | `LossAmountFields` 统一字段与零输入触发；调用方保留各自 reset 动作及 `hasProtectedItems` 保护 | 27 | 0（字段与触发规则） | 修订变更模式保护分支时机不同，按任务要求不强行统一 setter 动作 |
| `quotation/index.tsx` ↔ `quotation-template/index.tsx` | ProTable 分页配置、5/10/20 页长、总数文案、回第一页 | `createQuotationPagination`，两页接入 | 29 | 0（分页业务配置） | 仅保留 current/pageSize/React Query 独立状态与调用参数 |
| `cost-item/index.tsx` ↔ `payment-account/index.tsx` | 状态筛选、重置 | `FinanceStatusSelect`、共享重置/查询条件保留各自业务字段 | 26 | 0（状态筛选实现） | 业务筛选字段不同，各自保留查询参数与 React Query |
| 同上 | ProTable 分页、空态/错误反馈、状态展示 | `createFinancePagination`、`FinanceTableEmpty`、`FinanceStatusText` | 24（列表配置区实测含嵌套整理共 29 行连续块） | 0（筛选/列表业务配置） | 仅保留页面 columns/服务/权限差异 |
| 同上 | ModalForm 保存禁用、关闭保护、提交/取消禁用、onFinish 失败保留 | `FinanceRecordModalForm` 统一异步生命周期 | 29 | 0 | 表单字段/宽度差异仍由调用方配置 |
| `sales-payroll/index.tsx` ↔ `agent-payout/index.tsx` | 失败记录列表、原因/操作人/时间展示 | `PayoutFailureList` | 49（展示区） | 0（实现） | 仅调用方传 title 与薪资人员名称映射 |
| 同上 | 详情/关联付款/处理中/立即付款操作入口 | `PayoutRowActions`；权限布尔值仍由调用方计算后传入 | 34 | 0（操作展示实现） | 不新增财务权限推断；仅透传调用方已算条件 |
| 同上 | 加载/错误重试/空态、表头、分页页脚、过账待处理提示 | `PayoutListFeedback`、`payoutListHeaders`、`PayoutListFooter`、`PayoutPendingPostingAlert` | 23（其他列表配置） | 0（对应配置/反馈实现） | 两个列表业务列与空态文案仍分别由页面按条件生成 |
| `payment-order/detail` ↔ `reimbursement-order/detail` | 财务流水表列、金额对齐、账户回退、发生/入账时间、凭证、备注 | 复用既有 `PayoutTransactionsTable`，通过可选展示属性保留差异；员工视图继续复用 `EmployeePayoutTable` | 14（历史审计 33，本次实测同口径 14；员工视图已由既有组件承担） | 0（财务流水表实现） | 报销财务视图保留不显示状态/入账时间/内部原因的既有规则 |
| `SalesOrderCompletionModal` ↔ `SalesOrderRevisionModal` | 账户空/错误状态、结算金额/账户/日期/汇率/备注/凭证字段 | 在既有 `completionShared.tsx` 新增 `SettlementAccountStatus`、`SettlementFields` | 29（结算字段区实测） | 0（字段/状态 JSX 与字段属性） | 两弹窗各自控制 preview invalidation、locked、accountUnavailable，事件绑定保留各自实现；未合并提交/幂等/预览 |
| `company-account/AccountFormModal` ↔ `OpeningModals` / `OpeningFields` | 期初金额/截止时间/备注字段与校验规则 | 新增 `OpeningFormItems`，两调用方接入；异步提交与冲突保护保留原实现 | 27 | 0（期初字段与规则） | 写入流程、版本冲突、启账/调整/对账合并逻辑互不相同，评估后保留 |
| `product-unit/index.tsx` ↔ `product-category/index.tsx` | ModalForm 保存禁用/关闭保护/提交按钮/onFinish 处理/栅格配置 | 新增 `ProductRecordModal<T>` 统一产品基础资料弹窗行为，两页接入 | 27（历史；本次规范化实测 30） | 0（共同配置） | 各自字段、校验、标题、初始值保持独立 |
| `problem-order/shared.tsx` 既有差额展示 | 当前版本/待确认版本差异表 | 复用既有 `ProblemDiffTable`；详情与重确认弹窗已接入 | 0（本批次前已共享） | 0 | 保留原差额计算纯函数，不在展示组件重算 |
| `sales-order` / `purchase` 操作折叠 | 超过 3 项时直显部分操作、其余进“更多” | 新增纯函数 `splitRowActions`，销售与采购分别调用 | 0（规则分散，无连续大块） | 0 | 采购/销售按钮渲染、危险态、Tooltip、焦点恢复差异保留各自实现 |

## 第四章：新增及复用公共能力清单

### 新增业务组件

| 名称 | 文件 | 实际调用方 | 调用数量 | 职责 |
| --- | --- | --- | ---: | --- |
| `OpeningFormItems` | `src/pages/finance-manager/company-account/OpeningFields.tsx` | 公司账户新增弹窗、启账弹窗 | 2 | 期初金额/截止时间/备注字段及校验 |
| `CompensationFields` | `src/pages/sales-manager/problem-order/components/CompensationFields.tsx` | 问题单表单、财务确认/变更弹窗 | 2 | 赔偿开关、限额提示、金额/说明受控字段 |
| `DeductionFields` | `src/pages/sales-manager/problem-order/components/DeductionFields.tsx` | 问题单表单、财务确认/变更弹窗 | 2 | 扣款开关、摘要插槽、金额/原因/依据受控字段 |
| `LossAmountFields` | `src/pages/sales-manager/problem-order/components/LossAmountFields.tsx` | 问题单表单、财务确认/变更弹窗 | 2 | 损失金额/说明受控字段及零损失触发回调 |
| `FinanceStatusSelect` | `src/pages/finance-manager/shared.tsx` | 成本项、收款账户 | 2 | 启用/禁用状态下拉筛选 |
| `FinanceStatusText` | `src/pages/finance-manager/shared.tsx` | 成本项、收款账户 | 2 | 列表状态统一展示 |
| `FinanceTableEmpty` | `src/pages/finance-manager/shared.tsx` | 成本项、收款账户 | 2 | ProTable 空/错反馈桥接现有 `QueryStatus` |
| `FinanceRecordModalForm` | `src/pages/finance-manager/shared.tsx` | 成本项、收款账户 | 2 | 财务基础资料弹窗保存禁用/关闭保护/提交收尾 |
| `PayoutListFeedback` | `src/pages/finance-manager/payouts/shared.tsx` | 销售薪资、代理发放 | 2 | 列表加载/错误重试/空态 |
| `PayoutFailureList` | `src/pages/finance-manager/payouts/shared.tsx` | 销售薪资、代理发放 | 2 | 发放失败记录展示 |
| `PayoutRowActions` | `src/pages/finance-manager/payouts/shared.tsx` | 销售薪资、代理发放 | 2 | 发放详情/关联付款/处理中/付款入口展示 |
| `PayoutListFooter` | `src/pages/finance-manager/payouts/shared.tsx` | 销售薪资、代理发放 | 2 | 列表现有分页页脚 |
| `PayoutPendingPostingAlert` | `src/pages/finance-manager/payouts/shared.tsx` | 销售薪资、代理发放 | 2 | 待入账阻断提示与订单入口 |
| `SettlementAccountStatus` | `src/pages/sales-manager/sales-order/completionShared.tsx` | 订单完结、订单修订 | 2 | 结算账户空/查询失败与重试提示 |
| `SettlementFields` | `src/pages/sales-manager/sales-order/completionShared.tsx` | 订单完结、订单修订 | 2 | 结算金额/账户/日期/汇率/备注/凭证受控字段 |
| `ProductRecordModal` | `src/pages/product-manager/shared.tsx` | 商品单位、商品分类 | 2 | 产品基础资料弹窗保存保护与提交流程 |

### 新增纯函数

| 名称 | 文件 | 调用方 | 职责 |
| --- | --- | --- | --- |
| `createQuotationPagination` | `quotation/shared.tsx` | 报价列表、报价模板 | 生成原有 5/10/20 分页配置与回第一页处理 |
| `paginationItemRender` | `sales-manager/shared/ui.tsx` | 商品分页、团队 Pager、团队代理下拉 | 上一页/下一页可访问名称 |
| `splitRowActions` | `sales-manager/shared/ui.tsx` | 采购 `ActionCell`、销售订单操作 | 操作折叠规则 |
| `flattenCategoryOptions` | `product-manager/utils.ts` | 订单 SKU、报价/模板 SKU | 扁平分类选项转换 |
| `isSkuSelected` / `toggleSkuSelection` | `sales-manager/shared/model.ts` | 两套 SKU 选择器 | 按 `String(skuId)` 去重/切换/替换 |
| `createFinancePagination` | `finance-manager/shared.tsx` | 成本项、收款账户 | 固定 15 条分页配置 |
| `payoutListHeaders` | `payouts/shared.tsx` | 销售薪资、代理发放 | 公共列表表头 |

### 已有能力复用

| 名称 | 原位置 | 本批次实际使用 |
| --- | --- | --- |
| `PayoutSummary` / `PayoutFilters` | `payouts/shared.tsx` | 两个发放列表继续使用，未重复新增统计/筛选 |
| `PayoutTransactionsTable` | `payouts/shared.tsx` | 原有发放详情 + 付款详情 + 报销详情共 3 个调用方；可选展示属性保留原差异 |
| `EmployeePayoutTable` | `payouts/shared.tsx` | 付款详情、报销详情员工视图 |
| `ProblemDiffTable` / `computeRevisionDiff` | `problem-order/shared.tsx` | 问题单详情、重确认弹窗，未新增重复差额表 |
| `QueryStatus` / `errorMessage` | `sales-manager/shared/ui.tsx` | 本批次筛选/发放/问题单/结算反馈继续复用 |
| `useDirtyClose` | `finance-manager/dirtyClose.tsx` | 公司账户及期初弹窗继续复用，不重写关闭保护 |
| `useCompanyAccountOptions` | `finance-manager/useCompanyAccountOptions.ts` | 付款/报销/完结/修订账户查询继续复用，未增减查询 |
| `useProductCategories` | `product-manager/shared.tsx` | 两套 SKU 选择器继续复用，无新增分类查询 Hook |

## 第五章：代码精简实际成果

以下统计相对本批次开始时的真实工作树快照，不包含前五阶段和第一批已完成的差异；测试文件与生产代码分开统计。

| 指标 | 数值 |
| --- | ---: |
| 修改生产文件 | 31 个（加 4 个新增生产文件，共 35 个） |
| 生产代码新增行数 | 1,649 |
| 生产代码删除行数 | 1,589 |
| 生产代码净变化 | +60 |
| 调用页面/业务文件变化 | 21 个文件净减少 754 行 |
| 共享/公共文件变化 | 14 个文件净增加 814 行 |
| 新增生产文件完整行数 | 314 行（Opening 61 + Compensation 96 + Deduction 100 + LossAmount 57） |
| 新增测试文件 | 9 个（共 961 行） |
| 修改既有测试文件 | 3 个 |
| 测试代码新增/删除/净变化 | +1,047 / -5 / +1,042 |
| 新增 React 状态数量 | 0 |
| 新增 `useEffect` 数量 | 0 |
| 新增 HTTP 请求 | 0 |
| 新增缓存失效操作 | 0 |
| 改变原有接口/提交载荷/计算规则 | 0（见第六章及 T06 交互缺陷说明） |

净行数略增说明：本批次将原来分散在两个调用方的业务规则集中到模块共享层（如问题单受控字段、结算字段、发放反馈/操作/表头页脚、弹窗异步保护）；页面减少 754 行，共享层增加 814 行，净增加 60 行（约占涉及生产文件原行数的 0.37%）。收益体现在同一业务规则由 2 个维护位置降为 1 个，且新增组件均无新状态、无新查询、无新缓存失效。

## 第六章：业务行为等价性验证

| 模块 | 页面/业务 | 原有行为与保留项 | 接口参数/权限/金额/状态 | 实际测试结果 |
| --- | --- | --- | --- | --- |
| 销售-报价 | 报价列表、报价模板 | 默认 10 条、5/10/20 页长、页长变更回第一页、关键字防抖、日期/状态筛选、模板范围权限、删除末页回退 | 查询仍为 `pageNum/pageSize`、React Query 独立；无二次分页；金额/币种/日期显示沿用原函数 | 报价 11 + 模板 11 + 分页公共函数 2 通过 |
| 商品/团队 | 商品列表、团队 Pager、代理下拉分页 | 商品 6/10/20 页长与区间汇总；团队固定页长、超过 50 条不出现无效选择器；代理下拉翻页/搜索/选中保持 | 三语言上一页/下一页可访问名称保持；原生 antd v6 无本地化按钮名称，继续使用最小 `itemRender` | 商品 35、Pager 17、Filters 9 通过 |
| 财务-成本项/收款账户 | 列表筛选、新增编辑、状态启停 | 即时筛选、重置回第一页、原查询参数/权限码/只读来源/前导零/保存失败保留输入、保存中字段及关闭保护、旧请求不关闭新会话 | 原服务、查询键、缓存失效 `cost-items/cost-item-options`、`payment-accounts/payment-account-options` 不变；提交载荷测试通过 | 成本项 11、收款账户 12 通过 |
| 财务-发放 | 销售薪资、代理发放 | `PayoutSummary`/`PayoutFilters` 保留；失败记录/操作人/时间、关联付款跳转、无关联付款/无查询权限隐藏链接、空/错/加载回退 | 原查询范围、统计、生成/补发/撤销/状态规则、金额 `cny`/`cny6` 精度不变；未统一写入请求 | 薪资 6、代理 9、发放相关 36 通过 |
| 财务-付款/报销详情 | 员工流水只读展示 | 员工视图仅时间/金额/凭证；财务视图保留账户/余额/状态/时间/备注差异；空流水提示 | 未修改付款/报销写入、余额计算、权限、幂等；未新增查询；金额继续用 `cny`/`absAmount` | 付款详情 3、报销详情 3、发放详情 5、既有财务测试通过 |
| 销售-问题单 | 创建/编辑、财务确认/变更、详情重确认 | 赔偿/扣款开关及金额回填、零损失重置、受保护损失明细、提交载荷、赔偿上限与扣款规则仍由原校验函数；`ProblemDiffTable` 复用 | `validateFinancialDraft`、BigInt 分/精度、请求字段未改；ProblemForm/ProblemModals 载荷对照测试通过 | 共享函数/组件/调用方 24 用例通过 |
| 销售-订单结算 | 完结、修订 | 账户加载/空/失败重试提示、结算字段受控、锁态与预览失效/幂等/冲突恢复保持独立 | 未合并两套提交/预览/缓存；账户查询复用 `useCompanyAccountOptions`，无新增请求 | 完结 10、修订 15、面板 7、汇率测试通过 |
| 销售-SKU | 订单创建、报价/模板 SKU | 两套服务/查询参数/页长/货币过滤/价格库存权限/多选或单选限制保持；分类路径和去重/替换逻辑共享 | 未扩大查询范围；取消不写调用方数据；焦点恢复与创建订单测试保留 | 订单 SKU 3、分类 3、共享 3、创建订单 11、SkuSelect 1 通过 |
| 财务-公司账户/期初 | 新增/编辑账户、启账、期初调整、对账 | 复用 `useDirtyClose` 和 `OpeningFormItems`；余额/期初/日期/对账/版本冲突/幂等/权限保持原实现 | 未改提交方法、冲突合并、请求载荷；现有测试通过 | 账户表单 7、期初 4、账户页 7、详情通过 |
| 采购/销售操作 | 行操作折叠、更多菜单 | 纯函数仅决定直显/收纳切片，权限/业务状态/禁用/危险态/Tooltip/焦点恢复继续由页面提供 | 不新增公共菜单权限逻辑；动作顺序与 key 保持 | 销售操作 9、采购 f2 16 通过 |
| 团队/问题单/商品/财务其他 | 既有回归入口 | 未修改相关业务逻辑；新共享实现均复用现有反馈与错误处理 | 无新接口/无新权限码 | 全量 94 文件 / 649 用例通过 |

### T06 发现的独立交互缺陷

问题单赔偿字段中，`Radio.Group disabled={lossCents === 0n}` 下的“需要赔偿”子 `Radio` 显式绑定了计算结果为 `false` 的 `disabled`，覆盖了 antd v6 的组禁用上下文，导致损失金额为 0 时仍可点选“需要赔偿”（最终仍会被原校验拒绝）。抽取 `CompensationFields` 时将其改为 `lossCents === 0n || (...)`，恢复组禁用的预期交互；未改变金额校验、提交参数或成功路径。

## 第七章：自动化测试结果

### 7.1 本批次开始前 / 完成后

| 指标 | 本批次开始前 | 本批次完成后（限并发稳定运行） |
| --- | ---: | ---: |
| 测试文件 | 85 | 94 |
| 测试用例 | 627 | 649 |
| 通过 | 627 | 649 |
| 失败 | 0 | 0 |
| 跳过 / todo | 0 / 0 | 0 / 0 |
| 未处理 Promise 异常 | 0 | 0 |

口径：本批次白名单隔离测试范围包含允许的六个业务页面模块、允许的共享/工具目录和相关手写业务服务及 `httpClient`；不包含 `user/vault` 页面测试，因此起始数量与第一批报告的全仓隔离数字不同，按本批次实际隔离范围统计。完成后比开始前新增 9 个测试文件、22 个测试用例；新增测试文件均通过 `git check-ignore -v` 命中 `*.test.*`，未跟踪。

### 7.2 新增/修改测试内容

- 新增测试文件：`quotation/shared.test.ts`、`problem-order/{ProblemForm,ProblemModals}.test.tsx`、`problem-order/components/{CompensationFields,DeductionFields,LossAmountFields}.test.tsx`、`payment-order/detail/index.test.tsx`、`reimbursement-order/detail/index.test.tsx`、`sales-manager/shared/ui.test.ts`。
- 修改既有测试：`product-manager/utils.test.ts`（分类选项转换）、`sales-manager/shared/model.test.ts`（SKU 选择纯逻辑）、`finance-manager/agent-payout/index.test.tsx`（多条失败记录展示）。
- 覆盖层次：公共实现自身输入/回调/边界/提示；真实调用页面与弹窗渲染、权限视图、表单回填、受控变更、载荷对照；跨调用方共享一致性。

### 7.3 稳定性运行

- 限并发全量（`vitest run --maxWorkers=2`）连续执行 3 次：每次均为 **94 文件 / 649 用例 / 649 通过 / 0 失败 / 0 跳过**，退出码 0。
- 默认并发全量曾执行多次：2 次全量通过；另外 2 次分别在既有 `product-manager/product/index.test.tsx`（单位表单保存用例达到 15 秒测试超时）和 `team-manager/ProfileEditor.test.tsx`（替换代理后校验提示的 1 秒异步查询超时）出现时序超时。两用例单独运行与限并发全量均通过，未复现生产逻辑断言错误；列为默认高并发环境的时序稳定性风险，未修改/跳过任何原测试。

## 第八章：第一批整改成果复查

| 第一批成果 | 本批次复查结果 |
| --- | --- |
| 商品单位保存期间字段保护 | `ProductRecordModal` 继续传 `disabled={saving}`、关闭/遮罩/Esc/取消保护、保存按钮 loading/disabled；单位测试 11/11 与商品综合 35/35 通过 |
| 商品分类保存期间字段保留/保护 | 同一弹窗封装继续保留表单整体禁用、编码固定叠加保存中禁用；分类测试 19/19、商品综合通过 |
| 成本项异步弹窗生命周期 | `FinanceRecordModalForm` 保持保存中字段禁用、关闭路径阻止、失败保留输入、会话 key 不变；成本项 11/11 通过 |
| 收款账户异步弹窗生命周期 | 同上，账户字段/前导零/状态权限/旧请求隔离测试 12/12 通过 |
| 团队固定分页页长选择器 | 公共 Pager 继续 `showSizeChanger={false}`，0/1/…/51/100/1000 边界与三语言可访问名称通过 |
| 团队代理下拉分页 | `showSizeChanger={false}` 与最小 `paginationItemRender` 保持，翻页/搜索/选中/竞态/权限/键盘组件测试通过 |
| 销售 SKU 焦点恢复 | `useProductCategories` 保留，订单 SKU/创建订单测试通过（含取消焦点恢复用例） |
| 商品权限 | 无权限不请求、路由/查询权限测试通过 |
| 分类删除行为 | 可点击查看不可删除原因、Popconfirm 禁止确认、无删除请求测试通过 |
| 报价列表专项测试 | 11/11 通过，含标题块结构、失败重试、分页、权限、金额/日期/三语言 |
| 报价模板专项测试 | 11/11 通过，含范围权限、末页删除回退、失败重试、缓存刷新 |

## 第九章：过度重构检查

- 采用公共组件：问题单赔偿/扣款/损失字段、发放失败列表/操作/反馈/页头页脚、财务状态筛选/空态、结算字段/账户状态、产品基础资料弹窗、期初字段、财务基础资料弹窗。均位于原业务模块共享层或模块内组件目录，未提升到全局通用层。
- 采用纯函数：分页配置、无障碍 `itemRender`、操作折叠、分类选项、SKU 选择、财务分页、列表表头。未把这些逻辑包装成 Hook 或大型通用组件。
- 直接使用原生能力：`Pagination` 的 `showSizeChanger`/简洁模式、`ProTable` 受控分页、`Radio.Group`/`Input`/`Select`/`DatePicker`/`Alert`/`Empty`/`Spin`/`ModalForm`/`ProForm*` 继续使用；未新增 UI 库或全局配置框架。
- 评估后保留：`QueryStatus`、`LoadError`、`QueryFeedback` 保持独立；结算弹窗回调绑定和受保护明细重置 setter 保留调用方实现；发放行内表格没有合并为万能表；未做全局公共目录迁移。
- 无新增 UniversalTable/CommonPage/BaseCRUD/GenericCRUD/DynamicFormEngine、业务模式开关或全局状态管理；无新 `useMemo`/`useCallback`/`React.memo`；无新增 Effect、状态、HTTP 请求。

## 第十章：联合回归及静态检查

### 10.1 实际执行命令与结果

所有命令在仓库外白名单隔离副本 `/tmp/erp-remediation-batch2/app` 或明确修改文件上执行；隔离副本未复制受保护目录、未复制 `.umi`/生成服务代码、未复制 `vault-web`；`node_modules` 仅符号链接复用当前安装依赖。

| 检查 | 实际范围/命令 | 结果 |
| --- | --- | --- |
| 基线全量测试 | 隔离副本 `./node_modules/.bin/vitest run --reporter=json ...` | 85 文件 / 627 用例全通过 |
| 完成后全量测试（稳定） | 隔离副本 `./node_modules/.bin/vitest run --maxWorkers=2 --reporter=json ...`（连续 3 次） | 94 文件 / 649 用例全通过，3/3 |
| Biome | `./node_modules/.bin/biome check <47 个修改/新增文件>` | 47 文件通过，0 诊断 |
| TypeScript | 隔离副本 `./node_modules/.bin/tsc -p tsconfig.isolated.json --pretty false`（仅允许路径 + 本地 `@umijs/max` shim） | 退出码 0；未解析受保护目录/生成代码 |
| antd 专项检查 | 对 35 个修改/新增生产文件逐个 `./node_modules/.bin/antd lint <file> --format json` | 35 文件退出码均为 0；无 deprecation/a11y/usage 告警 |
| antd API 查询 | `npx antd info Pagination --format json` 及核对本地 antd/ProComponents 类型实现 | 确认 v6 分页/图标/页长选择器行为及 ProTable 分页类型 |
| 测试忽略规则 | `git check-ignore -v <12 个修改/新增测试文件>` | 全部命中 `.gitignore:68:*.test.*` |
| Git 差异检查 | 仅对白名单修改生产文件执行 `git status --short -- <路径>`、`git diff --stat -- <路径>` | 31 个已跟踪生产文件 M + 4 个新增生产文件 ??；测试文件未出现在 Git |
| 重复复检 | 仅扫描允许目录的临时解析脚本（无新依赖） | 目标业务重复块消除；剩余为调用方 props/回调或非本批次目标的其他模块既有模式 |
| 隔离边界 | 检查隔离副本目录及文件列表 | 受保护目录/生成服务目录数量 0 |

### 10.2 九条业务链路执行情况

| 链路 | 覆盖方式 | 结果 |
| --- | --- | --- |
| A 报价及模板 | 页面级 Vitest：查询/筛选/分页/页长/删除/末页回退/权限/金额日期三语言 | 通过（组件级，未真实浏览器） |
| B 商品及团队分页 | 页面/Pager/Filters 组件测试：查询、分页边界、固定页长、筛选、下拉选中、键盘模拟 | 通过（组件级） |
| C 成本项与收款账户 | 页面+弹窗测试：列表/筛选/新增/编辑/等待保存/失败重试/权限/缓存 | 通过（组件级，Mock 服务） |
| D 销售薪资与代理发放 | 页面测试：列表/筛选/统计/失败记录/关联付款/权限/生成、补发相关组件 | 通过（组件级，Mock 发放） |
| E 付款单与报销单 | 详情新增测试 + 原财务测试：员工/财务视图、流水、账户/余额权限、空态、无新增请求 | 通过（组件级，Mock 服务） |
| F 问题单 | 组件/表单/弹窗测试 + 既有 shared 校验：损失、赔偿、扣款、上限、载荷回填 | 通过（组件级，Mock 服务） |
| G 订单完结/修订 | 两弹窗原有 25 用例 + 共享字段回归 | 通过（组件级，Mock 服务） |
| H SKU 选择 | 订单/共享选择器、分类、创建订单与 SkuSelect 测试：取消、去重、跨页、焦点恢复 | 通过（组件级） |
| I 公司账户及期初 | AccountFormModal/OpeningModals/账户页/详情测试：回填、冲突、失败、关闭保护、刷新 | 通过（组件级，Mock 服务） |

以上均为隔离环境 Mock 测试/组件回归，不等同于真实后端端到端或真实浏览器验证。

## 第十一章：遗留问题及下一批建议

1. `ProblemForm`/`ProblemModals`、发放/结算等页面仍有较高 JSX 复杂度；后续可继续在各自业务模块内抽小展示区，但不建议合并成万能组件。
2. 默认高并发全量测试存在 2 次时序超时（已有测试的 15 秒单测超时/1 秒 `findBy` 等待）；建议后续在稳定 CI 资源或独立测试脚本中统一评估测试并发与异步查询等待策略，保留全部断言。
3. 销售共享 UI/样式仍被财务、采购、团队跨模块引用，公共能力目录归位与兼容导出清理留待第三批。
4. 付款管理、问题单、销售订单、采购订单等大型页面的整体拆分留待第四批；本批次未扩大范围。
5. 真实浏览器 E2E、真实后端联调、财务真实写入（禁止）与隔离生产构建未执行；后续需在隔离且不引用受保护页面路由的构建/测试环境补充。
6. 新抽取公共实现仍有调用方事件 props 绑定重复；这属于业务差异边界，不建议继续抽象成模式开关。

## 第十二章：保护目录及操作边界

- 使用的允许范围：`src/pages/finance-manager/`、`src/pages/sales-manager/`、`src/pages/purchase-manager/`、`src/pages/product-manager/`、`src/pages/team-manager/`、`src/pages/website-config/` 中本批次相关文件；`src/components/`、`src/hooks/`、`src/utils/`、`src/models/` 中相关文件；`src/services/` 中财务/销售/采购/商品/团队/官网/认证/用户/相关系统附件手写模块；`src/locales/`、相关测试及本报告。
- 是否发生越界读取：未扫描、搜索、读取、修改、复制、格式化或测试 `vault-web/` 与 `src/pages/system-manage/`；所有搜索/重复检测/测试/静态检查均在明确白名单文件或隔离副本内执行。
- 是否发生间接类型检查越界：未发生。隔离副本中上述两个目录、`.umi`、`src/services/ant-design-pro/` 均不存在；隔离 `tsc` 仅使用本地 `@umijs/max` 类型 shim，未生成或解析指向受保护目录的引用。
- 是否修改后端 Java、设计文档：未修改；未读取/修改后端代码或设计文档内容；仅依据允许范围内的前端代码、测试和已有报告完成。
- 是否修改生成代码/执行生成命令：未修改 `src/services/ant-design-pro/`、`.umi`；未执行 `npm run openapi`、`npm run simple`。
- 是否升级依赖/修改 package：未执行安装/升级/移除依赖；未修改 `package.json`/`package-lock.json`。
- 是否执行 Git 提交/推送/重置/清理：未执行；未使用 `git add -f`；仅执行白名单路径的 Git 状态/差异/忽略检查。
- 是否保留原有用户修改：保留。批次开始时对允许工作树建立快照作为差异基线，未回退/覆盖既有工作区改动；未修改原优化计划、前五阶段报告和第一批整改报告。
- 测试文件、测试辅助/日志/结果仅保留本地忽略范围；未生成提交测试文件。工具临时分析脚本位于 `/tmp`，未写入生产代码目录。

## 第十三章：最终验收结论

**状态：2. 部分通过，存在明确遗留内容。**

已通过证据：

- 14 组已确认重复业务实现完成公共化并接入真实调用方；新公共实现均至少 2 个调用方，无“新建未使用”、新旧重复实现并存或通用 CRUD/万能组件。
- 原有金额精度、BigInt 校验、权限判断、接口参数、提交载荷、幂等/未知结果/缓存失效范围保持；仅 T06 记录并修复了损失为 0 时赔偿子 Radio 覆盖组禁用的交互缺陷。
- 第一批 11 项重要修复均通过专项或关联回归；全量允许范围 94 文件 / 649 用例在限并发下连续 3 次通过，无失败/跳过/todo；Biome、隔离 tsc、逐文件 antd lint、测试忽略检查、白名单 Git 检查通过。
- 未越界读取/修改受保护目录与生成代码，未修改后端/设计文档/依赖，未提交 Git。

未达到“全部通过”的原因：

- 未执行真实浏览器 E2E、真实后端联调、真实财务写入和隔离生产构建；全部功能回归为 Mock 服务的组件/集成测试。
- 默认高并发全量运行曾出现 2 次既有测试时序超时（限并发 3 次全通过，单测复跑通过），需在稳定 CI/隔离环境进一步观察，不宣称绝对无偶发时序风险。
