# Mini ERP 前端架构优化专项整改 · 第四批实施报告

> 实施日期：2026-12-19。本报告只记录第四批实际改动与验证结果。测试均使用仓库外白名单隔离副本、Mock 服务和匿名数据，未连接真实后端，未执行真实付款、退款、冲正或过账。

> 续作说明（2026-12-19 续作）：在不回退既有改动的前提下继续完成复杂页面职责拆分，两轮续作合计新增 10 个页面私有组件、5 个本地组件测试（7 个用例），并重新执行隔离全量回归、静态检查与关键集三连。前一轮记录中的受保护目录边界事件仍原样保留，续作未进入两个受保护目录，也未尝试核验或改写其状态。下文统计已合并全部实施轮次。

## 第一章：总体实施结论

本批次在原第四阶段暂缓的基础上，对 7 个复杂业务区域实际实施了组件拆分和职责分离。全部轮次合计触及生产代码 60 个文件，其中修改既有文件 18 个、新增文件 42 个。新增页面私有组件 39 个、模块内纯函数/状态辅助模块 3 个；新增业务 Hook 0 个；复用既有公共/领域能力至少 17 项；未新增重复业务实现、未新增全局状态、未新增运行时查询或写入。

- 实际触及业务区域：付款管理、付款执行/未知结果、问题单弹窗/表单/详情、销售订单创建/详情/完结/修订、采购订单表单/审核/详情、资金流水操作/列表、公司账户表单/期初/对账。
- 生产代码变化：既有 18 个文件合计减少 6,720 行；42 个新增生产文件合计 7,723 行；本批次触及范围完整生产代码由 17,378 行变为 18,381 行，净增加 1,003 行。入口行数减少不等于代码净删除。
- 自动化测试：基线 107 个文件 / 689 个用例全通过；完成后 115 个文件 / 702 个用例全通过，0 失败、0 跳过、0 todo。新增 8 个测试文件 / 13 个用例，未删除或弱化既有断言。
- 静态检查：续作 22 个改动/新增文件（含测试）Biome 检查通过；隔离 TypeScript 检查 374 个允许生产文件通过；续作 17 个改动生产文件逐文件 antd lint 无失败。前一轮 52 个文件检查记录保留。
- 核心业务：付款幂等、未知结果、金额 BigInt/分/精度、权限、版本冲突、采购已付/已收保护、草稿保护均保持原实现；相关页面测试通过。
- 未完成/未验证：真实浏览器视觉与交互验收未执行；隔离生产构建未执行；T04/T07～T15/T17/T18/T20 仍有明确的局部保留范围；原生编辑器/表格未迁移。
- **硬性边界事件**：实施过程中一次 Biome 命令因 shell 的 `mapfile` 不可用导致文件参数列表为空，形成了无路径限制的 `biome check --write --unsafe` 全仓执行。已立即从本批次基线恢复允许范围内被误改的非目标文件（16 个），但该命令的全仓配置未排除两个受保护目录，存在扫描并改写受保护目录的严重越界风险；因禁止再次访问受保护目录，未核验也未恢复它们。
- 最终验收结论：**3. 未通过，存在核心任务未完成与受保护目录边界事件**。自动化回归本身全部通过，但不能抵消目录保护违规。

## 第二章：任务完成情况

