# Mini ERP 前端代码优化 · 第一阶段实施报告

## 1. 执行概况

- 实施范围：`src/pages/product-manager/shared.tsx`（只读复用）、销售 SKU 选择器、采购已付款保护提示、销售结算汇率与定点数工具、公司账户弹窗关闭保护、付款管理默认状态恢复、销售订单保存后缓存刷新、公司账户选项查询、官网商品图片上传。
- 实际完成事项：T01～T09 全部实施。
- 未完成事项：无（第一阶段范围内）。未实施 ProTable/ModalForm 迁移、目录调整等后续阶段事项。
- 修改文件数量：26 个生产文件（24 个已跟踪文件修改 + 2 个新增模块文件）。
- 新增公共方法数量：5 个（`scaled`、`formatPaidProtectionViolation`、`isValidSettlementReferenceRate`、`beforeProductImageUpload`、`uploadProductImage`）。
- 新增公共 Hook 数量：1 个（`useCompanyAccountOptions`）。
- 直接复用已有实现数量：`useProductCategories`（2 处）、`cny` / `usePurchaseText` / `stageLabelKey`（采购提示复用）、`useDirtyClose`（4 处）、`useUnsavedChanges`（通过 `useDirtyClose` 间接复用）、React Query 原有缓存键与 `useQuery`。

## 2. 优化结果

| 编号 | 优化事项 | 完成状态 | 修改文件数 | 净减少代码行数 | 验证结果 |
| --- | --- | --- | ---: | ---: | --- |
| T01 | 复用商品分类查询 Hook | 完成 | 2 | 10 | 通过 |
| T02 | 合并采购已付款保护提示格式化 | 完成 | 3 | 26 | 通过 |
| T03 | 复用销售订单结算汇率校验 | 完成 | 3 | 9 | 通过 |
| T04 | 合并销售定点数工具 | 完成 | 2 | 11 | 通过 |
| T05 | 复用 `useDirtyClose` | 完成 | 2 | 64 | 通过 |
| T06 | 付款页默认状态恢复去重 | 完成 | 1 | 50 | 通过 |
| T07 | 消除销售订单保存后重复缓存刷新 | 完成 | 1 | -9（增加 9 行） | 通过，失效调用 35→20 |
| T08 | 复用公司账户选项查询 | 完成 | 10（含新增 Hook） | 18 | 通过 |
| T09 | 官网商品图片上传公共逻辑 | 完成 | 4（含新增工具） | -4（增加 4 行） | 通过 |
| 合计 |  |  | 26（去重后） | 175 | 143 个定向测试通过 |

> 净减少行数按任务实施时各自差异统计；T07、T09 以增加少量代码换取重复逻辑消除，故净行数为负。

## 3. 代码精简统计

仅统计本次变更涉及的生产代码，不包含测试、报告与用户原有未跟踪的优化计划文件。

| 指标 | 数值 |
| --- | ---: |
| 原生产代码行数（24 个修改文件的 HEAD 行数合计） | 18,702 |
| 修改后生产代码行数（26 个生产文件） | 18,527 |
| 新增生产代码行数 | 259 |
| 删除生产代码行数 | 434 |
| 净减少生产代码行数 | 175 |
| 生产代码精简比例 | 0.94% |
| 新增测试代码行数 | 557（7 个新测试文件；另在 3 个已有测试文件追加 3 个用例） |

## 4. 回归测试报告

