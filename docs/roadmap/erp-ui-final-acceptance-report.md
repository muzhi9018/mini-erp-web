# Mini ERP 前端架构优化最终验收报告

> 日期：2026-12-20。本报告是本轮架构优化全部工作的最终总结，独立于历史报告；不覆盖任何历史报告。所有业务验证均在仓库外白名单隔离环境、匿名 Mock、本地回环服务完成，未连接真实后端，未操作真实财务/业务数据。未访问 `vault-web/`、`src/pages/system-manage/`，未通过构建、测试、Git、类型或格式化工具间接访问它们。

## 第一章 管理层验收摘要

- **最初优化目标是否达到？** 没有完全达到。允许范围内可同口径重算的 89f4915→当前：`src` 生产 TS/TSX 从 310 文件/80,504 行到 377 文件/81,454 行，净增 **67 文件、+950 行（+1.18%）**；五大业务模块从 149 文件/57,004 行到 198 文件/57,382 行，净增 **49 文件、+378 行（+0.66%）**。局部（第二批自记 -29 行，付款/销售重复块消除）有真实收益，但整体“实际代码净精简”未实现。
- **代码是否真正精简？** 局部重复减少、一些原生能力和公共 Hook 复用了；但拆分新增文件全部计入后整体仍净增加，重复块仍有 46 组（业务最长 26 行），不能把入口变短当成净精简。
- **功能是否保持正常？** 允许范围 121 个测试文件/769 个用例全部通过，13 个关键文件/185 用例连续 3 次通过；真实浏览器验证的登录、报价两核心场景、付款六页签关键请求/权限场景没有发现回归。完整销售订单、问题单、采购订单、其他财务写入、官网上传的浏览器闭环未完成，不能宣称全部功能已验证。
- **原生组件是否合理使用？** 五大模块直接使用 ProTable 5、ModalForm 2；GridTable 58、Field 132、Fact 93、Paginator 28、QueryStatus 78 等保留有具体业务原因；204 个 TSX 文件 antd lint 0 问题；未发现公共层反向依赖业务或允许范围运行时循环。
- **是否仍存在过度重构？** 仍有复杂度成本：组件/工具拆分新增 67 文件，整体行数增加；重复代码与跨业务领域依赖仍存在。本轮没有继续重构，也不建议继续以拆文件/减入口行数作为架构收益。
- **关键业务是否发生回归？** 已执行范围内没有确认的新功能回归；历史既有登录成功后固定跳 `/welcome` 未恢复原业务地址的问题仍在（89f4915 已存在，非本轮引入）。
- **真实浏览器是否验证？** 已用 Chrome 159 加载真实白名单 Utoopack 生产产物，验证登录、报价删除末页回退、报价 4 次搜索序列、付款默认 12 次 HTTP/按需来源、23 个允许列表页冒烟、三语言、六视口、浅深主题。未完成所有模块的浏览器写入业务闭环。
- **生产构建是否通过？** 白名单业务 Utoopack 生产构建通过（193 个产物文件），产物真实浏览器可运行；**原始完整主应用生产构建未验证**（受保护目录/路由限制），两者不能混同。
- **是否具备交付条件？** 当前工作树具备继续验证的功能基础，但 Git 中有 **67 个未跟踪生产文件**，80 个已跟踪生产文件直接引用它们 266 条边；仅提交已跟踪差异会缺关键组件/Hook/工具/样式，因此不具备干净交付条件。
- **是否具备整体上线条件？** **不具备**。缺少原始完整主应用构建、完整高风险业务浏览器闭环、Git 交付完整性、历史受保护目录越界风险关闭等必要证据。
- **本报告最终验收等级：C（验收未通过）**。不是已确认金额/权限/重复付款错误，而是重要验证缺口与交付/历史风险使验收不能通过。

## 第二章 全部阶段实施追踪矩阵

| 阶段 | 初始目标 | 报告结论 | 实际完成 | 独立验证 | 剩余问题 |
|---|---|---|---|---|---|
| 最初五阶段（第一至第五阶段及阶段最终报告） | 原生组件替代、公共复用、复杂页面拆分、全模块回归 | 阶段最终报告：有条件通过；净减少约220行；第四阶段未改、第五阶段仅格式 | 前三阶段部分复用/迁移；第四阶段暂缓；无拆分大规模落地 | 当前代码可见公共组件/Hook、ProTable/ModalForm；允许测试通过；89f4915→当前整体净增 | 初始净精简未实现；阶段报告自身承认大量暂缓、无全量回归/浏览器 |
| 第二轮专项整改（批次1～4；批次5/最终验收报告缺失） | 修复历史8项回归、异步、保存保护、公共归位、复杂页拆分 | 批次4：未通过（存在越界事件及核心未完成）；批次5/最终报告文件不存在 | 4个整改批次文档存在；付款/问题/销售/采购/流水/账户拆分代码存在 | 当前测试覆盖这些页面并全部通过；行数增加；重复块仍46组；允许依赖无循环 | 批次5/最终报告无原始证据；过度拆分维护成本；历史越界风险 |
| 独立终审（历史基线数据） | 审计实际架构、功能、构建、交付 | 发现 323 文件/73,983 行、较最初 +918；65 未跟踪、完整构建/浏览器缺口、金额/幂等需复核 | 作为本次起始背景；本轮独立确认 89f4915 五大模块 149/57,004 | 当前允许范围 377/81,454（不同口径），五大 198/57,382 | 全仓当前数据不可重算；受保护风险不访问 |
| 终审整改第一批 | 修构建/登录失效/报价删除/搜索请求/测试可信 | 核心修复通过；仍部分通过，过宽 `src/pages` 搜索事件、65 未跟踪、浏览器缺口 | 当前代码仍保留 URLSearchParams、useSearch 同步、产品搜索修复；报价场景真实浏览器重现通过 | 构建无 node:querystring；报价 2→1 回退与4请求实测通过；121/769 测试 | 未跟踪增至67；历史风险未关闭；完整主应用构建/全浏览器未完成 |
| 终审整改第二批 | 付款按需来源、重复合并、过度拆分纠正、净精简 | 自记净 -29；默认付款服务调用42→12；关键测试185三连；仍不具备无条件上线 | 当前代码/测试保有来源 visitedTabs、去重、局部 PaymentOrderParts、结算字段复用等 | 真实浏览器 HTTP 默认12、工资15/佣金15、缓存复用通过；整体相对原基线仍净增；无循环/反向依赖 | 重复块仍存在；全链路金额/写数据浏览器未验；历史风险/交付开放 |
| 终审整改第三批（本批） | 独立复查、真实浏览器回归、生产构建、最终验收 | 本报告：C 未通过；无生产修改；白名单 build/核心浏览器通过；交付/完整构建/完整浏览器缺口 | 允许测试121/769；关键三连；antd lint204/0；白名单Utoopack193产物；Chrome23列表+登录/报价/付款/三语/六视口/主题；无新越界、无新回归 | 本批独立重算、隔离执行、真实浏览器网络/截图证据见实施报告 | Git 67未跟踪、完整主应用未验证、重要浏览器闭环/金额载荷差分缺失、历史风险未关闭、测试类型/Biome债务 |