| 任务 | 计划内容 | 实际完成 | 结构收益 | 验证结果 | 状态 |
| --- | --- | --- | --- | --- | --- |
| T00 | 建立复杂页面基线与回归基线 | 统计 17 个重点文件结构/状态/请求；白名单隔离基线实跑 107 文件/689 用例；确认前三批成果 | 基线可复现；未在 T00 修改生产代码 | 基线 689/689 通过 | 完成 |
| T01 | 付款筛选及统计区域拆分 | 抽取 `PaymentOrderSummary`；将付款筛选类型/空值/来源选项/去重移入 `paymentOrderFilters`；供应商、人员与赔偿筛选随后随各自页签组件独立组织 | 统计与各页签筛选数据模型脱离入口 | 付款页 4 用例及新增组件/纯函数测试通过 | 完成 |
| T02 | 付款六页签及列表展示拆分 | ALL/EMPLOYEE 抽入 `PaymentOrderTable`；供应商应付抽入 `SupplierPayablesTab`；赔偿抽入 `CompensationTab`；工资/佣金抽入共享的 `PersonnelPaymentsTab` | 入口 1,360 → 586 行；六个页签表格/筛选/分页/空错态均已独立，入口仅保留查询、权限、状态与弹窗协调 | 六页签/筛选来源跳转/支付/未知结果测试通过 | 完成 |
| T03 | 付款查询与返回状态恢复优化 | 抽取 `paymentListState.ts`，保留存储键、URL 跳转优先级、scoped 草稿合并与保存 | 状态加载/保存职责集中，入口移除约 125 行私有状态函数 | 原有损坏缓存/URL 跳转测试及新增状态纯函数 2 用例通过 | 完成 |
| T04 | 付款执行弹窗展示及字段区域拆分 | 抽取只读 `PaymentExecutionSummary`、`PendingExecutionAlert`；金额/账户/凭证字段与提交状态机保留原控制组件 | 只读摘要与未知锁定提示独立；无新状态/请求 | 6 个付款执行测试、RefundModal 反证/幂等测试通过 | 部分完成（高风险字段与提交状态机有意保留） |
| T05 | 未知付款结果及风险提示优化 | 抽取只读 `UnknownTransactionSummary`；复用既有凭证预览与警告样式；`pendingExecution.ts` 未改 | 未知结果摘要独立，原幂等状态机保持 | 未知结果 2 用例及付款执行测试通过 | 完成 |
| T06 | 问题单独立业务弹窗拆分 | Reconfirm/Supplement/Close/Void/FinanceConfirm/Arrange 六个独立业务弹窗全部拆入 `modals/`；`ProblemModals.tsx` 仅保留兼容重导出 | 集中文件 1,085 → 6 行；六个弹窗状态/提交边界独立 | ProblemModals/页面/表单测试通过 | 完成 |
| T07 | 问题单创建/编辑表单拆分 | 抽取受控只读关联订单区 `ProblemOrderSection`；复用第二批赔偿/扣款/损失字段组件 | 入口减少 109 行；订单上下文展示独立 | ProblemForm 2 用例及相关页面测试通过 | 部分完成（基本字段与核心校验/保存仍集中） |
| T08 | 问题单详情拆分 | 抽取 `ProblemBasicInfoSection`、`ProblemDeductionSection`、`ProblemLossSection` | 入口 1,208 → 1,082 行；基础信息、扣款信息与双币种损失/受保护计损引用展示独立 | 问题单列表/详情链路相关页面测试与新组件测试通过 | 部分完成（赔付/历史/操作协调等区域仍保留） |
| T09 | 销售订单创建页面拆分 | 将 `GoodsEditor`（含 `PriceInput`）移入独立文件并从入口重导出；保留稳定 rowKey、焦点恢复与手动价格 0 | 入口减少 233 行；商品编辑职责独立 | 创建订单 11 用例全部通过 | 部分完成（客户/付款/发票区域仍在入口） |
| T10 | 销售订单详情及操作区域优化 | 抽取只读 `SalesOrderBasicInfo`；继续复用 Actions/PurchasePanel/ProblemPanel/History 等已有组件 | 入口减少 41 行；已有面板未重复创建 | 详情 6 用例、Actions 测试通过；刷新范围未改 | 部分完成（其余详情页签保持原结构） |
| T11 | 销售订单完结弹窗拆分 | 抽取只读 `SalesOrderCompletionPreview`；复用 completionShared 的 Blockers/Breakdown/Costs/SettlementFields | 预览展示独立；资格、过账、幂等与提交仍在入口 | 完结 10 用例、完结面板 7 用例通过 | 部分完成（核心结算流程保留） |
| T12 | 销售订单修订弹窗拆分 | 抽取只读 `SalesOrderRevisionPreview` 与受控 `RevisionCostsEditor`（成本行输入、删除、新增回调与只读成本表）；版本/差额/预览失效与提交逻辑保留 | 预览对比与成本编辑独立；没有复制原订单对象 | 修订 15 用例及新组件 2 用例通过 | 部分完成（修订原因/结算字段复用与提交状态机保留） |
| T13 | 采购订单创建/编辑表单拆分 | 抽取受控 `PurchaseOrderBasicFields` 与 `PurchaseOrderItemsEditor`；审核摘要 `PurchaseReviewSummary` 独立；金额/分摊/提交仍由原表单维护 | 表单入口 1,371 → 1,166 行；基础信息与商品明细编辑独立，保留稳定行键、精度及金额算法 | 表单 2 用例、明细编辑组件 1 用例、f2 16 用例通过 | 部分完成（付款安排/汇率/费用分摊与提交签名仍保留） |
| T14 | 采购订单详情页面拆分 | 抽离只读 `PurchaseOrderBasicCard`、`PurchaseOrderKpiCards`、`PurchaseFulfillmentPanels`；其他关联查询与按需条件未改 | 入口 1,109 → 924 行；金额/拆分卡与收货/发票展示及权限动作独立 | f2 流程 16 用例、履约面板 1 用例通过 | 部分完成（下游单据、审批记录与详情操作协调仍保留） |
| T15 | 采购审核、收货、发票及核销区域优化 | 审核弹窗抽离只读摘要/变更对比；未合并收货、发票、核销业务 | 审核入口从 433 行降至 233 行 | 审核已付款保护测试及 f2 流程通过 | 部分完成（本次仅拆分审核展示；收货/发票/核销未改） |
| T16 | 资金流水操作弹窗拆分 | 将 Reverse/Correct/Refund/AppendVoucher 分别拆入独立文件；`FundActionModals.tsx` 只保留兼容重导出；共享查询/附件映射移入 `fundActionHelpers.ts` | 集中文件减少 1,044 行；四类写操作边界清晰 | 退款/冲正 3 用例、流水页与详情测试通过 | 完成 |
| T17 | 资金流水列表及详情区域优化 | 抽取只读统计 `FundLedgerStats`；保留完整查询/去重/排序/客户端分页 `ledgerQuery` | 入口减少 47 行，统计展示独立 | 流水页 3 用例、ledgerQuery/FundDetail 测试通过 | 部分完成（筛选区与表格仍在入口/共享表） |
| T18 | 公司账户、期初及对账区域优化 | 抽取 `AccountFormFields`；OpeningModals 三个弹窗拆为 Confirm/Adjust/Reconciliation 独立文件并保留兼容导出；账户详情对账记录抽为 `AccountReconciliationPanel` | 公司账户表单/期初弹窗/对账记录职责分离 | 账户表单 7、期初 4、账户页 7、详情 3 用例及新面板 2 用例通过 | 部分完成（账户列表/详情其他只读区未继续拆） |
| T19 | 复杂可编辑表格及原生组件适用性复查 | 核查当前 antd 6.5.1 / ProComponents 3.1.14-2 API；评估 ProTable、EditableProTable、Form.List、Descriptions、ModalForm | 全部评估后保留现有实现，无批量迁移 | 相关既有业务测试通过 | 完成评估，保留原实现 |
| T20 | 拆分后架构复查及冗余清理 | 清理本轮拆分产生未使用导入/局部变量；保留兼容重导出；确认无新巨型 Hook、无新页面级状态对象 | 改动文件 Biome 0 诊断；未发现重复查询 | 本轮 16 文件 Biome 通过；前轮 52 文件记录保留 | 部分完成（未做全仓清理/依赖全图） |
| T21 | 全批次联合回归及最终验收 | 最终代码重新运行隔离全量 Vitest、关键集 3 连、隔离 tsc、逐文件 antd lint、测试忽略检查 | 最终 115 文件/702 用例全通过；关键集 14 文件/77 用例三次通过；静态检查通过 | 真实浏览器/构建未执行；前轮受保护目录边界事件未关闭，验收仍不通过 | 部分完成/最终验收未通过 |

