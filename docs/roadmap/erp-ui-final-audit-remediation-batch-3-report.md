# Mini ERP 前端架构优化独立终审整改 · 第三批实施报告

> 实施日期：2026-12-20。本报告只记录本批实际执行和实际观察到的结果，不复制历史结论。所有源码访问均从明确允许的路径开始；未访问 `vault-web/`、`src/pages/system-manage/`，未通过它们间接读取或构建。业务测试全部使用仓库外隔离环境、匿名 Mock 数据和本地回环静态服务，未连接真实后端，未发起真实付款、退款、过账、删除生产数据或上传真实文件。

## 1. 本批实施概要

- 本批完成安全白名单、当前/历史允许范围快照、仓库外 A/B/C 三环境、独立规模与依赖统计、全部允许测试、严格 TypeScript、只读 Biome、antd 专项检查、白名单 Utoopack 生产构建及真实 Chrome 159 浏览器验证。
- 本批**没有修改任何生产代码、测试代码、依赖、锁文件、权限码、接口契约或历史报告**。初始生产代码写入白名单为空；未发现需要按 T20 修复的、经复现确认的新功能回归，因此没有扩大写入白名单。新增文件仅为两份本批/最终验收报告和仓库外临时证据。
- 关键新证据：允许范围 121 个测试文件、769 个用例全部通过；13 个关键文件、185 个用例连续 3 次独立通过（每次 185/185）；204 个允许生产 TSX 文件 antd lint 0 问题；白名单 Umi/Utoopack 生产构建成功，产物 193 个文件；真实 Chrome 加载生产产物，完成登录校验/失败/成功/401 重定向、报价末页删除回退和 4 次搜索序列、付款默认 12 次 HTTP 与按需来源详情，并完成 23 个允许业务列表页的浏览器冒烟、三语言切换、六种视口截图、浅色/深色切换。
- **未通过项**：Git 交付仍缺 67 个未跟踪生产文件（80 个已跟踪生产文件直接引用其中 266 条边）；原始完整主应用生产构建因目录保护无法执行；T06、T08～T13 的完整真实浏览器业务闭环和金额/载荷全链路差分未完成；关键测试全部文件严格类型检查有 8 个既有错误；全允许范围 Biome 只读检查有 17 个 error、6 个 warning。
- **本批最终验收等级：C（验收未通过）**。不是发现了新的 P0 功能回归，而是重要业务闭环的浏览器证据、完整主应用构建证据和 Git 交付完整性尚不足，且历史越界风险仍未关闭。

## 2. 实际执行环境

| 项目 | 实际值/证据 |
|---|---|
| 操作系统/架构 | macOS（darwin arm64） |
| Node.js / npm | v24.19.0 / 11.17.0 |
| TypeScript | 7.0.2（`tsc --version`） |
| React / React DOM | 19.2.7 / 19.2.7 |
| Ant Design | 6.5.1 |
| ProComponents | 3.1.14-2 |
| Umi Max | 4.6.75 |
| Utoopack | @utoo/pack 1.4.23（构建日志 `utoo pack v1.4.23`） |
| Vitest | 4.1.10，happy-dom 环境 |
| Biome | 2.5.3（只读 `check`，无 `--write`、无 `--unsafe`） |
| antd CLI | 6.5.1 |
| 浏览器 | Google Chrome 159.0.8154.110，headless + CDP；项目未安装 Playwright/Puppeteer，使用本地 Chrome + 仓库外 CDP 脚本 |
| 本地静态服务 | `127.0.0.1:4183`，只服务仓库外构建产物；未启动原始 Umi 开发服务 |

## 3. 文件白名单及保护机制

- 仓库外临时审计工具只定义显式子目录/显式文件白名单，枚举时对每个条目 `lstat`，拒绝符号链接并校验真实路径仍在允许范围。初始枚举：437 个允许文件，其中 263 个生产文件；不调用 root、`src`、`src/pages` 级递归枚举。
- 依赖闭包只从上述文件解析相对路径与 `@/` 别名。若解析到受保护前缀则记录并停止，不读取；本次记录的禁止依赖为 0。闭包加入实际被引用的手写业务服务、`src/locales`、必要 `config`、`src/assets` 与 `tailwind.css`，最终仓库外隔离源码清单 429 项（含 379 个生产实现文件项，其中生产 TS/TSX 共 379 个：377 个 `src` + 2 个配置）。
- 所有文件/子进程操作先校验路径与参数；使用参数数组与 `shell: false`。测试、静态检查、构建均只在仓库外副本上运行；没有 `biome --write`、`git add`、`git reset`、`git clean`、`git commit` 或部署。
- 读取历史版本使用 `git archive 89f4915 -- <明确允许路径>` 和允许路径清单，不 checkout 完整仓库、不读取受保护路径。Git 交付检查使用带明确路径限制的 `git ls-files -z -- <允许路径>` 和逐测试 `git check-ignore -v`。

