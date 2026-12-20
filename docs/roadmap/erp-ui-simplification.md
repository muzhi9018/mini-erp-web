# 主应用精简计划 · Ant Design Pro 与业务复用

**建议先做三个独立改动。** 两个 SKU 选择器复用已有分类查询，合并销售订单保存后的重复刷新，用成本项验证 `ModalForm`。这三项分别验证复用、请求次数和原生表单的收益。普通列表先试供应商，付款执行和金额计算最后评估。

本次仅做静态审计。下文均为待实施建议，代码定位按扫描时工作树。除特别标明，页面路径相对 `src/pages/`。以功能、权限和交互等价为前提，按每次变更的实际净删行数和请求次数决定是否推广。

## 1. 扫描范围和依据

- 覆盖前端主应用手写页面、公共组件、模型、工具、handler、服务及入口，共 263 个 TS/TSX 文件，74,040 行。250 个实现文件做语法树统计，13 个声明文件参与文本比对。另核对路由、依赖、本地测试用例和已安装包实现。统计不含测试、语言包、独立样式表、生成代码、独立 Worker。未读取或修改 `vault-web/` 和 `src/pages/system-manage/`。主应用的 `src/pages/vault/` 是不同目录，未列为改造对象。
- 实装版本为 Ant Design Pro 工程 6.0.2、ProComponents 3.1.14-2、antd 6.5.1、Umi Max 4.6.75。用本地 antd CLI 核对组件属性，按允许的页面目录及公共组件分开跑了 12 次专项 lint，均无告警。专项检查无法识别手写表格或业务逻辑重复。
- 表格统计为 JSX 使用位置，Hook 为直接调用点。连续重复按去掉首尾空白、空行、单行注释等后的相同行计算，再逐段看业务差异。重复长度不等于可删行数。未跑全量构建、类型检查、测试、浏览器或后端联调，未验证运行时节省量。

| 业务模块 | 文件 | 行数 | GridTable | Paginator | Field | Modal | useQuery | useMutation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 财务 | 50 | 19,530 | 27 | 16 | 33 | 24 | 69 | 15 |
| 销售 | 51 | 21,101 | 29 | 13 | 89 | 25 | 57 | 11 |
| 采购 | 15 | 6,985 | 11 | 3 | 34 | 14 | 13 | 14 |
| 商品 | 19 | 6,264 | 0 | 0 | 0 | 8 | 8 | 0 |
| 团队 | 14 | 3,124 | 0 | 0 | 0 | 4 | 9 | 0 |

五个模块合计 57,004 行，直接使用 `ProTable` 和 `ModalForm` 的位置均为 0。商品和团队已有 8 处 antd `Table`。其余三个模块用了 67 处 `GridTable`，分布在 46 个文件。75 处 `Modal` 包括预览、确认和复杂流程，不能据此推算可迁移数量。

**已存在的复用入口**

