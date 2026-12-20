# Mini ERP 前端收尾优化｜DeepSeek Harness 分批执行手册

本文件可直接作为 DeepSeek Harness 的任务指令。依据[四阶段独立复核](erp-ui-four-stage-independent-review.md)和后续收尾建议整理。01–10 为优先处理与按收益精简项，11–15 为五个暂留项。这里的阶段 1、2、3 只指本次收尾，不重跑此前四阶段。

**执行目标**　保持业务行为，优先使用当前 Ant Design、ProComponents 和项目现有能力，删掉重复实现。没有净收益时保留现状。只做本次选中的局部验证，不开展正式测试验收。

## 1. 直接复制给 DeepSeek Harness

每次任选一行。路径相对项目根目录。下面是调用示例，读取本文不代表自动执行示例。

~~~text
读取 docs/roadmap/erp-ui-follow-up-tasks.md，执行批次 1A，完成局部验证并汇报后停止。
读取 docs/roadmap/erp-ui-follow-up-tasks.md，执行阶段 1 全部批次，按顺序逐项验证，完成阶段 1 后停止。
读取 docs/roadmap/erp-ui-follow-up-tasks.md，执行阶段 2，从批次 2B 开始，本次只做 1 批。
读取 docs/roadmap/erp-ui-follow-up-tasks.md，只执行任务 05、06，逐项验证，不执行其他任务。
读取 docs/roadmap/erp-ui-follow-up-tasks.md，只执行任务 10B，保持原导出兼容，完成后停止。
读取 docs/roadmap/erp-ui-follow-up-tasks.md，只读评估阶段 3 全部批次，列出值得做和建议保留的项目，不修改文件。
读取 docs/roadmap/erp-ui-follow-up-tasks.md，执行阶段 3 的任务 11，允许试改，确认有收益且行为等价才保留。
~~~

### 选择与续做规则

1. 识别本次指令中的阶段、批次或任务号。指定任务只处理该任务，指定批次只处理该批。只指定阶段时默认从该阶段首批开始做 **1 批**，明确说“全部批次”或“整个阶段”才连续完成该阶段。可以指定“从批次 X 开始，本次做 N 批”，到阶段末即停止。不同范围相互矛盾、编号不存在或未指定范围时只显示可选项，不改文件。
2. 阶段 1、2 默认实施。指定“只读评估”时始终只读。阶段 3 默认只读，只有明确指定任务号并说“允许试改”才可试改该项。即使允许试改，任务 15 也只评估，不删除公共文件。
3. 任务 10 拆成 10A、10B、10C，分别可独立执行。仅指定“任务 10”时默认 10A，明确“任务 10 全部”才执行三项。多项按下表顺序串行，不并发修改同一文件。
4. 每项先核实当前实现。已经等价完成则标记“已有实现”，不要重写。重复执行也遵守此规则。无需先实施其他阶段。新会话以明确编号和实际工作区为准，不猜测上次进度，不自动更新本文件。
5. 只执行当前范围。完成后在对话给出结果、剩余项和可复制的下次指令，不自动进入未选中的批次。未验证或受阻的任务不得默认为完成。

| 阶段 | 批次 | 任务 | 目标 |
|---|---|---|---|
| 1 优先处理 | 1A | 01 | 销售订单人员筛选回显 |
| 1 | 1B | 02 | 完结与修订共用结算校验 |
| 1 | 1C | 03、04 | 图片拖放、工资与代理发放动作 |
| 2 按收益精简 | 2A | 05、06 | 佣金列表、供应商表单 |
| 2 | 2B | 07、08 | 订单选择器、问题单扣成 |
| 2 | 2C | 09 | 销售订单 SKU 选择器 |
| 2 | 2D | 10A | 金额工具归位 |
| 2 | 2E | 10B | 错误处理归位 |
| 2 | 2F | 10C | 幂等提交归位 |
| 3 暂留项 | 3A | 11、12 | 商品状态、普通详情展示 |
| 3 | 3B | 13 | 基础资料弹窗包装 |
| 3 | 3C | 14、15 | 剩余表格及转发文件 |

