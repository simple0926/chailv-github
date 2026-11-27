# 差旅报销簿

离线记录出差与日常费用，整理发票和行程单，生成差旅费报销单及适合 A4 打印的凭证 PDF。

## 下载

| 版本 | 下载 |
|---|---|
| 网页端 v5.3.3 | [下载单文件 HTML](https://github.com/simple0926/chailv-github/releases/download/v5.3.3/chailv-web-v5.3.3.html) · [更新内容](RELEASE_NOTES.md) |
| Android v4.0.0 | [Android APK 和历史发布](https://github.com/simple0926/chailv-github/releases/tag/v4.0.0) |

## 网页端使用

1. 下载 HTML 后用浏览器打开。首页查看月度费用，按「出差记录」或「日常记录」新建和管理费用。
2. 在费用里上传图片或 PDF，直接预览、补传、替换和调整凭证分类。日常发票可填写开票日期。
3. 在「差旅费报销单」勾选一趟或多趟出差。表单自动计算金额、人民币大写金额和单据数量，支持打印报销单或导出本单全部单据。
4. 在「导出发票」勾选要打印的发票。对应行程单随附导出。选择「省纸优先」或「清晰优先」生成 A4 PDF，打印时选 A4 和实际大小。导出会压缩行程单的大片空白，并裁去识别到的滴滴顶部宣传区。

## 本机数据与升级

记录和上传的凭证保存在浏览器本机存储。更新时优先沿用原浏览器、原文件名和原路径。如果要更换路径、设备或浏览器，先通过「账簿设置 → 导出备份」保存 JSON，再在新版中导入。

## 设计稿

### 双端总览

[查看完整设计长图](design-docs/images/design-board.png)

![双端设计总览，第 1 部分](design-board-01.png)

![双端设计总览，第 2 部分](design-board-02.png)

![双端设计总览，第 3 部分](design-board-03.png)

![双端设计总览，第 4 部分](design-board-04.png)

![双端设计总览，第 5 部分](design-board-05.png)

### 网页端

![网页端设计稿](design-docs/images/web-desktop.png)

### App 端

| 总览 | 出差详情 | 补一张票据 |
|---|---|---|
| ![App 总览](design-docs/images/app-home.png) | ![App 详情](design-docs/images/app-detail.png) | ![App 补票](design-docs/images/app-receipt.png) |

## 功能说明

- [网页端功能说明](design-docs/网页端功能说明.md)
- [App 端功能说明](design-docs/App端功能说明.md)
- [双端功能对照](design-docs/双端功能对照.md)
- [功能分析](design-docs/功能分析.md)
- [应用说明](design-docs/应用说明.md)

设计图使用样机数据展示页面结构与状态；项目的源码、测试、历史版本和 Release 下载不在本页展开。
