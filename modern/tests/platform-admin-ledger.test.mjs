/** The record of administrator actions: written first, never lost or edited. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,realpathSync,rmdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAdminLedger} from '../src/platform/admin-ledger.mjs';
test('every action is on record before it runs, and paused streets survive reopening',async t=>{
 const directory=realpathSync(mkdtempSync(join(tmpdir(),'admin-')));t.after(()=>rmSync(directory,{recursive:true,force:true}));
 let at=100;const open=mode=>createAdminLedger({directory,mode,clock:()=>at++});
 let ledger=open('create');assert.deepEqual(ledger.entries(),[]);
 const entry={administrator:'keeper',action:'street-pause',operatingStreetId:'street-a'};
 assert.equal(await ledger.record(entry,async()=>{assert.equal(ledger.entries()[0].outcome,'started');ledger.setPaused('street-a',true);return 7}),7);
 await assert.rejects(ledger.record({...entry,operatingStreetId:'street-b'},async()=>{throw Object.assign(Error('x'),{code:'STREET_BUSY'})}),{code:'STREET_BUSY'});
 // Nothing runs when it cannot be recorded.
 let ran=false;await assert.rejects(ledger.record({...entry,target:'x'.repeat(129)},async()=>{ran=true}),{code:'INVALID_ADMIN_LEDGER'});assert.equal(ran,false);
 assert.throws(()=>ledger.setPaused('../x',true),{code:'INVALID_STREET_SELECTION'});
 assert.deepEqual(ledger.entries().map(e=>[e.id,e.operatingStreetId,e.outcome,e.code]),[[2,'street-b','failed','STREET_BUSY'],[1,'street-a','done',null]]);
 // A repeating fault stays one row and is not written every time; no message is kept.
 const fault=()=>ledger.noteFault('time','street-a',Object.assign(Error('secret path'),{code:'SOURCE_X'}));
 fault();const {firstAt}=ledger.faults()[0];fault();at+=400;ledger.noteFault('request','../etc',new TypeError('secret'));fault();
 assert.deepEqual(ledger.faults().map(f=>[f.source,f.operatingStreetId,f.code]),[['time','street-a','SOURCE_X'],['request',null,'TypeError']]);
 assert.equal(ledger.faults()[0].firstAt,firstAt);assert.ok(ledger.faults()[0].lastAt>firstAt+300);
 assert.doesNotMatch(readFileSync(join(directory,'common-files.json'),'utf8'),/secret|etc/);
 // The process ends while an action runs: the lock is left and the end unknown.
 void ledger.record(entry,()=>new Promise(()=>{}));rmdirSync(join(directory,'.common-files-lock'));
 ledger=open('open');assert.equal(ledger.isPaused('street-a'),true);assert.equal(ledger.isPaused('street-b'),false);assert.equal(ledger.entries()[0].outcome,'unknown');
 for(let i=0;i<3;i++)await ledger.record(entry,async()=>{});
 ledger.setPaused('street-a',false);ledger.close();
 ledger=open('open');assert.equal(ledger.isPaused('street-a'),false);assert.equal(ledger.entries().length,6);ledger.close();
});