## 2. 所有批次共同执行规则

### 文件边界

- **绝对禁止扫描、枚举、读取、索引、跟踪依赖或修改 `vault-web/` 和 `src/pages/system-manage/`。** 不得把禁区当示例，不能先扫描再过滤，不能通过软链接、子代理、测试发现、构建或格式化间接访问。
- 从项目根目录解析本文明确列出的路径，校验路径段，不跟随软链接。每项独立取白名单，只能访问共同只读文件和该项列出的文件。其他任务的文件不自动授权。复核报告仅供理解依据，报告的附录不扩展本次白名单。
- 共同只读文件为本文、`AGENTS.md`、`package.json`、`.claude/skills/antd/SKILL.md`、`docs/roadmap/erp-ui-four-stage-independent-review.md`。无需读取历史实施报告。界面改动按项目规范先查本地对应组件，例如 `npx --no-install antd info Table`。只查所需的本地 API 和类型，禁止安装依赖或遍历依赖目录。
- 每项路径块每行一个具体文件。**W** 可读写，仅限当前任务。**R** 只读。**N** 仅在必要时新建或复用指定文件，若已有同名文件先核实用途，不覆盖。**T** 对应本地测试，可读取、定向运行，确有行为缺口才补充同一文件。阶段 3 只读时 W、N、T 均降为只读，未存在的文件跳过。任务 10 的调用文件另受附表限制。
- 缺少文件、实现已移动、必须核对其他调用者或运行工具会超出范围时，不自行全局查找。列出缺少的精确路径与用途，先做范围内其他独立事项。无法证明安全的公共导出一律保留。
- 禁止改后端、设计文档、服务契约、生成文件、路由权限、全局请求、依赖、构建及测试配置。禁止真实业务写入、提交、推送、重置工作区或覆盖用户已有改动。不在代码、日志或报告写入个人账号、真实地址和敏感信息。
- 禁止无路径限制的 Git 查询、全库搜索、全项目 lint、tsc、测试、生产构建、浏览器全量回归和正式验收。单文件检查也要确认工具不会扫描范围外的业务源码。禁止以一次全库扫描来证明未越界。

### 每项固定流程

1. **建立基准**　列出任务号、精确读写清单、已有未提交改动和改前行为。记录相关输入输出、关键请求、权限、状态及本项实际文件行数。不要给其他任务顺便改格式。
2. **小步实施**　先用项目已有方法和原生能力。改动遵守严格类型和现有三语文案。默认不新增文案，不修改翻译键。需要新文案而白名单不含三语文件时单独列出。禁止用 `any`、关闭规则或删校验掩盖问题。
3. **逐项验证**　按任务卡中的场景核对改前和改后。优先采用可限制范围的 Vitest 定向用例、模拟请求、纯函数同输入对照或受控组件交互。对实际修改文件执行可控的 Biome 检查并复查差异。测试文件仅本地保留，新建后按精确路径执行 `git check-ignore -v`，不得强制加入 Git。禁止删断言、放宽权限模拟或以源码字符串匹配代替交互验证。
4. **处理失败**　先纠正本项引入的问题并重验。涉及金额、权限、幂等、提交、选择结果的关键行为无法证明等价时，保留原实现或仅撤销自己本项的局部差异。不得覆盖后续用户编辑。只做了静态核对就明确写“未动态验证”。不要将未验证项报为通过。
5. **确认收益**　计算业务代码净变化，包含新文件，测试另计。说明删掉哪份重复状态、条件或转换。行数增加时指出具体维护收益。若只是移位、增加配置层或改变原有交互，则保留更简单的原实现。任务 01 以修复已复现的回显问题为收益，任务 10 还需证明减少了页面间的直接依赖。完成本项记录后才处理已选范围中的下一项。

## 3. 阶段 1 · 优先处理

### 01 · 销售订单人员筛选回显｜1A