## 4. 隔离环境构建方式

- **环境 A（历史基线）**：从合法提交 `89f4915` 仅提取允许路径的历史快照；可读取范围生产统计：310 个 `src` TS/TSX、80,504 物理行、77,856 有效行；五大模块 149 文件/57,004 行，与任务给定原始五大模块基线一致。未复制 `.git`、未 checkout、未访问受保护路径。
- **环境 B（当前测试/静态检查）**：仓库外白名单副本，复制当前允许文件与实际依赖，`node_modules` 仅指向原安装依赖进行 Vitest/tsc/Biome/antd 检查（不修改原依赖源码）；`vitest.whitelist.config.ts` 显式列出 121 个测试文件且 `passWithNoTests: false`，禁止自动发现。新增仅环境使用、不交付的 Umi 框架类型适配声明（`@umijs/max` 生成导出、`@@/plugin-request/request`、`API.LoginParams`）；生产实现未替换，严格配置保留。
- **环境 C（生产构建/浏览器）**：仓库外独立 Umi Max 项目；仅复制允许源码、手写服务、语言包、配置和实际引用的 `public/images/logo.png`、`public/favicon.ico`。为规避 Utoopack 对指向项目外 `node_modules` 符号链接的拒绝，使用 APFS clone 复制实际安装依赖到环境 C。路由从原始允许的 `config/routes.ts` 过滤，仅保留 user/login、product-manager、sales-manager、purchase-manager、finance-manager、team-manager、website-config 的组件；不启用受保护路由、代理、OpenAPI 生成、mock 自动发现或 `requestRecord`。保留 `model`、`initialState`、`layout`、`antd.appConfig`、`request`、`reactQuery`、`access`、`locale`、`tailwindcss`、路由分包/预取和 Utoopack；使用仓库外 `config/config.ts`，定义空 API base、匿名常量，未修改正式配置。
- 与正式完整主应用的差异：缺原始完整 `config/config.ts` 的代理/分析/OpenAPI/mock/record 插件、官网公开站与欢迎页/异常页及受保护管理模块；未执行原始完整主应用构建。此差异使环境 C 只能证明白名单业务范围，不证明完整主应用。

## 5. T00～T21 逐项执行结果