## 第三章 生产代码精简成果

### 3.1 历史全仓口径（引用历史报告，不是本批重算）

| 指标 | 最初基线 | 独立终审 | 整改后 | 累计变化 |
|---|---:|---:|---:|---:|
| 生产代码 TS/TSX 文件 | 258 | 323 | 当前全仓无法重算 | +65（独立终审相对最初，历史口径） |
| 生产代码物理行 | 73,065 | 73,983 | 当前全仓无法重算 | +918（独立终审相对最初，历史口径） |
| 五大业务模块文件 | 149 | 197 | 198（本批允许口径） | +49（同口径 89f4915→当前） |
| 五大业务模块行数 | 57,004 | 57,411 | 57,382（本批允许口径） | +378（同口径 89f4915→当前） |

来源：任务给定最初/独立终审数据、阶段最终报告、终审整改第一批/第二批报告；**不是本批独立重算**。因全仓包含受保护目录，当前全仓文件/行数不能在本授权内计算，禁止与白名单当前值直接相减。

### 3.2 本批独立同口径重算（89f4915 → 当前，允许依赖闭包）

| 指标 | 89f4915 允许快照 | 当前最终版本 | 累计变化/当前值 |
|---|---:|---:|---:|
| 生产 TS/TSX 文件（`src`） | 310 | 377 | +67 |
| 生产物理行（`src`） | 80,504 | 81,454 | +950（+1.18%） |
| 生产有效行（去空/纯注释） | 77,856 | 78,724 | +868 |
| 五大模块文件 | 149 | 198 | +49 |
| 五大模块物理行 | 57,004 | 57,382 | +378（+0.66%） |
| 五大模块有效行 | 55,510 | 55,835 | +325 |
| 公共组件（30 文件） | 历史未同口径重算 | 30 文件 / 3,542 行 | 当前值 |
| 公共 Hooks | 历史未同口径重算 | 2 文件 / 110 行 | 当前值 |
| 公共 utils | 历史未同口径重算 | 11 文件 / 201 行 | 当前值 |
| 样式代码（`.style.ts`/`.less`/`.css`） | 历史未同口径重算 | 15 文件 / 2,526 行 | 当前值 |
| 语言包（单列） | 同路径可重算 | 81 文件 / 13,231 行 | 不混入生产精简 |
| 测试代码（单列） | 同路径可重算 | 121 文件 / 27,732 行 | 不混入生产精简 |
| 重复代码片段（跨文件≥15行匹配） | 历史未同口径重算 | 46 组 | 业务最长 26 行；含3组语言索引27行 |
| 超过1000行文件 | 历史未同口径重算 | 4 | 含语言/样式；见实施报告 |
| 超过500行文件 | 历史未同口径重算 | 58 | 含语言/样式 |
| 五大模块 ProTable 直接调用 | 历史未同口径重算 | 5 | 全部允许TSX为7 |
| 五大模块 ModalForm 直接调用 | 历史未同口径重算 | 2 | 全部允许TSX为3 |
| 五大模块 GridTable 直接调用 | 历史未同口径重算 | 58 | 未迁移 |
| 五大模块 useState 直接调用 | 历史未同口径重算 | 341 | 按 `useState(` 正则，历史同法 |
| 五大模块 useEffect 直接调用 | 历史未同口径重算 | 47 | 同法 |
| 跨模块运行时依赖 | 历史未同口径重算 | 44 个类别边 | 其中7组业务模块间；无运行时循环 |

新增/删除：相对 89f4915，新增生产文件 67 个（清单见第十二章），删除 0，修改 98 个；按文本比较新增行 11,946、删除行 10,996，净 +950。没有发现可通过压缩格式、删除测试/注释/权限/异常处理制造的“精简”。初始净精简目标未实现；五大模块和允许范围总文件/行数均增加，新增提供了模块化与测试性，但整体维护收益没有覆盖文件与复杂度增加。后续不建议继续以拆分为主要目标。

## 第四章 原生框架能力使用情况