~~~text
W src/pages/sales-manager/sales-order/index.tsx
W src/pages/sales-manager/sales-order/ProfileFilter.tsx
R src/models/orderFilters.ts
T src/pages/sales-manager/sales-order/index.test.tsx
~~~

**先核实问题。** 列表会恢复 salespersonId、agentId，人员控件当前依赖本地 selected 保存标签。目标是返回列表时，用户看到的人员与请求中使用的 ID 一致。先模拟历史人员 ID 重挂载。若当前已正常，保留实现。

- 保持外部 ID 为选中依据。优先使用已有人员选项解析姓名，仅在 ID 匹配时复用缓存标签。不在当前页的选项要有可识别回退，不能显示上一人或空白。整理仅为满足类型而传入的空回调，保持 Form.Item 对值的控制。
- 保留按身份恢复、分页、远程搜索、加载更多、权限、清空及点击查询才生效。不要为列表每一行增加请求。
- **验证**　销售员和代理商分别测试首次选择、详情返回、人员在第一页或后续页、切人、清空、重置、无筛选权限。对照控件名称或回退值、请求 ID、页码及请求次数。已有测试的空历史条件不能覆盖本项。

### 02 · 销售完结与修订共用结算规则｜1B

~~~text
W src/pages/sales-manager/sales-order/SalesOrderCompletionModal.tsx
W src/pages/sales-manager/sales-order/SalesOrderRevisionModal.tsx
W src/pages/sales-manager/sales-order/completionShared.tsx
R src/pages/sales-manager/sales-order/shared.tsx
R src/pages/finance-manager/shared.tsx
R src/pages/finance-manager/VoucherUpload.tsx
T src/pages/sales-manager/sales-order/SalesOrderCompletionModal.test.tsx
T src/pages/sales-manager/sales-order/SalesOrderRevisionModal.test.tsx
~~~

- 对比 buildForm 和 buildPayload。仅合并金额解析、账户、结算时间、汇率、附件及基础提交字段中完全等价的部分。在现有共享文件中优先使用简单纯函数。保持原错误顺序与文案。
- 各自保留版本、修订原因、手工成本可见性及 null 与空数组的区别、预览失效、异步序号、重试和幂等处理。不要统一两个完整流程。
- **验证**　逐项对照空值、零、负数、精度、范围、缺账户、无效时间、未来时间、等于账户截止时间、有效时间、无效汇率、上传未完成。比较合法输入产生的金额、ISO 时间、账号及版本、汇率、备注、附件顺序。单独核对修订专有字段和两个预览流程。

### 03 · 官网商品图片拖放｜1C

~~~text
W src/pages/website-config/product-manager/ProductCarouselImages.tsx
W src/pages/website-config/product-manager/ProductDetailImages.tsx
R src/pages/website-config/product-manager/productImageUpload.ts
N src/pages/website-config/product-manager/useImageReorder.ts
T src/pages/website-config/product-manager/useImageReorder.test.ts
~~~

- 复用按 field.key 查索引、拖放目标及结束清理。继续使用 Form.List.move。只有能去除两端实质重复时才新增同目录小函数或 Hook。不要塞进上传请求文件。
- 保留轮播图重置 activeSlide、详情图 selectedKey 和定位、禁用态、键盘排序、附件与表单记录对应关系。上传流程不动。
- **验证**　首尾互换、同位置、取消、禁用、拖拽中删除来源、键盘移动。对照移动次数、最终顺序、选中位置和拖拽状态清理。

### 04 · 工资与代理发放的付款动作｜1C

~~~text
W src/pages/finance-manager/sales-payroll/index.tsx
W src/pages/finance-manager/agent-payout/index.tsx
W src/pages/finance-manager/payouts/shared.tsx
R src/pages/finance-manager/payouts/path.ts
R src/pages/finance-manager/payouts/listState.ts
T src/pages/finance-manager/sales-payroll/index.test.tsx
T src/pages/finance-manager/agent-payout/index.test.tsx
~~~

