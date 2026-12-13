import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mkdtempSync,writeFileSync,chmodSync,symlinkSync,linkSync,rmSync,realpathSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSourceStreetIdentityReader,readSourceStreetConfiguration} from '../src/platform/source-street-identity.mjs';
const a={operatingStreetId:'street-a',worldId:'11111111-1111-4111-8111-111111111111',scriptName:'/game/old_a/main.cgi'};
const b={operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222',scriptName:'/game/old_b/main.cgi'};
const active=({operatingStreetId,worldId})=>({operatingStreetId,worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1});
const select=({operatingStreetId})=>({operatingStreetId});
test('E source identity: explicit original SCRIPT_NAME is bound to actual world, not rule or modern street',()=>{
 const config=[{...a},{...b}],rows=new Map([[a.operatingStreetId,active(a)],[b.operatingStreetId,active(b)]]);
 const reader=createSourceStreetIdentityReader({bindings:config,readActiveStreet:id=>rows.get(id)});
 config[0].scriptName='/game/forged/main.cgi';config.length=0;
 assert.deepEqual(reader.read(select(a)),{...select(a),worldId:a.worldId,ruleModuleId:'standard-street',lifecycleRevision:1,sourceStreetCode:'old_a'});
 assert.equal(reader.read(select(b)).sourceStreetCode,'old_b');
 assert.ok(Object.isFrozen(reader.read(select(a))));
 assert.throws(()=>reader.read({...select(a),sourceStreetCode:'forged'}),{code:'INVALID_STREET_SELECTION'});
 rows.set(a.operatingStreetId,{...active(a),worldId:b.worldId});
 assert.throws(()=>reader.read(select(a)),{code:'SOURCE_STREET_BINDING_CONFLICT'});
 assert.equal(reader.read(select(b)).sourceStreetCode,'old_b');
 rows.delete(a.operatingStreetId);
 assert.throws(()=>reader.read(select(a)),{code:'SOURCE_STREET_BINDING_CONFLICT'});
});
test('E source identity: unknown bindings and duplicate code/world/street fail closed',()=>{
 const readActiveStreet=()=>active(a);
 const setup=bindings=>createSourceStreetIdentityReader({bindings,readActiveStreet});
 assert.throws(()=>setup([]).read(select(a)),{code:'SOURCE_STREET_BINDING_UNAVAILABLE'});
 for(const row of [{...b,scriptName:a.scriptName},{...b,worldId:a.worldId},{...b,operatingStreetId:a.operatingStreetId}])
  assert.throws(()=>setup([a,row]),{code:'SOURCE_STREET_BINDING_CONFLICT'});
 for(const scriptName of ['../old_a/main.cgi','/game/../old_a/main.cgi','/game/old-a/main.cgi','/game/old_a/main.cgi?x=1','/game/old_a/main.cgi\n'])
  assert.throws(()=>setup([{...a,scriptName}]),{code:'INVALID_SOURCE_STREET_BINDINGS'});
 const asyncReader=createSourceStreetIdentityReader({bindings:[a],readActiveStreet:async()=>active(a)});
 assert.throws(()=>asyncReader.read(select(a)),{code:'SOURCE_STREET_BINDING_CONFLICT'});
});

test('E source directory identity: explicit per-CGI OtherDir order, detached configuration and active scope fences',()=>{
 const rows=new Map([[a.operatingStreetId,active(a)],[b.operatingStreetId,active(b)]]);
 const otherDirs=[{...select(a),otherDir:['old_b','old_a']},{...select(b),otherDir:['old_a','old_b']}];
 const reader=createSourceStreetIdentityReader({bindings:[a,b],otherDirs,readActiveStreet:id=>rows.get(id)});
 otherDirs[0].otherDir.reverse();otherDirs.length=0;
 const directory=reader.readDirectoryIdentity(select(a));
 assert.deepEqual(directory,{source:reader.read(select(a)),otherDir:['old_b','old_a'],
  streets:[reader.read(select(b)),reader.read(select(a))],committable:false});
 assert.deepEqual(reader.readDirectoryIdentity(select(b)).otherDir,['old_a','old_b']);
 assert.ok(Object.isFrozen(directory)&&Object.isFrozen(directory.otherDir)&&Object.isFrozen(directory.streets));
 assert.throws(()=>reader.readDirectoryIdentity({...select(a),otherDir:['old_a']}),{code:'INVALID_STREET_SELECTION'});
 rows.set(b.operatingStreetId,{...active(b),lifecycleRevision:2});
 assert.equal(reader.readDirectoryIdentity(select(a)).streets[0].lifecycleRevision,2);
 rows.set(b.operatingStreetId,{...active(b),worldId:a.worldId});
 assert.throws(()=>reader.readDirectoryIdentity(select(a)),{code:'SOURCE_STREET_BINDING_CONFLICT'});
 rows.delete(b.operatingStreetId);
 assert.throws(()=>reader.readDirectoryIdentity(select(a)),{code:'SOURCE_STREET_BINDING_CONFLICT'});
});
test('E source directory identity: no inferred directory or partial success for missing members',()=>{
 const setup=otherDirs=>createSourceStreetIdentityReader({bindings:[a,b],otherDirs,readActiveStreet:id=>id===a.operatingStreetId?active(a):active(b)});
 assert.throws(()=>setup([]).readDirectoryIdentity(select(a)),{code:'SOURCE_OTHER_DIR_UNAVAILABLE'});
 const entry=otherDir=>({...select(a),otherDir});
 assert.throws(()=>setup([entry(['external','old_a'])]).readDirectoryIdentity(select(a)),{code:'SOURCE_STREET_BINDING_UNAVAILABLE'});
 for(const invalid of [[],['old_b'],['old_a','old_a'],['old_a','../old_b'],['old_a','old_b\n']])
  assert.throws(()=>setup([entry(invalid)]),{code:'INVALID_SOURCE_OTHER_DIR'});
 assert.throws(()=>setup([entry(['old_a']),entry(['old_a'])]),{code:'INVALID_SOURCE_OTHER_DIR'});
});

test('E source configuration: private durable deployment file is read on each open and detached by reader',t=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),'akimono-source-config-')));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const dir=join(root,'config');mkdirSync(dir,{mode:0o700});
 const file=join(dir,'source.json');
 const configuration={version:1,bindings:[a,b],otherDirs:[{...select(a),otherDir:['old_b','old_a']}]};
 writeFileSync(file,JSON.stringify(configuration),{mode:0o600});
 const open=()=>createSourceStreetIdentityReader({...readSourceStreetConfiguration(file),readActiveStreet:id=>id===a.operatingStreetId?active(a):active(b)});
 const first=open();
 assert.deepEqual(first.readDirectoryIdentity(select(a)).otherDir,['old_b','old_a']);
 assert.deepEqual(open().readDirectoryIdentity(select(a)),first.readDirectoryIdentity(select(a)));
 writeFileSync(file,JSON.stringify({...configuration,otherDirs:[{...select(a),otherDir:['old_a','old_b']}]}));
 assert.deepEqual(first.readDirectoryIdentity(select(a)).otherDir,['old_b','old_a']);
 assert.deepEqual(open().readDirectoryIdentity(select(a)).otherDir,['old_a','old_b']);
 const rejected={code:'INVALID_SOURCE_STREET_CONFIGURATION'};
 if(process.platform!=='win32'){
  const link=join(dir,'link.json');symlinkSync(file,link);
  assert.throws(()=>readSourceStreetConfiguration(link),rejected);
  const hardLink=join(dir,'hard.json');linkSync(file,hardLink);
  assert.throws(()=>readSourceStreetConfiguration(file),rejected);
  rmSync(hardLink);
  chmodSync(file,0o644);assert.throws(()=>readSourceStreetConfiguration(file),rejected);chmodSync(file,0o600);
  chmodSync(dir,0o755);assert.throws(()=>readSourceStreetConfiguration(file),rejected);chmodSync(dir,0o700);
 }
 assert.throws(()=>readSourceStreetConfiguration(join(dir,'missing.json')),rejected);
 assert.throws(()=>readSourceStreetConfiguration(dir),rejected);
 for(const invalid of ['{',JSON.stringify({...configuration,version:2}),JSON.stringify({...configuration,extra:true}),' '.repeat(1024*1024+1)]){
  writeFileSync(file,invalid);assert.throws(()=>readSourceStreetConfiguration(file),rejected);
 }
});

