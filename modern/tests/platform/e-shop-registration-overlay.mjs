// Exact F210 candidate adapter for controlled E integration; F owns final ingress.
// Only untracked copies inside the D111 Actions checkout are changed.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [ingressPath,clientPath]=process.argv.slice(2);
function patch(s,a,b){assert.equal(s.split(a).length,2,'F predecessor anchor mismatch: '+a);return s.replace(a,b)}
let ingress=fs.readFileSync(ingressPath,'utf8');
ingress=patch(ingress," for(const [route,file] of readP05HomepageFiles())files.set(route,file);"," for(const [route,file] of readP05HomepageFiles())files.set(route,file);\n files.set('/platform/shop-registration.js',['text/javascript; charset=utf-8',readFileSync(new URL('./platform/shop-registration-ui.js',import.meta.url))]);");
ingress=patch(ingress,'正式店主登入及新開店接線尚未開放；主帳號不能代替店主身分。','正式店主登入尚未開放；主帳號不能代替店主身分。');
let js="import {createShopRegistrationForm} from './shop-registration.js';\n"+fs.readFileSync(clientPath,'utf8');
js=patch(js,' let selected=null,busy=false,activeAccountId=null;',' let selected=null,busy=false,activeAccountId=null,restoring=false;\n const registration=createShopRegistrationForm({container:selection,submit:registerObserved});');
js=patch(js," function clear(){selected=null;selection.hidden=true;binding.textContent='';reconcile.hidden=true}"," function clear(){selected=null;selection.hidden=true;binding.textContent='';reconcile.hidden=true;registration.clear()}");
js=patch(js," function lock(value){busy=value;for(const button of document.querySelectorAll('button'))button.disabled=value;logout.disabled=value||activeAccountId===null}"," function lock(value){busy=restoring||value;for(const button of document.querySelectorAll('button'))button.disabled=busy;logout.disabled=busy||activeAccountId===null;registration.lock(busy)}");
js=patch(js,"  if(!validAccount(identity?.accountId)||identity.accountId!==expected||activeAccountId!==expected)changedSession();","  if(restoring||!validAccount(identity?.accountId)||identity.accountId!==expected||activeAccountId!==expected)changedSession();");
js=patch(js," function show(row){"," function show(row,retry=false){");
js=patch(js,"  reconcile.hidden=row.registrationState!=='pending';","  reconcile.hidden=row.registrationState!=='pending';registration.show(row,retry);");
js=patch(js," async function selectObserved(id,expected){"," async function selectObserved(id,expected,retry=false){");
js=patch(js,"  verifyBinding(row,expected);show(row);","  verifyBinding(row,expected);show(row,retry);return row;");
js=patch(js,"   await wire('shop/reconcile',{operatingStreetId:id});","   const result=await wire('shop/reconcile',{operatingStreetId:id});");
js=patch(js,"   await selectObserved(id,expected);\n  }catch(error){actionFailure(error)}finally{lock(false)}\n });","   await selectObserved(id,expected,result?.state==='pending');\n  }catch(error){actionFailure(error)}finally{lock(false)}\n });");
js=patch(js," logout.addEventListener('click',async()=>{",` async function registerObserved(scope,input){
  if(busy||restoring||selected!==scope.operatingStreetId||activeAccountId===null)return;
  const expected=activeAccountId,id=scope.operatingStreetId;
  clear();lock(true);say('');
  try{
   await verifyIdentity(expected);
   const preflight=await wire('shop/registration-revision',{operatingStreetId:id});
   if(preflight?.operatingStreetId!==id||preflight.worldId!==scope.worldId||!Number.isSafeInteger(preflight.expectedRevision)||preflight.expectedRevision<1)throw Error('registration scope mismatch');
   await verifyIdentity(expected);
   const result=await wire('shop/register',{operatingStreetId:id,registration:{expectedRevision:preflight.expectedRevision,...input}});
   if(result?.state==='denied'){
    await selectObserved(id,expected);say('開店未完成：'+result.code+'。請先查核待確認紀錄。');return;
   }
   if(result?.state!=='committed'||result.accountId!==expected||result.operatingStreetId!==id||result.worldId!==scope.worldId||result.receipt?.worldId!==scope.worldId||!Number.isSafeInteger(result.receipt?.shopId))throw Error('registration receipt unverified');
   const row=await selectObserved(id,expected);
   if(row.registrationState!=='committed'||row.worldId!==scope.worldId||row.binding?.shopId!==result.receipt.shopId||row.binding?.accountId!==expected){clear();throw Error('binding receipt mismatch')}
   say('開店紀錄已確認；正式店主登入尚未開放。');
  }catch(error){actionFailure(error)}finally{lock(false)}
 }
 logout.addEventListener('click',async()=>{`);
js=patch(js,"  if(!event.persisted)return;\n  invalidate();","  if(!event.persisted)return;\n  restoring=true;invalidate();");
fs.writeFileSync(ingressPath,ingress);fs.writeFileSync(clientPath,js);
