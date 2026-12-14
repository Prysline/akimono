/** Frozen street tree board, guild board, and wis forms. No publication authority. */
import {createHash} from 'node:crypto';
import {reviewBulletinBoards,listStreetBoardPosts} from './original-r4-bulletin-boards.mjs';
import {reviewWis} from './original-r4-wis.mjs';
const reviewed=new WeakMap(),fail=m=>{throw new RangeError('R4 exchange views: '+m);};
const int=Number.isSafeInteger,nat=n=>int(n)&&n>=0,id=n=>nat(n)&&n>0,text=x=>typeof x==='string';
const kinds=['(選択)','連絡','質問','回答','参考','依頼','意見','感想','取引','解決','その他'];
const values=['','連絡','質問','回答','参考','依頼','意見','感想','取引','解決',''];
export function reviewExchangeViews(sources){
 const board=reviewBulletinBoards(sources.board),wis=reviewWis(sources.wis);
 const pins={list:'be119c36717ea8dbc620444970029dd4f27b1d58',all:'bcc70d4e7e3ec88c3906622b0a481845fce96e10',page:'aa8b04dcec124276cb5b4eeeba650137b4449779',time:'e164091d4dc6de084bb4770e0b9b4bf6005d9f3f'};
 for(const [k,sha] of Object.entries(pins)){const s=sources?.[k];if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);}
 const token=Object.freeze({committable:false,boardReview:board,wisReview:wis});reviewed.set(token,true);return token;
}
const field=(type,name,value=null,size=null)=>({type,name,value,size});
const hidden=(name,value)=>field('hidden',name,String(value));
const submit=label=>field('submit',null,label);
const form=(route,fields,extra={})=>({action:'action.cgi',route,fields,...extra});
const decode=s=>s.replace(/&(amp|lt|gt|quot);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"'}[k]));
function date(t,tz){if(!t)return '--/--';const d=new Date((t+tz)*1000);if(!Number.isFinite(d.getTime()))fail('timestamp');const p=n=>String(n).padStart(2,'0');return p(d.getUTCMonth()+1)+'/'+p(d.getUTCDate())+' '+p(d.getUTCHours())+':'+p(d.getUTCMinutes());}
function cut(s){if([...s].length<=40)return s;let v=[...s].slice(0,40).join('');if(/^(?:(?:[\x81-\x9F|\xE0-\xEF][\x40-\x7E|\x80-\xFC])|(?:[\x20-\x7E\xA0-\xDF]))*.$/u.test(v))v=[...v].slice(0,-1).join('');return v;}
// Match source auto_link on escaped wire before decoding; emit text/link/break tokens only.
function body(s){
 const result=[];const emit=v=>{for(const [i,t] of v.split('<br>').entries()){if(i)result.push({type:'break'});if(t)result.push({type:'text',text:decode(t)});}};
 const re=/([^=^"]|^)(https?:\/\/[\w.~\-\/?&=;#:%+@]+)/g;
 let pos=0;for(const m of s.matchAll(re)){const at=m.index+m[1].length;emit(s.slice(pos,at));const url=decode(m[2]);result.push({type:'link',text:url,url});pos=at+m[2].length;}
 emit(s.slice(pos));return result;
}
function streetRow(r,now,tz,page){
 return {no:r.no,parentNo:r.reno==='no'?null:r.reno,rootNo:r.oya,depth:r.lx,subject:decode(cut(r.sub)),name:r.name,town:r.town,timeLabel:date(r.tm,tz),new:now-r.tm<86400,category:r.smail,categoryLabel:values[r.smail]??'',admin:r.name==='★管理者',link:{route:'treebbs',mode:'msgview',no:r.no,reno:r.reno,oya:r.oya,page},threadLink:r.lx===0?{route:'treebbs',mode:'allread',no:r.no,page}:null};
}
export function projectStreetBoardView({review,actor,townTitle,boardBytes='',nowSeconds,tzSeconds=32400,mode='list',page=0,list='',no=null,oya=null}){
 if(!reviewed.has(review)||!actor||!id(actor.id)||!text(actor.shopname)||!text(townTitle)||!nat(nowSeconds)||!int(tzSeconds)||!nat(page)||!text(list)||!['list','msgview','allread','formview'].includes(mode))fail('trusted street context');
 const rows=listStreetBoardPosts(boardBytes),out={committable:false,mode,page,reason:null,rows:[],articles:[],forms:[],links:[{route:'treebbs'},{route:'treebbs',mode:'formview'}]};
 const row=r=>streetRow(r,nowSeconds,tzSeconds,page);
 const article=r=>({...row(r),subject:decode(r.sub),body:body(r.message)});
 if(mode==='list'){
  let topic=0;for(const r of rows){if(r.reno==='no'||r.reno===0)topic++;if(topic>page&&topic<=page+10)out.rows.push(row(r));}
  out.topicCount=topic;out.pages=Array.from({length:Math.ceil(topic/10)},(_,i)=>({label:i+1,page:i*10,selected:page===i*10,link:{route:'treebbs',page:i*10,list}}));
  for(const [p,label] of [[page-10,'前ページ'],[page+10,'次ページ']])if(p>=0&&(p<page||p<topic))out.forms.push(form('treebbs',[hidden('page',p),hidden('list',list),submit(label)]));
  return out;
 }
 let subject='',prefix=[hidden('mode','form'),hidden('page',page)];
 if(mode==='allread'){
  if(!id(no))fail('thread id');
  // Original stops at first other thread after matching root.
  let started=false;for(const r of rows){if(r.oya===no){started=true;out.rows.push({...row(r),anchor:String(r.no)});out.articles.push(article(r));}else if(started)break;}
  return out;
 }
 if(mode==='msgview'){
  if(!id(no)||!id(oya))fail('article and root id');
  const selected=rows.find(r=>r.no===no&&r.oya===oya);
  if(!selected){out.reason='article unavailable';return out;}
  let found=false;const related=[];for(const r of rows){if(r.oya===oya)related.push(r);else if(found)break;if(r.no===no)found=true;}
  out.articles=[article(selected)];if(related.length>1)out.rows=related.map(r=>({...row(r),selected:r.no===no}));
  const s=selected.sub,m=s.match(/^Re\^(\d+):(.*)/),m2=s.match(/^Re:(.*)/);
  subject=decode(m?'Re^'+(Number(m[1])+1)+':'+m[2]:m2?'Re^2:'+m2[1]:'Re: '+s);
  prefix.push(hidden('action','res_msg'),hidden('no',no),hidden('oya',oya));
 }else prefix.push(hidden('no','new'));
 out.forms.push(form('treebbs',[...prefix,hidden('name',actor.shopname),hidden('town',townTitle),field('text','sub',subject,38),{type:'textarea',name:'message',value:'',rows:10,cols:62,wrap:'soft'},{type:'select',name:'smail',options:kinds.map((label,value)=>({label,value}))},submit(' 記事を投稿する ')],{enctype:'multipart/form-data'}));
 return out;
}
export function projectGuildBoardView({review,actor,definition,boardBytes='',page=0,nowSeconds,tzSeconds=32400,draft='',error=null}){
 if(!reviewed.has(review)||!actor||!id(actor.id)||!text(actor.guild)||!text(boardBytes)||!int(page)||!nat(nowSeconds)||!int(tzSeconds)||!text(draft)||!(error===null||text(error)))fail('trusted guild context');
 const out={committable:false,reason:null,rows:[],forms:[],pages:[]};
 if(!actor.guild){out.reason='使用不可です';return out;}
 if(definition?.code!==actor.guild||!text(definition.name))fail('guild definition mismatch');
 if(boardBytes!==''&&!boardBytes.endsWith('\n'))fail('guild board bytes');
 const rows=boardBytes===''?[]:boardBytes.slice(0,-1).split('\n').map(l=>{
  const a=l.split(',');if(a.length!==6||[0,1,3,5].some(i=>!/^(?:0|[1-9]\d*)$/.test(a[i])||!nat(Number(a[i]))))fail('guild board row');
  const [message,shopname='',name='']=a[4].split('\t');return {no:Number(a[5]),icon:Number(a[1]),town:a[2],shopname:Number(a[3])?shopname:'★管理者',name,timeLabel:date(Number(a[0]),tzSeconds),message:decode(message)};
 });
 const max=Math.max(0,Math.trunc((rows.length-1)/10)),current=Math.min(max,Math.max(0,page));
 out.page=current;out.guild=actor.guild;out.guildName=definition.name;out.rows=rows.slice(current*10,current*10+10);out.error=error;
 out.forms=[form('gd-bbs',[hidden('code',actor.guild),field('text','msg',draft,50),submit('書込')],{maxCharacters:180})];
 if(max){const add=(label,p,disabled=false)=>({label,page:p,disabled,link:disabled?null:{route:'gd-bbs',lpg:p}});out.pages=[add('≪',0),add('＜',current-1,current===0),...Array.from({length:max+1},(_,i)=>add(i===current?'['+(i+1)+']':String(i+1),i,i===current)),add('＞',current===max?0:current+1,current===max),add('≫',max)];}
 return out;
}
export function projectWisView({review,actor,shops}){
 if(!reviewed.has(review)||!actor||!id(actor.id)||!Array.isArray(shops))fail('trusted wis context');
 const ids=new Set(),options=[{value:-1,label:'－－相手選択－－'}];
 for(const s of shops){if(!s||!id(s.id)||ids.has(s.id)||s.status!==1||!text(s.shopname))fail('canonical local shops');ids.add(s.id);options.push({value:s.id,label:s.shopname});}
 if(!ids.has(actor.id))fail('actor not active');
 return {committable:false,messages:['相手に話しかけることができますよ。','くれぐれも失礼のないようにしてください。','・相手が受信する前に別なwisが送られると，最初のwisは消えてしまいます。','・相手がログインしていない場合，後になって受信されることがあります。','・チャット代わりに使うのは避けましょう。'],forms:[form('wis',[hidden('mode','plus'),{type:'select',name:'to',options},field('text','msg',null,60),hidden('form','plus'),submit('送信')],{maxCharacters:72})]};
}
