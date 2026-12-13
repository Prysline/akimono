import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonOwnerMainView,projectScopedDragonOwnerMainView} from '../src/b-dragon-owner-main-view-scope.mjs';
import {reviewDragonDispatchSources,projectDragonDispatch} from '../src/original-r4-dragon-dispatch.mjs';
const file=p=>fileURLToPath(new URL(p,import.meta.url));
const paths={list:file('./original-perl/pinned-slime-l.cgi'),status:file('./original-perl/pinned-dragon-rd.cgi'),dragon:file('./original-perl/pinned-inc-dragon.cgi'),readA:file('./original-perl/pinned-drreada.cgi'),readB:file('./original-perl/pinned-drreadb.cgi'),readC:file('./original-perl/pinned-drreadc.cgi'),page:file('./original-perl/pinned-street-shop-page.cgi'),time:file('./original-perl/pinned-time.cgi'),config:file('../../_config.cgi'),ranch:file('./original-perl/pinned-dragon-ranch.cgi'),stable:file('./original-perl/pinned-dragon-stable.cgi'),jock:file('./original-perl/pinned-dragon-jock.cgi'),wrapper:file('./original-perl/pinned-slime.cgi'),auth:file('./original-perl/inc-func.cgi'),writer:file('./original-perl/pinned-drwrite.cgi'),training:file('./original-perl/pinned-inc-dr-edit1.cgi'),raceHandler:file('./original-perl/pinned-inc-dr-edit2.cgi')};
const sources=Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,readFileSync(v,'utf8')]));
const review=reviewScopedDragonOwnerMainView(sources),dispatchReview=reviewDragonDispatchSources(sources);
const now=1700000000,world={schema:'akimono.memory-world.v2',worldId:'world-A',streetId:'street-A',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'owner'},{id:101,status:0,name:'closed'},{id:102,status:1,name:'other'}]};
const actor={worldId:world.worldId,streetId:world.streetId,revision:7,kind:'player',shopId:100,ownerName:'owner'};
const absent={status:'absent'},unknown={status:'unknown'},present=bytes=>({status:'present',bytes,mtime:now});
const clock=t=>t===null?absent:present('@DRTIME=('+t.join(',')+');\n1;\n');
const daily=projectDragonDispatch({review:dispatchReview,now,drTime:null}).clock;
const schema={st:'ST',rc:'RC',dra:'DR',pr:'PR',jk:'JK'};
const wire=(k,rows)=>{const fields=sources.dragon.match(new RegExp('@'+schema[k]+'namelist=qw\\(([\\s\\S]*?)\\);'))[1].trim().split(/\s+/);return rows.map(r=>fields.map(k=>r[k]??0).join(',')+'\n').join('');};
const record={no:3,birth:now-172800,name:'龍房',town:'standard',owner:100,fm:0,color:0,emp:2,tr:55,con:50,wt:50,sp:1,sr:1,ag:0,pw:0,hl:0,fl:0,apt:1800,hr:50,prize:100,ahead:50,back:49,race:0};
function input({mode='ranch',before=[now,now,now],after=before,dispatch='none',raceCode=null,files=null,admission=actor}={}){
 const commonScope={namespace:'trusted-global',version:'v17',sourceStreetCode:'standard'};
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation:3,observedAtSeconds:now,requestId:'request-7',...commonScope};
 const primary={ranch:'dra-rc',stable:'dra-st',jock:'dra-jk'}[mode];
 return {review,world,admission,generation:3,observedAtSeconds:now,requestId:scope.requestId,commonScope,mode,
 common:{...scope,files:{'dr-last':clock(after),...(files??{[primary]:absent})}},
 completion:{...scope,beforeVersion:dispatch==='none'?'v17':'v16',beforeClock:clock(before),dispatch,raceCode,outcome:'completed'}};
}
function checked(q){const old=JSON.stringify(q),got=projectScopedDragonOwnerMainView(q);
 assert.equal(got.ok,true);assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);assert.equal(got.sourceTextIsTrustedHtml,false);assert.equal(got.requiresServerProjection,true);
 assert.deepEqual(got.stages,['completed-source-dispatch','main-menu','owner-view','render']);
 assert.deepEqual(got.menu.map(m=>m.mode),['info','rd','rd','ranch','stable','jock']);
 assert.equal(JSON.stringify(q),old);return got;
}
function facilityOracle(mode,files,got){
 const args={mode,now,street:'standard',actorId:100,activeShopIds:[100,102],files};
 const want=JSON.parse(execFileSync('perl',[file('./original-perl/original-r4-dragon-owner-facility-probe.pl'),...['stable','ranch','dragon','readA','readB','time'].map(k=>paths[k]),JSON.stringify(args)],{encoding:'utf8',timeout:10000}));
 assert.deepEqual(got.tables.map(t=>({columns:t.columns,rows:t.rows.map(({cells,imageKey,link})=>({cells,imageKey,link}))})),want.tables);
 assert.deepEqual(got.forms.map(({mode,code,titleKey,submitKey,fields})=>({mode,code,titleKey,submitKey,fields})),want.forms);
 assert.equal(got.intro?.imageKey??null,want.introImage);
}
test('B78 no local facility uses only primary observation, absent differs from unknown, foreign same ID is not owner',()=>{
 for(const mode of ['ranch','stable','jock'])assert.equal(checked(input({mode})).mode,mode);
 const rc=wire('rc',[{...record,town:'foreign'}]);
 const got=checked(input({files:{'dra-rc':present(rc)}})).view;
 facilityOracle('ranch',{rc},got);assert.equal(got.forms[0].mode,'rcedit');
 assert.throws(()=>projectScopedDragonOwnerMainView(input({files:{'dra-rc':present(rc),'dra-dr':absent,'dra-pr':absent}})),/conditional/);
 assert.equal(projectScopedDragonOwnerMainView(input({files:{'dra-rc':unknown}})).ok,false);
 const st=wire('st',Array.from({length:10},(_,i)=>({...record,no:i+1,owner:101})));
 const full=checked(input({mode:'stable',files:{'dra-st':present(st)}})).view;
 facilityOracle('stable',{st},full);assert.equal(full.forms.length,0);
});
test('B78 ranch requires own primary plus dragon and parent observations, retains local owner/order and source links',()=>{
 const rc=wire('rc',[{...record,name:'前'},{...record,no:4,name:'後'},{...record,owner:101,name:'閉店'}]);
 const dra=wire('dra',[{...record,no:5,name:'外街',town:'foreign'},{...record,no:6,name:'自己'},{...record,no:7,name:'他店',owner:102}]);
 const pr=wire('pr',[{...record,no:8,fm:0},{...record,no:9,fm:1,name:'母'},{...record,no:10,fm:1,town:'foreign'}]);
 const f={'dra-rc':present(rc),'dra-dr':present(dra),'dra-pr':present(pr)};
 const got=checked(input({files:f})).view;facilityOracle('ranch',{rc,dra,pr},got);
 assert.equal(got.tables[0].rows[0].cells[0],'後');
 assert.deepEqual(got.tables.find(t=>t.key==='所有競争竜').rows.map(r=>r.link.dr),[6]);
 assert.deepEqual(got.tables.find(t=>t.key==='所有繁殖%1竜').rows.map(r=>r.link.dr),[9]);
 assert.throws(()=>projectScopedDragonOwnerMainView(input({files:{'dra-rc':present(rc)}})),/conditional/);
 assert.equal(projectScopedDragonOwnerMainView(input({files:{...f,'dra-pr':unknown}})).ok,false);
});
test('B78 stable preserves matching boarders from any street in source file order and original maintenance',()=>{
 const st=wire('st',[{...record,no:3,name:'自己廄舍'}]);
 const dra=wire('dra',[{...record,no:5,name:'外龍',town:'foreign',stable:3},{...record,no:6,name:'別房',stable:4},{...record,no:7,name:'閉店龍',owner:101,stable:3}]);
 const got=checked(input({mode:'stable',files:{'dra-st':present(st),'dra-dr':present(dra)}})).view;
 facilityOracle('stable',{st,dra},got);assert.deepEqual(got.tables[1].rows.map(r=>r.cells[0]),['外龍','閉店龍']);
 assert.equal(got.tables[0].rows[0].moneyCells[0].amount,200000);
 assert.throws(()=>projectScopedDragonOwnerMainView(input({mode:'stable',files:{'dra-st':present(st)}})),/conditional/);
});
test('B78 jockey uses original last own record and raw capacity; no unrelated common files',()=>{
 for(const records of [[],Array.from({length:20},(_,i)=>({...record,no:i+1,owner:101})),[{...record,name:'先'},{...record,no:4,name:'後',race:3},{...record,no:5,town:'foreign',name:'外'}]]){
 const jockeyFile=wire('jk',records),got=checked(input({mode:'jock',files:{'dra-jk':present(jockeyFile)}})).view;
 const want=JSON.parse(execFileSync('perl',[file('./original-perl/original-r4-dragon-owner-jockey-probe.pl'),paths.jock,paths.dragon,paths.readA,paths.time,JSON.stringify({now,street:'standard',actorId:100,activeShopIds:[100,102],jockeyFile})],{encoding:'utf8',timeout:10000}));
 assert.deepEqual(got,want);
 }
 assert.throws(()=>projectScopedDragonOwnerMainView(input({mode:'jock',files:{'dra-jk':absent,'dra-dr':absent}})),/exact common/);
});
test('B78 one completed dispatch before owner view including remaining overdue races, not another scheduler',()=>{
 assert.equal(checked(input({before:null,after:daily,dispatch:'initialize'})).dispatch,'initialize');
 const before=[now-1,now-100,now-200];
 assert.equal(checked(input({before,after:[daily[0],before[1],before[2]],dispatch:'training'})).dispatch,'training');
 const prior=[now,now-100000,now-200000],after=[now,prior[1],prior[2]+28800];
 assert.equal(checked(input({mode:'jock',before:prior,after,dispatch:'race',raceCode:1})).dispatchRaceCode,1);
 assert.equal(projectScopedDragonOwnerMainView(input({before:prior,after,dispatch:'race',raceCode:0})).ok,false);
});
test('B78 private adapter rejects guests, inactive actors, untrusted completion, stale scope and dynamic modes',()=>{
 const q=input(),guest={worldId:world.worldId,streetId:world.streetId,revision:7,kind:'guest'};
 for(const admission of [guest,{...actor,ownerName:'wrong'},{...actor,shopId:101,ownerName:'closed'},{...actor,revision:6}])assert.equal(projectScopedDragonOwnerMainView({...q,admission}).code,'OWNER_SESSION_DENIED');
 for(const c of [null,{...q.completion,outcome:'failed'},{...q.completion,beforeClock:unknown},{...q.completion,beforeVersion:'other'}])assert.equal(projectScopedDragonOwnerMainView({...q,completion:c}).ok,false);
 for(const k of ['requestId','namespace','sourceStreetCode','version','generation','revision','observedAtSeconds'])assert.throws(()=>projectScopedDragonOwnerMainView({...q,completion:{...q.completion,[k]:'wrong'}}),/scope/);
 for(const mode of ['info','rd','detail','pr','__proto__'])assert.throws(()=>projectScopedDragonOwnerMainView({...q,mode}),/reviewed private/);
 assert.throws(()=>projectScopedDragonOwnerMainView({...q,review:{}}),/committed world/);
 for(const k of Object.keys(sources))assert.throws(()=>reviewScopedDragonOwnerMainView({...sources,[k]:sources[k]+' '}),/source drift/);
});