- 优先将两页重复的 canViewPayment、canGoPay、canResolve 判断放进已有 PayoutRowActions 或同文件纯函数。保持 canPaymentQuery、paymentOrderId、canPay、付款状态、单号空值语义和 UNKNOWN 优先级。
- 保留两类单号回退、PAYROLL 与 COMMISSION 路由、人员及金额差异。不要合并接口、统计、生成预览和页面存储。若修改组件接口，保留其他潜在调用者兼容性。
- **验证**　无权限、无付款单、有单可查、允许付款、已支付、UNKNOWN 有无付款号、原始单号回退。两页逐一对照按钮组合和跳转参数，确认不会多发请求。

## 4. 阶段 2 · 按实际收益精简

### 05 · 佣金列表参数与月份转换｜2A

~~~text
W src/pages/finance-manager/commissions/CommissionList.tsx
R src/pages/finance-manager/shared.tsx
R src/pages/finance-manager/commissions/CommissionDetailModal.tsx
R src/pages/finance-manager/payouts/path.ts
T src/pages/finance-manager/commissions/CommissionList.test.tsx
~~~

- 将月份规范化收敛到明确边界，每个字段按需处理一次，保持导出的 buildCommissionQuery 独立调用也能处理历史格式。复用完全相同的表格属性，保留两个业务行类型及各自列。若需要更复杂的断言或泛型，保留分支。不要再包装 ProTable。
- **验证**　销售和代理商筛选隔离、跨年月份、历史后缀、非法及空月份、重置、统计不带分页、翻页不重复查统计。保留 completionId、工资和结算单权限、路由、六位中间值和两位最终金额。

### 06 · 供应商表单取值收敛｜2A

~~~text
W src/pages/purchase-manager/supplier/SupplierFormModal.tsx
R src/pages/purchase-manager/supplier/index.tsx
R src/pages/purchase-manager/shared/ui.tsx
R src/pages/finance-manager/shared.tsx
R src/hooks/useDirtyClose.ts
R src/utils/string.ts
T src/pages/purchase-manager/supplier/index.test.tsx
T src/pages/purchase-manager/supplier/SupplierFormModal.test.tsx
~~~

- 对照六个字段的原始初值判断 dirty，避免 touched 误判。预览和本次保存尽量使用同一份校验后的值，避免重复读取。取消预览后再编辑要重新取值。银行变更比较与实际提交保持原 trim 规则。
- **验证**　新增、编辑、改后还原、只改联系人、银行账号前导零、可选值转 null、纯空格必填、账户变化且有或无受影响记录。覆盖取消预览、仅保存、同步付款、失败保留、版本冲突。核对 requestId、version、syncTargets 及只成功回调一次。

### 07 · 两个订单选择器的相同状态逻辑｜2B

~~~text
W src/pages/sales-manager/problem-order/ProblemOrderPickerModal.tsx
W src/pages/purchase-manager/purchase-order/OrderPickerModal.tsx
R src/pages/sales-manager/problem-order/ProblemForm.tsx
R src/pages/purchase-manager/purchase-order/PurchaseOrderFormModal.tsx
R src/components/Paginator/index.tsx
R src/hooks/useUserScopeKey.ts
N src/hooks/useSalesOrderPicker.ts
T src/pages/sales-manager/problem-order/ProblemOrderPickerModal.test.tsx
T src/pages/purchase-manager/purchase-order/OrderPickerModal.test.tsx
~~~

- 目前两页已有受控 rowSelection 和直接 onSelect。只比较筛选状态、回到第一页、默认记录匹配与重置。若需要大量业务模式、泛型适配或配置参数，保持独立。不得把两个接口、权限、返回对象和金额计算统一。
- **验证**　输入即时筛选、清空、跨页、返回回显、已主动选择不被默认值覆盖、单击、双击、Enter 和确认只回调一次。问题单保留四状态、应收优先及零值、方向键和空格。采购只保留两状态、总金额、导入确认与焦点恢复。

### 08 · 问题单扣成字段变更通知｜2B

