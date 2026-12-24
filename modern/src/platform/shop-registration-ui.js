// E-owned presentation for the existing /platform/streets candidate.
// No registration authority, credential persistence, new route or D session.
export function createShopRegistrationForm({container,submit}){
 const form=document.createElement('form');form.id='shop-registration';form.className='player-form';
 form.hidden=true;form.method='post';form.action='/platform/streets';
 const title=document.createElement('h3');title.textContent='開設店鋪';form.append(title);
 const explanation=document.createElement('p');explanation.textContent='請填寫店主資料。開店完成後，請以這裡設定的店主名稱與密碼進入店鋪。店主名稱最多 12 字，店鋪名稱 4–20 字；密碼最多 12 字，只能用英文字母、數字、「-」與「_」。';form.append(explanation);
 const fields={};
 for(const [name,label,type] of [['ownerName','店主名稱','text'],['shopName','店鋪名稱','text'],['icon','店主圖示編號','number'],['password','店主密碼','password'],['confirmation','確認店主密碼','password']]){
  const field=document.createElement('input');field.name=name;field.type=type;field.required=true;
  if(type==='password')field.autocomplete='new-password';
  if(type==='number'){field.min='0';field.step='1'}
  const wrap=document.createElement('label');wrap.append(label+' ',field);form.append(wrap);fields[name]=field;
 }
 const button=document.createElement('button');button.type='submit';button.className='primary';button.textContent='確認開店';button.disabled=true;form.append(button);
 container.append(form);
 let scope=null,locked=true;
 function clear(){scope=null;form.hidden=true;form.reset();button.disabled=true}
 function show(row,retry=false){
  clear();
  if(!['unbound','closed'].includes(row?.registrationState)&&!(retry&&row?.registrationState==='pending'))return;
  if(typeof row.operatingStreetId!=='string'||typeof row.worldId!=='string')return;
  scope=Object.freeze({operatingStreetId:row.operatingStreetId,worldId:row.worldId});
  form.hidden=false;button.disabled=locked;
 }
 function lock(value){locked=value;button.disabled=value||!scope}
 form.addEventListener('submit',event=>{
  event.preventDefault();if(locked||!scope||button.disabled)return;
  const input=Object.fromEntries(Object.entries(fields).map(([name,field])=>[name,field.value]));
  input.icon=fields.icon.valueAsNumber;if(!Number.isSafeInteger(input.icon))return;
  const selected=scope;lock(true);fields.password.value='';fields.confirmation.value='';
  void submit(selected,input);
 });
 return Object.freeze({clear,show,lock});
}
