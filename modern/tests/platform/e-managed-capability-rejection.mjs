import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readdir,readFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import * as accountRuntime from '../../scripts/dev-local-account.mjs';
import {createReservedStreetInitializer} from '../../src/platform/reserved-street-initializer.mjs';

async function snapshot(directory){
 const entries=await readdir(directory,{withFileTypes:true});
 const out={};
 for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))){
  const file=join(directory,entry.name);
  out[entry.name]=entry.isDirectory()?await snapshot(file):await readFile(file);
 }
 return out;
}

test('E2.13 exact D110 without versioned managed capability refuses launch, unchanged world and metadata',{timeout:120000},async t=>{
 assert.equal(typeof accountRuntime.startReservedAccountServer,'function');
 assert.equal(typeof accountRuntime.startManagedReservedAccountServerV1,'undefined');
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-d110-denial-')));
 const metadataDirectory=join(root,'metadata'),worldRoot=join(root,'worlds');
 await mkdir(metadataDirectory,{mode:0o700});await mkdir(worldRoot,{mode:0o700});
 const admin={},runtimePin=await accountRuntime.getAccountWorldRuntimePin();
 let admitted=0;
 const s=createReservedStreetInitializer({authorizeAdministrator:x=>x===admin,metadataDirectory,metadataMode:'create',
  worldRoot,runtimePin,managedRegistration:{authorizeIntent:()=>{admitted++;throw Error('unexpected admission')},readClientContext:()=>{throw Error('unexpected request')}}});
 let handle;
 t.after(async()=>{try{await handle?.close();s.close()}finally{await rm(root,{recursive:true,force:true})}});
 const selection={operatingStreetId:'street-a'};
 await s.openStreet(admin,{...selection,settingsVersionId:'standard-street-source-v1'});
 const before=await snapshot(root);
 await assert.rejects(async()=>{handle=await s.serveVerifiedStreet(admin,selection)},{code:'D_MANAGED_SERVER_UNAVAILABLE'});
 assert.deepEqual(await snapshot(root),before);
 assert.equal(admitted,0);
 assert.equal(s.readActiveStreet(selection.operatingStreetId),null);
});
