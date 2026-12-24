# MINI ERP 现行原型与测试站差异及分阶段实施计划

> **第七轮独立复核未通过整体验收。** 后续按[逐页整改计划](erp-ui-page-remediation.md)的 24 个功能页面派工，每轮一页，57 个 R 编号作为页内检查项。第一轮为 **商品管理 → 商品档案**，覆盖列表、SKU、新增编辑、草稿保护、详情、图片和库存。每页分别记录 AI 自测与人工验收。原计划 31 项中，2 项限定范围通过、18 项部分通过、11 项受阻。

> 以下保留 2026-12-20 初始走查基线和历轮执行记录。早期“现状”与“下一任务”均按当时版本理解。旧任务号用于查找第 3–6 节的交互要求、依赖和验收标准。

**优先处理选品、报价明细和订单入账。** 销售实测建单时名称与 SKU 两个搜索框不可用，报价使用另一套筛选。报价编辑的八列表格和原型七列双行排版有结构差异。订单列表缺少四张状态卡和入账筛选，详情将关联采购埋在其他分区。只调主题无法解决这些问题。商品向导、分类树、客户版和团队只读表已复用了不少设计，先保护已对齐部分。


## 0. 执行进度（2026-12-21，DeepSeek Harness，阶段 0/1）

> 本节为执行后的实时交接，写在原计划顶部；原计划第 1–6 节全文保留在下方不变。阶段 0 完成证据采集与只读能力表；阶段 1（W01–W03）按复用 Umi/ProLayout 路线收口，Chrome 实测与本机夹具证据如下；阶段 2+ 未执行。

### 第七轮阶段 6 全量真实验收与差异修复（V01 续，2026-12-22，DeepSeek Harness，追加；前六轮记录见下）

- 范围与边界：仅实施真实环境全量视觉对照、差异修复与复验；只改 Web 工作树源文件、三语配置、本计划及 Git 忽略的本地测试/证据（`screenshot/erp-parity/stage7/`、`tests/erp-parity/stage7/`、`.temp/`）；未提交、未推送、未部署；未改设计仓库、Java、`src/services/ant-design-pro/`、`.umi`；前六轮证据与原文保留。设计仓库 HEAD 仍为 `e4878e5`，§1 九个原型文件未改动（复测前核对工作树指纹一致）。Web 基线 `43b4fa5` 加历轮未提交改动。
- 环境与边界：本地当前工作树 Web 以 `npm run dev`（`UMI_ENV=dev MOCK=none`）启动于 `http://127.0.0.1:8000`，经 `.env.local` 既有配置连接真实测试后端；原型从设计工作树 `prototypes/` 以只读静态服务提供（未写设计目录）。本机 Google Chrome（Playwright `channel=chrome`，headless，100% 缩放，独立无登录资料上下文），简体中文；仅通过正常 `/user/login` 表单登录用户授权的四个真实测试账号，未导出 Cookie/令牌/浏览器资料，未把账号、密码、真实人员、客户、薪资、账号、地址或后端地址写入文件/脚本/日志/截图/报告（截图仅含系统真实业务展示，证据保存在本地忽略目录）。未连接生产、未部署；已部署站是否含本轮改动不在本轮实测范围。
- 真实身份与权限矩阵复核（本轮实测）：四身份均登录成功并逐一核对：管理员 `SUPER_ADMIN`（175 权限）、销售员 `SALES`（74，`salespersonIdentity` 存在）、代理员 `AGENT`（15，`agentIdentity` 存在）、财务 `FINANCE`（93）。24 入口 × 4 角色真实直达复核结果与第六轮 §0 矩阵完全一致：**62 可达 / 34 无权403**（管理员 24/0、销售员 16/8、代理员 6/18、财务 16/8）；无权项在侧栏菜单均不可见（菜单业务链接集合 = 可达集合；ADMIN 24、SALES 16、AGENT 6、FINANCE 16，均无多余或缺失），直达显示 403 且不渲染业务页。无权单元清单：SALES 为 payment-review、fund-transaction、payment-order、agent-commission、agent-payout、salesperson、agent、my-salespeople；AGENT 为 product、product-category、product-unit、quotation、quotation-template、purchase-order、supplier、payment-review、payment-account、cost-item、company-account、fund-transaction、reimbursement-order、payment-order、sales-commission、sales-payroll、salesperson、agent；FINANCE 为 product、product-category、product-unit、quotation、quotation-template、salesperson、agent、my-salespeople。证据：`screenshot/erp-parity/stage7/identity-*.json`、`real-audit.json`、`metrics/real-*.json`。
- 全量真实视觉配对（本轮）：62 个可达角色×入口单元 × 4 视口（1920×1080、1366×768、800×900、390×844）× 2 主题（浅/深）= **496 组真实对照全部采集**（站点 496 帧 `screenshot/erp-parity/stage7/real/{ROLE}-{entry}-{vp}-{theme}.png`；原型 24 入口×4 视口×2 主题=192 帧 `screenshot/erp-parity/stage7/proto/{entry}-{vp}-{theme}.png`，原型为入口级无角色状态）。全部 496 组：主题校验一致 496/496（修复原型抓取主题切换后重采）、站点与原型 `bodyOverflow=0` 496/496、站点运行时 `pageerror`/console error=0、真实 API `status>=400`=0、业务页级横向溢出=0。几何指标（顶栏/侧栏/内容区/标题/面包屑/四卡/面板/表头/首末行/主按钮/页脚/行数/滚动）见 `metrics/real-*.json`、`metrics/proto.json`；逐组差异汇总 `compare-summary.json` 与 `checks/geometry-issues.txt`；像素差辅助统计 `checks/pixel-diff.json`、`pixel-diff-summary.json`（各入口平均像素差异 3–9%，主因真实数据/原型演示数据量、角色态、正式壳层与后端缺口提示不同，仅作辅助不替代逐组尺寸检查）。统一对照状态：浅/深主题、zh-CN、五个业务分组默认展开（本轮修复后与原型一致）、其余正式菜单（密码库/官网配置/系统管理）无原型对应项保持收起；数据不等价处按模块逐项说明。最终逐组几何复核仅剩：表头高度 0 组超差（全部对齐到 39–44.59 与原型差 ≤1px）；标题/顶栏/侧栏/面包屑/内容区 0 组超差；`compare-summary.json` 中 124 组超阈值项全部为数据内容行高（214 行：真实记录行数/两行信息比原型演示少）、panelY 纵向偏移（182 行：真实独有角色提示/双币溯源条/提成发放说明条、禁用筛选与说明行等，逐条见上文）、800 视口商品/分类/单位/报价/模板面板左右 16 vs 原型 clamp 值 25.1（16 行，计划 W02 明示“≤800 左右 16”，解释保留）与公司账户四步卡同 4 列网格被统计检测的 20 行（非页面缺陷）；无未解释差异。改前保留 `before/`（214 帧，修复前 1920/1366/800 部分角色帧），改后为 `real/` 全量 496 帧。
- 本轮前端修复（真实对照发现，均三语同步并回归共享调用页）：
  1. 外壳菜单：`src/components/WorkspaceChrome/index.tsx` 侧栏默认仅展开当前分组改为默认展开五个业务分组（商品/销售/采购/财务/团队，与原型一致），其余正式菜单保持收起；496 帧复核菜单展开态与当前模块高亮正常。
  2. 中性提示条：将 10 个文件中的 14 处页面/面板/弹层顶部蓝色 Ant `Alert info` 信息提示统一替换为共享中性 `groupHint`（与原型 `.od-notice` 同为 12×16 内边距、1px 边框、8px 圆角、13px/1.7 行高）：`sales-manager/sales-order/index.tsx`（角色只读两类提示）、`sales-manager/problem-order/index.tsx`（双币说明）、`finance-manager/payment-account/index.tsx`、`finance-manager/cost-item/index.tsx`（移至面板外全宽，panelY 对齐原型 290.1）、`finance-manager/company-account/index.tsx`（原信息条+黄色 D4 阻塞提示合为一条中性说明）、`finance-manager/fund-transaction/FundLedgerList.tsx`（统一词禁用说明与账户筛选受限说明）、`finance-manager/commissions/CommissionList.tsx`（F4 回查说明）、`finance-manager/reimbursement-order/index.tsx`、`sales-manager/shared/ProductPicker.tsx`（选品提示与 D2 禁用说明）、`sales-manager/sales-order/create/index.tsx`（归属说明改中性条）。直接位于 WorkspacePage 内容网格的提示条补 `!mb-0`，消除与父级 16px gap 叠加的额外 16px 间距（sales-order/problem-order/payment-account/cost-item/company-account/CommissionList/FundLedgerList/reimbursement-order）；错误/提交不确定等语义告警保留 Ant Alert。
  3. 列表表格密度（对齐原型表头 43.6、单元格 17×16）：`src/components/WorkspacePage/index.style.ts` 新增 `protoTableRows`、`protoProTable`、`quoteProTable`；应用于共享 GridTable 列表页 `sales-order`、`problem-order`、`purchase-order`、`company-account`、`fund-transaction`、`reimbursement-order`、`sales-order-payment` 及 `payment-order/components/{PaymentOrderTable,SupplierPayablesTab,PersonnelPaymentsTab}.tsx`（表头实测 39→43.59）；应用于 ProTable 列表 `purchase-manager/supplier`、`finance-manager/payment-account`、`cost-item`、`commissions/CommissionList`（表头 46.69→43.59，行内边距 10×8→17×16；supplier 行高 65.3→75.28 vs 原型 77.7、payment-account 76.28、cost-item 75.28）与 `sales-manager/quotation-template`（表头 46.69→39 vs 原型 38.5，内边距 10×12/16 对齐 qt-table）；团队列表与商品/报价原有 ProTable 表头保持 44.59/39.6/39（与原型差 ≤1px）。未修改 GridTable 全局默认值，避免影响编辑器/详情表。
  4. 订单列表货值列头由“金额”改为原型“总售价 / 税金”，三语新增 `totalSaleTax`（`src/locales/{zh-CN,zh-TW,en-US}/order.ts`）。
  5. 修复 F04 同模块既有缺陷：`finance-manager/company-account/ConfirmOpeningModal.tsx` 缺 `Button` 导入导致确认期初弹窗运行时 `ReferenceError` 与既有单测失败；修复后该单测转通过。
- 逐任务实测/差异/复验（角色·页面·状态；证据均在 `screenshot/erp-parity/stage7/`，各角色可达入口均有 4 视口×2 主题真实帧；V-A/V-B/V-C 帧在 `real-walk/`，详情/新增/编辑/弹窗/抽屉/筛选页签只读交互帧在 `interactions/`，脚本 `tests/erp-parity/stage7/interactions.mjs` 结果 `interactions/results.json`：29/29 用例成功、0 业务写请求、0 pageerror）：
  - W01 欢迎与外壳（四角色；真实 4×2 帧）：管理员/销售/代理/财务欢迎页均正常渲染标准页头与按权限显示的快捷卡；修复后默认五个业务分组展开与原型一致，正式壳层额外分组（密码库/官网配置/系统管理）无原型项收起、顶部语言/设置/用户与页脚版权为正式能力保留（有意差异）。未在本轮重新实测移动端菜单焦点循环（沿用前轮夹具/单测）。**部分通过**。
  - W02 标题、面包屑与主题（四角色；真实 496 组）：标题/面包屑位置、字号、高度与原型全部在容差内（无 titleX/Y/H/Fs 超差）；主题切换后 URL 与输入保留、面包屑尝试离开弹确认、取消后地址/名称/编码保留、全程无 `/product/create` 写请求（`real-walk/vA-05-after-cancel.png`、`results.json`；亦见 `real-leave-check`）。**真实通过（本轮只读/草稿保护范围）**。
  - W03 列表、表单与反馈（四角色；真实 496 组 + 29 交互帧）：共享列表/面板/表头/行高/四卡/筛选/分页与原型对齐（本轮修复表头 43.59 与单元格 17×16、提示条）；错误/重试状态未在真实后端主动触发（沿用前轮单测/夹具），移动端 800 商品/报价面板左右 16 vs 原型 clamp(14,3.2cqw,36)=25.1 为计划 W02 明示的“≤800 左右 16”差异，解释保留。**部分通过**。
  - G01 商品档案/向导/详情/库存（ADMIN、SALES；真实列表 4 条）：列表、状态计数、筛选布局、图片缩略图、分页、行高 63 与原型一致；真实打开查看详情页与新增商品页（`interactions/ADMIN-product-detail.png`、`ADMIN-product-create.png`）；原型演示入口“单据选品演示”为设计演示功能不复制。向导步骤、组合选择/批填/库存冲突写操作未在真实环境提交，沿用前轮夹具/单测。**部分通过**。
  - G02 商品分类（ADMIN、SALES；真实 2 级树/详情）：双栏比例、树高亮、详情字段与操作与原型一致；真实“新增顶级分类”弹层打开/Esc 关闭（`interactions/ADMIN-product-category-new.png`）；新增/编辑提交、删除受限、查看分类商品跳转未在真实环境提交验证。**部分通过**。
  - G03 计量单位（ADMIN、SALES；真实 2 条）：列顺序、行操作、搜索与“使用情况”列位置已对齐，但真实引用计数受 D1 阻塞显示“待联调”，删除引用校验写操作未实测。**受阻（D1/BG7-01）**。
  - S01 选品弹窗（ADMIN/SALES；真实商品 4 条）：订单与报价/模板共用同一 1200 宽选品弹层（宽高、双行表体、跨页勾选保留、取消/Esc、分类筛选可用），`interactions/SALES-quotation-picker.png`）；名称/SKU 独立检索因 D2 缺字段仍禁用并标注“暂不可用”，未伪造查询；灰色提示条已由蓝 Alert 改中性。**受阻（D2/BG7-02）**。
  - Q01 报价单列表/详情/复制（SALES 真实 2 条；ADMIN 空态、FINANCE/AGENT 无权）：列表空态/有数据、标题、日期区间、右对齐金额、状态与操作列、详情页与客户版入口正常（`interactions/SALES-quotation-detail.png`、`SALES-quotation-customer-preview.png`）；管理员空态与原型的演示 8 条为数据差异。复制弹窗、删除失败保留、转单写操作未在真实环境提交。**部分通过**。
  - Q02 报价编辑器（SALES；真实新建页）：新建页三栏/右栏 400、客户四列、明细网格、行数展示与原型一致；真实打开“添加商品”1200 选品与“套用模板”弹层并 Esc 关闭（`interactions/SALES-quotation-create.png`、`SALES-quotation-template-chooser.png`）；未提交保存/修改/复制/冲突写流程。**部分通过**。
  - Q03 客户版（SALES；真实已转单报价详情打开客户版）：独立深蓝白暖金纸张布局、客户版从详情入口打开正常（`interactions/SALES-quotation-customer-preview.png`）；未对每个真实单据做完整长截图与采集模式/历史入口逐项核对。**部分通过**。
  - Q04 报价模板（ADMIN 空态、SALES 1 条）：个人/公共页签、筛选、空态、表头（本轮 46.69→39 vs 原型 38.5）、行操作与模板选择器 850 宽正常（`interactions/SALES-quotation-template-chooser.png`）；空白草稿应用替换确认、另存模板等我写流程未在真实环境提交。**部分通过**。
  - O02 新建订单（SALES；真实建单页）：归属信息带（销售员/实际创建账号/下单代理/提成预览/来源）、客户与收货、订单商品区、选品 1200 弹层与原型一致；归属提示条已改中性（`interactions/SALES-sales-order-create.png`、`SALES-sales-order-picker.png`）；异币缺价/开票/提交创建/收款写流程未在真实环境实测。**部分通过**。
  - O01 订单列表（四角色；ADMIN 5 条、SALES 5 条、AGENT 0 条只读、FINANCE 5 条）：四卡（管理员/财务真实全部 5 条 + 其余三卡“—”明示接口未提供）、筛选、八列表头（货款列头本轮改为“总售价 / 税金”）、状态/入账、待审分流、代理只读空态与不推荐建单、提示条中性化后与原型布局一致；入账状态/代理关联筛选禁用与全范围聚合为 D3 阻塞，行高差异源于真实已入账利润/失败信息行（有意保留）。**受阻（D3/BG7-03）**。
  - O03 订单详情与结算（ADMIN/SALES/FINANCE；真实已入账/已取消详情）：五分区横向标签、标题、客户、商品表、收款记录、成本、关联采购、完结入账只读回查布局正常（`interactions/ADMIN-sales-order-detail.png`）；真实数据无待入账/失败待重试/待完结可写样本，完结预览、修订、入账重试/成功、取消订单等写链路未在真实环境提交；三卡/待审计入口受 D3。**受阻（D3/BG7-03）**。
  - O04 问题订单（ADMIN/SALES/FINANCE 真实 3 条、AGENT 0 条）：四卡、原币损失溯源条、11 列、状态/确认/赔付标签、新建问题单弹层与详情页正常（`interactions/ADMIN-problem-order-detail.png`、`ADMIN-problem-order-create.png`）；面板前说明条改为中性并与原型一致，但真实额外保留“原销售币种损失”溯源条（原型无对应真实数据块，计划要求保留）；标题/客户销售合并检索与例外笔数受 D4，草稿/确认/赔付/关闭写链路未真实提交。**受阻（D4/BG7-04）**。
  - F01 收款审核（ADMIN/FINANCE 真实待审 0、已通过 5、已驳回 2、已作废 0；销售员/代理无权）：四卡真实统计、筛选、空态与切换“已通过”页签（`interactions/FINANCE-payment-review-approved.png`）正常；真实待审为 0，无待审记录可供核对/通过/驳回/凭证重试实测，单笔/多笔分流依赖 D3。**部分通过（D3 待审定位 + 写链路未测）**。
  - F02 收款账户（ADMIN/SALES/FINANCE 真实 2 条）：用途提示条改为面板外中性条（panelY 对齐原型 290.1）、四筛选/查询重置、账号前导零、状态与操作、真实新增账户弹层打开/Esc 关闭（`interactions/ADMIN-payment-account-new.png`）；编辑取消、启停确认写入未在真实环境提交。**部分通过**。
  - F03 成本项配置（ADMIN/SALES/FINANCE 真实 2 条）：提示条移至面板外中性条、筛选/四列表、系统项只读说明、真实新增弹层打开/Esc（`interactions/ADMIN-cost-item-new.png`）；说明检索受 D4a/BG7-05 阻塞（仅名称匹配已明示），启停写入未实测。**受阻（D4/BG7-05）**。
  - P01 采购单（ADMIN/SALES/FINANCE 真实 3 条）：四卡、四显式标签筛选、八列表头（本轮 39→43.59）、第三方单号行内编辑/详情入口、真实详情页（`interactions/ADMIN-purchase-detail.png`）正常；关联订单选择、审批/收货/发票/付款写链路未在真实环境提交；行高差异为真实数据行少行/短内容。**部分通过**。
  - P02 供应商（ADMIN/SALES/FINANCE 真实 1 条）：筛选、表头（46.69→43.59）、行高 75.28 vs 77.7、两行联系人/收款资料、新增供应商弹层 880 与 Esc（`interactions/ADMIN-supplier-new.png`）正常；同步确认“当前状态”列受 BG7-09 阻塞，修改收款同步写入未真实提交。**受阻（P02/BG7-09）**。
  - F04 公司账户（ADMIN/SALES/FINANCE 真实 3 条）：四步导引、四卡、提示（本轮合并为一条中性说明）、六列表头（39→43.59）、行高/操作、真实详情页与新增弹层（`interactions/ADMIN-company-account-detail.png`、`ADMIN-company-account-new.png`）正常；合并 OR 搜索与全范围差异统计受 D4/BG7-06，启账/核对/期初写链路未真实提交。另修复确认期初弹窗缺 `Button` 导致既有单测失败。**受阻（D4/BG7-06）**。
  - F05 资金流水（ADMIN/FINANCE 真实 13 条；销售/代理无权）：四卡、八列、两个日期区间、四卡与列表同源统计、详情弹层打开/Esc（`interactions/ADMIN-fund-detail.png`）、提示条改中性（面板前警告改为中性提示）；统一关键词受 D4/BG7-07 禁用，精确条件保留；补凭证/更正/冲正/真实退回写链路未真实提交。**受阻（D4/BG7-07）**。
  - F06 报销单（ADMIN/SALES/FINANCE 真实 1 条）：四卡、筛选、七列、详情页（`interactions/ADMIN-reimbursement-detail.png`）、提示条改中性、无手工新建保持；财务核对/补正/驳回/生成员工付款等写链路未在真实环境提交，已付/不可重复执行由状态与既有单测保留。**部分通过**。
  - F07 付款管理（ADMIN/FINANCE 真实 8 条、6 组页签；销售/代理无权）：六组页签、徽标规则（零值隐藏）、四卡、分组说明、列表表头 39→43.59、真实付款详情（`interactions/ADMIN-payment-order-detail.png`）与切换“采购货款”页签（`interactions/FINANCE-payment-order-purchase.png`）正常；执行付款/选择供应商付款单/结果未知核对写链路未真实提交（避免真实资金动作）；部分状态词表受后端枚举限制沿用前轮说明。**部分通过**。
  - T01 销售档案（ADMIN 真实 2 条；其余角色无权或仅管理员/销售可达规则按真实矩阵）：五列含基本工资（管理员有读权限时显示）、筛选、行高 83、真实详情页与新增弹层（`interactions/ADMIN-salesperson-detail.png`、`ADMIN-salesperson-new.png`）正常；无薪资读权限角色与实际写入编辑未在真实环境切换账号验证（销售员无权访问该页），工资隔离写入沿用前轮单测/夹具。**部分通过**。
  - T02 代理档案（ADMIN 真实 1 条）：五列、表头 44.59 vs 43.6（差 1px）、行高 82 vs 83、真实详情页（`interactions/ADMIN-agent-detail.png`）正常；由名单跳转销售详情/返回、编辑解绑/停用确认/变化记录写入未在真实环境提交。**部分通过**。
  - T03 我的销售（AGENT 真实 1 条；ADMIN 未绑定空态；销售/财务无权）：`agentIdentity` 真实存在（D6 已具备），代理页显示当前代理范围/四列只读名单；管理员未绑定代理提示与原型代理态差异为正常双状态（计划明示）；无电话/工资/账号/管理跳转。真实帧 `real/AGENT-my-salespeople-*.png`、`interactions/AGENT-my-salespeople.png`。未绑定空态/加载失败/改绑后刷新仅前轮夹具/单测。**真实通过（本轮只读范围）**。
  - F08 销售提成（ADMIN/SALES/FINANCE 真实 4 条；销售/财务均可达）：四卡（合计真实，其余三卡“—”标明缺口）、完结月说明与销售薪资入口、列表、真实计算依据 920 弹层打开/Esc（`interactions/ADMIN-sales-commission-detail.png`）、蓝色提示条改中性；已发/待发/例外/追回汇总与发放状态筛选受 D5/BG7-08，计提/生成/付款写链路未真实提交。**受阻（D5/BG7-08）**。
  - F09 代理佣金（ADMIN/FINANCE/AGENT；真实管理员与财务空态、代理空态）：入口、四卡（合计真实、其余“—”）、列表空态与说明、代理发放入口正常；真实测试数据无已入账提成明细，发放状态/历史追回受 D5/BG7-08；佣金详情在空数据下无行可开（详情弹层组件与前轮夹具验证保留）。**受阻（D5/BG7-08）**。
  - F10 销售薪资（ADMIN/FINANCE 真实 2 条、SALES 本人 1 条；代理无权）：496 组重拍复核：表头 43.6 对齐原型、行高 92/93.6、筛选/查询/本人只读/提示条正常；真实详情链接页打开（`interactions/ADMIN-sales-payroll-detail.png`）；月度生成/复核/付款/失败补缺写链路未在真实环境提交，生成结果面板真实无待生成任务。**部分通过**。
  - F11 代理发放（ADMIN/FINANCE 真实空态；AGENT 空态）：496 组重拍复核：表头/行高、空态布局、页头入口正常；真实“生成月度佣金结算”弹层打开/Esc（`interactions/ADMIN-agent-payout-generate.png`）；真实无发放单，生成/复核/付款写链路未真实提交。**部分通过**。
  - V-A 至 V-G 真实实走（本轮只读/安全范围）：V-A 管理员商品新增页填草稿→切深色→经菜单/面包屑尝试离开→取消后 URL/名称/编码保留、输入不丢、无写请求（`real-walk/results.json`、`real-walk/vA-*.png`）；V-B 销售报价列表/新建→选品弹层（1200×800）→Esc→套用模板弹层→预览客户版（无采购价/内部备注/利润）→真实已转单详情（`real-walk/vB-*.png`）；V-C 销售直接建单页显示归属/收件/商品区→选品弹层→Esc，无提交（`real-walk/vC-*.png`）；V-D/V-E/V-F/V-G 通过真实角色权限页、订单/采购/资金/提成/薪资/发放/团队只读渲染及只读交互核实（ADMIN 采购单列表/详情、供应商、付款管理/详情、资金流水/详情、订单列表/详情、问题订单/弹层、公司账户/详情、报销详情、团队详情；FINANCE 付款管理/详情/页签、收款审核空态与已通过、资金/采购/供应商；SALES 报价/建单/本人薪资；AGENT 我的销售/订单空态/提成空态），对应帧见 `interactions/`、`real-walk/`。**V-D/V-E/V-F/V-G 涉及的审批、报销/供应商付款、完结入账重试、问题单赔付、提成生成/复核/发放/回执/退回真实写链路，因共享真实测试环境无已确认专用隔离数据且可能产生资金/外部影响，本轮未提交，单列为阻塞；历轮本地夹具/单测仅作模拟证据，不计真实通过。**
