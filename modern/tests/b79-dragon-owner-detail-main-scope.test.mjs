import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonOwnerDetailMain,projectScopedDragonOwnerDetailMain} from '../src/b-dragon-owner-detail-main-scope.mjs';
import {reviewDragonDispatchSources,projectDragonDispatch} from '../src/original-r4-dragon-dispatch.mjs';
const file=p=>fileURLToPath(new URL(p,import.meta.url));
const paths={detail:file('./original-perl/pinned-dragon-detail.cgi'),pr:file('./original-perl/pinned-dragon-pr.cgi'),dragon:file('./original-perl/pinned-inc-dragon.cgi'),readA:file('./original-perl/pinned-drreada.cgi'),readB:file('./original-perl/pinned-drreadb.cgi'),time:file('./original-perl/pinned-time.cgi'),config:file('../../_config.cgi'),wrapper:file('./original-perl/pinned-slime.cgi'),auth:file('./original-perl/inc-func.cgi'),writer:file('./original-perl/pinned-drwrite.cgi'),training:file('./original-perl/pinned-inc-dr-edit1.cgi'),raceHandler:file('./original-perl/pinned-inc-dr-edit2.cgi')};
const sources=Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,readFileSync(v,'utf8')]));
const review=reviewScopedDragonOwnerDetailMain(sources),dispatchReview=reviewDragonDispatchSources(sources);
const now=1700000000,world={schema:'akimono.memory-world.v2',worldId:'world-A',streetId:'street-A',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'owner'},{id:101,status:0,name:'closed'},{id:102,status:1,name:'other'}]};
const actor={worldId:world.worldId,streetId:world.streetId,revision:7,kind:'player',shopId:100,ownerName:'owner'};
const absent={status:'absent'},unknown={status:'unknown'},present=bytes=>({status:'present',bytes,mtime:now});
const clock=t=>t===null?absent:present('@DRTIME=('+t.join(',')+');\n1;\n');
const daily=projectDragonDispatch({review:dispatchReview,now,drTime:null}).clock;
const schema={st:'ST',dra:'DR',pr:'PR',jk:'JK'};
const wire=(k,rows)=>{const fields=sources.dragon.match(new RegExp('@'+schema[k]+'namelist=qw\\(([\\s\\S]*?)\\);'))[1].trim().split(/\s+/);return rows.map(r=>fields.map(k=>r[k]??0).join(',')+'\n').join('');};
const dragon=(patch={})=>({no:1,name:'龍甲',town:'standard',owner:100,birth:now-86400*11,fm:1,color:4,stable:4,race:0,apt:1400,sp:100,spp:5,sr:81,srp:8,ag:20,agp:3,pw:0,pwp:0,hl:50,hlp:50,fl:33,flp:10,con:115,wt:50,gr:122,prize:300,g1win:2,g2win:1,g3win:3,sdwin:4,hr:88,preg:0,...patch});
const facility=(patch={})=>({no:4,name:'房甲',town:'standard',owner:102,birth:now-86400,race:0,...patch});
function input({mode='detail',dr=1,before=[now,now,now],after=before,dispatch='none',raceCode=null,files=null,admission=actor}={}){
 const commonScope={namespace:'trusted-global',version:'v17',sourceStreetCode:'standard'};
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation:3,observedAtSeconds:now,requestId:'request-7',...commonScope};
 const defaults=mode==='pr'?{'dra-pr':present(wire('pr',[dragon()]))}:{'dra-dr':present(wire('dra',[dragon()])),'dra-st':absent,'dra-jk':absent};
 return {review,world,admission,generation:3,observedAtSeconds:now,requestId:scope.requestId,commonScope,mode,dr,
 common:{...scope,files:{'dr-last':clock(after),...(files??defaults)}},
 completion:{...scope,beforeVersion:dispatch==='none'?'v17':'v16',beforeClock:clock(before),dispatch,raceCode,outcome:'completed'}};
}
function checked(q){const old=JSON.stringify(q),got=projectScopedDragonOwnerDetailMain(q);
 assert.equal(got.ok,true);assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);assert.equal(got.sourceTextIsTrustedHtml,false);assert.equal(got.requiresServerProjection,true);
 assert.deepEqual(got.stages,['completed-source-dispatch','main-menu','owner-detail-view','render']);
 assert.deepEqual(got.menu.map(m=>m.mode),['info','rd','rd','ranch','stable','jock']);
 assert.equal(got.dr,q.dr);assert.equal(JSON.stringify(q),old);return got;
}
function oracle(mode,files,got,dr=1){
 const args={mode,now,street:'standard',actorId:100,activeShopIds:[100,102],dr,files};
 const want=JSON.parse(execFileSync('perl',[file('./original-perl/original-r4-dragon-owner-detail-probe.pl'),paths[mode],paths.dragon,paths.readA,paths.readB,paths.time,paths.config,JSON.stringify(args)],{encoding:'utf8',timeout:10000}));
 const rendered=structuredClone(got);for(const f of rendered.forms)f.advice=f.advice.map(m=>m.key.replace(/%(\d+)/g,(_,i)=>String(m.args[Number(i)-1])));
 assert.deepEqual(rendered,want);
}
test('B79 competition detail reads stable always and jockey only when original race state permits registration',()=>{
 const st=wire('st',[facility({owner:101,no:3}),facility(),facility({town:'foreign',owner:99,no:7})]);
 const jk=wire('jk',[facility({no:6,owner:101}),facility({no:5,race:1}),facility({no:8,race:2}),facility({no:10,town:'foreign',owner:99})]);
 for(const race of [0,1,2,3]){
  const dra=wire('dra',[dragon({race})]),files={'dra-dr':present(dra),'dra-st':present(st),...(race<2?{'dra-jk':present(jk)}:{})};
  const got=checked(input({files})).view;oracle('detail',{dra,st,...(race<2?{jk}:{})},got);
  assert.equal(got.bars.length,9);assert.equal(got.summary.cells[4],'房甲');
  assert.deepEqual(got.forms.map(f=>f.code),race<2?['ent','torace','retire']:[]);
  if(race<2){assert.deepEqual(got.forms[0].fields[0].options.map(x=>x.value),[null,4,7]);assert.deepEqual(got.forms[1].fields[1].options.map(x=>x.value),[0,null,5,10]);}
  assert.throws(()=>projectScopedDragonOwnerDetailMain(input({files:{'dra-dr':present(dra)}})),/conditional/);
  assert.throws(()=>projectScopedDragonOwnerDetailMain(input({files:race<2?{'dra-dr':present(dra),'dra-st':present(st)}:{...files,'dra-jk':present(jk)}})),/conditional/);
 }
});
test('B79 parent reads only its parent file, original male slots and strict cooldown remain unchanged',()=>{
 for(const elapsed of [3*86400-1,3*86400,3*86400+1]){
  const pr=wire('pr',[dragon({preg:now-elapsed}),dragon({no:2,fm:0,town:'foreign',owner:99}),dragon({no:3,fm:0,owner:101})]);
  const got=checked(input({mode:'pr',files:{'dra-pr':present(pr)}})).view;oracle('pr',{pr},got);
  assert.equal(got.bars.length,7);assert.deepEqual(got.forms.map(f=>f.code),elapsed>3*86400?['preg']:[]);
  if(got.forms.length)assert.deepEqual(got.forms[0].fields[1].options.map(x=>x.value),[2,null]);
 }
 assert.throws(()=>projectScopedDragonOwnerDetailMain(input({mode:'pr',files:{'dra-pr':present(wire('pr',[dragon()])),'dra-dr':absent}})),/exact common/);
});
test('B79 retains B47 duplicate global ID and missing/foreign/other owner or male parent refusal',()=>{
 for(const mode of ['detail','pr']){
  const key=mode==='detail'?'dra':'pr',f=mode==='detail'?'dra-dr':'dra-pr';
  for(const rows of [[dragon(),dragon({town:'foreign',owner:99})],[dragon({town:'foreign'})],[dragon({owner:102})],[dragon({no:2})],...(mode==='pr'?[[dragon({fm:0})]]:[])]){
   assert.throws(()=>projectScopedDragonOwnerDetailMain(input({mode,files:{[f]:present(wire(key,rows))}})),/bad request/);
  }
  assert.throws(()=>projectScopedDragonOwnerDetailMain(input({mode,files:{[f]:absent}})),/bad request/);
 }
 const dra=wire('dra',[dragon(),dragon({no:2,name:'乙龍',race:2})]);
 const got=checked(input({dr:2,files:{'dra-dr':present(dra),'dra-st':absent}})).view;oracle('detail',{dra},got,2);assert.equal(got.summary.cells[0],'乙龍');
});
test('B79 uses completed clock, does not redispatch remaining due race and does not read retired dragon from pre-state',()=>{
 assert.equal(checked(input({before:null,after:daily,dispatch:'initialize'})).dispatch,'initialize');
 const before=[now-1,now-100,now-200],after=[daily[0],before[1],before[2]];
 assert.equal(checked(input({before,after,dispatch:'training'})).dispatch,'training');
 assert.throws(()=>projectScopedDragonOwnerDetailMain(input({before,after,dispatch:'training',files:{'dra-dr':absent}})),/bad request/);
 const prior=[now,now-100000,now-200000],post=[now,prior[1],prior[2]+28800];
 assert.equal(checked(input({mode:'pr',before:prior,after:post,dispatch:'race',raceCode:1})).dispatchRaceCode,1);
 assert.equal(projectScopedDragonOwnerDetailMain(input({before:prior,after:post,dispatch:'race',raceCode:0})).ok,false);
});
test('B79 rejects unobserved auxiliary files, stale completion, invalid target and unauthorized actor',()=>{
 const q=input(),guest={worldId:world.worldId,streetId:world.streetId,revision:7,kind:'guest'};
 for(const admission of [guest,{...actor,ownerName:'wrong'},{...actor,shopId:101,ownerName:'closed'},{...actor,revision:6}])assert.equal(projectScopedDragonOwnerDetailMain({...q,admission}).code,'OWNER_SESSION_DENIED');
 for(const k of ['dra-dr','dra-st','dra-jk','dr-last'])assert.equal(projectScopedDragonOwnerDetailMain({...q,common:{...q.common,files:{...q.common.files,[k]:unknown}}}).ok,false);
 for(const c of [null,{...q.completion,outcome:'failed'},{...q.completion,beforeClock:unknown},{...q.completion,beforeVersion:'other'}])assert.equal(projectScopedDragonOwnerDetailMain({...q,completion:c}).ok,false);
 for(const k of ['requestId','namespace','sourceStreetCode','version','generation','revision','observedAtSeconds'])assert.throws(()=>projectScopedDragonOwnerDetailMain({...q,completion:{...q.completion,[k]:'wrong'}}),/scope/);
 for(const dr of [0,-1,'1',1.5])assert.throws(()=>projectScopedDragonOwnerDetailMain({...q,dr}),/target/);
 for(const mode of ['info','rd','ranch','stable','jock','__proto__'])assert.throws(()=>projectScopedDragonOwnerDetailMain({...q,mode}),/target/);
 assert.throws(()=>projectScopedDragonOwnerDetailMain({...q,review:{}}),/committed world/);
 for(const k of Object.keys(sources))assert.throws(()=>reviewScopedDragonOwnerDetailMain({...sources,[k]:sources[k]+' '}),/source drift/);
});