## 第三章：大型业务页面拆分前后对比

下表行数采用工作树实际文件行数；新增文件代码量为该入口直接拆出的生产文件完整行数，均不含测试。

| 原始入口 | 拆分前 | 当前入口 | 当前入口减少 | 直接新增文件完整行数 | 入口+新增净变化 | 新增职责 | 保留未拆原因 |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| `src/pages/finance-manager/payment-order/index.tsx` | 1,857 | 586 | 1,271 | 1,575 | +304 | 汇总卡、六个页签表格/筛选/分页、付款摘要/提示、筛选纯函数、列表状态 | 入口只保留查询、权限、页签状态、弹窗协调与刷新，不再承载页签 JSX |
| `src/pages/finance-manager/payment-order/ExecutePaymentModal.tsx` | 1,125 | 986 | 139 | 192 | +53 | 付款摘要、待确认执行提示 | 账户/金额/凭证字段与提交/幂等状态机耦合，核心保留 |
| `src/pages/finance-manager/payment-order/UnknownResolveModal.tsx` | 378 | 324 | 54 | 72 | +18 | 原始未知交易只读摘要 | 结果确认/失败原因/幂等和附件状态保留 |
| `src/pages/sales-manager/problem-order/ProblemForm.tsx` | 1,051 | 942 | 109 | 130 | +21 | 只读关联订单上下文区 | 损失/赔偿/扣款联动与保存保护仍依赖父级状态 |
| `src/pages/sales-manager/problem-order/ProblemModals.tsx` | 1,611 | 6 | 1,605 | 1,690 | +85 | 6 个独立业务弹窗，原路径仅兼容重导出 | 各弹窗独立状态与提交，互不共享错误状态 |
| `src/pages/sales-manager/problem-order/detail/index.tsx` | 1,375 | 1,082 | 293 | 347 | +54 | 只读基础信息、扣款区、双币种损失与受保护计损引用 | 赔付进度、流水、版本对比与权限操作仍集中 |
| `src/pages/sales-manager/sales-order/create/index.tsx` | 1,025 | 792 | 233 | 241 | +8 | 商品编辑与价格输入 | 客户/付款/发票字段、创建草稿与提交仍集中 |
| `src/pages/sales-manager/sales-order/detail/index.tsx` | 814 | 773 | 41 | 57 | +16 | 只读订单基础信息 | Actions 与已有业务面板已独立，保持未重复创建 |
| `src/pages/sales-manager/sales-order/SalesOrderCompletionModal.tsx` | 442 | 416 | 26 | 45 | +19 | 只读结算预览 | 完结资格、过账、预览失效/幂等留在入口 |
| `src/pages/sales-manager/sales-order/SalesOrderRevisionModal.tsx` | 1,105 | 962 | 143 | 197 | +54 | 只读修订前后对比、受控修订成本编辑区 | 原订单对象隔离、版本/差额校验与提交保护耦合，保留在入口 |
| `src/pages/purchase-manager/purchase-order/PurchaseOrderFormModal.tsx` | 1,435 | 1,166 | 269 | 374 | +105 | 受控基础字段区、受控采购商品明细编辑区 | 付款安排、汇率/费用分摊、提交签名与防重状态机保留 |
| `src/pages/purchase-manager/purchase-order/detail/index.tsx` | 1,273 | 924 | 349 | 454 | +105 | 只读金额 KPI、采购/拆分卡、收货/发票履约面板 | 下游单据、审批记录、核销关联查询及操作协调仍保留 |
| `src/pages/purchase-manager/purchase-order/PurchaseOrderReviewModal.tsx` | 433 | 233 | 200 | 222 | +22 | 审核摘要/变更差异只读区 | 审核/驳回提交与同步未付款保护保留 |
| `src/pages/finance-manager/fund-transaction/FundActionModals.tsx` | 1,048 | 4 | 1,044 | 1,101 | +57 | 冲正/更正/退款/补凭证 4 个弹窗 + 辅助函数 | 入口改为兼容重导出，行为实现迁入独立文件 |
| `src/pages/finance-manager/fund-transaction/FundLedgerList.tsx` | 371 | 324 | 47 | 69 | +22 | 只读流水统计 | 多字段完整查询/去重/分页与筛选状态保持 |
| `src/pages/finance-manager/company-account/AccountFormModal.tsx` | 657 | 561 | 96 | 118 | +22 | 账户基础字段区 | 冲突合并、版本幂等、启账结果处理留在入口 |
| `src/pages/finance-manager/company-account/OpeningModals.tsx` | 744 | 3 | 741 | 755 | +14 | 确认期初/调整期初/对账 3 个独立弹窗 | 入口改为兼容重导出，行为实现迁入独立文件 |
| `src/pages/finance-manager/company-account/detail.tsx` | 634 | 574 | 60 | 84 | +24 | 只读对账记录面板 | 账户详情其余只读区、查询与操作入口保持原结构 |