- D1–D6/P02 重查（只读 Java/Web；本轮实测真实接口与页面表现）：D1、D2、D3、D4、D5、P02 缺口仍在（字段/谓词与第六轮记录一致，无新增接口），D6 已具备且真实登录响应含 `salespersonIdentity`/`agentIdentity`。剩余后端接口缺口独立待办（本轮新增编号，仅列接口任务，不改 Java）：
  - **BG7-01（D1 · G03）单位引用计数**：`ProductUnit` 列表/接口为每个单位批量返回 SKU 引用数与规格引用数（字段语义：按单位 ID 统计仍被有效 SKU/规格引用的数量，引用过滤口径须含停用但未删除 SKU，与后端删除校验一致）；权限沿用单位列表查询权限（授权角色即可见计数）；影响 G03“使用情况”N 条 SKU · M 个规格与删除前提示；复测条件：无引用、仅规格引用、两者引用三类真实单位计数准确，被引用单位删除仍被服务端拒绝，解除引用后计数归零。
  - **BG7-02（D2 · S01）独立选品检索与分类字段**：`/salesOrder/sku/options`、`/quotation/sku/options`、`/quotation/template/personal/sku/options` 增加独立 `name`（仅匹配商品名称）与 `skuCode/code`（仅匹配 SKU 编码）筛选，二者 trim、忽略大小写，同时提供取交集；`ProductOptionVO` 补充分类字段（分类名称/ID）以显示“商品分类”列；分页 `total` 必须与过滤后结果一致；权限沿用各入口现有数据范围与报价/订单/模板权限，不可放宽；影响订单/报价/模板三处 S01 名称/SKU 搜索与分类列；复测条件：造名称与编码交叉命中的 SKU，分别验证单条件、交集、空结果 total=0、分页与跨页勾选保留、首条锁币/模板范围一致。
  - **BG7-03（D3 · O01/O03/F01）订单聚合与筛选/待审定位**：`SalesOrderQuery`/列表增加 `postingStatus`（待入账/失败待重试/已入账）与代理关联状态（已关联代理/无代理，不能以 agentId 特定值替代）谓词；提供当前授权范围全量聚合：全部订单（含已取消并单列）、收款中/待完结、已完结待入账、已完结已入账数量/金额口径，以及每单待审收款笔数/最新待审收款定位（或 `SalesOrderPaymentQuery` 支持 `orderId`+`status=PENDING` 与服务端 total）；权限沿用订单可见范围（销售本人、代理按建单冻结归属只读、财务/管理员全范围）；影响 O01 四卡与筛选、O03 待审计入口与详情、F01 待审定位；复测条件：真实四状态与多待审订单下四卡与分页 total 不随翻页变化、取消单不混入已入账、无权限代理不触发建单请求。
  - **BG7-04（D4a · O04）问题单检索/OR 与例外笔数**：`SalesOrderProblemQueryVO`/Mapper 支持问题单号或标题的关键词匹配，客户/销售员支持合并 OR（或提供独立字段并明确组合语义，不得把两条件隐式 AND 冒充 OR）；`ProblemStatVO` 增加待处理例外扣成笔数（有效且待处理例外记录数）；权限沿用问题单可见范围；影响 O04 标题检索、客户/销售员筛选、剩余待付卡副文案笔数；复测条件：真实多条问题单标题命中、OR 命中、例外笔数与列表/详情一致，未授权范围不可见。
  - **BG7-05（D4b · F03）成本项说明检索**：`CostItemServiceImpl.listByPage` 支持名称 OR 说明的合并匹配（trim、忽略大小写），权限沿用成本项查询权限且系统项只读限制不变；影响 F03 名称/说明筛选；复测条件：说明词命中人工项、系统采购成本仍不可停用/人工选择、停用项联动正确。
  - **BG7-06（D4c · F04）公司账户合并检索与差异统计**：公司账户列表支持账户名称/银行与账号/户名的合并 OR 检索（明确字段集合），并提供全范围待核对差异统计（非零差异账户数/差异额，权限跟随余额权限，无余额权限不返回金额）；权限沿用账户查询/余额权限；影响 F04 首行搜索与第四卡真实值；复测条件：跨字段关键词命中、无余额权限不泄漏金额、差异卡与核对记录汇总一致、不随分页变化。
  - **BG7-07（D4d · F05）资金流水统一关键词**：`FundTransactionQuery`/stat 支持统一关键词对明确字段集（业务单号/名称、来源单号、关联订单号、往来对象、流水号等，需后端定义）的 OR 匹配，并使 stat 与 list 同筛选同源；权限沿用流水可见范围；影响 F05 首行“业务单号/名称”统一词输入与四卡；复测条件：各字段关键词命中、与类型/账户/日期范围组合、翻页 stat 不变、无权限范围不可见。
  - **BG7-08（D5 · F08/F09/F10/F11）提成/佣金发放汇总与追查**：按当前授权数据范围提供合计、已随工资发放、待随工资发放、待处理例外扣成、历史追回余额等聚合（需定义“已发/待发”与工资/发放单回执口径），列表增加发放状态（及月份）查询谓词；详情补充关联例外单、逐笔发放流水/回执、历史调整条目（可复用工资/发放/付款接口并补充关联 ID）；权限沿用财务全量、销售本人、代理本人范围；影响 F08/F09 四卡与发放状态筛选、F10/F11 详情回查；复测条件：真实已发/待发/例外/退回案例与工资单/发放单/付款回执对账一致，零应发与无权限分开，不遍历全库不补 0。
  - **BG7-09（P02 · 供应商同步目标状态）**：`SupplierPaymentSyncTargetVO` 增加当前状态（及可选同步跳过统计）；权限沿用供应商编辑与付款管理权限；影响 P02 同步确认弹窗“当前状态”列与结果提示；复测条件：已付/部分付/待核对/作废付款单中仅允许同步的未付记录进入列表且状态正确，取消不改、确认后已付快照不变。
- 检查结果（分开记录）：改动文件定向 `npx biome lint` 23 个文件 0 错误（本轮最终改动 23 个文件：20 个源文件 + 3 个三语配置）；关联 Vitest（sales-order/problem-order/payment-account/cost-item/company-account/fund-transaction/commissions/reimbursement-order 8 目录）初跑 237 项 1 失败（`OpeningModals.test.tsx` 既有缺 Button），修复 `ConfirmOpeningModal` 后由全量测试复核转通过；全量 `npm test` 首跑 841/859 通过、18 失败（其中 15 项为既有 `payouts/{GenerateModal,PayoutActionModal,SupplementModal}.test.tsx` 缺 `history` mock 的历史失败，另 3 项 `payment-order/index.test.tsx` 1 项与 `product-manager/product/index.test.tsx` 2 项为并发负载下 15s 超时）；隔离重跑后两文件 53/53 通过，故剩余既有失败 15 项（3 文件）均非本轮改动引入。`npm run lint` 退出 1：Biome 全仓 57 errors / 154 warnings 全部集中在 Git 忽略的 `.temp/erp-parity/*.mjs` 11 个历史/本轮本地探针脚本（本轮修改源文件定向 0 错误），因而未执行到其后的 tsc；单独 `npm run tsc` 退出 1，52 个既有错误（较前轮 54 减少 2，即本轮修复的 `ConfirmOpeningModal` 未导入 `Button` 2 条；其余全在既有 e2e/旧测试、`website-config` 既有类型、`fund-transaction/{CorrectModal,RefundModal}.tsx` 既有缺 `Button`、`ProfileFilter.tsx` 既有类型），本轮修改文件 0 tsc 错误。`HOME=.temp/stage7-antd-home npx antd lint ./src` 退出 0：Scanned 567，0 deprecated / 0 a11y / 12 usage（均为既有 `requestErrorConfig.ts`、`menu-manage`）；直接运行因缓存目录写权限报 `node:fs:622` 退出 1，属环境缓存问题非源码问题。本地测试/证据/脚本/日志均已用 `git check-ignore -v` 核验在忽略的 `tests/`、`screenshot/`、`.temp/`。未跑项：真实写链路 E2E（无隔离专用数据）、已部署站复验、全量视口下的真实失败重试与焦点/键盘逐控件（本轮只读交互 29 用例 + 前轮夹具/单测覆盖）。
- 统计（本轮真实环境，不整批签收）：31 个 UI 任务中 **真实通过 2**（W02、T03，限定本轮已核实的真实只读/草稿保护范围）、**部分通过 18**（W01、W03、G01、G02、Q01–Q04、O02、F01、F02、P01、F06、F07、T01、T02、F10、F11；另有真实写链路/细节未测需补齐）、**受阻 11**（G03、S01、O01、O03、O04、F03、P02、F04、F05、F08、F09，均因 D1–D5/P02 接口缺口或依赖其的待审定位/写入）、**未测（真实写链路）**：V-C 建单/收款、V-D 采购审批→报销/付款→验收核票、V-E 完结入账/修订/重试与问题赔付、V-F 代理编辑解绑写、V-G 提成生成/复核/发放/回执/退回及对应页面提交按钮，**仅模拟**证据为历轮本地夹具/Vitest（不计入真实通过）；无权角色×入口单元 34（共 96 单元中的 34，另真实通过/可达 62 单元的画面均已采集）；真实整批签收 **否**。
- 下一任务：后端按 BG7-01–BG7-09 补充接口字段/谓词/聚合后复测对应受阻项；在确认隔离且无资金/外部影响的专用测试数据上补 V-C 至 V-G 真实写链路；对剩余 18 项部分通过补齐真实失败/重试/焦点/键盘与写后复验；发布部署与整批签收另行确认。


### 第六轮阶段 6 全面验收与差异修复（V01，2026-12-22，DeepSeek Harness，追加；前五轮记录见下）

- 范围与边界：仅修改 Web 工作树 F10/F11 相关前端、三语配置、共享样式与 Git 忽略的本地测试/证据/报告；未提交、未推送、未部署；未改设计仓库、Java、`src/services/ant-design-pro/`、`.umi`。设计工作树 HEAD 仍为 `e4878e5`，§1 九个原型文件 SHA-256 前 12 位复算全部一致；Web 基线 `43b4fa5` 加前五轮及本轮未提交改动；前五轮证据、原文与计划正文保留。
- 真实环境与角色（本轮实测）：以当前工作树 Web（本地 8000，`npm run dev`，`MOCK=none`）连接 `.env.local` 中现有真实测试后端（地址不落文档），本机 Google Chrome（Playwright `channel=chrome`，headless，100% 缩放，独立无登录资料上下文），通过正常 `/user/login` 界面逐一登录四个真实测试身份；未导出浏览器资料、Cookie、令牌，未读取/保存/输出密码、真实地址、个人账号、薪资或客户敏感数据；本段只记角色码、权限数量与脱敏统计。四身份登录均成功：管理员 `roleCode=SUPER_ADMIN`（175 权限）、销售员 `SALES`（74，`salespersonIdentity` 存在）、代理员 `AGENT`（15，`agentIdentity` 存在）、财务 `FINANCE`（93）；角色上下文互不复用。证据 `screenshot/erp-parity/stage6/identity-*.json`、`screenshot/erp-parity/stage6/real/audit-*.json`、真实页面截图 `screenshot/erp-parity/stage6/real/screens/<ROLE>/<entry>.png`。
- 24 入口 × 四角色真实授权/直达覆盖矩阵（本轮实登逐页走查；“可达”只表示该角色真实菜单/直达可渲染，不等同于该任务全部验收签收；“无权403”表示直达被保护页拦截、未渲染业务内容）：

| 入口 | 管理员 | 销售员 | 代理员 | 财务 |
| --- | --- | --- | --- | --- |
| welcome | 可达 | 可达 | 可达 | 可达 |
| product | 可达 | 可达 | 无权403 | 无权403 |
| product-category | 可达 | 可达 | 无权403 | 无权403 |
| product-unit | 可达 | 可达 | 无权403 | 无权403 |
| quotation | 可达 | 可达 | 无权403 | 无权403 |
| quotation-template | 可达 | 可达 | 无权403 | 无权403 |
| sales-order | 可达 | 可达 | 可达 | 可达 |
| problem-order | 可达 | 可达 | 可达 | 可达 |
| purchase-order | 可达 | 可达 | 无权403 | 可达 |
| supplier | 可达 | 可达 | 无权403 | 可达 |
| payment-review | 可达 | 无权403 | 无权403 | 可达 |
| payment-account | 可达 | 可达 | 无权403 | 可达 |
| cost-item | 可达 | 可达 | 无权403 | 可达 |
| company-account | 可达 | 可达 | 无权403 | 可达 |
| fund-transaction | 可达 | 无权403 | 无权403 | 可达 |
| reimbursement-order | 可达 | 可达 | 无权403 | 可达 |
| payment-order | 可达 | 无权403 | 无权403 | 可达 |
| sales-commission | 可达 | 可达 | 无权403 | 可达 |
| agent-commission | 可达 | 无权403 | 可达 | 可达 |
| sales-payroll | 可达 | 可达 | 无权403 | 可达 |
| agent-payout | 可达 | 无权403 | 可达 | 可达 |
| salesperson | 可达 | 无权403 | 无权403 | 无权403 |
| agent | 可达 | 无权403 | 无权403 | 无权403 |
| my-salespeople | 可达 | 无权403 | 可达 | 无权403 |

- 覆盖矩阵统计：96 个入口×角色单元全部在真实 Chrome 实测；62 可达 / 34 无权403（管理员 24/0，销售员 16/8，代理员 6/18，财务 16/8）。无权直达页均显示 403 提示且不渲染业务页面；页面级横向溢出检查 0（各角色已渲染页面），本轮真实审计无 API 失败。敏感范围隔离实测：销售员 `sales-payroll` 仅 1 条本人记录并显示本人只读提示；代理员 `my-salespeople` 仅 1 条当前绑定记录、`sales-order` 仅只读范围且 0 条、`agent-commission`/`agent-payout` 空态；财务无商品/报价/团队路由；管理员全可达。注：真实环境角色授权范围与前几轮本地夹具假设不同，后续验收必须以本矩阵真实权限为准。
- 真实授权响应与只读契约重查（只读真实 API，结果 `screenshot/erp-parity/stage6/contracts/real-contract-summary.json`，日志 `screenshot/erp-parity/stage6/checks/stage6-contract-probe.log`）：D1 仍缺失——`/product/unit/list` 返回 2 条但字段仅 `code/createUser/gmtCreate/gmtModified/id/isDeleted/name/sortOrder/updateUser`，无 SKU/规格引用计数；D2 仍缺失——`/salesOrder/sku/options`、`/quotation/sku/options`、`/quotation/template/personal/sku/options` 返回记录无分类字段（`ProductOptionVO` 无 category），Java `ProductQueryVO` 仅 `keyword`，独立名称/SKU 谓词与交集未提供；D3 仍缺失——订单列表 VO 含 `postingStatus/hasPostingFailure` 等派生字段但 `SalesOrderQuery` 无入账状态/代理关联筛选与全范围四卡聚合，不能推算；D4 仍缺失——问题单 stat 字段仅 `closedCount/confirmedCompensationAmount/confirmedLossAmount/draftCount/newLossAmount/originalLossByCurrency/paidCompensationAmount/processingCount/remainingCompensationAmount/totalCount/voidedCount`（无待处理例外笔数），流水 stat 仅 `count/expense/income/net`，成本项/公司账户查询仍分字段；D5 仍缺失——销售提成 stat 仅 `agentCommissionShare/commissionBase/count/grossCommission/profitAmount/salespersonAmount`，代理佣金 stat 仅 `agentAmount/agentCommissionShare/agentProfitShare/count`，无已发/待发/例外/追回余额聚合，列表行已有 `payoutStatus/paidAmount`；D6 真实响应已具备——销售/代理登录响应含 `salespersonIdentity`/`agentIdentity`，T03 真实代理页正常显示当前代理范围与本人名单（1 条）。
- 本轮前端修复（F10 销售薪资 / F11 代理发放）：移除两页顶部多余四卡汇总及对应 `statSalesPayrolls`/`statAgentPayouts` 请求与 `PayoutSummary` 组件；将蓝色 Alert 换为共享中性提示条 `groupHint`；筛选区改为与原型一致的四字段标签布局（发放单号 / 往来对象·人员 / 发放月份 / 单据状态，提交型查询/重置，本人范围隐藏人员；移除不可对齐的关联订单号/发放进度前置筛选并同步清理 `PayoutListFilter` 与查询拼接）；F10 表格改为原型九列（工资单/销售员/归属月份/计划发放日期/基本工资/订单销售提成/整单应发/状态/操作）、F11 七列（佣金结算单/代理/归属月份/计划发放日期/整单应发/状态/操作），合并复核/发放状态为单状态标签（沿用现有状态词表），首列详情链接对齐 36px 行内高度，表头/单元格内边距对齐原型（1920 浅色实测表头 43.59 对齐原型，行高 F10 92 / F11 92.59 vs 原型 93.59，差约 1–1.6px；390 窄屏 F10 因内容折行为 107）；副标题、本人只读标题/说明与三语文案同步。修改文件：`src/pages/finance-manager/payouts/shared.tsx`、`listState.ts`、`sales-payroll/index.tsx`、`agent-payout/index.tsx`、`src/components/WorkspacePage/index.style.ts`、三语 `src/locales/{zh-CN,zh-TW,en-US}/finance.ts`；本地忽略测试 `sales-payroll/index.test.tsx`、`agent-payout/index.test.tsx` 同步断言（统计请求不再发起）。真实 Chrome 财务/销售复验帧 `screenshot/erp-parity/stage6/after-real/{FINANCE-sales-payroll,FINANCE-agent-payout,SALES-sales-payroll}-1920-light.png`、几何 `after-real/*-payout-metrics.json`（1920 浅色 zh-CN，页面横向溢出 0，无运行时错误；表单高约 100 vs 原型约 103，筛选四标签，表头九/七列；财务真实代理发放为空态、销售薪资 2 条、销售本人 1 条）；改前/改后同态配对与原型配对输出至 `screenshot/erp-parity/stage6/{before,paired,after}/`：2 页 × 4 视口 × 2 主题 = 16 组 32 张 `paired/*.png`，`paired/metrics.json` 16 键、站点/原型 `bodyOverflow=0`、站点 `pageerror=0`、实测表头 43.59 与原型一致（改前取自 stage5 同页帧，原型/改后为同夹具补拍，`before/` 16 张、`after/` 16 张；日志 `checks/stage6-capture.log`）。补充差异：原型演示记录数/身份与真实测试环境数据不同；F11 真实环境无代理发放单，空态无法验证有数据行；F10 真实数据状态为“待核对”而非原型“待付款/已发放”。
- V-A 至 V-G 真实环境实走（只读/不提交写操作，脚本 `tests/erp-parity/stage6/real-walk.mjs`、`real-leave-check.mjs`，结果 `screenshot/erp-parity/stage6/real-walk/results.json` 与帧 `real-walk/vA-*.png`、`vA-04/05-leave-confirm/after-cancel`、`vB-*.png`、`vC-*.png`）：V-A 管理员真实登录 → 商品档案 → 新增商品 → 填名称/编码草稿 → 切深色主题（URL/输入保持）→ 从面包屑尝试离开 → 弹出“放弃未保存的修改？”→ 取消后地址、名称、编码均保留；全程无 `/product/create` POST。V-B 销售真实登录 → 报价单列表（2 条）→ 新建报价 → 添加商品弹窗宽 1200×高 800、商品类目可选、名称与 SKU 编码因 D2 禁用并标注暂不可用 → Esc 关闭 → 套用模板弹窗宽 850、个人/公共页签与可套用状态正常 → 预览客户版（页面未出现采购价/利润/内部备注文案）→ 详情标题正常；全程无业务 POST。V-C 销售真实建单页显示所属销售员、实际创建账号、下单代理、提成预览、来源信息带；选取商品弹窗宽 1200，名称/SKU 同样因 D2 禁用；未提交建单/收款。V-D/V-E/V-F/V-G 真实环境完成入口/角色权限与只读页面渲染走查（财务订单列表、采购/供应商、收付款、资金、提成/薪资、代理发放、团队相关入口；代理本人我的销售）；涉及审批、报销/付款、完结入账、问题赔付、提成生成/发放/回执的真实写链路未在共享测试数据上执行（避免破坏共享记录/真实资金动作），仍只有前几轮本地脱敏夹具与单测补充证据，不折算真实通过。真实环境任务签收统计：本轮整批签收 **否**；新签收任务 **0**（F10/F11 已修复并完成真实只读复验，但全视口/深浅同态配对及真实生成/付款写链路未齐，记部分通过）；真实环境部分通过/只读可达为前五轮已实现任务（含本轮 F10/F11 修复），受阻于 D1（G03）、D2（S01）、D3（O01/O03 聚合与待审/代理筛选项）、D4（O04/F03/F04/F05）、D5（F08/F09）及 P02 供应商同步目标状态缺口，其余真实写流程仅模拟、未测真实写；无权 34 个角色×入口单元；无同态证据或仍存差异的项目未签收。
- 检查结果（分开记录）：改动文件定向 `npx biome lint` 8 文件 0 错误；改动页面/共享组件关联 Vitest 5 文件 **37/37 通过**（`sales-payroll/index.test.tsx`、`agent-payout/index.test.tsx`、`PayoutDetail.test.tsx`、`commissions` 目录等；日志 `screenshot/erp-parity/stage6/checks/stage6-vitest-related.log`）；`npm run lint` 退出 1（全仓既有 55 errors / 132 warnings，本轮修改文件不在其列）；`npm run tsc` 退出 1（54 个既有错误，与第五轮同数，本轮修改文件 0 错误）；`npx antd lint ./src` 退出 0（Scanned 567，Summary 0 deprecated / 0 a11y / 12 usage 既有，本轮编写前已执行 `npx antd info Input/Select/DatePicker/Button --format json`）；截图/脚本/日志均已 `git check-ignore -v` 核验在忽略的 `screenshot/`、`tests/`、`.temp/**`。未跑项：全量 Vitest、真实写链路 E2E、真实环境四视口×深浅全量同态截图对比未执行。
- 下一任务：补齐 F10/F11 全视口/深浅配对与行高剩余差异；后端补 D1–D5 与 P02 同步目标状态后复测对应部分通过项；在隔离测试数据上补真实写链路（V-C 至 V-G）；发布部署与整批签收另行确认。

### 第二轮阶段 2A + 2B 实施记录（2026-12-21，DeepSeek Harness，追加；首轮记录见下）

- 范围与边界：仅实施 2A G01–G03 与 2B S01/Q01–Q04/O02 九项；阶段 3+ 未开始。只改 Web 工作树源文件与本地忽略测试/证据；未提交、未推送，未改设计仓库、Java 或生成目录。设计工作树 HEAD 仍为 `e4878e5`，§1 九个原型文件 SHA-256 前 12 位复算全部一致；Web 基线 `43b4fa5` 加本轮及首轮未提交改动。
- 角色/环境：本机真实 Chrome（Playwright `channel=chrome`，headless，100% 缩放，独立无登录资料目录），简体中文；本地脱敏内存夹具 `tests/erp-parity/fixtures.ts`（本轮扩展选品 SKU、报价、模板、订单归属、商品 SKU 图片/规格、分类三级节点与写接口桩；仅本地拦截，不读/传凭据、Cookie、会话或真实业务数据）；销售流程用夹具 `roleCode=SALES`，其余管理员权限夹具，真实 API 因无登录态未联验。视图 `1920×1080`、`1366×768`、`800×900`、`390×844`，浅/深色。
- 修复复验证据：同态配对截图 `screenshot/erp-parity/stage2/paired/{product-list,product-detail,product-create,product-category,product-unit,quotation-list,quotation-edit,quotation-detail,template-list,order-create}-{1920x1080,1366x768,800x900,390x844}-{light,dark}-{proto,site}.png` 共 10 页 × 4 视口 × 2 主题 = 80 组 160 张；`paired/metrics.json` 记录同 80 组顶栏/侧栏/内容/标题/面板/表头首末行/页脚/溢出/错误（全部站点与原型 `bodyOverflow=0`，站点 `pageerror=0`）。交互前后帧与遮罩截图 `screenshot/erp-parity/stage2/interactions/`；功能验收脚本 `tests/erp-parity/stage2-acceptance.e2e.ts` 结果 `screenshot/erp-parity/stage2/acceptance-results.json`（245/245 通过；仅本地夹具与单测范围）。首轮证据 `screenshot/erp-parity/{baseline,after,interactions}/` 未改动；首轮验收脚本仅同步菜单/标题「报价管理→报价单列表」后复跑 116/116 通过。
- 检查结果：关联 Vitest 16 文件 168/168 通过（含共享 SkuPicker/TemplateChooser/model、报价列表/详情/编辑器、建单、模板、商品档案/详情/分类/单位/批填/库存冲突重读等；新增 model 测试断言同 SKU 两行 9 折/8 折 + 整单 9.5 折 = CNY 193.80）。`npx biome lint` 针对本轮 18 个源文件与 `src/pages/{sales-manager,product-manager}` + `src/locales` 226 文件退出 0；全仓 Biome 退出 1，53 个错误均在既有 `WorkspaceChrome/*.css`、`Welcome.module.css`、`Footer`、`requestErrorConfig`（首轮记录 52，当前工作树实报 53，均非本轮文件）。`npm run tsc` 退出 1，56 个既有错误（财务弹窗缺 `Button`、既有测试/类型文件、`ProfileFilter.tsx`），本轮修改的源文件无错误。`npx antd lint ./src` 退出 0（0 deprecated/0 a11y，12 条既有 usage warning，与首轮一致）。测试/fixtures/截图/log 均已 `git check-ignore -v` 核验位于忽略的 `tests/`、`screenshot/`、`.temp/`。
- 接口重查（只读 Java/Web）：**D1 仍缺失**：`ProductUnitController.list()` 返回 `ProductUnit` 实体（id/code/name/sortOrder），`ProductUnitServiceImpl.listUnits()` 无批量引用计数；**D2 仍缺失**：`ProductQueryVO` 仅 `keyword`（name/code/skuCode/model 四字段 OR），`ProductQuotationQueryVO` 仅增 `skuId` 与 `referenceSaleCurrency`，订单 `/salesOrder/sku/options` 接收 `ProductQueryVO`，无独立名称/编码谓词。故 S01/G03 未伪造数据、未发送通用 keyword 冒充独立检索、未当前页过滤或遍历全库，保持可用能力并明确「暂不可用/待联调」。

#### S01 选品弹窗（最高优先）— 执行者 DeepSeek Harness