~~~text
W src/pages/sales-manager/problem-order/ProblemForm.tsx
W src/pages/sales-manager/problem-order/modals/FinanceConfirmModal.tsx
W src/pages/sales-manager/problem-order/components/DeductionFields.tsx
R src/pages/sales-manager/problem-order/shared.tsx
T src/pages/sales-manager/problem-order/ProblemForm.test.tsx
T src/pages/sales-manager/problem-order/ProblemModals.test.tsx
T src/pages/sales-manager/problem-order/components/DeductionFields.test.tsx
~~~

- 整理两处父级重复的“字段赋值并标记修改”。优先在已有 DeductionFields 边界复用单次变更通知。保留两端不同的摘要、初值、只读和提交规则，不新增表单框架。
- **验证**　载入初值不标脏。开关、金额、原因、依据分别变更时值正确、通知一次。隐藏或只读不错误触发。比较取消关闭保护、金额展示、两端提交字段和切换关联订单后的清理。

### 09 · 销售订单 SKU 选择器原生化试点｜2C

~~~text
W src/pages/sales-manager/sales-order/SkuPicker.tsx
R src/pages/sales-manager/shared/SkuPicker.tsx
R src/pages/sales-manager/shared/model.ts
R src/pages/sales-manager/sales-order/shared.tsx
R src/pages/sales-manager/shared/ui.tsx
R src/pages/product-manager/useProductCategories.ts
R src/pages/product-manager/utils.ts
R src/components/Paginator/index.tsx
T src/pages/sales-manager/sales-order/SkuPicker.test.tsx
~~~

- 只试改订单 SKU。评估 Table、受控多选和服务端 pagination，按 skuId 稳定标识，复用已有 toggleSkuSelection 等方法。原有多选顺序、完整对象和单条取消要跨页保持。不要让表头产生新的无约束全选。
- **关键差异**　报价模式限制异币种。订单模式允许缺价和异币种选中后提示补价，不能禁选。禁止新增后端不支持的独立搜索。
- **验证**　跨页选择、分类切换、回页、取消一条、缺价、异币种、无分类权限、确认顺序、缩略图、库存、精度、无障碍标签、分页请求一次。若迁移只增加列配置又保留整套手写交互，停止试点并恢复原实现。

### 10 · 跨模块公共方法归位｜2D、2E、2F

每个子项独立选择。只读写子项自身路径块和附表中**包含该子项完整编号**的路径。子项之间不要求预先执行，已有兼容导出时以当前源码为准。附表调用文件只可调整本子项的导入及必要类型导入，禁止顺便修改业务逻辑。路径已无相关导入则跳过，不向外找其他消费者。

**共同约束**　先列出待移动的导出及其内部依赖。保留财务共享文件原有名称和兼容导出。旧入口与新入口引用同一实现，禁止复制两份逻辑。通用层不能回引页面、业务组件或财务文案类型。只迁移已确认可独立复用的纯方法，避免新增聚合转发层。若同一文件还引用财务专属逻辑，保留该部分导入。每次核对本子项命中的调用点、旧导出与新导出、实际消除的跨模块依赖数量。

#### 10A · 金额解析与展示｜2D

~~~text
W src/pages/finance-manager/shared.tsx
R src/utils/money.ts
R src/utils/decimal.ts
N src/utils/financeAmount.ts
T src/pages/finance-manager/shared.test.ts
T src/utils/financeAmount.test.ts
~~~

- 处理 cny、cny6、absAmount、toCents、centsText、AmountParse、parseAmountResult 和 parseAmount 等相互依赖的纯金额方法。优先复用合适的现有工具。amountErrorKey 等依赖业务翻译键的逻辑留在财务侧。不要用 money 直接替换 cny。可合并 cny 与 cny6 相同的分组和负号处理，保留各自精度与舍入。
- **验证**　新旧入口分别比较数字和字符串、空值、负号、千分位、0、两位和六位、超精度、金额边界、BigInt 分值、非法值及错误原因。保留原有数字和字符串处理差异，不更换算法，不做财务规则调整。