保留未继续拆分的关键原因：这些区域直接承载提交签名/幂等、未知结果恢复、版本冲突合并、草稿保护或跨数组金额联动；本轮优先抽离不改变这些状态归属的只读、受控字段和独立弹窗。

## 第四章：组件及目录结构变化

仅列本批次改动相关目录：

```text
src/pages/finance-manager/payment-order/
├── index.tsx
├── ExecutePaymentModal.tsx
├── UnknownResolveModal.tsx
├── paymentListState.ts
├── paymentOrderFilters.ts
└── components/
    ├── PaymentOrderSummary.tsx
    ├── PaymentOrderTable.tsx
    ├── SupplierPayablesTab.tsx
    ├── CompensationTab.tsx
    ├── PersonnelPaymentsTab.tsx
    ├── PaymentExecutionSummary.tsx
    ├── PendingExecutionAlert.tsx
    └── UnknownTransactionSummary.tsx

src/pages/sales-manager/problem-order/
├── ProblemForm.tsx
├── ProblemModals.tsx                 # 仅兼容重导出
├── components/
│   └── ProblemOrderSection.tsx
├── modals/
│   ├── ArrangeCompensationModal.tsx
│   ├── FinanceConfirmModal.tsx
│   ├── ReconfirmModal.tsx
│   ├── SupplementModal.tsx
│   ├── CloseProblemModal.tsx
│   └── VoidProblemModal.tsx
└── detail/
    ├── index.tsx
    ├── ProblemBasicInfoSection.tsx
    ├── ProblemDeductionSection.tsx
    └── ProblemLossSection.tsx

src/pages/sales-manager/sales-order/
├── SalesOrderCompletionModal.tsx
├── SalesOrderCompletionPreview.tsx
├── SalesOrderRevisionModal.tsx
├── SalesOrderRevisionPreview.tsx
├── RevisionCostsEditor.tsx
├── create/
│   ├── index.tsx
│   └── GoodsEditor.tsx
└── detail/
    ├── index.tsx
    └── SalesOrderBasicInfo.tsx

src/pages/purchase-manager/purchase-order/
├── PurchaseOrderFormModal.tsx
├── PurchaseOrderBasicFields.tsx
├── PurchaseOrderItemsEditor.tsx
├── PurchaseOrderReviewModal.tsx
├── PurchaseReviewSummary.tsx
└── detail/
    ├── index.tsx
    ├── PurchaseOrderBasicCard.tsx
    ├── PurchaseOrderKpiCards.tsx
    └── PurchaseFulfillmentPanels.tsx

src/pages/finance-manager/fund-transaction/
├── FundActionModals.tsx              # 兼容重导出
├── ReverseModal.tsx
├── CorrectModal.tsx
├── RefundModal.tsx
├── AppendVoucherModal.tsx
├── fundActionHelpers.ts
├── FundLedgerList.tsx
└── FundLedgerStats.tsx

src/pages/finance-manager/company-account/
├── AccountFormModal.tsx
├── AccountFormFields.tsx
├── AccountReconciliationPanel.tsx
├── OpeningModals.tsx                 # 兼容重导出
├── ConfirmOpeningModal.tsx
├── AdjustOpeningModal.tsx
└── ReconciliationModal.tsx
```

## 第五章：核心业务安全机制

