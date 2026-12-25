import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../local-ui/index.html',import.meta.url),'utf8');
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const manifest=JSON.parse(readFileSync(new URL('../local-ui/assets/manifest.json',import.meta.url),'utf8'));
const staff=html.match(/<section id="tab-staff"[\s\S]*?<\/section>/)?.[0]??'';
test('F31 original staff and skin credits remain reachable and retain all source authors and URLs',()=>{
 assert.match(html,/<footer>[\s\S]*?data-tab="staff"[\s\S]*?<\/footer>/);
 assert.match(app,/staff:'開發人員名錄'/);
 for(const name of ['由來','MU','NAYUTA','しず','せんた','アシュ','REFMAP','多夢','師匠田マリ子'])assert.ok(staff.includes(name),name);
 const links=[...staff.matchAll(/<a href="([^"]+)"([^>]+)>/g)];
 assert.deepEqual(links.map(m=>m[1]),['http://akimono.org/','http://mutoys.com/','http://www2.holon.dyndns.org/~musou/','http://www.mogunet.net/~fsm/','http://www.tam-music.com/','http://moe.que.jp/mariko/free/']);
 for(const l of links){assert.match(l[2],/rel="noopener noreferrer"/);assert.match(l[2],/referrerpolicy="no-referrer"/);}
 assert.match(staff,/GPT/);assert.doesNotMatch(staff,/<(?:form|input|iframe|audio|script)\b/);
});
test('F31 guide artwork uses an existing manifest path and remains decorative',()=>{
 assert.ok(manifest.assets['image/kao/kaoguide.png']);
 assert.match(app,/mountSourceRaster\(\$\('staff-guide'\),'image\/kao\/kaoguide.png'/);
 assert.match(staff,/請勿直接從遊戲取出素材使用/);
});