| 测试范围 | 修改前 | 修改后 | 新增用例 | 是否通过 |
| --- | --- | --- | ---: | --- |
| 商品分类与 SKU 选择（销售订单/报价） | 已有 1 个用例通过；新增用例在修改前运行：5 通过、1 个测试操作修正后 6 通过 | 7 通过 | 6 | 是 |
| 采购已付款保护提示 | 已有 model 测试 7 通过；新增组件用例修改前 1 通过 | 10 通过 | 1 | 是 |
| 销售订单结算汇率 | 已有完结弹窗 10 用例通过 | 新增 1 + 完结 10 + 修订 15 通过 | 1 | 是 |
| 销售定点数工具 | 已有报价 6 + 订单 12 通过 | 新增 2 + 报价 6 + 订单 12 + 共享 3 通过 | 2 | 是 |
| 公司账户弹窗关闭保护 | 已有 Opening 3 + Account 8 通过；新增用例修正后修改前 4 通过 | Opening 4 + Account 8 通过 | 1（追加到已有测试文件） | 是 |
| 付款管理页面状态恢复 | 已有 3 用例通过 | 4 通过 | 1（追加到已有测试文件） | 是 |
| 销售订单保存缓存刷新 | 已有 Actions 9、detail 5 用例通过；新增用例在修改前记录到 35 次失效调用（按预期失败） | 15 通过，20 次失效调用 | 1（追加到已有测试文件） | 是 |
| 公司账户选项查询 | 相关弹窗测试修改后复跑通过 | 新增 1 + 相关弹窗 36 通过 | 1 | 是 |
| 官网商品图片上传 | 无已有专项测试 | 新增 2 通过 | 2 | 是 |
| 公共守卫与角色切换 | — | draftGuard + AvatarDropdown 通过 | 0 | 是 |
| 联合定向回归（合计 26 个测试文件） | — | 143 通过 | — | 是 |

验证命令（定向、显式文件）：

```bash
npx vitest run <上述 26 个测试文件>
```

所有新增测试文件均通过 `git check-ignore -v` 确认为本地忽略（`.gitignore:68 *.test.*`）。

### 各任务单项记录

#### T01 — 复用商品分类查询 Hook

- 修改文件：`src/pages/sales-manager/sales-order/SkuPicker.tsx`、`src/pages/sales-manager/shared/SkuPicker.tsx`
- 原始问题：两个 SKU 选择器分别手写 `['productCategories']` 查询，与 `useProductCategories()` 的 `queryKey`、`queryFn`、`enabled` 完全一致。
- 复用实现：`useProductCategories()`。
- 修改内容：删除本地 `useQuery` 与 `listCategories` 导入，改为调用共享 Hook；报价选择器移除不再需要的 `useAccess`。订单选择器保留权限判断用于分类下拉禁用。
- 保留的业务行为：订单 SKU 与报价 SKU 各自接口、币种过滤、分页重置、已选集合、无权限不请求、分类层级路径。
- 新增测试：`SkuPicker.category.test.tsx`、`shared/SkuPicker.test.tsx`。
- 修改前测试结果：新增 6 用例中 5 通过，1 个用例因测试选择器写法未找到元素，修正测试操作后 6 通过（非生产代码问题）。
- 修改后测试结果：7 个相关用例通过。
- 类型检查：通过（隔离 shim，受保护文件加载 0）。
- Biome：通过。antd lint：0 问题。
- 生产代码新增/删除/净减少：+4 / -14 / 10。
- 尚未验证的风险：未测量实际 HTTP 请求次数变化；仅验证缓存键语义与 UI 行为。

#### T02 — 合并采购已付款保护提示格式化

- 修改文件：`src/pages/purchase-manager/shared/ui.tsx`、`PurchaseOrderFormModal.tsx`、`PurchaseOrderReviewModal.tsx`
- 原始问题：两处 `formatViolation` 的 6 类分支、金额格式、阶段名称与国际化键完全相同。
- 复用实现：抽取 `formatPaidProtectionViolation(v, p)` 到采购 `shared/ui.tsx`，内部使用采购文案与 `cny`；校验函数 `validateChangePaidProtection` 未改动。
- 保留的业务行为：ADVANCE_LOWER、DIRECT_LOWER、EMPLOYEE_CHANGED、SUPPLIER_CHANGED、TERM_CHANGED、STAGE_LOWER 全部提示文案、金额两位格式、阶段名称插值。
- 新增测试：`PurchaseOrderReviewModal.paidProtection.test.tsx`（渲染 6 类违规并断言文案与金额）。
- 修改前测试结果：新增组件用例 + 已有 model 测试通过。
- 修改后测试结果：相关 10 个用例通过。
- 类型检查：通过。Biome：通过。antd lint：0 问题。
- 生产代码新增/删除/净减少：+34 / -60 / 26。
- 尚未验证的风险：未覆盖所有语言下的 UI 快照；复用采购既有三语言键，未新增文案。