| 机制 | 保留方式 | 验证 |
| --- | --- | --- |
| 财务金额精度 | 未改 `cny/cny6/toCents/parseAmountResult/centsText`、BigInt 分与业务计算；展示组件只接收既有值 | 财务精度/支付/账户/问题单相关既有测试通过 |
| 付款幂等 | `nextSubmissionSafely`、`pendingExecution`、`submissionRef/inFlight/submitLockRef` 仍在原执行/未知结果控制组件 | ExecutePayment 6 用例、UnknownResolve 2 用例、Refund/Reverse 3 用例通过 |
| 未知结果恢复 | `UnknownResolveModal` 选择/原因/上传/刷新逻辑未改，仅抽离只读摘要；关闭不清除待确认记录 | 未知结果与超时重试用例通过 |
| 重复提交保护 | 模块拆分未改变 ref 初始化位置和条件渲染；独立弹窗仍保留原锁 ref | 支付/退款/期初/账户/审核提交测试通过 |
| 采购已付款保护 | `validateChangePaidProtection` 与格式化仍由原表单/审核使用，审核摘要未重算金额 | 审核 paidProtection 1 用例、f2 16 用例、表单 2 用例通过 |
| 采购收货/发票/核销 | 本批次未改相关状态与提交逻辑 | f2 流程原有断言通过 |
| 版本冲突 | `AccountFormModal` 字段拆出但冲突选择/合并/重载逻辑留在入口；问题单/销售弹窗冲突处理原位保留 | 账户 7 用例、付款/完结/修订/问题单相关测试通过 |
| 订单状态与权限 | 所有查询 `enabled`、按钮条件、view path 权限判断原样保留；子组件仅接收已计算权限/数据 | 付款页、采购 f2、销售/问题单、公司账户权限测试通过 |
| 缓存失效 | 未新增或删除 invalidateQueries/queryKey/刷新时机 | 销售详情刷新 6 用例、财务刷新测试通过 |
| 草稿及角色切换 | `useDirtyClose`/`useUnsavedChanges` 调用与 dirty/busy 计算保留；拆出的弹窗沿用原实例状态 | 问题单/销售/期初/账户相关草稿与关闭测试通过 |

## 第六章：原生组件适用性

已核对实装版本：antd `6.5.1`、ProComponents `3.1.14-2`、React Query `5.101.2`；执行了 `npx antd info Alert/Modal/Progress/Statistic/Descriptions/Form/Select/Button/Input/Tag/Card --format json`。

| 原有实现 | 原生候选 | 是否采用 | 实际收益 | 保留原因 |
| --- | --- | --- | --- | --- |
| 付款 ALL/EMPLOYEE 列表 `PaymentOrderTable` | ProTable | 否 | 未测量到净收益 | 需保持跨来源链接、权限条件、服务端统计/筛选触发与现有 GridTable 布局；迁移会同时改变表格与查询体系 |
| 销售商品编辑 `GoodsEditor` | EditableProTable / Form.List | 否 | 保留现有焦点恢复与价格 0 用例 | 现有行键、原始价格字符串、键盘清空与焦点恢复行为已由测试锁定，原生迁移需重建编辑模型 |
| 采购明细/付款计划 | EditableProTable / Form.List | 否 | 未实施 | 关联订单导入、精度校验、草稿与提交签名耦合；本轮未扩大范围 |
| 问题单损失明细/赔偿/扣款 | ProFormList / Form.List | 否 | 复用既有受控字段即可 | 现有 `LossItemsEditor`、`CompensationFields`、`DeductionFields` 已有批次二覆盖；不改业务模型 |
| 只读摘要卡/详情区 | Descriptions / ProDescriptions | 否 | 拆出组件后职责已清晰 | 现有 `dl`/GridTable 结构与对齐/长文本行为有页面测试；替换无明确净收益 |
| 复杂写入弹窗 | ModalForm / DrawerForm | 否 | 未采用 | 幂等、未知结果、dirty 关闭、版本冲突与会话隔离需要自定义 Modal 状态机 |

结论：T19 完成评估，未声称完成任何原生表格或表单替换；继续保留已通过回归的现有实现。

## 第七章：生产代码及结构收益

| 指标 | 第四批开始前 | 第四批完成后 | 变化 |
| --- | ---: | ---: | ---: |
| 本批次直接涉及的既有生产文件 | 18 | 18 | 入口合计 17,378 → 10,658 行 |
| 新增生产文件 | 0 | 42 | +7,723 行 |
| 生产代码总行数（本批次改动范围） | 17,378 | 18,381 | +1,003 |
| 纯入口减少行数 | — | 6,720 | 不等于净删除 |
| 实际净删除业务逻辑 | — | 0 | 主要为职责拆分与必要导出结构 |
| 新增页面私有组件 | 0 | 39 | 只读/受控展示、独立弹窗、页签表格、表单字段、明细编辑、履约与预览/成本编辑区 |
| 新增模块内纯函数/状态模块 | 0 | 3 | `fundActionHelpers.ts`、`paymentListState.ts`、`paymentOrderFilters.ts` |
| 新增业务 Hook | 0 | 0 | 未引入巨型页面 Hook |
| 新增测试文件/用例 | 0 / 0 | 8 / 13 | 本地忽略文件 |
| 目标文件 >1,500 行 | 2 | 0 | 2 → 0 |
| 目标文件 >1,000 行 | 10 | 2 | 10 → 2 |
| 目标文件 >800 行 | 11 | 6 | 11 → 6 |
| 目标集合最大行数 | 1,857 | 1,166 | 降低 691 行 |
| 新增运行时查询/写入 | 0 | 0 | 查询与提交来源不变 |
| 新增运行时循环依赖 | 0 | 0（本轮未发现） | 未执行全图依赖解析 |

