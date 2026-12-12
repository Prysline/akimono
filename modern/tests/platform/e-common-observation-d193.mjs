// Controlled D193 fixture adapted from modern/tests/d193-common-box-recovery.test.mjs
// at d615b87c8576edaffe5d9ab215286fcde82e1b0c. No production provider.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createCommonBoxPublisher} from '../../src/r4-common-box-publisher.mjs';
const cwd=new URL('../original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
import {createCommonNamespaceObservationReader} from '../../src/platform/common-namespace-observation.mjs';
import {createSourceStreetIdentityReader} from '../../src/platform/source-street-identity.mjs';
const worlds={street:'11111111-1111-4111-8111-111111111111',other:'22222222-2222-4222-8222-222222222222'};
const namespace='anchor-fixture',now=1000000,key=Buffer.alloc(32,42);
function fixture(t){
 const parent=fs.mkdtempSync(path.join(os.tmpdir(),'e-d193-observation-'));t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
 const directory=path.join(parent,'global'),anchorFile=path.join(parent,'external-anchor.json'),pointer=path.join(directory,'current.json'),lock=path.join(directory,'common.lock');
 const settings={failure:null,reads:0,advances:0,contexts:0};
 // Test-only independently retained anchor. This is NOT the production
 // durable CAS provider and makes no cross-process or hostile rollback claim.
 function readPoint(){return fs.existsSync(anchorFile)?JSON.parse(fs.readFileSync(anchorFile,'utf8')):null;}
 function anchor(){return {
  read(ns){assert.equal(ns,namespace);settings.reads++;return readPoint();},
  advance({namespace:ns,expected,next}){
   assert.equal(ns,namespace);assert.deepEqual(expected,readPoint());assert.equal(next.version,expected===null?0:expected.version+1);settings.advances++;
   if(settings.failure==='reject')return false;
   if(settings.failure==='lie')return true;
   fs.writeFileSync(anchorFile,JSON.stringify(next));
   if(settings.failure==='lost-response')throw new Error('controlled lost response');
   return true;
  }
 };}
 function open(street,createFresh=false,overrides={}){
  return createCommonBoxPublisher({directory,namespace,key,sources,createFresh,anchor:anchor(),localize:k=>k,readContext({version}){
   settings.contexts++;
   const shopname=street==='street'?'A':'B',ownerName=street+'-owner',worldId=worlds[street];
   const world={schema:'akimono.memory-world.v2',worldId,streetId:'standard-street',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:ownerName,shopname}]};
   const actor={worldId,streetId:world.streetId,revision:7,shopId:100,ownerName};
   const f=name=>({status:'present',sha256:'a'.repeat(64),mtime:now,shops:[{id:100,name}]});
   const directory={status:'present',namespace,version,otherDir:['street','other'],entries:[{code:'street',label:'A',file:f('A')},{code:'other',label:'B',file:f('B')}]};
   return {world,actor,sourceStreetCode:street,directory};
  },...overrides});
 }
 const a=open('street',true),b=open('other');
 const run=(port,v,command)=>port.runPostal({expectedVersion:v,body:{expectedRevision:7,command}});
 const send=(port=a,v=0)=>run(port,v,{kind:'send',toTown:'other',toId:100,title:'',msg:'hello'});
 return {a,b,open,run,send,settings,directory,anchorFile,pointer,lock,readPoint};
}


test('E observation consumes actual D193 authenticated points and propagates the recovery fence',t=>{
 const f=fixture(t);
 const bindings=Object.entries(worlds).map(([code,worldId])=>({operatingStreetId:'street-'+code,worldId,scriptName:'/game/'+code+'/main.cgi'}));
 const otherDirs=bindings.map(({operatingStreetId})=>({operatingStreetId,otherDir:['street','other']}));
 const identity=createSourceStreetIdentityReader({bindings,otherDirs,readActiveStreet(id){
  const row=bindings.find(x=>x.operatingStreetId===id);
  return {...{operatingStreetId:id,worldId:row.worldId},ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1};
 }});
 const reader=createCommonNamespaceObservationReader({configuration:{namespace,readCommitted:f.a.readCommitted},readDirectoryIdentity:identity.readDirectoryIdentity});
 const a={operatingStreetId:'street-street'},b={operatingStreetId:'street-other'};
 const assertObservation=(selection,version)=>{
  const advances=f.settings.advances,contexts=f.settings.contexts;
  const observed=reader.read(selection);
  assert.deepEqual(observed.point,f.readPoint());
  assert.equal(observed.point.version,version);
  assert.deepEqual(Object.keys(observed),['point','directory','committable']);
  assert.equal(observed.committable,false);
  assert.equal(observed.directory.source.operatingStreetId,selection.operatingStreetId);
  assert.equal(observed.directory.committable,false);
  assert.deepEqual(observed.directory.otherDir,['street','other']);
  assert.deepEqual(observed.directory.streets.map(row=>row.worldId),[worlds.street,worlds.other]);
  assert.equal(f.settings.advances,advances);assert.equal(f.settings.contexts,contexts);
  return observed.point;
 };
 const initial=assertObservation(a,0);assert.deepEqual(assertObservation(b,0),initial);
 const sent=f.send();
 assert.equal(sent.ok,true);assert.equal(sent.version,1);assert.equal(sent.receipt.reloadVerified,true);
 const committed=assertObservation(b,1);assert.equal(committed.digest,sent.receipt.digest);
 assert.deepEqual(assertObservation(a,1),committed);
 f.settings.failure='reject';
 assert.throws(()=>f.send(f.a,1),/PUBLICATION_UNCERTAIN/);
 f.settings.failure=null;
 const pointer=JSON.parse(fs.readFileSync(f.pointer,'utf8')).value;
 const signed=fs.readFileSync(f.pointer),pending=fs.readFileSync(path.join(f.lock,'pending.json')),anchor=fs.readFileSync(f.anchorFile),advances=f.settings.advances;
 for(const selection of [a,b])assert.throws(()=>reader.read(selection),/BUSY_OR_RECOVERY_REQUIRED/);
 assert.equal(f.settings.advances,advances);
 assert.ok(fs.readFileSync(f.pointer).equals(signed));
 assert.ok(fs.readFileSync(path.join(f.lock,'pending.json')).equals(pending));
 assert.ok(fs.readFileSync(f.anchorFile).equals(anchor));
 const result=f.open('other',false,{recovery:{expectedVersion:pointer.version,expectedDigest:pointer.digest,assertExclusive:()=>true}});
 assert.equal(result.transactionReceipt,false);assert.equal(result.recovered,true);assert.equal(result.anchorAdvanced,true);
 assert.equal(f.settings.advances,advances+1);assert.equal(fs.existsSync(f.lock),false);
 const recovered=assertObservation(a,2);assert.equal(recovered.digest,pointer.digest);
 assert.deepEqual(assertObservation(b,2),recovered);
 console.log('E_D193_COMMON_OBSERVATION_PAIRING: '+JSON.stringify({initial:0,committed:1,recovered:2,controlled:true,committable:false}));
});