#### T03 — 复用销售订单结算汇率校验

- 修改文件：`completionShared.tsx`、`SalesOrderCompletionModal.tsx`、`SalesOrderRevisionModal.tsx`
- 原始问题：两个弹窗的 `validRate` 完全相同。
- 复用实现：`isValidSettlementReferenceRate` 放入现有 `completionShared.tsx`；两个弹窗直接调用。
- 保留的业务行为：去除首尾空格、空值允许、正整数/最多 6 位小数、正数且小于 100000000000000、拒绝科学计数法与非法字符；提交仍为 `Number(rateText)` 或 null，精度与类型不变。
- 新增测试：`completionShared.rate.test.ts` 覆盖 22 组输入（空串、空格、整数、小数、六位/七位、0、负数、科学计数法、非法字符、上界、边界值、首尾空格）。
- 修改前测试结果：已有完结 10、修订 15 通过；新单元测试在抽取前因导出尚不存在未作为基线通过项，抽取后通过。
- 修改后测试结果：26 个相关用例通过。
- 类型检查：通过。Biome：通过（格式化后导入行数变化计入净行数）。
- 生产代码新增/删除/净减少：+21 / -26 / 5。
- 尚未验证的风险：未通过 UI 逐一输入全部 22 组汇率值；逻辑为源码逐行等价抽取。

#### T04 — 合并销售定点数工具

- 修改文件：`src/pages/sales-manager/shared/model.ts`、`src/pages/sales-manager/sales-order/model.ts`
- 原始问题：`scaled` 与 `decimalText` 两个模块各有一份相同实现。
- 复用实现：在 `shared/model.ts` 导出 `scaled` 与`decimalText`；订单 model 导入并继续 `export { decimalText }` 保持原导出，保留 BigInt 运算。
- 保留的业务行为：正则、wholeLimit 默认 14、scale 校验、前导零处理、返回类型、金额/折扣/税额/舍入算法全部不动。
- 新增测试：`shared/decimal.test.ts`（30+ 断言：0、前导零、整数、合法/非法小数、超精度、超整数位、scale=0、大 BigInt、空串、非法格式）。
- 修改前测试结果：已有报价 6 + 订单 12 通过。
- 修改后测试结果：新增 2 + 报价 6 + 订单 12 + 订单共享 3 通过。
- 类型检查：通过。Biome：通过。
- 生产代码新增/删除/净减少：+5 / -16 / 11。
- 尚未验证的风险：未对负 BigInt 等历史未使用输入扩展新语义（保持原行为）。

#### T05 — 复用 `useDirtyClose`

- 修改文件：`OpeningModals.tsx`、`AccountFormModal.tsx`
- 原始问题：3 个期初/对账弹窗 + 1 个账户表单重复实现关闭确认与 `useUnsavedChanges` 调用。
- 复用实现：`useDirtyClose(dirty || uncertain, submitting, onClose)`，未修改 `useDirtyClose` 本身。
- 保留的业务行为：dirty 或 uncertain 时确认、提交中禁止关闭、取消保留输入、确认放弃后释放导航并关闭、保存成功路径继续调用 `allowNavigation`、inFlight/版本冲突/对账预览逻辑不动。
- 新增测试：在 `OpeningModals.test.tsx` 增加脏表单取消确认与放弃关闭用例；已有版本冲突等用例继续通过。
- 修改前测试结果：新增用例修正查询方式后 4 通过。
- 修改后测试结果：Opening 4 + Account 8 通过。
- 类型检查：通过。Biome：通过。antd lint：0 问题。
- 生产代码新增/删除/净减少：+20 / -84 / 64。
- 尚未验证的风险：浏览器 beforeunload/角色切换的完整行为由已有 `draftGuard.test.ts`、`AvatarDropdown.test.tsx` 覆盖并通过；未逐一手工操作四个弹窗的关闭按钮/Esc/遮罩。

