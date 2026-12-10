import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const input={expectedRevision:7,shopId:101,actor:999,observedAtSeconds:1};
const present={ok:true,code:'COMMITTED',revision:8,details:{shopId:101,mailboxPresent:true,display:{kind:'wis',sender:'<owner>',text:'<木> &'}}};
const absent={ok:true,code:'WIS_EMPTY',revision:7,details:{shopId:101,mailboxPresent:false,display:null}};
test('F186 WIS menu posts only expectedRevision and retains literal committed display',async()=>{
 const calls=[];let value=present;
 const api=createAccountEntryClient(async(path,opts)=>{calls.push([path,opts]);return {status:200,json:async()=>value};});
 assert.deepEqual(await api.wisMenu(input),{kind:'ok',revision:8,details:present.details});
 assert.deepEqual(JSON.parse(calls[0][1].body),{expectedRevision:7});
 value={...present,details:{...present.details,display:{kind:'source-text',text:''}}};
 assert.deepEqual((await api.wisMenu(input)).details.display,{kind:'source-text',text:''});
 value=absent;assert.deepEqual(await api.wisMenu(input),{kind:'ok',revision:7,details:absent.details});
 assert.equal(calls.length,3);
 assert.ok(calls.every(([p,o])=>p==='/api/account/wis/menu'&&o.method==='POST'&&o.credentials==='same-origin'&&o.redirect==='error'));
});
test('F186 WIS menu rejects stale, foreign, inconsistent and unsafe receipt envelopes without retries',async()=>{
 let value=present,status=200,calls=0;const api=createAccountEntryClient(async()=>{calls++;return {status,json:async()=>value};});
 const bad=[{...present,revision:7},{...present,code:'WIS_EMPTY'},{...present,details:{...present.details,shopId:100}},{...present,details:{...present.details,display:{kind:'html',text:'<script>'}}},{...present,details:{...present.details,display:null}},{...absent,revision:8},{...absent,details:{...absent.details,display:{kind:'source-text',text:''}}}];
 for(const v of bad){value=v;assert.equal((await api.wisMenu(input)).kind,'unknown');}
 status=503;value={ok:false,code:'ACCOUNT_PUBLICATION_UNCERTAIN',retryable:false};assert.equal((await api.wisMenu(input)).kind,'unknown');
 status=409;value={ok:false,code:'REVISION_CONFLICT'};assert.deepEqual(await api.wisMenu(input),{kind:'denied',code:'REVISION_CONFLICT'});
 assert.equal((await api.wisMenu({expectedRevision:7,shopId:99})).kind,'unknown');
 assert.equal(calls,bad.length+2);
});
