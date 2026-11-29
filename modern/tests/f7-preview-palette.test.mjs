import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('../local-ui/style.css',import.meta.url),'utf8');
const html=await readFile(new URL('../local-ui/index.html',import.meta.url),'utf8');
const start=css.indexOf('/* F7: 050330'),end=css.indexOf('/* END F7 palette */',start);
assert.ok(start>=0&&end>start);
const theme=css.slice(start,end);
test('050330 palette retains the supplied source colors and visible selected navigation',()=>{
  assert.match(theme, /color:#302D28;background:#E3DBCD/);
  assert.match(theme, /--link:#4D5B42;--line:#a99d8e;--row:#F0E9DB/);
  assert.match(theme, /table\{background:#b8ad9d\}/);
  assert.match(theme, /tbody tr:nth-child\(even\)>td\{background:#ECE3D4\}/);
  assert.match(theme, /\.menu-main button\.selected,\.menu-sub button\.selected\{\s*background:#4D5B42;color:#f2eadd/);
  assert.match(theme, /outline:2px solid #4D5B42/);
});
test('palette does not add an external resource or alter existing navigation/visibility contracts',()=>{
  assert.doesNotMatch(theme, /url\s*\(|@import|display\s*:|visibility\s*:/i);
  assert.match(css,/\[hidden\]\{display:none!important\}/);
  assert.match(html,/data-tab="market"/);
  assert.match(html,/data-tab="stock"/);
  assert.match(html,/data-tab="shop"/);
});