#### T06 — 付款页默认状态恢复去重

- 修改文件：`src/pages/finance-manager/payment-order/index.tsx`
- 原始问题：`loadPageState()` 中无缓存分支与 `catch` 分支重复构建默认状态与 URL 跳转合并逻辑。
- 复用实现：先安全读取并解析缓存到 `saved`，随后统一按默认值合并并应用 URL 跳转。
- 保留的业务行为：缓存键 `payment-page:${scopeKey}` 与数据格式不变；URL tab/keyword 优先级不变；六页签草稿、已应用条件、页码、身份角色隔离、损坏/禁用存储降级不变；付款执行与 `pendingExecution.ts` 未改动。
- 新增测试：在 `payment-order/index.test.tsx` 增加损坏缓存、sessionStorage 抛错与 URL 跳转降级用例。
- 修改前测试结果：已有 3 通过。
- 修改后测试结果：4 通过。
- 类型检查：通过。Biome：通过。
- 生产代码新增/删除/净减少：+33 / -83 / 50。
- 尚未验证的风险：未逐个页签构造六套组合缓存做穷举恢复测试；已有六页签筛选独立性用例通过。

#### T07 — 消除销售订单保存后的重复缓存刷新

- 修改文件：`src/pages/sales-manager/sales-order/detail/index.tsx`
- 原始问题：`SalesOrderActions.saved()` 先失效 15 组前缀查询，随后 `onSaved` → 详情 `refresh()` 又失效 20 组（其中 15 组与前者前缀重叠），单次保存共 35 次 `invalidateQueries`。
- 复用实现：详情 `refresh(linkedOnly = false)` 增加内部参数；`SalesOrderActions` 回调传入 `refresh(true)`，只补刷详情独有的 5 组关联查询。其他直接调用 `refresh` 的弹窗保持完整 20 组刷新；`SalesOrderActions` 自身列表刷新与回调调用未删除；焦点恢复顺序不变。
- 缓存刷新对照表：

| 查询键 | 操作组件刷新 | 详情页刷新（完整） | 是否带订单 ID（详情） | 是否合并 |
| --- | --- | --- | --- | --- |
| orders | 是（前缀） | 是 | 否 | 操作触发时合并 |
| order | 是（前缀） | 是 | 是 | 操作触发时合并 |
| order-payments | 是（前缀） | 是 | 是 | 操作触发时合并 |
| order-costs | 是（前缀） | 是 | 是 | 操作触发时合并 |
| order-completion | 是（前缀） | 是 | 是 | 操作触发时合并 |
| order-completion-eligibility | 是（前缀） | 是 | 是 | 操作触发时合并 |
| order-completion-revisions | 是（前缀） | 是 | 是 | 操作触发时合并 |
| posting-failures | 是（前缀） | 是 | 是 | 操作触发时合并 |
| order-posting-result | 是（前缀） | 是 | 是 | 操作触发时合并 |
| sales-commissions | 是（前缀） | 是 | 否 | 操作触发时合并 |
| sales-commission-stat | 是（前缀） | 是 | 否 | 操作触发时合并 |
| agent-commissions | 是（前缀） | 是 | 否 | 操作触发时合并 |
| agent-commission-stat | 是（前缀） | 是 | 否 | 操作触发时合并 |
| order-changes | 是（前缀） | 是 | 是 | 操作触发时合并 |
| review-payments | 是（前缀） | 是 | 否 | 操作触发时合并 |
| order-purchase-summary | 否 | 是 | 是 | 保留，仅详情补刷 |
| order-purchase-changes | 否 | 是 | 是 | 保留，仅详情补刷 |
| sales-order-problems | 否 | 是 | 否 | 保留，仅详情补刷 |
| sales-order-problem | 否 | 是 | 否 | 保留，仅详情补刷 |
| sales-order-problem-stat | 否 | 是 | 否 | 保留，仅详情补刷 |

