// Presentation only. E owns identity, selection, binding and reconciliation.
const notice=document.querySelector('#notice');
const say=message=>{notice.textContent=message};
async function wire(path,body){
 const response=await fetch('/api/platform/'+path,{
  method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
  ...(body===undefined?{}:{headers:{'Content-Type':'application/json','X-Akimono-Csrf':'1'},body:JSON.stringify(body)})
 });
 const data=await response.json();
 if(!response.ok)throw Object.assign(new Error(typeof data?.code==='string'?data.code:'PLATFORM_REQUEST_FAILED'),{status:response.status});
 return data;
}
function failure(error){
 if(error.status===401&&location.pathname==='/platform/streets'){location.replace('/platform/login');return}
 say('操作未完成：'+(error.status?error.message:'連線或回應異常。請先查核狀態，勿自動重送。'));
}
const form=document.querySelector('#credentials');
if(form){
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button');if(button.disabled)return;
  button.disabled=true;say('');
  const fields=new FormData(form),credentials={loginName:fields.get('loginName'),password:fields.get('password')};
  form.elements.password.value='';
  try{
   if(location.pathname==='/platform/register'){
    await wire('master/register',credentials);location.assign('/platform/login');
   }else{
    await wire('master/login',credentials);location.assign('/platform/streets');
   }
  }catch(error){failure(error)}finally{button.disabled=false}
 });
 form.querySelector('button').disabled=false;
}
const streets=document.querySelector('#streets');
if(streets){
 const selection=document.querySelector('#selection'),binding=document.querySelector('#binding'),reconcile=document.querySelector('#reconcile'),logout=document.querySelector('#logout');
 let selected=null,busy=false;
 function clear(){selected=null;selection.hidden=true;binding.textContent='';reconcile.hidden=true}
 function lock(value){busy=value;for(const button of document.querySelectorAll('button'))button.disabled=value}
 function show(row){
  if(!row||typeof row.operatingStreetId!=='string'||!['unbound','pending','committed'].includes(row.registrationState))throw Error('invalid selection');
  selected=row.operatingStreetId;selection.hidden=false;
  binding.textContent=row.operatingStreetId+'：'+({unbound:'尚無店鋪歸屬',pending:'開店紀錄待確認',committed:'已確認店鋪歸屬'}[row.registrationState]);
  reconcile.hidden=row.registrationState!=='pending';
 }
 async function select(id){
  if(busy)return;clear();lock(true);say('');
  try{const row=await wire('street/select',{operatingStreetId:id});if(row.operatingStreetId!==id)throw Error('scope mismatch');show(row)}catch(error){clear();failure(error)}finally{lock(false)}
 }
 reconcile.addEventListener('click',async()=>{
  if(busy||!selected)return;const id=selected;clear();lock(true);say('');
  try{
   await wire('shop/reconcile',{operatingStreetId:id});
   const row=await wire('street/select',{operatingStreetId:id});if(row.operatingStreetId!==id)throw Error('scope mismatch');show(row);
  }catch(error){clear();failure(error)}finally{lock(false)}
 });
 logout.addEventListener('click',async()=>{
  if(busy)return;clear();streets.replaceChildren();document.querySelector('#identity').textContent='';lock(true);
  try{await wire('master/logout',{});location.replace('/platform/login')}catch(error){failure(error)}finally{lock(false)}
 });
 async function load(){
  clear();lock(true);
  try{
   const identity=await wire('master');if(typeof identity?.accountId!=='string')throw Error('invalid identity');
   const rows=await wire('streets');if(!Array.isArray(rows))throw Error('invalid streets');
   document.querySelector('#identity').textContent='主帳號已登入';
   streets.replaceChildren();
   if(!rows.length){streets.textContent='目前沒有可選擇的商店街。';return}
   for(const row of rows){
    if(typeof row.operatingStreetId!=='string')throw Error('invalid street');
    const button=document.createElement('button');button.type='button';button.textContent=row.operatingStreetId;
    button.addEventListener('click',()=>select(row.operatingStreetId));streets.append(button);
   }
  }catch(error){streets.replaceChildren();clear();failure(error)}finally{lock(false)}
 }
 // A restored authenticated page must never display the previous session's
 // street/binding snapshot. Clear synchronously and re-authenticate via GET.
 window.addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  clear();streets.replaceChildren();document.querySelector('#identity').textContent='';lock(true);say('正在重新確認登入狀態…');
  location.reload();
 });
 void load();
}
