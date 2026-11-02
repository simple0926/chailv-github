#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_SDK_ROOT:-/tmp/android-build/sdk}"
JDK="${JAVA_HOME:-/tmp/android-build/amazon-corretto-17.jdk/Contents/Home}"
BT="$SDK/build-tools/34.0.0"
JAR="$SDK/platforms/android-34/android.jar"
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$PATH"
rm -rf "$ROOT/build" "$ROOT/release"
mkdir -p "$ROOT/build/classes" "$ROOT/build/dex" "$ROOT/build/gen" "$ROOT/release"

"$BT/aapt2" compile --dir "$ROOT/res" -o "$ROOT/build/res.zip"
"$BT/aapt2" link -o "$ROOT/build/app-unsigned.apk" \
  -I "$JAR" --manifest "$ROOT/AndroidManifest.xml" \
  -R "$ROOT/build/res.zip" --java "$ROOT/build/gen" --auto-add-overlay

javac -source 8 -target 8 -classpath "$JAR" -d "$ROOT/build/classes" \
  "$ROOT/java/com/simple0926/chailv/MainActivity.java" \
  "$ROOT/build/gen/com/simple0926/chailv/R.java"

"$BT/d8" --release --lib "$JAR" --min-api 29 --output "$ROOT/build/dex" \
  "$ROOT/build/classes/com/simple0926/chailv/MainActivity.class"

( cd "$ROOT/build/dex" && zip -q "$ROOT/build/app-unsigned.apk" classes.dex )
( cd "$ROOT" && zip -qr "$ROOT/build/app-unsigned.apk" assets )
"$BT/zipalign" -f 4 "$ROOT/build/app-unsigned.apk" "$ROOT/build/app-aligned.apk"

KS="${KEYSTORE_FILE:-$ROOT/chailv-release.keystore}"
PROPS="$ROOT/keystore.properties"
if [ -f "$PROPS" ]; then
  set -a; . "$PROPS"; set +a
fi
STORE_PASS="${KEYSTORE_PASS:-${storePassword:-}}"
KEY_PASS="${KEYSTORE_KEY_PASS:-${keyPassword:-$STORE_PASS}}"
ALIAS="${KEYSTORE_ALIAS:-${keyAlias:-chailv}}"
if [ ! -f "$KS" ] || [ -z "$STORE_PASS" ]; then
  echo "缺少签名密钥或密码：请把 chailv-release.keystore 放到 android/，并提供 KEYSTORE_PASS 或 keystore.properties。" >&2
  echo "已签名的 APK 在 release/，不重新构建时不需要密钥。" >&2
  exit 1
fi
"$BT/apksigner" sign --ks "$KS" --ks-key-alias "$ALIAS" \
  --ks-pass "pass:$STORE_PASS" --key-pass "pass:$KEY_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$ROOT/release/差旅报销簿-v4.0.0.apk" "$ROOT/build/app-aligned.apk"

"$BT/apksigner" verify --verbose "$ROOT/release/差旅报销簿-v4.0.0.apk"
echo "---"
"$BT/aapt" dump badging "$ROOT/release/差旅报销簿-v4.0.0.apk" | head -8
ls -lh "$ROOT/release/差旅报销簿-v4.0.0.apk"