test('E source configuration: duplicate JSON members including escaped keys never override reviewed identity',t=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),'akimono-source-duplicate-')));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const file=join(root,'source.json');
 const configuration={version:1,bindings:[a,b],otherDirs:[{...select(a),otherDir:['old_b','old_a']}]};
 const valid=JSON.stringify(configuration,null,2);
 writeFileSync(file,valid,{mode:0o600});
 assert.deepEqual(readSourceStreetConfiguration(file),{bindings:configuration.bindings,otherDirs:configuration.otherDirs});
 const duplicates=[
  valid.replace('"version": 1','"version": 2, "version": 1'),
  valid.replace('"version": 1','"version": 2, "vers\\u0069on": 1'),
  valid.replace('"scriptName":','"scriptName": "/game/forged/main.cgi", "scriptName":'),
  valid.replace('"otherDir":','"otherDir": ["old_a"], "otherDir":')
 ];
 for(const invalid of duplicates){
  assert.notEqual(invalid,valid);
  assert.doesNotThrow(()=>JSON.parse(invalid));
  writeFileSync(file,invalid);
  assert.throws(()=>readSourceStreetConfiguration(file),{code:'INVALID_SOURCE_STREET_CONFIGURATION'});
 }
});


test('E source directory identity: observed local or peer revision drift rejects the entire read',()=>{
 const otherDirs=[{...select(a),otherDir:['old_b','old_a']}];
 for(const changed of [a,b]){
  const calls=new Map();let drift=true;
  const reader=createSourceStreetIdentityReader({bindings:[a,b],otherDirs,readActiveStreet:id=>{
   const n=(calls.get(id)??0)+1;calls.set(id,n);
   const row=active(id===a.operatingStreetId?a:b);
   return {...row,lifecycleRevision:id===changed.operatingStreetId&&(!drift||n>1)?2:1};
  }});
  assert.throws(()=>reader.readDirectoryIdentity(select(a)),{code:'SOURCE_STREET_BINDING_CONFLICT'});
  assert.equal(calls.get(changed.operatingStreetId),2);
  // An explicit later observation is allowed; the rejected call did not
  // silently retry, alter OtherDir or grant a commit capability.
  drift=false;calls.clear();
  const result=reader.readDirectoryIdentity(select(a));
  assert.deepEqual(result.otherDir,['old_b','old_a']);
  assert.deepEqual(result.streets.map(row=>row.lifecycleRevision),changed===a?[1,2]:[2,1]);
  assert.strictEqual(result.source,result.streets[1]);
  assert.equal(result.committable,false);
  assert.deepEqual([...calls.values()],[2,2]);
 }
});
test('E source directory identity: peer disappearance on confirmation fails closed',()=>{
 let peerReads=0;
 const reader=createSourceStreetIdentityReader({bindings:[a,b],
  otherDirs:[{...select(a),otherDir:['old_a','old_b']}],readActiveStreet:id=>
   id===a.operatingStreetId?active(a):++peerReads===1?active(b):null});
 assert.throws(()=>reader.readDirectoryIdentity(select(a)),{code:'SOURCE_STREET_BINDING_CONFLICT'});
 assert.equal(peerReads,2);
});