| 任务 | 状态 | 实际执行与结果 |
|---|---|---|
| T00 最终验收基线 | PASS | 读取允许配置、计划与 13 份存在历史报告；确认 `erp-ui-remediation-batch-5-report.md`、`erp-ui-remediation-final-acceptance.md` 不存在；建立 437 初始白名单、哈希/行数快照、A/B/C 三环境；记录工具版本与依赖闭包。 |
| T01 独立复核历史整改 | PARTIAL | 对存在报告、实际代码、121 测试文件/769 用例和静态统计交叉核对；详见第 6 节。两份历史文件缺失；受保护调用方无法核实；部分历史“完成”仅能确认允许范围代码/测试存在。 |
| T02 规模与重复代码审计 | PASS | 以相同白名单口径重算 89f4915 与当前；当前 377 个 `src` 生产 TS/TSX、81,454 物理行、78,724 有效行；五大模块 198 文件/57,382 行；相对 89f4915 增加 67 文件、+950 行。重复块 46 组、业务最长 26 行；详见第 7 节。 |
| T03 架构质量及原生能力 | PARTIAL | 直接调用统计：五大模块 ProTable 5、ModalForm 2、GridTable 58、Field 132、Fact 93、Paginator 28、QueryStatus 78、useState 341、useEffect 47、useQuery 145、useMutation 42；公共层反向业务依赖 0、允许静态运行时循环 0；204 个 TSX antd lint 0。保留组件原因见最终报告；未对受保护调用方和全部视觉状态作结论。 |
| T04 单元/组件/集成测试 | PASS | 121 文件/769 用例全部通过，0 失败/跳过/todo；13 关键文件/185 用例连续三次 185/185（见第 15 节）。存在既知 happy-dom 伪元素/导航警告及测试类型债务，未把警告等同于业务失败，也不宣称替代真实浏览器。 |
| T05 登录及请求处理浏览器 | PARTIAL | 生产产物真实 Chrome：必填校验（无接口调用）、失败分支（1 次登录请求）、成功（1 次登录+1 次 currentUser、LOCAL_TOKEN 写入、跳 `/welcome`）、401 后 `/user/login?redirect=` 完整保留中文/空格/嵌套 JSON/已编码字符/hash 且无报价请求。未完整验证主动退出 UI、权限实时变化、登录成功后恢复原业务地址（实际固定 `/welcome`，见 D-02）。 |
| T06 商品/团队浏览器 | PARTIAL | 生产产物冒烟：商品列表、分类、单位、销售档案、代理档案、我的销售 6 页均正常加载，0 运行时/控制台错误；组件测试覆盖分类/单位/保存保护/分页等；未在浏览器操作新增、编辑、SKU、团队页码与异常重试全流程。 |
| T07 报价/模板浏览器 | PARTIAL | 真实浏览器完成场景一：第 2 页唯一记录删除后请求 `[page2,page1]`、10 行、活动页 1、共 10 条、仅 1 次删除 `{id:'q-11',version:1}`；完成场景二：初始 `[page1,无 keyword]`→`[page1,abc]`→`[page2,abc]`→`[page1,abcd]` 恰好 4 次 HTTP。报价模板列表未做浏览器完整删除/失败/权限流程，仅有组件测试。 |
| T08 销售订单完整链路 | PARTIAL | 订单列表生产产物冒烟通过；既有创建/详情/完结/修订组件测试通过（13 文件关键三连包含完结/修订 25 例）；未执行浏览器创建/编辑/完结/修订写入闭环及完整金额/载荷差分。 |
| T09 问题单完整链路 | PARTIAL | 问题单列表冒烟通过；组件测试覆盖表单、字段、弹窗、详情；未执行浏览器创建→保存→详情→处理/财务/业务确认闭环，不能宣称拆分后全部弹窗浏览器等价。 |
| T10 采购订单完整链路 | PARTIAL | 供应商/采购单列表冒烟通过；f2 流程 16 例与其他组件测试通过；未执行浏览器供应商新增编辑、订单选择覆盖、发票/应付/付款关联完整闭环。 |
| T11 付款管理六页签 | PARTIAL | 真实 HTTP 验证默认 12 次、来源详情 0；工资页签 15/佣金 0；佣金 15/工资 0；返回工资缓存复用 0；移除佣金来源权限后佣金详情 0。截图默认/工资/佣金；未在浏览器完成六页签全部筛选/分页/返回恢复/支付执行/未知结果闭环（付款执行/未知结果组件测试通过）。 |
| T12 其他财务业务 | PARTIAL | 收款账户、成本项、公司账户、资金流水、报销单、收款审核、销售薪资、代理发放、销售提成、代理佣金列表冒烟通过；既有组件测试通过；未执行浏览器财务写入、凭证上传/排序、对账/冲正/退款/结果未知全链路。 |
| T13 官网配置/图片上传 | PARTIAL | 分类/商品配置列表冒烟通过；`productImageUpload.test.ts` 单元测试通过；未执行浏览器合法/非法文件、超大文件、失败重试、拖动/键盘排序、附件顺序与保存限制闭环。 |
| T14 视觉/交互/国际化 | PARTIAL | 真实浏览器 zh-CN/zh-TW/en-US 报价页切换成功、无未解析键；1920×1080、1440×900、1366×768、1280×800、768×1024、390×844 六视口无页面级横向溢出并保存截图；浅/深主题以真实主题配置切换（文字颜色由 `rgba(0,0,0,0.88)` 变为 `rgba(255,255,255,0.85)`）并截图；未完整验证键盘 Tab/Enter/Esc/焦点恢复、英文长弹窗与所有状态主题。 |
| T15 网络/异步专项 | PARTIAL | 真实 HTTP 证据覆盖报价 4 次、删除 2→1 回退、付款默认 12 次/来源按需；组件测试含可控 Promise 竞态、防重复、旧请求隔离；未用浏览器逐模块完成所有请求序列与可控延迟竞态。 |
| T16 生产构建 | PARTIAL | 白名单 Utoopack 构建成功（日志 Assets 137 files；dist 共 193 文件，含 132 JS、3 CSS、55 HTML；无 `node:querystring`），生产产物真实浏览器运行通过关键流程和 23 列表页。未单独重跑最小登录入口（被包含且登录成功/401 已验证）；原始完整主应用构建 NOT RUN，原因目录保护。 |
| T17 TS/Biome/antd/依赖 | FAIL | 生产严格 tsc 0 错误（380 个文件含 2 个配置/适配声明）；全部 121 测试加入后 `tsc` 8 个错误/6 文件（测试类型债务）；Biome 只读 `check` 17 error/6 warning（测试格式/import 排序 + 生产未使用变量/抑制等）；antd lint 204 TSX 0 问题；允许依赖闭包缺本地模块仅 `.umi/plugin-request/request` 类型/生成入口（环境 B 以适配声明），无循环/公共反向依赖。 |
| T18 代码交付完整性 | FAIL | 允许初始白名单生产文件中 67 个未跟踪（196 个已跟踪）；80 个已跟踪生产文件直接 import 这 67 个未跟踪文件共 266 条边；121 个测试全部被 `.gitignore` 忽略、0 跟踪；未删除/改名生产文件。未执行 `git add`。 |
| T19 历史越界与保护复核 | PARTIAL | 已在允许文档读到 mapfile 空数组→无路径 `biome check --write --unsafe`→861 检查/203 修复→仅恢复允许范围 16 文件；受保护区域影响当前授权内无法确认、未关闭。本批未发现新的越界访问/空参数/全仓写入，保持历史风险单列。 |
| T20 回归修复闭环 | NOT APPLICABLE | 未确认由优化引入的新功能回归；未修改生产代码。发现的历史既有登录后固定 `/welcome` 行为见 D-02，未在本批进行策略性改动。 |
| T21 最终全量回归判定 | PARTIAL | 已完成允许测试、关键三连、静态、白名单构建及范围浏览器回归；完整主应用构建、完整业务浏览器闭环、金额/载荷全链路差分未完成，最终等级 C，详见最终报告。 |