- 状态：**部分通过（受阻 D2）**。外观、同币种/锁币、缺价标记、跨页选择、替换单选、取消、错误重试、范围重置均已实测；名称与 SKU 编码独立检索、交叉命中与组合交集无后端谓词，不能签收。角色/视口/主题：管理员+销售夹具、1920/1366/800/390、浅/深、zh-CN；业务状态：订单直接建单（正常/缺价/异币/失败重试）、报价新建/替换、模板选择。
- 实际修改：新增共享 `src/pages/sales-manager/shared/ProductPicker.tsx`（统一外框 1200、最高 `min(800px, 100vh-48px)`、视口宽减 32、圆角 14、头 18×22、正文 22（≤800 16）、底 16×22、结果区内部滚动；筛选统一为分类/商品名称/SKU 三字段布局，名称与 SKU 因 D2 禁用并显示联调说明；表体最小宽 1060、七列、表头 40、行 76、48 缩略图、长内容 `title` 全文、参考价与币种同行、下行库存/精度/单位；单选替换/多选、跨页保留、失败重试 QueryStatus）；`sales-order/SkuPicker.tsx` 与 `shared/SkuPicker.tsx` 改为共用该组件并保留订单缺价/异币可加标「需补价」、报价首条锁币/混币禁选/移除规格型号与额外币种筛选；`shared/style.ts` 新增选品/弹窗样式，`shared/model.ts`/模板范围切换清空选择，三语 `quotation.ts` 增选品与校验键，订单弹窗文案沿用 `order.ts`。`TemplateChooser` 仍宽 850。
- 实测与证据：订单选品宽 1200/高 ≤800、圆角 14、头 18×22、正文 22、底 16×22、表头 40/行 76/七列顺序正确；跨页勾选 A（第 1 页）→翻页勾 B（第 2 页）→重置仍勾 A→一次加入两行，取消不写入；缺价/异币行显示「需补价」且可加入、价格保持空并显示「请填写本单成交价」、不自动补零换汇；请求无 keyword/name/skuCode 参数；首次查询失败显示「重试」，重试恢复 15 行且无串选。报价选品首条选 CNY 后 TWD 行禁选、锁定提示「本单使用 CNY」、跨页保留 3 行、替换为 radio 且只替换首行、模板范围切换清空关键词/不串行。截图 `interactions/s01-order-picker.png`、`s01-order-needs-price.png`；配对 `paired/quotation-edit-*`、`paired/order-create-*`。
- 阻塞与剩余差异：D2 独立名称/SKU 匹配与交集待在 Java/后端补充后启用并复测；分类列因 `ProductOptionVO` 无分类字段，现有接口响应缺失时显示 `—`（不遍历补数）；真实接口选品与权限联验未做（仅本地夹具/单测）。
- 下一任务：后端 D2 联调；阶段 6 验收补真实接口同态复测。

#### Q02 报价编辑器 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 + Vitest；真实登录接口未联验）**。角色/视口/主题：管理员、销售夹具、1920/1366/800/390、浅/深、zh-CN；业务状态：修改既有报价、整单/行两级优惠、数量精度校验、保存成功与冲突留稿、刷新行确认。
- 实际修改：`sales-manager/quotation/QuotationEditor.tsx` 去除共享八列表格 `QuotationLineTable edit` 用法，改为与原型一致七列双行网格：表头与行共用 `2/35/5/13/30/10/5%`、序号/商品信息/单价/数量/优惠/金额/操作、统一左对齐；96px 图片跨两行（`shared/model.ts` 在 `DraftLine` 带 SKU 图并保留同 SKU 多行独立折扣/备注）；编码/型号/规格置于商品列，单价只显符号金额、币种在公共表头；数量控件输入左对齐加单位后缀；优惠控件网格；金额下仅在有优惠时显示原价；操作 32 方图标、空间不足换行；第二行行备注标签占单价列、输入从数量列左对齐至优惠列右止（`subgrid`）；行语义改用 `<article aria-label>`；右栏与详情通过 `shared/style.ts` 新增 `quoteColumns` 400px + 间距 16 + `quoteSummary` 粘性（≤1080 静态单栏），客户资料 4/2/1 列；容器查询 `quote-lines` ≤1100 隐藏表头并还原逐项标签、图 64、备注独行，≤520 四列（序号/图/1fr/64）优惠与金额上下排；表单保存失败现对既有行也标记冲突并保留草稿供刷新核对（移除仅新行冲突的限制）。`quotation/detail/index.tsx` 复用 400 右栏与粘性汇总。三语新增行备注/标签键。
- 实测与证据：1920 下七列比例 2/35/5/13/30/10/5%、右栏 400、栏距 16、客户四列、总额 24px、文本域高 36、行图 96、数量左对齐、桌面逐项标签 sr-only、总额 193.80、无横向溢出；将商品项容器设为 1101/1100/520：1101 保留桌面表头七列，1100 隐藏表头显示逐项标签且图 64×64，520 四列且优惠/金额上下排；数量填 1.5 显示精度错误且不提交；整单折扣改 8 折实时 163.20，改回 9.5 折保存载荷保留行折扣 90/80 与整单 95 并成功跳详情；冲突夹具返回「第 1 行商品资料已变更，请刷新」时保留标题输入、标记冲突行，点「刷新此行」弹差异确认，确认后清除标记；390 深色无页面级横向溢出。截图 `interactions/q02-editor-1920-light.png`、`q02-editor-container-520.png`、`q02-editor-390-dark.png`、`q02-conflict-retained.png`；配对 `paired/quotation-edit-*`、`paired/quotation-detail-*`。模型新增单测覆盖原型同 SKU 两行 CNY 193.80；相关 Vitest 通过。
- 剩余差异/边界：表头「单价 (CNY)」在 5% 列与原型一样换行；真实后端冲突错误文案需带行号与变更关键词（沿用现有解析规则，本轮夹具模拟）；真实报价保存/冲突联验待登录环境。行规格切换控件不在本轮 Q02 目标内未新增。
- 下一任务：阶段 6 验收（真实接口联验按后台可用性）。

#### Q01 列表、详情与复制 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 + Vitest；真实接口未联验）**。角色/视口/主题：管理员/销售夹具、1920/1366/800/390、浅/深、zh-CN；业务状态：12 条本地报价（未转单/已转单、CNY/TWD、空客户）、日期范围、复制保留/清空客户、删除失败。
- 实际修改：`quotation/index.tsx` 标题使用新键「报价单列表」，`src/locales/{zh-CN,zh-TW,en-US}/{menu,quotation}.ts` 同步菜单/面包屑/标题（URL 不变）；新增 `quotation/DateRangeFilter.tsx`：同一 300px 外框起止输入 + 日历弹层（桌面 600px 双月、≤600 单月），选完双日期即筛、合法单边输入生效、非法格式/倒序提示并保持已生效条件与结果、Esc/点外部撤回未完成预览并恢复已生效日期、清空立即解除日期、键盘方向键/Home/End/PageUp/Down 与焦点归还；替换原两个 DatePicker+「至」。`shared/style.ts` 增 `quoteTable`：报价列表表头约 39、双行约 63（紧凑列内边距）；空态区分首次创建「还没有报价单」与筛选无匹配「没有符合条件的报价单」并给重置；复制弹窗保留/清空客户、取消停留原页、清空客户草稿客户为空；已生成订单行仅详情+生成新报价；删除失败保留原页原行；详情右栏/客户版返回沿用既有并改 400 右栏。三语增日期范围与空态键。
- 实测与证据：标题/面包屑为报价单列表，表头 39（原型 38.5）、标准双行 64（原型 62.73，约 1.3px 来自 antd 行内边距）、默认每页 10；日期框宽 300，桌面弹层宽 600 两月、390 单月；点选 2026-12-15→2026-12-18 立即发出 `quotedFrom/quotedTo` 请求并回显；键入倒序 2026-12-10 显示错误、不新增请求且保留上次筛选行；Esc/点外部关闭未完成选择并还原已生效日期；清空立即解除日期；已转单行只留详情/生成新报价；详情→客户版→返回原单；复制选保留/清空，取消停留，清空客户进入草稿客户名为空；首次创建空态与无匹配空态分别显示；删除首次 500 失败保留原行。截图 `interactions/q01-date-popup.png`、`q01-date-popup-390.png`、`q01-date-reversed.png`、`q01-empty-no-match.png`、`q01-delete-failed.png`；配对 `paired/quotation-list-*`。Vitest 报价列表/详情/共享模型通过。
- 剩余差异/阻塞：真实报价列表/复制/删除接口未登录联验；表头/行高与原型差 ≤1.3px 属 antd 表格基线，已记录不称像素一致；原型列表转为订单/查看关联订单样式与真实权限（管理员无建单）有意保留按权限显示（销售夹具已验证五项操作）。
- 下一任务：阶段 6 验收真实接口联验。

#### Q03 客户版 — 执行者 DeepSeek Harness

- 状态：**已符合复核通过（本地夹具 Chrome + 既有单测）**。角色/视口/主题：管理员、1920 深色/浅色上下文、客户版容器实测宽 679/599/430；业务状态：同 SKU 两行两级优惠、长备注、空字段。
- 实际修改：本轮复核 `quotation/QuotationPaper.tsx` 与 CSS Module 已满足 §4 Q03（七列 6/30/11/9/10/14/20%、深蓝白暖金固定配色、空客户字段收起、规格两项一行、备注 >2 行才显示展开、截图模式全文并移除正文操作、无采购价/利润/内部备注），未做多余改动；仅详情右栏通过共享 `quoteColumns` 同步原型宽度。修复验证中发现的样式问题均属 Q02/Q01。
- 实测与证据：深色上下文中客户版仍为 `rgb(255,255,255)` 纸面 + `rgb(29,57,81)` 深蓝头，内含客户、商品、总额 ¥193.80，无「采购/利润/成本/内部备注」文本；长备注两行折叠出现「展开」，展开后行高增大；截图模式工具栏只留「退出截图视图」、正文无按钮、备注全文保留，生成长图 `interactions/q03-paper-screenshot-full.png`；容器 679 商品表转卡片（tbody grid/thead 隐藏），599 客户两列且地址整行，430 识别区上下排且 meta 两列，三断点均无页面级横向溢出；相关 Vitest（QuotationPaper 12 项、详情 2 项）通过。证据 `interactions/q03-paper-dark-context.png`、`q03-paper-screenshot-full.png`、`q03-paper-679.png`、`q03-paper-599.png`、`q03-paper-430.png`；配对 `paired/quotation-detail-*`。
- 剩余差异/阻塞：图片加载失败文字补位沿用既有实现与组件单测，本轮 Chrome 未注入坏图帧；真实长数据/真实报价详情接口未登录联验。
- 下一任务：阶段 6 验收。

#### Q04 模板 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 + Vitest；真实接口未联验）**。角色/视口/主题：管理员、1920、浅色、zh-CN；业务状态：个人 1 可用 + 1 异常模板、公共 1 可用模板、空白草稿/已有草稿、同 SKU 两行两级优惠。
- 实际修改：`shared/TemplateChooser.tsx` 页签改用销售专属 `templateList` 样式（顶部 12、左右 16、间距 4、最小高 34、圆角 7、激活浅蓝底），页签在筛选上方；模板选择器保持 850；`shared/SkuPicker.tsx` 换共享选品弹窗并在范围变化时清空选择/分类/页码；`QuotationEditor.tsx` 模板套用规则保持并实测（空白直接套用带模板整单备注；已有内容/编辑标题备注/整单优惠时弹 520 确认，确认只替换标题、行与两级优惠，保留报价时间、客户与整单备注；另存模板只调模板接口不消耗报价号）。三语补选品/模板相关键。
- 实测与证据：模板选择器宽 850、页签顺序个人模板/公共模板、顶部/左右/最小高/圆角/间距实测通过且位于搜索上方；异常模板同一列显示「1 行异常」且套用按钮禁用；切公共范围只显示公共模板并清空关键词，切回个人再按门店→套用；空白草稿无 520 确认直接带入标题「门店陈列设备报价」、整单备注「模板整单备注：交付前确认陈列层板与赠品。」、两行同 SKU 合计 ¥193.80；已有草稿（标题/客户/备注/时间）套用出现 520「替换报价内容」，取消保留原稿与 0 行，确认后标题替换、两行与 90/80/95 折扣替换，客户「原客户资料」、整单备注「原整单备注需保留」、报价时间均保留且总额 193.80；另存模板调用 `/quotation/template/personal/create` 一次、无 `/quotation/create`、停留新建页且仍显示未编号。证据 `interactions/q04-template-applied.png` 与 `acceptance-results.json`；配对 `paired/template-list-*`；`shared/TemplateChooser.test.tsx`、`quotation-template/index.test.tsx` 通过。
- 剩余差异/阻塞：真实模板保存/修复/删除接口与权限联验未做；模板编辑页选品错误重试沿用共享 SkuPicker 的 QueryStatus（本轮测订单侧重试，模板侧未单独注入失败帧）。
- 下一任务：阶段 6 验收。

#### O02 新建订单（V-C 建单部分） — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 + Vitest；真实写接口未联验；收款录入/财务核对属阶段 3，未开始）**。角色/视口/主题：销售夹具 `roleCode=SALES`（直接建单/结果未知/转单）与管理员夹具（报价带入），1920/1366/800/390、浅/深、zh-CN；业务状态：直接建单正常/缺价/异币/换币/开票/零价/清价、报价转入只读、已转单报价锁定、首次提交失败结果未知后重试。
- 实际修改：`sales-order/create/index.tsx` 将独立归属面板改为草稿提示下的紧凑信息带，五行展示所属销售员（含 ID）、实际创建账号（当前用户真实姓名/账号）、下单时代理（含 ID）、本次提成比例预览（销售/代理销售分配/代理公司分配或不适用）、订单来源（报价号/直接创建）；客户与付款开票改用订单专属两列栅格（`orderFields`，≤800 单列）与 1760 最大宽编辑器；开票控件 Select 166px + 税率/直接税额输入 flex 等宽紧贴同一 36px Space.Compact；`create/GoodsEditor.tsx` 沿用只读/清价归焦逻辑并显示报价转入行优惠文本，`sales-order/model.ts` 行增加 `discountText`（不提交），`sales-order/style.ts` 商品编辑网格改为 `120px minmax(190px,1.15fr) minmax(230px,1.35fr) 132px minmax(180px,1fr) minmax(120px,.7fr) 56px`、列隙 16/行隙 8、图 120、表头共网格、备注第 2 行跨名称至单价，容器 ≤1239 隐藏表头逐项标签图 96、≤520 两列图 72；三语补归属/优惠键。保留上下两组取消/创建、报价锁定、创建失败结果未知锁定与幂等重试、切币确认逐项清价、换规格确认、价格前缀/空价阻止保存。
- 实测与证据：归属信息带五项真实值（林青·S001 / 本地验收管理员 / 青禾商贸·A001 / 销售 10%；代理销售分配 35%；代理公司分配 20% / 直接创建），桌面四列；商品行七列模板 120px 首列/132px 数量/56px 操作、列隙 16、行隙 8、图 120×120，表头与行同网格；容器 1239 标签还原/图 96、520 两列/图 72；系统选品加入正常/缺价/异币三行，缺价异币留空并显示校验不自动换汇补零，¥ 前缀、零价可用、清价后小计 — 并归焦价格输入；切 TWD 弹确认，取消保留原价，确认逐项清空并显示 NT$ 前缀；开票选择与税点 wrapper 等高 36px 且边缘相接，5% 得税金 17.50、应收 367.50；空价点击创建不发请求；报价转入 q1 只读两行、无价格输入/移除/替换、币种禁用、显示 9 折/8 折行优惠与 ¥108.00、来源报价号，创建载荷仅 quotationId/version/requestId+客户付款开票字段（不含 items/currency）；q2 已转单显示禁止重复转单并禁用创建；直接建单 `/salesOrder/create` 首次 500 后显示「提交结果尚未确认，输入已保留并锁定」、输入区 inert、按钮变「重试并核对提交结果」，重试与首次请求体完全相同（同 requestId）后跳 `/sales-manager/sales-order/501`；V-B 销售从列表转单成功读只读两行并创建。证据 `interactions/o02-direct-create-filled.png`、`o02-quote-transfer-readonly.png`、`o02-quote-locked.png`、`o02-submit-uncertain.png`、`vb-quote-paper-screenshot.png`；配对 `paired/order-create-*`；`sales-order/create/index.test.tsx`（11 项）及 model/shared 测试通过。
- 剩余差异/阻塞：真实订单创建/归属接口未登录联验（按 §2 用本地夹具验证保护逻辑）；收款录入、财务从订单行与审核页核对（V-C 其余）属阶段 3 O01/O03/F01 未执行；原型演示「草稿尚未编号」演示文案保留正式提示「所属销售员与下单代理由服务端根据当前账号绑定确定」；信息带当前账号使用真实用户姓名而非原型演示账号 `sales.lin`（有意保留差异）。
- 下一任务：阶段 3 O01/O03/F01 接续订单列表/详情/收款。

#### G01 商品档案、向导、详情与库存 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome UI + Vitest；真实写接口未登录联验）**。角色/视口/主题：管理员、1920/1366/800/390、浅/深、zh-CN；业务状态：8 条商品两页、启用/停用、分类 3 个、展开 SKU、商品/ SKU 图与无图、库存弹窗、多规格组合与批填。
- 实际修改：`product-manager/product/index.tsx` 移除集中式 antd `Pagination`，新增 `catalogPager`（左「共 N 条 · 起–止」；右每页数量 Select 6/10/20、上一页、当前/总页、下一页；保留默认 6、翻页/容量切换回首页、状态/分类/清除/展开收起、空态重置）；`product-manager/index.style.ts` 增 pager 样式。向导步骤比例 1.4:1/间距 14/圆标 24、组合每页 12/调整窗 850/跨页保留、批填 1240/表单预览等宽/预览每页 10、库存单独读最新版本并保存 expectedVersion 等经复核已符合并保留（StockModal/CombinationPicker/BatchFillModal/create/index 未做多余重写）。`product/detail/index.tsx` 仅首轮 W02 改动保留，本轮复核紧凑页头/同卡图片资料/主图范围/图片与 SKU 图预览/无图回退/库存保存。
- 实测与证据：分页左侧总数与区间、右侧容量/上一页/页码/下一页位置与边界禁用通过，默认 6 条、下一页 2 条、改 10 条/页 8 条、状态已启用 6 条、分类陈列架 3 条、展开/收起 SKU、清除恢复 8 条；详情页头高约 61、图片资料同卡（37%/410px）间距 24、主图正方 168–232、无重复 h1、商品图预览打开、SKU 图弹窗（有图/无图回退）打开、库存弹窗显示当前/目标库存并保存携带最新版本；向导首步栅格 1.4:1 间距 14、步骤圆标 24、多规格两维 3×5 组合每页 12（第 2 页 3 条）、跨页勾选并全选 15 条返回第 1 页保留 12 条、调整弹窗 850 保留勾选、批填窗 1240 两栏等宽且预览每页 10。证据 `interactions/g01-product-expanded.png`、`g01-sku-images-modal.png`、`g01-batch-fill.png`；配对 `paired/{product-list,product-detail,product-create}-*`；`product/index.test.tsx`、批填/库存冲突重读等 168 项相关 Vitest 通过。
- 剩余差异/阻塞：新增商品最后一步「保存商品」写入与库存冲突重读/重试在 Chrome 未走到真实提交（保存与冲突逻辑由既有 Vitest 覆盖通过）；商品列表/详情真实接口未登录联验；SKU 展开子表原型列宽细节与首轮既有实现保持一致，未新增差异。
- 下一任务：阶段 6 验收；真实接口联验。

#### G02 商品分类 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest）**。角色/视口/主题：管理员、1920/1366/800/390、浅/深、zh-CN；业务状态：三级分类树、第三级末级、查看分类商品后返回。
- 实际修改：`product-manager/product-category/index.tsx` 选中分类时用 `history.replace` 写 `?categoryId=` 并用 `window.location.search` 初始化选中节点，使点击「查看分类商品」进入商品列表后返回仍定位原分类节点；既有 1:1.65 双栏/间距 15/缩进 13/父级含下级计数/末级不新增/关联商品与子分类删除限制/命名编码排序备注表单与失败保留保持不变。
- 实测与证据：双栏比例 1:1.65、间距 15、每级缩进 13；选中「带锁储物柜」写入 `categoryId=111`、显示「已达到第三级，可将商品直接归入此分类。」且「新增下级分类」不可用；选中「陈列架」查看分类商品跳 `/product-manager/product?categoryId=12` 列表 3 条；浏览器返回后 URL 保留 `categoryId=12`、树选中节点为陈列架；相关 Vitest 19 项通过。证据配对 `paired/product-category-*` 与 `acceptance-results.json`。
- 剩余差异/阻塞：真实分类接口与删除服务端拒绝未登录联验；无新增差异。
- 下一任务：阶段 6 验收。

#### G03 计量单位 — 执行者 DeepSeek Harness

- 状态：**部分通过（受阻 D1）**。角色/视口/主题：管理员、1920/1366/800/390、浅/深、zh-CN；业务状态：两个单位、名称/编码搜索、固定编码编辑、删除确认。
- 实际修改：`product-manager/product-unit/index.tsx` 第二列标题改为「编码」，排序列后新增「使用情况」列；因 D1 缺失显示「待联调」并在 `title` 说明后端未提供批量引用计数，不显示伪造数字；三语 `productUnit.ts` 增列名/不可用/说明键；行操作仍右对齐，名称/编码搜索、固定编码、删除 Popconfirm 与服务端拒绝兜底保留。
- 实测与证据：表头顺序 `单位名称/编码/排序/使用情况/操作`；使用情况单元「待联调」且悬停说明包含「后端」；搜索 SET 仅剩「套」一行；编辑时单位编码输入禁用；删除弹出二次确认，确认后发出 `/product/unit/delete` 请求。证据配对 `paired/product-unit-*` 与 `acceptance-results.json`；`product-unit/index.test.tsx` 通过。
- 阻塞与剩余差异：D1 要求后端列表批量返回 SKU 数与规格数；当前 Java `ProductUnitController.list()` 仅返回实体字段（复算结果仍缺失），无法验证「无引用/仅规格引用/两者引用」三类计数显示及服务端拒绝的细分反馈；未遍历全库或用当前页推算。真实接口未登录联验。
- 下一任务：后端 D1 联调后启用计数并复测三类引用；阶段 6 验收。

#### 第二轮统一检查与交接

- 本轮新增/修改源文件：`src/pages/sales-manager/shared/{ProductPicker.tsx,style.ts,SkuPicker.tsx,model.ts,TemplateChooser.tsx}`、`src/pages/sales-manager/sales-order/{SkuPicker.tsx,style.ts,model.ts,create/index.tsx,create/GoodsEditor.tsx}`、`src/pages/sales-manager/quotation/{QuotationEditor.tsx,DateRangeFilter.tsx,index.tsx,detail/index.tsx}`、`src/pages/product-manager/{index.style.ts,product/index.tsx,product-category/index.tsx,product-unit/index.tsx}`、三语 `menu.ts`/`quotation.ts`/`order.ts`/`productUnit.ts`/`productCatalog.ts`。未改 `src/services/ant-design-pro/`、`.umi`、Java、设计仓库；未删除/覆盖用户未提交首轮改动。
- 本地忽略证据：`tests/erp-parity/{fixtures.ts,stage2-acceptance.e2e.ts,stage2-capture.e2e.ts}`、`screenshot/erp-parity/stage2/{paired,interactions}/`、`screenshot/erp-parity/stage2/acceptance-results.json`、`.temp/erp-parity/*.log`；`git check-ignore -v` 已核验（`.gitignore` 的 `tests/`、`screenshot`、`.temp/**`）。
- 保留的首轮记录：B01、B02、W01–W03（上文）保持原文；首轮 `baseline/after/interactions` 证据未覆盖。首轮验收脚本仅因菜单文案改「报价单列表」更新两处选择器文本，复跑 116/116。
- 未执行/后续：阶段 3+ 全部未开始；D1/D2 联调后升级 S01/G03；真实登录环境的报价/模板/订单/库存写接口 E2E 待后续按 §6 验收执行；本轮所有写入仅本地内存夹具，不涉及共享业务数据。

### 第三轮阶段 3 实施记录（2026-12-21，DeepSeek Harness，追加；前两轮见下）

- 范围与边界：仅实施阶段 3 六项 O01、O03、O04、F01、F02、F03；阶段 4+ 未开始。只改 Web 工作树源文件与本地忽略测试/证据；未提交、未推送，未改设计仓库、Java 或生成目录。设计工作树 HEAD 仍为 `e4878e5`，§1 九个原型文件 SHA-256 前 12 位复算全部一致；Web 基线 `43b4fa5` 加前两轮及本轮未提交改动。新增本地夹具与验收/配对脚本均位于 Git 忽略的 `tests/erp-parity/`，截图与日志位于 Git 忽略的 `screenshot/erp-parity/stage3/`、`.temp/erp-parity/`，已以 `git check-ignore -v` 核验。
- 环境与数据：本机真实 Google Chrome（Playwright `channel=chrome`，headless，100% 缩放，独立无登录资料目录），简体中文；本地脱敏内存夹具 `tests/erp-parity/fixtures.ts` 扩展订单详情/逐笔收款/收款账户/成本项/问题单/成本/完结/采购汇总与写接口桩，每次 `attachLocalFixtures` 重置夹具状态；仅本地拦截，不读取/传递凭据、Cookie、会话或真实业务数据。全部写入/启停/审核/驳回仅在隔离内存夹具模拟；未对共享环境提交审核、入账、赔付等写操作。真实接口因无登录态未联验。
- 配对视觉证据：`screenshot/erp-parity/stage3/paired/{order-list,order-detail,problem-orders,payment-review,payment-account,cost-item}-{1920x1080,1366x768,800x900,390x844}-{light,dark}-{proto,site}.png` 共 6 页 × 4 视口 × 2 主题 = 48 组 96 张；`paired/metrics.json` 记录同 48 组顶栏/侧栏/标题/四卡/面板/筛选/表头首末行/标签/主按钮/页脚/溢出/错误（全部站点与原型 `bodyOverflow=0`，站点 `pageerror=0`；四卡首卡 1920 宽均为 390.25×123.94）。已知保留差异：原型演示数据量与本机夹具不同（如问题单 5 vs 4 条），原型顶栏演示身份/设置与正式壳层不同，原型非销售角色仍显示禁用建单按钮而站点按权限隐藏并给只读说明，原型订单筛选在 1920 因演示控件宽度折成两行而站点共享筛选单行；均不宣称像素一致。
- 交互验收证据：`tests/erp-parity/stage3-acceptance.e2e.ts` 在本机真实 Chrome 以本地夹具驱动平台页面，结果 `screenshot/erp-parity/stage3/acceptance-results.json`（103/103 通过，覆盖销售/财务/管理员/代理角色与 1920/1366 视口、浅色；另由配对截图覆盖 800/390 及浅深主题）。交互帧位于 `screenshot/erp-parity/stage3/interactions/`（o01 列表筛选/单笔审核弹窗/多笔收款区/销售/代理、f01 凭证失败重试/驳回原因/作废只读/通过后四卡刷新、o03 详情五分区/完结区/已入账只读/修订弹窗/重试弹窗/取消订单、o04 新建/编辑 920/二次选单 1040/Esc 逐层/安排赔付/财务确认、f02 筛选/启停确认/停用候选退出、f03 筛选/启停确认/人工成本选项联动）。
- 检查结果：阶段 3 关联 Vitest 31 文件 198/198 通过（本轮更新 F02/F03 提交查询与取消后刷新用例、O03 详情刷新计数并新增 O01 多笔/单笔/零笔分流相关验收；修复既有 `ProviderRefundModal.tsx` 缺少 `Button` 导入使原 1 项失败转通过）。定向 `npx biome lint`（本轮修改目录 + `src/locales`）退出 0、0 error；全仓 `npm run biome:lint` 退出 1，53 个既有错误均不在本轮修改文件（`WorkspaceChrome/layout.css`、`Welcome.module.css`、`Footer`、`requestErrorConfig`、既有测试/fixture 等，与第二轮记录的 53 个既有错误一致）。`npm run tsc` 退出 1，54 个既有错误（较第二轮 56 减少 2 个：修复 `ProviderRefundModal.tsx` 未导入 `Button` 的 2 条错误；其余均在既有财务弹窗、`ProfileFilter.tsx` 与既有测试/类型文件，本轮修改源文件无 tsc 错误）。`npx antd lint ./src` 退出 0（0 deprecated/0 a11y/12 条既有 usage warning）。
- 接口重查（只读 Java/Web）：**D3 仍缺失**：`SalesOrderController.list(SalesOrderVO query)` 与 `SalesOrderServiceImpl.list` 仅处理订单号、客户、状态、币种、付款方式、销售员、具体 agentId、创建日期，无 postingStatus/入账失败、无「已关联/无代理」谓词，无全范围统计聚合端点；`SalesOrderPaymentController.reviewPage`/`SalesOrderPaymentMapper.xml#selectReviewPage` 的 `SalesOrderPaymentQuery` 无 orderId+status 过滤（仅 status/orderNumber 模糊/customerName/recorderName）。**D4 仍缺失**：`SalesOrderProblemQueryVO`/`SalesOrderProblemMapper.xml` 的 problemNumber 仅匹配问题单号，无标题词，customerName 与 salespersonName 为各自 AND 条件，stat 无待处理例外笔数聚合；`CostItemServiceImpl.listByPage` 仅 `name ILIKE` 无 description 匹配。未用当前页/金额推算、未遍历全库、未把 AND 拼成 OR、未伪造数字；缺口在页面明确提示「待联调/接口未提供」。

