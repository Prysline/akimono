import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonMainView,projectScopedDragonMainView} from '../src/b-dragon-main-view-scope.mjs';
import {reviewDragonDispatchSources,projectDragonDispatch} from '../src/original-r4-dragon-dispatch.mjs';
const file=p=>fileURLToPath(new URL(p,import.meta.url));
const paths={list:file('./original-perl/pinned-slime-l.cgi'),status:file('./original-perl/pinned-dragon-rd.cgi'),dragon:file('./original-perl/pinned-inc-dragon.cgi'),readA:file('./original-perl/pinned-drreada.cgi'),readB:file('./original-perl/pinned-drreadb.cgi'),readC:file('./original-perl/pinned-drreadc.cgi'),page:file('./original-perl/pinned-street-shop-page.cgi'),time:file('./original-perl/pinned-time.cgi'),config:file('../../_config.cgi')};
const sources=Object.fromEntries(Object.entries({...paths,info:file('./original-perl/pinned-dragon-info.cgi'),wrapper:file('./original-perl/pinned-slime.cgi'),auth:file('./original-perl/inc-func.cgi'),writer:file('./original-perl/pinned-drwrite.cgi'),training:file('./original-perl/pinned-inc-dr-edit1.cgi'),raceHandler:file('./original-perl/pinned-inc-dr-edit2.cgi')}).map(([k,v])=>[k,readFileSync(v,'utf8')]));
const review=reviewScopedDragonMainView(sources),dispatchReview=reviewDragonDispatchSources(sources);
const now=1700000000,world={schema:'akimono.memory-world.v2',worldId:'world-A',streetId:'street-A',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'owner'},{id:101,status:0,name:'closed'}]};
const admission={worldId:world.worldId,streetId:world.streetId,revision:world.revision,kind:'guest'},player={...admission,kind:'player',shopId:100,ownerName:'owner'};
const absent={status:'absent'},unknown={status:'unknown'},present=bytes=>({status:'present',bytes,mtime:now});
const clock=t=>t===null?absent:present('@DRTIME=('+t.join(',')+');\n1;\n');
const daily=projectDragonDispatch({review:dispatchReview,now,drTime:null}).clock;
function input({mode='info',code=0,before=[now,now,now],after=before,dispatch='none',raceCode=null,files=null,actor=admission,mobile=false,page=0}={}){
 const commonScope={namespace:'trusted-global',version:'v17',sourceStreetCode:'standard'};
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation:3,observedAtSeconds:now,requestId:'request-7',...commonScope};
 const f=files??(mode==='rd'?{['dra-rd'+code]:absent,['dra-rlog'+code]:absent}:{'dra-log0':absent,'dra-log1':absent});
 return {review,world,admission:actor,generation:3,observedAtSeconds:now,requestId:scope.requestId,commonScope,mode,code,mobile,page,
   common:{...scope,files:{'dr-last':clock(after),...f}},
   completion:{...scope,beforeVersion:dispatch==='none'?'v17':'v16',beforeClock:clock(before),dispatch,raceCode,outcome:'completed'}};
}
function checked(q){
 const old=JSON.stringify(q),got=projectScopedDragonMainView(q);
 assert.equal(got.ok,true);assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);
 assert.equal(got.sourceTextIsTrustedHtml,false);assert.equal(got.requiresServerProjection,true);
 assert.deepEqual(got.stages,['completed-source-dispatch','main-menu','view','render']);assert.equal(JSON.stringify(q),old);
 return got;
}
const newsProbe=file('./original-perl/original-r4-dragon-news-probe.pl'),viewProbe=file('./original-perl/original-r4-dragon-public-view-probe.pl');
test('B77 completed main news preserves default mode, source log generations/order and guest menu',()=>{
 const a='1700000009\t2\t<b>重賞</b>\n1700000001\t0\t甲\n',b='1700000002\t1\t乙🐉';
 const q=input({mode:'',files:{'dra-log0':present(a),'dra-log1':present(b)}});
 const got=checked(q);assert.equal(got.mode,'info');assert.equal(got.dispatch,'none');
 const want=JSON.parse(execFileSync('perl',[newsProbe,file('./original-perl/pinned-dragon-info.cgi'),paths.page,paths.time,paths.config,JSON.stringify({log0:a,log1:b,mobile:false,page:0})],{encoding:'utf8',timeout:10000}));
 assert.deepEqual(got.view.popups,want.popups);assert.deepEqual(got.view.pageInfo,want.pageInfo);
 assert.deepEqual(got.view.entries.map(({timestamp,type,...row})=>row),want.entries);
 assert.deepEqual(got.menu.map(x=>[x.mode,x.code]),[['info',0],['rd',0],['rd',1]]);
 assert.equal(checked(input()).view.empty,true);
 assert.equal(checked(input({mode:'0'})).mode,'info');
});
test('B77 main race status reads selected committed race snapshot and commentary, not popup current dragons',()=>{
 const schema=sources.dragon.match(/@RDnamelist=qw\(([\s\S]*?)\);/)[1].trim().split(/\s+/);
 const row={no:1,dr:7,name:'登錄龍',birth:now-86400,fm:0,color:0,rcname:'牧場',stname:'廄舍',jkname:'騎手',prize:23,strate:4,pop:1,time:125,lose:'PRIVATE'};
 const race='2,1,1\n'+schema.map(k=>row[k]??0).join(',')+'\n',commentary='<b>実況</b>\n';
 const times=[now,now+3600,now+7200];
 const q=input({mode:'rd',code:1,before:times,after:times,actor:player,files:{'dra-rd1':present(race),'dra-rlog1':present(commentary)}});
 const got=checked(q);assert.deepEqual(got.menu.map(x=>x.mode),['info','rd','rd','ranch','stable','jock']);
 const want=JSON.parse(execFileSync('perl',[viewProbe,...Object.values(paths),JSON.stringify({mode:'status',now,street:'standard',activeShopIds:[100],townNames:{},files:{race,commentary},mobile:false,page:0,code:1,drTime:times})],{encoding:'utf8',timeout:10000}));
 assert.deepEqual(got.view,want);assert.equal(got.view.sourceCommentary,commentary);assert.equal(JSON.stringify(got.view).includes('PRIVATE'),false);
});
test('B77 initial clock and training priority require completed source clock, even if another race stays overdue',()=>{
 assert.equal(checked(input({before:null,after:daily,dispatch:'initialize'})).dispatch,'initialize');
 const before=[now-1,now-100,now-200],after=[daily[0],before[1],before[2]];
 assert.equal(checked(input({before,after,dispatch:'training'})).dispatch,'training');
 assert.equal(projectScopedDragonMainView(input({before,after:[daily[0],daily[1],before[2]],dispatch:'training'})).ok,false);
 assert.equal(projectScopedDragonMainView(input({before:null,after:[now,now,now],dispatch:'initialize'})).ok,false);
});
test('B77 both due selects major once, post-clock can remain overdue, display selection independent of dispatched race',()=>{
 const before=[now,now-100000,now-200000],after=[before[0],before[1],before[2]+28800];
 const q=input({mode:'rd',code:0,before,after,dispatch:'race',raceCode:1});
 assert.equal(checked(q).dispatchRaceCode,1);assert.ok(after[2]<now);
 assert.equal(projectScopedDragonMainView({...q,completion:{...q.completion,raceCode:0}}).ok,false);
 assert.equal(projectScopedDragonMainView(input({before,after:[now,before[1]+7200,after[2]],dispatch:'race',raceCode:1})).ok,false);
 const regular=[now,now-1,now];
 for(const next of [regular[1]+7200,regular[1]+21600,regular[1]+172800,daily[1]])assert.equal(checked(input({before:regular,after:[now,next,now],dispatch:'race',raceCode:0})).dispatchRaceCode,0);
});
test('B77 rejects incomplete or stale completion, unknown/missing clock and wrong file set',()=>{
 const q=input();
 for(const c of [null,{...q.completion,outcome:'failed'},{...q.completion,beforeClock:unknown},{...q.completion,beforeVersion:'stale'},{...q.completion,dispatch:'training'}])assert.equal(projectScopedDragonMainView({...q,completion:c}).ok,false);
 assert.equal(projectScopedDragonMainView({...q,common:{...q.common,files:{...q.common.files,'dr-last':absent}}}).ok,false);
 assert.equal(projectScopedDragonMainView({...q,common:{...q.common,files:{...q.common.files,'dra-log0':unknown}}}).ok,false);
 assert.throws(()=>projectScopedDragonMainView({...q,common:{...q.common,files:{...q.common.files,'dra-log2':absent}}}),/exact common/);
 assert.throws(()=>projectScopedDragonMainView({...q,common:{...q.common,files:{...q.common.files,'dr-last':present('')}}}),/canonical/);
 for(const [k,v] of Object.entries({requestId:'other',generation:2,revision:6,version:'v16',namespace:'other',observedAtSeconds:now+1,sourceStreetCode:'foreign'})){
  assert.throws(()=>projectScopedDragonMainView({...q,completion:{...q.completion,[k]:v}}),/scope/);
  assert.throws(()=>projectScopedDragonMainView({...q,common:{...q.common,[k]:v}}),/scope/);
 }
});
test('B77 refuses forged review, inactive or wrong actor, and private/dynamic routes',()=>{
 const q=input();
 assert.throws(()=>projectScopedDragonMainView({...q,review:{}}),/committed world/);
 for(const k of Object.keys(sources))assert.throws(()=>reviewScopedDragonMainView({...sources,[k]:sources[k]+' '}),/source drift/);
 for(const a of [{...player,ownerName:'wrong'},{...player,shopId:101,ownerName:'closed'},{...admission,shopId:100},{...player,revision:6}])assert.equal(projectScopedDragonMainView({...q,admission:a}).code,'OWNER_SESSION_DENIED');
 for(const mode of ['sche','ranch','stable','jock','ReadDragon','__proto__'])assert.throws(()=>projectScopedDragonMainView({...q,mode}),/reviewed main mode/);
});
