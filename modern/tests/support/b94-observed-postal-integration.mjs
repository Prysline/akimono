// Controlled D/E exact overlay only, not a formal native deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createSignedDirectoryCommonBoxPublisher} from '../../src/r4-identity-bound-common-box.mjs';
import {createPhysicalPostalDirectoryReader} from '../../src/r4-physical-postal-directory.mjs';
import {createSourceStreetIdentityReader} from '../../src/platform/source-street-identity.mjs';
import {createCommonNamespaceObservationReader} from '../../src/platform/common-namespace-observation.mjs';
import {reviewVersionedPostal} from '../../src/b-account-postal-scope.mjs';
import {projectObservedPostalRead} from '../../src/b-observed-postal-read.mjs';
const cwd=new URL('../original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
const review=reviewVersionedPostal(sources),now=1000000,namespace='b94-controlled';
test('B94 actual D signed publisher, physical directory and E observation feed B59 read views without writing',t=>{
 const parent=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'b94-observed-')));
 t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
 const bindings=[{operatingStreetId:'street-a',worldId:'11111111-1111-4111-8111-111111111111',scriptName:'/game/old_a/main.cgi'},{operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222',scriptName:'/game/old_b/main.cgi'}];
 const otherDir=['old_b','old_a'],otherDirs=bindings.map(b=>({operatingStreetId:b.operatingStreetId,otherDir}));
 const sourceConfigurationFile=path.join(parent,'source.json'),directory=path.join(parent,'common');
 fs.writeFileSync(sourceConfigurationFile,JSON.stringify({version:1,bindings,otherDirs}),{mode:0o600});
 const rows=new Map(bindings.map(b=>[b.operatingStreetId,{operatingStreetId:b.operatingStreetId,worldId:b.worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1}]));
 const readActiveStreet=id=>rows.get(id);
 const identity=createSourceStreetIdentityReader({bindings,otherDirs,readActiveStreet});
 const directoryBindings=bindings.map((b,i)=>{
  const root=path.join(parent,'dir-'+i);fs.mkdirSync(root,{mode:0o700});
  const file=path.join(root,'user.cgi'),sourceStreetCode=i===0?'old_a':'old_b',label=i===0?'A':'B';
  fs.writeFileSync(file,[sourceStreetCode+'-owner',label,100,'private-time','private-ip','private-agent','private-secret'].join('\t')+'\n',{mode:0o600});
  fs.utimesSync(file,now-1,now-1);
  return {operatingStreetId:b.operatingStreetId,worldId:b.worldId,sourceStreetCode,file,label};
 });
 const contexts=directoryBindings.map(b=>{
  const world={schema:'akimono.memory-world.v2',worldId:b.worldId,streetId:'stan',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:b.sourceStreetCode+'-owner',shopname:b.label}]};
  const actor={worldId:b.worldId,streetId:'stan',revision:7,shopId:100,ownerName:b.sourceStreetCode+'-owner'};
  return {world,actor,sourceStreetCode:b.sourceStreetCode};
 });
 let point=null;
 const anchor={read:()=>point,advance({expected,next}){assert.deepEqual(expected,point);point=structuredClone(next);return true}};
 const open=(i,createFresh)=>createSignedDirectoryCommonBoxPublisher({directory,namespace,key:Buffer.alloc(32,74),sources,createFresh,anchor,localize:k=>k,directoryBindings,loginSource:read('pinned-login.cgi'),sourceConfigurationFile,operatingStreetId:bindings[i].operatingStreetId,readActiveStreet,readContext:()=>contexts[i],
  readCommittedDirectory(member){const b=directoryBindings.find(x=>x.operatingStreetId===member.operatingStreetId);return {worldId:b.worldId,streetId:'stan',ruleModuleId:member.ruleModuleId,generation:1,revision:7,shops:[{id:100,name:b.label}]}}
 });
 const a=open(0,true),b=open(1,false);
 assert.equal(a.runPostal({expectedVersion:0,body:{expectedRevision:7,command:{kind:'send',toTown:'old_b',toId:100,title:'letter',msg:'hello'}}}).version,1);
 const physical=createPhysicalPostalDirectoryReader({bindings:directoryBindings,helperSource:sources.helper,loginSource:read('pinned-login.cgi')});
 const observe=(publisher,i)=>createCommonNamespaceObservationReader({configuration:{namespace,readCommitted:publisher.readCommitted},readDirectoryIdentity:identity.readDirectoryIdentity}).read({operatingStreetId:bindings[i].operatingStreetId});
 const run=(publisher,i,command)=>{
  const before=observe(publisher,i),committedBox=publisher.readCommitted(),d=physical({identity:before.directory,namespace,version:committedBox.version}),after=observe(publisher,i);
  return projectObservedPostalRead({review,...contexts[i],body:{expectedRevision:7,command},before,after,committedBox,directory:d});
 };
 const before=a.readCommitted();
 const sent=run(a,0,{kind:'sent'});assert.equal(sent.sent.rows[0].peer.name,'B');assert.equal(sent.sent.rows[0].peer.street,'old_b');
 assert.equal(run(b,1,{kind:'unread'}).unread,1);assert.equal(run(a,0,{kind:'unread'}).unread,0);
 const compose=run(b,1,{kind:'compose',selection:{old_a:100},title:'',msg:'x'});assert.deepEqual(compose.form.fields.filter(x=>x.type==='select').map(x=>x.name),otherDir);
 assert.ok(!JSON.stringify({sent,compose}).includes('private'));assert.deepEqual(a.readCommitted(),before);assert.deepEqual(b.readCommitted(),before);
 assert.equal(b.runPostal({expectedVersion:1,body:{expectedRevision:7,command:{kind:'inbox'}}}).version,2);
 assert.equal(run(b,1,{kind:'unread'}).unread,0);assert.equal(a.readCommitted().version,2);
});