## 6. 历史整改复核

| 历史目标/事项 | 历史报告口径 | 当前代码/本轮独立证据 | 当前结论 |
|---|---|---|---|
| SKU 分类查询复用、销售保存刷新、采购提示、汇率、公司账户选项、关闭保护归位 | 一至三阶段及专项已复用 | 生产代码存在共享能力，相关组件/工具测试通过；静态依赖中财务旧 `dirtyClose` 为 1 行兼容重导出，采购/销售改用公共 Hook | 允许范围功能证据支持；受保护调用方未核实 |
| 报价/模板列表、商品/供应商/成本/账户等原生迁移 | ProTable、ModalForm、Pagination 迁移 | 当前五大模块直接调用 ProTable 5、ModalForm 2、Pagination 3；ModalForm 原生 loading 已交回 BaseForm；antd lint 0 | 迁移存在且无废弃用法告警；样式/全部交互未完全覆盖 |
| 商品/财务 ModalForm、GridTable/Field/Fact/Paginator/QueryStatus 保留 | 自定义有业务价值 | 直接调用大量存在；未发现新增公共反向依赖/循环；antd lint 0 | 合理保留，不继续批量替换 |
| 报价末页删除与搜索分页 | 第一批修复“11 条第 2 页唯一记录删除后回退第 1 页、剩余 10 条”和“搜索分页 5→4 次请求” | 生产产物 Chrome 真实 HTTP 重新验证通过，详见 T07 | 通过 |
| 付款默认请求 42→12 | 第二批模拟服务调用 | 真实浏览器 HTTP 重新验证 12 次（5 list+5 stat+1 payable list+1 payable stat），工资/佣金详情 0；进入页签按需 15+0/0+15，返回缓存复用 | 在 15+15 匿名来源场景通过 |
| 公共关闭确认归位/文案 | 第二批从财务专属改公共文案 | 代码与测试存在；未发现新回归 | 允许范围通过，受保护调用方未知 |
| 支付幂等/未知结果/版本/精度/权限 | 多轮均称未改核心 | 现有组件测试全部通过，但本轮未做真实浏览器写入闭环/完整金额载荷差分 | 只能支持“测试范围通过”，不能替代真实业务级联调 |
| 第一批 node:querystring 构建 | 最小入口修复 | 白名单 Utoopack 全构建成功，dist 无 `node:querystring`；登录页/401 真实浏览器通过 | 通过 |
| 第一批测试可信度 | 120/762 全通过、关键三连 | 本轮 121/769 全通过、关键三连；扫描无 skip/only/todo；但全量测试 tsc 8 错误、Biome 17 error | 运行可信度通过，测试质量债务仍在 |
| 第二批代码净减少 | 改前 82,625→82,596，-29；五大 57,455→57,382 | 五大当前仍 198/57,382；但相对 89f4915 原基线五大 149/57,004 增 49 文件/+378 行；允许范围 310→377 文件/+950 行 | 阶段内局部减少可解释，初始“实际净精简”目标未达 |
| 第二批公共组件/Hook 过度抽象 | 删除重复 loading、保留自定义；新增局部 PaymentOrderParts | 当前文件存在，调用与测试通过；重复块仍 46 组（含语言索引）、业务最长 26 行；跨业务模块静态边 7 组 | 局部治理有效，整体维护成本仍存在 |
| 终审整改第一批报告缺漏 | 部分通过，过宽搜索事件、65 未跟踪、浏览器缺口 | 当前 67 未跟踪；历史风险仍存在；本批新补部分真实浏览器和构建证据 | 旧缺口部分仍开放 |
| 终审整改第二批声明待第三批确认 | 完整构建/真实浏览器/交付/历史风险未完成 | 本批已验证白名单构建和核心浏览器；完整主应用构建仍受保护阻塞，交付/历史风险仍开放 | 整改成果部分复核通过，验收仍条件不足 |
| `erp-ui-remediation-batch-5-report.md`、`erp-ui-remediation-final-acceptance.md` | 允许清单内历史文件 | 明确不存在，未补写 | 缺原始报告，不能虚构 |