#### 10B · 业务错误与版本冲突｜2E

~~~text
W src/pages/finance-manager/shared.tsx
W src/utils/error.ts
T src/pages/finance-manager/shared.test.ts
T src/utils/error.test.ts
~~~

- 评估将 isBusinessError、LocalValidationError、isUncertainError、isVersionConflict 归入现有错误工具。保留原有 errorMessage 行为，错误类保持同一引用。不要改全局异常处理。
- **验证**　业务错误、本地校验、4xx、5xx、超时、断线、普通 Error、缺失响应、已有多语言版本冲突提示及错误码。对照原判断结果，保持明确失败与不确定提交的区分。

#### 10C · 幂等请求标识｜2F

~~~text
W src/pages/finance-manager/shared.tsx
R src/utils/uuid.ts
N src/utils/idempotency.ts
T src/pages/finance-manager/shared.test.ts
T src/utils/idempotency.test.ts
~~~

- 只移动 IdempotentSubmission、nextSubmission、nextSubmissionSafely 和必要的直接依赖。继续调用已有 UUID 工具。保持原签名序列化顺序、相同内容的标识复用、内容变化后的重新生成，以及安全随机数不可用时的处理。
- **验证**　首次提交、同一内容重试、字段变化、空值差异、版本变化、数组顺序变化、随机能力不可用和其他异常。使用模拟数据，不发写入请求，不记录真实业务载荷或标识。

#### 任务 10 调用文件附表

同一行可属于多个子项。每项只改与自身对应的导入。初始盘点共 34 个不同路径，10A 涉及 29 个，10B 涉及 20 个，10C 涉及 13 个。实际以本批开始时逐文件核对为准。

| 适用任务 | 仅允许调整对应导入的文件 |
|---|---|
| 10A、10B | `src/pages/purchase-manager/purchase-order/CancelPurchaseOrderModal.tsx` |
| 10A | `src/pages/purchase-manager/purchase-order/CostReconcileModal.tsx` |
| 10A、10B、10C | `src/pages/purchase-manager/purchase-order/PurchaseOrderFormModal.tsx` |
| 10A、10B、10C | `src/pages/purchase-manager/purchase-order/PurchaseOrderInvoiceModal.tsx` |
| 10B、10C | `src/pages/purchase-manager/purchase-order/PurchaseOrderReceiptModal.tsx` |
| 10A、10B、10C | `src/pages/purchase-manager/purchase-order/PurchaseOrderReviewModal.tsx` |
| 10A、10B | `src/pages/purchase-manager/purchase-order/UnlinkOrderModal.tsx` |
| 10A、10B | `src/pages/purchase-manager/purchase-order/detail/index.tsx` |
| 10A、10B | `src/pages/purchase-manager/purchase-order/index.tsx` |
| 10A | `src/pages/purchase-manager/shared/ui.tsx` |
| 10A、10B、10C | `src/pages/purchase-manager/supplier/SupplierFormModal.tsx` |
| 10B | `src/pages/purchase-manager/supplier/index.tsx` |
| 10A、10B、10C | `src/pages/sales-manager/problem-order/ProblemForm.tsx` |
| 10A | `src/pages/sales-manager/problem-order/ProblemOrderPickerModal.tsx` |
| 10A、10C | `src/pages/sales-manager/problem-order/detail/index.tsx` |
| 10A | `src/pages/sales-manager/problem-order/index.tsx` |
| 10A | `src/pages/sales-manager/problem-order/lossSources.ts` |
| 10A、10B、10C | `src/pages/sales-manager/problem-order/modals/ArrangeCompensationModal.tsx` |
| 10B、10C | `src/pages/sales-manager/problem-order/modals/CloseProblemModal.tsx` |
| 10A、10B、10C | `src/pages/sales-manager/problem-order/modals/FinanceConfirmModal.tsx` |
| 10A、10B、10C | `src/pages/sales-manager/problem-order/modals/ReconfirmModal.tsx` |
| 10B、10C | `src/pages/sales-manager/problem-order/modals/SupplementModal.tsx` |
| 10B、10C | `src/pages/sales-manager/problem-order/modals/VoidProblemModal.tsx` |
| 10A、10B | `src/pages/sales-manager/problem-order/shared.tsx` |
| 10A、10B | `src/pages/sales-manager/sales-order/SalesOrderCompletionModal.tsx` |
| 10A | `src/pages/sales-manager/sales-order/SalesOrderCompletionPanel.tsx` |
| 10A | `src/pages/sales-manager/sales-order/SalesOrderCompletionPreview.tsx` |
| 10A | `src/pages/sales-manager/sales-order/SalesOrderPaymentModal.tsx` |
| 10A | `src/pages/sales-manager/sales-order/SalesOrderProblemPanel.tsx` |
| 10A | `src/pages/sales-manager/sales-order/SalesOrderPurchasePanel.tsx` |
| 10A、10B | `src/pages/sales-manager/sales-order/SalesOrderRevisionModal.tsx` |
| 10A | `src/pages/sales-manager/sales-order/completionShared.tsx` |
| 10A | `src/pages/sales-manager/sales-order/detail/index.tsx` |
| 10A | `src/pages/sales-manager/sales-order/index.tsx` |

