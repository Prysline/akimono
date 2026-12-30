// P05 presentation only; E's existing authenticated API remains authoritative.
import {describeStreets,streetCard} from '/platform/street-cards.js';
const $=id=>document.getElementById(id);
const form=$('credentials'),loginButton=$('login-button'),logout=$('logout');
const cards=$('street-cards'),notice=$('notice'),status=$('street-status');
const validAccount=id=>typeof id==='string'&&/^account-[a-z0-9][a-z0-9-]{0,62}$/.test(id);
let busy=true,signedIn=false,activeAccountId=null,restoring=false;
async function wire(route,body){
 if(restoring)throw Error('PAGE_RESTORING');
 const response=await fetch('/api/platform/'+route,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
  ...(body===undefined?{}:{headers:{'Content-Type':'application/json','X-Akimono-Csrf':'1'},body:JSON.stringify(body)})});
 const data=await response.json();
 if(restoring)throw Error('PAGE_RESTORING');
 if(!response.ok)throw Object.assign(new Error(typeof data?.code==='string'?data.code:'PLATFORM_REQUEST_FAILED'),{status:response.status,wait:Number(response.headers.get('Retry-After'))||0});
 return data;
}
function clearCards(){cards.replaceChildren()}
function setBusy(value){busy=restoring||value;loginButton.disabled=busy||signedIn;logout.disabled=busy||!signedIn}
function showSession(value,accountId=null,administrator=false){
 $('home').classList.toggle('member',value);$('administration').hidden=!(value&&administrator);
 signedIn=value;activeAccountId=value?accountId:null;form.hidden=value;$('signed-in').hidden=!value;$('register-link').hidden=value;$('nav-register').hidden=value;
 if(!value)clearCards();
}
function failure(error){if(restoring)return;
 if(error.message==='MASTER_PASSWORD_CHANGE_REQUIRED'){location.replace('/platform/password');return}
 if(error.message==='MASTER_PASSWORD_WAIT'){notice.textContent='這個帳號連續輸入錯誤的密碼，請等 '+Math.ceil((error.wait||60)/60)+' 分鐘再試。';return}
 if(error.message==='INVALID_MASTER_LOGIN'){notice.textContent='主帳號或密碼不正確。';return}
 notice.textContent='操作未完成：'+(error.status?error.message:'連線或回應異常。請先查核狀態，勿自動重送。')}
// Cookies are shared across tabs. An observed account change invalidates this
// page's presentation, not the other tab's session. Never auto-replay an action.
function changedSession(){
 showSession(false);
 status.textContent='主帳號登入狀態已變更，請重新整理確認。';
 throw Object.assign(Error('MASTER_SESSION_CHANGED'),{status:409});
}
async function verifyIdentity(expected){
 let identity;
 try{identity=await wire('master')}catch(error){
  showSession(false);
  if(error.status!==401)status.textContent='暫時無法確認登入狀態，請重新整理查核。';
  throw error;
 }
 if(!validAccount(identity?.accountId)||identity.accountId!==expected)changedSession();
}
function renderRows(rows){
 const described=describeStreets(rows);
 clearCards();
 status.textContent=!described.length?'目前沒有開放的商店街。':signedIn?'':'不用登入就能參觀街道。要開店時，再登入主帳號。';
 cards.append(...described.map(streetCard));
}
async function showPublicStreets(){
 try{renderRows(await wire('streets/public'))}catch(error){clearCards();status.textContent='街道目錄暫時無法讀取。';throw error}
}
async function loadSession(expected){
 clearCards();status.textContent='正在查閱商店街…';
 let identity;
 try{identity=await wire('master')}catch(error){
  showSession(false);
  if(error.status===401)return showPublicStreets();
  status.textContent='暫時無法確認登入狀態或查閱街道。';throw error;
 }
 if(!validAccount(identity?.accountId)||(expected!==undefined&&identity.accountId!==expected))changedSession();
 showSession(true,identity.accountId,identity.administrator===true);
 try{
  const rows=await wire('streets');
  await verifyIdentity(identity.accountId);
  if(Array.isArray(rows)&&rows.some(row=>row?.binding&&row.binding.accountId!==identity.accountId))changedSession();
  renderRows(rows);
 }catch(error){
  clearCards();
  if(error.status===401)showSession(false);else if(signedIn)status.textContent='街道目錄暫時無法讀取。';
  throw error;
 }
}
// Account names are kept in small letters; the page says which characters fit.
function guideLoginName(field){
 const check=()=>{field.setCustomValidity('');if(field.value&&!field.validity.valid)field.setCustomValidity('帳號為 3–64 個字元，以英文字母開頭，只能使用英文、數字和 . _ -。')};
 field.addEventListener('input',check);
 field.addEventListener('change',()=>{field.value=field.value.toLowerCase();check()});
 check();
}
guideLoginName(form.elements.loginName);
form.addEventListener('submit',async event=>{
 event.preventDefault();if(busy||signedIn)return;setBusy(true);notice.textContent='';
 const fields=new FormData(form),credentials={loginName:fields.get('loginName'),password:fields.get('password')};form.elements.password.value='';
 try{
  const login=await wire('master/login',credentials);form.elements.loginName.value='';
  if(!validAccount(login?.accountId))changedSession();
  await loadSession(login.accountId);
  // On a phone the streets moved above the form that was just used.
  if($('streets').getBoundingClientRect().top<0)$('streets').scrollIntoView();
 }catch(error){failure(error)}finally{setBusy(false)}
});
logout.addEventListener('click',async()=>{
 if(busy||!signedIn)return;
 const expected=activeAccountId;let submitted=false;
 setBusy(true);clearCards();notice.textContent='';
 try{
  await verifyIdentity(expected);
  submitted=true;await wire('master/logout',{});showSession(false);await showPublicStreets();
 }catch(error){
  if(error.status===401)showSession(false);else if(submitted)status.textContent='登出結果尚未確認，請重新整理查核登入狀態。';
  failure(error);
 }finally{setBusy(false)}
});
void loadSession().then(()=>{if(location.hash==='#streets')$('streets').scrollIntoView()}).catch(failure).finally(()=>setBusy(false));
// A restored browser page must not retain a previously authenticated directory.
window.addEventListener('pageshow',event=>{
 if(!event.persisted||restoring)return;
 restoring=true;showSession(false);setBusy(true);
 form.elements.loginName.value='';form.elements.password.value='';notice.textContent='';
 status.textContent='正在重新確認登入狀態…';
 location.reload();
});