- **已迁移/保留的原生实现**：标准管理列表仍以受控 ProTable + React Query 单一来源为主（报价、模板、商品、供应商、成本项、收款账户等）；ModalForm 用于商品分类/单位、成本/收款账户等新增编辑；BaseForm 原生 `onFinish` loading 接管提交态；Pagination 用于部分列表与团队；antd Alert/Button/Form/Modal/Popconfirm/Dropdown 等均为真实原生组件。
- **继续保留的自定义实现**：GridTable（58 处）用于金额/多列表格/行编辑与业务密度；Field（132）、Fact（93）、Paginator（28，统一15条/可访问文案）、QueryStatus（78，统一加载/错误/权限/重试）；复杂 Modal（付款执行/未知、销售完结修订、采购多行、问题单状态机）保留独立状态机、幂等/版本/金额 BigInt 语义，不强迁 ModalForm/EditableProTable。
- **未完成低风险替代**：本批复核未发现可无回归风险替换的新增项；未再做批量迁移。QueryStatus/Paginator 直接换原生会增适配代码，Fact 改 Descriptions 历史评估无净收益，均保留。
- **迁移实际收益**：受控原生列表/ModalForm 减少重复表格/表单状态与手动 loading；但 ProTable 列 JSX/配置使部分行数增加，收益主要在一致性与维护习惯，而非行数下降。当前五大模块 341 次 `useState`、47 次 `useEffect` 仍存在，不能把组件存在当成过度状态已被消除。

## 第五章 公共能力及架构治理

- 公共组件 30 文件/3,542 行；Hooks 2 文件/110 行（`useUnsavedChanges`、`useDirtyClose`）；utils 11 文件/201 行；样式代码随业务归位仍保留兼容入口（如财务 dirtyClose 单行重导出、销售样式历史别名）。
- 复用能力：`useProductCategories`、采购已付款保护提示、结算汇率校验、定点数/金额工具、`useUnsavedChanges`/`useDirtyClose`、`useCompanyAccountOptions`、官网上传校验/上传、`PaymentOrderParts`、销售完结/修订 SettlementFields 复用等均在允许范围被调用/测试。受保护调用方未知，未删除兼容公共导出。
- 模块边界：公共 components/hooks/utils/models 未发现反向运行时引用业务页面；允许静态依赖图 0 循环。仍有 7 组业务模块间领域依赖（sales→finance 63/31、purchase→finance 29/18、finance→purchase 24/22、finance→sales 11/8、sales→purchase 8/7、sales→product 4/2、purchase→sales 3/3）；其中金额/付款/采购凭证/问题损失领域语义有合理业务原因，但也是耦合成本，不能称为已彻底治理。
- 过度封装：PaymentOrderParts 为三页签真实共享且有净 -22 行局部收益；ProblemModals/兼容导出保留避免调用方扩散；未见有证据安全删除的纯转发公共组件。重复块仍 46 组（业务最长 26 行），问题单表单/确认、工资/佣金统计操作、银行字段等保留高状态机重复，不继续强行合并。
- 权限传递：付款来源读取/执行权限分离、父子权限布尔值、按钮权限在组件测试和浏览器来源权限场景通过；未验证受保护调用方或全部角色切换 UI。

## 第六章 性能及业务请求

| 场景 | 历史口径 | 本批实际结果 | 结论 |
|---|---:|---:|---|
| 付款默认页签（完整财务权限，15工资+15佣金来源，空缓存） | 历史服务 Mock 42 次（5普通付款列表+5统计+1采购列表+1采购统计+15工资详情+15佣金详情） | **真实浏览器 HTTP 12 次**：`/paymentOrder/list` 5（ALL/EMPLOYEE/COMPENSATION/PAYROLL/COMMISSION）、`/paymentOrder/stat` 5、`/paymentOrder/payable/list` 1、`/paymentOrder/payable/stat` 1；工资/佣金详情均0 | 未使用来源详情不再无条件加载，真实 HTTP 与历史服务层数字分开记录；未回头重跑旧代码验证42 |
| 进入工资页签 | 历史组件测试工资15/佣金0 | 真实 HTTP 工资详情15（pr-1…pr-15）、佣金0 | 按需加载通过 |
| 进入佣金页签 | 历史组件测试佣金15/工资0 | 真实 HTTP 佣金详情15（cm-1…cm-15）、工资0 | 按需加载通过 |
| 返回已访问工资页 | 历史组件测试复用缓存 | 真实 HTTP 两来源详情均新增0 | 缓存复用通过（本场景 staleTime:0 下仍复用同一观察） |
| 无佣金来源权限 | 历史组件权限矩阵通过 | 真实 HTTP 佣金详情0、佣金列表1；筛选/禁用/降级视觉未全验 | 未越权详情查询；权限矩阵部分浏览器验证 |
| 报价搜索/分页 | 第一批服务 Mock 5→4 次 | 真实 HTTP 4 次：`(1,无keyword)→(1,abc)→(2,abc)→(1,abcd)` | 通过；无多余旧关键词请求 |
| 报价删除末页唯一记录 | 第一批服务 Mock page2→page1 | 真实 HTTP 列表 `[page2,page1]`、删除1次 `{id:'q-11',version:1}`、10行、当前页1、共10条 | 通过 |
| 重复提交/保存刷新/隐藏页签/详情返回/缓存失效 | 多轮报告有组件测试 | 现有组件测试全通过；本批浏览器仅关键流程，未逐模块全验 | 仅测试证据支持，不能宣称全链路浏览器通过 |

服务层 Mock 计数与真实浏览器 HTTP 已明确区分。性能不能仅凭单次运行时间宣称提升；本批只确认上述请求次数/顺序变化有实际网络层证据。

## 第七章 业务功能验收矩阵