## 7. 实际代码扫描结果

### 7.1 规模（独立重算，非复制历史）

统计口径：允许依赖闭包中的生产 `.ts/.tsx`；排除测试、`.d.ts`、mock、生成服务；物理行按换行切分，有效行去除空行和纯注释行。公共组件/工具/语言/样式单列，不混入五大模块。

| 指标 | 89f4915 历史快照 | 当前最终版本 | 变化 |
|---|---:|---:|---:|
| 允许范围 `src` 生产 TS/TSX 文件 | 310 | 377 | +67 |
| 允许范围 `src` 物理行 | 80,504 | 81,454 | +950（+1.18%） |
| 允许范围 `src` 有效行 | 77,856 | 78,724 | +868 |
| 五大业务模块文件 | 149 | 198 | +49 |
| 五大业务模块物理行 | 57,004 | 57,382 | +378（+0.66%） |
| 五大业务模块有效行 | 55,510（快照同口径） | 55,835 | +325 |
| 公共组件（30 文件） | 历史 22 文件左右，未同口径重算 | 30 文件 / 3,542 行 | 当前值 |
| 公共 Hooks | 历史未独立重算 | 2 文件 / 110 行 | 当前值 |
| 公共 utils | 历史未独立重算 | 11 文件 / 201 行 | 当前值 |
| 样式代码（`.style.ts`/`.less`/`.css`） | 未独立重算 | 15 文件 / 2,526 行 | 当前值 |
| 语言包（单列，不计生产精简） | 同路径重算 | 81 文件 / 13,231 行 | 当前值 |
| 测试代码（单列） | 同路径重算 | 121 文件 / 27,732 行 | 当前值 |
| 新增加/删除生产文件 | — | 新增 67、删除 0、修改 98 | 基于文本差异 |
| 生产新增/删除行（含新增文件全部行） | — | +11,946 / -10,996 | 净 +950 |
| >1000 行 / >500 行生产文件 | — | 4 / 58（含语言与样式） | 当前值 |

结论：允许范围内初始“实际生产代码净精简”目标**未达到**；五大模块与允许范围总行数、文件数均净增加。按历史全仓口径给出的 258 文件/73,065 行（最初）、323 文件/73,983 行（独立终审）、独立终审净 +918 行，只能作为历史报告数据引用，**不是本批独立重算**，也不能与当前白名单口径直接相减。局部阶段（第二批自记 -29 行）与全周期累计为净增加并不矛盾，但不足以支撑“整体精简成功”。

### 7.2 重复代码与架构

- 规范化方法：去空白行、trim、压缩连续空白，跨文件最大成对连续匹配≥15 行。实测 46 组、活动文件 46 个、最长 27 行；最长 27 行为三语言索引导出结构重复（语言文件单独统计，不混入业务代码）。业务代码最长 26 行：`problem-order/ProblemForm.tsx` 与 `modals/FinanceConfirmModal.tsx` 的扣款字段块；另有工资/佣金页 25/24/22 行统计筛选操作重复、报销/供应商银行字段 22 行、期初/对账金额规则 20 行。与第二批 41 组/26 行不直接同方法，故不作为回归结论。
- 直接调用（五大模块正则口径）：ProTable 5、ModalForm 2、DrawerForm 0、ProForm 0、ProDescriptions 0、Descriptions 5、EditableProTable 0、Pagination 3、Table 8、Form 108、Form.Item 91、Form.List 1、Empty 20、Spin 16、Alert 324、Popconfirm 4、Dropdown 2；自定义 GridTable 58、Field 132、Fact 93、Paginator 28、QueryStatus 78、Modal 71；useState 341、useEffect 47、useQuery 145、useMutation 42。全部允许生产 TSX 的对应计数为 ProTable 7、ModalForm 3、ProForm 2、Pagination 4、GridTable 58 等，详见统计产物。
- 跨模块静态运行时边（去向公共组件/服务/utils/语言包另计）44 个类别边；业务模块间保留 7 组：sales→finance 63 条/31 文件、purchase→finance 29/18、finance→purchase 24/22、finance→sales 11/8、sales→purchase 8/7、sales→product 4/2、purchase→sales 3/3。公共 components/hooks/utils/models 未发现指向业务页面。允许运行时图 Tarjan 检查未发现循环依赖。受保护页面/公开站调用方未知。

## 8. 浏览器业务回归