#### O01 订单列表 — 执行者 DeepSeek Harness

- 状态：**部分通过（受阻 D3 订单全范围统计、入账状态筛选、代理关联筛选；真实接口未联验）**。角色/视口/主题/语言：管理员（1920/1366/800/390，浅/深，zh-CN）、销售夹具 `roleCode=SALES`（1366）、代理夹具 `roleCode=AGENT`（1366）；业务状态：待完结含 1 笔待审、已完结已入账、收款中含 0 笔待审、已完结待入账失败、已取消；多笔待审样例用夹具注入 2 笔额外待审。
- 改动文件：`src/pages/sales-manager/sales-order/index.tsx`、`SalesOrderActions.tsx`、`src/services/finance/salesOrderPayment.ts`、`src/locales/{zh-CN,zh-TW,en-US}/{order,workspaceList}.ts`。
- 实测结果：四卡等宽（首卡 390.25×123.94 @1920 与原型一致），全部订单取当前 API 分页 total（筛选后显示 `—` + 全量统计缺口），其余三卡 `—` 明示后端未提供聚合；管理员/代理角色只读说明，销售显示「报价转单/新建订单」，代理空态不再推荐建单；筛选按订单号/客户/订单状态/币种/销售员/具体代理/付款方式/创建时间提交查询、回第 1 页、重置恢复，入账状态与代理关联筛选禁用并说明待联调，保留具体销售员与代理定位；八列为订单号/来源、客户、销售员/代理、总售价/税金、生效收款/含税应收（自定义进度条区分生效/待审、取消单留痕）、状态/入账（合并订单状态与入账信息、失败/计划/实际/来源及利润摘要）、创建时间、操作；待审分流：1 笔直接打开最新版核对窗并归焦触发按钮，多笔显示 `审核收款 (3)` 并进入该订单 `?tab=payments` 收款区，0 笔隐藏；超过三项保留详情/阶段主操作/更多。证据：`screenshot/erp-parity/stage3/paired/order-list-*`、`interactions/{o01-order-filtered,o01-order-review-modal,o01-order-multi-payments,o01-sales-list-1366,o01-agent-list-1366}.png`、`acceptance-results.json`。
- 检查结果：O01 相关 Vitest 通过；Chrome 验收覆盖以上路径，无 pageerror、无页面级横滚。
- 阻塞与剩余差异：D3 缺口——订单全范围四卡聚合/已取消计数、入账状态（待入账/失败/已入账）筛选、代理关联（已关联/无代理）筛选无后端谓词/聚合，页面保留 `—`/禁用，未数字推算；按单待审笔数/定位当前以「单订单收款分页记录过滤 PENDING」实现（`listPendingOrderPayments` 已标注 `shortcut`），待后端提供 orderId+status 谓词/计数后替换；真实登录接口未联验；管理员不显示建单按钮（原型显示禁用按钮）为按正式权限的有意差异。
- 下一任务：后端 D3 联调后启用入账/代理关联筛选与四卡聚合并复测；阶段 6 真实接口验收。

#### F01 收款审核 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验）**。角色/视口/主题/语言：管理员夹具（1920/1366，浅色，配对含 800/390 与深色），zh-CN；业务状态：待审核/已通过/已驳回/已作废各 1 笔、凭证首次加载失败后重试成功、驳回原因必填、双击通过、作废取消只读。
- 改动文件：`src/pages/finance-manager/sales-order-payment/{index.tsx,ProviderRefundModal.tsx}`、`src/locales/{zh-CN,zh-TW,en-US}/{order,finance,workspaceList}.ts`。
- 实测结果：四状态卡以 `review/page?status=PENDING|EFFECTIVE|REJECTED|VOIDED&pageSize=1` 的真实分页 total 展示（夹具 1/1/1/1），空态仍显示全范围计数；审核通过/驳回后刷新列表与四状态卡（新增 `review-payment-stats` 失效，实测卡片变为 0/2/1/1）；订单号/客户/录入人/状态独立筛选，输入不请求、提交带条件回第 1 页、重置回待审核；表七列（订单/客户、收款分类、金额、收款账户+账号、录入人、状态+版本、操作），作废行注明取消前状态/订单已取消，已完结行注明只读，审核操作名「核对收款」/「查看记录」；核对弹窗显示当前版本、账户快照（标题/户名/账号/银行/分行/代码）、录入人/时间、状态、凭证与驳回原因，凭证加载失败自动禁用审核通过，点击「重试凭证」恢复加载后可通过，驳回无原因本地拦截且成功后弹窗关闭、载荷带 version+reason；双击通过只发 1 次请求且全程不请求公司账户/资金流水；作废记录弹窗只读无通过/驳回。证据：`paired/payment-review-*`、`interactions/{f01-voucher-failed,f01-voucher-ready,f01-reject-reason,f01-approved-empty-pending,f01-voided-readonly}.png`、`acceptance-results.json`。
- 检查结果：`sales-order-payment` Vitest 9 项全通过（含旧版本重新核对后放行、凭证失败重试、驳回原因保留）；Chrome 验收通过、无 pageerror。
- 剩余差异/边界：真实接口未登录联验；旧版本拦截与凭证/版本二次核对主要由既有 Vitest 覆盖，Chrome 仅走凭证失败重试与双击防重；已通过/驳回统计复用现有按状态分页 total，取消后收款由后端 `voidPayments` 置 VOIDED、订单完结前有待审会被阻断（本次未改 Java），如后续允许已完结订单残留待审需后端补「有效待审」统计口径。
- 下一任务：阶段 6 真实接口联验。

#### O03 订单详情与结算 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验；入账/修订写入提交仅单测与弹层入口验证，未在 Chrome 提交写入）**。角色/视口/主题/语言：管理员夹具（1920/1366/800/390，浅/深，zh-CN）；业务状态：待完结有 1 笔待审计收款、已完结已入账、已完结待入账失败待重试、已取消、独立关联采购 1 条、问题单与历史均有数据。
- 改动文件：`src/pages/sales-manager/sales-order/detail/{index.tsx,SalesOrderBasicInfo.tsx}`、`src/pages/sales-manager/shared/style.ts`、`src/locales/{zh-CN,zh-TW,en-US}/{order,workspaceList}.ts`。
- 实测结果：主分区改为五个横向标签「商品与客户、收款记录 (N)、订单成本、关联采购、完结与入账」，间距 24、上下 12、选中下划线 2、窄屏内部滚动；收款数仅在后端返回 total 后显示（未加载不误示 0）；问题单摘要与变更历史移入完结区且旧 `?tab=completion|problems|history` 均映射到完结区可达，`?tab=receipts` 映射收款记录；摘要四卡改为共享统计卡（总售价/应收/生效收款/金额差额），正差「超收金额」、负差「未收金额」、零差「未收金额 CNY 0.00 · 已收齐」、已取消「取消前已确认收款」并校验差额按分取整（¥7,074.40 无浮点尾差）；订单信息补充销售员 ID、代理冻结、实际创建账号、来源报价、付款方式、开票/税金、订单状态、成交与修改边界；取消横幅含原因、操作人/角色、时间、取消前状态、取消前已确认收款及全部收款作废/原报价锁定/采购独立说明；商品表拆出 48 缩略图、来源、商品信息、规格/SKU（快照锁定/精度）、单价、数量、成交额（行优惠）、备注七列；订单成本四卡按采购/其他/总成本/利润分列且不再嵌入采购表；关联采购独立分区展示采购单/供应商/付款/验收/票状态；已入账（夹具 502）只读回查弹窗无确认入账/重试/修订按钮，待入账失败（504）显示版本、计划时间、失败原因、修订与重试入口，修订/重试弹窗可打开，取消单（505）阻断完结并保留取消前收款；收款记录表显示状态与版本、作废/只读提示与凭证/提供方退款区保留。证据：`paired/order-detail-*`、`interactions/{o03-order-detail-goods,o03-order-closing,o03-posted-result,o03-revision-modal,o03-retry-posting-modal,o03-cancelled-order}.png`、`acceptance-results.json`。
- 检查结果：`sales-order` 相关 Vitest（含详情刷新 21 次、完结资格/入账/修订/取消版本冲突、旧权限与提交保护）全部通过；Chrome 验收覆盖五分区、旧深链、独立采购、只读/待入账/取消状态、无 pageerror。
- 剩余差异/边界：真实接口未联验；完结预览/修订保存/入账失败重试成功全链路未在 Chrome 提交（仅现有 Vitest 覆盖提交、失败保留、版本冲突与防重复；Chrome 验证入口与冻结/失败展示）；原型分段文案与站点既有按权限隐藏/保留的说明文案有少量措辞差异（已按原型同步主标题/修订与重试标签）。
- 下一任务：阶段 6 真实接口验收。

#### O04 问题订单 — 执行者 DeepSeek Harness

- 状态：**部分通过（受阻 D4 问题单标题检索、客户/销售员合并 OR 检索、待处理例外笔数；真实接口未联验；草稿/确认/赔付/关闭/作废写入提交未在 Chrome 执行，仅单测与弹层入口）**。角色/视口/主题/语言：管理员夹具（1920/1366/800/390，浅/深，zh-CN）；业务状态：处理中部分已付、草稿未确认、已关闭已付清含待处理例外扣成、已作废；选原单弹窗含全部状态订单与已关联问题数。
- 改动文件：`src/pages/sales-manager/problem-order/{index.tsx,ProblemForm.tsx}`、`src/pages/sales-manager/problem-order/modals/ArrangeCompensationModal.tsx`、`src/locales/{zh-CN,zh-TW,en-US}/problem.ts`。
- 实测结果：四卡重排为全部问题单（处理中/草稿）、确认人民币损失（有效新增计损）、确认赔付总额（有效已付）、剩余待付（默认公司承担），原币损失按币种 Tag 溯源不合计，原「本次新增计损」重复卡移除；筛选区改为标签化提交查询：问题单号/标题（当前仅按问题单号匹配并提示标题检索待联调）、原订单号、客户、销售员分列（提示合并 OR 待联调，未拼 AND 冒充）、处理状态、赔付状态、发现日期、查询/重置，输入不提前请求；十一列恢复独立销售员与赔付状态列，处理/财务确认、原币损失、人民币损失、赔付额度/进度、例外扣成分别展示；列表新建/编辑打开 920 宽弹层复用 `ProblemForm`（嵌入选单/保存成功回调，原 `/create`/`/edit` 独立路由仍保留）；关联原单二次窗 1040 宽，展示已关联问题数，Esc 先仅关闭二次窗并归焦原表单触发按钮，再按 Esc 关闭表单弹层并归焦列表新建/编辑按钮；安排赔付弹层 920、财务确认弹层 920 实测；草稿/处理中/关闭/作废及赔付进度、例外扣成展示正确。证据：`paired/problem-orders-*`、`interactions/{o04-problem-filtered,o04-problem-create-modal,o04-problem-picker-nested,o04-problem-after-esc,o04-problem-arrange-920,o04-problem-confirm-920}.png`、`acceptance-results.json`。
- 检查结果：`problem-order` Vitest（含表单、弹窗、选单、损失与扣成组件、共享校验）全部通过；Chrome 验收覆盖列表/筛选/弹层宽度/焦点与 Esc 分层，无 pageerror。
- 阻塞与剩余差异：D4 缺口——`SalesOrderProblemQueryVO` 无标题/通用词检索（保留问题单号精确列匹配）、customerName 与 salespersonName 为两个独立 AND 条件不能合并 OR、`ProblemStat` 无待处理例外扣成笔数聚合（卡片明确显示「待后端统计接口支持」，未用当前页计数）；人工成本/问题单等写入提交在共享环境禁用，本轮仅本地夹具与既有单测覆盖，未在 Chrome 完成草稿→确认→赔付→部分已付→关闭/作废写链路；真实接口未联验。
- 下一任务：后端 D4 联调后启用标题/合并检索与例外笔数并复测；阶段 6 真实接口验收。

#### F02 收款账户 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验）**。角色/视口/主题/语言：管理员夹具（1920/1366/800/390，浅/深，zh-CN）；业务状态：3 个账户（2 启用含前导零账号、1 停用）、编辑取消、启停确认、停用后新收款候选退出。
- 改动文件：`src/pages/finance-manager/payment-account/index.tsx`、`src/locales/{zh-CN,zh-TW,en-US}/finance.ts`（另 `workspaceList.ts` 共享列表键）。
- 实测结果：用途提示移至筛选前（账号/银行代码文本保存保留前导零、此页不提供余额/流水/自动换汇、收款需核对账户支持订单币种）；四个带标签筛选（标题/账号/户名/状态）+ 查询/重置，查询在重置前，提交型查询（输入不变更列表，提交回第 1 页并带 title/accountNo/accountName/status，重置恢复 3 条）；页面无余额卡/余额核对/账户流水入口；列表账号 `000123456789`/`000000123456` 前导零原样展示；编辑弹窗回填带前导零账号，取消关闭且再次打开不保留草稿（`destroyOnHidden` 既有）；停用弹窗二次确认，提交 `{id,version,status:'DISABLED'}`，列表状态更新并失效账户列表/候选缓存；停用后在订单详情「录入收款」弹窗验证收款账户候选不再含「对公收款账户」、仍含启用「外币收款账户」，历史快照不变由后端契约与页面提示保留。证据：`paired/payment-account-*`、`interactions/{f02-account-filtered,f02-account-toggle-confirm,f02-account-disabled,f02-account-excluded-from-payment}.png`、`acceptance-results.json`。
- 检查结果：`payment-account` Vitest 9 项全通过（更新提交查询/不提前请求断言，保留必填、前导零、编辑取消、启停、保存失败保留、旧请求不关闭新会话）；Chrome 验收通过、无 pageerror。
- 剩余差异/边界：真实接口未联验；页面不显示余额/流水为设计边界；历史收款快照不变由既有服务端快照实现与夹具说明保证，未在 Chrome 构造历史收款后改账户的跨页对照（现有服务端契约与单测范围）。
- 下一任务：阶段 6 真实接口验收。

#### F03 成本项配置 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验）**。角色/视口/主题/语言：管理员夹具（1920/1366/800/390，浅/深，zh-CN）；业务状态：2 个人工启用项、1 个人工停用项、1 个系统采购成本项、订单录入成本选项联动。
- 改动文件：`src/pages/finance-manager/cost-item/index.tsx`、`src/locales/{zh-CN,zh-TW,en-US}/finance.ts`（另 `workspaceList.ts` 共享列表键）。
- 实测结果：人工成本/系统来源说明移至筛选前；筛选为「成本项名称 / 说明」+ 状态 + 查询/重置，输入不查询、提交回第 1 页、重置恢复；说明检索缺口明示「当前接口仅按名称匹配，说明检索待联调」，未伪造说明匹配；表改四列（成本项名称、说明、状态、操作），来源说明并入名称/说明（系统采购成本行显示「系统保留 · 不可编辑或停用」+「来源：系统采购成本」+「系统只读」，无编辑/停用按钮）；人工停用行说明「停用项不可用于新成本选择，历史记录保留」；人工项启停二次确认带 version，缓存失效后订单详情「录入成本」下拉只含启用人工项「运输费」，不再含已停用「安装人工费」且不出现系统「采购成本」。证据：`paired/cost-item-*`、`interactions/{f03-cost-filtered,f03-cost-toggle-confirm,f03-cost-disabled,f03-cost-options-linkage}.png`、`acceptance-results.json`。
- 检查结果：`cost-item` Vitest 全部通过（更新提交查询断言，保留系统只读、启停、保存失败保留、旧请求保护）；Chrome 验收通过、无 pageerror。
- 阻塞与剩余差异：D4 缺口——`CostItemServiceImpl.listByPage` 仅名称 ILIKE，说明检索无法合并 OR，页面明示待联调；真实接口未联验；系统成本项保护依赖现有前后端源类型判断，未放宽。
- 下一任务：后端 D4 补说明检索后启用合并匹配；阶段 6 真实接口验收。

### 第四轮阶段 4 实施记录（2026-12-21，DeepSeek Harness，追加；前三轮见下）

- 范围与边界：仅实施阶段 4 的 P01、P02、F04、F05、F06、F07；阶段 5+ 未开始。只改 Web 工作树源文件、三语配置、本计划、Git 忽略的 `tests/erp-parity/` 夹具/脚本与 `screenshot/erp-parity/stage4/` 证据；未提交、未推送，未改设计仓库、Java 或 `src/services/ant-design-pro/`、`.umi`。复核设计工作树 HEAD 仍为 `e4878e5`，§1 九个原型文件 SHA-256 前 12 位全部一致；Web 基线 `43b4fa5` 加前三轮与本轮未提交改动。
- 环境与数据：本机真实 Google Chrome（Playwright `channel=chrome`，headless，100% 缩放，独立无登录资料目录），简体中文；全部页面与写入均为本地脱敏内存夹具 `tests/erp-parity/fixtures.ts`（本轮扩展供应商、采购单/明细/详情/付款约定、公司账户/启账/核对、资金流水/来源/退回状态、报销单/付款单/应付及其写接口桩；每次 `attachLocalFixtures` 重置状态）。未读取/传递任何凭据、Cookie、会话或共享环境业务数据；真实登录接口因无登录态未联验。
- 配对视觉证据：改前站点基线 `screenshot/erp-parity/stage4/before/{purchase-list,purchase-detail,supplier,company-accounts,fund-ledger,reimbursement-order,payment-order}-{1920x1080,1366x768,800x900,390x844}-{light,dark}.png` 共 7 页 × 4 视口 × 2 主题 = 56 张（改动前采集；改前夹具尚未补 `/system/user/findByPage` 桩，报销单基线截图顶部出现一次 `Response status:0` 提示，属本地夹具缺口，非页面功能错误）。改后同态配对 `screenshot/erp-parity/stage4/paired/{...同 7 页}-{4 视口}-{浅|深}-{proto,site}.png` 共 56 组 112 张与 `paired/metrics.json`，站点改后帧同时镜像到 `screenshot/erp-parity/stage4/after/`（56 张）：全部 56 组站点/原型 `bodyOverflow=0`、站点 `pageerror=0`；支付页四卡与原型同为 390.25×123.94，页签/卡/面板几何见 metrics。已知保留差异：原型演示数据量（采购 29、付款单 28、流水 22、报销多行）与本机脱敏夹具（采购 8、付款单 7、流水 6、报销 3）不同，原型顶栏演示身份/设置与正式壳层不同，不宣称像素一致。
- 交互验收证据：`tests/erp-parity/stage4-acceptance.e2e.ts` 真实 Chrome + 本地夹具，结果 `screenshot/erp-parity/stage4/acceptance-results.json` **158/158 通过**（覆盖 V-D 采购订金→流水→余额→采购详情→供应商已付快照排除、V-E 赔付部分支付 50 后付款单已付/未付与问题单确认损失/赔付额度不重复计损、期初启账不入经营收入；P01/P02/F04/F05/F06/F07 页面与交互、权限隔离、非法/阻断条件），交互帧 33 张位于 `screenshot/erp-parity/stage4/interactions/`。以上均为本地夹具结果，不代表真实接口/共享环境写入通过。
- 检查结果：阶段 4 关联 Vitest 28 文件 126 项中 125 通过、1 失败（`company-account/OpeningModals.test.tsx` 同测内二次 render 用例失败；该文件与 `ConfirmOpeningModal.tsx` 本轮未改、为工作树既有问题，Chrome 启账流程实测通过）。为解除既有测试对 `history`/AntD 测量行的假定，仅更新本地忽略测试 `f2-flows.test.tsx`、`ExecutePaymentModal.test.tsx`、`UnknownResolveModal.test.tsx`、`fund-transaction/index.test.tsx`；`ledgerQuery.test.ts` 随全库遍历实现一并移除。定向 `npx biome lint`（本轮 7 个目录共 187 文件）退出 0；全仓 `npx biome lint` 退出 1、54 个既有错误（与前轮全仓同数，均为既有 svg/Footer/临时脚本/CSS 等，本轮修改文件 0 错误）；`npm run lint` 退出 1（在 Biome 阶段因上述 54 个既有错误停止，未执行到 tsc）；`npm run tsc` 退出 1、54 个既有错误（全部位于既有测试、既有财务弹窗缺 `Button` 导入、既有类型/页面，本轮修改源文件无新增 tsc 错误）；`npx antd lint ./src` 退出 0（Summary: 0 deprecated, 0 a11y, 12 usage warnings，均为既有；本轮编写前已执行 `npx antd info <Component> --format json` 查询 Modal/Tabs/Tooltip/Alert/Select/Input/Button/Progress）。新增/修改的测试脚本、夹具、报告与截图均经 `git check-ignore -v` 核验位于忽略的 `tests/`、`screenshot/`、`.temp/**`。
- 接口重查（只读 Java/Web）：**D4 仍缺失**——公司账户查询仅支持 `title/accountNo/accountName/bankName` 分字段 AND（`CompanyAccountServiceImpl.listByPage` + `FinanceValidation`），无名称/账号跨字段 OR 合并检索，也无全范围非零核对差异统计；资金流水 `FundTransactionVO`/`FundTransactionMapper.xml#basicFilter` 仅支持 `ledgerNumber/sourceNumber/orderId/counterparty/accountId/transactionType/occurredFrom..To/postedFrom..To` 分字段条件，无统一关键词 OR 或跨字段聚合。本轮据此：F04 保留账户名称、账号、往来对象/人员独立精确条件并明示合并检索/差异统计阻塞（第四卡显示 `—`，不再遍历全部账户与全部核对记录）；F05 停用统一关键词输入（禁用并提示），移除 `ledgerQuery.ts` 的全库分页遍历与客户端汇总，保留流水编号/来源业务单号/关联订单号精确条件及同筛选服务端统计；未用 AND 冒充 OR、未按当前页过滤、未遍历全库、未伪造统计。

#### P01 采购单 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验；不称像素一致）**。角色/视口/主题/语言：管理员夹具（1920/1366/800/390、浅/深、zh-CN）、仅查询权限夹具（1366）；业务状态：待审批、编辑中、已审批部分垫付、已审批全额垫付、已履约/待收货/待补票、已取消、草稿、独立采购与关联采购。
- 改动文件：`src/pages/purchase-manager/purchase-order/{index.tsx,OrderPickerModal.tsx,PurchaseOrderFormModal.tsx,PurchaseOrderBasicFields.tsx,PurchaseOrderItemsEditor.tsx}`、`detail/{index.tsx,PurchaseOrderBasicCard.tsx,PurchaseOrderKpiCards.tsx,PurchaseFulfillmentPanels.tsx}`、`src/components/WorkspacePage/index.style.ts`（新增 `dualAt1100`）、三语 `purchase.ts`/`workspaceList.ts`。
- 实测结果：列表副标题、四卡口径副文案改为原型文案（全部采购单/待业务审批/待收货验收/待报销核对及四条说明）；四个显式标签提交型筛选、输入不请求、提交带条件回第 1 页、重置恢复 8 条；第三方单号行内「填写/修改」文本按钮、168px 输入、保存/取消文本按钮、128 上限、独立保存后保留原筛选行并回显（服务端失败保留原值逻辑沿用）；详情四金额带口径说明与进度条、付款/验收/核票三项独立进度卡及说明、审批锁定拆分等式说明、「修改第三方单号」880 弹层含留痕说明、明细 `来源/采购项` 头与锁定脚注、桌面验收与核票并排、1100 视口单列且无横向溢出；采购表单 1280 宽、三卡步骤圆标与副文案、基本信息辅助说明、第三方单号占位、必填收款/日期/明细校验沿用、部分垫付/订金尾款/全额垫付子卡说明与订金提示、拆分汇总三指标（总额/员工/直付+百分比与说明）；关联订单二次窗 1040 宽、独立副标题、四个带标签筛选（关键字/归属销售/状态/币种）、仅未完结（3 条，排除已完成/已取消）、新增「订单商品概览」列、状态/采购副文案、总售价下方税金、空态标题+重置；双击直接带入 2 项商品（修复空白草稿默认数量被误判为已有内容而总弹覆盖确认的问题），已有内容仍先弹覆盖确认。既有金额精度/分级精度/清价/`calcPurchaseSplit`/`computeCancelBlockers`/已实付保护单测保持通过。
- 剩余差异/边界：原型采样 29 条与本地夹具 8 条、原型顶栏演示身份不同（有意保留）；详情副标题暂只显示订单号（原订单已取消带标注）与供应商，客户名称需后端在采购详情 VO 增加字段；列表「无关联·原单号（已解除）」子行缺后端字段，仅详情可由变更记录回查；OrderPicker 保持共享分页每页 15（原型 6），原型「已筛选 X/Y」需未筛选总数接口；「待收货验收」卡沿用 `receiptStatus=PENDING` 口径未含验收异常；采购审核/收货/发票弹层沿既有实现未逐像素重做；真实写接口、角色可见范围与版本冲突联验待登录环境。
- 下一任务：阶段 6 真实接口验收；如需完全补齐，后端在采购详情/列表 VO 增补客户名与解除关联摘要。

#### P02 供应商 — 执行者 DeepSeek Harness