| 模块 | 验收场景 | 单元测试 | 组件测试 | 浏览器测试 | 结果 |
|---|---|---|---|---|---|
| 登录/请求 | 校验、失败、成功、currentUser、401 redirect、退出/角色切换 | 有 | 有（applicationHandler 13、requestErrorConfig 10、login 4） | 校验/失败/成功/401重定向通过；退出UI/角色切换未全验 | PARTIAL（D-02既有redirect缺口） |
| 商品管理 | 分类/单位/列表、搜索分页、SKU、权限、保存保护 | 工具/分类Hook等通过 | 分类19、单位11、商品36等通过 | 分类/单位/商品列表冒烟；未CRUD浏览器闭环 | PARTIAL |
| 团队管理 | 普通/筛选/分页/超50下拉/权限/异常 | 有 | 通过 | 销售档案/代理/我的销售冒烟；未完整交互 | PARTIAL |
| 报价管理 | 搜索分页、删除回退/失败重试/权限、详情/新建编辑复制/转单 | shared/model通过 | 列表34、详情2、共享SkuPicker/TemplateChooser通过 | 场景一、场景二通过；详情/新建/编辑/复制/转单/失败重试未全浏览器 | PARTIAL（关键场景PASS） |
| 报价模板 | 列表、搜索、翻页、详情、删除回退/失败/权限、跳转 | 有 | 13例通过 | 未完整浏览器操作 | PARTIAL |
| 销售订单 | 创建/修改/完结/修订/异常/金额载荷/版本 | model/completionShared rate通过 | 创建11、详情、完结10、修订15、成本编辑、Payment/Posting等通过 | 列表冒烟；写入全链路未浏览器 | PARTIAL |
| 问题单 | 列表/筛选/创建/关联明细/草稿/编辑/详情/修订/多状态确认/权限 | lossSources/shared通过 | ProblemForm、ProblemModals、字段/详情组件通过 | 列表冒烟；弹窗闭环未浏览器 | PARTIAL |
| 供应商 | 查询/搜索/重置/分页/新增编辑/启停/版本 | 有 | supplier/model测试通过 | 列表冒烟；CRUD未浏览器 | PARTIAL |
| 采购订单 | 供应商/关联订单/明细/金额/保存/详情/审核/收货/发票/应付/付款 | model通过 | f2 16、表单/明细/审核/履约面板通过 | 列表冒烟；全链路未浏览器 | PARTIAL |
| 付款管理 | 六页签/默认请求/来源按需/缓存/权限/支付执行/未知结果/幂等 | filters/listState通过 | 8文件28例通过（Execute/Unknown等） | 默认12、来源15/按需/缓存/来源权限通过；六页签全筛选/支付/未知未浏览器 | PARTIAL（关键请求PASS） |
| 其他财务 | 成本/收款/公司账户/流水/报销/凭证/薪资/佣金/对账/退款 | 有 | 财务相关文件测试通过 | 各列表冒烟；写入/上传/纠错/退款/对账未浏览器 | PARTIAL |
| 官网配置/上传 | 分类/商品配置/图片类型大小/失败/排序/附件顺序/保存 | upload工具等通过 | 上传工具/配置测试通过 | 分类/商品列表冒烟；上传/排序未浏览器 | PARTIAL |
| 全局/国际化/主题/布局 | 三语言、六视口、浅深主题、关键列表安全 | — | locale component key一致性通过 | 三语报价页、六视口、浅深主题、23列表冒烟 | PARTIAL（键盘/长弹窗/全状态未覆盖） |

## 第八章 财务、金额和权限验收

- **金额与载荷**：本批真实 HTTP 仅精确核对报价删除 `{id,version}` 与列表查询；付款/销售订单/采购/问题单的完整提交载荷、BigInt/分金额舍入、币种、版本号、幂等 requestId 未做本轮浏览器写入差分。既有组件/单元测试中的金额/精度/版本断言全部通过，不能替代全链路差分。
- **幂等/重复提交/结果未知**：付款 ExecutePaymentModal、UnknownResolveModal、pendingExecution、采购已付款保护、销售完结/修订、公司账户/流水操作相关组件测试全通过；真实浏览器未提交付款/退款/过账，未验证结果未知与重复支付真实 UI，不宣称浏览器级防止重复支付已验证；测试未发现重复支付错误。
- **权限**：登录成功后以当前用户权限初始化；真实浏览器只验证有限来源权限场景（无佣金来源权限不发详情），以及报价页面权限入口；未完整执行全部角色组合/身份切换后旧数据清理、按钮禁用原因、无权限页面访问矩阵的真实浏览器验证。代码/组件测试覆盖通过。
- **结论**：已有测试范围的财务逻辑与金额算法未见回归；但关键财务写流程的浏览器 E2E 缺口使上线证据不完整。

## 第九章 真实浏览器验收

