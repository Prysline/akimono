import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fingerprintReviewedCheckpointRuntime,createReviewedHistoryCheckpointStore,CHECKPOINT_DIRECTORY} from '../src/reviewed-history-checkpoint-store.mjs';

test('D94 C101 runtime identity binds account envelope without weakening old authentication',async t=>{
 const root=await mkdtemp(join(tmpdir(),'akimono-runtime-identity-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const sourceDirectory=join(root,'src'),ui=join(root,'local-ui'),directory=join(root,'save'),entrypoint=join(root,'entry.mjs');
 await Promise.all([mkdir(sourceDirectory),mkdir(ui)]);
 const source=join(sourceDirectory,'candidate.mjs'),asset=join(ui,'entry.js');
 await Promise.all([writeFile(source,'export const revision=1;\n'),writeFile(entrypoint,'// entrypoint\n'),writeFile(asset,'// UI v1\n')]);
 const identity=()=>fingerprintReviewedCheckpointRuntime({sourceDirectory,entrypoint,sources:['frozen source']});
 const original=identity();
 const old=createReviewedHistoryCheckpointStore({directory,...original,crossPeriod:true});
 // Authentication-only fixture: not a valid career proof or published world.
 // The store itself creates and uses its private key; no hand-built MAC.
 const record={format:'akimono.local-world-save.v2',generation:1,world:'{}',careerProof:'{}',ownerCredentials:'{}',ownerDirectory:'{}'};
 record.checkpointAuth=old.accountRecordAuth(record,{create:true});
 old.verifyAccountRecord(record);
 const keyPath=join(directory,CHECKPOINT_DIRECTORY,'key'),keyBefore=await readFile(keyPath);
 const namesBefore=await readdir(join(directory,CHECKPOINT_DIRECTORY));
 await writeFile(asset,'// UI v2\n');
 assert.deepEqual(identity(),original,'UI-only changes do not change this runtime identity');
 await writeFile(source,'export const revision=2;\n');
 const changed=identity();
 assert.notEqual(changed.sourceFingerprint,original.sourceFingerprint);
 assert.equal(changed.interpreter,original.interpreter);
 const incompatible=createReviewedHistoryCheckpointStore({directory,...changed,crossPeriod:true});
 assert.throws(()=>incompatible.verifyAccountRecord(record),/account save authentication failed/);
 assert.throws(()=>old.verifyAccountRecord({...record,ownerCredentials:'{"changed":true}'}),/account save authentication failed/);
 assert.throws(()=>old.verifyAccountRecord({...record,generation:2}),/account save authentication failed/);
 old.verifyAccountRecord(record);
 assert.deepEqual(await readFile(keyPath),keyBefore);
 assert.deepEqual(await readdir(join(directory,CHECKPOINT_DIRECTORY)),namesBefore);
 await writeFile(source,'export const revision=1;\n');
 assert.deepEqual(identity(),original);
 createReviewedHistoryCheckpointStore({directory,...identity(),crossPeriod:true}).verifyAccountRecord(record);
});
