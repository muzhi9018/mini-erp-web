# Mini ERP 前端代码优化 · 第三阶段实施报告

## 1. 实施概况

- 本次实施范围：财务发放（销售薪资/代理发放）公共统计与筛选组件抽取；跨模块草稿保护 Hook 归位。其余高风险/大范围组件抽取经核对后保留原实现，未在本轮强行合并。
- 完成任务：T01、T02、T14（3 项）。
- 部分完成：T03（公共统计/筛选已复用，但列表加载/失败/空态展示仍由两个页面各自维护，未继续扩大抽取）。
- 暂缓任务：T04～T13、T15、T16（原因见第 10 节）。
- 修改生产文件：5 个（`payouts/shared.tsx`、`sales-payroll/index.tsx`、`agent-payout/index.tsx`、`product-manager/shared.tsx`）；新增生产文件：1 个（`src/hooks/useUnsavedChanges.ts`）。
- 新增公共组件：2 个（`PayoutSummary`、`PayoutFilters`，均位于财务 `payouts/shared.tsx` 业务模块共享层）。
- 新增公共 Hook：1 个（`useUnsavedChanges` 归位 `src/hooks/`，原 `product-manager/shared.tsx` 保留兼容导出）。
- 直接复用已有实现：`PayoutListFilter`、`SavedPayoutListState`、`loadPayoutListState/savePayoutListState/cleanPayoutFilter`、`monthToDayjs`、`currentTaipeiMonth`、`cny`、`registerDraftGuard`、三个产品文案国际化键。
- 消除重复实现：2 处（统计卡片 JSX、筛选区域 JSX，各由两份合并为一份）。

## 2. 任务完成情况

| 编号 | 优化事项 | 实施状态 | 原调用方数量 | 净减少代码行数 | 验证结果 |
| --- | --- | --- | ---: | ---: | --- |
| T01 | 抽取销售薪资与代理发放公共统计组件 | 完成 | 2 | 净减少合计见下 | 通过（14 个发放测试） |
| T02 | 抽取销售薪资与代理发放公共筛选组件 | 完成 | 2 | T01+T02 合计净减少 66 | 通过（14 个发放测试） |
| T03 | 合并销售薪资与代理发放公共列表展示逻辑 | 部分完成 | 2 | 0（仅统计/筛选已抽取） | 已有发放测试通过；列表空态/错误提示保留独立 |
| T04 | 抽取问题单赔偿字段组件 | 暂缓 | — | 0 | 未实施 |
| T05 | 抽取问题单扣款字段组件 | 暂缓 | — | 0 | 未实施 |
| T06 | 抽取问题单差额对比表格 | 暂缓 | — | 0 | 未实施 |
| T07 | 抽取员工付款流水展示组件 | 暂缓 | — | 0 | 未实施 |
| T08 | 复用财务交易流水展示能力 | 暂缓 | — | 0 | 未实施 |
| T09 | 复用采购和问题单订单选择交互 | 暂缓 | — | 0 | 未实施 |
| T10 | 复用 SKU 选择器公共展示及交互 | 暂缓 | — | 0 | 第一阶段 `useProductCategories` 复用已保留 |
| T11 | 抽取销售和采购公共操作折叠展示组件 | 暂缓 | — | 0 | 未实施 |
| T12 | 抽取销售订单完结及修订公共结算字段 | 暂缓 | — | 0 | 未实施 |
| T13 | 统一跨模块查询反馈组件 | 暂缓 | — | 0 | 核对后保留业务差异组件 |
| T14 | 公共草稿保护 Hook 归位 | 完成 | 多模块 | -12（净增加 12） | 通过（47 个守卫/角色测试） |
| T15 | 跨模块基础组件和工具方法归位 | 暂缓 | — | 0 | 未实施 |
| T16 | 清理本阶段产生的重复及失效代码 | 部分完成 | — | — | 已清理本阶段未使用导入 |

## 3. 公共组件清单