- 状态：**部分通过（本地夹具 Chrome + Vitest；真实登录接口未联验；同步确认受影响单据「当前状态」列受阻于 `SupplierPaymentSyncTargetVO` 无状态字段）**。角色/视口/主题：管理员夹具 1920/1366/800/390、浅/深、zh-CN；业务状态：启用 2、停用 1、新增必填、联系人变更不触发同步、收款资料变更触发 820 同步确认、取消保留草稿、确认只同步未付、已实付排除。
- 改动文件：`src/pages/purchase-manager/supplier/{index.tsx,SupplierFormModal.tsx}`、三语 `purchase.ts`。
- 实测结果：供应商副标题改为「维护采购往来及收款资料，历史付款保留当时的快照。」；移除筛选区上方重复停用横幅，停用/启用提示改挂到对应操作按钮 Tooltip 并保留停用确认弹窗说明；列表名称筛选提交带 `name` 回第 1 页、重置、两行联系人与收款资料、状态标签与操作权限保留；新增/编辑弹层 880 宽、新增提示必须填写名称/收款户名/银行/收款账号并保留前导零、字段 2 列、账号/户名上限 256/128、保存按钮「保存供应商」；空值提交逐项拦截；新增提交收款账号 `000123456` 原样送出；修改收款账号保存先弹 820 同步确认，副标题含供应商名称、展示原/新收款资料、同步范围说明（已支付/部分支付/结果待核对/已作废不在范围）与受影响未付付款单（PAY-PO1-D/B、PAY-PO4-F），取消后回到表单保留已编辑账号且未发 `/supplier/update`，确认后载荷 `syncUnpaidPayments:true` 且 `syncTargets` 3 条；V-D 中 PAY-PO1-D 实付后再次修改，同步确认只列未付的 PAY-PO1-B/PAY-PO4-F，已实付 PAY-PO1-D 不在范围。既有单测 11 项（必填、前导零、联系人变更直存、取消读取新值、版本冲突重试、失败保留等）通过。
- 剩余差异/阻塞：原型同步确认表含「当前状态」列与结果提示同步/跳过笔数，现有 `SupplierPaymentSyncTargetVO` 仅返回 paymentId/version/paymentNumber/purchaseNumber/paymentStage/amount/accountName/bankName/accountNo，无状态与跳过统计，未伪造该列或数字；真实接口未联验。
- 下一任务：后端补充同步目标状态/跳过统计后补齐该列并阶段 6 联验。

#### F04 公司账户 — 执行者 DeepSeek Harness

- 状态：**部分通过（本地夹具 Chrome + Vitest；受阻 D4 账户名称/账号跨字段 OR 与全范围待核对差异统计；真实登录接口未联验）**。角色/视口/主题：管理员夹具（1920/1366/800/390、浅/深、zh-CN）、仅账户查询无余额权限夹具（1366）。
- 改动文件：`src/pages/finance-manager/company-account/index.tsx`、`src/components/WorkspacePage/index.style.ts`（新增 `flowBar/flowStep/flowStepNumber`）、三语 `finance.ts`。
- 实测结果：四步导引改为单张白色卡片四列（实测 `grid-template-columns: repeat(4)`、padding `18px 22px`、圆角 12px、28px 步号圆点），文案保留「确认结算与成本 · 独立入账才增加余额」；四卡（账面总余额/已启账账户/登记流入（含更正）/待核对差异）及副文案对齐原型，提示更新为「公司账户与服务商收款账户分别维护。账面余额不是实时银行余额；待复核及待付款金额不提前扣账。」；筛选改为首行带标签「账户名称」「账号」「往来对象 / 人员」+ 查询/重置/刷新，次级「更多精确条件」保留户名、银行、用途、状态、启账状态（提交型查询、回第 1 页、独立条件沿用单测与实测）；明确展示「后端暂不支持账户名称/账号跨字段 OR 合并检索」警示；待核对差异卡显示 `—` 与「后端未提供全范围待核对差异统计，待联调」，移除了遍历全部账户/核对的旧查询；六列表头顺序 `账户名称/银行、账号/户名、期初余额、账面余额、启账/状态、操作`；无余额权限夹具仅显示 4 列且无期初/账面金额与合计，受限角色仍见阻塞说明；启账弹层确认 CA3（期初 0）成功且不计入经营收入、不写收入流水；CA1 详情显示账户信息/余额核对记录/当前账户资金流水；余额核对弹层保存 9990 及说明后核对历史出现新记录；期初确认 1000 后流水收入仍 CNY 5,180.00、支出不变（阶段 4 汇总测试最终支出 770/净额 4,410 仅含此前 50 赔付实付，不含期初）。既有相关 25/26 项单测通过（另 1 项为既有 `OpeningModals.test.tsx` 二次 render 失败，见上）。
- 剩余差异/阻塞：合并搜索（OR）与全范围差异统计待后端；原型单账户弹层改为账号/户名/银行/用途/期初/截止的合成窗，本实现沿用既有新增/编辑、确认期初、期初调整（金额+原因）、余额核对分弹层（保留真实期初调整与版本/审计能力，仅宽度未统一为 880）；真实接口未联验。
- 下一任务：后端提供账户名称/账号 OR 查询及差异统计后启用合并框与差异卡；阶段 6 真实接口验收。

#### F05 资金流水 — 执行者 DeepSeek Harness

- 状态：**部分通过（本地夹具 Chrome + Vitest；受阻 D4 流水跨字段统一关键词 OR；真实登录接口未联验）**。角色/视口/主题：管理员夹具（1920/1366/800/390、浅/深、zh-CN）；业务状态：6 笔 POSTED 流水（收入/支出/退款/更正条件）、两种日期范围、精确条件筛选、详情/退回弹层。
- 改动文件：`src/pages/finance-manager/fund-transaction/{FundLedgerList.tsx,FundDetailModal.tsx,RefundModal.tsx}`、删除 `ledgerQuery.ts`、三语 `finance.ts`；本地忽略 `index.test.tsx` 更新、`ledgerQuery.test.ts` 随实现移除。
- 实测结果：四卡、口径与八列表头（首列改「流水 / 类型」）保留；筛选首行对齐为「业务单号 / 名称」「往来对象 / 人员」「公司账户」「流水类型」+ 实际发生日期/系统入账日期两个日期范围，次级「精确条件」保留流水编号/来源业务单号/关联订单号（提交型查询、回第 1 页、重置保持）；统一关键词因 D4 无 OR 已**禁用**并显示警示（不按当前页过滤、不遍历全库、不伪造统计），不再发送 `keyword`、不再请求 `pageSize=200` 合并，移除全库遍历 helper；列表与四卡统计始终同源服务端 `/fundTransaction/list`、`/fundTransaction/stat` 且同筛选（实测 query 参数一致）；精确流水号筛选返回 1 行；详情/真实退回弹层宽改为 `min(860px, 100vw-32px)` 并限制内容最大高滚动（实测 860）；FT4 正收入可展示真实退款入口并打开 860 退回弹层，FT1 负支出显示「追加凭证」及更正/退款阻断说明（「该流水不符合记账更正条件。」「该流水不支持真实退款。」），补凭证、更正、冲正、真实退回条件仍各自独立。
- 剩余差异/阻塞：原型「业务单号 / 名称」统一关键词跨字段 OR 与聚合依赖后端，当前为禁用占位 + 精确条件；原型详情卡片的 hero 卡片化布局/退回表单精简为既有信息分组，行为字段保留（退回仍支持可选公司账户与备注）；详情 960→860、退回 680→860 已对齐，更正 620/冲正 600/补凭证 560 保留为独立弹层；真实接口未联验。
- 下一任务：后端提供流水统一关键词 OR/聚合后启用并复测；阶段 6 真实接口验收。

#### F06 报销单 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验；原型更细的业务/执行合并状态词表受后端枚举限制）**。角色/视口/主题：管理员夹具（1920/1366/800/390、浅/深、zh-CN）、销售角色受限夹具（1366，仅查询+补正权限）。
- 改动文件：`src/pages/finance-manager/reimbursement-order/{index.tsx,detail/index.tsx,ReimbursementOrderReviewModal.tsx,ReimbursementOrderSupplementModal.tsx}`、三语 `purchase.ts`。
- 实测结果：菜单/标题统一「报销单」，财务副标题与本人副标题按角色区分；四卡改为共享统计卡样式并带口径副文案（来自已审批采购的实际垫付/按员工付款单实付回写/核对垫付凭证、金额和员工/补正凭证后回原核对节点）；卡后新增采购报销自动生成与员工付款单回写提示；筛选改为带标签「采购 / 单据编号」「垫付员工」「单据状态」，财务可选员工、非财务锁定本人且仍显示筛选位；无手工新建入口；七列表头与两行报销/采购号、双标签状态保留；行操作阶段化：PENDING 显示财务报销核对/补正、APPROVED 且有付款单时显示执行支付（不可执行/结果待核对时禁用并带原因，非财务角色不显示付款操作）、REJECTED 显示补正，已付清禁用执行支付；Chrome 全链路：R1 驳回（无原因不提交，带 `rejectReason` 提交成功）→弹层 880 显示三项核对与单据号→补正弹层 880 上传凭证后回待报销核对→核对通过生成 `PAY-R1` 员工付款单并显示待执行→执行支付弹层默认金额 300、选公司基本户并上传回单→提交后报销单已付 300/未付 0、状态已支付、已实际报销金额更新、执行支付禁用；详情新增固定说明、供应商/采购总额、执行阻断提示、发票提示更新；核对弹层标题带单据号宽 `min(880,vw-32)`，补正弹层宽同标准并更新说明。既有报销详情单测通过。
- 剩余差异/边界：列表状态筛选项仍用后端 4 种单据状态（待报销核对/已驳回/已通过/已作废），未伪造原型「待执行/部分已付/已付清」筛选；状态列保留「报销状态 + 执行状态」两标签而非原型合并单标签；非财务「垫付员工」以禁用输入锁定本人而非隐藏；真实接口/本人范围服务端过滤未联验（前端仅做权限与禁用，服务端范围依赖接口）。
- 下一任务：阶段 6 真实接口验收；如需完全对齐合并状态，由后端补组合状态字段/筛选。

#### F07 付款管理 — 执行者 DeepSeek Harness

- 状态：**部分通过（本地夹具 Chrome + Vitest；真实登录接口未联验；工资/佣金仅验证入口与整单规则，不扩做后续发放模块；结果待核对仅验证单测/入口保护，未在 Chrome 提交未知写链路）**。角色/视口/主题：管理员夹具（1920/1366/800/390、浅/深、zh-CN）。
- 改动文件：`src/pages/finance-manager/payment-order/{index.tsx,SelectSupplierPaymentModal.tsx,ExecutePaymentModal.tsx,UnknownResolveModal.tsx,detail/index.tsx,payable-detail/index.tsx}`、`components/{PaymentOrderSummary.tsx,PaymentOrderTable.tsx,SupplierPayablesTab.tsx,CompensationTab.tsx}`、`src/components/WorkspacePage/index.style.ts`（新增 `paymentTabs/groupHint`）、三语 `purchase.ts`。
- 实测结果：六组独立页签移出白色面板，独立导航在分组说明与面板之前（实测导航底边早于面板顶边、说明位于面板前、选中下划线 2px、间距 24、可换行）；徽标改为原型胶囊样式（最小 18×18、11px、未选中灰底边框、选中蓝底/蓝字，`aria-label="待处理 N 笔"`，零值隐藏；夹具下汇总6/员工1/采购3/赔付1，薪资/佣金 0 隐藏徽标）；四卡副文案补齐、第四卡改「待执行付款单」并按待赔付笔数显示「含待赔付 1 笔 · 工资佣金按整单发放」；六个分组说明按原型补齐；各页签筛选/表头/阶段说明/行操作联动，各分组筛选草稿与当前页独立保留（切回汇总仍保留已输入关键字），执行后停留在原分组（采购货款）并刷新核销状态与计数；采购货款执行 AP-20261212-0009 时弹 880「选择供应商付款单」，说明含应付号/采购号/2 笔与「不会合并多阶段，也不包含员工垫付报销」，未选禁用继续，选 PAY-PO9-D 后进入 900 执行支付弹层，默认金额 200，改 120 显示部分支付剩余 80 提示，选公司基本户+回单执行成功，采购货款行变部分核销、未核销 380；员工报销执行 PAY-R1 通过同一执行弹层完成；赔付 PAY-C1 默认金额不超过问题单剩余额度，部分支付 50 后付款单已付 200/未付 200，问题单确认损失 600/确认赔付 400 不重复变化；执行弹层只读来源/固定收款资料与说明、字段齐全、防重复提交/余额不足/来源版本保护沿用既有单测（执行相关 100 项单测通过）；详情三卡补副文案/进度说明，应付详情四卡副文案与可执行阶段横幅补齐，选择付款单/执行/未知核对弹层宽度分别对齐 880/900/880；固定六页签顺序与工资/佣金整单规则说明可见。
- 剩余差异/边界：筛选状态词表受后端 `PaymentExecutionStatus` 枚举限制（待执行/部分已支付/已支付/待核对/暂停/作废等），未伪造原型更细业务状态（待申请/待复核/待付款/已驳回/已发放等）；员工报销/订单赔付筛选标签与占位按原型补齐，薪资/佣金页签仍保留禁用月份/订单输入占位（后端缺字段）；采购货款空态未加「查看采购单」按钮；付款细节的逐像素布局未全部重构；结果待核对/防重保护由既有 `ExecutePaymentModal`/`UnknownResolveModal` 单测覆盖，Chrome 未提交未知结果写入；真实接口与公司账户/流水/凭证一致性未联验。
- 下一任务：阶段 6 真实接口验收；后端补人员发放状态筛选字段后可进一步对齐状态词表与人员页签列。

### 第五轮阶段 5 实施记录（2026-12-22，DeepSeek Harness，追加；前四轮见下）

- 范围与边界：仅实施阶段 5 七项 T01–T03、F08–F11；未启动阶段 6 全量验收。只改 Web 源文件、三语配置、本计划及 Git 忽略的 `tests/erp-parity/`、`screenshot/erp-parity/stage5/`；未提交、未推送，未改设计仓库、Java、`src/services/ant-design-pro/`、`.umi`。设计工作树 HEAD 仍为 `e4878e5`，仅只读查阅；Web 基线 `43b4fa5` 加前四轮与本轮未提交改动，前四轮证据与未跟踪文件全部保留。
- 环境与数据：本机真实 Google Chrome（Playwright `channel=chrome`，headless，100% 缩放，独立无登录资料目录），简体中文；本地脱敏内存夹具 `tests/erp-parity/fixtures.ts` 扩展团队档案（20 人、代理关联含停用、变化记录、写接口桩）、提成/佣金、销售工资、代理发放月度结果与预览、F07 工资/佣金付款单关联；全部写入、生成、执行付款仅在本地内存夹具模拟，未读取/传递凭据、Cookie、会话或真实薪资资料，真实登录接口未联验。
- 改前基线/改后配对：改前站点 `screenshot/erp-parity/stage5/before/{salesperson,agent-profiles,my-salespeople,sales-commissions,agent-commissions,sales-payroll,agent-payouts}-{1920x1080,1366x768,800x900,390x844}-{light,dark}.png` 共 7 页 × 4 视口 × 2 主题 = 56 张（由同夹具驱动改前源码副本采集）；改后同态配对 `screenshot/erp-parity/stage5/paired/{同 7 页}-{4 视口}-{浅|深}-{proto,site}.png` 共 56 组 112 张与 `paired/metrics.json`，站点改后帧同步镜像到 `screenshot/erp-parity/stage5/after/`（56 张）；全部 56 组站点/原型 `bodyOverflow=0`、站点 `pageerror=0`。1920 浅色下标题高均 38；提成/佣金四卡均 390.25×123.94（与原型一致）；站点表头 44.59/46.69/39 与行高 83/73.14/71.28/62.73 见 metrics；原型财务页表头 43.59、行 93.59，站点 39/62.73（发放列表沿用紧凑 GridTable，单行两行信息布局，未逐 px 一致）。已知保留差异：原型演示档案 8 人/抽查 2 条与本地夹具 20 人/16 条不同导致列表高度不同（档案列表站点 1417.19 vs 原型 670.19，我的销售 1283.94 vs 408.03）；原型顶栏演示身份/设置与正式壳层不同；F10/F11 保留共享顶部四卡汇总（支付单数/应发/已付/未付，393.25×84.59）并把月度生成结果/代理预览收纳到查询列表之后或生成流程中，原型无四卡且无月度生成面板；F08/F09 发放状态筛选因 D5 禁用显示待联调，保留“精确条件”折叠区。
- 交互验收证据：`tests/erp-parity/stage5-acceptance.e2e.ts` 真实 Chrome + 本地夹具，结果 `screenshot/erp-parity/stage5/acceptance-results.json` **131/131 通过**；交互帧 32 张位于 `screenshot/erp-parity/stage5/interactions/`。覆盖 T01 工资列/详情/历史/校验/显式 0/清空/无权限不泄露不覆盖/只读工资权限；T02 代理六列/查询 Enter/名单跨页 15+1/返回原代理/筛选页码保留/停用确认含 16 人/停用代理不可新选/解绑取消恢复/确认解绑清空比例；T03 可信身份范围提示/四列只读/无电话工资账号/未绑定不请求/空名单/无匹配/失败重试/档案不可用；F08/F09 四卡口径与缺失明示 `—`、按月与精确查询、跨年与零金额、920 详情六位 S/A1/A2、D5 历史/回执/例外缺口明示、权限链接与页头跳转；F10 查询前置、按月展开缺失/失败、枚举“启用”非原始 ENABLED、缺工资阻断、失败仅补缺失（请求带 payeeId=S-009/月份/requestId）、刷新保留已生成、跨年零应发、上月未入账阻断、本人只读与回执、操作记录；F11 预览不常驻、生成流程 880 继承筛选月份、流程内切月不改列表、取消不改筛选、重复生成防护、生成反馈与列表刷新，以及 F07 代理佣金整单执行付款 700（含 sourceVersion/attachmentIds/requestId）、已付锁定、发放详情回写流水与真实退回 100 回查。
- 检查结果：阶段 5 关联 Vitest 15 文件 145 项中 130 通过、15 失败；通过含团队 4 文件 86 项（Filters/model/pager/ProfileEditor）、提成 3 文件 14 项、销售薪资 8 项、代理发放 11 项、PayoutDetail 5 项、服务测试 4 项；失败 15 项全部在既有 `payouts/{GenerateModal,PayoutActionModal,SupplementModal}.test.tsx`，原因为测试 mock `@umijs/max` 未提供 `history`（`useUnsavedChanges` 既有依赖），本轮未改这些弹窗实现且改前即失败，非本轮引入。定向 `npx biome lint`（团队、提成、销售薪资、代理发放、payouts/shared、auth typings、locales 共 122 文件）退出 0；全仓 `npx biome lint` 退出 1、55 个既有错误均不在本轮修改文件（含既有 svg/Footer/`.temp` 旧证据/`vault-web` 测试资产等）。`npm run tsc` 退出 1、54 个既有错误（与第四轮同数，全部位于既有测试/财务旧弹窗/类型文件，本轮修改源文件 0 错误）。`npx antd lint ./src`（HOME 指向忽略目录以允许缓存写入）退出 0：Scanned 567 files，Summary 0 deprecated, 0 a11y, 12 usage（均为既有 `requestErrorConfig.ts`/`menu-manage`）；编写前已对 Input/Select/DatePicker/Button/Modal/Tag/Collapse/Table/Alert 执行 `npx antd info --format json`。新增/修改测试、夹具、报告、截图均经 `git check-ignore -v` 核验位于忽略的 `tests/`、`screenshot/`、`.temp/**`。
- 接口重查（只读 Java/Web）：**D5 仍缺失**——`SalesCommissionStatVO`/`AgentCommissionStatVO` 仍只有笔数与计算构成（profit/base/S/A1 或 A1/A2/合计），无已发/待发/例外笔数/追回余额聚合，无 payoutStatus 查询谓词；提成/佣金详情 VO 无历史调整条目、逐笔发放流水回执、关联问题单例外明细。故 F08/F09 四卡仅合计取真实 `stat`，其余三卡显示 `—` 并标明后端未提供，发放状态筛选禁用并说明待联调；详情保留六位 S/A1/A2、结算成本基数与当前已发金额，对历史调整/逐笔回执/例外明细显示接口缺口，不从当前页推算、不遍历全库、不写 0。**D6 仍缺失/已补类型消费**——Web `Auth.CurrentUser` 补 `salespersonIdentity`/`agentIdentity`（对应 Java `User` 同名字段，由服务端按当前角色装载）；T03 使用该可信身份显示“当前代理：名称 · ID”，未绑定时不请求名单；不修改 Java，真实登录响应待联验。F10/F11 继续使用既有月结/生成/复核/补发/操作历史接口与 F07 付款接口，未新增后端能力。

#### T01 销售档案 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验；不称像素一致）**。角色/视口/主题/语言：管理员与受限权限夹具（1920/1366 浅色，配对含 800/390 与深浅）、zh-CN；业务状态：工资未配置/0/金额、停用档案、无权限、只读工资、负数校验、显式 0、清空、变化记录前后值。
- 改动文件：`src/pages/team-manager/{PeopleTable.tsx,ProfileDetail.tsx,ProfileEditor.tsx,ChangeHistory.tsx,model.ts,shared.tsx,index.style.ts}`、三语 `team.ts`/`teamSalesperson.ts`。
- 实测结果：列表在 `salaryRead` 且响应记录含 `baseSalary` 字段时于“自身提成”与“所属代理”之间补“基本工资（CNY）”列（20 条分页）；金额格式 `CNY 6,500.00`、`CNY 0.00`，空值/未配置显示警示“未配置”，非法值“数据异常”；详情将基本工资并入“销售员自身提成”区（24px 数值 + 固定人民币说明），变化记录按 `CNY 6,000.00 → CNY 6,500.00` 展示，无工资权限时列/详情/历史/表单均不渲染工资；编辑区同区新增带 CNY 前缀的工资字段，校验非负、整数最多 14 位、最多两位小数（错误本地拦截不发请求），显式 `0` 提交 `baseSalary:'0'`、留空清空提交 `clearBaseSalary:true`，只读或无权限保存载荷均不带 `baseSalary`/`clearBaseSalary`；`toInput` 仅提交变更字段并 trim，不覆盖既有工资。证据：`interactions/{t01-salesperson-list-admin,t01-salesperson-detail-admin,t01-salesperson-salary-saved,t01-salesperson-restricted-detail}.png`、`paired/salesperson-*`、`acceptance-results.json`。
- 检查结果：Team Vitest 4 文件 86 项通过；定向 Biome 0 错误；tsc 0 新增错误；Chrome 无 pageerror。
- 剩余差异/阻塞：已生成工资与订单快照不被配置变更覆盖由服务端生成/订单快照契约保证，前端只保证配置不进入订单快照且保存不误覆盖，本轮未在 Chrome 生成新工资后再改档案做跨模块数据比对（F10 生成与快照明细另有覆盖）；工资实际展示像素与原型 CNY 输入前缀框略有差异（使用 Input prefix）。

#### T02 代理档案 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验）**。角色/视口/主题/语言：管理员夹具 1920/1366 浅色（配对含 4 视口×深浅），zh-CN；业务状态：启用/停用代理、16 名关联销售员（含停用）、名单两页、筛选后进入详情、停用确认、从名单进入销售详情/编辑并返回、解除代理取消/确认。
- 改动文件：`src/pages/team-manager/{ProfileDetail.tsx,shared.tsx,index.style.ts}`、三语 `team.ts`（关联标题含数量）与测试夹具写接口。
- 实测结果：代理列表保持六列（名称/电话/状态/关联销售员/更新时间/操作）与 12×16 表头/17×16 行；关联数量动态统计含停用销售员（青禾商贸 16 位），名称/电话筛选支持 Enter 与重置；详情基本资料桌面四列、≤1100 两列、≤800 一列，标题“当前关联销售员 · 16 位”，名单桌面每页 15 条跨页（第 2 页 1 条）可查看；由名单点击“查看”进入销售详情时 URL/菜单/面包屑归“销售档案”，页面提供“返回原代理档案”，返回代理详情后点击面包屑“代理档案”回到列表仍保留关键字“青禾”与第 1 页结果；停用确认弹窗列出当前关联 16 位销售员，取消后焦点归还原“停用”按钮；编辑区单列卡片最大宽 ≤1120，代理选择弹层仅列启用代理（停用王美玲不可新选），Esc 关闭归一焦点；解除代理显示“解除代理 · 保存后生效”，取消并放弃修改后详情仍是原代理，确认解除保存载荷 `agentId:null` 且两项分配比例 `null`。证据：`interactions/{t02-agent-filtered,t02-agent-related-page2,t02-salesperson-from-agent,t02-agent-disable-confirm,t02-agent-picker}.png`、`paired/agent-profiles-*`、`acceptance-results.json`。
- 检查结果：Team Vitest 86 项通过；定向 Biome 0；tsc 无新增；Chrome 无 pageerror。
- 剩余差异/阻塞：代理编辑/详情未新增独立菜单，符合原型；原型演示 6 条分页 vs 正式默认 15 条；代理停用后新订单不挂代理且旧快照不变由建单/后端契约保证，本轮在代理页仅验证状态确认与关系保留入口。

#### T03 我的销售 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实身份响应未登录联验）**。角色/视口/主题/语言：`roleCode=AGENT` 且 `agentIdentity` 可信夹具（1920/1366 浅色，配对含 4 视口深浅）、只剩查询权限的最小权限集、zh-CN；业务状态：已绑定有 16 人（含停用）、未绑定、已绑定无人、筛选无匹配、首次加载失败重试、代理档案停用不可用。
- 改动文件：`src/pages/team-manager/my-salespeople/index.tsx`、`src/services/auth/typings.d.ts`、三语 `teamMySalespeople.ts`、`team.ts`。
- 实测结果：筛选前先显示范围说明“当前代理：青禾商贸 · A-001。仅展示当前绑定关系，包含停用销售员。”；四列顺序严格为姓名/档案 ID、状态、公司利润分配比例、销售员提成分配比例，均只读，无电话/基本工资/账号/工资/管理跳转/代理切换；代理未绑定时直接显示“代理身份未绑定/尚未绑定代理档案”且不请求 `/agent/my-salespeople`；已绑定无人显示“暂无绑定销售员”，筛选无匹配显示“没有符合条件的销售员”并提供重置，加载失败显示服务端错误与“重新查询”，重试恢复，代理档案不可用显示“当前代理档案不可用”。证据：`interactions/{t03-my-salespeople-bound,t03-my-salespeople-unbound,t03-my-salespeople-failed}.png`、`paired/my-salespeople-*`、`acceptance-results.json`。
- 检查结果：Team Vitest 86 项通过；定向 Biome 0；tsc 无新增；Chrome 无 pageerror。
- 剩余差异/阻塞：D6 联验：`agentIdentity` 仅服务端当前角色装载字段，真实登录响应待复测；改绑不迁移历史订单归属由订单建单快照与既有服务端查询保证，本轮未在“我的销售”页面导出订单范围，仅确认名单查询按当前绑定过滤且不接收代理 ID。

