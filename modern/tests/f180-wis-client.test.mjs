import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const response=(status,json)=>({status,json:async()=>json});
const form={route:'wis',mode:'plus',form:'plus',recipientOptions:[{value:-1,label:'choose'},{value:100,label:'self'},{value:101,label:'<木>'}],messageSize:60,maxMessageCharacters:72,help:['a','b'],warnings:['a','b','c'],submitLabel:'send',overwriteUnread:true};
test('F180 WIS form validates exact source DTO and never submits or consumes on read',async()=>{
 let v={ok:true,code:'WIS_FORM',revision:7,shopId:100,submissionAvailable:true,form};
 const calls=[],api=createAccountEntryClient(async(path,opts)=>{calls.push([path,opts]);return response(200,v);});
 const view=await api.wisForm();assert.equal(view.kind,'ok');assert.deepEqual(view.recipientOptions,form.recipientOptions);
 for(const patch of [{submissionAvailable:false},{shopId:102},{form:{...form,maxMessageCharacters:73}},{form:{...form,recipientOptions:[...form.recipientOptions,form.recipientOptions[1]]}}]){
  v={ok:true,code:'WIS_FORM',revision:7,shopId:100,submissionAvailable:true,form,...patch};assert.equal((await api.wisForm()).kind,'unknown');
 }
 assert.ok(calls.every(([p,o])=>p==='/api/account/wis/form'&&o.method==='GET'&&o.body===undefined));
});
test('F180 WIS send uses exact source command and confirms suppression without retry',async()=>{
 let data={ok:true,code:'COMMITTED',revision:8,details:{shopId:100,recipientId:101,sourceMessage:'wis送信しました。',suppressMenu:true}};
 const calls=[],api=createAccountEntryClient(async(path,opts)=>{calls.push([path,opts]);return response(200,data);});
 const input={expectedRevision:7,recipientId:101,message:'<木> &',shopId:999,observedAtSeconds:1};
 assert.deepEqual(await api.wisSend(input),{kind:'ok',revision:8,details:{shopId:100,recipientId:101,suppressMenu:true}});
 assert.deepEqual(JSON.parse(calls[0][1].body),{expectedRevision:7,command:{kind:'send-wis',recipientId:101,message:'<木> &'}});
 data={...data,details:{...data.details,suppressMenu:false}};assert.equal((await api.wisSend(input)).kind,'unknown');
 assert.equal(calls.length,2);assert.ok(calls.every(([p,o])=>p==='/api/account/wis/send'&&o.method==='POST'&&o.credentials==='same-origin'));
});