- 生产产物真实 Chrome 159（headless，CDP；匿名 JSON Mock 仅在网络 XHR/Fetch 边界返回，未替换真实页面、服务、React Query、Umi、antd）：详情见 T05～T14、T15。
- 关键结果：登录必填 2 项校验 0 请求；失败分支 1 次登录；成功 1 次登录+1 次 currentUser、LOCAL_TOKEN 存在、跳 `/welcome`；401 重定向 URL 中 `redirect` 严格等于浏览器规范化后的原业务 `pathname+search+hash`（长度 148，含中文编码、空格、嵌套 JSON、编码 `a&b=c`、hash），且无报价请求。报价两场景真实通过，付款默认/工资/佣金真实通过；付款无佣金来源权限时佣金详情 0。
- 23 个允许业务列表页（商品/分类/单位，销售档案/代理/我的销售，订单/问题单，供应商/采购单，财务 10 个列表，官网配置 2 个）在空匿名响应下全部加载，0 runtime exception、0 console error、0 失败静态资源，title 对应各页面。此结论仅证明生产构建首屏/路由/分包/挂载冒烟，不证明各页写入闭环。
- 控制台：关键流仅 `/welcome` 在环境 C 未纳入允许路由时产生的 404（环境适配已知）；23 页冒烟无 404；无 ChunkLoadError、无未处理 Promise rejection。登录成功时本批初期环境 C 曾因缺 `antd.appConfig` 出现 `message.error is not a function`，补齐与正式配置一致的 `appConfig` 后重构建并重跑为零异常；这是隔离配置差异，不是生产源码缺陷。
- 截图保存在仓库外隔离目录（不纳入 Git）：`quotation-after-fallback.png`、`quotation-search-result.png`、`payment-default.png`、`payment-payroll.png`、`payment-commission.png`、`locale-zh-CN-quotation.png`、`locale-zh-TW-quotation.png`、`locale-en-US-quotation.png`、`viewport-1920x1080-quotation.png` 等 6 视口、`theme-light-quotation.png`、`theme-dark-quotation.png`、`smoke-quotation.png`。均使用匿名 Mock 数据。

## 9. 网络请求结果（真实浏览器 HTTP，不是服务层 Mock 计数）

| 场景 | 实测业务 HTTP 请求 | 证据/结论 |
|---|---|---|
| 登录必填校验 | 0 | 表单本地校验，2 条错误“请输入账户/请输入密码” |
| 登录失败/成功 | 失败 1 次 `/auth/login`；成功后 1 次 `/auth/login` + 1 次 `/auth/currentUser` | 匿名禁用用户返回错误；成功写 LOCAL_TOKEN 并跳 `/welcome` |
| 401 访问业务 URL | 1 次 currentUser；0 次 quotation/list | `/user/login?redirect=...`，redirect 完整保留 |
| 报价场景一 | list `[page2,page1]` 2 次；delete 1 次 `{id:'q-11',version:1}` | 10 行、活动页 1、共 10 条，无第 2 页空态 |
| 报价场景二 | list 4 次：`(1,无keyword)→(1,abc)→(2,abc)→(1,abcd)` | 无多余旧关键词 `(1,abc)` |
| 付款默认 | `/paymentOrder/list` 5（ALL/EMPLOYEE/COMPENSATION/PAYROLL/COMMISSION）、`/paymentOrder/stat` 5、`/paymentOrder/payable/list` 1、`/paymentOrder/payable/stat` 1，合计 12 | 工资/佣金来源详情均 0；历史服务调用 42→12 在真实 HTTP 层成立（42 为历史模拟服务基线，本轮未回到旧代码重测 42） |
| 进入工资页签 | `/salesPayroll/detail` 15、`/agentPayout/detail` 0 | 15 个不同来源 ID，无 N+1 重复条件 |
| 进入佣金页签 | `/salesPayroll/detail` 0、`/agentPayout/detail` 15 | 无另一来源越界查询 |
| 返回已访问工资页 | 0 + 0 | 复用 React Query 缓存 |
| 仅工资来源权限（移除 agent-payout:query） | 佣金详情 0；佣金列表 1 次（列表仍有权限） | 按钮/来源链接降级行为仍需更完整浏览器场景，未越权详情查询 |

## 10. 金额及载荷差分

- 本批真实浏览器精确核对：报价删除载荷 `{id:'q-11',version:1}` 仅一次；报价列表查询参数页码、每页 10、keyword 的缺席/出现与顺序严格按上述序列。
- 付款登录/当前用户仅核对请求路径/次数；**未**在本批执行真实浏览器付款提交、冲正、退款、过账，也没有连接真实后端；因此没有新采集付款执行写载荷、幂等 requestId/版本字段的真实 HTTP 对照。
- 金额算法、BigInt/分、精度、币种、舍入、订单金额结算等由既有组件/单元测试覆盖并在 769 用例中通过；由于没有对销售订单/采购/问题单/付款执行做完整浏览器写入差分，**不能宣称全链路金额/载荷差分完成**。本项状态：PARTIAL；未虚构任何前后差分数据。