#### F08 销售提成 / F09 代理佣金 — 执行者 DeepSeek Harness

- 状态：**部分通过（本地夹具 Chrome + Vitest；受阻 D5：发放汇总、发放状态筛选、历史回执与例外明细；真实登录接口未联验；不称像素一致）**。角色/视口/主题/语言：财务/管理员夹具 1920/1366/800/390、浅/深、zh-CN；仅提成查询权限（无发放单查询）夹具 1366；业务状态：有代理/无代理、已发/待纳入/已纳入、跨年完结月 2026-12→计划发放 2027-01-15、零金额、关联工资/佣金单可回查与无权限纯文本。
- 改动文件：`src/pages/finance-manager/commissions/{CommissionList.tsx,CommissionDetailModal.tsx}`、`src/pages/finance-manager/payouts/shared.tsx`（仅宽度样式修正/状态映射）、三语 `finance.ts`、本地忽略 `CommissionList.test.tsx` 断言同步。
- 实测结果：销售提成/代理佣金改为原型四卡（合计/已随工资发放或已发佣金/待随工资发放或待发佣金/关联例外扣成或历史追回余额），合计取真实 `stat`（销售 CNY 1,776.50、代理 CNY 1,583.50），其余三卡显示 `—` 并注明“后端未提供按当前筛选的发放汇总/问题单例外笔数汇总/历史追回余额汇总，待联调”，不补 0；页头操作为“销售薪资/代理发放”，未提供生成/付款入口；指南卡展示 11 月完结→12 月 15 日规则与默认公司承担说明；筛选首行“完结月份/计划发放月份/发放状态（待联调禁用）”+查询/重置，折叠“精确条件”保留订单号/客户/销售员/代理/业务状态原条件，输入不请求、提交回第 1 页、重置恢复；列表显示订单/客户与小字实际入账日+自动/手动、人员及档案 ID、完结月份、计划发放日期（次月 15 日）、净额或 A1/A2 六位、发放状态、关联工资/佣金单（有对应查询权限才可点，否则纯文本）、操作；详情弹层宽 920，含摘要三指标与时间 chips（完结月份、实际入账、计划发放日、关联单）、四步推导（P/S/A1/A2 六位）、三项结果（销售/代理/公司最终利润）、结算成本基数明细与成本表、原计提（单条原始计提）并明示历史调整/逐笔流水回执/关联例外明细接口未提供。实操：完结月份 2026-12 筛出 1 条跨年零提成，实际入账日与计划发放日分开，重置恢复 4 条；精确订单号筛 1 条；`PAY-202612-0001` 有权限跳 `/finance-manager/sales-payroll/9001`，无 payroll 权限为纯文本且隐藏页头入口；代理页仅列 3 条代理明细并保留 A1/A2 六位、详情标题“代理佣金计算”。证据：`interactions/{f08-sales-commission-list,f08-sales-commission-filtered-month,f08-commission-detail-920,f09-agent-commission-list}.png`、`paired/{sales-commissions,agent-commissions}-*`、`acceptance-results.json`。
- 检查结果：Commissions Vitest 2 文件 13 项 + 服务 1 文件通过；定向 Biome 0；tsc 无新增；Chrome 无 pageerror。
- 剩余差异/阻塞：D5 缺失——已发/待发/例外笔数/追回余额聚合与按发放状态查询无后端接口，只能保留 `—` 与禁用；详情无历史调整、逐笔回执与关联例外数据，显示缺口说明；原型列表无编号/ID 小字、计划发放日与站点文案细节、表头行高 43.59/93.59 vs 站点 46.69/71.28 属既有表格基线；不称像素一致。

#### F10 销售薪资 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验；不称像素一致）**。角色/视口/主题/语言：财务/管理员夹具（1920/1366/800/390、浅/深、zh-CN）、销售本人夹具 `roleCode=SALES`+`salespersonIdentity` 最小权限（1366 浅色）、待入账阻断上下文（1366 浅色）；业务状态：正常月、失败月 2026-12（缺失 2 人：缺基本工资 + 可补生成）、部分成功后仅补缺失、跨年 2027-01 零应发留痕、上月未入账阻断、本人只读与回执。
- 改动文件：`src/pages/finance-manager/sales-payroll/index.tsx`、`src/pages/finance-manager/payouts/shared.tsx`（筛选控件宽度与档案状态映射）、三语 `finance.ts`、本地忽略测试断言同步。
- 实测结果：页头新增“查看销售提成”入口；顶部发放说明明确归完结月份、次月 15 日整单全额发放、跨年归次年 1 月 15 日、已生成单据不普通撤销/释放/重建；“月度生成结果”面板移至常态查询列表之后（实测列表行 top < 月份面板 top），面板内含月份输入、刷新、手动生成（仅失败月仍有缺失且财务授权）、已生成/缺失/失败均可展开；缺失档案状态 `ENABLED/DISABLED` 显示为“启用/停用”（不再出现原始枚举）；缺基本工资显示红色“未配置”及原因，展开后显示最近失败；财务 2026-12 打开手动生成仅列 2 名缺失，缺工资者不可选，确认后仅提交 `payeeId=S-009`、`payoutMonth=2026-12` 与同一 `requestId` 一次，结果按人反馈，刷新后缺失变 1 人、已生成 3 份不覆盖；跨年 2027-01 生成结果 2 份（含零应发 PAY-202701-0002 CNY 0.00），缺失 2 人含缺工资；待入账上下文选择 2027-01 显示“归属完结月仍有待入账或入账失败记录，已阻断生成”+“前往订单列表核对待入账来源”，隐藏手动生成；销售本人仅看到本人 PAY-202612-0001，无月度生成/财务入口/付款链接，详情展示生成时基本工资快照 CNY 6,500.00、提成 CNY 800.00、整单 CNY 7,300.00、实际发放流水回执与生成/复核/整单发放成功操作记录，无维护收款资料/提交复核/复核通过/补发按钮。证据：`interactions/{f10-payroll-query-first,f10-payroll-month-missing-expanded,f10-payroll-manual-generate-modal,f10-payroll-unbooked-blocked,f10-payroll-self-list,f10-payroll-self-detail}.png`、`paired/sales-payroll-*`、`acceptance-results.json`。
- 检查结果：SalesPayroll Vitest 8 项通过；定向 Biome 0；tsc 无新增；Chrome 无 pageerror。
- 剩余差异/阻塞：保留既有顶部四卡汇总与 6 个筛选控件（原型为说明+3 个筛选、无四卡）；生成结果面板按站点既有信息组织在列表后，未复制原型“原型情境/演示”控件；真实自动任务、失败留痕与真实工资回执接口待登录联验；不称像素一致。

#### F11 代理发放 — 执行者 DeepSeek Harness

- 状态：**通过（本地夹具 Chrome + Vitest；真实登录接口未联验；不称像素一致）**。角色/视口/主题/语言：财务/管理员夹具（1920/1366/800/390、浅/深、zh-CN）、代理本人最小权限（1366 浅色）；业务状态：默认列表 4 条、筛选 2026-12 后 1 条、生成流程继承月份 2026-12、流程内切换 2026-10 预览 CNY 80、取消不改筛选、重开仍继承 2026-12、生成王美玲 42（仅缺失）、重复生成防重、已通过待付款 AP-202612-0001、F07 整单执行 700、已付锁定、已发详情、真实退回 100 回查、代理本人仅见本人单据。
- 改动文件：`src/pages/finance-manager/agent-payout/{index.tsx,AgentGenerateModal.tsx}`、`src/pages/finance-manager/payouts/shared.tsx`、三语 `finance.ts`、本地忽略 `agent-payout/index.test.tsx` 断言同步。
- 实测结果：页头为“生成月度佣金结算（主按钮，仅生成权限显示）”“查看代理佣金”；移除常驻月度预览与首屏自动 `/agentPayout/preview` 请求，默认先查列表；点击生成打开 880 宽“生成月度佣金结算”流程弹窗：说明规则、计划发放月份输入默认继承当前列表发放月份筛选（列表筛选 2026-12→弹窗输入 2026-12 且文案“已继承当前列表的发放月份筛选：2026-12”）、预览按代理列订单数/A1/A2 合计/已生成金额/状态/金额不一致/失败记录与逐单表；流程内切到 2026-10 仅刷新弹窗预览，关闭/取消后列表筛选仍为 2026-12 且未发 POST；重开仍继承 2026-12；点击可生成代理的“生成佣金单”二次确认后调用 `/agentPayout/generate` 带 `payoutMonth:2026-12`、`payeeId:A-002`、`requestId`，成功按人反馈并刷新列表为 2 条，重新打开流程显示既有单据/不再提供生成按钮；F07 联动：从代理佣金页签定位 `PAY-A1`（AP-202612-0001，CNY 700 待执行），执行支付弹层提示“员工薪资/代理佣金为整单全额发放，金额只读，不支持分笔或部分支付”，选公司基本户+上传回单后确认提交 `paymentId:PAY-A1, version:1, sourceVersion:3, accountId:CA1, amount:700, attachmentIds, requestId`，刷新已支付且执行按钮不可再点；发放单详情回写已发放/流水，已付锁定无“前往付款”；AP-202611-0001 回查显示真实退回 CNY 100.00；代理本人角色仅见本人 AP-202701-0001/AP-REJ-0001，无生成入口。证据：`interactions/{f11-agent-payout-filtered-list,f11-agent-generate-flow-preview,f11-agent-generate-result,f11-agent-payout-after-generate,f11-agent-payout-detail-approved,f11-f07-commission-tab,f11-f07-execute-commission,f11-f07-commission-paid,f11-agent-payout-detail-paid,f11-agent-payout-detail-refund}.png`、`paired/agent-payouts-*`、`acceptance-results.json`。
- 检查结果：AgentPayout Vitest 11 项通过；PayoutDetail 5 项通过；定向 Biome 0；tsc 无新增；Chrome 无 pageerror。
- 剩余差异/阻塞：保留既有顶部四卡汇总与 6 项筛选（原型无四卡、筛选更少），列沿用既有工资/佣金单信息组织；结果未知防重由既有 ExecutePaymentModal/UnknownResolveModal 单测与本地夹具入口保护延续，未在 Chrome 提交真实未知写链路；真实月结/复核/付款/退回接口待登录联验；不称像素一致。

### B01 同态视觉基线 — 执行者 DeepSeek Harness（完成）

- 状态：完成（仅基线采集，不代表实现通过）。环境：本机 Google Chrome（Playwright `channel=chrome`，100% 缩放，独立无登录资料目录/内存夹具），简体中文；设计工作树 `../../Design/mini-erp-design` HEAD `e4878e5`，9 个被修改原型文件 SHA-256 前 12 位与计划 §1 全部一致；Web HEAD `43b4fa5`。
- 实际修改：仅本地忽略测试与证据目录，不改原型/设计仓库；采集脚本 `tests/erp-parity/b01-baseline.e2e.ts`，本地脱敏夹具 `tests/erp-parity/fixtures.ts`。夹具全部为本地内存响应，不读取/传递/记录任何登录凭据、Cookie、会话或 `.env.local`，不提交业务数据。
- 配对范围：欢迎、商品档案、订单列表、销售档案 × `1920×1080`、`1366×768`、`800×900`、`390×844` × 浅/深 = 32 组、64 张截图；证据 `screenshot/erp-parity/baseline/{0..3}-{viewport}-{light|dark}-{proto|site}.png`，几何与滚动数据 `screenshot/erp-parity/baseline/metrics.json`。均以本地夹具驱动真实站点，四页简体文案、分页/筛选/表格、骨架暗色均留帧。
- 实测基线（CSS px，1920×1080 浅色，括号内为改前站点）：欢迎：页头 64（56），侧栏 224（256），工作区 1696（1664），欢迎卡 1080×558.31 @x524.5 y231.38（改前为 Hyperspeed 动效大卡，无工作区标题/介绍/业务入口）。商品：页头 140；原型标题 x260 y122 w113.11 h38；站点标题 x292 y113 w116 h37.69；原型面板 x260 y226 w1609 h590.59，站点面板 x292 y215.28 w1592 h592.06；原型表头高 39.09、首行 63，站点表头 39.59、首行 63。订单：原型四卡首卡 390.25×123.94 @x260 y290.09、面板 x260 y430.03、表头 43.59；改前站点缺四卡，首卡测量落到筛选面板。团队：原型筛选 1609×101.59 @x260 y226、表格首行 83；改前站点筛选 x292 y218 w1592 h101.59、表格首行 83，但页头和壳层尺寸不同。390 窄屏：原型页头 64、工作区 x0 宽 390、商品卡 x14 w347；改前站点页头 56、卡片 x14 w362、订单表格表头内宽 900 仅局部滚动；四页无页面级横向溢出（`bodyHorizontalOverflow=0`），记录滚动高度见 metrics。
- 交互/原型证据（供 W 任务复测）：原型 `../../Design/mini-erp-design/prototypes/index.html` + `app.js` + `styles.css` + `_shared/styles/{tokens,base,page-header,breadcrumb}.css`；已读登录保护/侧栏草稿路由等实现说明 `docs/decisions/prototype-workspace.md`。真实 Chrome 交互复验将记录在 W01–W03 条目；本阶段未提交任何业务表单。
- 检查：截图与测试均由 `git check-ignore -v` 确认在忽略目录（`screenshot/`、`tests/`）；设计指纹与计划一致；站点用本地夹具返回 `success`/`Common.Page` 形态，无业务写请求。

### B02 D1–D6 数据能力表 — 执行者 DeepSeek Harness / 只读调研子代理（完成）

- 状态：完成（只读证据；所有结论按当前 Web 源码与 Java 定义，运行时授权响应因无登录态未实证）。本机 `8081` 的 `/api/auth/currentUser`、`/api/product/unit/list` 等均返回 401；`8000` 为 SPA 回退、`8001` 为 405，均不作为业务响应。未使用、读取或保存任何凭据/会话；未改 Java/设计仓库。
- 数据表（Web 证据 / Java 证据 / 能力与阻塞）：

| 依赖 | Web 类型与服务证据 | 只读 Java 证据 | 结论 / 对阶段 1–后续的边界 |
|---|---|---|---|
| D1 单位引用 | `src/services/product/typings.d.ts:63-68` `Product.Unit` 仅 id/code/name/sortOrder；`src/services/product/unit.ts:8-25` 无计数；`product-unit/index.tsx` 无使用情况列 | `ProductUnitController.java:29-34,47-53`；`ProductUnitServiceImpl.java:34-38,81-89`；`ProductMapper.xml:24-30` 仅内部锁引用，不返回计数 | **缺失**：列表需后端批量返回 SKU 数/规格数；G03 只能先调列布局，不能用商品遍历补数 |
| D2 独立选品 | `src/services/sales/typings.d.ts:93-98,335-340`：报价 `SkuQuery` 仅通用 keyword，订单 `OrderSkuQuery` 无 keyword；`salesOrder/SkuPicker.tsx:36-44`，`shared/SkuPicker.tsx:55-73` | `ProductQueryVO.java:18-48`、`ProductQuotationQueryVO.java:15-25`；`ProductSkuMapper.xml:28-62` keyword 为 name/code/skuCode/model 四字段 OR；分页 total 由 `ProductSkuServiceImpl.java:236-241` 保留；订单端点已接收 `ProductQueryVO` | **部分具备**：分页 total 已有；名称/编码独立匹配与交集需后端新增谓词，S01 可先统一弹窗外观，不能只解除 disabled |
| D3 订单与收款 | `src/services/sales/typings.d.ts:223-286,316-328`：`OrderQuery` 无入账/有无代理条件；`listOrders` 仅通用分页；`SalesOrderPaymentQuery` 有 status/orderId/分页 total，`review/page` 默认待审；`sales-order-payment/index.tsx:69` | `SalesOrderServiceImpl.java:438-479,630-706` 入账字段在分页后派生、无 stat 端点；`SalesOrderPaymentMapper.xml:28-54` status 等 AND，无 orderId 条件；`OrderEnum.java:206-240` 状态为 PENDING/EFFECTIVE/REJECTED/VOIDED | **部分具备**：订单四卡、入账筛选、已关联/无代理、订单待审笔数需后端谓词/聚合；收款四状态全范围计数可用同条件 `review/page?status=...&pageSize=1` 的 total 四次取得（非单次聚合，已通过 vs 已生效映射 EFFECTIVE），不能拿当前页行数或失败金额推算；W03 仅布局/明确不可用态 |
| D4 搜索与损失 | `src/services/sales/typings.d.ts:518-534,542-554`：问题单有 stat、无 title/通用词、无待处理例外笔数；`finance/typings.d.ts:162-168,490-500,666-689`：成本项按 name、账户四字段分隔 AND、流水 ledger/source/order/counterparty 分隔 AND，流水 stat 有收入/支出/净额/笔数 | `SalesOrderProblemMapper.xml:157-190,213-256` 分列 AND，stat 含损失/赔付/原币分组；`CostItemServiceImpl.java:48-73` 仅 name ILIKE、系统项 i18n；`CompanyAccountServiceImpl.java:64-99` 四字段 AND；`FundTransactionMapper.xml:5-34` 分字段 AND 且 stat/list 固定 POSTED | **部分具备**：O04 可用现有 stat 大部分；待处理例外/标题搜索、成本项说明、账户合并搜索、流水统一词需后端 OR/聚合；W03 不伪造合并语义 |
| D5 提成发放 | `src/services/finance/typings.d.ts:374-450` 与 `commissions.ts:3-31`：两类 stat 只有笔数/利润/基数/提成构成，行含 payoutStatus/paidAmount，查询无 payoutStatus；`finance/typings.d.ts` PersonnelPayoutStat 有发放总数/已付/剩余金额；`payouts.ts:8-14,76-84` | `SalesCommissionStatVO`/`AgentCommissionStatVO` 仅计算构成；`CommissionQueryMapper.xml:171-184,223-235` 无发放分组；`AgentPayoutMapper.xml:121-140` 发放单级汇总、`SalesPayrollMapper.xml:124-140` 工资汇总含基本工资；无追回余额聚合 | **缺失发放四卡口径**：F08/F09 可先调入口/详情/已有构成；已发/待发、待处理例外、追回余额需后端按同授权聚合，追回余额不可写 0 |
| D6 团队身份 | `src/services/team/typings.d.ts:19-39`：`Salesperson` 含工资/比例字段，`OwnSalesperson` 仅五项无 agentId/agentName；`src/services/auth/typings.d.ts:44-62` `Auth.CurrentUser` 未声明 identity；`team-manager/PeopleTable.tsx` 无工资列但详情/编辑/历史已按 salaryRead/Write 分支 | `User.java:28-73` 有 salespersonIdentity/agentIdentity；`UserAuthenticationProvider.java:96-110` 按角色装载；`AgentServiceImpl.java:141-154` 从当前账号取 agentId；`SalespersonMapper.xml:50-61` 我的销售只按 agent_id 查询；`SalespersonServiceImpl.java:226-246` 按权限裁剪工资/比例 | **身份部分具备**：可在 Web 类型/消费补 identity，需登录联验；不可从首行猜；工资列需 salaryRead 且以后端裁剪响应为准；T03 先加范围说明、T01 无权隐藏 |

- 计划修正点：D2 订单端后端已接 keyword 且 total 是 SQL 分页 total；D3 的“已通过”实为 EFFECTIVE，订单入账派生字段不能直接筛选；D4 问题单 stat 已比计划描述更完整，仅缺待处理例外/标题；D5 行已有 payoutStatus/paidAmount 但 stat 无发放分组；D6 身份字段实际在服务端 `User` 模型，只差 Web 类型与联验。
- 本地证据：以上为只读代码/接口定义证据；本地夹具文件 `tests/erp-parity/fixtures.ts`，未保存任何真实部署业务数据。

### W01 欢迎与外壳 — 执行者 DeepSeek Harness（通过，阶段 1 验收范围）

- 状态：通过（阶段 1 范围；未做阶段 2+ 页面改造）。实现复用 Umi/ProLayout 单一布局与路由菜单：`src/app.tsx` 业务路由配置 `headerRender` / `menuContentRender` / `collapsedButtonRender`，`WorkspaceChrome` 直接消费 ProLayout 传入的 `menuData` 与 `useSelectedRoutes`，`config/routes.ts` 保持无 `wrappers` / `layout:false`，未保留独立外壳或重复菜单/权限表；非目标路由原 ProLayout 页面与鉴权不动。
- 实际修改：`config/erpTheme.ts`、`src/theme.ts`、`src/app.tsx`、`src/components/WorkspaceChrome/{index.tsx,index.module.css,layout.css}`、`src/components/ThemeSettingDrawer/index.tsx`、`src/components/index.ts`（导出设置抽屉）、`src/components/Footer/index.tsx`、`src/pages/Welcome.tsx`、`src/pages/Welcome.module.css`、三语 `shell.ts` / `welcome.ts`；`config/routes.ts` 仅按原型重排财务可见子路由顺序（公司账户、报销单、付款管理、资金流水、销售提成、代理佣金、销售薪资、代理发放、收款审核、收款账户、成本项，隐藏详情跟随父项）。
- 实测（本机 Google Chrome，Playwright `channel:chrome`，headless，100% 缩放、简体中文、本地脱敏夹具）：1920 页头 64 通栏、侧栏 224、内容盒 x224 w1696、实际内宽 1681；折叠后侧栏 64、内容 x64，财务弹层 11 项原型顺序、首项归焦、Esc 关闭归还触发按钮、点外部关闭、弹出项可 SPA 路由切换并保持高亮。≤800 默认隐藏侧栏，顶部触发覆盖 260 宽抽屉（y64），背景 `inert`，Tab 在抽屉+触发器内循环，Esc 与遮罩关闭并归还焦点。欢迎页快捷入口顺序/落点与权限过滤、五业务组及财务顺序、当前菜单高亮、用户/语言/设置单实例存在；已授权 `vault` / `vault:personal-vault` 入口保留且可进入原 ProLayout 页面；未登录访问业务跳转登录且不渲染业务内容，无权限直达显示无权页且不渲染财务页面。主题初始跟随系统（深色内容 `rgb(16,24,39)`、顶栏 `rgb(23,33,51)`），按钮文案为切换目标；切浅色后跨模块保留、刷新回系统；切主题不丢订单筛选输入；语言切 English 后标题变为 `Orders`；设置抽屉可由顶栏触发器打开、Esc 关闭并归还触发器焦点。
- 证据：`screenshot/erp-parity/after/0..3-{1920x1080,1366x768,800x900,390x844}-{light,dark}-{proto,site}.png` 共 32 组 64 张（`after/metrics.json` 记录顶栏/侧栏/工作区实际宽度、标题、首卡、表头首末行、页脚与溢出，所有 32 组页面级横向溢出为 0；原型与站点 64/224 或 ≤800 的 64/0 一致、内容实际宽 1920 为 1681、1366 为 1127、800 为 785、390 为 375）；交互前后帧 `screenshot/erp-parity/interactions/`（27 帧，`frames.json`）；验收脚本 `tests/erp-parity/stage1-acceptance.e2e.ts`、`tests/erp-parity/final-capture.e2e.ts`、`tests/erp-parity/interaction-evidence.e2e.ts`，结果 `screenshot/erp-parity/after/acceptance-results.json`（116/116 通过）。
- 保留差异（非缺陷，不纳入阶段 1 视觉冒称）：顶栏保留真实语言/用户/设置入口，不复制原型演示身份与资料链接；内容底部保留真实版权 footer；简体品牌文案用「筑绿」（原型为繁体「築綠」）；非目标路由继续沿用原 ProLayout/菜单。未在 W01 修改任何业务页面的鉴权或权限语义。

### W02 标题、面包屑与主题 — 执行者 DeepSeek Harness（通过，阶段 1 验收范围）

- 状态：通过（共享页头、面包屑、主题 token、草稿离开与商品特殊页头已实测；客户版沿用既有组件测试回归，未另做客户版整页 Chrome 截图）。
- 实际修改：`src/components/WorkspacePage/{index.tsx,index.style.ts}` 改为自绘共享页头（顶部 22/左右 36/底部 18，面包屑 12/20 下距 16，标题 29/38，说明 13/20 下距 5，最小内容高 63；≤800 左右 16、标题 26/34），支持 `compact`；新增 `src/components/WorkspaceBreadcrumb/{index.tsx,index.style.ts}`；`src/pages/product-manager/product/detail/index.tsx` 改 `compact` 并把标题/编码/状态/版本/操作移入档案面板；`src/pages/team-manager/shared.tsx` 接入共享面包屑；`src/pages/product-manager/product/index.tsx` 应用商品移动端内边距、`src/pages/product-manager/index.style.ts` 将商品步骤条间距归零（外层 16 生效）并仅在 ≤480 将商品页主区内边距设为 14；`src/pages/team-manager/{Profiles.tsx,PeopleTable.tsx}` 修复停用/启用弹窗关闭后焦点归还触发按钮；`src/theme.ts` 浅深 token 与 `src/components/ThemeSettingDrawer/index.tsx`。面包屑从 Umi `clientRoutes`（含隐藏路由父级及 `menu.*` 标签）动态生成，不在页面重复权限/路径表；团队内部详情保持「团队管理›销售档案›销售员详情」及中间父级返回。
- 实测：商品新增页头含步骤条额外区高 180；商品列表/新增/详情/团队面包屑层级、父子关系、当前项 `aria-current="page"` 600 字重、父级 Link/button、2px offset 3 可键盘聚焦、::before 上下 -8px 命中区；商品详情页头高 61、仅紧凑导航、无重复 headline、面板内 h1 正确。V-A 草稿实测：填 name/code 后点击主题切换——值/步骤保留、无确认弹窗、URL 不变；菜单、面包屑、浏览器后退、关闭按钮四条离开路径先出确认，取消后地址+输入+步骤均保留，焦点回原触发（报价管理/商品档案/取消新增）；确认离开后回列表且全程 `POST /product/create` 次数为 0。停用弹窗由键盘打开、标题/底栏可见，Esc 关闭后焦点回到原「停用」按钮。客户版未套用新页头：`QuotationPaper.test.tsx` 12 项与报价详情测试 2 项通过。
- 证据：上述脚本及 `screenshot/erp-parity/after/acceptance-results.json`；交互帧 `interactions/draft-01..05-*.png`；客户版组件回归见 `.temp/erp-parity/vitest-quotation-paper.log`（本地忽略日志）。浅深 token 逐项取 `config/erpTheme.ts` / `src/theme.ts`；原型与站点关键几何见 `after/metrics.json`。

