/** B95 normal source street bulletin list/detail/thread read projection.
 * Uses B57's trusted scope and existing wire parser. No raw CGI HTML,
 * transport/session/IO/common authority or post capability.
 */
import {createHash} from 'node:crypto';
import {reviewAccountBoardScope,describeAccountBoard} from './b-account-board-scope.mjs';
import {listStreetBoardPosts} from './original-r4-bulletin-boards.mjs';
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('Street board views: '+m)};
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const pos=n=>nat(n)&&n>0;
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const digest=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
export function reviewStreetBoardViews(sources){
 const {list,all,...boardSources}=sources??{};
 for(const [s,p] of [[list,'be119c36717ea8dbc620444970029dd4f27b1d58'],[all,'bcc70d4e7e3ec88c3906622b0a481845fce96e10']]){
  if(typeof s!=='string'||digest(s)!==p)fail('source drift');
 }
 const token=Object.freeze({committable:false});
 reviews.set(token,reviewAccountBoardScope(boardSources));return token;
}
const decode=s=>s.replace(/<br>/g,'\n').replace(/&(amp|gt|lt|quot);/g,(_,v)=>({amp:'&',gt:'>',lt:'<',quot:'"'}[v]));
// Both original cut_subject helpers truncate the stored escaped string,
// before display decoding, then apply this exact legacy character rule.
function cutSubject(s){
 const a=[...s];if(a.length<=40)return s;
 const cut=a.slice(0,40).join('');
 return /^(?:(?:[\x81-\x9F|\xE0-\xEF][\x40-\x7E|\x80-\xFC])|(?:[\x20-\x7E\xA0-\xDF]))*.$/u.test(cut)?[...cut].slice(0,-1).join(''):cut;
}
function replySubject(s){
 let m=/^Re\^(\d+):(.*)/u.exec(s);
 if(m){const n=Number(m[1]);if(!nat(n)||!nat(n+1))fail('reply title range');return 'Re^'+(n+1)+':'+m[2]}
 m=/^Re:(.*)/u.exec(s);return m?'Re^2:'+m[1]:'Re: '+s;
}
function parse(body){
 if(!body||!nat(body.expectedRevision)||!nat(body.page)||!nat(body.page+10))fail('exact read selection');
 const keys=['expectedRevision','page','view'];
 if(body.view==='list'){if(!exact(body,keys))fail('exact list selection')}
 else if(body.view==='thread'){if(!exact(body,[...keys,'rootNo'])||!pos(body.rootNo))fail('exact thread selection')}
 else if(body.view==='detail'){if(!exact(body,[...keys,'rootNo','number'])||!pos(body.rootNo)||!pos(body.number))fail('exact detail selection')}
 else fail('unknown read view');
 return body;
}
export function describeStreetBoardView(input={}){
 const body=parse(input.body),review=reviews.get(input.review);
 if(!review)fail('source review required');
 const base=describeAccountBoard({...input,review,body:{expectedRevision:body.expectedRevision,boardKind:'street'}});
 if(!base.ok)return base;
 const raw=listStreetBoardPosts(input.board.file.status==='absent'?'':input.board.file.bytes);
 // This normal navigable slice requires unique article IDs and contiguous
 // rooted threads. Malformed/ambiguous imported rows are not repaired.
 const seen=new Set(),groups=[];let current;
 for(const [i,row] of raw.entries()){
  if(!pos(row.no)||seen.has(row.no)||row.smail>10)fail('ambiguous article rows');
  seen.add(row.no);
  if(row.reno==='no'){
   if(row.lx!==0||row.oya!==row.no)fail('invalid root row');
   current={rootNo:row.no,indices:[],byNo:new Map()};groups.push(current);
  }else{
   const parent=current?.byNo.get(row.reno);
   if(!parent||row.oya!==current.rootNo||row.lx!==parent.lx+1)fail('invalid thread row');
  }
  current.indices.push(i);current.byNo.set(row.no,row);
 }
 const {rows,...scope}=base;
 const summary=i=>{
  const r=rows[i],s=raw[i];
  return {number:r.number,parentNo:r.parentNo,rootNo:r.rootNo,depth:r.depth,
    subjectText:decode(cutSubject(s.sub)),shopName:r.shopName,town:r.town,
    postedAtSeconds:r.postedAtSeconds,category:r.category,
    isNew:input.observedAtSeconds-s.tm<24*3600};
 };
 const header={...scope,view:body.view,page:body.page};
 if(body.view==='list'){
  const n=groups.length;
  return {...header,rows:groups.slice(body.page,body.page+10).flatMap(g=>g.indices.map(summary)),
    topicCount:n,pageSizeTopics:10,previousPage:body.page>=10?body.page-10:null,
    nextPage:body.page+10<n?body.page+10:null,
    pages:Array.from({length:Math.ceil(n/10)},(_,i)=>i*10)};
 }
 const group=groups.find(g=>g.rootNo===body.rootNo);
 if(!group)return {ok:false,code:'STREET_BOARD_ARTICLE_UNAVAILABLE'};
 if(body.view==='thread')return {...header,rootNo:body.rootNo,summary:group.indices.map(summary),rows:group.indices.map(i=>rows[i])};
 const selected=group.indices.find(i=>raw[i].no===body.number);
 if(selected===undefined)return {ok:false,code:'STREET_BOARD_ARTICLE_UNAVAILABLE'};
 return {...header,rootNo:body.rootNo,article:rows[selected],
   related:group.indices.length>1?group.indices.map(i=>({...summary(i),selected:i===selected})):[],
   replyDraft:{parentNo:body.number,rootNo:body.rootNo,subjectText:decode(replySubject(raw[selected].sub))}};
}