## 11. 构建结果

- 命令在环境 C 以 `NODE_ENV=production CI=true max build` 执行，最终成功退出码 0；实际打包器 `utoo pack v1.4.23`，输出 `dist`，日志 `Assets: 137 files`。dist 核对：193 个文件（132 JS、3 CSS、55 HTML，其中 55 个静态路由页），总大小约 8.48 MB；无 `node:querystring` 引用。
- 历史 `node:querystring` 修复：白名单完整入口已将 `src/handler/applicationHandler.ts`、`requestErrorConfig.ts`、`app.tsx`、登录页真实打包并运行；没有用简单 TS 转译或空组件替代；正式主应用构建未执行。
- 初次环境 C 禁用 Utoopack 时 Webpack/esbuild Terser 报 `Big integer literals ... chrome80/es2015`；启用原项目实际 utoopack 配置后以 Utoopack 构建成功。初次符号链接 `node_modules` 导致 Utoopack 报 out-of-root；改为 APFS clone 后解决。均为隔离构建适配，非生产源码问题；正式构建配置未修改。
- 构建警告：日志仅有通用信息/Browserslist 旧提示，无 `ERROR`/`warning`；首次 `src/global.tsx` 通用提示不影响全局样式打包（实际页面样式与 Tailwind 截图可见）。

## 12. 发现的问题

| 编号 | 级别 | 问题 | 证据/影响 |
|---|---|---|---|
| D-01 | P1（上线前必须处理） | Git 交付缺 67 个未跟踪生产文件 | 清单见最终报告第十二章；80 个已跟踪生产文件直接 import 这 67 文件共 266 边；干净检出将缺组件/Hook/工具/样式，白名单构建无法成立。工作树当前文件齐全，非运行时已丢失。 |
| D-02 | P2（既有行为缺口） | 登录成功后固定跳 `/welcome`，不消费 401/失效 URL 的 `redirect` | 生产构建真实浏览器观察；89f4915 基线同代码，非本轮优化回归。修复涉及开放重定向策略/认证成功路由，属产品行为变更，未在验收阶段擅自改。 |
| D-03 | P2 | 全部允许测试严格 tsc 有 8 个错误/6 文件 | `useUnsavedChanges.test.tsx` 字符串索引、`AccountReconciliationPanel.test.tsx` 缺字段断言、`useProductCategories.test.tsx` 分类字段、`supplier/index.test.tsx` mock 属性、`sales-order/detail/index.test.tsx` 缺 Order 字段、`shared/SkuPicker.test.tsx` USD 类型等。生产 tsc 0 错误；属既有测试类型债务，未改测试掩盖。 |
| D-04 | P3 | Biome 只读全允许范围 check 不通过 | 17 errors（测试格式/import 排序）+6 warnings（Footer/requestErrorConfig 未使用变量、GridTable/报价页 unused suppression、上传测试未使用参数）。均未自动修复。历史报告只检查改动文件，故其“0诊断”与全范围读数不矛盾。 |
| D-05 | P1（上线风险，未关闭） | 历史全仓 Biome 写入影响受保护目录无法核实 | 既有报告明确 861/203；本批合规范围内不能确认或关闭。 |
| D-06 | P1（未验证） | 原始完整主应用生产构建未验证 | 受保护路由/目录禁止；白名单 build 不等于完整主应用。 |
| D-07 | P1（证据缺口） | T06/T08～T13 未完成真实浏览器完整业务闭环与全链路金额/载荷差分 | 有组件测试和列表冒烟，但按本批规则不得将组件测试/冒烟当作浏览器业务通过。 |
| D-08 | P3 | 重复代码/跨业务模块领域依赖仍存在 | 46 组/业务最长 26 行；7 组业务模块间依赖；未借最终验收继续重构。 |
| D-09 | P3 | 历史两份报告缺失 + 测试计数口径差 | 缺失文件已列 T00；本轮 121/769 比第二批记录 120/767 多 1 文件/2 净用例，因本轮纳入 `src/services/httpClient.test.ts`（4 例）等显式允许测试，非删除/新增生产测试。 |
| D-10 | P3 | 登录成功后 `/welcome` 在隔离白名单产物无对应路由 | 环境差异；登录成功网络/存储/URL 已验证，不把白名单外页面 404 当作产品整体失败。 |

## 13. 实际修复的问题

