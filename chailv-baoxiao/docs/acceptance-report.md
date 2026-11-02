# Acceptance Report

<!-- ACCEPTANCE_RESULT: passed -->

## 1. Result and baseline

- Skill version: 0.2
- Workflow checkpoint: `prototype-workflow-state.json`
- Evidence register: `evidence-register.json`
- Journey coverage: `journey-coverage.json`
- Baseline version: `v3.0.0-2026-11-02`
- Change: v1.0→v1.1 删字段/30-40；v1.1→v1.2 图片+PDF；v1.2→v1.3 双附件位；v1.3→v2.0 下线表单打印、发票 PDF 导出、日期分组；v2.0→v2.1 发票可多张、张数自动、附件合计；v2.1→v2.2 行程单仅飞机类别
- Maintained source: `src/index.html`, `src/app.css`, `src/app.js`
- Standalone artifact: `dist/差旅报销簿.html`
- Overall result: passed

## 2. Gate evidence

| Phase ID | Status | Artifact | Evidence or decision | Verification |
|---|---|---|---|---|
| P1_EVIDENCE | confirmed | `evidence-manifest.json` | EV-IMG-001 / EV-IMG-002；SRC-001 用户委托 | 两张单据逐张目检并记录字段；manifest 校验通过 |
| P2_REQUIREMENTS | confirmed | `requirements-analysis.md` | REQ-001…REQ-021；D-001…D-024 | 21 条需求、8 列覆盖表；REQ-007/009 标记 deferred |
| P3_BUSINESS_MODEL | confirmed | `requirements-analysis.md`、`prototype-spec.md` | 角色、三态状态机、计算口径 | 角色-状态-操作矩阵与页面锁定规则一致 |
| P4_FLOW | confirmed | `prototype-spec.md`、`journey-coverage.json` | F-01…F-05；JNY-001…JNY-012 | 主流程与子流程、12 条高风险旅程 |
| P5_PAGE_SPEC | confirmed | `prototype-spec.md` | PAGE-001…PAGE-005；MODAL-001…003 | 字段、校验、异常、验收点齐全 |
| P6_BUILD | confirmed | `src/app.js`、`src/app.css` | EVD-001 | 主流程可走通，真实浏览器截图 14 张；日期分组与 PDF 导出一致 |
| P7_PACKAGE | confirmed | `dist/差旅报销簿.html`、`build.mjs` | EVD-001、EVD-003 | 单文件 142KB，无外部依赖，离线可用 |
| P8_HANDOFF | confirmed | `acceptance-report.md`、`design-qa.md`、`tests/results.json` | EVD-002、EVD-003 | 56/56 通过；行程单仅飞机、发票 PDF 校验 |

## 3. Requirement coverage