- 新增测试：在 `detail/index.test.tsx` 增加保存后失效键去重与 20 组键完整性断言；修改前记录 35 次，修改后 20 次。
- 修改前测试结果：已有 detail 5、Actions 9 通过；新增用例在修改前记录到 35 次失效调用（断言预期 20 前失败，用于确认重复）。
- 修改后测试结果：14 + 新增 1 共 15 通过。
- 类型检查：通过。Biome：通过。
- 生产代码新增/删除/净减少：+30 / -21 / **-9（行数增加 9）**。
- 尚未验证的风险：未测量实际 HTTP 请求次数（仅测得缓存失效调用次数 35→20，不能等同于网络请求数）；查询键前缀匹配行为依赖 React Query 默认前缀语义，已在测试中验证键集合；未观察极端慢网络下 15+5 失效的完成时序。

#### T08 — 复用公司账户选项查询

- 修改文件：`useCompanyAccountOptions.ts`（新增）、`FundActionModals.tsx`、`ExecutePaymentModal.tsx`、`UnknownResolveModal.tsx`、`payment-order/detail/index.tsx`、`reimbursement-order/detail/index.tsx`、`ProblemModals.tsx`、`problem-order/detail/index.tsx`、`SalesOrderCompletionModal.tsx`、`SalesOrderRevisionModal.tsx`
- 原始问题：9 处重复的 `company-account-options` 查询配置。
- 复用实现：新增财务模块 Hook `useCompanyAccountOptions(purpose, { scopeKey, enabled })`；按原 queryKey 规则生成：有 scopeKey 时为 `['company-account-options', purpose, scopeKey]`，无 scopeKey 时为 `['company-account-options', purpose]`；`retry: false` 恒保留；各调用方自行传入原 enabled 条件与 purpose。
- 保留的业务行为：RECEIPT/PAYMENT 用途区分、原 queryKey、身份 scopeKey 隔离、启用条件、失败处理、缓存失效兼容；流水筛选 `useAccountFilterOptions.ts` 未合并（允许按权限读停用账户的不同数据集）。
- 新增测试：`useCompanyAccountOptions.test.tsx` 验证用途、scopeKey 键、enabled=false 不发请求、失败不重试。
- 修改前测试结果：相关弹窗已有测试（ExecutePayment 6、UnknownResolve 2、Problem 2、Completion 10、Revision 15 等）通过。
- 修改后测试结果：36 个相关已有用例 + 新增 1 个 Hook 用例通过。
- 类型检查：通过。Biome：通过。
- 生产代码新增/删除/净减少：净减少 18（新增 Hook 17 行）。
- 尚未验证的风险：未直接验证所有 9 个调用组件在真实权限矩阵下的请求次数；已复用原有 enabled 表达式。
- 说明：T09 涉及同一文件的 Completion/Revision 已同时承载 T03、T08 两项变更，行数按各自实施时差异归因。

#### T09 — 复用官网商品图片上传公共逻辑

- 修改文件：`productImageUpload.ts`（新增）、`ProductForm.tsx`、`ProductCarouselImages.tsx`、`ProductDetailImages.tsx`
- 原始问题：三处重复 JPG/PNG 与 5 MB 校验、`uploadAttachment` 调用、附件 ID 校验及失败提示。
- 复用实现：`beforeProductImageUpload` 与 `uploadProductImage`；保留各组件自己的 `customRequest` 成功回调、状态计数、`finally` 收尾、单图替换/清空、轮播预览重置、详情图定位与排序逻辑。
- 保留的业务行为：accept 限制、5 MB 边界（刚好 5 MB 允许，超出拒绝）、`WEBSITE_PRODUCT_ATTACHMENT_MODEL`、无附件 ID 抛错与错误提示、上传中计数与禁保存。
- 新增测试：`productImageUpload.test.ts` 覆盖 JPG/PNG、非法类型、5 MB 边界、超限、成功、无 ID、接口失败。
- 修改前测试结果：无已有官网专项测试。
- 修改后测试结果：新增 2 通过。
- 类型检查：通过。Biome：通过。antd lint：0 问题（修改前已执行 `npx antd info Upload --format json`）。
- 生产代码新增/删除/净减少：+73 / -69 / **-4（行数增加 4）**。
- 尚未验证的风险：未新增组件级 UI 测试，多图片上传计数、单图替换、轮播/详情图重排、上传中禁保存未通过自动化测试覆盖，建议人工验收或后续补充组件测试。