### W03 列表、表单与反馈 — 执行者 DeepSeek Harness（通过，阶段 1 目标验收；既有写操作边界沿用单测）

- 状态：阶段 1 四个样板及共享组件通过 Chrome 实测；真实业务写接口未登录联验、保存后原地刷新与末页删空回退未做真实接口 E2E，沿用既有分页/列表单测与代码保留，不计作真实接口验收。
- 实际修改：`src/components/WorkspacePage/index.style.ts` 增共享 `stats/stat/queryFilters/evenFirst` 及全局 `erp-query-field` / `erp-query-actions` 样式；`src/pages/sales-manager/sales-order/index.tsx` 四卡+带标签提交型筛选（8 个现有条件）；`src/pages/finance-manager/sales-order-payment/index.tsx` 四状态真实分页 total 卡 + 受控筛选；`src/pages/finance-manager/fund-transaction/{FundLedgerList.tsx,FundLedgerStats.tsx}` 保留全部筛选并换共享样式/标签布局（F05 归并仍后续）；`src/pages/purchase-manager/purchase-order/index.tsx` 真实四卡（按现有查询/权限口径）+标签筛选；`src/pages/purchase-manager/supplier/index.tsx` 移除 ProTable 默认搜索/收起链接，改独立带标签 Form。新增三语 `workspaceList.ts` 并接入 `src/locales/*.ts`，覆盖统计口径、标签与不可用说明。订单/审核/资金/采购主按钮操作蓝 `rgb(32,87,201)`、13px、高 36（商品/报价保留各自主按钮蓝）。
- 实测：订单四卡 1920 下首卡 390.25×123.94、内边距 18×22、圆角 12、数字 25/600、间距 16，与原型规格对齐；未筛选「全部订单」取当前 API 分页 `total`（fixture=6，为真实 total 非当前页行数），应用筛选时该卡显示 `—` 并明确不可用，不用过滤后 total 冒充全量；其余三状态聚合卡显示 `—` +「全量统计接口未提供」（D3 阻塞）。订单输入不提前请求；提交查询带 `customerName` 等条件并 `pageNum=1`；重置清条件恢复数据；日期单边 `createdFrom` 生效而 `createdTo` 不传；无匹配出现原因与「重置筛选」并恢复；≤800 两列卡间距 10/内边距 14/数字 20、筛选内边距 16 且首项独行、整页横向溢出 0。团队输入不请求、提交带 `keyword`+`pageNum=1`、无匹配反馈、重置恢复；模拟 `/salesperson/findByPage` 首次失败展示错误和「重新查询」重试后恢复；延迟加载状态可见；弹窗关闭归焦。收款审核四卡由 `review/page?status=PENDING|EFFECTIVE|REJECTED|VOIDED&pageSize=1` 的真实 `total` 取得（fixture 各 1，已通过映射 EFFECTIVE），输入不刷新、提交保持默认待审条件、重置回待审列表，四卡口径说明完整；无匹配空态保留。资金流水 9 个带标签筛选项、查询在重置前、无默认收起；采购单四显式标签、四统计卡口径说明；供应商两显式标签、无 ProTable 收起链接；以上无运行时异常。
- 证据：`tests/erp-parity/stage1-acceptance.e2e.ts` 116/116；`after/` 32 组配对截图与 `metrics.json`；`interactions/` 中 order/review/fund/purchase/supplier/team 前后帧（27 帧）；本地忽略的 `screenshot/erp-parity/after/acceptance-results.json`。相关单测（本地忽略）：`src/components/{Field,Paginator,Panel,QueryStatus}/index.test.tsx`、`src/pages/product-manager/product/index.test.tsx`（36）、`src/pages/sales-manager/sales-order/index.test.tsx`（11）、`src/pages/purchase-manager/purchase-order/index.test.tsx`（2）、`src/pages/purchase-manager/supplier/index.test.tsx`（6）、`src/pages/finance-manager/fund-transaction/index.test.tsx`（3）、`src/pages/finance-manager/sales-order-payment/index.test.tsx`（9 项中 8 项通过，1 项既有失败）、`src/pages/team-manager/{Filters,pager}.test.tsx`（26）等共 12 文件 105 项，104 通过/1 既有失败；另有报价 Paper/detail 14 项通过。既有失败为 `src/pages/finance-manager/sales-order-payment/ProviderRefundModal.tsx:244` 使用未定义的 `Button`（改前 `npm run tsc` 已报同文件 TS2304，不是本轮引入，未改该文件）。
- 检查与已知边界：修改文件定向 `npx biome lint` 退出 0（仅样式 `!important`/复杂度提示等 warning）；全仓 `npm run lint` 退出 1，系既有 `src/components/Icons/svgs/*.svg` 等文件 `noSvgWithoutTitle`（全仓 52 个既有错误），未进入 tsc；单独 `npm run tsc` 退出 1、56 个既有错误，均在既有财务弹窗缺 `Button`、既有测试/类型文件，已修改源文件无 tsc 错误；`npx antd lint ./src` 退出 0，12 条既有 usage warning。真实部署接口未取得登录态响应（B02 只读匿名 GET 401），所有 Chrome 验收为本地脱敏夹具，非真实 API/账号/业务写入；D3 订单入账/聚合/代理筛选、D4 流水合并词、D5 发放四卡、D6 团队身份工资列分别保留给对应后续任务（阶段 2+，本轮不动）；订单列表角色提示、完整表格列/行高与筛选新增项按计划归阶段 3 O01，不在 W03 伪造；团队「基本工资」列归阶段 5 T01，不应以缺失列当响应式成功；保存原地刷新、末页删空退至有效页的真实写流程与长英文/三语全页面回归未做完整 Chrome 遍历，现有三语键已同步但英文长文可能仍有个别业务表头挤压（本轮 Chrome 英文仅核验标题切换）。

## 1. 范围与证据

- 从 Web 仓库根目录读取。Web 基线 `43b4fa5`，设计根 `D=../../Design/mini-erp-design`，原型根 `P=D/prototypes`，需求根 `R=D/docs/requirements`。以用户在 Chrome 打开的 **当前工作树** `P/index.html` 为准。设计 HEAD 为 `e4878e5`，单独检出该提交会漏掉本轮变更。不要重置或编辑设计仓库。
- 以 `P/app.js` 的 routes 为白名单，共 23 个业务入口（商品 3、销售 4、采购 2、财务 11、团队 3），另计欢迎页，客户版是报价下的独立展示状态。包含这些入口能打开的详情、新增、编辑、复制、弹层、空态和异常反馈。排除设计资料、历史 HTML、原型角色开关、演示设置、造数和开发工具。无对应设计的正式页面不立项，不删除其菜单、权限或能力。
- Chrome 已核对下表所有入口的可见文本、控件与结构。管理员核对全菜单和欢迎，另看 SKU 展开、新增商品首步、新建报价、已入账订单详情、已履约采购详情。销售核对已转单报价及详情、打开客户版、订单列表、新建与选品。代理核对绑定后的我的销售和订单空态。财务切换付款汇总至采购货款并查看收款审核空态。未提交业务变更。管理员未绑定代理与代理本人有名单是两种正常状态。
- 标为 **实** 的观察来自 Chrome，**码** 来自当前 Web 源码、类型或原型源码，**验** 是待同态复测的要求，不代表失败。商品档案另核对了测试站画面。尺寸来自设计规范、CSS 和实现声明，未做全页同尺寸截图差分。不得把记录数、姓名、日期、金额、角色授权或浏览器自己的边栏当视觉缺陷。
- 交互和视觉对照现行可达原型，业务边界对照 R 中同名现行需求与实际接口。原型没有表现的真实鉴权、快照、并发、异常处理、审计能力必须保留。碰到冲突，列出冲突点和负责人，先做无冲突部分，不按演示值硬编码。旧整改报告不能替代新复测。

设计中 9 个已修改原型文件的 SHA-256 前 12 位，均相对 P。复测前比对，发生漂移时以新工作树重核受影响行并记录差别。

| 文件 | 指纹 | 文件 | 指纹 |
|---|---|---|---|
| index.html | cc9ad9406d0b | sales-management/order/app.js | 231f26455861 |
| sales-management/order/problem-model.js | fde36b5011f9 | sales-management/order/problem-orders.js | c60195c4ffac |
| sales-management/order/styles.css | 9c2934fba2b9 | finance-management/closure/app.js | ca2ae1c66b41 |
| finance-management/closure/commissions.js | 87a0541f5eed | finance-management/closure/procurement.js | 8dfcca33090a |
| finance-management/closure/styles.css | d0ab66e825ea | | |

### 入口索引

原型列拼在 `P/index.html` 后。正式路由列可直接定位 `src/pages` 下同名目录，具体子页以 `config/routes.ts` 为准。标号与下文任务绑定，复用项只做一次。

| 任务 | 原型 | 正式路由 | 页面及本轮判断 |
|---|---|---|---|
| W01 | #welcome | /welcome | 欢迎，内容不同 |
| G01 | #product/catalog | /product-manager/product | 商品档案，分页和展开区 |
| G02 | #product/categories | /product-manager/product-category | 商品分类，主体接近，验证联动 |
| G03 | #product/units | /product-manager/product-unit | 计量单位，缺使用情况 |
| Q01–Q03 | #quotation/list | /sales-manager/quotation | 报价单列表、编辑、详情、客户版 |
| Q04 | #quotation/templates | /sales-manager/quotation-template | 报价模板，范围与修复 |
| O01–O03 | #order/list | /sales-manager/sales-order | 订单列表、建单、详情 |
| O04 | #order/problem-orders | /sales-manager/problem-order | 问题订单，统计与筛选 |
| P01 | #purchasing/purchases | /purchase-manager/purchase-order | 采购单及详情 |
| P02 | #purchasing/suppliers | /purchase-manager/supplier | 供应商，查询和快照 |
| F01 | #finance/reviews | /finance-manager/sales-order-payment | 收款审核，缺四卡 |
| F02 | #finance/accounts | /finance-manager/payment-account | 收款账户，查询时机 |
| F03 | #finance/cost-items | /finance-manager/cost-item | 成本项配置，筛选与来源 |
| F04 | #finance/company-accounts | /finance-manager/company-account | 公司账户，查询与资金边界 |
| F05 | #finance/ledger | /finance-manager/fund-transaction | 资金流水，筛选过多 |
| F06 | #finance/reimbursements | /finance-manager/reimbursement-order | 报销单，首屏与付款衔接 |
| F07 | #finance/payments | /finance-manager/payment-order | 付款管理，分类与说明 |
| F08 | #finance/sales-commissions | /finance-manager/sales-commission | 销售提成，汇总口径 |
| F09 | #finance/agent-commissions | /finance-manager/agent-commission | 代理佣金，汇总口径 |
| F10 | #finance/payroll | /finance-manager/sales-payroll | 销售薪资，生成区抢占首屏 |
| F11 | #finance/agent-payouts | /finance-manager/agent-payout | 代理发放，月度预览位置 |
| T01 | #team/salespeople | /team-manager/salesperson | 销售档案，工资列与权限 |
| T02 | #team/agents | /team-manager/agent | 代理档案，主体接近，验证返回 |
| T03 | #team/my-salespeople | /team-manager/my-salespeople | 我的销售，缺身份范围提示 |

## 2. 先后顺序与分工

| 阶段 | 任务和优先级 | 开始条件 | 本阶段交付门槛 |
|---|---|---|---|
| 0 基线 | B01、B02，最高 | 当前工作区 | 同态截图清单、接口能力清单、可复现数据。缺接口只阻塞对应字段 |
| 1 外壳 | W01–W03，高 | B01 | 欢迎、商品、订单、团队四个样板过浅深主题、侧栏、窄屏与草稿返回 |
| 2 商品与成交 | G01–G03、S01、Q01–Q04、O02，优先 S01/Q02 | W02，查询依赖 B02 | 从商品到报价、套模板、预览、转单和直接建单，两套币种均可验 |
| 3 订单和收款 | O01、O03、O04、F01–F03，高 | W03、O02，统计依赖 B02 | 列表到详情、审核、完结与入账、问题处理均能返回原上下文 |
| 4 采购与资金 | P01、P02、F04–F07，高 | W03、O03、O04 | 同一采购跨报销、付款、流水对得上，问题赔付不重复计损 |
| 5 团队和发放 | T01–T03、F08–F11，中，权限问题优先 | T 可在 W02 后执行，发放联验依赖 F07 | 当前绑定与历史归属、计提与发放、销售与代理数据均隔离 |
| 6 验收 | V01，必做 | 各任务提交证据 | 对照索引逐项签收。未具备同态证据的项目单列，不能整批标完成 |

**B01** 在同一 Chrome、同一语言、同一缩放和菜单开合状态下配对。以简体中文、1920 × 1080 CSS 视口、100% 为主，补 1366 × 768、800 × 900、390 × 844，分别检查浅色和深色。记录业务容器实际宽度。用等价的行数、长短名称、空字段、权限、状态和金额位数；对不上时另备脱敏本地用例，不改原型。先量顶栏、侧栏、标题、第一张卡、表头首行、末行与页脚，再查弹窗和焦点。

**B02** 按第 5 节逐项查已部署响应、Web 类型、只读接口定义，先确定可用数据。把证据和缺口交给实现者。视觉与接口可分开推进，未接通的控件不能验收通过。

## 3. 共享任务和验收标尺

依据 `D/DESIGN.md` §3、`D/docs/decisions/prototype-workspace.md`、`P/styles.css`、`P/_shared/styles/{tokens,page-header,breadcrumb,base,date-range}.css` 和对应脚本。以下为 CSS 像素，按含边框外框量。模块专用规则优先，标准页头按最新统一说明。

### W01 欢迎与外壳

- **实＋码** 测试站欢迎页为 `Welcome.tsx` 的 Hyperspeed 动效卡，缺工作区标题、介绍和导航。原型是标准页头、品牌介绍及商品、销售、财务、团队四个业务快捷入口。按 `P/index.html` 的 welcome-page 和 `P/styles.css` 还原，欢迎页四个落点依次为商品档案、报价单列表、收款审核、销售档案，按权限显示，卡片最大宽 1080、圆角 16、距上 30，快捷区两列间距 16，≤800 单列。不要复制演示数据声明、原型身份和资料链接。
- **实＋码** 正式页顶部是语言和用户，右侧浮动设置，内容底部有版权；原型顶部直接切换深浅色。检查 `src/app.tsx`、`config/defaultSettings.ts`、`config/erpTheme.ts`。现配浅色、非固定顶栏，目标固定通栏高 64，左右 28；侧栏展开 224、收起 64，行最小 44。保留真实语言、用户和现有设置能力，避免悬浮控件或页脚占用设计范围内的操作区。限定业务路由，避免全站覆盖。
- **验** 边缘圆箭头收起后点击图标弹出子菜单，Esc 归焦，当前模块高亮。≤800 用顶部触发覆盖菜单，背景不可交互，Tab 在菜单内循环，遮罩和 Esc 关闭、归焦。按原型排列已授权的五个业务组。财务顺序为公司账户、报销、付款、流水、两类提成、两类发放、审核、收款账户、成本项。若顺序来自服务端，记录配置依赖。主题默认跟随系统，按钮文字为切换目标，跨模块保留、刷新回系统，切换不丢草稿、筛选和弹窗。

### W02 标题、面包屑与主题

- **实＋码** 商品实屏为斜线分隔，模块可点。共享 `src/components/WorkspacePage/index.style.ts` 用上下 19、说明 12、间距 4。目标从上到下为 22 + 面包屑 20 + 间距 16 + 标题 38 + 间距 5 + 说明 20 + 下边距 18 + 分隔 1 = 140。左右 36，标题 29，说明 13，操作按钮贴文案底边。≤800 左右 16、标题 26/34，折行自然增高。商品新增步骤条另加间距 16，商品详情只保留紧凑导航，客户版不套页头。检查团队和商品局部覆盖，避免叠加。
- 沿用 `WorkspacePage/index.tsx` 的 breadcrumb 接口和现有页面导航。列表两级、子页三级，细右箭头，间距 8，当前项 600 字重且不可点击，用 aria-current 标识。没有业务落地页的模块只显示文字。可返回父级热区至少 36，键盘焦点 2、偏移 3。核对 `useUnsavedChanges`、`useDirtyClose`，从面包屑、菜单、后退、关闭尝试离开脏表单，取消后地址、选项、输入及焦点保留，确认才退出。
- 浅／深主题逐项取 tokens.css。背景 #f5f7fb／#101827，面板 #fff／#172133，次面 #f7f9fd／#1b293d，正文 #14243d／#ebf2fd，辅文 #53647b／#a8b8cf，边框 #dee6f0／#314057，链接 #2057c9／#a6c4ff。现有浅色已覆盖多项，先测后补。区分品牌绿、操作蓝和主按钮背景。检查下拉、日期、预览及弹层挂载区，状态同时有文字。

### W03 列表、表单与反馈

- 业务内容上 22、下 28、左右 36，分区间距 16。面板边框 1、圆角 12，标题 19，正文 14，表格和字段 13，表头辅助 12。常规控件高 36、圆角 8，标签间距 5。金额用等宽数字，列表金额右对齐，报价编辑与订单成交单价见专项。
- **实** 订单、采购多处只有占位符并带 ProTable 默认收起链接；收款审核和资金查询的标签密度也不一致。按 `P/sales-management/order/styles.css` 的 od-stats、od-filters 还原对应页面。四卡等宽间距 16、内边距 18×22、数值 25/600、上下 5、下有口径说明。筛选区 20×22，间距 16，标签 12，底边对齐，查询在重置前。≤800 双列卡间距 10、内边距 14、数字 20，筛选内边距 16、首项独行。商品和报价保留各自紧凑筛选。
- 复用现有 `Panel`、`GridTable`、`Paginator`、`QueryStatus` 和 ProTable。分清即时筛选与提交查询，提交型修改条件不先刷新，查询回第一页，重置解除条件，保存原地刷新，末页删空退至有效页。日期区间核对起止当天、单边、清空与非法范围。长表仅局部滚动，弹窗标题和底栏常驻，错误靠近字段，可键盘关闭并归焦。区分加载、无数据、无匹配、无权、请求失败和重试。禁止拿当前页行数充当全量统计。

## 4. 模块任务

下文文件名均在索引对应页面目录内，省略入口的 `index.tsx`。涉及兄弟模块时从 `src/pages` 起写。每条按“现状 → 目标 → 验收”执行。只标验的条目先复现再改，已符合则附证据关闭。

### 阶段 2A · 商品 V8

对照 `P/product-management/product/{app.js,styles.css}`、`R/product-management/{product-ui-spec,product-catalog}.md`，代码另见 `product-manager/index.style.ts`。

**G01 商品档案、向导、详情和库存**

- **实＋码** 状态计数、关键词、分类、清除、图片和展开都已有。测试站总数、箭头、页码、容量集中在左，原型 pd-pagination 左侧报总数与区间，右侧依次为每页数量、上一页、当前页 / 总页、下一页。保留 6/10/20、默认 6。状态行与筛选分层，搜索最大 335，展开列 45、按钮 32，主图 42 圆角 8、子图 32 圆角 6。展开后对齐图片、货号、规格、采购与售价两行、库存精度和状态。按权限右排编辑、库存、图片、启停、删除，核查 `SkuTable.tsx` 额外筛选是否挤占首屏。原型「单据选品演示」只作选品行为参考。
- **验** 先按分类筛到子类，展开再收起，切状态、翻页、改容量、清空。详情紧凑返回，图片和资料同卡，图片区 min(37%,410px)、间距 24、正方主图 168–232。分别打开商品图片、SKU 图和无图行。拖动与键盘换序一致，删主图首张补位，SKU 回退图不能保存为自有图。
- **码＋验** `create/index.tsx`、`CombinationPicker.tsx`、`SkuDraftRows.tsx`、`BatchFillModal.tsx`、`StockModal.tsx`。保留资料与图片 → 设置规格 → 填写 SKU。首步 1.4∶1、间距 14，步骤圆标 24。组合每页 12、调整窗 850，勾选跨页保留，返回调整不丢已保留行。摘要最小 56，展开字段与图片区 2.35∶1。批填窗 1240，表单与预览等宽，预览每页 10。测分组填充只改命中行、重复组合定位、采购售价币种独立、零价、不同精度、一次保存。库存单独读最新版本，冲突重读后再确认。

**G02 商品分类** · **实＋码，主体接近**。当前已有分类树、资料、编辑和查看分类商品。保护 1∶1.65 双栏、间距 15、每级缩进 13。验展开三层、当前项高亮、父节点含下级计数、末级不再新增、关联商品删除受限。点查看分类商品后核对目标列表分类和记录，返回核对节点。新增和编辑检查父级、编码、排序、备注、取消及错误保留。

**G03 计量单位** · **实＋码**。现为单位名称、单位编码、排序、操作。原型第二列为“编码”，排序后有“使用情况”，显示 N 条 SKU · M 个规格。补列并对齐行操作，见 D1。用无引用、只被规格引用、两者都引用三类验证。名称或编码搜索、固定编码、删除二次确认与服务端拒绝均要保留。数量精度归 SKU，不在单位上增加。

### 阶段 2B · 选品、报价 V14 和直接建单

对照 `P/_shared/{scripts/product-selection.js,styles/product-selection.css}`、`P/sales-management/quotation/`、`R/sales-management/{quotation-ui-spec,quotation-templates,customer-quotation,order-creation}.md`。两种选品先对齐表现，再分别验证业务条件。

**S01 选品弹窗，最高优先**

| 对照点 | 现状 | 目标和通过条件 |
|---|---|---|
| 订单 | 实＋码，`sales-manager/sales-order/SkuPicker.tsx` 宽 1200，分类可用，名称和 SKU 明确 disabled | 分类、名称、SKU 三个独立条件，名称只查名称，SKU 只查编码，同时填写取交集，去首尾空白、忽略大小写。依赖 D2 |
| 报价、模板 | 码，`sales-manager/shared/SkuPicker.tsx` 宽 850，关键词、分类、规格、币种，和订单不同 | 使用同一三条件外观，移除选品表面的规格、型号和额外币种筛选。保留接口原有币种约束与模板范围，模板选择器 `TemplateChooser` 仍宽 850 |
| 外框 | 码，两处宽度不同 | 桌面宽 1200、高最多 800，视口宽减 32、高减 48，圆角 14，头 18×22、正文 22（窄屏 16）、底 16×22。标题、筛选和操作可达，结果区内部滚动 |
| 表体 | 码，订单已含 40 表头、76 行高 | 复选或单选、48 图、商品名称、SKU、分类、规格、参考价与库存。最小表宽 1060，正文 13/20、辅助 12/18。长内容能查看全文，参考价与币种同行，下一行库存、精度和单位 |

**验** 造两条名称和编码交叉命中的样例。勾选 A → 换筛选及翻页勾 B → 返回仍勾 A → 一次加入两行，取消不写入。替换为单选。报价首条锁币，混币禁选，同一 SKU 分次添加可有不同优惠。直接建单允许缺价或异币加入，需补价，不能自动换汇或补零。切换范围、取消、错误重试均不串选。必要时只复用表格和筛选视图，分开保留查询、权限和选中规则。

**Q01 列表、详情与复制**

- **实** 正式菜单、面包屑、标题叫“报价管理”，原型为“报价单列表”。同步 `src/locales/*/{menu,quotation}.ts` 相关键，保持原 URL。当前管理员空态、销售两种币种的已转单列表都合理。空态区分首次创建与无匹配。对齐标题与单号两行、报价日期范围和转单状态、右对齐总价下方币种、桌面连续操作。表头约 39，标准双行约 63，默认每页 10。
- **实＋码** 报价日期由两个 DatePicker 加“至”组成。改为同一外框的起止区间，桌面双月、窄屏单月。选完即筛，合法单边输入仍生效。倒序提示并保持已生效条件，Esc 或点外部撤回未完成选择，清空立即解除日期。不要改变编辑页的单日期。
- **验** 同一销售查看未转单与已转单。前者按权限有详情、修改、生成新报价、转为订单、删除；后者保留详情和生成新报价。复制先选保留或清空客户资料，取消停在原页。详情查看客户版后返回原单。删除失败不退出。详情商品表最小 1128，序号/单价/数量/优惠/金额列宽 52/112/124/260/224，商品与备注平分余宽。保留详情右对齐。

**Q02 编辑器** · **码，明确结构差异**。`QuotationEditor.tsx` 调用 `sales-manager/shared/ui.tsx` 的 QuotationLineTable edit，最小宽 1224，八列含独立备注，价格、金额、操作右对齐。共享 WorkspacePage.columns 当前右栏 320。只调整报价编辑和详情使用的布局，不把新样式套给所有 GridTable 或模板。

1. 左侧报价信息、客户资料、商品明细，右栏宽 400、间隔 16，汇总下方整单备注。业务区 ≤1080 转单栏，客户信息四列、≤880 两列、≤400 单列。总额 24，符号 85% 对齐基线。检查截图、保存、取消始终可达。
2. 编辑行和表头使用同一网格，序号、商品信息、单价、数量、优惠、金额、操作依次 2/35/5/13/30/10/5%，无列缝，统一左对齐。图片宽 96 跨两行。第二行规格止于商品列，备注标签占单价列，输入左对齐数量、右止优惠列。单价只显示符号金额，编码放公共表头，成交额下有优惠才显示原价。操作 32 方，容纳不足换行。
3. **验** 按商品项容器宽度测 1101/1100/520。≤1100 隐藏表头、还原逐项标签，图 64，备注独行；≤520 规格独行，优惠金额上下排。长货号、长价格、中文地址、多行备注及校验提示不互盖。新建、修改、复制、套用均测数量精度、行与整单优惠、刷新冲突前后对比、失败留稿，成功才取号。

**Q03 客户版** · **码，已有独立布局**。对照 `P/sales-management/quotation/customer-preview.html`，检查 `QuotationPaper.tsx` 和同名 CSS Module。现有 1120 上限与 6/30/11/9/10/14/20% 七列相符。保持深蓝白暖金，不随工作区变暗。验预览与历史入口，空客户字段收起、图片失败文字补位、规格两项一行、备注超过两行才展开，截图模式展示全文并移走正文内部操作。测 679 商品卡、599 客户两列且地址独占、430 识别区上下排。逐行和总额与编辑一致，无采购价、利润或内部备注。未完成全长截图同态复测。

