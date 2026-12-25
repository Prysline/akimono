import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm,realpath,rename} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getAccountWorldRuntimePin,readReservedAccountWorldSchedule} from '../../scripts/dev-local-account.mjs';
import {createReservedStreetInitializer} from '../../src/platform/reserved-street-initializer.mjs';
import {createDueStreetPlanner} from '../../src/platform/due-street-planner.mjs';

test('E4.2 actual D committed stopped-world schedule, two independent reservations and unchanged world bytes',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-schedule-')));
 const metadataDirectory=join(root,'metadata'),worldRoot=join(root,'worlds');
 await mkdir(metadataDirectory,{mode:0o700});await mkdir(worldRoot,{mode:0o700});
 const runtimePin=await getAccountWorldRuntimePin(),admin={};
 const s=createReservedStreetInitializer({authorizeAdministrator:x=>x===admin,metadataDirectory,metadataMode:'create',worldRoot,runtimePin});
 t.after(async()=>{try{s.close()}finally{await rm(root,{recursive:true,force:true})}});
 const a={operatingStreetId:'street-a'},b={operatingStreetId:'street-b'},version='standard-street-source-v1';
 await assert.rejects(s.readVerifiedStoppedSchedule({},a),{code:'PLATFORM_ADMIN_REQUIRED'});
 await assert.rejects(s.readVerifiedStoppedSchedule(admin,{...a,worldId:'spoof'}),{code:'INVALID_STREET_SCHEDULE_REQUEST'});
 await assert.rejects(s.readVerifiedStoppedSchedule(admin,a),{code:'STREET_INITIALIZATION_REQUIRED'});
 assert.deepEqual(await readdir(worldRoot),[]);
 const [ra,rb]=await Promise.all([a,b].map(r=>s.openStreet(admin,{...r,settingsVersionId:version})));
 const slot=r=>join(worldRoot,r.operatingStreetId,'world-b.json');
 const bytesA=await readFile(slot(a)),bytesB=await readFile(slot(b)),meta=await readFile(join(metadataDirectory,'street-intents.json'));
 const [sa,sb]=await Promise.all([a,b].map(r=>s.readVerifiedStoppedSchedule(admin,r)));
 assert.notEqual(sa.worldId,sb.worldId);
 for(const [r,rr,v] of [[a,ra,sa],[b,rb,sb]]){
  assert.equal(v.worldId,rr.receipt.worldId);assert.equal(v.generation,1);assert.equal(v.worldRevision,1);
  assert.equal(v.settledCount,0);assert.equal(v.lastSettledBoundarySeconds,null);
  assert.deepEqual(v,await readReservedAccountWorldSchedule({directory:join(worldRoot,r.operatingStreetId),worldId:v.worldId,runtimePin}));
 }
 // Only a controlled active catalog for the planner, never change the real
 // E initialization rows to active. D supplies all deadline values.
 const catalog=[a,b].map((r,i)=>({...r,worldId:[sa,sb][i].worldId,ruleModuleId:'standard-street',state:'active',lifecycleRevision:1}));
 let now=sa.nextSourceCheckAtSeconds-1;
 const planner=createDueStreetPlanner({clock:()=>now,readStreets:()=>catalog,readSchedule:r=>r.worldId===sa.worldId?sa:sb});
 assert.ok(planner.plan().deferred.some(r=>r.worldId===sa.worldId));
 now=sa.nextSourceCheckAtSeconds;
 assert.ok(planner.plan().due.some(r=>r.worldId===sa.worldId));
 assert.deepEqual(await readFile(slot(a)),bytesA);assert.deepEqual(await readFile(slot(b)),bytesB);
 assert.deepEqual(await readFile(join(metadataDirectory,'street-intents.json')),meta);
 // Actual D save corruption on A must not be mapped to absence or affect B.
 await writeFile(slot(a),'corrupt');
 await assert.rejects(s.readVerifiedStoppedSchedule(admin,a),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await s.readVerifiedStoppedSchedule(admin,b),sb);
 assert.equal(await readFile(slot(a),'utf8'),'corrupt');
 assert.deepEqual(await readFile(slot(b)),bytesB);
 assert.deepEqual(await readFile(join(metadataDirectory,'street-intents.json')),meta);
});
