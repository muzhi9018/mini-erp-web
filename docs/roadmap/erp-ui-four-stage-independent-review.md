# Mini ERP 前端四阶段优化独立复核

**建议在修正销售订单人员筛选回显后，结束本轮大范围迁移。** 普通弹窗、表单、详情和选择器已大量采用原生能力，付款来源处理也确实减少了重复。仍有几处跨页面规则值得统一。样本代码量上升，不能据此宣称项目整体已净精简。继续按组件数量推动替换，收益有限。

## 依据与边界

- 按[最初精简计划](erp-ui-simplification.md#L3)的三个判断条件复核，即功能和权限等价、维护代码减少、请求不增加。对照本轮对话中的四份任务清单及此前同文件扫描计数。
- 仓库中定位到的同名文档属于早期五阶段。早期[阶段一](erp-ui-simplification-phase-1-report.md#L17)记录了分类查询和结算汇率复用，[阶段二](erp-ui-simplification-phase-2-report.md#L5)记录了佣金详情 Descriptions 试点回退，[阶段三](erp-ui-simplification-phase-3-report.md#L7)记录了发放列表反馈尚未归并，[阶段四](erp-ui-simplification-phase-4-report.md#L7)记录了复杂页面拆分暂缓。现在佣金详情已有四组 Descriptions，发放列表也已共用反馈组件，旧结论不能直接沿用。
- **本轮四份 DeepSeek Harness 实施报告原文未取得。** 本文独立核对代码落地情况，不代填实施方的完成状态、测试结果或累计净删行数。无法归因的行为不判为本轮引入的回归。
- 从本轮明确列出的文件、原计划直接链接及点名的相关组件生成精确白名单，去重后静态解析 **166 个非测试 TS/TSX 文件**，其中五大业务模块 133 个。核对 JSX 位置、导入、函数、重复代码片段和关键调用链，另只读查看部分相邻测试及安装包实现。未访问禁区，未修改业务文件，未运行测试、构建、浏览器或真实接口。
- 下列数字是样本内的源码位置。没有将当前 133 个业务文件和过去更大范围的统计相减。组件包装只计定义中直接使用的 JSX，页面复用次数另述。链接行号以复核时的工作区为准。

## 1. 最值得优先处理的一处行为风险

### 销售订单返回列表时，人员筛选可能生效但显示为空

**静态证据充分，尚未浏览器复现。** [列表初始化](../../src/pages/sales-manager/sales-order/index.tsx#L70)从 [orderFilters](../../src/models/orderFilters.ts#L9) 取回人员 ID，并将历史条件写入表单与已提交查询。重新挂载时，[ProfileFilter](../../src/pages/sales-manager/sales-order/ProfileFilter.tsx#L19) 自己保存的选项初始为空，[传给 Select 的值](../../src/pages/sales-manager/sales-order/ProfileFilter.tsx#L44) 却是 `value ? selected : undefined`。只有用户再次选择才调用 setSelected。即使选项接口已返回匹配人员，也没有据外部 ID 还原标签的逻辑。

- **表现**　按销售员或代理商查询，进入详情后返回。请求参数可能仍带人员 ID，筛选框却呈现未选择，用户容易误读结果。
- **最小处理**　让外部 ID 成为选择值的唯一依据。用已加载选项或与该 ID 匹配的已保存显示名回填。目标人员不在当前页时提供可识别回退，避免为每行发请求。保留权限、远程搜索、加载更多、清空和翻页恢复。同步整理[两处占位 onChange](../../src/pages/sales-manager/sales-order/index.tsx#L266)。
- **局部验证**　带非空销售员或代理商 ID 重新挂载，分别覆盖人员在第一页和不在第一页的情况。确认显示与请求一致，重置后两者都清空。现有[列表测试](../../src/pages/sales-manager/sales-order/index.test.tsx#L27)的 queryFor 固定返回第一页空条件，无法覆盖该路径。

## 2. 四阶段逐项落地核对

| 阶段 | 可直接确认的成果 | 尚余事项及判断 |
|---|---|---|
| 一 · 去重 | 六处目标已用 [useDirtyClose](../../src/hooks/useDirtyClose.ts#L12)，17 处指定财务消费点直接导入。原 25 处普通双按钮目标均已由 Modal 的 onOk 或 ModalForm 接管。报价与模板复用[删除后回页](../../src/pages/sales-manager/quotation/shared.tsx#L51)，图片复用[上传请求](../../src/pages/website-config/product-manager/productImageUpload.ts#L50)，[月份转换](../../src/pages/finance-manager/shared.tsx#L164)也已统一。 | 两个图片组件的拖拽事件仍重复。产品状态条保留原 Button 组。含汇总、只读、条件操作的 footer 保留有明确理由。 |
| 二 · 表单及详情 | [订单成本](../../src/pages/sales-manager/sales-order/SalesOrderCostModal.tsx#L82)、[供应商](../../src/pages/purchase-manager/supplier/SupplierFormModal.tsx#L204)、[问题单补充](../../src/pages/sales-manager/problem-order/modals/SupplementModal.tsx#L100)使用 ModalForm。[报销凭证](../../src/pages/finance-manager/reimbursement-order/ReimbursementOrderSupplementModal.tsx#L100)使用 Descriptions 和 Form.Item。[佣金详情](../../src/pages/finance-manager/commissions/CommissionDetailModal.tsx#L100)及销售订单[基础信息](../../src/pages/sales-manager/sales-order/detail/SalesOrderBasicInfo.tsx#L50)和[收货信息](../../src/pages/sales-manager/sales-order/detail/index.tsx#L285)已迁移。 | 供应商有多处并行读取表单值的逻辑。财务和产品基础资料包装仍相近，遮罩和布局差异真实存在。修改密码已经使用 Form.Item，可保持。 |
| 三 · 列表及选择 | [佣金](../../src/pages/finance-manager/commissions/CommissionList.tsx#L282)、[采购](../../src/pages/purchase-manager/purchase-order/index.tsx#L415)、[销售](../../src/pages/sales-manager/sales-order/index.tsx#L182)均用 QueryFilter。两类佣金用受控 ProTable。[对账](../../src/pages/finance-manager/company-account/AccountReconciliationPanel.tsx#L76)、[模板](../../src/pages/sales-manager/shared/TemplateChooser.tsx#L107)、[报价转订单](../../src/pages/sales-manager/sales-order/index.tsx#L589)、报价 SKU 及两种订单选择器均使用 Table。 | 两种订单选择器仍有相同筛选及回显状态。原计划还提到独立的销售订单 SKU，第三阶段的具体写入范围只包含共享报价 SKU。两者不能视为同一组件。 |
| 四 · 架构收尾 | [付款页](../../src/pages/finance-manager/payment-order/index.tsx#L359)从六个来源结果容器缩减为按类别各一个 Map，向[子组件](../../src/pages/finance-manager/payment-order/components/PersonnelPaymentsTab.tsx#L180)传入已去重的 rows 和查询结果。来源 ID 校验已归入[付款工具](../../src/pages/finance-manager/payment-order/paymentOrderFilters.ts#L47)。[身份 Hook](../../src/hooks/useUserScopeKey.ts#L4)有 10 个目标调用点，原财务入口[兼容导出](../../src/pages/finance-manager/role.ts#L11)保留。销售空状态共用 [hasFilters](../../src/pages/sales-manager/sales-order/index.tsx#L106)。 | 付款页权限撤销时的[取消及移除查询](../../src/pages/finance-manager/payment-order/index.tsx#L214)、页签按需详情和子组件权限判断仍在。跨模块财务工具与采购 UI 依赖仍集中。没有据此断言运行时权限切换已验证。 |

## 3. 原生组件利用率与实际精简收益

五大核心模块白名单中直接出现 7 处 ProTable、10 处 Table、3 处 QueryFilter、5 处 ModalForm、46 处 Form.Item、12 处 Descriptions。仍有 46 处 GridTable、20 处独立 Paginator、106 处 Field、48 处 Fact。各类组件职责不同，不以两组数量计算替换率。

- 核对到的 7 处核心业务 ProTable 均由 dataSource 提供数据，未见同一表格同时配置 request 和 dataSource。两种订单选择器已用 [onSelect 直接拿记录](../../src/pages/sales-manager/problem-order/ProblemOrderPickerModal.tsx#L300)及[受控单选](../../src/pages/purchase-manager/purchase-order/OrderPickerModal.tsx#L260)。默认回显匹配仍有用途。
- 48 处 Fact 完全集中在[销售完结展示](../../src/pages/sales-manager/sales-order/SalesOrderCompletionPanel.tsx#L806)的 25 处和[发放详情](../../src/pages/finance-manager/payouts/PayoutDetail.tsx#L382)的 23 处。先比较一个简单静态分组，用 Descriptions 能省布局代码再推广。付款跳转、权限、条件展示不宜套入统一配置系统。
- [产品状态筛选](../../src/pages/product-manager/product/index.tsx#L117)仍用三个 Button 和数量提示，可尝试 Segmented。若需额外映射全部状态、手写样式及键盘兼容，保留现状。独立 [Paginator](../../src/components/Paginator/index.tsx#L19) 已使用原生 Pagination。

### 同文件历史采样对比

依据本轮对话中阶段开始前已读取的同路径文件行数，按相同换行计数与当前工作区对比。只反映两个时间点的文件长度差，不代表提交归因。不同时间段存在重叠，不能纵向相加。

| 基准及样本 | 到当前的变化 | 解读 |
|---|---:|---|
| 第二阶段前的 7 个文件 | +16 行 | 成本 +5，供应商 −13，问题单补充 +4，报销补充 +5，佣金详情 +9，订单基础信息 +5，订单详情 +1。原生校验和字段管理减少了手写状态，未获得整体净删行。 |
| 第三阶段前的 8 个文件 | +158 行 | 佣金 +53，对账 +14，问题单选择器 +22，采购选择器 +21，模板 +13，报价 SKU +17，销售列表 +17，采购列表 +1。列配置、类型和保留交互占了部分新增代码。 |
| 第四阶段前的局部对比 | −66 行、−15 行 | 佣金 −40、两个选择器各 −13，已计入上一行。付款入口 −20、人员页签 −1、付款工具 +6，三个付款文件净减 15 行。 |

**结论**　可确认的收益是状态和交互规则趋于集中。第二、三阶段样本并未显示净减行。第一阶段未取得完整同口径基线，不能用计划估计数抵扣，也不能推算整个项目的净增减。

## 4. 仍值得处理的重复代码

按业务风险与收益排序。以下仅为复核建议。

| 优先级 | 代码证据 | 最小可行优化与边界 |
|---|---|---|
| 高 · 结算规则 | [销售完结 113–161](../../src/pages/sales-manager/sales-order/SalesOrderCompletionModal.tsx#L113) 与 [订单修订 294–363](../../src/pages/sales-manager/sales-order/SalesOrderRevisionModal.tsx#L294) | 两处都处理结算金额精度及范围、账户、时间截止点、汇率、附件和共同提交字段。共用解析与校验，保留原错误顺序、零金额、截止时刻和附件条件。修订专有版本号、手工成本、原因、预览及幂等流程留在原页。最值得避免的是未来只改一端的规则。 |
| 高 · 图片排序 | [轮播图 194–222](../../src/pages/website-config/product-manager/ProductCarouselImages.tsx#L194) 与 [详情图 233–260](../../src/pages/website-config/product-manager/ProductDetailImages.tsx#L233) | 上传已合并，拖拽开始、悬停、按 key 找索引、结束清理仍各写一份。优先复用拖放索引及清理，或小型同目录事件处理。保留轮播图重置位置、详情图定位、禁用态和键盘移动。 |
| 中 · 工资与代理发放 | [工资列表](../../src/pages/finance-manager/sales-payroll/index.tsx#L74)、[代理发放](../../src/pages/finance-manager/agent-payout/index.tsx#L72)、[已有 PayoutRowActions](../../src/pages/finance-manager/payouts/shared.tsx#L322) | 两页已经复用筛选、反馈和底部，但恢复、保存、应用、重置的状态管理依旧并行。第 464/518 行也重复推导三种付款动作。先把相同判断归入现有行操作逻辑，再按收益考虑共用列表状态。保留不同存储键、人员字段、单号、查询和预览权限。 |
| 中 · 两种订单选择器 | [问题单 52–101](../../src/pages/sales-manager/problem-order/ProblemOrderPickerModal.tsx#L52) 与 [采购 39–88](../../src/pages/purchase-manager/purchase-order/OrderPickerModal.tsx#L39) | 关键词、销售员、状态、币种、重置、默认匹配和确认过程相同。原生行选择已精简。若仍要合并，仅共用筛选状态或默认匹配，避免配置整张表。问题单有四种状态、方向键和应收金额回退，采购仅两种状态且用订单总额。 |
| 中 · 问题单扣成 | [问题单表单](../../src/pages/sales-manager/problem-order/ProblemForm.tsx#L807) 与 [财务确认](../../src/pages/sales-manager/problem-order/modals/FinanceConfirmModal.tsx#L397) | 已用 DeductionFields，父级仍重复四段“赋值并标脏”。可在现有组件边界合并一次变更通知。保留各自摘要、初始化和只读规则，不重写整张表单。 |
| 低 · 金额与弹窗 | [财务共享文件](../../src/pages/finance-manager/shared.tsx#L185)、[期初调整](../../src/pages/finance-manager/company-account/AdjustOpeningModal.tsx#L191)、[退款](../../src/pages/finance-manager/fund-transaction/RefundModal.tsx#L321) | cny 与 cny6 可共用分组及负号处理，保留不同输入舍入和精度。原因、备注字段高度相似，凭证必填规则不同。避免引入通用金融表单。 |

## 5. 过度重构与原生替代的取舍

1. **佣金列表还可以局部收敛。** [共同类型](../../src/pages/finance-manager/commissions/CommissionList.tsx#L64)、共用分页和跳转已归并；[两个调用分支](../../src/pages/finance-manager/commissions/CommissionList.tsx#L403)仍重复传入同一组属性，且对数据做两次分支类型断言。[查询构造](../../src/pages/finance-manager/commissions/CommissionList.tsx#L74)先判断再重复规范化月份，[提交](../../src/pages/finance-manager/commissions/CommissionList.tsx#L169)又规范化一次。建议把月份转换集中到参数边界，每个字段一次，复用必要的表格属性；保留两类金额列和跳转权限，避免再包一层通用 ProTable。
2. **供应商表单仍保留多套取值步骤。** [第 53–101 行](../../src/pages/purchase-manager/supplier/SupplierFormModal.tsx#L53)全量 watch 后合并初值、逐字段计算新增和编辑 dirty，再从 form 取数。可以按六个确定字段对照初值，提交与预览用同一个经验证的值快照。银行字段比较仍按原规则 trim，账号必须保留前导零。不要用 touched 替代恢复原值判断。
3. **两个 SKU 选择器要分开判断。** [报价 SKU](../../src/pages/sales-manager/shared/SkuPicker.tsx#L100)已用 Table，手写选择列支持再次点击取消和跨币种限制。另一个[销售订单 SKU](../../src/pages/sales-manager/sales-order/SkuPicker.tsx#L129)仍用 GridTable、Checkbox 与外部分页，是遗漏的原生化候选。订单模式允许缺价或币种不符时选中并提示补价，不能复用报价模式的禁选规则。建议只评估 Table + 受控多选，保留已选对象、顺序、库存及缩略图。
4. **跨模块依赖有所改善，仍有公共能力放在页面层。** 核心样本中有 34 个非财务文件从 `@/pages/finance-manager/shared` 导入内容，其中 25 个导入 cny。另有 24 个非采购文件依赖 `@/pages/purchase-manager/shared/ui`。例如[付款人员页签](../../src/pages/finance-manager/payment-order/components/PersonnelPaymentsTab.tsx#L15)从采购取付款状态和路由，而[采购共享 UI](../../src/pages/purchase-manager/shared/ui.tsx#L6)又引入财务页面凭证及金额工具。这是模块间双向依赖，并未证明存在运行时文件循环。优先归位无 UI 的金额、版本冲突和幂等工具，再评估付款专属展示归属。不要直接拿 [money](../../src/utils/money.ts#L9) 替换 cny，两者币种符号和精度不同。
5. **不要继续机械合并。** [财务](../../src/pages/finance-manager/shared.tsx#L101)和[产品](../../src/pages/product-manager/shared.tsx#L45)基础资料弹窗有重复，但遮罩、宽度、布局、文案不同。每种已有两个调用场景，继续保留有依据。[问题单草稿](../../src/pages/sales-manager/problem-order/index.tsx#L117)与已提交条件、[资金流水](../../src/pages/finance-manager/fund-transaction/FundLedgerList.tsx#L66)的服务端与本地分页、付款页签独立状态均有业务用途。未证明无调用者的转发文件保留。
6. **原生列表仍有一处请求成本。** [报价模板第 80–94 行](../../src/pages/sales-manager/quotation-template/index.tsx#L80)为显示行数按每个模板版本读取详情。默认每页 10 条，冷缓存且版本键不同的情况下，代码可触发 1 次列表和最多 10 次详情查询。已有版本缓存，当前未测网络次数。若要消除首次逐行请求，优先确认列表接口能否提供行数。前端单独改 Table 无法补全这个字段。

## 6. 建议的收尾顺序

1. 先处理人员筛选回显，验证返回列表、清空和重查时标签、ID 与结果一致。
2. 若继续精简，优先合并销售完结与修订的共同结算规则，以及轮播图和详情图的拖放处理。分别对照输入输出和排序结果，保持页面专有行为。
3. 其余事项随对应业务维护。只有在删去的重复代码超过新增配置、原有行为可核对时，才继续迁移。无需再组织全项目原生化或正式验收。

<details>
<summary>本次源码白名单（166 个精确相对路径，不含测试、报告和依赖 API）</summary>

~~~text
src/components/Field/index.style.ts
src/components/Field/index.tsx
src/components/GridTable/index.style.ts
src/components/GridTable/index.tsx
src/components/Paginator/index.style.ts
src/components/Paginator/index.tsx
src/components/Panel/index.tsx
src/components/QueryStatus/index.tsx
src/components/RightContent/AvatarDropdown.tsx
src/components/RightContent/ChangePasswordModal.tsx
src/components/WorkspacePage/index.style.ts
src/components/WorkspacePage/index.tsx
src/hooks/useDirtyClose.ts
src/hooks/useUnsavedChanges.ts
src/hooks/useUserScopeKey.ts
src/models/orderFilters.ts
src/pages/finance-manager/VoucherUpload.tsx
src/pages/finance-manager/agent-payout/index.tsx
src/pages/finance-manager/commissions/CommissionDetailModal.tsx
src/pages/finance-manager/commissions/CommissionList.tsx
src/pages/finance-manager/commissions/PayoutStatusTag.tsx
src/pages/finance-manager/company-account/AccountFormModal.tsx
src/pages/finance-manager/company-account/AccountReconciliationPanel.tsx
src/pages/finance-manager/company-account/AdjustOpeningModal.tsx
src/pages/finance-manager/company-account/ConfirmOpeningModal.tsx
src/pages/finance-manager/company-account/OpeningModals.tsx
src/pages/finance-manager/company-account/ReconciliationModal.tsx
src/pages/finance-manager/company-account/detail.tsx
src/pages/finance-manager/company-account/index.tsx
src/pages/finance-manager/cost-item/index.tsx
src/pages/finance-manager/dirtyClose.tsx
src/pages/finance-manager/fund-transaction/AppendVoucherModal.tsx
src/pages/finance-manager/fund-transaction/CorrectModal.tsx
src/pages/finance-manager/fund-transaction/FundActionModals.tsx
src/pages/finance-manager/fund-transaction/FundDetailModal.tsx
src/pages/finance-manager/fund-transaction/FundLedgerList.tsx
src/pages/finance-manager/fund-transaction/RefundModal.tsx
src/pages/finance-manager/fund-transaction/ReverseModal.tsx
src/pages/finance-manager/fund-transaction/index.tsx
src/pages/finance-manager/fund-transaction/shared.tsx
src/pages/finance-manager/fund-transaction/useAccountFilterOptions.ts
src/pages/finance-manager/payment-account/index.tsx
src/pages/finance-manager/payment-order/ExecutePaymentModal.tsx
src/pages/finance-manager/payment-order/SelectSupplierPaymentModal.tsx
src/pages/finance-manager/payment-order/UnknownResolveModal.tsx
src/pages/finance-manager/payment-order/components/CompensationTab.tsx
src/pages/finance-manager/payment-order/components/PaymentOrderParts.tsx
src/pages/finance-manager/payment-order/components/PaymentOrderTable.tsx
src/pages/finance-manager/payment-order/components/PersonnelPaymentsTab.tsx
src/pages/finance-manager/payment-order/components/SupplierPayablesTab.tsx
src/pages/finance-manager/payment-order/detail/index.tsx
src/pages/finance-manager/payment-order/index.tsx
src/pages/finance-manager/payment-order/payable-detail/index.tsx
src/pages/finance-manager/payment-order/paymentListState.ts
src/pages/finance-manager/payment-order/paymentOrderFilters.ts
src/pages/finance-manager/payment-order/pendingExecution.ts
src/pages/finance-manager/payouts/GenerateModal.tsx
src/pages/finance-manager/payouts/PayoutActionModal.tsx
src/pages/finance-manager/payouts/PayoutDetail.tsx
src/pages/finance-manager/payouts/SupplementModal.tsx
src/pages/finance-manager/payouts/listState.ts
src/pages/finance-manager/payouts/path.ts
src/pages/finance-manager/payouts/shared.tsx
src/pages/finance-manager/refresh.ts
src/pages/finance-manager/reimbursement-order/ReimbursementOrderReviewModal.tsx
src/pages/finance-manager/reimbursement-order/ReimbursementOrderSupplementModal.tsx
src/pages/finance-manager/reimbursement-order/detail/index.tsx
src/pages/finance-manager/reimbursement-order/index.tsx
src/pages/finance-manager/role.ts
src/pages/finance-manager/sales-order-payment/ProviderRefundModal.tsx
src/pages/finance-manager/sales-order-payment/index.tsx
src/pages/finance-manager/sales-payroll/index.tsx
src/pages/finance-manager/shared.tsx
src/pages/product-manager/index.style.ts
src/pages/product-manager/product-category/index.tsx
src/pages/product-manager/product-unit/index.tsx
src/pages/product-manager/product/CombinationPicker.tsx
src/pages/product-manager/product/ImageEditor.tsx
src/pages/product-manager/product/SkuDraftRows.tsx
src/pages/product-manager/product/index.tsx
src/pages/product-manager/shared.tsx
src/pages/product-manager/useProductCategories.ts
src/pages/product-manager/utils.ts
src/pages/purchase-manager/purchase-order/CancelPurchaseOrderModal.tsx
src/pages/purchase-manager/purchase-order/CostReconcileModal.tsx
src/pages/purchase-manager/purchase-order/OrderPickerModal.tsx
src/pages/purchase-manager/purchase-order/PurchaseOrderBasicFields.tsx
src/pages/purchase-manager/purchase-order/PurchaseOrderFormModal.tsx
src/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal.tsx
src/pages/purchase-manager/purchase-order/PurchaseOrderReceiptModal.tsx
src/pages/purchase-manager/purchase-order/PurchaseOrderReviewModal.tsx
src/pages/purchase-manager/purchase-order/UnlinkOrderModal.tsx
src/pages/purchase-manager/purchase-order/detail/index.tsx
src/pages/purchase-manager/purchase-order/index.tsx
src/pages/purchase-manager/shared/ui.tsx
src/pages/purchase-manager/supplier/SupplierFormModal.tsx
src/pages/purchase-manager/supplier/index.tsx
src/pages/sales-manager/problem-order/ProblemForm.tsx
src/pages/sales-manager/problem-order/ProblemModals.tsx
src/pages/sales-manager/problem-order/ProblemOrderPickerModal.tsx
src/pages/sales-manager/problem-order/components/CompensationFields.tsx
src/pages/sales-manager/problem-order/components/DeductionFields.tsx
src/pages/sales-manager/problem-order/components/LossAmountFields.tsx
src/pages/sales-manager/problem-order/create/index.tsx
src/pages/sales-manager/problem-order/detail/index.tsx
src/pages/sales-manager/problem-order/edit/index.tsx
src/pages/sales-manager/problem-order/index.tsx
src/pages/sales-manager/problem-order/lossSources.ts
src/pages/sales-manager/problem-order/modals/ArrangeCompensationModal.tsx
src/pages/sales-manager/problem-order/modals/CloseProblemModal.tsx
src/pages/sales-manager/problem-order/modals/FinanceConfirmModal.tsx
src/pages/sales-manager/problem-order/modals/ReconfirmModal.tsx
src/pages/sales-manager/problem-order/modals/SupplementModal.tsx
src/pages/sales-manager/problem-order/modals/VoidProblemModal.tsx
src/pages/sales-manager/problem-order/shared.tsx
src/pages/sales-manager/quotation-template/TemplateEditor.tsx
src/pages/sales-manager/quotation-template/detail/index.tsx
src/pages/sales-manager/quotation-template/index.tsx
src/pages/sales-manager/quotation-template/shared.tsx
src/pages/sales-manager/quotation/QuotationEditor.tsx
src/pages/sales-manager/quotation/QuotationPaper.tsx
src/pages/sales-manager/quotation/index.tsx
src/pages/sales-manager/quotation/shared.tsx
src/pages/sales-manager/sales-order/ProfileFilter.tsx
src/pages/sales-manager/sales-order/SalesOrderActions.tsx
src/pages/sales-manager/sales-order/SalesOrderCompletionModal.tsx
src/pages/sales-manager/sales-order/SalesOrderCompletionPanel.tsx
src/pages/sales-manager/sales-order/SalesOrderCompletionPreview.tsx
src/pages/sales-manager/sales-order/SalesOrderCostModal.tsx
src/pages/sales-manager/sales-order/SalesOrderPaymentModal.tsx
src/pages/sales-manager/sales-order/SalesOrderProblemPanel.tsx
src/pages/sales-manager/sales-order/SalesOrderPurchasePanel.tsx
src/pages/sales-manager/sales-order/SalesOrderRevisionModal.tsx
src/pages/sales-manager/sales-order/SalesOrderRevisionPreview.tsx
src/pages/sales-manager/sales-order/SkuPicker.tsx
src/pages/sales-manager/sales-order/completionShared.tsx
src/pages/sales-manager/sales-order/detail/SalesOrderBasicInfo.tsx
src/pages/sales-manager/sales-order/detail/index.tsx
src/pages/sales-manager/sales-order/index.tsx
src/pages/sales-manager/sales-order/model.ts
src/pages/sales-manager/sales-order/shared.tsx
src/pages/sales-manager/shared/SkuPicker.tsx
src/pages/sales-manager/shared/TemplateChooser.tsx
src/pages/sales-manager/shared/model.ts
src/pages/sales-manager/shared/style.ts
src/pages/sales-manager/shared/ui.tsx
src/pages/team-manager/Filters.tsx
src/pages/team-manager/Profiles.tsx
src/pages/team-manager/shared.tsx
src/pages/website-config/category-manager/CategoryForm.tsx
src/pages/website-config/category-manager/index.tsx
src/pages/website-config/product-manager/ProductCarouselImages.tsx
src/pages/website-config/product-manager/ProductDetailImages.tsx
src/pages/website-config/product-manager/ProductForm.tsx
src/pages/website-config/product-manager/index.tsx
src/pages/website-config/product-manager/productImageUpload.ts
src/pages/website/home/index.tsx
src/pages/website/products/detail/index.tsx
src/pages/website/products/index.tsx
src/services/finance/companyAccount.ts
src/services/finance/companyAccountReconciliation.ts
src/utils/date.ts
src/utils/draftGuard.ts
src/utils/error.ts
src/utils/money.ts
src/utils/string.ts
~~~

</details>