## 5. 阶段 3 · 默认保留，按需评估

只读时逐项列出原实现承担的职责、原生方案能删除的代码、需要补回的逻辑、风险和建议。没有充分收益就写“建议保留”。只读评估无需运行测试，不能报告功能已通过验证。下列验证场景用于评估等价性，获准试改后必须逐一核对。

### 11 · 商品状态按钮与 Segmented｜3A

~~~text
W src/pages/product-manager/product/index.tsx
W src/pages/product-manager/index.style.ts
T src/pages/product-manager/product/index.test.tsx
~~~

- 比较现有三个带数量的状态按钮和 Segmented 的代码量、键盘操作及可访问性。只有能保留状态、计数和交互且减少维护时才试改。全部状态仍对应未筛选，禁止将展示用值传给接口。无法确认其他消费者时保留共享样式。
- **验证**　全部、ENABLED、DISABLED 来回切换，计数为零、选中语义、键盘焦点、翻页后切换回到第一页、每页 6/10/20、保留其他筛选条件及原有 300ms 搜索延迟。对比查询参数和请求数。

### 12 · Fact 与 Descriptions｜3A

~~~text
W src/pages/sales-manager/sales-order/SalesOrderCompletionPanel.tsx
W src/pages/finance-manager/payouts/PayoutDetail.tsx
R src/pages/finance-manager/payouts/shared.tsx
R src/pages/sales-manager/sales-order/detail/SalesOrderBasicInfo.tsx
T src/pages/sales-manager/sales-order/SalesOrderCompletionPanel.test.tsx
T src/pages/finance-manager/payouts/PayoutDetail.test.tsx
~~~

- 复核样本中两处分别有 25 和 23 个 Fact。仅挑一个页面的一组简单静态字段比较，优先销售完结。试改时另一页及其测试只读。不要全量替换、删除公共 Fact 或引入字段配置引擎。
- **验证**　字段顺序、空值与零、精度、长文本、宽窄布局、隐藏字段与权限。付款跳转、状态标签、附件和折叠交互保留。若需额外样式或渲染分支才能还原且无净收益，保留原布局。

### 13 · 财务与商品的基础资料弹窗｜3B

~~~text
W src/pages/finance-manager/shared.tsx
W src/pages/product-manager/shared.tsx
R src/pages/finance-manager/cost-item/index.tsx
R src/pages/finance-manager/payment-account/index.tsx
R src/pages/product-manager/product-category/index.tsx
R src/pages/product-manager/product-unit/index.tsx
N src/components/RecordModalForm/index.tsx
T src/pages/finance-manager/cost-item/index.test.tsx
T src/pages/finance-manager/payment-account/index.test.tsx
T src/pages/product-manager/product-category/index.test.tsx
T src/pages/product-manager/product-unit/index.test.tsx
~~~

