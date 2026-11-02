# 差旅报销簿 · 项目合集

一个离线差旅报销工具，包含网页端、Android APK、UI 设计稿和早期版本。

## 先看哪里

| 内容 | 路径 | 说明 |
|---|---|---|
| **Android APK** | [`chailv-dual/release/差旅报销簿-v4.0.0.apk`](chailv-dual/release/差旅报销簿-v4.0.0.apk) | v4.0.0，已签名，Android 10+，直接安装 |
| **网页端** | [`chailv-dual/dist/差旅报销簿_网页端.html`](chailv-dual/dist/差旅报销簿_网页端.html) | 独立单文件，双击浏览器打开 |
| 双端源码/构建/测试 | [`chailv-dual/`](chailv-dual/) | 共用 core + Web UI + App UI + Android WebView 工程 |
| UI 设计稿 | [`chailv-ui-design/`](chailv-ui-design/) | 设计总览、网页/App 可交互样机、功能分析、设计说明 |
| v3.0.0 旧版 | [`chailv-baoxiao/`](chailv-baoxiao/) | 旧的单文件应用与需求/验收文档，保留作历史版本 |

## 快速使用

### 网页端
打开 `chailv-dual/dist/差旅报销簿_网页端.html`。

### Android
安装 `chailv-dual/release/差旅报销簿-v4.0.0.apk`（Android 10+，需允许未知来源）。数据保存在 App 本地，导出的 PDF/CSV/JSON 在 `下载/差旅报销簿/`。

两端独立存储，互不读取；需要迁移时用设置里的 JSON 备份/导入。

## 开发与构建

```bash
cd chailv-dual
node build.mjs
python3 tests/run-tests.py

cd android
./build-apk.sh
```

Android 构建需要 JDK 17、Android SDK platform 34、build-tools 34.0.0。签名密钥**不在仓库中**：请把你自己的 `chailv-release.keystore` 放到 `android/`，并提供 `KEYSTORE_PASS`（或 `android/keystore.properties`）。已签名的 APK 可直接使用，不重新构建就不需要密钥。

## 目录

```
chailv-dual/        v4.0.0：网页端 + App 端 + Android 工程
  src/core.js       共用数据/计算/附件/PDF/备份
  src/web.*         网页端
  src/app.*         App 端 WebView 界面
  android/          Android 壳与构建脚本
  release/          已签名 APK
  tests/            36 项双端功能测试
chailv-ui-design/   双端 UI 设计稿与说明
chailv-baoxiao/     v3.0.0 旧版（保留）
```

## 数据与隐私

- 无账号、无服务器、无网络请求
- 网页端使用浏览器 localStorage；APK 使用 WebView localStorage
- 图片压缩、PDF ≤2MB、本机容量约 5MB
- 换设备/清缓存前请导出 JSON 备份

## 第三方

- pdf-lib v1.17.1，MIT License，见 `chailv-dual/src/vendor/pdf-lib.LICENSE.txt`

## 签名密钥

本仓库**不包含**签名密钥。请把密钥和密码单独保存在私密位置；升级 APK 必须使用同一把密钥，否则只能卸载重装并丢失 App 内数据。
