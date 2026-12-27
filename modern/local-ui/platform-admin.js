// Presentation only. Every route checks the administrator again.
const $=id=>document.getElementById(id),notice=$('notice'),say=message=>{notice.textContent=message};
const el=(tag,text='',className='')=>{const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;return node};
const ruleName={'standard-street-source-v1':'標準街','uron-street-source-v1':'烏龍麵街','watlas-street-source-v1':'海商街'};
const streetLabel=row=>row.operatingStreetId+(ruleName[row.settingsVersionId]?'（'+ruleName[row.settingsVersionId]+'）':'');
const runtimeName={serving:'營運中',starting:'啟動中',closing:'停止中','not-attached':'沒有在執行'};
const actionName={'street-pause':'停止街道','street-resume':'恢復街道'};
const outcomeName={done:'完成',started:'進行中',unknown:'結果不明（伺服器中途關閉）'};
const reasons={ADMIN_PASSWORD_DENIED:'管理者密碼不正確，沒有執行。',PLATFORM_AUTH_RATE_LIMIT:'嘗試次數過多，請一分鐘後再試。',MASTER_AUTH_BUSY:'目前登入人數較多，請稍後再試。',
 PLATFORM_ADMIN_BUSY:'街道正在推進遊戲時間，請過幾秒再試。',PLATFORM_STREET_NOT_OWNED:'街道已經停止。',PLATFORM_STREET_ALREADY_SERVING:'街道已經在營運。'};
