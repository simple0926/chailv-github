# 差旅报销簿 · 双端独立版

v4.0.0。保留纸质账簿视觉，功能沿用 v3.0.0：网页端是独立单文件 HTML，App 端是**签名 Android APK**。两端各自独立，都能完成全套操作。

## 两个独立版本

| 版本 | 文件 | 主视口 | 存储 key |
|---|---|---|---|
| 网页端 | [`dist/差旅报销簿_网页端.html`](dist/差旅报销簿_网页端.html) | 1440×900 | `chailv-web-v1` |
| App 端 | [`release/差旅报销簿-v4.0.0.apk`](release/差旅报销簿-v4.0.0.apk) | Android 10+ | `chailv-app-v1` |

- 网页 HTML 与 APK 互不依赖，可以只带一个使用
- 各自使用独立 localStorage，互不覆盖；同一台机器上也可以同时打开
- 首次打开为空，可手动载入示例
- 无网络请求、无外部字体/图标/图片；PDF 能力已内联

## 功能

两端都具备：

- 新建/编辑/删除出差；目的地、起止日期、30/40 伙食、住宿标准
- 票据 8 类；金额、日期、地点、备注
- 发票可多张；行程单仅飞机/市内可选；图片/PDF 附件
- 张数自动=发票数；附件合计=发票+行程单
- 天数、夜数、伙食、住宿、交通、合计、住宿超标提示
- 发票 PDF：单张票据合并、整次出差合并
- 标记已报销 / 撤销；已报销只读
- 月度统计、CSV、JSON 备份/导入、清空、示例数据
- 刷新后读回；本机存储空间提示

两端差异只在呈现与路径：

- 网页端：书脊导航 + 记录表 + 右侧账页；搜索、全部月份、CSV 更顺手
- App 端：日期栏卡片 + 全屏详情 + 底部补票弹层 + 固定操作栏，适合手机单手

## 打开

网页端：直接双击 `dist/差旅报销簿_网页端.html`，用 Chrome / Edge 打开。

App 端：把 `release/差旅报销簿-v4.0.0.apk` 传到 Android 手机，允许“安装未知应用”后安装。最低 Android 10（API 29）。

![网页端](shots/dual-web.png)
![App 端](shots/dual-app-home.png)

App 端界面：日期栏卡片 + 全屏详情 + 底部补票弹层；文件选择走系统选择器，导出的 PDF/CSV/JSON 保存到 `下载/差旅报销簿/`。

## 开发

```bash
node build.mjs                  # 重新生成网页端 HTML / App 端 WebView 资产
python3 tests/run-tests.py      # 36 项双端功能测试
cd android && ./build-apk.sh    # 重新生成签名 APK
```

Android 构建需要 JDK 17 + Android SDK（platform 34 / build-tools 34.0.0）。签名密钥不随 GitHub 源码包提供；本机保留在 `android/chailv-release.keystore`，构建时用 `android/keystore.properties` 或 `KEYSTORE_PASS` 提供密码。**升级安装必须使用同一把密钥，请单独备份**。

源码：

```
src/core.js       共用数据/计算/附件/PDF/备份
src/web.html/css/js   网页端
src/app.html/css/js   App 端
src/vendor/       pdf-lib（MIT）
build.mjs         内联成两个单文件
tests/            功能测试与 fixtures
shots/            当前版本截图
```

测试覆盖：空态、示例、金额、公式、多张发票、附件入库、单张/整次 PDF、标记/撤销、新建/删除、刷新持久化、CSV、备份、独立存储、无控制台错误。

## 数据说明

- 两端独立存储；网页端的数据不会出现在 APK 里，反之亦然
- 每个版本内部刷新保留；换浏览器/设备/清缓存会丢，请用设置里的 JSON 备份
- 图片压缩到最长边 1000px；PDF ≤2MB；本机容量约 5MB
- 导出的 PDF/CSV/JSON 由浏览器下载，不经过服务器

## 与设计稿的关系

设计稿与可交互样机在 [`../chailv-ui-design`](../chailv-ui-design)；本目录是它的功能实现版。APK 内的 WebView 资产由 `dist/差旅报销簿_App端.html` 构建，原生层负责文件选择、保存到下载、返回键；界面仍是同一套账簿 UI。