| 组件名称 | 文件位置 | 组件职责 | 使用页面 | 复用次数 |
| --- | --- | --- | --- | ---: |
| PayoutSummary | `src/pages/finance-manager/payouts/shared.tsx` | 展示四张统计卡片（单据数、总金额、已支付、剩余），由父级传入可选 `stat` | 销售薪资、代理发放 | 2 |
| PayoutFilters | `src/pages/finance-manager/payouts/shared.tsx` | 受控筛选草稿、月份/人员/单号/订单号/状态/付款状态及查询重置按钮 | 销售薪资、代理发放 | 2 |

- 目录选择：两个页面同属财务发放业务，复用已有 `payouts/` 业务模块共享目录，不提升为全局组件。
- 父级继续负责：React Query 查询、统计计算、草稿/已应用状态、分页、身份隔离、权限判断（`canFilterPerson` 由父级计算的 `financeWriter` 传入）、生成/预览/差额处理和缓存刷新。
- 保留差异：仅抽离相同统计与筛选字段；列表列、生成逻辑、空态文案（payroll 与 agent 不同）和业务提交保持不变。
- 金额格式：复用财务 `cny` 与后端统计字段，不重新计算剩余金额，缺失统计保持 `—`。

## 4. 公共 Hook 和工具方法清单

| 名称 | 原位置 | 当前归属 | 调用方 | 是否兼容原导出 |
| --- | --- | --- | --- | --- |
| useUnsavedChanges | `src/pages/product-manager/shared.tsx` | `src/hooks/useUnsavedChanges.ts` | 原所有调用方仍通过 `product-manager/shared` 导入；内部实现改为公共 Hook | 是，原导出路径与签名、返回值、提示文案键保持不变 |

- 新 Hook 仍使用 `history.block`、`beforeunload`、`registerDraftGuard`、`busy` 保护、`allowNavigation` 与清理顺序；默认确认框文案仍使用 `product.leaveTitle` / `product.leaveDescription` / `product.confirm` / `product.cancel` 三个语言包键，不改变业务提示。
- `useDirtyClose` 未改动，仍在财务模块调用公共基础 Hook。

## 5. 跨模块依赖改善情况

- 优化前：`src/pages/product-manager/shared.tsx` 承载跨模块草稿 Hook，财务、销售等模块从商品模块导入。
- 优化后：基础草稿保护位于 `src/hooks/useUnsavedChanges.ts`，依赖 `src/utils/draftGuard.ts`、`@umijs/max`、antd `App` 与 zh-CN 产品文案；商品模块通过兼容导出保留旧路径，避免受保护目录或未迁移调用方断裂。
- 新增依赖：`hooks -> locales/zh-CN/productCatalog`、`hooks -> utils/draftGuard`；无循环依赖（未发现 `product-manager/shared.tsx -> hooks -> product-manager/shared.tsx` 回边）。
- 财务发放页新增对 `payouts/shared.tsx` 内组件的模块内依赖，无新增跨模块依赖。
- 受保护目录调用关系未进入核对；公共导出全部保留。

## 6. 生产代码精简统计

仅统计本阶段修改/新增生产文件：

- 阶段开始时生产代码行数（4 个修改文件旧行数合计）：2,175
- 阶段结束时生产代码行数（5 个生产文件，含新增 Hook 59 行）：2,121
- 新增生产代码行数：223
- 删除生产代码行数：277
- 净减少生产代码行数：54
- 新增 Hook/公共组件代码行数：`PayoutSummary` + `PayoutFilters` 等约 178 行；`useUnsavedChanges.ts` 59 行
- 净精简比例：约 2.48%
- 新增测试数量：本轮未新增独立测试文件；复用并运行已有发放/草稿/角色测试（原有测试文件未修改）。
- 说明：T14 Hook 移动造成文件行数净增加 12 行，属于归位成本，不计为代码精简收益；T01+T02 实际净减少 66 行。

## 7. 功能回归测试报告

