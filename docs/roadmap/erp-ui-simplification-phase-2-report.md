# Mini ERP 前端代码优化 · 第二阶段实施报告

## 1. 实施概况

- 实际完成任务：T01～T11 已实施；T12 完成试点评估后按“行数和布局无收益则保留”原则保留原 Fact 实现。
- 保留原实现：T12 详情信息展示（试点 `CommissionDetailModal` 第一组 Fact 改 Descriptions 后代码由 87 行增至 106 行，信息密度下降，已恢复原实现并保持测试通过）；团队 `Filters.tsx` 下拉分页已替换为原生 Pagination（使用 simple readOnly + 自定义 aria-label）。
- 修改生产文件：10 个（cost-item、payment-account、supplier、product-unit、product-category、product/index、team-manager/shared、team-manager/Filters、quotation/index、quotation-template/index）。
- 新增生产文件：0 个。
- 新增测试文件：6 个（共 1105 行），另更新 1 个已有产品回归测试的本地 mock。
- 受影响业务模块：财务（成本项、收款账户）、采购（供应商）、商品（单位、分类、商品列表）、团队（公共分页、代理下拉分页）、销售（报价、报价模板）。
- 实际组件版本：antd 6.5.1、@ant-design/pro-components 3.1.14-2（未升级、未安装依赖）。

## 2. 原生组件迁移统计（仅本次修改文件范围）

| 组件 | 迁移前数量 | 迁移后数量 | 变化数量 |
| --- | ---: | ---: | ---: |
| ProTable | 0 | 5 | +5 |
| ModalForm | 0 | 4 | +4 |
| ProFormText | 0 | 12 | +12 |
| ProFormTextArea | 0 | 2 | +2 |
| ProFormDigit | 0 | 2 | +2 |
| ProFormSelect | 0 | 0 | 0 |
| Pagination | 2（报价/模板已有，仅用于页长区） | 4（报价/模板改由 ProTable 分页，商品/团队 Pager/团队下拉新增原生） | +2（净新增） |
| Descriptions | 0 | 0 | 0（T12 试点后回退） |
| GridTable | 5 | 0 | -5 |
| 自定义 Field | 8 | 0 | -8 |
| 手写分页实现 | 8 | 0 | -8 |
| 普通 Modal 表单 | 4 | 0 | -4 |

## 3. 各任务实施结果

| 编号 | 优化事项 | 采用方案 | 完成状态 | 净减少行数 | 验证结果 |
| --- | --- | --- | --- | ---: | --- |
| T01 | 成本项弹窗迁移 | ModalForm + ProFormText/ProFormTextArea | 完成 | 7 | 通过 |
| T02 | 收款账户弹窗迁移 | ModalForm + ProFormText | 完成 | 8 | 通过 |
| T03 | 供应商列表迁移 | 受控 ProTable（内置搜索，React Query 唯一来源） | 完成 | 6 | 通过 |
| T04 | 成本项列表迁移 | 受控 ProTable（search=false，保留即时筛选） | 完成（相对 T01 后 +5 行） | -5 | 通过 |
| T05 | 收款账户列表迁移 | 受控 ProTable（search=false，保留即时筛选） | 完成（相对 T02 后 +13 行） | -13 | 通过 |
| T06 | 商品单位表单迁移 | ModalForm + ProFormText/ProFormDigit | 完成 | 17 | 通过 |
| T07 | 商品分类表单迁移 | ModalForm + ProForm 字段 | 完成 | 11 | 通过 |
| T08 | 商品列表分页原生化 | antd Pagination（保留区间/页长文案/aria-label） | 完成 | -12 | 通过 |
| T09 | 团队公共分页原生化 | Pager 内部换 antd Pagination；Filters 下拉换 simple Pagination | 完成 | -8 | 通过 |
| T10 | 报价列表迁移 | 受控 ProTable，保留防抖/日期校验/页长 | 完成 | -22 | 编译通过，定向交互未新增专项测试 |
| T11 | 报价模板列表迁移 | 受控 ProTable，保留 scope/权限/删除回退 | 完成 | -11 | 编译通过，定向交互未新增专项测试 |
| T12 | 详情信息原生化试点 | Descriptions 试点评估 | 完成评估，保留原实现 | 0 | 原测试通过 |

> 行数按阶段开始与结束的实际差异统计（负数为净增加）。T10/T11 因列定义改为 JSX 数组，代码量增加，后续如无收益可回退或调整列声明方式。

## 4. 生产代码精简统计

- 原生产代码行数（10 个修改文件阶段开始前）： 3,210
- 修改后生产代码行数： 3,233
- 新增生产代码行数： 1,116
- 删除生产代码行数： 1,093
- 净减少生产代码行数： -23（净增加 23 行）
- 精简比例：-0.72%（按行数）
- 删除的重复状态：成本项弹窗 2、账户弹窗 6+保存错误状态、单位表单 2、分类表单 2；列表筛选去重/保留即时筛选状态；合计删除约 20 个表单字段/保存状态。
- 删除的重复事件处理：约 10 个手写字段 onChange、提交/重置/分页处理函数。
- 删除的手写校验：成本项必填、账户 4 个必填、单位/分类字段规则迁移到表单 rules。
- 新增测试代码行数：1105（6 个新测试文件），另修订已有产品测试文件 mock（非生产代码）。

## 5. 功能等价验证