- 浏览器：Chrome 159.0.8154.110，headless + CDP（仓库外脚本，未安装/修改项目依赖）；静态服务 `127.0.0.1:4183` 只读仓库外 dist；网络层以 CDP `Fetch` 在 XHR/Fetch 边界返回匿名 JSON，真实页面组件、真实 Service、真实 request/React Query/Umi 均执行。业务接口 HTTP 日志与静态资源分离。
- 已验证页面：`/user/login`；`/sales-manager/quotation`；`/finance-manager/payment-order`（默认、工资、佣金页签）；23 个允许列表路由（商品/分类/单位、销售档案/代理/我的销售、订单/问题单、供应商/采购、财务10列表、官网配置2列表）。关键操作截图：`quotation-after-fallback.png`、`quotation-search-result.png`、`payment-default.png`、`payment-payroll.png`、`payment-commission.png`。
- 视口：1920×1080、1440×900、1366×768、1280×800、768×1024、390×844；报价页 `scrollWidth == innerWidth` 六视口无页面级溢出，截图对应 `viewport-<w>x<h>-quotation.png`。说明：企业后台窄屏验证可访问性，未重设计移动端。
- 语言：zh-CN、zh-TW、en-US 切换后报价页标题/菜单/列/按钮/空态均显示对应语言；扫描未发现未解析 `pages./menu./component./quotation.` 键；截图 `locale-zh-CN-quotation.png`、`locale-zh-TW-quotation.png`、`locale-en-US-quotation.png`。英文长弹窗、所有业务错误文案未逐页验证。
- 主题：真实点击 ProLayout 主题设置，切到 `realDark`；页面文字色由 `rgba(0,0,0,0.88)` 变为 `rgba(255,255,255,0.85)`，日志无运行时/控制台错误；截图 `theme-light-quotation.png`、`theme-dark-quotation.png`。未验证全部表格/弹窗/禁用/选中状态深色及旧样式对比。
- 交互：真实鼠标点击分页/删除/确认、键盘输入搜索/表单字段、主题切换；未完整做 Tab/Enter/Esc/焦点恢复/长表单滚动/关闭保护/浏览器前进后退的浏览器自动化（部分由组件测试覆盖）。
- 控制台/网络：关键流 0 runtime exception、0 未处理 rejection；环境 C 只在登录成功跳 `/welcome` 产生一个预期 404（欢迎页不在白名单），最终静态资源（logo/favicon）零失败；23 页冒烟 0 console error/0 bad HTTP；无 ChunkLoadError。
- 未覆盖：T06/T08～T13 的完整浏览器业务写入、上传、失败恢复、权限身份全矩阵、网络可控超时/竞态、所有弹窗/窄屏细节。详细外部证据索引见实施报告第 8 节，不纳入 Git。

## 第十章 自动化测试结果

- 允许范围实际规模：**121 测试文件 / 769 用例，769 通过、0 失败、0 跳过、0 todo**；显式白名单 include，`passWithNoTests:false`，exit 0。历史独立终审 116/706；第一批报告 120/762；第二批 120/767；本批比第二批多纳入 `src/services/httpClient.test.ts`（4 用例）等显式允许测试，非删减/隐瞒。
- 关键用例重复：13 个关键测试文件/185 用例连续三次独立运行均 185/185 通过、0 失败/跳过/todo，未用 retry。
- 测试可信度：无 skip/only/todo/runIf；断言完整请求序列/最终页面/权限/载荷/失败保留；未改测试预期掩盖错误；未 Mock 防抖/分页核心逻辑；测试间清理/独立 QueryClient；已知 happy-dom 伪元素/导航警告和 act 警告不当作业务失败，也无真实 React 运行时 crash。
- 环境限制：未连接真实后端/会话过期/真实上传/真实付款/真实角色切换服务端；这些仍是本地 Mock 证据。
- 测试代码严格 TypeScript：加入全部 121 测试后 8 错误/6 文件（详见 D-03）；生产严格编译 0 错误。测试质量债务保留，不删除类型声明或放宽 strict。

## 第十一章 构建和静态质量

- **TypeScript**：环境 B 严格配置（strict、noImplicitReturns、skipLibCheck，仅补 Umi 生成导出的隔离适配声明）检查 380 个允许工程 TS/TSX（含生产/配置/环境适配），0 错误。全部 121 测试加入后 8 错误/6 文件，FAIL/债务；未用 any 修改生产。
- **Biome**：2.5.3 只读 `check` 明确 499 个允许代码/测试文件：17 errors、6 warnings，exit 1；errors 全在测试格式/import 组织，warnings 含生产未使用变量/无效抑制；未自动写入、未 `--unsafe`。历史报告只查改动文件，本批全允许范围更严格，故结果不同。
- **antd lint**：6.5.1 对 204 个允许生产 TSX 逐文件执行 `lint --format json`，全部退出 0、issues 0（无 deprecated/a11y/usage/performance/skipped）。已按技能读取离线元数据/项目版本，不做 API 猜测。
- **依赖**：允许依赖图无缺失业务模块（仅 `.umi/plugin-request/request` 为 Umi 生成入口，环境 B 用不交付的适配声明隔离）；所有新增文件存在；无删除残余引用；公共反向业务依赖0；允许静态无循环；路径别名/大小写未发现错误；生产代码未引用测试辅助；白名单隔离产物不依赖未交付临时源码。
- **构建**：环境 C `NODE_ENV=production CI=true max build`，Utoopack 1.4.23 成功；日志无 ERROR/warning，`dist` 193 文件（132 JS、3 CSS、55 HTML 静态页）、8.48MB；`node:querystring` 零引用；真实浏览器加载产物成功。独立“仅登录处理器最小入口”未单列重跑（其代码/依赖已在白名单全入口中，登录/401 浏览器执行通过），不以此替代完整主应用。
- **原始完整主应用构建**：**NOT RUN/未验证**，因正式配置会拉入受保护路由/目录；未使用空组件、删业务代码、忽略错误绕过。白名单通过不等于整体生产构建通过。

## 第十二章 代码交付完整性

- 已跟踪生产文件（允许初始范围统计）196；未跟踪生产文件 **67**；新增生产文件全部为当前未跟踪项，已删除/改名生产文件 0。测试 121 个逐个 `git check-ignore -v` 全部命中忽略规则，0 个跟踪；未 `git add -f`。
- 仅提交已跟踪差异的风险：80 个已跟踪生产文件直接 import 这 67 个未跟踪文件共 **266 条直接边**；高频缺失依赖：`src/utils/error.ts`(35)、`GridTable/index.tsx`(27)、`QueryStatus/index.tsx`(24)、`utils/date.ts`(22)、`Field/index.tsx`(19)、`Paginator/index.tsx`(16)、`useUnsavedChanges.ts`(13)、`Panel/index.tsx`(11)、`utils/money.ts`(10)、`utils/string.ts`(10)、`useDirtyClose.ts`(9)、`useCompanyAccountOptions.ts`(7) 等。干净检出缺这些文件会导致白名单业务无法编译/运行，属于明确交付阻断风险。
- 待纳入版本控制的 67 个允许生产文件（未执行暂存）：

