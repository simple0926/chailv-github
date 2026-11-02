import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(root, 'src/index.html'), 'utf8');
const css = readFileSync(resolve(root, 'src/app.css'), 'utf8');
const vendor = readFileSync(resolve(root, 'src/vendor/pdf-lib.min.js'), 'utf8');
const appJs = readFileSync(resolve(root, 'src/app.js'), 'utf8');
const js = '/*! pdf-lib v1.17.1 | MIT License | https://github.com/Hopding/pdf-lib */\n' + vendor + '\n;\n' + appJs;

if (js.includes('</script')) throw new Error('bundled JS contains </script> and would break inlining');

const shell = html.replace('/*__INLINE_CSS__*/', () => css);
const render = script => shell.replace('/*__INLINE_JS__*/', () => script);

const normalTarget = resolve(root, 'dist/差旅报销簿.html');
writeFileSync(normalTarget, render(js), 'utf8');
console.log(`built ${normalTarget} (${(statSync(normalTarget).size / 1024).toFixed(1)} KB)`);

// 分发的空白版：独立 localStorage 命名空间，首次打开无任何记录
const appVersion = (js.match(/const APP_VERSION = '([^']+)'/) || [])[1] || 'v2.1.0';
let blankJs = js
  .replace(`const APP_VERSION = '${appVersion}';`, `const APP_VERSION = '${appVersion}-blank';`)
  .replace("const STORE_KEY = 'chailv-baoxiao-v1';", "const STORE_KEY = 'chailv-baoxiao-blank-v1';");
if (!blankJs.includes("chailv-baoxiao-blank-v1")) throw new Error('blank build storage key not replaced');
const blankTarget = resolve(root, 'dist/差旅报销簿_空白版.html');
writeFileSync(blankTarget, render(blankJs), 'utf8');
console.log(`built ${blankTarget} (${(statSync(blankTarget).size / 1024).toFixed(1)} KB)`);