- [WorkspacePage](../../src/components/WorkspacePage/index.tsx) 已在 44 个文件使用 58 次，内部就是 `PageContainer`。保留面包屑、标题、徽标和操作区。列表不要再嵌套一层页面容器或重复主按钮。
- [销售共享 UI](../../src/pages/sales-manager/shared/ui.tsx#L67) 已被销售之外 45 个文件直接导入，其样式被 38 个外部文件导入。这里的 `GridTable` 手写 HTML 表格，`Field` 手写标签和错误，`Paginator` 已经封装 antd 分页。先减少调用方，最后才迁移仍跨模块使用的内容，避免先搬再删。
- [官网商品列表](../../src/pages/website-config/product-manager/index.tsx#L307) 已用 `ProTable`、`params`、`actionRef`、`Access` 和分页映射。[官网分类表单](../../src/pages/website-config/category-manager/CategoryForm.tsx#L221) 已用 `ModalForm`。可参考组件组织方式，但保留各业务自己的页长、权限、缓存和提交格式。
- [佣金列表](../../src/pages/finance-manager/commissions/CommissionList.tsx#L86) 已共用筛选和统计，保留两套不同列。[发放详情](../../src/pages/finance-manager/payouts/PayoutDetail.tsx) 和 [发放列表状态](../../src/pages/finance-manager/payouts/listState.ts) 也已共用。销售薪资单、代理发放可沿用这个边界。

## 2. 原生组件替代清单

| 优先级与位置 | 建议替代 | 必须保留的行为 |
| --- | --- | --- |
| 第一批 · [成本项](../../src/pages/finance-manager/cost-item/index.tsx#L271)、[收款账户配置](../../src/pages/finance-manager/payment-account/index.tsx#L272) | `ModalForm<T>` + `ProFormText` / `ProFormTextArea`，用字段规则、初值、提交器接管输入状态、校验和底栏。先迁一个 | 名称去空白后必填，长度限制，空描述传 null。账户号为文本保留前导零，银行名称仍必填。编辑带 id 和 version，成功才关闭，失败原输入和错误提示仍在 |
| 第一批 · [供应商](../../src/pages/purchase-manager/supplier/index.tsx#L35) | 最适合验证 `ProTable` 搜索表单。名称、联系人为查询字段，其余列 `search: false`，操作用 `valueType: 'option'`，移除重复输入状态、手写表头行与分页 | 输入不查，回车或查询才应用，重置回第一页。保留停用提示、版本冲突、采购应付与付款缓存刷新。供应商编辑涉及同步未付单据，保留原确认流程 |
| 第二批 · [成本项列表](../../src/pages/finance-manager/cost-item/index.tsx#L39)、[账户列表](../../src/pages/finance-manager/payment-account/index.tsx#L38) | 受控 `ProTable` + `ProColumns<T>`，状态与来源复用 `valueEnum`，原有即时筛选可用受控表单配 `onValuesChange`。试点不能保持触发时机时先关内置搜索 | 两页均随输入变更回第一页。成本项缓存含 locale，采购来源只读，启停权限分别是 `:change-status` 与 `:status`。保留确认、版本和下拉选项刷新 |
| 第二批 · [商品单位](../../src/pages/product-manager/product-unit/index.tsx#L181)、[商品分类](../../src/pages/product-manager/product-category/index.tsx#L308) | 将简单的 `Modal + Form` 收为 `ModalForm`，排序用 `ProFormDigit`。分类树沿用 `Tree`，单位列表沿用本地筛选 | 单位只在新增时提交 code，保留排序 0、保存中关闭限制、分类父子约束与选中节点。接口返回全量数据，不新增服务端分页 |
| 第二批 · [商品分页](../../src/pages/product-manager/product/index.tsx#L320)、[团队分页](../../src/pages/team-manager/shared.tsx#L353)、[团队筛选](../../src/pages/team-manager/Filters.tsx#L85) | antd `Pagination` 的 simple、itemRender、showTotal 或 `Table.pagination`。先改公共 Pager 的内部，能净删才推广到下拉内 | 商品默认 6、可选 6/10/20、切换回第一页、300ms 搜索、展开行及区间文本。团队保留三类单位、读屏页码、翻页时下拉不失焦。简洁模式若不能复现区间或选项文案，保留外部页长选择 |
| 第二批 · [报价](../../src/pages/sales-manager/quotation/index.tsx#L134)、[模板](../../src/pages/sales-manager/quotation-template/index.tsx#L134) | `ProTable` 接管列表及两套近似页脚。没有迁移时不另造第三种分页器 | 两页默认 10、可选 5/10/20。保留关键字防抖、无效日期不发请求、模板个人/公共范围、删除末行回退 |
| 第二批 · [佣金详情](../../src/pages/finance-manager/commissions/CommissionDetailModal.tsx#L93)、[发放详情](../../src/pages/finance-manager/payouts/PayoutDetail.tsx#L384)、销售订单详情及完结面板 | 4 份局部 `Fact`、93 处使用。普通键值组试 antd `Descriptions.items`，已有 Pro 列定义可共享时用 `ProDescriptions`。统计区试 `Statistic.formatter` | 先按权限裁剪数据项，再渲染。保留跨列、空值、长文本、链接、币别与六位精度。单纯替换后代码更长则保留已有布局 |
| 第三批 · 两类订单选择器、两类 SKU 选择器 | `Table.rowSelection`、`onRow`、受控分页。跨页选择用稳定键，需要时 `preserveSelectedRowKeys` | 键和完整选中对象都要保留。单选、多选、替换、当前订单回显、双击确认、币种冲突各按原页执行。禁止仅用当前页记录反查所有已选项 |
| 暂缓 · 含编辑行的报价、模板、采购、收货与发票 | 仅对独立可保存的行考虑 `EditableProTable`。统一整单提交的动态字段可评估 `Form.List` | 当前涉及整单试算、原始小数文本、跨行校验、行键、焦点和未保存草稿。未证明等价前保留。客户报价纸张及打印表格独立维护 |

### 两种取数方式只能选一种

1. **现有 ERP 列表优先保留 React Query。** 使用受控 `dataSource`、`loading`、`pagination.current/pageSize/total`，搜索提交或重置更新原查询参数。普通列表用稳定主键、`options={false}`、`dateFormatter="string"`，保持 15 条的原页面继续用 15。保留重试入口和旧数据处理。分页不要绑定两个发请求的回调。
2. **独立且无需共享缓存的列表可用 `ProTable.request`。** 参照官网配置页，将 current 映射到 pageNum，返回 records 对应的 data、total 和 success，保存后 `actionRef.reload()`。原本依赖 `invalidateQueries` 的页面，先列全刷新来源再决定是否切换。不得在同一张表上再保留第二个列表请求。
3. 本地核对依据为 `@ant-design/pro-components/es/table/Table.js` 的 120–159、303–336 行，及 `form/layouts/ModalForm/index.js` 的 37–74 行。后者取消时会调用 setOpen(false)，不能只在 onCancel 里弹确认。表单用受控开关，`modalProps.destroyOnHidden`，异步提交等待真实结果，成功返回 true，失败返回 false。用 `useMutation` 时等待 `mutateAsync`，保留角色切换期间的写入检测。

## 3. 合并与抽取清单

### 可以先做的局部复用

| 位置与证据 | 最小改动 | 回归重点 |
| --- | --- | --- |
| [订单 SKU](../../src/pages/sales-manager/sales-order/SkuPicker.tsx#L29)、[报价 SKU](../../src/pages/sales-manager/shared/SkuPicker.tsx#L45) 都重复了 [useProductCategories](../../src/pages/product-manager/shared.tsx#L66) | 两处直接调用已有 Hook。若不希望引入商品表单依赖，将原 Hook 单独放在商品模块并保留原导出 | 查询键、权限、无权限不请求、分类层级一致。商品分类和单位管理页本身没有相同的 enabled 条件，不能直接套用 |
| [采购录入](../../src/pages/purchase-manager/purchase-order/PurchaseOrderFormModal.tsx#L352)、[审核](../../src/pages/purchase-manager/purchase-order/PurchaseOrderReviewModal.tsx#L89) 的 formatViolation 连续相同 26 行 | 放入采购 shared/ui，传入已有翻译函数。保留 shared/model 的校验 | 逐项验证垫付、直付、员工、供应商、账期及阶段金额提示 |
| [销售完结](../../src/pages/sales-manager/sales-order/SalesOrderCompletionModal.tsx#L41) 与 [修订](../../src/pages/sales-manager/sales-order/SalesOrderRevisionModal.tsx#L56) 的 validRate 完全相同 | 放在已有 completionShared 中。第二步才考虑共用结算账户、金额、汇率和备注字段 | 允许空值，非空正数最多六位小数，保留上界。团队的提成率含义不同。预览、冲突检查和修订提交分别保留 |
| [报价计算](../../src/pages/sales-manager/shared/model.ts#L40)、[订单计算](../../src/pages/sales-manager/sales-order/model.ts#L24) 的 scaled 与 decimalText 等价 | 只共用非负定点数解析和输出，保留原调用签名与导出。先对两组现有用例跑差分测试 | 前导零、超整数位、超精度、scale 为 0、非法格式。折扣、税额、分摊、舍入及财务有符号金额保持各自规则 |
| [期初及对账](../../src/pages/finance-manager/company-account/OpeningModals.tsx#L70) 第 70、329、580 行及 [公司账户](../../src/pages/finance-manager/company-account/AccountFormModal.tsx#L166) | 4 处改用已有 [useDirtyClose](../../src/pages/finance-manager/dirtyClose.tsx#L5)，传入 dirty 或 uncertain、submitting、onClose。已有 26 个调用点 | 已修改或结果未知时确认，提交中不可关闭，保存成功后解除拦截。保留 inFlight、冲突合并及对账预览。收款审核用的是订单文案，不能直接换成财务文案 |
| [付款页](../../src/pages/finance-manager/payment-order/index.tsx#L154) 第 190–215 与 248–273 行完全相同 | 无缓存和缓存读取异常共用同一段默认状态与 URL 跳转合并逻辑 | 逐个测合法缓存、空值、损坏、存储禁用、深链覆盖及身份切换。保留独立页码和筛选草稿 |

### 值得独立成组件的功能

1. **销售薪资与代理发放的统计和筛选区，优先级最高。** [销售薪资 464–618](../../src/pages/finance-manager/sales-payroll/index.tsx#L464) 与 [代理发放 514–668](../../src/pages/finance-manager/agent-payout/index.tsx#L514) 有 152 行连续相同，另有 34 行相同的行操作及页脚。先提取 `PayoutSummary` 与 `PayoutFilters`，沿用 `payouts/listState.ts`、`payouts/path.ts`，四个汇总值继续来自后端。筛选可用 `QueryFilter`，必须能恢复未提交草稿。按财务身份显示人员筛选。分别保留薪资补发、代理预览差额、独立缓存前缀与付款跳转来源。
2. **问题单的赔偿、扣款和差额。** [ProblemForm 882–948](../../src/pages/sales-manager/problem-order/ProblemForm.tsx#L882) 与 [ProblemModals 430–496](../../src/pages/sales-manager/problem-order/ProblemModals.tsx#L430) 相同 67 行，1041–1072 与 552–583 另有 32 行相同。沿用 `LossItemsEditor`，把赔偿和扣款字段分组，父级继续管理校验、额度核实、清空和 dirty。另将 [重新确认](../../src/pages/sales-manager/problem-order/ProblemModals.tsx#L777) 与 [详情](../../src/pages/sales-manager/problem-order/detail/index.tsx#L530) 的差额表合并。保留未核实、零损失、可赔为零、带符号差额和已排付款限制。
3. **付款流水的员工视图。** [付款详情 544](../../src/pages/finance-manager/payment-order/detail/index.tsx#L544) 与 [报销详情 408](../../src/pages/finance-manager/reimbursement-order/detail/index.tsx#L408) 共用只含时间、金额绝对值、凭证的 `EmployeePayoutTable`。财务视图可复用 [PayoutTransactionsTable](../../src/pages/finance-manager/payouts/shared.tsx#L198) 的列，仅在账户回退、备注、入账时间和状态一致时合并。员工视图使用字段白名单，不能靠 CSS 隐藏敏感列。
4. **官网商品图片上传。** [单图 135](../../src/pages/website-config/product-manager/ProductForm.tsx#L135)、[轮播 53](../../src/pages/website-config/product-manager/ProductCarouselImages.tsx#L53)、[详情图 52](../../src/pages/website-config/product-manager/ProductDetailImages.tsx#L52) 共用 JPG/PNG、5 MB 校验和上传回调。沿用 `Upload.beforeUpload/customRequest`、`Form.List.move`，共用附件 ID 校验、错误和上传计数收尾。轮播与详情图可共用拖放处理。保留单图替换、轮播重置、详情定位、键盘移动及上传中禁保存。财务凭证沿用 `VoucherUpload`。
5. **订单选择弹窗。** [采购选择](../../src/pages/purchase-manager/purchase-order/OrderPickerModal.tsx#L35)、[问题单选择](../../src/pages/sales-manager/problem-order/ProblemOrderPickerModal.tsx#L47) 共用筛选、选择回显和分页交互。用原生表格后仍明显重复才抽取受控筛选区。接口、人员查询权限、scopeKey、订单可选范围与覆盖明细确认保留在各自页面。
6. **列表操作折叠。** [采购 ActionCell](../../src/pages/purchase-manager/shared/ui.tsx#L217) 和 [销售 SalesOrderActions](../../src/pages/sales-manager/sales-order/SalesOrderActions.tsx#L153) 都处理超过三项的操作。可复用按钮和 Dropdown 展示层。详情直显一项、普通列表直显两项，保留禁用原因、危险操作、键盘焦点恢复和业务排序。权限和操作生成仍由各业务处理。
7. **付款页六个页签。** [付款页](../../src/pages/finance-manager/payment-order/index.tsx#L281) 1,909 行，有 12 个直接查询点和 4 套表格渲染。沿用现有 Tabs，先抽第 663、1238 行附近的状态筛选及第 912、1459、1704 行附近的操作展示。再按汇总/员工、供应商、人员、赔偿四组维护列。汇总和员工已经共用 renderPaymentTable，薪资和佣金已经共用 renderPersonnelTable。保留供应商多阶段选择、未知状态复核和后端角标统计。

### 跨模块状态和服务

- **销售订单刷新有可核实的重叠。** [操作组件 saved](../../src/pages/sales-manager/sales-order/SalesOrderActions.tsx#L163) 等待 15 组查询失效后回调，[详情第 174 行](../../src/pages/sales-manager/sales-order/detail/index.tsx#L174) 又调用 [refresh](../../src/pages/sales-manager/sales-order/detail/index.tsx#L108)。15 个前缀均重叠，部分第二次带订单 ID。先记录保存前后的失效调用和真实请求数。操作组件触发时只补刷采购汇总、采购变更及问题单列表、详情、统计。其他直接使用 refresh 的弹窗仍需完整刷新。保留刷新失败处理与焦点恢复，不能直接删掉整个回调。
- **公司账户选项共 9 个直接查询位置。** [现有 useAccountOptions](../../src/pages/finance-manager/fund-transaction/FundActionModals.tsx#L47) 可作为起点。先共用同为 PAYMENT 且带 scopeKey 的付款执行、未知结果处理、付款详情及问题单查询，保留各自 enabled。销售完结与修订的 RECEIPT 查询另组复用。禁止把有身份隔离的键缩成无身份的键。[流水筛选](../../src/pages/finance-manager/fund-transaction/useAccountFilterOptions.ts) 允许按权限读取停用账户，不能和业务录入共用同一数据集。
- **草稿守卫已存在。** [useUnsavedChanges](../../src/pages/product-manager/shared.tsx#L94) 有 17 处直接调用，关联 [draftGuard](../../src/utils/draftGuard.ts) 和 [角色切换](../../src/components/RightContent/AvatarDropdown.tsx#L123)。先复用现有逻辑，再按需移到公共 Hook。保留 history.block、beforeunload、忙碌标识和清理顺序。团队 QueryFeedback 额外处理 401/403，不能无条件并入销售 QueryStatus。
- **官网三页请求。** [首页](../../src/pages/website/home/index.tsx#L99)、[产品中心](../../src/pages/website/products/index.tsx#L21)、[详情](../../src/pages/website/products/detail/index.tsx#L45) 都手写请求生命周期。可共用现有 React Query，键含语言和分类，详情另含 slug。保持切换语言时清空旧内容、分类失效回全部、关联产品排除自身及加载失败展示。保留官网布局。
- **服务层低收益项。** 18 个服务文件重复一行 `const write = { skipErrorHandler: true }`，单独引入一个导入并不一定更短。保持显式错误处理。[账户](../../src/services/finance/companyAccount.ts#L11) 与 [对账](../../src/services/finance/companyAccountReconciliation.ts#L23) 都按 200 条循环读完，只有在保持空页、总数、错误中断且净减代码时才共用。Auth 和 Oauth 声明存在重复，但用户查询与退出接口不同，排除目录内的调用方未核对，保留兼容导出，不清理认证链路。

## 4. 实施顺序和验证

每个编号可独立回退，涉及不同业务的改动分别提交。先固定行为，再替换组件。**同一批不同时更改数据来源、界面控件和权限判定。**

| 批次 | 交付与依赖 | 验收及停止条件 |
| --- | --- | --- |
| 0 · 基准 | 记录允许范围内的页面截图、筛选与翻页请求、提交载荷、角色矩阵、失效键。优先补成本项、收款账户、供应商和官网上传的定向测试 | 对同一组模拟响应重复运行，先确认原页面通过。使用匿名数据，禁止真实执行付款、过账和退款 |
| 1 · 小改动 | 按前述顺序做分类查询、订单刷新、成本项弹窗。独立合并采购提示、汇率校验、公司账户关闭保护 | 比较提交前后正文净行数、请求瀑布、写入次数与失败路径。若只搬移代码或多引入一层同步，保留原实现 |
| 2 · 列表试点 | 供应商先保留 useQuery，再换表格与搜索。跑通后推广到成本项、收款账户、商品和团队分页 | 单次翻页不额外触发同参数列表请求，查询重置不先请求旧页。失败能重试，保存后维持当前条件，跨页面选项更新 |
| 3 · 模块内复用 | 薪资/代理统计筛选、问题单字段、员工流水、官网上传各自拆开。分开验证后再试详情和选择器 | 不出现旧身份信息、未保存内容丢失、金额变化、错选、图片错序或失败后锁死 |
| 4 · 复杂页面 | 先整理付款页状态恢复，再逐组换列。最后复查剩余共享 UI 和样式的实际调用方 | 六页签、返回恢复和超时保护全部通过才能继续。编辑器和打印仅在等价且净收益明确时实施 |

**硬性验收用例**

- 列表覆盖 0、1、15、16 条，末页删除、空结果、请求失败再试、快速切换条件、返回列表恢复页码。输入即时搜索和显式查询分别测。核对 `current → pageNum`、pageSize 和 total，避免二次切片。
- 表单覆盖新增后编辑、连续编辑不同记录、取消再开、空白必填、0 和 null、版本冲突、连续双击、关闭按钮/Esc/遮罩、提交时切换角色和刷新失败。写入成功但读取失败时只重试读取。
- 角色覆盖无权限、只读、本人范围、财务、仅余额权限。分别检查界面、请求和缓存，不以按钮隐藏代替权限验证。逐项核对简中、繁中、英文、亮暗主题、窄屏、键盘和读屏名称。
- 财务保留 [精度与幂等处理](../../src/pages/finance-manager/shared.tsx#L45)、[待确认记录](../../src/pages/finance-manager/payment-order/pendingExecution.ts)、[分组缓存刷新](../../src/pages/finance-manager/refresh.ts#L156)。测试超时重开、同载荷重试、内容变化、凭证缺失、冲正、余额权限和跨角色。禁止用通用 money 格式覆盖分、六位中间值、币种及台北业务日期。
- [资金流水](../../src/pages/finance-manager/fund-transaction/FundLedgerList.tsx#L84) 依赖多字段完整查询、去重后分页，[公司账户](../../src/pages/finance-manager/company-account/index.tsx#L146) 按全量核对记录统计差额。原生表格只能替换展示，不得改成当前页汇总。

**已找到的本地回归入口**（路径相对各模块，实际测试命令为 Vitest）

| 范围 | 现有用例与需补内容 |
| --- | --- |
| 商品与销售 | `product-manager/product/index.test.tsx`、`sales-manager/sales-order/SkuPicker.test.tsx`、`SalesOrderActions.test.tsx`、`detail/index.test.tsx`、完结与修订弹窗测试。补报价分类无权限、详情保存失效调用次数及跨页选中 |
| 采购、付款 | `purchase-manager/purchase-order/f2-flows.test.tsx` 已有六页签、详情返回、前导零、双击选择、员工视图、超时复核。配合 `finance-manager/payment-order/` 的列表、执行和未知结果测试。补缓存损坏与 URL 跳转组合 |
| 财务、问题单 | `finance-manager/refresh.test.ts`、`company-account/OpeningModals.test.tsx`、`AccountFormModal.test.tsx`、销售薪资及代理发放各自的 `index.test.tsx`。问题单已有列表和 lossSources 测试，补录入与财务确认两处字段联动 |
| 公共状态 | `src/utils/draftGuard.test.ts`、`src/components/RightContent/AvatarDropdown.test.tsx`、`team-manager/ProfileEditor.test.tsx`。补多弹窗、关闭后守卫清理与切换身份 |

后续测试沿用本地忽略规则，新增测试用 `git check-ignore -v` 确认。审计范围内只做定向检查，不运行会遍历排除目录的全仓命令。正式提交仍需满足仓库检查要求，本计划未执行提交。

## 附录 · 67 处 GridTable 定位

按改造用途分组。同一文件可有多种用途，行号对应 JSX 起始位置。首批只动 3 处，后续按实测结果决定。

| 用途 | 位置数 | 处理原则 |
| --- | ---: | --- |
| 普通列表 · 首批 ProTable | 3 | 供应商、成本项、收款账户。先保留查询与写入逻辑。 |
| 业务列表 · 后续 ProTable | 12 | 保留自有筛选、统计和权限。佣金两种列共用一个页面。公司账户保留返回滚动与焦点。 |
| 多页签 · 分组迁移 | 4 | 先抽重复操作和状态恢复，再评估受控 ProTable。 |
| 选择器 · Table | 6 | 按单选、多选、操作按钮区分。保留查询、双击和回显语义。 |
| 交易明细 · 先共用列 | 6 | 先合并两处员工简表。财务视图、问题单按各自权限和列内容复用。 |
| 差异展示 · 先共用内容 | 5 | 问题单两处最优先。采购审批、报价冲突、销售修订的对比字段各自保留。 |
| 明细及关联列表 · 按需 Table | 26 | 仅替换展示。保留快照、权限、列宽和金额格式。短小静态表若改后更长则暂留。 |
| 整单编辑 · 暂留 | 5 | 采购录入、发票、收货、模板编辑和报价共用行。先验证草稿、焦点、行键和精度。 |

### 普通列表 · 首批 ProTable

- `purchase-manager/supplier/index.tsx` [第 142 行](../../src/pages/purchase-manager/supplier/index.tsx#L142)
- `finance-manager/cost-item/index.tsx` [第 142 行](../../src/pages/finance-manager/cost-item/index.tsx#L142)
- `finance-manager/payment-account/index.tsx` [第 148 行](../../src/pages/finance-manager/payment-account/index.tsx#L148)

### 业务列表 · 后续 ProTable

- `finance-manager/agent-payout/index.tsx` [第 675 行](../../src/pages/finance-manager/agent-payout/index.tsx#L675)
- `finance-manager/commissions/CommissionList.tsx` [第 476 行](../../src/pages/finance-manager/commissions/CommissionList.tsx#L476)、[第 572 行](../../src/pages/finance-manager/commissions/CommissionList.tsx#L572)
- `finance-manager/company-account/index.tsx` [第 546 行](../../src/pages/finance-manager/company-account/index.tsx#L546)
- `finance-manager/reimbursement-order/index.tsx` [第 454 行](../../src/pages/finance-manager/reimbursement-order/index.tsx#L454)
- `finance-manager/sales-order-payment/index.tsx` [第 164 行](../../src/pages/finance-manager/sales-order-payment/index.tsx#L164)
- `finance-manager/sales-payroll/index.tsx` [第 625 行](../../src/pages/finance-manager/sales-payroll/index.tsx#L625)
- `purchase-manager/purchase-order/index.tsx` [第 465 行](../../src/pages/purchase-manager/purchase-order/index.tsx#L465)
- `sales-manager/problem-order/index.tsx` [第 469 行](../../src/pages/sales-manager/problem-order/index.tsx#L469)
- `sales-manager/quotation-template/index.tsx` [第 134 行](../../src/pages/sales-manager/quotation-template/index.tsx#L134)
- `sales-manager/quotation/index.tsx` [第 134 行](../../src/pages/sales-manager/quotation/index.tsx#L134)
- `sales-manager/sales-order/index.tsx` [第 268 行](../../src/pages/sales-manager/sales-order/index.tsx#L268)

### 多页签 · 分组迁移

- `finance-manager/payment-order/index.tsx` [第 698 行](../../src/pages/finance-manager/payment-order/index.tsx#L698)、[第 1031 行](../../src/pages/finance-manager/payment-order/index.tsx#L1031)、[第 1293 行](../../src/pages/finance-manager/payment-order/index.tsx#L1293)、[第 1602 行](../../src/pages/finance-manager/payment-order/index.tsx#L1602)

### 选择器 · Table

- `purchase-manager/purchase-order/OrderPickerModal.tsx` [第 188 行](../../src/pages/purchase-manager/purchase-order/OrderPickerModal.tsx#L188)
- `sales-manager/problem-order/ProblemOrderPickerModal.tsx` [第 204 行](../../src/pages/sales-manager/problem-order/ProblemOrderPickerModal.tsx#L204)
- `sales-manager/sales-order/SkuPicker.tsx` [第 140 行](../../src/pages/sales-manager/sales-order/SkuPicker.tsx#L140)
- `sales-manager/sales-order/index.tsx` [第 546 行](../../src/pages/sales-manager/sales-order/index.tsx#L546)
- `sales-manager/shared/SkuPicker.tsx` [第 187 行](../../src/pages/sales-manager/shared/SkuPicker.tsx#L187)
- `sales-manager/shared/TemplateChooser.tsx` [第 83 行](../../src/pages/sales-manager/shared/TemplateChooser.tsx#L83)

### 交易明细 · 先共用列

- `finance-manager/payment-order/detail/index.tsx` [第 493 行](../../src/pages/finance-manager/payment-order/detail/index.tsx#L493)、[第 544 行](../../src/pages/finance-manager/payment-order/detail/index.tsx#L544)
- `finance-manager/payouts/shared.tsx` [第 219 行](../../src/pages/finance-manager/payouts/shared.tsx#L219)
- `finance-manager/reimbursement-order/detail/index.tsx` [第 369 行](../../src/pages/finance-manager/reimbursement-order/detail/index.tsx#L369)、[第 408 行](../../src/pages/finance-manager/reimbursement-order/detail/index.tsx#L408)
- `sales-manager/problem-order/detail/index.tsx` [第 1066 行](../../src/pages/sales-manager/problem-order/detail/index.tsx#L1066)

### 差异展示 · 先共用内容

- `purchase-manager/purchase-order/PurchaseOrderReviewModal.tsx` [第 239 行](../../src/pages/purchase-manager/purchase-order/PurchaseOrderReviewModal.tsx#L239)
- `sales-manager/problem-order/ProblemModals.tsx` [第 777 行](../../src/pages/sales-manager/problem-order/ProblemModals.tsx#L777)
- `sales-manager/problem-order/detail/index.tsx` [第 530 行](../../src/pages/sales-manager/problem-order/detail/index.tsx#L530)
- `sales-manager/quotation/QuotationEditor.tsx` [第 193 行](../../src/pages/sales-manager/quotation/QuotationEditor.tsx#L193)
- `sales-manager/sales-order/completionShared.tsx` [第 322 行](../../src/pages/sales-manager/sales-order/completionShared.tsx#L322)

### 明细及关联列表 · 按需 Table

- `finance-manager/agent-payout/index.tsx` [第 438 行](../../src/pages/finance-manager/agent-payout/index.tsx#L438)
- `finance-manager/commissions/CommissionDetailModal.tsx` [第 304 行](../../src/pages/finance-manager/commissions/CommissionDetailModal.tsx#L304)
- `finance-manager/company-account/detail.tsx` [第 440 行](../../src/pages/finance-manager/company-account/detail.tsx#L440)、[第 533 行](../../src/pages/finance-manager/company-account/detail.tsx#L533)
- `finance-manager/fund-transaction/FundDetailModal.tsx` [第 470 行](../../src/pages/finance-manager/fund-transaction/FundDetailModal.tsx#L470)
- `finance-manager/fund-transaction/shared.tsx` [第 84 行](../../src/pages/finance-manager/fund-transaction/shared.tsx#L84)
- `finance-manager/payment-order/payable-detail/index.tsx` [第 279 行](../../src/pages/finance-manager/payment-order/payable-detail/index.tsx#L279)
- `finance-manager/payouts/PayoutDetail.tsx` [第 509 行](../../src/pages/finance-manager/payouts/PayoutDetail.tsx#L509)
- `finance-manager/sales-payroll/index.tsx` [第 379 行](../../src/pages/finance-manager/sales-payroll/index.tsx#L379)
- `purchase-manager/purchase-order/detail/index.tsx` [第 710 行](../../src/pages/purchase-manager/purchase-order/detail/index.tsx#L710)、[第 763 行](../../src/pages/purchase-manager/purchase-order/detail/index.tsx#L763)、[第 858 行](../../src/pages/purchase-manager/purchase-order/detail/index.tsx#L858)
- `purchase-manager/supplier/SupplierFormModal.tsx` [第 387 行](../../src/pages/purchase-manager/supplier/SupplierFormModal.tsx#L387)
- `sales-manager/problem-order/ProblemModals.tsx` [第 1501 行](../../src/pages/sales-manager/problem-order/ProblemModals.tsx#L1501)
- `sales-manager/problem-order/detail/index.tsx` [第 734 行](../../src/pages/sales-manager/problem-order/detail/index.tsx#L734)、[第 921 行](../../src/pages/sales-manager/problem-order/detail/index.tsx#L921)
- `sales-manager/quotation-template/detail/index.tsx` [第 155 行](../../src/pages/sales-manager/quotation-template/detail/index.tsx#L155)
- `sales-manager/sales-order/SalesOrderCompletionPanel.tsx` [第 614 行](../../src/pages/sales-manager/sales-order/SalesOrderCompletionPanel.tsx#L614)
- `sales-manager/sales-order/SalesOrderProblemPanel.tsx` [第 99 行](../../src/pages/sales-manager/sales-order/SalesOrderProblemPanel.tsx#L99)
- `sales-manager/sales-order/SalesOrderPurchasePanel.tsx` [第 128 行](../../src/pages/sales-manager/sales-order/SalesOrderPurchasePanel.tsx#L128)、[第 196 行](../../src/pages/sales-manager/sales-order/SalesOrderPurchasePanel.tsx#L196)
- `sales-manager/sales-order/completionShared.tsx` [第 265 行](../../src/pages/sales-manager/sales-order/completionShared.tsx#L265)
- `sales-manager/sales-order/detail/index.tsx` [第 374 行](../../src/pages/sales-manager/sales-order/detail/index.tsx#L374)、[第 505 行](../../src/pages/sales-manager/sales-order/detail/index.tsx#L505)、[第 597 行](../../src/pages/sales-manager/sales-order/detail/index.tsx#L597)、[第 748 行](../../src/pages/sales-manager/sales-order/detail/index.tsx#L748)

### 整单编辑 · 暂留

- `purchase-manager/purchase-order/PurchaseOrderFormModal.tsx` [第 965 行](../../src/pages/purchase-manager/purchase-order/PurchaseOrderFormModal.tsx#L965)
- `purchase-manager/purchase-order/PurchaseOrderInvoiceModal.tsx` [第 338 行](../../src/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal.tsx#L338)
- `purchase-manager/purchase-order/PurchaseOrderReceiptModal.tsx` [第 235 行](../../src/pages/purchase-manager/purchase-order/PurchaseOrderReceiptModal.tsx#L235)
- `sales-manager/quotation-template/TemplateEditor.tsx` [第 259 行](../../src/pages/sales-manager/quotation-template/TemplateEditor.tsx#L259)
- `sales-manager/shared/ui.tsx` [第 196 行](../../src/pages/sales-manager/shared/ui.tsx#L196)