test('E3.7.56 source configuration: named file exchanged during final parent observation fails closed',t=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),'akimono-source-parent-race-')));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const dir=join(root,'config');mkdirSync(dir,{mode:0o700});
 const file=join(dir,'source.json'),kept=join(root,'original.json'),replacement=join(root,'replacement.json');
 const configuration={version:1,bindings:[a,b],otherDirs:[{...select(a),otherDir:['old_b','old_a']}]};
 const foreign={...configuration,otherDirs:[{...select(a),otherDir:['old_a','old_b']}]};
 const originalBytes=JSON.stringify(configuration),foreignBytes=JSON.stringify(foreign);
 writeFileSync(file,originalBytes,{mode:0o600});writeFileSync(replacement,foreignBytes,{mode:0o600});
 assert.deepEqual(readSourceStreetConfiguration(file),{bindings:configuration.bindings,otherDirs:configuration.otherDirs});
 const stat=fs.lstatSync;let parentReads=0,swapped=false;
 const m=t.mock.method(fs,'lstatSync',(name,...args)=>{
  const result=stat(name,...args);
  if(name===dir&&++parentReads===2){
   fs.renameSync(file,kept);fs.renameSync(replacement,file);swapped=true;
  }
  return result;
 });
 try{assert.throws(()=>readSourceStreetConfiguration(file),{code:'INVALID_SOURCE_STREET_CONFIGURATION'})}
 finally{m.mock.restore()}
 assert.equal(swapped,true);
 assert.equal(fs.readFileSync(kept,'utf8'),originalBytes);
 assert.equal(fs.readFileSync(file,'utf8'),foreignBytes);
 // A deliberate new observation may read the replacement; the rejected
 // observation must not return the old topology as if still current.
 assert.deepEqual(readSourceStreetConfiguration(file),{bindings:foreign.bindings,otherDirs:foreign.otherDirs});
});