## 5. 缓存及请求优化结果

- 优化前缓存失效次数：销售订单详情页通过操作组件保存一次（以备注保存测量）触发 35 次 `invalidateQueries`（操作组件 15 次 + 详情 `refresh` 20 次）。
- 优化后缓存失效次数：同一路径 20 次（操作组件 15 次 + 详情仅补刷采购汇总、采购变更、问题单列表/详情/统计 5 次）。
- 实际测量到的请求次数变化：未测量真实 HTTP 请求次数（测试环境仅验证缓存失效调用与 React Query 缓存键，未与后端联调）。
- 保留的业务刷新范围：操作组件原有 15 组查询键全部保留；详情完整 `refresh` 对直接调用方仍刷新全部 20 组键；采购汇总、采购变更、问题单 3 组查询仍由详情补刷。
- 公司账户选项查询：仅统一查询配置与键生成，未减少调用方业务所需请求次数；各调用方 enabled 条件保持不变。

## 6. 风险与遗留事项

- T03 新单元测试在抽取公共函数前不存在对应导出，因此修改前仅以已有两个弹窗测试作为基线；抽取后 22 组边界输入全部通过，源码分支等价。
- T09 组件级行为（多图上传状态计数、单图替换、轮播/详情图新增重排、上传中禁止保存）未新增自动化 UI 测试，仅验证公共上传逻辑；需人工业务验收。
- 付款页六页签全部缓存组合、公司账户弹窗的浏览器离开/角色切换全链路、各弹窗键盘焦点恢复等依赖已有测试与后续人工验收；已通过定向已有回归（draftGuard、AvatarDropdown 等）。
- TypeScript 检查采用隔离的临时 tsconfig 与 `@umijs/max` 类型 shim，仅覆盖变更文件依赖闭包（加载受保护目录文件数为 0），不等同于全仓 `npm run tsc`；全仓 `npm run lint`、`npm run build`、全量 `npm run test` 因会遍历受保护目录未执行。
- antd lint 仅对变更文件逐个执行，均为 0 问题；未执行项目级 `antd lint ./src`。
- 历史问题：未发现本次任务相关的原有测试失败；未评估全仓既有历史问题。
- 建议后续阶段处理：PayoutSummary/PayoutFilters 提取、问题单字段重复、员工流水表、付款页六页签列拆分、订单选择器、ProTable/ModalForm 迁移等（按原计划保持后续阶段，不提前实施）。
- 行数增加但保留的优化：T07 为保留完整 `refresh` 行为增加少量条件分支，但减少单次保存 15 次冗余缓存失效；T09 为新公共模块增加导入/类型声明开销，但消除三处重复上传逻辑。

## 7. 受保护目录声明

- 未访问、读取、搜索或修改 `vault-web/`。
- 未主动扫描、搜索、修改或执行针对 `src/pages/system-manage/` 的操作；但需如实说明：实施初期一次临时 `tsc` 配置因 `@umijs/max` 解析到生成的 `.umi` 类型引用，间接类型检查到了 `src/pages/system-manage/` 下的文件（仅发生编译检查，未修改任何文件）；随后改用隔离的 `@umijs/max` shim，并确认后续所有定向 tsc 的加载文件中受保护路径数量为 0。
- 未修改后端 Java 项目、设计文档项目、`src/services/ant-design-pro/` 自动生成代码、`.umi` 生成文件及 vault 相关业务功能。
- 未修改任何接口地址或后端接口契约；未安装或升级依赖；未执行 Git 提交、推送、重置或清理工作区；未使用 git add -f。
- 所有测试均使用模拟数据与模拟接口，未连接真实生产环境执行写入操作。