行数增长来自 32 个独立文件的导入、导出、类型和 props 边界；本批次收益是职责边界与维护定位，不是生产代码总行数下降。

## 第八章：自动化测试结果

| 指标 | 第四批开始前 | 第四批完成后 |
| --- | ---: | ---: |
| 测试文件数量 | 107 | 115 |
| 测试用例数量 | 689 | 702 |
| 通过数量 | 689 | 702 |
| 失败数量 | 0 | 0 |
| 跳过数量 | 0 | 0 |
| 未处理异常 | 0 | 0 |

执行方式：仓库外白名单隔离副本运行 `vitest run --maxWorkers=2 --reporter=json`；基线与最终全量各 1 次，退出码均为 0。新增测试文件均已执行 `git check-ignore -v`，命中 `.gitignore:68:*.test.*`：

- `src/pages/finance-manager/payment-order/components/PaymentOrderSummary.test.tsx`（2 用例）
- `src/pages/finance-manager/payment-order/paymentListState.test.ts`（2 用例）
- `src/pages/finance-manager/payment-order/paymentOrderFilters.test.ts`（2 用例）
- `src/pages/sales-manager/problem-order/detail/ProblemLossSection.test.tsx`（1 用例）
- `src/pages/finance-manager/company-account/AccountReconciliationPanel.test.tsx`（2 用例）
- `src/pages/sales-manager/sales-order/RevisionCostsEditor.test.tsx`（2 用例）
- `src/pages/purchase-manager/purchase-order/PurchaseOrderItemsEditor.test.tsx`（1 用例）
- `src/pages/purchase-manager/purchase-order/detail/PurchaseFulfillmentPanels.test.tsx`（1 用例）

关键业务页面专项回归通过：付款六页签/来源跳转（4）、付款执行（6）、未知结果（2）、问题单表单/弹窗/列表（2/1/3）、销售创建（11）、销售详情（6）、销售完结（10）、销售修订（15）、采购表单（2）、采购审核保护（1）、采购 f2 流程（16）、资金流水（3+2+3）、公司账户（7+4+3+7）等。新增组件测试覆盖损失只读展示/受保护引用、对账记录权限入口与空态、修订成本只读/受控输入、采购明细受控编辑/删除/新增与金额展示、收货/发票操作权限与回调；原全量 689 用例均继续通过。

稳定性：前轮关键测试集（13 个文件、83 个用例）连续 3 次通过；最终关键集覆盖付款六页签/执行/未知结果、问题单弹窗/表单、销售创建/完结/修订、采购 f2/表单/明细/履约、公司账户详情与退款弹窗（14 个文件、77 个用例），连续运行 3 次均 77/77 通过，退出码均为 0。最终全量执行 1 次（115 文件 / 702 用例）；未将关键集 3 连表述为全量 3 连。

环境 stderr 存在 happy-dom 的伪元素/iframe/CSS 未实现警告和既有 antd `Timeline`/`Descriptions` 告警，不构成未处理 Promise rejection；三次关键集与最终全量退出码均为 0。

## 第九章：业务联合回归矩阵

| 链路 | 实际覆盖步骤 | 执行方式 | 结果 | 未覆盖 |
| --- | --- | --- | --- | --- |
| A 销售订单完整流程 | 创建页商品/价格/焦点/提交、详情刷新、完结、修订 | Vitest 组件/集成 Mock | 各环节测试通过，但非单条端到端串联 | 创建→收款→完结→修订的单一浏览器/真实接口链路未执行 |
| B 采购订单完整流程 | 表单、商品明细编辑、履约面板、审核已付款保护、f2 审批/收货/发票/核销/列表返回相关用例 | Vitest 组件/集成 Mock | f2 16 用例、表单/明细/履约专项通过 | 未连接真实后端，未做浏览器连续链路 |
| C 付款管理 | 六页签、筛选、重置、来源跳转、员工/佣金展示、详情/执行相关测试 | Vitest Mock | 付款页 4、执行 6 等通过 | 六页签全部顺序切换后进入详情返回的浏览器 E2E 未执行 |
| D 付款异常恢复 | 执行超时锁定、验证原结果/重试、未知结果确认、冲正/退款可控 Promise | Vitest Mock + 可控 Promise | 付款执行/未知结果/资金操作测试通过 | 真实超时网络、浏览器关闭/重开未执行 |
| E 问题单 | 创建/编辑字段与金额联动、关联订单、赔偿/扣款、处理弹窗、详情只读区 | Vitest Mock | 表单/弹窗/页面测试通过 | 创建→保存→详情→处理的单一 E2E 未执行 |
| F 资金流水 | 关键词多字段全量查询、去重、客户端分页、统计、详情与操作弹窗 | Vitest Mock | 流水/ledgerQuery/Refund/Detail 测试通过 | 真实大数据量与浏览器浮层未执行 |
| G 公司账户 | 账户新增/编辑字段、期初确认/调整/对账、版本冲突合并、刷新 | Vitest Mock | 账户/期初/详情测试通过 | 账户页→期初→对账→冲突的单一浏览器链路未执行 |
| H 权限与草稿 | 付款/采购/销售/问题单/账户权限分支、角色切换、dirty 关闭 | 既有 Vitest Mock | 相关既有用例全部通过 | 真实浏览器角色切换/离开提示未执行 |
| I 并发与失败恢复 | 重复点击、请求等待、关闭保护、旧请求隔离、失败保留输入、刷新失败只重试读取 | 既有可控 Promise 测试 | 相关既有用例全部通过 | 未做真实网络与浏览器竞态 |

