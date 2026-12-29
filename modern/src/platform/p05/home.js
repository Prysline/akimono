// P05 presentation only; E's existing authenticated API remains authoritative.
const $=id=>document.getElementById(id);
const form=$('credentials'),loginButton=$('login-button'),logout=$('logout');
const cards=$('street-cards'),notice=$('notice'),status=$('street-status');
const states=Object.freeze({unbound:'尚無店鋪歸屬',pending:'開店紀錄待確認',committed:'已確認店鋪歸屬',closed:'店鋪已閉店（自行關店，或超過 7 天未登入）'});
const validStreet=id=>typeof id==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(id);
const validRow=row=>row&&validStreet(row.operatingStreetId)&&Object.hasOwn(states,row.registrationState);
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
function clearSelection(){$('street-selection').hidden=true;$('binding').textContent=''}
function clearCards(){cards.replaceChildren();clearSelection()}
function setBusy(value){busy=restoring||value;loginButton.disabled=busy||signedIn;logout.disabled=busy||!signedIn;for(const button of cards.querySelectorAll('button'))button.disabled=busy}
function showSession(value,accountId=null){
 signedIn=value;activeAccountId=value?accountId:null;form.hidden=value;$('signed-in').hidden=!value;$('register-link').hidden=value;
 if(!value){clearCards();status.textContent='登入主帳號後即可查閱商店街。'}
}
function failure(error){if(restoring)return;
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
 if(!Array.isArray(rows)||!rows.every(validRow)||new Set(rows.map(r=>r.operatingStreetId)).size!==rows.length)throw Error('invalid street directory');
 clearCards();
 status.textContent=rows.length?'街道縮圖為暫用插圖，並非正式地理或街道風格設定。':'目前沒有可選擇的商店街。';
 rows.forEach((row,i)=>{
  const id=row.operatingStreetId,button=document.createElement('button');button.type='button';button.className='street';button.disabled=busy;
  const art=document.createElement('span');art.className='art art-'+(i%3);
  const img=document.createElement('img');img.src='/platform/p05/street-'+(i%3)+'.svg';img.alt='';art.append(img);
  const title=document.createElement('h3');title.textContent=id;
  const label=document.createElement('p');label.textContent=states[row.registrationState]+'｜查看街道資訊 ›';
  button.append(art,title,label);button.addEventListener('click',()=>select(id));cards.append(button);
 });
}
async function loadSession(expected){
 clearCards();status.textContent='正在查閱商店街…';
 let identity;
 try{identity=await wire('master')}catch(error){
  showSession(false);
  if(error.status===401)return;
  status.textContent='暫時無法確認登入狀態或查閱街道。';throw error;
 }
 if(!validAccount(identity?.accountId)||(expected!==undefined&&identity.accountId!==expected))changedSession();
 showSession(true,identity.accountId);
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
async function select(id){
 if(busy||!signedIn)return;
 const expected=activeAccountId;
 setBusy(true);clearSelection();notice.textContent='';
 try{
  await verifyIdentity(expected);
  const row=await wire('street/select',{operatingStreetId:id});
  await verifyIdentity(expected);
  if(!validRow(row)||row.operatingStreetId!==id)throw Error('selection scope mismatch');
  if(row.binding&&row.binding.accountId!==expected)changedSession();
  $('binding').textContent=id+'：'+states[row.registrationState];$('street-selection').hidden=false;
 }catch(error){if(error.status===401)showSession(false);failure(error)}finally{setBusy(false)}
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
 }catch(error){failure(error)}finally{setBusy(false)}
});
logout.addEventListener('click',async()=>{
 if(busy||!signedIn)return;
 const expected=activeAccountId;let submitted=false;
 setBusy(true);clearCards();notice.textContent='';
 try{
  await verifyIdentity(expected);
  submitted=true;await wire('master/logout',{});showSession(false);
 }catch(error){
  if(error.status===401)showSession(false);else if(submitted)status.textContent='登出結果尚未確認，請重新整理查核登入狀態。';
  failure(error);
 }finally{setBusy(false)}
});
void loadSession().catch(failure).finally(()=>setBusy(false));
// A restored browser page must not retain a previously authenticated directory.
window.addEventListener('pageshow',event=>{
 if(!event.persisted||restoring)return;
 restoring=true;showSession(false);setBusy(true);
 form.elements.loginName.value='';form.elements.password.value='';notice.textContent='';
 status.textContent='正在重新確認登入狀態…';
 location.reload();
});
