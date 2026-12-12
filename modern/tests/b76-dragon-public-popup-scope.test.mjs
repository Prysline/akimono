import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonPublicPopup,projectScopedDragonPublicPopup} from '../src/b-dragon-public-popup-scope.mjs';
const file=p=>fileURLToPath(new URL(p,import.meta.url));
const paths={list:file('./original-perl/pinned-slime-l.cgi'),status:file('./original-perl/pinned-dragon-rd.cgi'),dragon:file('./original-perl/pinned-inc-dragon.cgi'),readA:file('./original-perl/pinned-drreada.cgi'),readB:file('./original-perl/pinned-drreadb.cgi'),readC:file('./original-perl/pinned-drreadc.cgi'),page:file('./original-perl/pinned-street-shop-page.cgi'),time:file('./original-perl/pinned-time.cgi'),config:file('../../_config.cgi')};
const sources=Object.fromEntries(Object.entries({...paths,auth:file('./original-perl/inc-func.cgi'),writer:file('./original-perl/pinned-drwrite.cgi')}).map(([k,v])=>[k,readFileSync(v,'utf8')]));
const review=reviewScopedDragonPublicPopup(sources),probe=file('./original-perl/original-r4-dragon-public-view-probe.pl');
const now=1700000000,world={schema:'akimono.memory-world.v2',worldId:'world-A',streetId:'street-A',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'owner'},{id:101,status:0,name:'closed'}]};
const admission={worldId:world.worldId,streetId:world.streetId,revision:world.revision,kind:'guest'},player={...admission,kind:'player',shopId:100,ownerName:'owner'};
const generation=3,commonScope={namespace:'trusted-global',version:'v17',sourceStreetCode:'standard'};
const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation,observedAtSeconds:now,...commonScope};
const absent={status:'absent'},unknown={status:'unknown'},present=bytes=>({status:'present',bytes,mtime:now-1});
const input=(mode,files,patch={})=>({review,world,admission,generation,observedAtSeconds:now,commonScope,mode,common:{...scope,files,...(mode==='rc'?{townNames:{standard:'標準街',foreign:'外街'}}:{})},...patch});
const schemas={dra:'DR',pr:'PR',rc:'RC',st:'ST',jk:'JK',race:'RD'};
const wire=(mode,rows)=>{const m=sources.dragon.match(new RegExp('@'+schemas[mode]+'namelist=qw\\(([\\s\\S]*?)\\);'));const fields=m[1].trim().split(/\s+/);return rows.map(r=>fields.map(k=>r[k]??0).join(',')+'\n').join('');};
const base={birth:now-86400,fm:0,color:0,town:'standard',owner:100,apt:1400,sp:20,sr:50,ag:100,pw:0,con:75,wt:70,hl:33,fl:100,prize:0,g1win:0,g2win:0,g3win:0,sdwin:0};
function compare(req,patch={}){
 const before=JSON.stringify(req),got=projectScopedDragonPublicPopup(req);
 assert.equal(got.ok,true);assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);
 assert.equal(got.sourceTextIsTrustedHtml,false);assert.equal(got.requiresServerProjection,true);
 assert.deepEqual(got.scope,scope);assert.equal(JSON.stringify(req),before);
 assert.deepEqual(got.stages,['inc-dragon','street-read','guest-allowed-auth','popup-view','render']);
 const raw={now,street:'standard',activeShopIds:[100],townNames:{standard:'標準街',foreign:'外街'},files:{},mobile:req.mobile??false,page:req.page??0,code:req.code??0,drTime:null,mode:req.mode,...patch};
 const want=JSON.parse(execFileSync('perl',[probe,...Object.values(paths),JSON.stringify(raw)],{encoding:'utf8',timeout:10000}));
 assert.deepEqual(got.view,want);return got.view;
}
test('B76 slime-l schedule reads absent or existing clock without triggering initialization or due mutation',()=>{
 const empty=compare(input('sche',{'dr-last':absent}));
 assert.equal(empty.clockRows.length,0);assert.deepEqual(empty.raceGroups.map(g=>g.rows.length),[12,12]);
 const times=[now-10,now,now+20];
 const got=compare(input('sche',{'dr-last':present('@DRTIME=('+times.join(',')+');\n1;\n')},{admission:player}),{drTime:times});
 assert.equal(got.clockRows.length,3);
 compare(input('sche',{'dr-last':present('@DRTIME=(0,1,2);\n1;\n')}),{drTime:[0,1,2]});
});
test('B76 public lists preserve source stale-owner policy, source slots, desktop/mobile and scope',()=>{
 const keys={dra:'dra-dr',pr:'dra-pr',rc:'dra-rc',st:'dra-st',jk:'dra-jk'};
 const rows=[{...base,no:1,name:'失效',owner:101,prize:100,g1win:2},{...base,no:2,name:'有效'},{...base,no:3,name:'外街',town:'foreign',owner:101}];
 for(const [mode,key] of Object.entries(keys)){
  compare(input(mode,{[key]:absent}));
  const data=wire(mode,rows);
  const got=compare(input(mode,{[key]:present(data)},{mobile:true,page:0}),{files:{[mode]:data}});
  assert.equal(got.rows.length,mode==='dra'?3:2);
 }
});
test('B76 race detail selects exact race code and joins current dragon records in frozen source order',()=>{
 const dragons=wire('dra',[{...base,no:1,name:'最新甲',owner:101},{...base,no:2,name:'最新乙',fm:1}]);
 const race='2,3,1\n'+wire('race',[{...base,no:4,dr:2,name:'舊乙'},{...base,no:1,dr:99,name:'缺資料'},{...base,no:3,dr:1,name:'舊甲'}]);
 const got=compare(input('rd',{'dra-rd1':present(race),'dra-dr':present(dragons)},{code:1}),{files:{race,dra:dragons}});
 assert.deepEqual(got.rows.map(r=>r.cells[0]),['最新乙','最新甲']);
 compare(input('rd',{'dra-rd0':absent,'dra-dr':absent}));
});
test('B76 refuses unknown rather than absent, noncanonical clocks, incomplete or unexpected file sets',()=>{
 const q=input('sche',{'dr-last':unknown});
 assert.equal(projectScopedDragonPublicPopup(q).ok,false);
 assert.equal(projectScopedDragonPublicPopup({...q,common:null}).ok,false);
 assert.throws(()=>projectScopedDragonPublicPopup(input('sche',{'dr-last':present('')})),/canonical/);
 assert.throws(()=>projectScopedDragonPublicPopup(input('sche',{'dr-last':present('@DRTIME=(1,2,3);\n1;\n\n')})),/canonical/);
 assert.throws(()=>projectScopedDragonPublicPopup(input('rd',{'dra-rd1':absent,'dra-dr':absent},{code:0})),/exact common file/);
 assert.throws(()=>projectScopedDragonPublicPopup(input('dra',{'dra-dr':absent,'dra-pr':absent})),/exact common file/);
 assert.equal(projectScopedDragonPublicPopup(input('rd',{'dra-rd0':absent,'dra-dr':unknown})).ok,false);
});
test('B76 rejects forged review, wrong guest/player, stale revision/generation/namespace/street and raw dynamic dispatch',()=>{
 const q=input('dra',{'dra-dr':absent});
 assert.throws(()=>projectScopedDragonPublicPopup({...q,review:{}}),/current committed world/);
 for(const k of Object.keys(sources))assert.throws(()=>reviewScopedDragonPublicPopup({...sources,[k]:sources[k]+' '}),/source drift/);
 for(const a of [{...admission,shopId:100},{...player,shopId:101,ownerName:'closed'},{...player,ownerName:'wrong'},{...player,revision:6},{...player,streetId:'other'}])assert.equal(projectScopedDragonPublicPopup({...q,admission:a}).code,'OWNER_SESSION_DENIED');
 for(const [k,v] of Object.entries({revision:6,generation:2,namespace:'other',version:'v16',sourceStreetCode:'foreign',observedAtSeconds:now+1,worldId:'world-B'}))assert.throws(()=>projectScopedDragonPublicPopup({...q,common:{...q.common,[k]:v}}),/scope|version|street/);
 for(const mode of ['status','info','ReadDragon','constructor','__proto__'])assert.throws(()=>projectScopedDragonPublicPopup({...q,mode}),/reviewed popup mode/);
});
