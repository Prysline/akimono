/** Original letter.cgi list/form views; mutations remain in projectLetterBox. */
import {createHash} from 'node:crypto';
import {reviewLetterBox,parseLetterBox} from './original-r4-letter-box.mjs';
const reviews=new WeakSet(),fail=m=>{throw new RangeError('R4 postal views: '+m);};
const nat=n=>Number.isSafeInteger(n)&&n>=0,id=n=>nat(n)&&n>0,text=x=>typeof x==='string',town=x=>text(x)&&/^[A-Za-z0-9_]+$/.test(x);
export function reviewPostalViews(sources){
  const transactionReview=reviewLetterBox(sources);
  const s=sources?.time;
  if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!=='e164091d4dc6de084bb4770e0b9b4bf6005d9f3f')fail('source drift time');
  const review=Object.freeze({committable:false,transactionReview});reviews.add(review);return review;
}
const field=(type,name,value=null,size=null)=>({type,name,value,size});
const hidden=(name,value)=>field('hidden',name,String(value));
const submit=(label,name=null)=>field('submit',name,label);
const form=fields=>({action:'action.cgi',route:'letter',fields});
const truth=s=>s!==''&&s!=='0';
const queryText=s=>s.replace(/["',]/g,' ').replace(/[\x00-\x1f]/g,'');
function timestamp(seconds,tz){
  if(!seconds)return '--/--';
  const d=new Date((seconds+tz)*1000);
  if(!Number.isFinite(d.getTime()))fail('timestamp range');
  const p=n=>String(n).padStart(2,'0');
  return p(d.getUTCMonth()+1)+'/'+p(d.getUTCDate())+' '+p(d.getUTCHours())+':'+p(d.getUTCMinutes());
}
export function projectPostalView({review,view='inbox',letterBytes='',nowSeconds,street,actor,directory,tzSeconds=32400,selection={},title='',msg=''}){
  if(!reviews.has(review)||!nat(nowSeconds)||!town(street)||!actor||!id(actor.id)||!Array.isArray(directory)||!Number.isSafeInteger(tzSeconds)||!text(title)||!text(msg)||!selection||typeof selection!=='object')fail('trusted current mailbox context');
  const towns=new Map();
  for(const t of directory){
    if(!t||!town(t.code)||towns.has(t.code)||!text(t.label)||!Array.isArray(t.shops))fail('canonical ordered town directory');
    const shops=new Map();
    for(const s of t.shops){if(!s||!id(s.id)||shops.has(s.id)||!text(s.name))fail('canonical recipient');shops.set(s.id,s.name);}
    towns.set(t.code,{label:t.label,shops});
  }
  if(!towns.has(street))fail('actor street absent');
  const rows=parseLetterBox(letterBytes).filter(r=>r.mode!==2&&nowSeconds-r.time<=172800);
  const incoming=rows.filter(r=>r.tot===street&&r.toid===actor.id),outgoing=rows.filter(r=>r.fromt===street&&r.fromid===actor.id);
  const remaining=Math.max(0,5-outgoing.length);
  const result={committable:false,view,forms:[],rows:[],reason:null,links:[{route:'letter'},{route:'letter',old:'list'},{route:'letter',form:'make'}],remaining,capacity:5,retentionSeconds:172800};
  const name=(t,n)=>n===1?'(宅配便のお知らせ)':towns.get(t)?.shops.get(n)??'(不明)';
  if(view==='inbox'||view==='sent'){
    const received=view==='inbox',list=received?incoming:outgoing;
    result.count=list.length;result.unread=list.filter(r=>r.mode===1).length;
    result.rows=list.map(r=>{
      const code=received?r.fromt:r.tot,n=received?r.fromid:r.toid;
      return {no:r.no,unread:r.mode===1,status:r.mode===1?'未読':received?'受信':'送信',timeLabel:timestamp(r.time,tzSeconds),peer:{street:code,id:n,name:name(code,n),townLabel:towns.get(code)?.label??''},title:r.title,msg:r.msg,reply:received?{route:'letter',form:'make',selection:{[code]:n}}:null};
    });
    if(list.length)result.forms.push(form([hidden('mode','delete'),...(received?[]:[hidden('old','list')]),...list.map(r=>field('checkbox','del_'+r.no,'1')),submit('選択した手紙を削除')]));
    result.readCommand=received?{kind:'read'}:null;
    result.sharedDeletionWarning=received?null:'相手のところからも削除されます';
    return result;
  }
  if(view!=='compose'&&view!=='confirm')fail('unknown view');
  if(!remaining){result.reason='これ以上の手紙を送ることはできません。';return result;}
  title=queryText(title);msg=queryText(msg);
  let recipient=null;
  for(const [code,t] of towns){
    const n=Object.hasOwn(selection,code)?selection[code]:-1;
    if(n!==-1&&!id(n))fail('recipient selection');
    if(n!==-1)recipient={code,id:n,name:name(code,n),townLabel:t.label,known:t.shops.has(n)};
  }
  if(view==='confirm'){
    if(!recipient)result.reason='宛先を指定してください。';
    // Raw Perl compares a name numerically to -1, so unknown names can pass.
    // Only a real directory target can proceed to our existing normal command.
    else if(!recipient.known)result.reason='存在しない店舗です。';
    else if(!truth(msg))result.reason='メッセージを記入してください。';
    else{
      if(!truth(title))title='（無題）';
      const tl=[...title].length,ml=[...msg].length;
      if(tl>40)result.reason='タイトルは半角40字(全角20字)までです。現在半角'+tl+'字です。';
      else if(ml>400)result.reason='内容文は半角400文字(全角200文字)までです。現在半角'+ml+'文字です。';
      else{
        result.preview={recipient:{street:recipient.code,id:recipient.id,name:recipient.name,townLabel:recipient.townLabel},title,msg};
        result.forms.push(form([hidden(recipient.code,recipient.id),hidden('title',title),hidden('msg',msg),hidden('form','make'),submit('送信','ok'),submit('再編集','ng')]));
        return result;
      }
    }
  }
  const columns=Math.max(1,Math.floor(towns.size/2+0.5));
  result.recipientColumns=columns;
  const selects=[...towns].map(([code,t],i)=>({type:'select',name:code,size:null,column:Math.floor(i/columns),townLabel:t.label,options:[{value:-1,label:'宛先選択',selected:false},...[...t.shops].map(([n,label])=>({value:n,label,selected:selection[code]===n}))]}));
  result.forms.push(form([...selects,field('text','title',title,40),field('text','msg',msg,60),hidden('form','check'),submit('送信確認')]));
  return result;
}