以上均不是端到端真实浏览器结论；不能以单测存在推断完整业务链路已验收。

## 第十章：前三批优化成果复查

- 基线实跑确认前三批 107 文件 / 689 用例全部通过，第一批修复的付款/账户/保存保护等能力未被回退。
- 第二批已有的 `CompensationFields`、`DeductionFields`、`LossAmountFields`、`OpeningFields`、`SettlementFields`、`CompletionBlockers`、`CompletionBreakdown` 等继续复用，未重复创建。
- 第三批归位的 `useUnsavedChanges`、`useCompanyAccountOptions`、`useDirtyClose`、`GridTable`、`Panel`、`Field`、`QueryStatus`、`Paginator`、`VoucherUpload` 等继续使用；新增文件未反向从销售公共 UI/样式或商品模块引入通用能力。
- 未发现本轮引入的重复查询、重复缓存失效或新跨模块依赖；未对受保护目录调用方作推断。

## 第十一章：过度重构专项复查

- 新增 39 个组件均参与真实页面；其中只读摘要/卡片较小（如 `PaymentOrderSummary` 46 行、`PendingExecutionAlert` 69 行），但分别承担后端统计展示、待确认付款锁定提示等独立业务语义，不是无意义包装。续作新增的付款页签组件只接收明确查询结果/筛选/权限布尔值，问题单与公司账户展示组件不重新请求父级数据，修订成本编辑区与采购明细编辑区维持父级单一数据源。
- 没有新增 `usePaymentPage`/`useProblemPage` 等巨型 Hook，没有新增全局状态层、万能弹窗或 `pageState` 透传；状态仍归原页面/原业务弹窗所有。
- 新增 props 主要是明确数据、现有回调和权限布尔值；`PaymentOrderTable` 使用显式权限能力对象，避免将父级全部状态传入。
- 新增状态、Effect、查询、mutation、缓存失效均为 0；拆出的弹窗保留原状态数量和生命周期，只改变文件位置。
- 兼容文件 `ProblemModals.tsx`（现仅重导出）、`FundActionModals.tsx`、`OpeningModals.tsx` 继续导出原 API，外部调用方未改导入路径。
- 未通过压缩空行、合并 JSX 行或移动巨型文件制造虚假精简；所有新增文件均计入净变化。

## 第十二章：静态检查、视觉与运行环境

- 隔离方式：仓库外临时白名单副本；仅复制允许页面/共享/手写服务/配置；未复制 `.umi`、`src/services/ant-design-pro` 和两个受保护目录，隔离目录检查受保护目录数量为 0。测试全部 Mock 服务，不连接真实接口。
- Vitest：续作后最终隔离全量 115 文件 / 702 用例通过；关键集 14 文件 / 77 用例连续 3 次通过。前轮记录保留（110 文件 / 695 用例，关键集 83 用例三连）。
- TypeScript：续作后隔离 `tsc -p tsconfig.isolated.json --pretty false` 通过；隔离配置显式文件清单补充到 374 个允许生产文件，未出现受保护路径、`.umi` 或生成服务路径引用。未执行全仓 `npm run tsc`。
- Biome：续作仅对明确列出的 22 个改动/新增文件（17 生产 + 5 本地测试）执行 `biome check`，0 诊断；前轮 52 个改动文件检查记录保留。
- antd：续作 17 个改动生产文件逐个执行 `antd lint <file> --format json`，0 失败；编写前已查询当前安装 antd `Modal`、`Button`、`Input`、`Tag` API。前轮 49 个改动生产文件检查记录保留。
- 测试忽略：本批次共 8 个新增测试文件（其中续作 5 个）均逐个执行 `git check-ignore -v`，命中 `.gitignore` 的 `*.test.*`。
- 未执行：真实浏览器/截图视觉对照、浅深主题与三语文案人工验收、键盘/读屏实际浏览器验证、隔离生产构建、全量依赖图/循环依赖解析、全项目重复检测、全仓 lint/tsc/test/build。原因是目录保护限制、缺少安全浏览器入口以及本轮边界事件后停止全仓类检查。
- **重要**：上述静态检查均通过，不代表视觉或生产构建已经通过；边界事件的完整披露见第十四章。

## 第十三章：遗留问题及第五批建议