```text
src/components/Field/index.style.ts
src/components/Field/index.tsx
src/components/GridTable/index.style.ts
src/components/GridTable/index.tsx
src/components/Paginator/index.style.ts
src/components/Paginator/index.tsx
src/components/Panel/index.tsx
src/components/QueryStatus/index.tsx
src/hooks/useDirtyClose.ts
src/hooks/useUnsavedChanges.ts
src/pages/finance-manager/company-account/AccountFormFields.tsx
src/pages/finance-manager/company-account/AccountReconciliationPanel.tsx
src/pages/finance-manager/company-account/AdjustOpeningModal.tsx
src/pages/finance-manager/company-account/ConfirmOpeningModal.tsx
src/pages/finance-manager/company-account/OpeningFields.tsx
src/pages/finance-manager/company-account/ReconciliationModal.tsx
src/pages/finance-manager/fund-transaction/AppendVoucherModal.tsx
src/pages/finance-manager/fund-transaction/CorrectModal.tsx
src/pages/finance-manager/fund-transaction/FundLedgerStats.tsx
src/pages/finance-manager/fund-transaction/RefundModal.tsx
src/pages/finance-manager/fund-transaction/ReverseModal.tsx
src/pages/finance-manager/fund-transaction/fundActionHelpers.ts
src/pages/finance-manager/payment-order/components/CompensationTab.tsx
src/pages/finance-manager/payment-order/components/PaymentExecutionSummary.tsx
src/pages/finance-manager/payment-order/components/PaymentOrderParts.tsx
src/pages/finance-manager/payment-order/components/PaymentOrderSummary.tsx
src/pages/finance-manager/payment-order/components/PaymentOrderTable.tsx
src/pages/finance-manager/payment-order/components/PendingExecutionAlert.tsx
src/pages/finance-manager/payment-order/components/PersonnelPaymentsTab.tsx
src/pages/finance-manager/payment-order/components/SupplierPayablesTab.tsx
src/pages/finance-manager/payment-order/components/UnknownTransactionSummary.tsx
src/pages/finance-manager/payment-order/paymentListState.ts
src/pages/finance-manager/payment-order/paymentOrderFilters.ts
src/pages/finance-manager/useCompanyAccountOptions.ts
src/pages/product-manager/useProductCategories.ts
src/pages/purchase-manager/purchase-order/PurchaseOrderBasicFields.tsx
src/pages/purchase-manager/purchase-order/PurchaseOrderItemsEditor.tsx
src/pages/purchase-manager/purchase-order/PurchaseReviewSummary.tsx
src/pages/purchase-manager/purchase-order/detail/PurchaseFulfillmentPanels.tsx
src/pages/purchase-manager/purchase-order/detail/PurchaseOrderBasicCard.tsx
src/pages/purchase-manager/purchase-order/detail/PurchaseOrderKpiCards.tsx
src/pages/sales-manager/problem-order/components/CompensationFields.tsx
src/pages/sales-manager/problem-order/components/DeductionFields.tsx
src/pages/sales-manager/problem-order/components/LossAmountFields.tsx
src/pages/sales-manager/problem-order/components/ProblemOrderSection.tsx
src/pages/sales-manager/problem-order/detail/ProblemBasicInfoSection.tsx
src/pages/sales-manager/problem-order/detail/ProblemDeductionSection.tsx
src/pages/sales-manager/problem-order/detail/ProblemLossSection.tsx
src/pages/sales-manager/problem-order/modals/ArrangeCompensationModal.tsx
src/pages/sales-manager/problem-order/modals/CloseProblemModal.tsx
src/pages/sales-manager/problem-order/modals/FinanceConfirmModal.tsx
src/pages/sales-manager/problem-order/modals/ReconfirmModal.tsx
src/pages/sales-manager/problem-order/modals/SupplementModal.tsx
src/pages/sales-manager/problem-order/modals/VoidProblemModal.tsx
src/pages/sales-manager/sales-order/RevisionCostsEditor.tsx
src/pages/sales-manager/sales-order/SalesOrderCompletionPreview.tsx
src/pages/sales-manager/sales-order/SalesOrderRevisionPreview.tsx
src/pages/sales-manager/sales-order/create/GoodsEditor.tsx
src/pages/sales-manager/sales-order/detail/SalesOrderBasicInfo.tsx
src/pages/website-config/product-manager/productImageUpload.ts
src/utils/date.ts
src/utils/decimal.ts
src/utils/error.ts
src/utils/id.ts
src/utils/money.ts
src/utils/splitRowActions.ts
src/utils/string.ts
```

- 交付结论：当前工作树功能验证可运行；**Clean Git 交付 FAIL**。需维护者审查并纳入上述文件，再做干净检出构建/测试；本批依规定未自动 add/commit。

## 第十三章 历史越界事件及操作边界

- 历史事实（来自允许的第四批专项整改报告）：shell 不支持 `mapfile` 导致文件数组为空；执行无路径限制的 `biome check --write --unsafe`；工具报告 861 文件检查、203 文件修复；事后仅从仓库外基线恢复允许范围 16 个非目标文件；受保护目录影响未核实。第一批终审报告另记录两次以 `src/pages` 为根的过宽搜索。以上均无法在本批授权内确认影响范围，保持为**未关闭的独立历史风险**。
- 本批机制：只从明确允许路径枚举/解析；拒绝符号链接和越界真实路径；参数数组、`shell:false`、空数组保护；测试/构建/静态检查均在仓库外副本；无全仓命令、无自动写入；Git 查询带明确路径。本批未发生新的越界访问、空参数或无关生产修改；正式仓库仅新增两份报告。**本批合规不等于历史未越界。**
- 当前环境有 Node/npm、Chrome 可运行；目录保护优先导致原始完整主应用构建/受保护调用方验证停止。未访问或恢复受保护目录，未对历史风险作“已解决”结论。