| Requirement ID | Confirmed rule | Implementation evidence IDs | Test or browser evidence IDs | Result | Notes |
|---|---|---|---|---|---|
| REQ-001 | 新建/编辑/删除出差（目的地、起止日期），一条出差对应两张单据 | EVD-001 | EVD-002 | passed | JNY-001；T20 确认表单已无出差事由/预借旅费 |
| REQ-002 | 天数含首尾，夜数=天数−1 | EVD-001 | EVD-002 | passed | JNY-001；2 天差旅显示 1 晚 |
| REQ-003 | 八类票据与金额/日期/地点/张数/备注 | EVD-001 | EVD-002 | passed | JNY-002、JNY-007 |
| REQ-004 | 照片压缩后离线保存、可预览删除 | EVD-001 | EVD-002 | passed | JNY-002、JNY-008；测试照片 1200×800 压缩入库 |
| REQ-005 | 伙食补助=天数×30/40 元；住宿对照标准提示超标 | EVD-001 | EVD-002 | passed | JNY-003；T20c/T20d 切换 30/40 后补贴由 60 重算为 80 |
| REQ-006 | 实时合计=伙食+住宿+交通+行李+市内+杂支 | EVD-001 | EVD-002 | passed | JNY-003；示例 815=60+428+327；不再计算预借冲抵 |
| REQ-007 | 人民币大写与万仟佰拾元角分分栏 | 不适用 | 不适用 | deferred | 表单打印入口 v2.0.0 下线，本期不验收；代码保留 |
| REQ-008 | 未报销/已报销两态；首页卡片点标记即已报销；已报销只读可撤销 | EVD-001 | EVD-002 | passed | JNY-005、JNY-006；T7 首页标记、锁定、撤销 |
| REQ-009 | 三类 A4 单据，只打印当前单据 | 不适用 | 不适用 | deferred | 表单打印入口与路由下线，打印对象改为发票 PDF；代码保留未暴露 |
| REQ-010 | 月度按开始月汇总次数、金额、分类 | EVD-001 | EVD-002 | passed | JNY-009 |
| REQ-011 | localStorage、JSON 备份恢复、清空确认 | EVD-001 | EVD-002 | passed | JNY-010；刷新、导出、清空、导入闭环通过 |
| REQ-012 | 手机与桌面自适应 | EVD-001 | EVD-002 | passed | JNY-011；390px 与 1440px 无溢出 |
| REQ-013 | 单文件离线、无外部依赖 | EVD-001 | EVD-002 | passed | JNY-011；断网刷新可用，validator 通过 |
| REQ-014 | 档案与伙食（30/40）/住宿标准设置 | EVD-001 | EVD-002 | passed | JNY-010；标准仅影响新建出差，旧记录仍为 30 |
| REQ-015 | 示例数据可载入、可清除、不污染真实记录 | EVD-001 | EVD-002 | passed | JNY-012；清除后真实记录保留 |
| REQ-016 | 当月明细 CSV 导出 | EVD-001 | EVD-002 | passed | JNY-009；UTF-8 BOM，Excel 可直接打开 |
| REQ-017 | 票据附件支持图片与 PDF；PDF 可查看/下载 | EVD-001 | EVD-002 | passed | JNY-013；T21 PDF 上传、查看弹层、下载 |
| REQ-018 | 每张票据可上传多张发票；行程单仅飞机/市内类别可选；张数自动统计 | EVD-001 | EVD-002 | passed | JNY-014；T22 杂支隐藏行程单，切市内才出现 |
| REQ-019 | 单张发票与全部发票导出 PDF | EVD-001 | EVD-002 | passed | JNY-015；T24 同一票据 2 张发票合并 2 页、T25 全部 3 页 |
| REQ-020 | 票据明细按日期分组，显示日期/笔数/金额 | EVD-001 | EVD-002 | passed | JNY-016；T23 日期组 11月2日、2 笔、¥1,288.00 |
| REQ-021 | 出差附件合计含发票与行程单 | EVD-001 | EVD-002 | passed | JNY-017；T26 附件合计 4 张（发票 3 · 行程单 1） |

## 3a. v1.0.0 → v3.0.0 change record

