import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld} from '../scripts/dev-local-account.mjs';

test('F68 invalid CLI review mode fails before creating any save and cannot alter reserved factory pin',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-f68-mode-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const script=fileURLToPath(new URL('../scripts/dev-local-account.mjs',import.meta.url));
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const result=spawnSync(process.execPath,[script],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0',AKIMONO_REVIEWED_OWNER_INFORMATION:'invalid'},encoding:'utf8',timeout:30000});
 assert.ifError(result.error);
 assert.equal(result.status,1);
 assert.match(result.stderr,/invalid owner information review mode/);
 assert.deepEqual(await readdir(directory),[]);
 const old=process.env.AKIMONO_REVIEWED_OWNER_INFORMATION;
 try{
  delete process.env.AKIMONO_REVIEWED_OWNER_INFORMATION;
  const pin=await getAccountWorldRuntimePin();
  process.env.AKIMONO_REVIEWED_OWNER_INFORMATION='invalid';
  assert.deepEqual(await getAccountWorldRuntimePin(),pin);
  const request={directory:join(directory,'reserved'),worldId:'b0ed6849-e110-4cbb-9c63-09ae326adb77',runtimePin:pin};
  const receipt=await prepareReservedAccountWorld({...request,initialize:true});
  assert.deepEqual(receipt,{worldId:request.worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',generation:1,revision:1,reloadVerified:true});
  process.env.AKIMONO_REVIEWED_OWNER_INFORMATION='1';
  assert.deepEqual(await getAccountWorldRuntimePin(),pin);
  assert.deepEqual(await prepareReservedAccountWorld({...request,initialize:false}),receipt);
 }finally{
  if(old===undefined)delete process.env.AKIMONO_REVIEWED_OWNER_INFORMATION;
  else process.env.AKIMONO_REVIEWED_OWNER_INFORMATION=old;
 }
});