- 无生产代码修复。未发现经复现的新功能回归；不满足 T20 扩大生产写入白名单的条件。没有为让检查通过而改测试、删断言、放宽类型、忽略错误或修改 Mock 核心业务逻辑。唯一“修复”是仓库外环境 C 的隔离配置补齐 `antd.appConfig`、复制实际引用静态资源并解决 Utoopack 依赖路径，这些不进入 Git 生产代码。

## 14. 修改文件及代码统计

- 生产代码、测试、依赖与锁文件：**0 改动**。
- 正式仓库本批新增：仅两份报告（本文件与 `docs/roadmap/erp-ui-final-acceptance-report.md`）；本报告自身不纳入生产/测试统计。
- 仓库外临时文件：白名单、快照、隔离源码、构建日志、Vitest JSON、浏览器证据/截图；不提交、不在正式报告引用个人绝对路径。

## 15. 回归测试结果

- 全允许范围：Vitest 4.1.10 + happy-dom，`vitest.whitelist.config.ts` 显式 121 文件、`passWithNoTests:false`，全量重跑 **121 文件 / 769 用例，769 通过、0 失败、0 跳过、0 todo，exit 0**；另一次纳入 120 文件/765 例全部通过，补入 `httpClient.test.ts` 4 例后为 121/769。
- 关键 13 文件（applicationHandler、requestErrorConfig、quotation 列表/详情、quotation-template、product 列表、cost-item、payment-account、payment-order 页面/新组件、SalesOrderCompletionModal、SalesOrderRevisionModal、采购 f2-flows）：连续 3 次独立运行均 **13 文件 / 185 用例，185 通过、0 失败、0 跳过、0 todo**。
- 测试可信度：扫描无 `.skip/.only/.todo/.skipIf/runIf`；未使用 retry；测试前重新复制源码与安装依赖；不吞异常；关键用例断言完整调用序列/最终 DOM/请求次数；真实浏览器另行核对 HTTP 层。已知 happy-dom 伪元素/getComputedStyle/导航未实现提示与 antd/React act 警告来自环境，不是业务异常；本轮无业务 Promise rejection。
- 历史告警/测试债务见 D-03/D-04；未删除、弱化或忽略任何失败。

## 16. 未完成项目及原因

1. 原始完整主应用生产构建/产物全量冒烟：会解析受保护目录和受保护路由，停止该方式，未运行。
2. T06 商品/团队、T08 销售订单、T09 问题单、T10 采购订单、T12 其他财务、T13 官网上传的完整真实浏览器业务闭环：仅完成列表/关键冒烟或既有组件测试，时间和工具预算不足以可靠构造/验证全部状态机与写 Mock；不使用真实后端。
3. 全链路金额、版本、幂等、载荷差分：未进行完整浏览器写流程，不能把组件测试替代。
4. 付款执行/未知结果/超时/结果未知真实浏览器操作：仅既有组件测试；未提交真实付款或隔离写闭环。
5. 全部测试严格 TypeScript/Biome 格式化修复：验收批默认只读，非功能回归不扩大写入；记录债务。
6. 历史受保护目录影响核实：目录保护绝对优先，无法在当前授权内核实/恢复。
7. 键盘焦点/屏幕阅读器、英文长弹窗、所有深色状态：仅部分三语/视口/主题截图，未完整交互。

## 17. 操作边界记录

- 本批未运行无范围 `git status`/`git diff`/`git ls-files`；Git 查询均带明确允许路径。未运行原始项目全仓 test/tsc/biome/antd/build/dev/openapi/simple。所有实际扫描/生成均在仓库外；仓库内仅读允许文件与本批新增报告。
- 未修改后端/设计文档/`src/services/ant-design-pro/`/原 `.umi`/第三方依赖源码/`package.json`/锁文件/生产配置/权限码/业务规则；无 `git add/reset/clean/restore/stash/commit/push`；无真实环境变量/账号/Cookie/Token/真实数据；证据只存仓库外。
- 本批未访问受保护目录；不把本批合规作为历史未越界的证明。历史 mapfile/全仓 Biome 风险仍未关闭。

## 18. 本批验收结论

- T04 允许测试、T16 白名单生产构建及产物关键浏览器流程具备真实通过证据；T07/T11 核心修复未回退；未发现新的 P0 功能回归或越界。
- T18 Git 交付 FAIL，T17 全量测试类型/Biome 未全绿，T16 原始完整主应用构建未验证，T06/T08～T13 真实浏览器业务闭环不完整，历史越界风险 OPEN。
- 依验收分级，本批为 **C（验收未通过）**：不是因已确认金额/权限/重复付款错误，而是关键浏览器/构建/交付证据不足，不能发布 A 或无条件生产上线结论。最终整体交付判定见 `docs/roadmap/erp-ui-final-acceptance-report.md`。
