import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const read = p => readFileSync(resolve(root, p), 'utf8');
const vendor = read('src/vendor/pdf-lib.min.js');
const core = read('src/core.js');
const license = read('src/vendor/pdf-lib.LICENSE.txt');
const banner = `/*! pdf-lib v1.17.1 | MIT License | https://github.com/Hopding/pdf-lib */\n`;

function build(name, htmlFile, cssFile, jsFile, store) {
  let html = read(htmlFile);
  html = html.replace(`<link rel="stylesheet" href="${cssFile.split('/').pop()}">`, () => `<style>\n${read(cssFile)}\n</style>`);
  html = html.replace(`<script src="vendor/pdf-lib.min.js"></script>`, () => `<script>\n${banner}${vendor}\n</script>`);
  html = html.replace(`<script src="core.js"></script>`, () => `<script>\n${core}\n</script>`);
  html = html.replace(`<script src="${jsFile.split('/').pop()}"></script>`, () => `<script>\n${read(jsFile)}\n</script>`);
  html = html.replace('<html ', () => `<html data-build="${name}" `);
  if (!html.includes('data-store=')) throw new Error('missing data-store in ' + htmlFile);
  if (/src="(?!data:)/.test(html.replace(/<script>[\s\S]*?<\/script>/g, ''))) throw new Error('external script remains in ' + name);
  mkdirSync(resolve(root, 'dist'), { recursive: true });
  writeFileSync(resolve(root, 'dist', name), html);
  console.log('built', resolve(root, 'dist', name), (html.length/1024).toFixed(1)+' KB');
}
build('差旅报销簿_网页端.html', 'src/web.html', 'src/web.css', 'src/web.js', 'chailv-web-v1');
build('差旅报销簿_App端.html', 'src/app.html', 'src/app.css', 'src/app.js', 'chailv-app-v1');