**Q04 模板** · **实＋码，已有个人/公共和替换弹层**。核对 `quotation-template/TemplateEditor.tsx`、`shared/TemplateChooser.tsx` 与 `QuotationEditor.tsx`。页签在筛选上方，顶部 12、左右 16、间距 4、最小高 34、圆角 7。详情返回原范围，跨范围不得带入上次选中行。异常数与可用性同列，异常禁套用，维护者可修复、替换或移除。验空白草稿初始化包含模板整单备注；已有草稿选模板后关闭选择器，显示 520 独立确认，取消保留原稿，确认只替换标题、行及两级优惠，保留时间、客户与原整单备注。原型同 SKU 两行样例应合计 CNY 193.80，测试站按同输入复算。另存模板不消耗报价号。

**O02 新建订单** · **实＋码**。`sales-order/create/index.tsx` 在提示后额外使用独立归属面板和两列字段。原型在草稿提示下以紧凑信息带展示销售、实际创建账号、下单代理、比例预览、来源，再显示客户与收货、订单商品、付款与开票。按权限和真实预览数据填入，保留上下两组取消与创建、报价锁定及提交结果未知时的保护。

- `create/GoodsEditor.tsx` 与 `sales-order/style.ts` 当前列隙 12、末列 64、中宽图 120。目标最大宽 1760，列模板 `120px minmax(190px,1.15fr) minmax(230px,1.35fr) 132px minmax(180px,1fr) minmax(120px,.7fr) 56px`，列隙 16、行隙 8，备注从名称至单价。容器 ≥1240 共用表头，≤1239 逐项标签、图 96，≤520 两列、图 72。
- **验** 系统行和手工行混排。已有清价归焦逻辑，保留 ¥ 或 NT$ 前缀、空价显示 — 且阻止保存、零价可用。换规格保留数量备注，人工改价覆盖要确认；删除首行币种不变，切币确认后逐项核价。开票选择与税率或直接税额拼接成同一 36 高控件，窄屏仍相接。报价转入只读商品、数量、价格、优惠、币种，不露替换移除清空。转单失败报价仍可用，成功后锁定。

### 阶段 3 · 订单、问题单与收款

对照 `P/sales-management/order/{app.js,problem-orders.js,styles.css}`、`P/finance-management/closure/{app.js,styles.css}`，以及 `R/sales-management/{order-management-plan,problem-order-management-plan}.md`、`R/finance-management/{receipt-review,receipt-accounts,order-costs,order-posting}.md`。

**O01 订单列表**

- **实＋码** 管理员、销售、代理均从标题直接进入筛选，缺四卡。按当前身份可见总范围展示全部订单（注明已取消）、收款中 / 待完结、已完结·待入账、已完结·已入账。不要混计失败与已入账。现有九列中订单状态和入账状态分开，已入账行展开利润和时间。目标八列为订单号/来源、客户、销售员/代理、总售价/税金、生效收款/含税应收、状态/入账、创建时间、操作。收款条区分生效与待审，状态用文字加标签，完整利润依据留在有权限的详情。
- **实** 现有按具体代理搜索，缺“已关联代理/无代理”和入账状态。按订单号、客户名称、订单状态、入账状态、币种、销售员、所属代理、付款方式、创建时间、查询、重置排序。入账含待入账、失败待重试、已入账，依赖 D3。已有特定代理定位能力保留在现有深链或次级查询。核对 `ProfileFilter.tsx`、`src/models` 中订单条件的作用域。
- **实** 销售可见报价转单与新建；管理员不显示，代理空态却提示从报价创建。原型无建单能力时给原因。按真实权限提供只读范围说明，不能向代理推荐建单或请求建单接口。有菜单权限但未绑定时提示绑定，筛选无结果时提供重置。
- **码** `SalesOrderActions.tsx` 有更多菜单，审核路径仍打开分页收款列表再选一笔。目标按待审笔数分流，1 笔直接打开最新版核对窗，多笔显示笔数并进该订单收款区，0 笔隐藏。按待审记录查，不能从待审金额或混合状态的当前页推算笔数。超过三项只露详情、阶段主操作和更多。测焦点返回、操作成功保留页码和筛选、失败重试不重复提交。

**O03 订单详情和结算**

- **实＋码** `detail/index.tsx` 使用实心选中按钮，采购面板嵌入成本和完结区，问题单与历史各占一级。原型主分区为商品与客户、收款记录（数量）、订单成本、关联采购、完结与入账。改成间距 24、上下 12、选中下划线 2 的横向导航，窄屏内部滚动。独立呈现 `SalesOrderPurchasePanel`；问题单摘要随完结区呈现，保留原问题与历史可达性和旧 tab 深链。按权限裁剪。收款数未加载不能误示为 0。
- **实** 已入账详情实屏摘要是总售价、应收、生效、超收，0 差额仍见“超收金额”。按原型区分正差、零差、未收和已取消。摘要下展示冻结归属、实际创建、来源、付款、订单状态和可改边界，商品表拆出 48 图、来源/商品、规格快照、单价、数量、成交额、备注。实际观察为商品信息、来源、数量、成交单价、小计、行备注。不得覆盖历史快照。
- **验** `SalesOrderCompletionModal`、`SalesOrderCompletionPreview`、`SalesOrderRevisionModal`、`SalesOrderPostingModal` 与详情共用结果。未收齐、有待审、有关联采购未完成付款/验收/核票或有差异时明确阻断原因。无采购不强制创建。完结仅显示预览，待入账可按授权修订、手动入账或重试，展示满 10 个自然日自动入账说明。已入账锁定结果，能回查版本、执行记录、来源流水与计算。取消后收款作废但留痕，不再允许迟到的审核生效。

**O04 问题订单**

- **实＋码** `problem-order/index.tsx` 重复展示“本次新增计损”。按原型四卡重排为全部问题单（处理中/草稿）、确认人民币损失（有效新增计损）、确认赔付总额（有效已付）、剩余待付（待处理例外）。保留按原币分组溯源，避免再加总。查询由单号、原单、客户、销售分列改为问题单号/标题、原订单号、客户/销售员、处理状态、赔付状态、发现日期。表内恢复独立销售员和赔付状态，分开处理/财务确认、赔付进度、例外责任。见 D4。
- **码** 正式 create/edit 为独立页，原型 `problem-form` 是保留背景的三卡弹窗。复用 `ProblemForm.tsx`，列表打开使用 920 宽弹层，保留原直达路由兼容。核对 `modals/FinanceConfirmModal` 已为 920，`ArrangeCompensationModal` 当前 820，原型 problem-pay 为 920。关联原单二次窗 `ProblemOrderPickerModal` 已为 1040。关闭二次窗应回到原表单，Esc 逐层退回。
- **验** 选原单允许当前权限内全部状态，展示已关联问题数，区别于采购。确认后锁原单，原币、CNY 损失、赔付独立，默认公司承担。分别验草稿、补充、财务确认、重新确认、安排赔付、部分已付、关闭、作废。赔付回写 F07，损失只计一次；例外扣成只记录责任，不改已入账提成。

**F01 收款审核** · **实＋码** 管理员和财务默认为待审空列表，四张卡缺失。按待审核、已通过、已驳回、已作废展示，空页仍显示全范围计数。订单号、客户名称、录入人各自独立匹配，查询后生效，重置恢复待审。表为订单/客户、分类、原币金额、账户、销售录入人、审核状态、操作。核对 `sales-order-payment/index.tsx`、`Voucher.tsx` 和 O01 共用的核对交互。验销售改未审记录后旧版不能通过，审核前看最新账户快照与凭证，凭证加载失败给重试；驳回留原因、取消只读、财务直接录入与销售待审有明确差别。通过只更新订单进度，不增加公司余额。

**F02 收款账户** · **实＋码** 当前标题、账号、户名、状态变更即时查询，仅有重置，规则说明在筛选后。目标先放用途提示，再放四个标签和查询/重置，输入未提交时列表不跳。检查 `payment-account/index.tsx`。验账号与银行代码前导零、编辑取消、启停确认，停用退出新建候选，历史账户快照不变，不能出现余额和流水。

**F03 成本项配置** · **实＋码** 当前名称、来源、状态即时查询，来源单列。原型名称/说明、状态、查询、重置，表为名称、说明、状态、操作。将系统来源说明放在名称或说明中，保留真实只读限制，禁用项说明原因。核对 `cost-item/index.tsx` 和订单人工成本选择器，说明匹配见 D4。验人工 CNY 项启停联动；系统采购成本不可修改、停用或再次手填。

### 阶段 4 · 采购和资金

对照 `P/finance-management/closure/{procurement.js,app.js,styles.css}`、`R/purchasing-management/{purchase-ui-spec,suppliers}.md`、`R/finance-management/{finance-ui-spec,company-accounts,funds-ledger,purchase-reimbursements,payments,problem-compensation}.md`。以下弹层按实际 data-kind 对应，不把宽度设成全局值。

**P01 采购单**

- **实＋码** 四项计数已有，缺每项解释。四个输入仅占位，按钮为重置筛选、查询、收起。恢复四卡副文案、采购单号、第三方采购单号、订单编号、供应商显式标签，查询在前。保持审批和履约区分。验第三方编号独立保存、最多 128、失败保留、返回原行。详情＋阶段主操作＋更多按权限，已发生业务等禁止取消时展示原因。
- **码** `PurchaseOrderFormModal` 当前 1140，目标宽 min(1280,视口宽−48)、最高 min(900,视口高−40)。灰底三白卡，变更加说明卡。保留现有基本信息三/二/一列、只读采购人。关联单二次窗 `OrderPickerModal` 当前 980，目标 1040×最高 760，支持关键字、归属销售、状态、币种、分页单选与双击。只列范围内未完结且未取消单；可不关联，变更态不换绑。原单取消需明确解除并保留历史。
- **验** 明细无图单行，金额前缀、清价、分级精度、行小计、底栏实时拆分；测不垫付、部分、全垫及订金尾款。详情实测已有四金额与付款、收货、发票三进度。保留“已付清、验收通过、待补票”共存。直付大于零展示阶段条件和付款链接。验收与核票并排，下游单据与时间线并排。现用 lg 双列的区块检查 1024–1100，目标 ≤1100 单列。见 `detail/PurchaseFulfillmentPanels.tsx`、`detail/index.tsx`。

**P02 供应商** · **实＋码** 正式按供应商、联系人查询，原型用通用业务单号/名称、往来对象/人员标签。按原型排列和按钮顺序，字段语义以供应商真实可查范围为准，不能承诺不可用的单号查询。将停用提示放在对应操作处，不能照搬演示授权说明。`SupplierFormModal.tsx` 主窗 640、同步确认 780，核对原型通用财务窗 880、fn-supplier-sync 820。验新增必填收款资料，变更时展示受影响单号、阶段、锁定金额、当前状态和资料，取消不改，确认只作用于允许同步的未付记录。已付快照不变，停用不阻断历史履约。

**F04 公司账户** · **实** 四步导引与四卡已在，原型按账户名称/账号合并搜索，现拆两框，另有户名、银行、用途、状态、启账状态。原型第二个条件为往来对象/人员，匹配户名。将额外精确条件留在次级查询，首屏按账户名称/银行、账号/户名、期初余额、账面余额、启账/状态、操作六列核对。对齐导引、四卡、提示、筛选、列表顺序。原型第二步旧提示可能把完结与到账混在一起，保留正式“独立入账才增加余额”。核对 `company-account/index.tsx`、`detail.tsx`、`OpeningModals`、`AccountReconciliationPanel`。验未启账、确认期初与截止时点、调整原因、账面和银行差异、历次核对、定位本户流水，期初不作收入。无余额权限不显示金额。

**F05 资金流水** · **实＋码** 当前统一关键词后又有流水编号、来源业务单号和关联订单号。原型首行只保留业务单号/名称、往来对象/人员、公司账户、类型，下接实际发生和系统入账两个日期范围。检查 `FundLedgerList.tsx`、`ledgerQuery.ts`，次级精确条件和外部来源定位不能失效。四卡随相同筛选，按流水/类型、公司账户、收入、支出、适用时入账后余额、两种时间、来源/对象、操作排布。详情/真实退回现宽 960/680，原型 ledger/refund 均为 860、最高 880，窄屏留边。验补凭证、更正、冲正、真实退回的入口条件各自独立，返回仍有原筛选和来源链，统计不因翻页变化，不能加入历史迁移页签。

**F06 报销单** · **实** 菜单“报销单”，标题“采购报销单”，原型统一“报销单”。四卡补来源和回写说明，核对提示置于卡后，筛选为采购/单据编号、垫付员工、单据状态。保留无手工新建。验采购审批且实际垫付后生成，无需等验收或发票；核对驳回、补正回原节点、通过生成员工付款。详情与列表操作按阶段裁剪，已付不可再次执行。`ReimbursementOrderReviewModal`、`ReimbursementOrderSupplementModal` 与 F07 共用同一付款结果，员工只能看到本人范围。

**F07 付款管理**

- **实＋码** 六个分类及顺序已相符。双方均有选中下划线。正式 Tabs 位于白色面板内部，原型是卡片下方独立导航 → 分组说明 → 筛选和列表面板。保留换行，目标列间距 24、图文间距 6、上下内边距 12，选中线 2。正式使用蓝 Badge，卡片缺口径说明。对齐 `payment-order/index.tsx`、`components/PaymentOrderSummary.tsx` 与原型 fn-tab-badge，徽标最小宽和高 18、文字 11、非选中灰底边框、选中蓝色。每组切换同步筛选、表头、阶段说明和待办。汇总默认、员工报销、采购货款、订单赔付、员工薪资、代理佣金依次可用。
- **保留既有行为** 实测可执行为 0，双方都在 0 时隐藏徽标，保留。验证非零时汇总按可执行单、采购按剩余大于零的应付记录（核对 openCount），其他按各类可执行记录，显示待处理笔数的无障碍名称。不能把各组数字直接相加当汇总。切采购货款后为应付/核销表，分清已安排和已执行。
- **码＋验** `detail/index.tsx` 和 `payable-detail/index.tsx` 已有金额卡和主要分区。逐项对照付款详情的三金额、状态横幅、锁定资料、实际执行、并排核销和留痕。供应商应付详情为四金额、可付/阻断提示、采购快照、员工垫付与直付拆分条、关联付款及核销。验同一应付只有一笔可执行时直达支付，多笔用 `SelectSupplierPaymentModal` 单选付款阶段，不合并订金尾款或混入报销。
- **码＋验** `ExecutePaymentModal.tsx` 宽 760，原型 finance-procurement-execute 为 900、最高 940，视口宽减 40、高减 36。核对付款来源、收款快照、可付余额、公司账户、实际时间、凭证、底部确认。报销、供应商、赔付可按剩余分笔，工资佣金仅复核后整单付。结果未知先核对，禁止二次支付。完成后同步更新相关来源、余额、流水和各组计数，返回原分组。已有 `UnknownResolveModal` 及待核对保护不得丢失。

### 阶段 5 · 团队与人员发放

对照 `P/team-management/people/{app.js,styles.css}`、`R/team-management/salesperson-agent-ui-spec.md`、`P/finance-management/closure/commissions.js`、`R/finance-management/{commissions,monthly-payouts}.md`。团队共用 `team-manager/{Profiles,PeopleTable,ProfileDetail,ProfileEditor,ProfilePicker,ChangeHistory}.tsx`，发放共用 `finance-manager/{commissions,payouts}`。

**T01 销售档案** · **实＋码** 现有姓名电话、状态、代理、关联账号筛选及三项比例，列表从自身提成直接到所属代理。原型两者之间显示基本工资（CNY）。`Team` 类型已有 baseSalary，详情和编辑已分 salaryRead 与 salaryWrite，列表只在获读权限且接口按权限返回时补列。无权时列、历史值和提交载荷都不能泄露或覆盖工资。只有写权限时按接口允许范围操作。未配置与 0 要区分，金额最多两位；显式 0% 合法，空比例不补 0。已生成工资和旧订单快照不随配置变更。

**T02 代理档案** · **实＋码，保护已有布局**。代理列表五列和查询接近，比较表头内边距 12×16、行 17×16，姓名/档案 ID 两行，比例等宽右对齐。验查询与 Enter、重置、关联数量含停用、按权限查看名单。由名单进销售详情/编辑，菜单高亮转销售，面包屑归销售，另有返回原代理，返回保留筛选页码。管理详情及编辑不增加独立菜单，刷新回列表。代理无统一分成，不从代理页增删绑定。编辑区最大 1120，双列分组、分配浅蓝区域、底部保存始终可达，确认/选择弹层 520。详情字段桌面四列、≤1100 两列、≤800 一列。测解绑清理、取消恢复、停用代理不可挂新关系、变化记录展示前后值。

**T03 我的销售** · **实** 代理绑定后四列只读，顺序与原型一致；正式缺筛选前“当前代理、档案 ID、当前绑定含停用”说明。补范围提示，身份数据见 D6。保持姓名/档案 ID、状态、公司利润分配、销售员提成分配；无账号、电话、工资、备注、历史、管理跳转和代理切换。分别验证未绑定、已绑定无人、无匹配、加载失败和正常名单。改绑后名单随当前关系，订单按建单冻结归属，不用名单推导可见订单。

**F08 销售提成** · **实＋码** 首屏为笔数、利润、基数、原始 S、A1、净额六项，原型关注发放进度。`commissions/CommissionList.tsx` 改为合计、已随工资发放、待随工资发放、待处理例外扣成四卡，增加“销售薪资”快捷入口与完结月到计划发放日说明。保留六位计算依据至详情。验完结月、计划发放月与实际入账日期不混淆，从行回查关联工资单，不从计提页生成或支付。

**F09 代理佣金** · **实＋码** 当前笔数、A1、A2、合计，原型为合计、已发、待发、历史追回余额。补“代理发放”入口，逐单仍可查 A1/A2，零数据不能与无权限混同。与 F08 共用 `CommissionDetailModal.tsx`，现宽 900、原型 920。按人员与状态摘要、完结/实际入账/计划发放时间、计算步骤、原计提及历史、关联例外和发放单组织。两页统一校对业务单号/名称、人员、两个月份和发放状态。保留原有精细条件的访问。四卡统计均见 D5。

**F10 销售薪资** · **实** 月度生成结果、缺失人员大表前置，档案状态出现原始枚举 ENABLED。原型上方为“查看销售提成”、发放说明和查询。把常态查询置前，生成结果靠近相应月份，异常原因可展开，枚举三语显示；保留自动任务结果和重试。验销售本人只读、财务全量按权限，正常月无普通新建；次月 15 日发放，上月未入账阻断、缺基本工资明确提示、任务失败只补缺失且跳过已有。复核查看基本工资快照、提成来源和回执。历史单不提供重建。

**F11 代理发放** · **实** 常驻月度预览和列表各有月份输入，原型页头是“生成月度佣金结算”“查看代理佣金”。将预览收进生成流程，默认先查列表，预览月份与当前查询有明确继承，取消不改原筛选。校对 `payouts/{GenerateModal,PayoutDetail,PayoutActionModal,SupplementModal}.tsx`。验代理独立月结、不含基本工资、重复生成防护、无来源、未入账阻断、复核后 F07 整单发放、实际退回后回查。已支付不普通撤销。

## 5. 接口与权限依赖

下表是走查时判断，部署版本以实际响应为准。Web 在 `src/services/{product,sales,purchase,finance,team}` 处理请求与类型。必要时只读查对应 Java 控制器、查询对象和统计返回，另列接口需求，不改 Java。缺失值用明确不可用状态，不能补 0、遍历全库、只过滤当前页或去掉权限条件来实现视觉一致。

| 依赖 | 证据及需确认的契约 | 可先做 / 不可提前签收 |
|---|---|---|
| D1 单位引用 | `product/typings.d.ts` 的 Unit 只有 id、code、name、sortOrder。查 `unit.ts` 返回是否已有 SKU 与规格引用数，无则需列表批量提供 | G03 可做列布局和失败展示，真实计数及删除反馈待联调 |
| D2 独立选品 | `sales/typings.d.ts` 的 OrderSkuQuery 无名称、编码；SkuQuery 继承 keyword。只读核对 ProductQueryVO 为通用 keyword，ProductQuotationQueryVO 增 skuId 和参考币种。通用匹配无法保证单字段命中 | S01 可统一弹窗和选中反馈。订单、报价、个人及公共模板都要验证独立查询、组合、分页 total、权限。不可只解除 disabled |
| D3 订单及收款 | OrderQuery 无入账条件和有无代理，agentId 不等于关联状态。订单记录有 postingStatus 与失败标记，不能据本页推全量。核实列表是否真正处理对应谓词、全范围分组、待审计数及单笔定位。SalesOrderPaymentQuery 已有 status 与分页 total | O01/O03/F01 先改布局和审核分流。若既有按状态查询的 total 与设计口径等价可复用，特别校验取消与失效；不等价需授权聚合 |
| D4 搜索与损失 | ProblemQuery 分列且无标题通用词，ProblemStat 有总数、分状态和损失赔付金额，未见待处理例外笔数。CostItemQuery 当前按 name；公司账户合并搜索及流水统一词需检查跨页或匹配 | O04 先消除重复，F03/F04/F05 先调顺序。合并框要验证 OR 语义，不能同时填两个 AND 条件 |
| D5 提成发放 | 只读核对 SalesCommissionStatVO、AgentCommissionStatVO 为笔数与计算构成，未见按已发/待发、待处理例外、追回余额的完整汇总 | F08/F09 先调入口、详情。按同一授权范围确认部分历史、退回与零应发口径，不能把未取得的历史余额写成零 |
| D6 团队身份 | 检查 `team/agent.ts`、`team/typings.d.ts` 与当前身份信息。我的销售行只有销售身份、状态及比例，不能从首行猜代理；列表可选工资字段需核实授权响应 | T03 先加范围说明；无可靠身份时不展示假名称或账号替代档案。T01 无权时保持隐藏 |

**当前原型与正式能力的取舍**。静态演示日期、统计数字、身份切换和异常注入只用于复现。正式入口原有公开地址和深链保持可用。原型演示分页条数不全局覆盖正式分页默认值。供应商必填、完结后独立入账、工资失败补生成与人员信息可见性以现行需求和权限为约束。将有意保留的差异单列给验收人，不能称为完全一致。

## 6. V01 验收与智能体交接

### 复测最小路径

| 用例 | 复测角色及路径 | 关键判定 |
|---|---|---|
| V-A | 管理员，欢迎 → 商品 → 分类 → 新增 → 切主题 → 尝试去报价 → 取消离开 | 页头、留白和分栏对照正确，主题切换不丢输入，取消保留地址、步骤和内容 |
| V-B | 销售，报价 → 选品 → 套模板 → 预览/截图 → 复制 → 转单 | 独立搜索和跨页勾选、两级优惠、同 SKU 多行、保留客户选择、状态锁定、客户版不暴露内部信息 |
| V-C | 销售，直接建单 → 异币缺价 → 清空/补价 → 开票 → 录入收款；财务从订单行和审核页分别核对 | 金额、精度、单笔和多笔分流、旧版本拦截、通过只生效一次，确认前后公司余额不因收款改变 |
| V-D | 采购权限账号与财务，独立采购和关联采购各一单 → 审批 → 报销/供应商付款 → 验收与核票 → 流水 | 三项进度独立，合计与拆分一致，列表不跳页，实付净额、凭证和来源可追溯 |
| V-E | 财务，完结预览 → 修订 → 入账失败重试/成功 → 问题单 → 安排赔付 → 部分支付 | 待入账与已入账视觉区分，冻结结果不改写，损失与赔付不双计，账户、流水、问题单一致 |
| V-F | 管理员、代理，代理名单 → 销售详情 → 返回 → 代理本人我的销售及历史订单 | 跨页归属准确、授权字段隔离、历史订单与现在绑定分开，无权操作不可调用 |
| V-G | 财务和销售本人，提成/佣金 → 发放单 → 复核 → 付款 → 回执 | 正常月、失败补缺、跨年、零应发、无权限、结果未知和退回均有可理解的独立反馈 |

上述涉及写入的路径用于后续隔离测试数据或本地 fixtures。本轮只完成第 1 节所列只读走查，未执行付款、入账等提交。不要在共享原始业务记录上制造不可逆状态。

### 交付和通过标准

1. 对每个入口至少保存同视口、同主题、同角色、同业务状态的原型与实现截图，交互差异另附前后帧。重点表单加有数据、错误、焦点、禁用、冲突和取消帧。记录实测宽高、滚动范围、按钮位置和事件结果。对动态文字只遮罩内容，不能遮掉字段、金额对齐、换行和溢出。证据留本地忽略目录，先脱敏。
2. 精确尺寸用设计标注验，约值按同字体同内容比较。逐组检查层级、对齐、色值、边界、图标、字号、间距、列顺序、选中、遮罩、悬停、键盘和返回。整页无非预期横滚，弹窗底部可达。任何未解释的差异、缺少同态数据或接口阻塞均不标通过。
3. 实施时遵守根 `AGENTS.md`。只改 Web，不编辑设计、Java、生成目录。不引入独立外壳或演示接口。编写 antd 前执行 `npx antd info <Component> --format json`。优先复用项目组件和 hooks；服务沿用 httpClient、命名空间、Common.Page。文案同步 zh-CN、zh-TW、en-US，核对 menu、productCatalog、productCategory、productUnit、quotation、order、problem、purchase、finance、team 系列，长英文不裁切。
4. 逻辑变更先用小测试复现。按项目命名 *.test.ts(x) 或 tests/ 下 *.e2e.ts，新增测试、fixtures 与报告用 `git check-ignore -v` 确认仅在本地。跑对应测试，提交前通过 `npm run lint` 和 `npx antd lint ./src`。分开记录既有错误、当前引入错误和未跑项。
5. 跨工具每个任务只留一名写入者。W 负责共享布局，S01 负责选品公共表现，O01/F01 共用审核入口由同一人协调，F07 管付款执行，T 与 F 分开改各自目录。同批不要并发修改相同组件、路由和语言文件。无需为切换工具重新生成计划。

### 可复制给任一智能体

```text
在 mini-erp-web 读取 AGENTS.md 和 docs/roadmap/erp-ui-prototype-parity-plan.md。
只领取 <任务 ID>。按入口索引定位正式页和当前设计工作树，先复现差异并记录证据。
核对依赖、所有调用点、权限和三语。已符合的行为保留，缺接口不伪造，不修改设计或 Java。
按对应任务的目标做最小完整更改，执行关联 V 用例，比较同态截图与交互结果。
输出以下交接记录。未验证的部分不可标为通过，不顺带处理无设计页面。

任务 ID / 执行者 / Web 版本 / 设计指纹
状态（待处理、进行中、受阻、待验收、通过）
角色 / 视口 / 主题 / 语言 / 业务状态
复现步骤 / 现状 / 目标 / 修改文件
验收步骤 / 实测结果 / 本地脱敏证据相对路径
测试与检查结果 / 仍存差异 / 接口缺口 / 下一任务 ID
```