## 第十四章 已发现和已修复问题

| 编号 | 级别 | 模块 | 原因 | 修复结果 | 验证结果 |
|---|---|---|---|---|---|
| D-01 | P1（上线前必须处理） | Git 交付 | 67 个允许生产文件未跟踪，80 个已跟踪生产文件直接引用其 266 条边 | 本批无修复（禁止 git add，需维护者纳入） | 隔离工作树构建/测试通过；Clean Git 交付 FAIL |
| D-02 | P2 | 登录 | 登录成功固定 `/welcome`，未消费失效 URL 的 redirect；89f4915 已存在 | 未改（产品认证路由/开放重定向策略非验收最小修复） | Chrome 成功到 `/welcome`；401 redirect 已保留；作为既有缺口记录 |
| D-03 | P2 | 测试类型 | 6 个允许测试文件 8 个 strict 类型错误（mock 字段/字符串索引/USD 类型等） | 未改（非功能回归） | 生产 tsc 0；全部测试 tsc FAIL，记录债务 |
| D-04 | P3 | 静态质量 | 全允许范围 Biome 17 errors/6 warnings（测试格式/import排序、生产未使用变量/抑制） | 未自动格式化 | Biome 只读 check exit1；无 --write |
| D-05 | P1（上线风险） | 历史目录保护 | 历史全仓 Biome/过宽搜索影响无法核实 | 未修复（禁止访问） | 风险仍 OPEN |
| D-06 | P1（未验证） | 构建 | 原始完整主应用构建被受保护路由/目录限制 | 未执行 | 白名单构建 PASS；完整构建 NOT RUN |
| D-07 | P1（证据缺口） | 浏览器/业务 | T06/T08～T13 写入闭环和金额载荷全链路差分未完成 | 未以组件测试替代 | 部分浏览器+全组件测试 PARTIAL |
| D-08 | P3 | 架构 | 重复块/跨业务领域依赖仍存在 | 不扩大重构范围 | 重复46组、业务最长26行；7组业务依赖 |
| D-09 | P3 | 历史文档/口径 | 两份允许历史报告缺失；本轮121/769 vs 第二批120/767因纳入测试范围差异 | 未补写、未删测试 | 原文件缺失，测试计数已说明 |
| D-10 | P3 | 环境适配 | 白名单产物无 `/welcome` 路由，登录成功产生预期404；环境C缺失配置在补齐后业务0异常 | 仅仓库外环境修复（appConfig、logo/favicon、clone依赖） | 最终关键流无运行时错误；已知 `/welcome` 限制披露 |

本批修复的生产功能回归：0。没有掩盖失败、删除历史报告或把未执行写成通过。

## 第十五章 剩余问题和风险

### P0 上线阻断问题

- 已执行范围未确认新的 P0 功能错误（无已证实的金额/权限/重复付款/白屏/主流程崩溃）。但整体上线因 D-01/D-05/D-06/D-07 不成立；这些是交付/证据/历史风险，不伪装成已确认代码 P0。

### P1 重要业务/上线问题

1. **D-01 Git 交付不完整**：证据 67 未跟踪/266 直接依赖边；阻断干净交付与整体上线，不阻断当前工作树白名单验收；由维护者纳入 Git 后干净检出重测。
2. **D-05 历史越界风险未关闭**：受保护区域影响未核实；阻断整体上线/合规签署，授权范围无法处理；由有权限维护者按版本记录审查处理。
3. **D-06 原始完整主应用构建未验证**：白名单 build 不能替代；阻断整体上线，不阻断白名单范围；授权解除后执行正式生产构建及产物回归。
4. **D-07 重要浏览器闭环/金额载荷全链路差分缺失**：T06/T08～T13 真实浏览器写入未完成，阻断 A 级与整体上线；不阻断已通过关键回归；在安全 Mock 环境继续补 E2E。

### P2 一般质量问题

1. **D-02 登录成功后业务地址恢复缺口**：89f4915 已存在；影响 redirect 使用体验/验收清单，不影响登录成功/401重定向本身；需产品/安全确认开放重定向允许规则后独立修复测试。
2. **D-03 测试严格类型债务**：8错误/6文件；不阻断生产构建，但降低测试维护可信度；独立小批修复 mock 类型并运行 tsc/测试。
3. **完整键盘/读屏/英文长弹窗和深色全状态未验证**：有六视口、三语、浅深主题部分截图；阻断完整体验验收，不阻断基础可访问；后续人工+自动化补充。
4. **完整财务写流程/幂等/未知结果真实浏览器未验证**：现有组件测试通过，不能证明真实浏览器/网络超时行为；高风险，在真实后端隔离测试环境做受控联调前不生产上线。

### P3 后续维护建议

1. D-08 重复业务块（问题单字段、工资/佣金统计、银行字段等）与 7 组业务模块依赖：依据业务变化频率逐步治理，不在验收批继续重构。
2. D-04 Biome 测试格式/未使用变量债务：独立格式化/清理并全量检查，不自动格式化生产。
3. D-09 历史缺失报告与测试口径：维护者在合规范围补存档/说明，不伪造历史。
4. D-10 隔离环境差异：完整主应用验证时移除环境适配，确保正式配置实际打包。

### 未验证项目