- 先对照 FinanceRecordModalForm 与 ProductRecordModal。两者都已有复用。只有共享部分足够独立、四个调用点无需改动、包含新文件后仍更短时才可提取。不要引入业务模式开关、两层纯转发或页面间反向依赖。
- **验证**　四个调用点分别核对新增、回填、取消、脏数据关闭保护、保存中禁止重复操作、失败保留、成功重置及再打开。保留财务遮罩随 saving 变化、商品遮罩不可关闭、标题文案、宽度、栅格和各自提交契约。

### 14 · 其余 GridTable 的替换收益｜3C

~~~text
W src/pages/finance-manager/sales-payroll/index.tsx
W src/pages/finance-manager/agent-payout/index.tsx
R src/pages/finance-manager/payouts/shared.tsx
R src/components/GridTable/index.tsx
R src/components/Paginator/index.tsx
T src/pages/finance-manager/sales-payroll/index.test.tsx
T src/pages/finance-manager/agent-payout/index.test.tsx
~~~

- 复核样本的 46 处 GridTable 不构成迁移清单。仅评估以上两张发放列表。试改默认只选工资列表，明确指定代理发放时只改代理发放，另一页及其测试只读。对照任务 04 后的实际代码，保持已完成的精简。
- 比较受控 Table 或 ProTable 是否真正减少分页、加载与空态代码。沿用现有请求和缓存，避免新增第二套 request。需要重写筛选、统计或业务状态才能迁移时保持现状。
- **验证**　首次加载、空值、失败恢复、查询与重置、页码与每页条数、返回恢复、不同人员与角色、统计、付款状态和生成权限。对照请求参数、次数、缓存键及列表与总计一致性。

### 15 · 转发与兼容导出｜3C，始终只读

~~~text
R src/pages/finance-manager/dirtyClose.tsx
R src/hooks/useDirtyClose.ts
R src/pages/sales-manager/problem-order/ProblemModals.tsx
R src/pages/sales-manager/problem-order/index.tsx
R src/pages/sales-manager/problem-order/detail/index.tsx
R src/pages/finance-manager/company-account/OpeningModals.tsx
R src/pages/finance-manager/company-account/index.tsx
R src/pages/finance-manager/company-account/detail.tsx
R src/pages/finance-manager/fund-transaction/FundActionModals.tsx
R src/pages/finance-manager/fund-transaction/FundDetailModal.tsx
R src/pages/sales-manager/problem-order/ProblemModals.test.tsx
R src/pages/finance-manager/company-account/OpeningModals.test.tsx
~~~

- 按文件列出转发符号、实际来源、白名单内的直接引用和测试依赖。区分公共兼容入口、业务聚合与纯转发。没有找到引用仅说明本次样本未命中。不得扩大搜索、删除文件、改导出或改引用。

## 6. 每次执行的交付格式

仅在对话中交付，按任务分别填写。只读项填“未修改”，没有运行的步骤注明原因。不要把计划场景写成实测结果。

~~~text
本次范围与模式　阶段 / 批次 / 任务号 / 实施、只读或试改
任务号与结果　已完成 / 已有实现 / 建议保留 / 已撤销试改 / 待验证 / 受阻
证据与改动　文件、关键函数或行号、保留的业务差异
验证　逐项给出改前与改后结果、实际检查命令或方法、未覆盖项
收益　业务代码新增、删除、净变化，测试另计，说明消除了什么重复
剩余风险　未确认的调用者、需要补充的精确路径、遗留问题
续做指令　可直接复制的一行命令，含文档路径和明确任务号或批次
~~~

优先以未完成任务号续做。当前批次全部完成后，给出同阶段下一批的指令。阶段已结束时说明本阶段结束，不自动执行下阶段。续做示例为“读取 docs/roadmap/erp-ui-follow-up-tasks.md，只执行任务 04，先核对当前实现，完成局部验证后停止”。
