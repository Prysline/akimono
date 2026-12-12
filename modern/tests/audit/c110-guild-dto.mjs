// C110: actual B pinned Perl guild hall -> B DTO -> exact F53 renderer; controlled DOM only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const [b,f]=process.argv.slice(2).map(p=>resolve(p));
const read=(root,p)=>readFileSync(resolve(root,p),'utf8');
const dir=resolve(b,'modern/tests/original-perl');
const {reviewGuildHall,projectGuildHall}=await import(pathToFileURL(resolve(b,'modern/src/original-r4-guild-hall-view.mjs')).href);
const sources=Object.fromEntries(Object.entries({hall:'pinned-gd.cgi',menu:'pinned-inc-gd.cgi',page:'pinned-street-shop-page.cgi',time:'pinned-time.cgi'}).map(([k,n])=>[k,read(dir,n)]));
const review=reviewGuildHall(sources);
const app=read(f,'modern/local-ui/app.js'),html=read(f,'modern/local-ui/index.html');
const start=app.indexOf('function sourceGuildModel('),end=app.indexOf('function syncSourceGuild(');
assert.ok(start>=0&&end>start);
const node=tag=>({tag,children:[],textContent:'',append(...n){this.children.push(...n)},replaceChildren(){this.children=[]}});
const flat=n=>[n,...n.children.flatMap(flat)];
const {sourceGuildModel,renderSourceGuild}=new Function('document','mountSourceRaster',app.slice(start,end)+';return {sourceGuildModel,renderSourceGuild}')({createElement:node},(p,path)=>{const n=node('img');n.src=path;p.append(n);return n});
const detail={member:'會員',comment:'方針',url:'https://example.invalid',leadt:'std',leader:1,representative:2};
const guild=(code,money,d=detail)=>({code,name:code,money,dealrate:123,feerate:34,income:120,outgo:51,atk:1234,def:-35,detail:d});
const base={street:'std',guest:false,actorId:1,shops:[{id:1,shopname:'甲',guild:'a'},{id:2,shopname:'乙',guild:'a'},{id:3,shopname:'丙',guild:'a'},{id:4,shopname:'丁',guild:''},{id:5,shopname:'戊',guild:'pending'}],guilds:[guild('a',100),guild('b',100),guild('c',-10),guild('d',101,null)],now:1700000000,boardMtime:1699999000,dominion:'b',battleEnd:1699998997,lastTime:1699999000,mobile:false,page:0};
function compare(patch){
 const input={...base,...patch}, before=structuredClone(input);
 const p=spawnSync('perl',[resolve(dir,'original-r4-guild-hall-probe.pl')],{input:JSON.stringify(input),encoding:'utf8'});
 assert.equal(p.status,0,p.stderr);const original=JSON.parse(p.stdout);
 const snapshot={...input,guilds:original.order.map(c=>input.guilds.find(g=>g.code===c))},saved=structuredClone(snapshot);
 const hall=projectGuildHall({...snapshot,review});
 assert.deepEqual(hall.menu,original.menu);assert.equal(hall.mode,original.mode);
 assert.deepEqual(hall.rows,original.rows);assert.deepEqual(hall.pageInfo??[],original.page);
 assert.equal(hall.commandsVisible,!!original.commands);assert.equal(hall.battleSeconds,original.battle);
 assert.deepEqual(original.writes,hall.repairNeededCodes.length?['Lock','MakeGuildFile','WriteGuildData','DataWrite','RenewLog','DataCommitOrAbort','UnLock']:[]);
 assert.deepEqual(snapshot,saved);assert.deepEqual(input,before);assert.equal(hall.committable,false);
 return hall;
}
function inspect(hall){
 const model=sourceGuildModel({hall});assert.ok(model,'actual source DTO must be renderable');
 const {committable,repairNeededCodes,...publicHall}=hall;
 assert.deepEqual(model,publicHall);assert.ok(!Object.hasOwn(model,'repairNeededCodes'));
 const p=node('div');renderSourceGuild(p,model);const a=flat(p);
 assert.deepEqual(a.filter(n=>n.tag==='button').slice(0,hall.menu.length).map(n=>n.textContent),hall.menu.map(m=>m.label));
 assert.ok(a.filter(n=>n.tag==='button').every(n=>n.disabled));
 assert.ok(!a.some(n=>['a','form','script'].includes(n.tag)));
 assert.deepEqual(a.filter(n=>n.tag==='td'&&/^No\./.test(n.textContent)).map(n=>n.textContent),hall.rows.map(r=>'No.'+r.rank));
 for(const r of hall.rows){
  assert.ok(a.some(n=>n.textContent==='資金 '+r.money+' G'+(r.deficit?'（赤字）':'')));
  assert.ok(a.some(n=>n.textContent===r.comment));
  assert.ok(a.some(n=>n.textContent==='攻擊 '+r.attackWidth));assert.ok(a.some(n=>n.textContent==='防禦 '+r.defenseWidth));
 }
 assert.equal(a.filter(n=>n.src==='image/guildprize.png').length,hall.rows.filter(r=>r.dominion).length);
 assert.ok(a.filter(n=>n.tag==='img'&&n.width!==undefined).every(n=>n.width>0&&n.width<=100));
 assert.equal(a.some(n=>n.tag==='table'),hall.mode!=='forming');
 if(hall.battleSeconds!==null)assert.ok(a.some(n=>n.textContent==='公會對抗戰結束剩餘時間（來源秒數）：'+hall.battleSeconds));
 assert.equal(a.some(n=>n.textContent.includes('公會指令尚待')),hall.commandsVisible);
 return model;
}
test('C110 exact B guild source oracle and DTO through F53 role and page rendering',t=>{
 const cases=[['guest',{guest:true,actorId:null}],...Array.from({length:5},(_,i)=>['actor'+(i+1),{actorId:i+1}]),['own missing',{guilds:[guild('a',100,null),guild('b',90)]}],['outsider missing',{actorId:4,guilds:[guild('a',100,null),guild('b',90)]}],['empty',{actorId:4,guilds:[],battleEnd:0}]];
 const many=Array.from({length:30},(_,i)=>guild('g'+i,i===29?1000:i,i===29?null:detail));
 for(const mobile of [true,false])for(const page of [-2,0,1,99])cases.push(['page '+mobile+' '+page,{actorId:4,guilds:many,mobile,page,battleEnd:0}]);
 for(const [name,patch] of cases){
  const hall=compare(patch);inspect(hall);
  t.diagnostic('C110_GUILD '+JSON.stringify({name,mode:hall.mode,menu:hall.menu.map(m=>m.route+':'+m.query),page:hall.pageInfo,ranks:hall.rows.map(r=>r.rank),repairCount:hall.repairNeededCodes.length,committable:false}));
 }
 assert.ok(html.includes('id="guild-tab" disabled'));
});
test('C110 actual source guild DTO tampering fails closed, no repair authority',()=>{
 const hall=compare({actorId:4});inspect(hall);
 // The existing Perl HTML extractor intentionally only parses plain text comments.
 // Separate renderer-only test: opaque markup remains text, not a DOM element.
 const opaque={...hall,rows:hall.rows.map((r,i)=>i===0?{...r,comment:'<script>opaque</script>'}:r)};
 inspect(opaque);
 for(const bad of [{...hall,committable:true},{...hall,menu:[...hall.menu,{route:'evil',label:'x',query:''}]},{...hall,rows:hall.rows.map((r,i)=>i===0?{...r,rank:999}:r)}]){
  assert.equal(sourceGuildModel({hall:bad}),null);
  const p=node('div');p.append(node('span'));renderSourceGuild(p,sourceGuildModel({hall:bad}));assert.equal(p.children.length,0);
 }
});
