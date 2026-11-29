/** gd-e / gd-m source views; typed display contracts, never transaction authority. */
import {createHash} from 'node:crypto';
import {reviewGuildEntry,readActiveGuildEntryRows} from './original-r4-guild-entry.mjs';
const pins={personnel:'5580c540934d04316ea4f37f9ea80aa213f2d628',reader:'b18dd3166709e270e5cb2d525ce404bca80551ca',entry:'f28cdcc1778534cbf1c84195df7ab749519be5a6',letter:'53c33a03bfa8023b259ddb822d6ae238c6e1fee4',func:'e7a8add7b0291901e71fe797783b664dff1568a0'};
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('R4 guild member forms: '+m);};
const id=x=>Number.isSafeInteger(x)&&x>0;
const code=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x);
const text=x=>typeof x==='string';
const own=(x,k)=>x&&Object.hasOwn(x,k)?x[k]:undefined;
export function reviewGuildMemberForms(sources){
  for(const [k,sha] of Object.entries(pins)){
    const s=sources?.[k];
    if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const review=Object.freeze({committable:false});reviews.set(review,reviewGuildEntry(sources));return review;
}
const input=(type,name,value,size=null)=>({type,name,value,size});
const option=(value,label,selected=false,disabled=false)=>({value,label,selected,disabled});
const select=(name,options,size=null)=>({type:'select',name,size,options});
const submit=label=>input('submit',null,label);
const hidden=(name,value,size=null)=>input('hidden',name,value,size);
const form=(route,fields,extra={})=>({action:'action.cgi',route,fields,...extra});
const pad=n=>String(n).padStart(2,'0');
// inc-func GetTime2HMS, mode omitted by EntryList. Only nonnegative active entries.
function remainingLabel(tm){
  const s=tm%60;if(tm<60)return pad(s)+'秒';
  const m=(tm-s)%3600;if(tm<3600)return m/60+'分';
  const h=(tm-s-m)/3600;
  if(h<72)return h+'時間'+(m?pad(m/60)+'分':'');
  return Math.trunc(h/24)+'日';
}
export function projectGuildMemberForms({review,handler,mode,street,actor,shops=[],definitions={},entryText=null,now,guildbattle=false,towns=[],selections={}}){
  if(!reviews.has(review)||!code(street)||!actor||!id(actor.id)||!(actor.guild===''||code(actor.guild))||typeof guildbattle!=='boolean'||!definitions||!Array.isArray(shops)||!Array.isArray(towns))fail('trusted current-street context required');
  const d=own(definitions,actor.guild);
  const staff=!!actor.guild&&!!d&&(d.leadt===street&&d.leader===actor.id||own(d.representatives,street)===actor.id);
  const view={committable:false,handler,mode:mode||(handler==='gd-e'?'leave':'join'),reason:null,messages:[],forms:[],entries:[]};
  const deny=()=>({...view,mode:'denied',reason:'bad request'});
  if(handler==='gd-e'){
    if(view.mode==='leave'){
      if(!actor.guild)return deny();
      view.messages=['ギルドを退団しますか？','メンバーに連絡してから退団することをおすすめします。'];
      if(guildbattle){view.messages.push('ギルド戦中は退団できません');return view;}
      view.forms.push(form('user',[hidden('key','user'),hidden('mode','guild',10),input('text','guild','',10),submit('退団する')],{confirmation:'leave',confirmationLabel:'leaveと入力'}));
    }else if(view.mode==='submit'){
      if(!staff)return deny();
      const seen=new Set(),options=[option(null,'選択')];
      for(const s of shops){
        if(!s||!id(s.id)||seen.has(s.id)||!text(s.shopname)||!(s.guild===''||code(s.guild)))fail('canonical local shop rows');
        seen.add(s.id);if(s.guild===actor.guild)options.push(option(s.id,s.shopname));
      }
      if(!seen.has(actor.id))fail('actor absent from current street');
      view.messages=['人事室では，メンバーに肩書きをつけたり，退団させたりできます。','ただし，この街のメンバーに限りますのでご注意ください。'];
      view.forms.push(form('gd-e',[hidden('edit','name'),select('id',options,1),input('text','name','',16),submit('命名する')],{title:'肩書き命名',titleLimit:20}));
      view.forms.push(form('gd-e',[hidden('edit','fire'),select('id',options,1),submit('退団させる'),input('text','guild','',10)],{title:'退団処分',confirmation:'leave',confirmationLabel:'leaveと入力'}));
    }else return deny();
    return view;
  }
  if(handler!=='gd-m')fail('unknown handler');
  if(view.mode==='joind'){
    // Source message alone does not prove that an invitation was consumed or a join committed.
    view.messages=['入団手続を完了しました。','ギルドの作戦室などであいさつしておくとよいでしょう。'];
    return view;
  }
  if(view.mode!=='join'&&view.mode!=='submit')return deny();
  if(view.mode==='join'&&actor.guild||view.mode==='submit'&&!staff)return deny();
  const rows=readActiveGuildEntryRows({reviewed:reviews.get(review),entryText:entryText??'',now});
  if(view.mode==='join'){
    view.messages=['入団するには，団長または軍師の許可が必要です。','入りたいギルドの入団条件を参照し，問い合わせてみるとよいでしょう。'];
    if(guildbattle){view.messages.push('ギルド戦中は入団できません');return view;}
    for(const row of rows){
      if(row.town!==street||row.id!==actor.id)continue;
      const label=own(definitions,row.guild)?.shortname??'';
      if(!text(label))fail('guild shortname');
      view.forms.push(form('gd-m',[hidden('edit','join'),hidden('guild',row.guild),submit('入団する')],{title:label,message:'入団許可が出ています。 '}));
    }
    if(!view.forms.length)view.messages.push('入団許可が出ていません');
    return view;
  }
  view.messages=['誰の入団を許可しますか？','一度許可すると，撤回はできないのでご注意ください。'];
  if(guildbattle){view.messages.push('ギルド戦中は許可できません');return view;}
  const lookup=new Map(),names=new Map(),fields=[],seen=new Set();
  const columnSize=Math.max(1,Math.trunc(towns.length/2+0.5));
  let stopped=false;
  for(let i=0;i<towns.length;i++){
    const t=towns[i];
    if(!t||!code(t.code)||seen.has(t.code)||!text(t.name)||(t.rows!==null&&!Array.isArray(t.rows)))fail('ordered public street rows');
    seen.add(t.code);names.set(t.code,t.name);
    if(t.rows===null)stopped=true;
    const read=stopped?null:t.rows;
    lookup.set(t.code,read);
    const selection=own(selections,t.code)??0;
    if(selection!==0&&!id(selection))fail('street selection');
    const options=[option(null,'選択')];
    // Unread source file leaves Ncount undefined; Perl 0..undef yields one empty row.
    // The synthetic empty option is display evidence only, never a submit target.
    if(read===null)options.push(option(null,'',selection===0,true));
    else for(const row of read){
      if(!row||!id(row.id)||!text(row.name))fail('public name row');
      options.push(option(row.id,row.name,selection===row.id));
    }
    fields.push({...select(t.code,options),townName:t.name,column:Math.trunc(i/columnSize)});
  }
  for(const row of rows){
    if(row.guild!==actor.guild)continue;
    const name=row.id===1?'(宅配便のお知らせ)':lookup.get(row.town)?.find(s=>s.id===row.id)?.name??'(不明)';
    view.entries.push({no:row.no,town:row.town,id:row.id,guild:row.guild,shopName:name,townName:names.get(row.town)??'',expiresAt:row.tm,remainingSeconds:row.tm-now,remainingLabel:'あと'+remainingLabel(row.tm-now)});
  }
  view.forms.push(form('gd-m',[...fields,hidden('edit','new'),submit('入団を許可する')],{title:'入団許可',selectionHint:'いずれか１つ',entryHeaders:['店名','所属街','有効期限']}));
  return view;
}
