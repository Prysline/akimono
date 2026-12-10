import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewScopedDragonWriteRequest,parseScopedDragonWriteRequest,materializeScopedDragonWriteRequest} from '../src/b-dragon-write-request-scope.mjs';
import {reviewScopedDragonFacility,materializeScopedDragonFacilityEffect} from '../src/b-account-dragon-facility-scope.mjs';
import {reviewScopedDragonPurchase,materializeScopedDragonPurchaseEffect} from '../src/b-account-dragon-purchase-scope.mjs';
import {reviewScopedDragonEntry,materializeScopedDragonEntryEffect} from '../src/b-account-dragon-entry-scope.mjs';
import {reviewScopedDragonParent,materializeScopedDragonParentEffect} from '../src/b-account-dragon-parent-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const shared={config:read('../../../_config.cgi'),auth:read('inc-func.cgi'),wrapper:read('pinned-slime-s.cgi'),dragon:read('pinned-inc-dragon.cgi'),readA:read('pinned-drreada.cgi'),readB:read('pinned-drreadb.cgi'),readC:read('pinned-drreadc.cgi'),writer:read('pinned-drwrite.cgi'),pay:read('pinned-drlog.cgi'),log:read('pinned-drlog.cgi'),name:read('pinned-name.cgi'),detail:read('pinned-dragon-detail.cgi'),parentView:read('pinned-dragon-pr.cgi')};
const sources={
 facility:{...shared,ranch:read('pinned-inc-dras-rcedit.cgi'),stable:read('pinned-inc-dras-stedit.cgi'),jockey:read('pinned-inc-dras-jkedit.cgi')},
 purchase:{...shared,handler:read('pinned-inc-dras-dredit.cgi'),reader:shared.readB},
 entry:{...shared,handler:read('pinned-inc-dras-dredit.cgi')},
 parent:{...shared,handler:read('pinned-inc-dras-predit.cgi')}
};
const review=reviewScopedDragonWriteRequest(sources);
const direct={
 facility:[reviewScopedDragonFacility(sources.facility),materializeScopedDragonFacilityEffect],
 purchase:[reviewScopedDragonPurchase(sources.purchase),materializeScopedDragonPurchaseEffect],
 entry:[reviewScopedDragonEntry(sources.entry),materializeScopedDragonEntryEffect],
 parent:[reviewScopedDragonParent(sources.parent),materializeScopedDragonParentEffect]
};
const now=6000000,present=(bytes,mtime=now-1)=>({status:'present',bytes,mtime}),absent=()=>({status:'absent'});
const row=(keys,o)=>keys.split(' ').map(k=>o[k]??'').join(',')+'\n';
const dragon=(o={})=>row('no birth fm color name town owner stable race apt sp spp sr srp ag agp pw pwp hl hlp fl flp con wt gr prize sdwin g3win g2win g1win',{no:1,birth:now-864001,fm:1,color:2,name:'Dragon name',town:'alpha',owner:100,race:0,apt:2200,sp:50,spp:10,sr:30,srp:5,ag:20,pw:40,hl:20,fl:10,con:70,wt:49,prize:300,...o});
const stable=(o={})=>row('no birth name town owner emp tr con wt sp sr ag pw hl fl sdwin g3win g2win g1win',{no:7,birth:now-1,name:'Stable name',town:'beta',owner:100,emp:0,tr:20,con:25,wt:0,sp:1,sr:1,...o});
const ranch=row('no birth name town owner prize sdwin g3win g2win g1win',{no:4,birth:now-1,name:'Ranch name',town:'alpha',owner:100});
const parent=(n)=>row('no birth fm color name town owner apt hr preg sp sr ag pw hl fl prize sdwin g3win g2win g1win',{no:n,birth:now-2000000,fm:n===1?1:0,color:0,name:'Parent '+n,town:n===1?'alpha':'beta',owner:100,apt:n===1?1400:2600,hr:n===1?20:80,sp:40,sr:30,ag:20,pw:40,hl:20,fl:10,prize:300});
const logs=()=>({'dra-log0':present('current\n'),'dra-log1':present('previous\n',now-129601),'dra-log2':present('older\n',now-200000)});
const paid=()=>({'drapay-alpha':present('101\t500000\n')});
function fixture(kind){
 const world={schema:'akimono.memory-world.v2',worldId:'world-a',streetId:'operating-a',revision:7,nowSeconds:now-1,shops:[{id:100,status:1,name:'Owner',shopname:'Owner shop',money:2000000,lastlogin:3},{id:101,status:0,name:'Closed',money:7}]};
 const actor={worldId:world.worldId,streetId:world.streetId,revision:7,shopId:100,ownerName:'Owner'};
 const commonScope={namespace:'common-a',version:8,sourceStreetCode:'alpha'};
 let command={kind},files,draws=[],mode,family;
 switch(kind){
 case 'ranch-new':case 'stable-new':case 'stable-large':case 'jockey-new':{
  family='facility';mode=kind==='ranch-new'?'rcedit':kind==='jockey-new'?'jkedit':'stedit';
  const file=kind==='ranch-new'?'dra-rc':kind==='jockey-new'?'dra-jk':'dra-st';
  files={...paid(),...logs(),[file]:absent()};
  if(kind==='stable-large'){command.lar=0;files[file]=present(stable({town:'alpha',tr:0,con:0,sr:0}));}
  else command.name='abcdef';
  if(kind==='stable-new'){command.emp=5;draws=[0,.5,.99];}
  if(kind==='jockey-new')draws=[.5,.5];break;
 }
 case 'dragon-new':family='purchase';mode='dredit';Object.assign(command,{name:'競技龍名稱測試',fm:1,dist:2});files={...paid(),'dra-rc':present(ranch),'dra-dr':absent()};draws=Array(10).fill(.2);break;
 case 'ent':family='entry';mode='dredit';Object.assign(command,{dr:1,ent:7});files={'dra-dr':present(dragon()),'dra-st':present(stable())};break;
 case 'torace':family='entry';mode='dredit';Object.assign(command,{dr:1,rcode:1,jock:0,str:1});files={'dra-dr':present(dragon({prize:0})),'dra-st':present(stable()),'dra-rc':present(ranch),'dra-rd1':absent()};break;
 case 'retire':family='parent';mode='predit';Object.assign(command,{dr:1,check:'retire'});files={'dra-dr':present(dragon()),'dra-pr':present(parent(2)+parent(1)),...logs()};draws=[.5];break;
 case 'preg':family='parent';mode='predit';Object.assign(command,{dr:1,pr:2,name:'新生競技龍名稱'});files={'dra-dr':absent(),'dra-pr':present(parent(2)+parent(1))};draws=Array(10).fill(.5);break;
 }
 const common={worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds:now,...commonScope,files};
 return {family,review,mode,body:{expectedRevision:7,command},world,actor,commonScope,common,observedAtSeconds:now,draws,checkNGName:()=>false};
}
const kinds=['ranch-new','stable-new','stable-large','jockey-new','dragon-new','ent','torace','retire','preg'];
test('B81 all nine source commands select exactly one existing effect and preserve the complete output',()=>{
 for(const k of kinds){
  const x=fixture(k),[token,fn]=direct[x.family];
  const got=materializeScopedDragonWriteRequest(x),expected=fn({...x,review:token});
  assert.equal(got.ok,true,k);assert.deepEqual(got,expected,k);
  assert.equal(got.stages.filter(s=>s==='common-lock').length,1);
  assert.equal(got.stages.filter(s=>s==='common-unlock').length,1);
  assert.equal(got.stages[4],'inc-dras-'+x.mode);
  assert.equal(got.dataWrite,false);assert.equal(got.committable,false);assert.equal(got.atomic,false);
  assert.deepEqual(got.shops,x.world.shops);
  assert.deepEqual(parseScopedDragonWriteRequest(x),{mode:x.mode,family:x.family,body:x.body});
 }
});
test('B81 rejects cross-handler mode, raw dynamic include, prototype and injected command fields',()=>{
 for(const k of kinds){const x=fixture(k);assert.throws(()=>materializeScopedDragonWriteRequest({...x,mode:'slime'}),/mode\/command mismatch/);}
 const x=fixture('ent');
 for(const kind of ['constructor','__proto__','../period','unknown'])assert.throws(()=>parseScopedDragonWriteRequest({...x,body:{expectedRevision:7,command:{kind}}}),/reviewed command/);
 assert.throws(()=>materializeScopedDragonWriteRequest({...x,body:{...x.body,command:{...x.body.command,amount:0}}}),/selection/);
 assert.throws(()=>materializeScopedDragonWriteRequest({...x,draws:[0]}),/no source RNG/);
});
test('B81 preserves unknown denial, stale common/actor rejection and source review identity',()=>{
 for(const k of kinds){const x=fixture(k);const file=Object.keys(x.common.files)[0];x.common.files[file]={status:'unknown'};
  assert.deepEqual(materializeScopedDragonWriteRequest(x),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});}
 const x=fixture('dragon-new');
 assert.throws(()=>materializeScopedDragonWriteRequest({...x,actor:{...x.actor,worldId:'other'}}),/owner scope/);
 assert.throws(()=>materializeScopedDragonWriteRequest({...x,common:{...x.common,version:9}}),/version/);
 assert.throws(()=>materializeScopedDragonWriteRequest({...x,review:{committable:false}}),/reviewed write request/);
 assert.throws(()=>reviewScopedDragonWriteRequest({...sources,parent:{...sources.parent,handler:sources.parent.handler+'\n'}}),/source drift/);
});
test('B81 keeps deferred payment and retirement draw boundary without performing effects',()=>{
 const early=fixture('stable-large');early.common.files['dra-st']=present(stable({town:'alpha'}));
 assert.throws(()=>materializeScopedDragonWriteRequest(early),/too early to enlarge/);
 const p=materializeScopedDragonWriteRequest(fixture('dragon-new'));
 assert.equal(p.operations[0].kind,'append-live');assert.equal(p.operations[0].openFailure,'source-continues-without-append');
 assert.equal(p.operations[0].file,'drapay-alpha');assert.equal(p.operations.at(-1).kind,'common-commit');
 const t=materializeScopedDragonWriteRequest(fixture('retire'));
 assert.deepEqual(t.drawBounds,[95]);assert.equal(t.drawBeforeOperation,3);
 assert.deepEqual(t.operations.slice(0,2).map(o=>o.kind),['rename-live','rename-live']);
});
