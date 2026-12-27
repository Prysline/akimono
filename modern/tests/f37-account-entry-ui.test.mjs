import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const response=(status,json)=>({status,json:async()=>json});
test('F37 account entry uses exact D80 request DTOs and same-origin private cookie',async()=>{
 const calls=[];
 const api=createAccountEntryClient(async(path,opts)=>{
  calls.push([path,opts]);
  if(path.endsWith('/status'))return response(200,{ok:true,revision:1});
  if(path.endsWith('/login'))return response(200,{ok:true,code:'OWNER_LOGIN',revision:3});
  if(path.endsWith('/logout'))return response(200,{ok:true,code:'OWNER_LOGOUT'});
  return response(200,{ok:true,code:'COMMITTED',revision:2});
 });
 assert.equal((await api.status()).revision,1);
 assert.equal((await api.register({expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'pw',confirmation:'pw',shopId:1})).kind,'ok');
 assert.equal((await api.login({ownerName:'owner',password:'pw',token:'ignored'})).kind,'ok');
 assert.equal((await api.logout()).kind,'ok');
 assert.deepEqual(calls.map(c=>c[0]),['/api/account/status','/api/account/register','/api/account/login','/api/account/logout']);
 assert.deepEqual(JSON.parse(calls[1][1].body),{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'pw',confirmation:'pw'});
 assert.deepEqual(JSON.parse(calls[2][1].body),{ownerName:'owner',password:'pw'});
 assert.deepEqual(JSON.parse(calls[3][1].body),{});
 assert.ok(calls.every(c=>c[1].credentials==='same-origin'&&c[1].cache==='no-store'&&c[1].redirect==='error'));
 assert.ok(calls.every(c=>!c[1].headers?.cookie&&!c[1].headers?.origin));
});
test('F37 authenticated read only selects explicit D80 shop display and rejects fake success',async()=>{
 let v={ok:true,code:'OWNER_COMMERCE',revision:3,nowSeconds:46800,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},shop:{id:100,shopName:'商店',ownerName:'店主',money:50000,time:3600},secret:'never displayed'};
 const api=createAccountEntryClient(async()=>response(200,v));
 assert.deepEqual(await api.commerce(),{kind:'ok',revision:3,shop:{id:100,shopName:'商店',ownerName:'店主',money:50000,time:3600},ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'}});
 const clock=v.ownerClock;delete v.ownerClock;assert.equal((await api.commerce()).kind,'unknown');v.ownerClock=clock;
 v.shop.id=1;assert.equal((await api.commerce()).kind,'unknown');
 v={ok:true,code:'OWNER_LOGIN'};assert.equal((await api.login({ownerName:'a',password:'b'})).kind,'unknown');
 v={ok:true,code:'OWNER_LOGIN',revision:3,token:'fake'};assert.equal((await api.login({ownerName:'a',password:'b'})).kind,'unknown');
});
test('F37 unknown publication and recovery never reissue request or misclassify rejection',async()=>{
 for(const result of [response(503,{ok:false,code:'ACCOUNT_PUBLICATION_UNCERTAIN',retryable:false}),response(503,{ok:false,code:'ACCOUNT_RECOVERY_REQUIRED',retryable:false}),response(502,{ok:false,code:'BAD_REQUEST'}),response(200,{ok:true}),{status:200,json:async()=>{throw Error('broken JSON')}},null]){
  let calls=0;const api=createAccountEntryClient(async()=>{calls++;if(!result)throw Error('offline');return result});
  assert.equal((await api.login({ownerName:'a',password:'b'})).kind,'unknown');assert.equal(calls,1);
 }
 const api=createAccountEntryClient(async()=>response(401,{ok:false,code:'OWNER_SESSION_DENIED'}));
 assert.deepEqual(await api.commerce(),{kind:'denied',code:'OWNER_SESSION_DENIED'});
});
test('F37 separate account entry never mounts legacy ID1 flow or credential storage',()=>{
 const html=readFileSync(new URL('../local-ui/account-entry.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
 assert.match(html,/id="account-login" method="post"/);assert.match(html,/id="account-register" method="post"/);
 assert.doesNotMatch(html+js,/localStorage|sessionStorage|document\.cookie|\/api\/state|\/api\/reset/);
 assert.match(js,/clearSecrets\(\)/);assert.match(js,/結果未能確認，勿重送/);
 assert.match(js,/mode==='owner'/);
});

test('F38 password uses D80 session and revision only, no owner identity or old secret',async()=>{
 const calls=[];
 const api=createAccountEntryClient(async(path,opts)=>{calls.push([path,opts]);return response(200,{ok:true,code:'COMMITTED',revision:7});});
 assert.deepEqual(await api.changePassword({expectedRevision:6,password:'new_pw',confirmation:'new_pw',ownerName:'ignored',oldPassword:'ignored'}),{kind:'ok',revision:7});
 assert.equal(calls.length,1);assert.equal(calls[0][0],'/api/account/password');
 assert.deepEqual(JSON.parse(calls[0][1].body),{expectedRevision:6,password:'new_pw',confirmation:'new_pw'});
 assert.equal(calls[0][1].credentials,'same-origin');
 const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../local-ui/account-entry.html',import.meta.url),'utf8');
 assert.match(html,/id="account-password" method="post"/);assert.match(html,/size="12" maxlength="12"/);
 assert.match(ui,/mode!=='owner'\|\|pending\|\|revision===null/);
 assert.match(ui,/if\(unconfirmed\)message=unconfirmed/);
 assert.match(ui,/\[login,registration,password,renewal\]/);
});

test('D85 owner entry renders source clock label, not stored epoch or local clock',()=>{
 const js=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
 assert.match(js,/clock\.label/);assert.doesNotMatch(js,/Math\.floor\(shop\.time|Date\.now/);
});
