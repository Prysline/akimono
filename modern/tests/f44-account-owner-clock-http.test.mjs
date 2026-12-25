import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const response=(status,json)=>({status,json:async()=>json});
test('F44 D85 source owner clock retains full duration, 72h cap and future wait; rejects inconsistent data',async()=>{
 const shop={id:100,shopName:'店',ownerName:'主',money:100,time:1000000};
 let v;
 const api=createAccountEntryClient(async()=>response(200,v));
 for(const [remainingSeconds,displaySeconds,label] of [[43259,43259,'12小時'],[300000,259200,'3日'],[-90,90,'距離可以行動還有 1分']]){
  v={ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+remainingSeconds,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds,displaySeconds,label}};
  assert.deepEqual((await api.commerce()).ownerClock,{source:'r4-frozen-owner-clock.v1',remainingSeconds,displaySeconds,label});
 }
 v.ownerClock.displaySeconds=91;assert.equal((await api.commerce()).kind,'unknown');
 v.ownerClock.displaySeconds=90;v.nowSeconds++;assert.equal((await api.commerce()).kind,'unknown');
 v.nowSeconds--;v.ownerClock.source='wrong';assert.equal((await api.commerce()).kind,'unknown');
 delete v.ownerClock;assert.equal((await api.commerce()).kind,'unknown');
 const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
 assert.ok(ui.includes("'行動時間：'+clock.label"));assert.ok(!ui.includes('Date.now()'));
});
const staticServer=new URL('../src/r4-account-entry-static.mjs',import.meta.url);
test('F44 actual D85+ account HTTP serves F client and registers, logs in, gifts, discards, buys and rejects stale CAS using actual frontend adapter',
 {timeout:120000,skip:!existsSync(staticServer)?'D85 static authority not in this checkout':false},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-f44-http-'));
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const child=fork(fileURLToPath(new URL('../scripts/dev-local-account.mjs',import.meta.url)),[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 const exited=once(child,'exit');let stdout='',stderr='';
 child.stderr.on('data',b=>{stderr+=b;});
 t.after(async()=>{if(child.connected)child.disconnect();await exited;await rm(directory,{recursive:true,force:true});});
 const origin=await new Promise((resolve,reject)=>{
  child.stdout.on('data',b=>{stdout+=b;const m=stdout.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
  exited.then(([code])=>reject(Error('account process exited '+code+' '+stderr)),reject);
 });
 const page=await fetch(origin+'/');assert.equal(page.status,200);assert.match(await page.text(),/account-sweep/);
 const served=await fetch(origin+'/account-entry-client.js');assert.equal(served.status,200);assert.equal(await served.text(),src);
 let cookie='';let posts=0;
 const api=createAccountEntryClient(async(path,opts)=>{
  const res=await fetch(origin+path,{...opts,headers:{...opts.headers,...(cookie?{cookie}:{}),...(opts.method==='POST'?{origin}:{})}});
  if(opts.method==='POST')posts++;
  const value=res.headers.get('set-cookie');if(value)cookie=value.includes('Max-Age=0')?'':value.split(';')[0];
  return res;
 });
 assert.deepEqual(await api.commerce(),{kind:'denied',code:'OWNER_SESSION_DENIED'});
 const initial=await api.status();assert.equal(initial.kind,'ok');
 assert.equal((await api.register({expectedRevision:initial.revision,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).kind,'ok');
 assert.equal((await api.login({ownerName:'owner',password:'old_pw'})).kind,'ok');
 let view=await api.commerce();assert.equal(view.shop.id,100);assert.equal(view.ownerClock.remainingSeconds,43200);
 assert.ok(view.warehouse&&view.showcase&&view.balance&&view.sweep);
 const beforeGift=view.revision;
 assert.equal((await api.gift({expectedRevision:beforeGift,itemId:79,useId:0,requestedCount:1})).kind,'ok');
 view=await api.commerce();assert.equal(view.ownerClock.remainingSeconds,41400);
 assert.equal((await api.discard({expectedRevision:view.revision,itemId:9,count:1})).kind,'ok');
 view=await api.commerce();const quote=view.marketOffers.find(x=>x.itemId===9);assert.ok(quote?.canBuy&&quote.price>0);
 const buy={expectedRevision:view.revision,itemId:9,requestedCount:1,marketShelf:quote.shelf,expectedPrice:quote.price};
 const result=await api.buy(buy);assert.equal(result.kind,'ok');assert.equal(result.details.totalPaid,quote.price);
 const after=await api.commerce();assert.equal(after.revision,view.revision+1);assert.equal((await api.buy(buy)).kind,'denied');
 assert.deepEqual(await api.commerce(),after);
 assert.equal(posts,6);assert.equal((await api.logout()).kind,'ok');
 assert.equal((await api.commerce()).kind,'denied');
});
