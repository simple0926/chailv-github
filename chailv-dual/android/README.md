# Android 壳

- 包名：`com.simple0926.chailv`
- versionName：`4.0.0`，versionCode `400`
- minSdk 29（Android 10），targetSdk 34
- WebView 加载 `assets/index.html`（由 `../dist/差旅报销簿_App端.html` 构建）
- `assets/index.html` 已隐藏设计稿里的假状态栏，使用系统状态栏
- 无 INTERNET 权限；数据在 WebView localStorage

## 原生能力

- `WebChromeClient.onShowFileChooser`：发票/行程单选择图片或 PDF
- `AndroidBridge.saveBase64(name, mime, base64)`：PDF/CSV/JSON 保存到 `下载/差旅报销簿/`
- `onBackPressed`：先关底部弹层，再回总览，最后退出

## 构建

```bash
cd android
./build-apk.sh
```

需要环境：JDK 17、Android SDK platform 34、build-tools 34.0.0。脚本默认读取 `/tmp/android-build`，也可用 `JAVA_HOME`、`ANDROID_SDK_ROOT` 指定。

签名：`chailv-release.keystore`，alias `chailv`。密码不写在仓库里，用 `keystore.properties` 或 `KEYSTORE_PASS`/`KEYSTORE_KEY_PASS` 提供。升级安装必须使用同一把密钥。

产物：`release/差旅报销簿-v4.0.0.apk`