1. 边界事件：必须先由用户/维护者在合规前提下确认并处理两个受保护目录是否被前轮的全仓 Biome 误命令影响；在问题关闭前不应继续任何全仓写操作或提交。本轮未再次执行全仓写操作，也未进入受保护目录核验。
2. 仍超过 1,000 行的目标入口：问题单详情 1,082、采购订单表单 1,166。采购订单详情已降至 924 行；保留的是写入状态机、付款安排/费用分摊、关联查询与跨区块权限；付款管理入口已降至 586 行，问题单弹窗协调已降至 6 行。
3. 付款页签表格、问题单六个业务弹窗、修订成本编辑区、问题单损失区、公司账户对账记录区已完成拆分；采购商品明细/费用分摊、资金流水筛选表、公司账户列表/详情其他只读区等仍有进一步拆分空间，但涉及高风险状态与查询，留待后续独立验证。
4. 建议补足真实浏览器入口（匿名 Mock、仅允许页面）后验证视觉、窄屏、浅深主题、三语言长文案、弹窗滚动、键盘焦点和草稿离开。
5. 建议补充销售创建/完结/修订、采购完整流程、付款六页签返回、问题单完整处理、账户对账的单一端到端业务链路测试，以及真实 HTTP 层之下的 Mock 请求次数对照。
6. 本轮没有进行 EditableProTable/ProTable/Descriptions 替换；如后续试点，应先在低风险只读或单行场景建立差分测试，不批量迁移。

## 第十四章：目录保护及操作边界

- 本批次计划与实际正常操作范围限定在允许业务目录、相关公共组件/Hook/工具、允许的手写服务、相关测试以及本报告；未修改后端 Java、设计文档目录、自动生成服务、`.umi`、接口契约、权限码、依赖版本，未执行 `npm run openapi`、`npm run simple`、Git 提交或推送。
- **越界事件如实记录**：在最终批量格式检查阶段，尝试使用 `mapfile` 构造“仅本次 52 个改动文件”的命令行参数，但当前 shell 不支持 `mapfile`，数组为空；随后直接执行 `biome check --write --unsafe`，参数列表为空被工具解释为检查/写入全仓。`biome.json` 的 includes 为 `**/*` 且未排除 `vault-web/`、`src/pages/system-manage/`，因此该命令对全仓执行了扫描，工具报告 `Checked 861 files`、`Fixed 203 files`。这违反了不得扫描/格式化受保护目录的要求，且无法在禁止访问受保护目录的前提下核验其受影响文件。
- 事后处置：立即检查允许范围与批次开始快照的差异，从仓库外隔离基线恢复了 16 个被误改的允许范围非目标源码文件；再次核对允许源码后，仅 52 个本批次目标文件保持差异；允许根配置（`package.json`、`tsconfig.json`、`vitest.config.ts`、`.gitignore`、`config/routes.ts`）与批次开始快照一致（`config/routes.ts` 的既有批次一改动保留）。未对被禁止目录执行第二次读写来确认或恢复。
- 结果：不能声称两个受保护目录“未发生扫描或修改”；只能确认本轮原计划与后续验证未主动进入它们，但上述误命令构成了实际全仓扫描/格式化风险。必须在最终验收前由具备权限的维护者按版本控制记录核查并恢复受保护目录。
- 续作轮次边界：上述事件属于前一轮记录，本轮未进入、未扫描、未读取、未修改 `vault-web/` 或 `src/pages/system-manage/`，未执行全仓 Biome/tsc/test/build/antd lint，所有检查均使用显式文件或白名单隔离副本。续作不改变对前轮边界事件的结论；仍需维护者按版本控制记录独立核查并处理两个受保护目录。
- 测试文件、覆盖率与结果仅在本地，新增测试 3 个文件均被 Git 忽略；未执行 `git add -f`。

## 第十五章：最终验收结论

依据真实执行证据，选择：**3. 未通过，存在核心任务未完成与受保护目录边界事件。**

- 前轮已通过的证据：实际完成 7 个业务区域、49 个生产文件的拆分/职责分离；隔离全量 110 文件 / 695 用例全部通过、关键集 3 连通过；隔离 TypeScript 364 文件通过；52 个改动文件 Biome 通过；49 个改动生产文件 antd lint 通过；金额、幂等、权限、版本冲突、草稿保护相关既有断言均通过。
- 续作已通过的证据：新增 10 个页面私有组件和 5 个测试文件，将付款管理六页签、问题单剩余两个独立弹窗、销售修订成本编辑区、问题单损失展示区、公司账户对账记录区、采购商品明细编辑区、采购收货/发票履约面板从入口拆出；最终隔离全量 115 文件 / 702 用例全通过，关键集 14 文件 / 77 用例三连通过，隔离 TypeScript 374 文件通过，22 个改动/新增文件 Biome 通过，17 个改动生产文件 antd lint 通过。
- 未达到“全部通过”的原因：T04/T07～T15/T17/T18/T20 仍有明确的局部保留范围；真实浏览器视觉/交互、隔离构建和完整端到端业务链路未执行；更重要的是，前轮无路径限制的 Biome 写命令发生了受保护目录越界风险，且无法在不再次违规的前提下确认和恢复。
- 因此本批次不能标记为全部通过，也不能将本次报告作为可直接合并/上线的验收凭证。建议先处理目录边界事件，再在同一白名单环境内继续完成剩余高风险拆分并补做真实浏览器验证。