- 原始完整主应用生产构建/完整路由/欢迎页/公开站/受保护页面；真实后端会话过期、权限实时变化、角色切换旧数据清理；真实付款/退款/过账/凭证上传/删除；销售订单/问题单/采购全链路浏览器写与金额载荷差分；全部三语长短文案/键盘/屏幕阅读器/主题状态。

### 当前权限外风险

- 两个受保护目录是否受历史全仓写入影响；受保护公共导出调用方是否仍依赖兼容入口；正式生产环境配置/后端契约/真实数据兼容性。均不能通过越界验证。

## 第十六章 最终验收结论

| 验收维度 | 结论 | 证据 | 限制 |
|---|---|---|---|
| 代码精简 | 未达目标（FAIL/PARTIAL） | 89f4915→当前允许范围 +67 文件/+950 行；五大 +49/+378；局部重复减少 | 全仓当前不可重算；历史全仓数据仅引用 |
| 原生组件使用 | 基本合理（PARTIAL/PASS） | ProTable5/ModalForm2；204 TSX antd lint 0；保留自定义有业务理由 | 未全量替换/未保护调用方核验 |
| 公共能力复用 | 有真实收益（PASS） | 公共组件30/3542行、Hooks2/110、utils11/201；调用/测试通过 | 受保护调用方未知 |
| 过度重构治理 | 部分（PARTIAL） | 新增67文件、行数净增；无循环/反向依赖；重复46组 | 拆分成本仍高，综合净精简未成 |
| 功能正确性 | 测试范围通过、全链路未完全验证（PARTIAL） | 121/769 通过；关键185三连；核心浏览器通过 | 完整写流程/金额载荷差分未完成；D-02既有缺口 |
| 性能及请求 | 目标场景通过（PASS） | 真实 HTTP 付款12 vs 历史服务42；报价4 vs 历史5；来源15按需/缓存 | 仅指定权限/15+15来源场景；未真实后端 |
| 权限及财务 | 组件/部分浏览器通过（PARTIAL） | 来源权限场景无越权、删除载荷核对、金额/幂等组件测试通过 | 未真实支付/完整身份切换/全链路金额差分 |
| 自动化测试 | 运行通过、质量债务存在（PARTIAL） | 121/769全通过、三连185/185、无skip/only/todo | 测试tsc 8错误、Biome 17error/6warning；Mock环境 |
| 浏览器业务回归 | 部分通过（PARTIAL） | Chrome159关键登录/报价/付款、23列表、三语、六视口、浅深 | T06/T08～T13完整闭环/键盘/上传未完成 |
| 白名单生产构建 | PASS | Utoopack 1.4.23 exit0，dist193文件，无node:querystring，Chrome产物运行 | 非完整正式主应用，环境适配已披露 |
| 整体生产构建 | NOT RUN/FAIL（未覆盖） | 受保护路由/目录禁止；白名单不能替代 | 整体上线不能据此通过 |
| 交付完整性 | FAIL | 67未跟踪生产文件；80已跟踪文件266直接依赖边；121测试全忽略 | 未执行git add，待维护者 |
| 操作边界 | 本批 PASS | 白名单/显式路径/参数数组/仓库外/无新越界或无生产改动 | 不等于历史合规 |
| 历史越界风险 | OPEN（FAIL/未关闭） | 历史861/203及过宽搜索记录；无授权核实 | 授权内无法关闭 |

### 最终判定

- **授权范围验收等级：C（验收未通过）**。已执行的允许测试、白名单生产构建、关键浏览器回归没有发现新的阻断性功能回归，但重要业务浏览器闭环与金额/载荷全链路差分不足，原始完整主应用构建未验证，Git 交付不完整，历史越界风险未关闭；不符合 A/B 的完整通过条件，不能以“部分通过”包装成无条件上线。
- **架构优化最终完成情况：目标部分完成、未全部达成**。局部复用/原生组件/关键性能请求有实际收益；整体代码净精简未实现（允许范围 +67 文件、+950 行），仍有重复/跨模块领域依赖与维护成本。继续大规模架构优化收益不明、风险更高。
- **是否建议结束本轮架构优化：建议结束代码优化主循环**，转入交付修复、证据补全和受保护范围由维护者独立审查；不再以拆分/替换组件作为本批目标。
- **是否还存在必须修复的问题：是**。上线前必须：维护者纳入 67 个未跟踪生产文件并做干净检出验证；在授权/完整配置下执行原始完整主应用生产构建；补齐重要业务浏览器 E2E 与财务金额/载荷差分；处理历史受保护目录风险；决定 D-02 登录恢复地址产品行为并另行修复/测试。没有已确认的新代码回归需要本批继续修改生产。
- **是否具备进入交付的条件：当前不具备无条件下交付**；工作树在允许范围可运行，但 Git 交付缺 67 个必要文件，需先修复交付完整性。
- **是否具备整体生产上线证据：不具备**。白名单构建和部分浏览器通过不能推断完整主应用/生产上线通过；未部署、未发布、未向真实后端提交任何财务/业务操作。

### 整体生产上线判定（分项）

1. 允许业务代码验收是否通过：**未完全通过（C；已测核心无新回归，证据缺口/交付失败）**。
2. 白名单生产模式构建是否通过：**通过**（Utoopack，范围限白名单）。
3. 真实浏览器业务验收是否通过：**部分通过（PARTIAL）**，关键登录/报价/付款请求及23列表/三语/视口/主题通过，完整写入闭环未通过。
4. 原始完整主应用构建是否已验证：**未验证（NOT RUN）**。
5. 历史受保护目录越界风险是否已经关闭：**否（OPEN）**。
6. 生产代码 Git 交付是否完整：**否（FAIL，67 未跟踪）**。
7. 是否具备整体生产上线验收证据：**否**；不得无条件生产上线。