| Change | Before | After | Verified by |
|---|---|---|---|
| 出差事由 | 出差表单必填、卡片/详情展示、绿单/黑单/月度表/CSV 字段 | 全链路移除；表单与单据均无此字段 | T20、T20e、T20f、T20g |
| 预借旅费 | 表单输入、应补/应退、绿单原借/报销/剩余交回 | 全链路移除；合计不再冲抵 | T3e、T20e |
| 伙食补助 | 任意数字标准（默认 100），详情改天数 | 30 / 40 二选一；建单时选、详情可切换，按天数自动算 | T20b、T20c、T20d |
| 旧数据兼容 | — | 加载 v1.0.0 数据时去掉事由/预借；mealStd ≥40→40，否则 30 | 数据归一化代码 + 回归 |
| 票据附件 | 仅图片（image/*），压缩后存 dataURL | 图片或 PDF；PDF ≤2MB 原样保存，可打开/下载 | T21、T21e |
| 附件位 | 一张票据一个附件，固定两格 | 发票可多张；行程单可选；张数自动=发票数 | T22、T22b、T22c |
| 表单打印 | 详情页三张单预览、月度打印 | 入口与路由下线，不再提供表单打印 | 路由回归 |
| 日期分组 | 票据按类别分组 | 按日期分组，组头显示日期、笔数、金额 | T23、T23b |
| 发票 PDF | 无 | 单张导出、全部合并导出（图片转页/PDF 合并） | T24、T25 |
| 发票张数 | 固定两格、手填张数 | 发票可多张；张数自动=发票数 | T22b、T22d |
| 行程单 | 所有类别都显示 | 仅飞机/市内显示；火车/汽车/船/住宿/杂支隐藏 | T22、T22c |
| 状态 | 记录中→待报销→已报销，需提交 | 未报销/已报销两态；首页卡片直接标记已报销 | T7、T7b、T7d |
| 出差附件合计 | 无 | 详情显示发票+行程单总数，如 1+1=2 | T26 |

## 4. Automated checks

| Check | Command | Result | Evidence |
|---|---|---|---|
| 功能回归（56 项） | `python3 tests/run-tests.py` | 56/56 passed | `tests/results.json` |
| 单文件离线契约 | `python3 .agents/.../validate-standalone-html.py dist/差旅报销簿.html` | result=passed | 无外部 CSS/JS/图片依赖 |
| 发票 PDF 校验 | `tests/run-tests.py` T24/T25 | 同一票据 2 张合并 2 页，全部 3 页 | `tests/export-single.pdf`、`tests/export-all.pdf` |
| 需求追溯 | `validate-traceability.py` | result=passed | `acceptance-report.md` + `evidence-register.json` |
| 旅程覆盖 | `validate-journey-coverage.py` | result=passed | `journey-coverage.json` |
| 工作流状态 | `validate-workflow-state.py` | result=passed | `prototype-workflow-state.json` |

## 5. Browser verification

| Journey or state | Artifact tested | Environment | Data side effect | Viewport | Result | Evidence |
|---|---|---|---|---|---|---|
| 新建出差并进入详情 | `dist/差旅报销簿.html` | 本机 Chrome，本地 file | 新增测试记录 | 390×844 | passed | EVD-002 |
| 添加票据与上传照片 | 同上 | 同上 | 新增 2 笔票据、1 张照片 | 390×844 | passed | EVD-002 |
| 提交→已报销→撤销 | 同上 | 同上 | 状态切换 | 390×844 | passed | EVD-002 |
| 删除票据并重算 | 同上 | 同上 | 删除 1 笔 | 390×844 | passed | EVD-002 |
| 月度汇总与 CSV | 同上 | 同上 | 下载 CSV | 390×844 | passed | EVD-002 |
| 备份、清空、导入 | 同上 | 同上 | 数据替换 | 390×844 | passed | EVD-002 |
| 断网刷新 | 同上 | 同上，offline=true | 无网络写入 | 390×844 | passed | EVD-002 |
| 桌面宽屏排版 | 同上 | 本机 Chrome | 无 | 1440×900 | passed | EVD-003 |
| 30/40 伙食标准切换 | 同上 | 本机 Chrome | 补贴重算 | 390×844 | passed | EVD-002 |
| 上传 PDF 附件 | 同上 | 本机 Chrome | 新增 PDF 附件 | 390×844 | passed | EVD-002 |
| 下载 PDF 附件 | 同上 | 本机 Chrome | 下载 PDF | 390×844 | passed | EVD-002 |
| 发票+行程单双附件 | 同上 | 本机 Chrome | 新增 2 个附件 | 390×844 | passed | EVD-002 |
| 发票 PDF 单张/全部导出 | 同上 | 本机 Chrome | 下载 PDF | 390×844 | passed | EVD-002 |
| 多张发票/张数自动 | 同上 | 本机 Chrome | 张数 2 | 390×844 | passed | EVD-002 |
| 行程单仅飞机/市内 | 同上 | 本机 Chrome | 切类别 | 390×844 | passed | EVD-002 |
| 首页标记已报销 | 同上 | 本机 Chrome | 状态变已报销 | 390×844 | passed | EVD-002 |
| 出差附件合计 | 同上 | 本机 Chrome | 无 | 390×844 | passed | EVD-002 |
| 票据按日期分组 | 同上 | 本机 Chrome | 无 | 390×844 | passed | EVD-002 |
| 已删字段不存在 | 同上 | 本机 Chrome | 无 | 390×844 | passed | EVD-002 |

## 6. Visual QA

- Design QA artifact: `design-qa.md`
- Source visual: 绿色《差旅费报销单》、黑色《票据粘贴单》实物照片；纸本账册方向
- Implementation capture: `images/01-home-mobile.png` … `22-date-groups-export.png`（v2.0.0 重新生成）
- Final result: passed
- Remaining P3 polish: 黑色粘贴单的实物粘贴位置不做拖拽；票据超过 12 笔时只列前 12 笔

## 7. Standalone validation

- Contract markers: `BPD:REQUIREMENTS`、`BPD:ROLES`、`BPD:FLOWS`、`BPD:PAGE_GUIDES`、`BPD:VERSION` 均存在
- External dependencies: 0（CSS/JS/SVG 全内联，字体使用系统字体）
- Offline browser result: 断网刷新后总览与本地数据正常
- Console result: 0 error / 0 pageerror

## 8. Deferred or blocked items

| Item | Reason | Owner | Decision or revisit condition | Affected phases |
|---|---|---|---|---|
| 发票 OCR、验真、验重 | 需联网/第三方服务，违背离线前提 | 用户 | 允许联网版本时重议 | P2、P5、P6 |
| 多币种与汇率 | 单据为人民币 | 用户 | 出现境外出差 | P2、P5 |
| 审批流与多角色 | 个人工具，签字为纸面动作 | 用户 | 团队版 | P2、P3、P4 |
| 云端同步 | 离线单文件 | 用户 | 多设备需求 | P2、P7 |
| 票据照片超过约 40 张 | localStorage 约 5MB 上限 | 智能体 | 出现容量提示后改用 IndexedDB | P3、P6 |
| 粘贴位置拖拽排序 | 按日期自动排布已够用 | 用户 | 需要还原实物位置 | P5、P6 |