async function wire(path,body){
 const response=await fetch('/api/platform/admin/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
  ...(body===undefined?{}:{headers:{'Content-Type':'application/json','X-Akimono-Csrf':'1'},body:JSON.stringify(body)})});
 const data=await response.json();
 if(!response.ok)throw Object.assign(new Error(typeof data?.code==='string'?data.code:'PLATFORM_REQUEST_FAILED'),{status:response.status});
 return data;
}
function failure(error){
 if(error.message==='MASTER_SESSION_REQUIRED'){location.replace('/platform/login');return}
 if(error.message==='PLATFORM_ADMIN_REQUIRED'||error.message==='PLATFORM_ADMINISTRATION_UNAVAILABLE'){$('administration-room').hidden=true;say('這個主帳號不是管理者。');return}
 say(reasons[error.message]??(error.status?'操作未完成：'+error.message:'沒有收到結果，請重新整理頁面，從管理紀錄確認。'));
}
function button(text,className,action){
 const node=el('button',text,className);node.type='button';node.addEventListener('click',action);return node;
}
// The lists below grow long; what just happened stays in sight above them.
$('administration-room').before(notice);
let busy=false;
/** One request at a time; the page then shows what the server says now. */
async function act(path,body,done){
 if(busy)return;busy=true;say('處理中…');
 for(const node of document.querySelectorAll('button'))node.disabled=true;
 let message=done;
 try{await wire(path,body)}catch(error){message=null;failure(error)}
 busy=false;await load();if(message)say(message);
}
/** Asks for the administrator's own password before something serious. */
function askPassword(warning,label,send){
 const form=el('form','','admin-confirm'),field=el('label','你的主帳號密碼 '),input=el('input');
 Object.assign(input,{name:'password',type:'password',required:true,minLength:12,maxLength:128,autocomplete:'current-password'});
 field.append(input);
 const go=el('button',label,'primary');go.type='submit';
 form.append(el('p',warning,'unavailable'),field,go,button('取消','secondary',()=>form.remove()));
 form.addEventListener('submit',event=>{event.preventDefault();const password=input.value;input.value='';send(password)});
 return form;
}
function showStreets(rows){
 $('admin-streets').replaceChildren(...rows.map(row=>{
  const box=el('div','','admin-row'),id=row.operatingStreetId;
  box.append(el('strong',streetLabel(row)),el('span',row.paused?'維護中':runtimeName[row.runtimeState]??'異常：'+row.runtimeState));
  if(row.runtimeState==='serving')box.append(button('查看店鋪','secondary',()=>{chosen=id;void loadMembers()}));
  if(row.runtimeState==='serving'&&!row.paused)box.append(button('停止','secondary',()=>{
   document.querySelector('.admin-confirm')?.remove();
   const form=askPassword('停止後，玩家無法進入這條街。停止期間照樣計入遊戲時間：恢復時會一次補上，超過 7 天沒登入的店鋪會在決算時閉店。',
    '確認停止 '+id,password=>act('street/pause',{operatingStreetId:id,password},id+' 已停止。'));
   box.append(form);form.elements.password.focus();
  }));
  else if(row.state==='active'&&row.runtimeState==='not-attached')box.append(button('恢復','primary',()=>act('street/resume',{operatingStreetId:id},id+' 已恢復營運。')));
  return box;
 }));
}
const when=seconds=>new Date(seconds*1000).toLocaleString('zh-TW'),gold=n=>n.toLocaleString('zh-TW')+' G';
const blockName=block=>block===''?'':block==='stop'?'休業中':'凍結中：'+block;
const lines=(id,rows,empty)=>$(id).replaceChildren(...(rows.length?rows:[el('p',empty)]));
let chosen=null;
function showMembers({operatingStreetId,shops,closed}){
 $('admin-members').hidden=false;$('admin-members').querySelector('h2').textContent='● '+operatingStreetId+' 的店鋪（'+shops.length+' 家）';
 const nameOf=id=>shops.find(s=>s.shopId===id)?.shopName??id;
 lines('admin-shops',shops.map(shop=>{
  const box=el('div','','admin-row'),state=blockName(shop.block);
  box.append(el('strong',shop.shopName),el('span','店主 '+shop.ownerName),el('span','主帳號 '+(shop.loginName??'不明')));
  if(state)box.append(el('b',state));
  if(shop.sharingAllowed)box.append(el('span','已允許重複登錄'));
  box.append(el('small','資金 '+gold(shop.money)+'　人氣 '+Math.floor(shop.popularity/100)+'%　本日賣出 '+gold(shop.saleToday)+'　支出 '+gold(shop.payToday)+'　展示架 '+shop.shelves),
   el('small','開店 '+when(shop.foundedAt)+'　最後登入 '+when(shop.lastLoginAt)));
  if(shop.sameBrowser.length)box.append(el('small','和「'+shop.sameBrowser.map(nameOf).join('」「')+'」使用相同的網路位址與瀏覽器','admin-warning'));
  if(shop.sameAddress.length)box.append(el('small','和「'+shop.sameAddress.map(nameOf).join('」「')+'」使用相同的網路位址','admin-warning'));
  return box;
 }),'這條街目前沒有店鋪。');
 lines('admin-closed',closed.map(row=>{
  const box=el('div','','admin-row');box.append(el('strong',row.shopName),el('span','店主 '+row.ownerName),el('span',row.reason),el('small',when(row.closedAt)));return box;
 }),'沒有閉店紀錄。');
}
const faultName={SOURCE_SCHEDULE_UNAVAILABLE:'讀不到街道的時間',SOURCE_SCHEDULE_UNVERIFIED:'街道的時間資料不一致',ACCOUNT_PUBLICATION_UNCERTAIN:'存檔結果無法確認',ACCOUNT_RECOVERY_REQUIRED:'存檔需要人工處理'};
const faultSource={request:'處理玩家操作時',street:'讀寫街道時',time:'推進遊戲時間時'};
function showFaults(rows){
 lines('admin-faults',rows.map(row=>{
  const box=el('div','','admin-row');
  box.append(el('strong',faultName[row.code]??row.code),el('span',faultSource[row.source]),el('span',row.operatingStreetId??''),
   el('small','最後一次 '+when(row.lastAt)+'　第一次 '+when(row.firstAt)+(faultName[row.code]?'　'+row.code:'')));return box;
 }),'沒有異常。');
}
async function loadMembers(){
 if(chosen===null)return;
 try{showMembers(await wire('street/members',{operatingStreetId:chosen}))}
 catch(error){$('admin-members').hidden=true;if(error.message==='PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED')chosen=null;else failure(error)}
}
function showLog(rows){
 if(!rows.length){$('admin-log').textContent='還沒有紀錄。';return}
 $('admin-log').replaceChildren(...rows.map(row=>{
  const box=el('div','','admin-row');
  box.append(el('strong',actionName[row.action]??row.action),el('span',[row.operatingStreetId,row.target].filter(Boolean).join('／')),
   el('span',outcomeName[row.outcome]??'失敗：'+(reasons[row.code]??row.code)),el('small',when(row.at)+'　'+row.administrator));
  return box;
 }));
}
async function load(){
 try{showStreets(await wire('overview'));await loadMembers();showFaults(await wire('faults'));showLog(await wire('log'))}catch(error){failure(error)}
}
// A restored page must not show an earlier session's data.
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
void load();