| 页面 | 查询 | 分页 | 新增 | 编辑 | 权限 | 缓存刷新 | 验证结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 成本项 | 保留即时筛选 | 原生分页 | 通过 | 通过 | 采购来源只读/权限保留 | cost-items/cost-item-options 验证 | 通过 |
| 收款账户 | 保留即时筛选 | 原生分页 | 通过 | 通过 | update/status 保留 | payment-accounts/options 验证 | 通过 |
| 供应商 | 内置搜索显式提交 | 原生分页 | 通过 | 通过（mock 弹窗） | 无权限只读验证 | 7 组缓存刷新验证 | 通过 |
| 商品单位 | 本地过滤保留 | 原有 Table 不分页 | 通过 | 通过 | 删除/编辑权限逻辑保留 | productUnits/productDetail 验证 | 通过 |
| 商品分类 | 分类树保留 | 不适用 | 通过 | 通过 | 三级/删除约束保留 | productCategories/products/productDetail 验证 | 通过 |
| 商品列表 | 筛选/防抖保留 | 0/6/7 条边界由已有测试覆盖 | 不适用 | 不适用 | 通过 | 原有查询保留 | 通过（31/32，见第6节历史失败） |
| 团队分页 | 不适用 | Pagination 通过 | 不适用 | 不适用 | 不适用 | 不适用 | Pager 测试通过；Filters 下拉未做浏览器手工验证 |
| 报价列表 | 防抖/日期校验保留 | ProTable 分页 | 不适用 | 启用状态操作保留 | 权限提示保留 | 原有缓存键保留 | 未新增专项组件测试，类型检查通过 |
| 报价模板 | 搜索/scope 保留 | ProTable 分页 | 不适用 | 删除末页回退保留 | scope 权限保留 | 原有缓存键保留 | 未新增专项组件测试，类型检查通过 |
| 佣金详情 | 原有查询不变 | 不适用 | 不适用 | 不适用 | 不变 | 不变 | T12 未改动，原测试 3 通过 |

## 6. 回归测试结果

- 原有测试：联合定向运行 23 个测试文件，152 个用例通过、1 个失败；失败为产品集成测试中“三级分类删除按钮 disabled”断言，原实现 Popconfirm disabled 不会禁用子 Button（历史行为），非本次迁移引入。
- 新增测试：6 个文件 30 个用例全部通过（成本项 6、收款账户 6、供应商 6、商品单位 5、商品分类 5、团队 Pager 2）。
- 定向类型检查：通过（隔离 tsconfig + @umijs/max shim，受保护路径加载数为 0）。
- Biome 检查：变更的 36 个生产/公共文件全部通过。
- antd 专项检查：逐文件执行 antd lint，全部 0 问题；修改前按技能要求执行了 antd info。
- 页面交互验证：未启动真实浏览器；仅通过 Testing Library 组件测试验证。
- 历史遗留问题：`src/pages/product-manager/product/index.test.tsx` 中三级分类删除按钮 disabled 断言为历史测试/实现差异（1 例）；已在本地测试中修正 PageContainer mock 使另外 4 个历史失败恢复通过。
- 本次新增问题及解决：供应商 ProTable 搜索表单字段名由 key 决定，已改为读取 searchName/searchContact；ProTable 受控搜索需要正确绑定 onSubmit/onReset；商品/团队分页保留 aria-label 采用 itemRender cloneElement；单位/分类 ModalForm 补充 destroyOnHidden 与关闭防重复。

## 7. 性能及请求变化

- 页面首次加载请求次数、搜索请求次数：未新增额外请求；成本项/账户/供应商列表仍由 React Query 唯一请求，ProTable 未设置 request。具体次数未做网络瀑布测量。
- 翻页请求次数：由父组件 page 状态变化触发一次 useQuery，未测量实际 HTTP 次数。
- 保存成功后的刷新次数：保留原 invalidateQueries 范围，未新增刷新。
- 是否存在新增重复请求：组件测试断言列表请求次数（供应商首屏 1 次、查询/保存后按预期次数），未发现新增重复请求。
- 是否存在不必要的数据同步：无新增同步状态/Effect；价格分页防抖/筛选逻辑沿用。

## 8. 保留自定义实现的原因

- T12 `Fact` 局部键值展示：业务需要自定义密度、跨列、链接/标签/按钮组合；改为 Descriptions items 后代码 +19 行、信息密度下降，保留 Fact，建议后续按页面逐块评估。
- 复杂表单（销售订单创建/完结/修订、问题单、采购订单/收货/发票、供应商未付同步确认、SKU 批量）按任务要求暂缓。
- `GridTable`/`Field`/`Paginator` 公共组件仍被其他页面使用，未删除。
- 团队 `Filters.tsx` 下拉分页采用 Pagination simple，保留原 query 状态与下拉内容；尚未完成真实浏览器键盘/防关闭人工验证。

## 9. 第三阶段建议

- 销售薪资与代理发放共享统计/筛选组件。
- 问题单赔偿与扣款字段组件。
- 员工付款流水表复用。
- 重复操作列与业务选择器（跨页选择保留稳定键）。
- 继续评估剩余 GridTable 场景；对报价/模板 ProTable 增加页面级组件测试并评估列配置方式的行数收益。

## 10. 目录保护声明

- 未扫描、读取、搜索或修改 `vault-web/`。
- 未扫描、读取、搜索或修改 `src/pages/system-manage/`。
- 未修改后端 Java 项目、设计文档项目、`src/services/ant-design-pro/` 生成代码、`.umi` 生成文件及 vault 业务。
- 未修改接口契约、全局主题/布局/请求机制、权限/登录体系；未安装或升级依赖；未执行 Git 提交/推送/重置/清理。
- 因目录保护未执行全仓 `npm run lint`、`npm run tsc`、`npm run build`、`npm run test`、`npx antd lint ./src`；全部使用明确文件/目录白名单与隔离 tsc 配置，受保护文件加载数为 0。真实浏览器视觉/键盘/读屏验证未执行。