| 业务场景 | 迁移前 | 迁移后 | 新增用例 | 是否通过 |
| --- | --- | --- | ---: | --- |
| 销售薪资列表/生成/统计 | 6 通过 | 6 通过 | 0 | 是 |
| 代理发放列表/预览/差额/分页 | 8 通过 | 8 通过 | 0 | 是 |
| 草稿守卫/浏览器离开/角色切换 | `draftGuard` 2、`AvatarDropdown` 15、`ProfileEditor` 30 通过 | 同左全部通过 | 0 | 是 |
| 公司账户弹窗关闭保护 | 4 + 7 通过 | 同左全部通过 | 0 | 是 |
| 类型检查 | — | 变更 5 文件隔离 tsc 通过（受保护路径加载 0） | 0 | 是 |
| Biome | — | 变更文件全部通过 | 0 | 是 |
| antd 专项检查 | — | 变更文件逐文件 antd lint 均为 0 | 0 | 是 |

## 8. 权限及敏感数据验证

- 销售薪资/代理发放仍由父级使用 `useFinanceScopeKey`、`useFinanceWriter`、`useAccess` 判断，筛选人员输入框仅 `financeWriter` 为真时展示，行为未改变。
- `PayoutSummary`/`PayoutFilters` 不发请求、不读取权限、不缓存数据，不存在员工敏感数据泄露路径。
- `useUnsavedChanges` 不修改角色切换判断或草稿注册逻辑；`AvatarDropdown` 角色切换测试通过。
- 未新增接口调用或放宽权限码。

## 9. 金额及业务计算验证

- `PayoutSummary` 仅展示父级传入的 `stat.totalCount/totalAmount/paidAmount/remainingAmount`，继续调用 `cny` 保留两位精度；缺失统计显示 `—`，0 显示 `0.00`，未用浮点重算。
- 筛选组件只维护草稿文本/枚举，不改 `cleanPayoutFilter`、月份规范化或查询参数合并，金额/月份业务计算保持不变。
- 发放测试覆盖的预览差额、零值、缺失值和大额场景全部通过；未新增金额算法修改。

## 10. 暂未抽取的重复实现

- 问题单赔偿/扣款字段（T04/T05）：录入与财务确认存在校验、清空、提交和权限差异，需专门的字段级测试与逐步迁移，本轮未安全完成。
- 问题单差额表（T06）：涉及重新确认状态与已支付限制，本轮暂缓。
- 员工付款流水与财务交易流水（T07/T08）：涉及敏感字段白名单与多账户权限，必须保留独立视图，未强行合并。
- 订单选择器、SKU 选择器、操作折叠、结算字段（T09～T12）：业务类型/权限/幂等差异较大，本轮暂缓。
- 查询反馈（T13）：团队 `QueryFeedback` 保留 denied/401/403 等特殊行为，与销售 `QueryStatus`、商品 `LoadError` 不完全等价，暂不统一。
- 工具归位（T15）：`errorMessage` 等涉及多模块导入面，需逐模块清理，本轮暂缓。
- 列表空态/错误提示（T03 剩余部分）：两个页面错误重试文案和空态文案不同，未继续合并。

## 11. 第四阶段建议

- 付款管理大型多页签页面、资金流水查询机制。
- 大型财务业务弹窗与问题单复杂状态流程。
- 销售订单完结/修订结算字段逐步抽取。
- 采购订单动态表单与 EditableProTable 可行性评估。
- 在补齐专项组件测试后再迁移员工流水敏感视图与查询反馈组件。

## 12. 受保护目录及修改边界声明

- 未扫描、读取、搜索或修改 `vault-web/`。
- 未扫描、读取、搜索或修改 `src/pages/system-manage/`。
- 未修改 Java 后端项目、设计文档项目、`src/services/ant-design-pro/` 自动生成代码、`.umi` 生成文件及 vault 相关业务。
- 未修改接口契约、全局请求/权限/认证/主题/布局；未安装或升级依赖；未执行 Git 提交、推送、重置或清理。
- 保留已有公共导出：`product-manager/shared.tsx` 的 `useUnsavedChanges` 通过 re-export 兼容；未删除 `GridTable`/`Field`/`QueryStatus`/`QueryFeedback` 等共享实现。
- 因目录保护未执行全仓 `npm run lint`、`tsc`、`build`、`test`、`npx antd lint ./src`；仅执行明确文件白名单与隔离 tsc 配置（受保护路径加载数为 0）。未执行真实浏览器交互/视觉/键盘验证。
