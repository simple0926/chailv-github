# Design QA

<!-- DESIGN_QA_RESULT: passed -->

## 1. Baseline

- Baseline version: `v3.0.0-2026-11-02`
- Pages or routes: `#/home`、`#/trip/:id`、`#/month`、`#/settings`
- Target viewport and state: 390×844（手机）、1440×900（桌面）
- Visual source: 两张实物单据的字段语言 + 纸本账册方向；v2.0 起不再复刻 A4 表单
- Implementation capture: `images/01-home-mobile.png`、`02-detail-mobile.png`、`05-month-mobile.png`、`06-settings-mobile.png`、`07-home-desktop.png`、`08-detail-desktop.png`、`12-new-trip-modal.png`、`13-receipt-modal-photo.png`、`16-paid-locked.png`、`17-month.png`、`18-settings.png`、`19-receipt-pdf.png`、`21-receipt-dual-attach.png`、`22-date-groups-export.png`
- Comparison method: 同视口截图与需求逐项对照；PDF 导出用 pypdf 校验页数与文件名

## 2. Findings

| ID | Priority | Area | Evidence | Expected | Actual | Resolution | Retest evidence |
|---|---|---|---|---|---|---|---|
| QA-01 | P1 | 票据日期 | 票据明细只有小字日期，多天出差难扫 | 日期成组、组头有笔数与金额 | 按类别分组，日期藏在行内 | 改为按日期分组，组头“11月2日 · 周一 · 2 笔 · ¥1,288.00” | `images/22-date-groups-export.png` |
| QA-02 | P1 | 发票导出 | 报销前需要按张或整趟导出 PDF | 单张与全部两个入口，离线生成 | 原先只有表单打印 | 行内导出 + 面板头全部导出；pdf-lib 离线合并 | `tests/export-single.pdf`、`tests/export-all.pdf` |
| QA-03 | P1 | 状态流转 | 提交报销没有实际作用，用户要求首页直接标记 | 两态、首页一点即已报销 | 三态且需要提交确认 | 删除提交/待报销，首页卡片加标记 | `images/01-home-mobile.png`、`16-paid-locked.png` |
| QA-04 | P1 | 附件 | 火车票不需要行程单；发票可多张 | 行程单按类别出现，发票可继续加 | 原先固定两格 | 发票列表可加多张；行程单仅飞机/市内类别 | `images/21-receipt-dual-attach.png` |
| QA-05 | P2 | PDF 附件 | 列表与查看要能区分 PDF | PDF 角标、文件卡、打开/下载 | 只有图片分支 | PDF 角标、文件卡、下载/打开 | `images/19-receipt-pdf.png` |
| QA-06 | P2 | 补贴卡 | 390px 下名称与金额挤在一起 | 名称/金额同行，公式换行 | flex 挤压 | 两列 grid + 30/40 小分段按钮 | `images/02-detail-mobile.png` |
| QA-07 | P2 | 提示与状态 | 连续操作 toast 叠在表单上 | 同时只出现一条 | 未清理旧 toast | 新增前清空 | `images/13-receipt-modal-photo.png` |
| QA-08 | P2 | 已报销 | 输入框看起来仍可编辑 | 明确禁用态 | 无 disabled 样式 | 灰底 + not-allowed | `images/16-paid-locked.png` |
| QA-09 | P2 | 导出反馈 | 合并 PDF 需要时间，不能无反馈 | 生成中提示 + 完成提示 | 同步执行无提示 | “正在生成…”与成功/跳过提示 | 手工 + T24/T25 |
| QA-10 | P3 | 320px | 空态按钮与 FAB 重叠 | 窄屏无遮挡 | 空态同时显示 FAB | 空列表隐藏 FAB | 320px 回归 |

## 3. Final result

- Final result: passed
- Remaining P3 polish: PDF 不渲染首页缩略图（文件卡代替）；一张票据固定两格，更多附件需改附件列表；表单打印入口保留代码但不再暴露
- Blocker or limitation: 内嵌 pdf-lib 使单文件约 670KB；照片/PDF 总容量仍受 localStorage 约 5MB 限制
