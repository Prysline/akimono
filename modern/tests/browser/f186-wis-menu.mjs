import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,realpath,rm,readFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV3} from '../../scripts/dev-local-account.mjs';
const {chromium}=await import(process.env.F186_PLAYWRIGHT_MODULE);
test('F186 native controlled V3 two-owner WIS UI explicit read and NOMENU', {timeout:180000}, async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'f186-wis-'))),directory=join(root,'street-a');
 let h,browser;t.after(async()=>{await browser?.close();await h?.close();await rm(root,{recursive:true,force:true});});
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77',runtimePin=await getAccountWorldRuntimePin();
 const scope={operatingStreetId:'street-a',worldId,ruleModuleId:'standard-street'},context={},lease={};
 await prepareReservedAccountWorld({directory,worldId,runtimePin,initialize:true});
 h=await startManagedReservedAccountServerV3({directory,worldId,runtimePin,platformRegistration:{operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',authorizeIntent:({context:c})=>c===context},platformTime:{authorizeLease:({context:c,lease:l,scope:s})=>c===context&&l===lease&&s.operatingStreetId==='street-a'&&s.worldId===worldId&&s.ruleModuleId==='standard-street'}});
 const schedule=()=>h.readCommittedSchedule({worldId,ruleModuleId:'standard-street'});
 for(let i=0;i<2;i++){
  const result=await h.registerPlatformOwner({context,intent:{...scope,accountId:'account-owner-'+i,settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-22222222222'+i},request:{client:{ip:'192.0.2.'+(10+i),userAgent:'controlled trusted supervisor',mobile:false}},body:{expectedRevision:schedule().worldRevision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i}});
  assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.receipt.shopId,100+i);
 }
 browser=await chromium.launch({headless:true});const posts=[[],[]],errors=[];
 async function owner(i){
  const c=await browser.newContext({viewport:{width:390,height:844},userAgent:'F186 controlled owner '+i});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(r.method()==='POST')posts[i].push({path:new URL(r.url()).pathname,body:r.postDataJSON()});});
  await p.goto(h.origin);await p.locator('#account-login input[name=ownerName]').fill('owner'+i);await p.locator('#account-login input[name=password]').fill('pw_'+i);
  await p.locator('#account-login button[type=submit]').click();
  await p.locator('#account-owner').waitFor({state:'visible'});
  await p.waitForFunction(()=>{const b=document.getElementById('account-wis-menu-read');return b&&!b.disabled&&!b.closest('[hidden]');});
  return {c,p};
 }
 const a=await owner(0);
 await a.p.locator('[data-account-group=social]').click();await a.p.locator('[data-account-owner-target=account-wis-open]').click();
 await a.p.locator('#account-wis-recipient').selectOption('101');await a.p.locator('#account-wis-message').fill('<木> &');
 const send=a.p.waitForResponse(r=>r.url().endsWith('/api/account/wis/send')&&r.request().method()==='POST');
 await a.p.locator('#account-wis-form button[type=submit]').click();assert.equal((await send).status(),200);
 await a.p.locator('#account-wis-result').waitFor({state:'visible'});
 assert.equal(await a.p.locator('#account-menu').isVisible(),false);assert.equal(await a.p.locator('#account-wis-menu').isVisible(),false);
 assert.equal(posts[0].filter(x=>x.path.endsWith('/wis/menu')).length,0);
 const b=await owner(1);
 assert.equal(posts[1].filter(x=>x.path.endsWith('/wis/menu')).length,0,'login/initial reads must not consume');
 const before=schedule(),received=b.p.waitForResponse(r=>r.url().endsWith('/api/account/wis/menu')&&r.request().method()==='POST');
 await b.p.locator('#account-wis-menu-read').click();const reply=await received;assert.equal(reply.status(),200);const wire=await reply.json();
 assert.deepEqual(wire.details,{shopId:101,mailboxPresent:true,display:{kind:'wis',sender:'owner0',text:'<木> &'}});
 await b.p.waitForFunction(()=>document.getElementById('account-wis-menu-output')?.textContent==='owner0 > <木> &');
 assert.equal(await b.p.locator('#account-wis-menu-output').locator('img,script,iframe,a').count(),0);
 assert.equal(schedule().worldRevision,before.worldRevision+1);
 assert.equal(posts[1].filter(x=>x.path.endsWith('/wis/menu')).length,1);
 const geometry=await b.p.locator('#account-wis-menu-output').evaluate(e=>({right:e.getBoundingClientRect().right,viewport:document.documentElement.clientWidth}));assert.ok(geometry.right<=geometry.viewport+1);
 if(process.env.F186_VISUAL_DIR){await mkdir(process.env.F186_VISUAL_DIR,{recursive:true});await b.p.screenshot({path:join(process.env.F186_VISUAL_DIR,'wis-menu-present-390.png'),fullPage:true});}
 const emptyBefore=schedule(),empty=b.p.waitForResponse(r=>r.url().endsWith('/api/account/wis/menu')&&r.request().method()==='POST');
 await b.p.locator('#account-wis-menu-read').click();const emptyReply=await empty;assert.equal(emptyReply.status(),200);const noMail=await emptyReply.json();
 assert.equal(noMail.code,'WIS_EMPTY');assert.equal(noMail.revision,emptyBefore.worldRevision);assert.deepEqual(noMail.details,{shopId:101,mailboxPresent:false,display:null});
 await b.p.waitForFunction(()=>document.getElementById('account-wis-menu-output')?.textContent==='沒有未讀密語。活動名單尚未接線。');
 assert.deepEqual(schedule(),emptyBefore);assert.equal(posts[1].filter(x=>x.path.endsWith('/wis/menu')).length,2);
 assert.ok(posts[1].filter(x=>x.path.endsWith('/wis/menu')).every(x=>Object.keys(x.body).join(',')==='expectedRevision'));
 assert.deepEqual(errors,[]);
 console.log('F186_WIS_MENU_UI '+JSON.stringify({actualV3:true,explicitReads:2,sendSuppressMenu:true,absentNoOp:true,safeText:true,geometry,formalPlayerAcceptance:false}));
});
