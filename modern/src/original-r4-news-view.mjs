/** Frozen log.cgi + ReadLog and inc-html-log.cgi independent owner view.
 * Only existing live log0/log1 and current source EVENT INFO are projected.
 * No new public/private authorization, disk mutation, or multi-shop ranking. */
import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {queryOriginalNews,sourcePageNumbers} from './shared-source-news-query.mjs';
const pins={newsViewSource:'d499068d1e8df00abbab71e7bcdbb0b1290daaf2',newsHtmlSource:'830196aa4a1b10f26934ec34675a239b19d822f8',newsPageSource:'aa8b04dcec124276cb5b4eeeba650137b4449779',newsTimeSource:'e164091d4dc6de084bb4770e0b9b4bf6005d9f3f',logSource:'0f9143c49d1552233f27754e3937e1cdc2740f0a',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',rebelDsl:'923634e58a05beca9ab004515fc7669d53a1ba3a',compilerSource:'1da8cce1e76ad6159325a37faec68efaa82c7f69'};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('R4 original news: '+m)};
export function reviewOriginalNews(sources,profile=STANDARD_STREET_PROFILE){
 for(const [key,sha] of Object.entries(streetSourcePins(pins,profile))){
  const s=sources[key];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+key);
 }
 if(!/\$LIST_PAGE_ROWS_PC\s*=25\s*;/.test(sources.configSource)||!/\$TZ_JST\s*=60\*60\*9\s*;/.test(sources.configSource))fail('source paging or time config');
 const declarations=[...parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks,...parseDsl(sources.rebelDsl,'custom/inc-rebel-data.cgi').blocks].filter(b=>b.kind==='EVENT');
 const infos=Object.freeze(Object.fromEntries(declarations.map(b=>[b.fields.code[0].value,b.fields.info?.[0]?.value??''])));
 if(Object.keys(infos).length!==profile.sourceCounts.events)fail('original EVENT info set');
 if(sources.ownerMainSource!=null&&createHash('sha1').update('blob '+Buffer.byteLength(sources.ownerMainSource)+'\0').update(sources.ownerMainSource).digest('hex')!=='f4c899ad28eb9a38445a60d3b050048f0a40528b')fail('source drift ownerMainSource');
 if(sources.ownerMainSource!=null&&!/\$MAIN_LOG_PAGE_ROWS\s*=10\s*;/.test(sources.configSource))fail('source owner topic rows');
 const reviewed=Object.freeze({infos,pageRows:25,timezoneSeconds:9*3600,ownerMainReviewed:sources.ownerMainSource!=null});reviews.add(reviewed);return reviewed;
}
function timeLabel(seconds,timezoneSeconds){
 if(!seconds)return '--/--';
 const d=new Date((seconds+timezoneSeconds)*1000);
 if(!Number.isFinite(d.getTime()))fail('source timestamp');
 const pad=n=>String(n).padStart(2,'0');
 return pad(d.getUTCMonth()+1)+'/'+pad(d.getUTCDate())+' '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes());
}
export function describeOriginalNews({reviewed,world}){
 if(!reviews.has(reviewed)||world?.shops?.length!==1||world.shops[0].id!==1||world.shops[0].status!==1)fail('local owner required');
 const shop=world.shops[0],live=world.period?.disk?.live;
 if(!live||typeof live['log0.cgi']?.bytes!=='string'||typeof live['log1.cgi']?.bytes!=='string')fail('source live log files');
 const rows=[];
 for(const name of ['log0.cgi','log1.cgi']){
  for(const wire of live[name].bytes.split('\n')){
   if(!wire)continue;
   const m=/^(\d+)\t(\d+)\t(\d+)\t([^\r\n\t]*)$/.exec(wire);
   if(!m)fail('source log row');
   const [timestamp,mode,id]=m.slice(1,4).map(Number);
   if(![timestamp,mode,id].every(Number.isSafeInteger)||timestamp>world.nowSeconds)fail('source log values');
   if(id!==0&&id!==shop.id)continue;
   rows.push({timestamp,mode,id,private:id===shop.id,message:m[4],wire,timeLabel:timeLabel(timestamp,reviewed.timezoneSeconds)});
  }
 }
 const eventMessages=[];
 for(const code of Object.keys(world.period.eventState)){
  if(!Object.hasOwn(reviewed.infos,code))fail('unknown active EVENT');
  if(reviewed.infos[code])eventMessages.push(reviewed.infos[code]);
 }
 eventMessages.sort();
 return {source:'r4-frozen-news-owner.v1',pageRows:reviewed.pageRows,targets:[shop.shopname],eventMessages,rows,...(reviewed.ownerMainReviewed?{recentRows:rows.filter(r=>shop.shopname==='0'||r.wire.includes(shop.shopname)).slice(0,10)}:{})};
}

const streetReviews=new WeakMap();
/** Separate review preserves existing independent owner DTO. */
export function reviewOriginalStreetNews(sources,profile=STANDARD_STREET_PROFILE){
 const news=reviewOriginalNews(sources,profile);
 if(!news.ownerMainReviewed||!/\$LIST_PAGE_ROWS_MOBILE\s*=5\s*;/.test(sources.configSource))fail('source topic and mobile config');
 for(const [key,sha] of Object.entries({readSource:'e7a8add7b0291901e71fe797783b664dff1568a0',localeSource:'a512f6887cee214e66828769a382ad2b18bcd5b3'})){
  const s=sources[key];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+key);
 }
 const labels={};
 for(const key of ['●新聞：速報','%1の出来事','全','重要','情報','行動','秘','検索','情報はありません']){
  const marker='msgid '+JSON.stringify(key)+'\nmsgstr ',i=sources.localeSource.indexOf(marker);
  if(i<0)fail('source locale '+key);
  labels[key]=JSON.parse(sources.localeSource.slice(i+marker.length).split('\n')[0]);
 }
 const reviewed=Object.freeze({source:'r4-frozen-street-news.v1'});streetReviews.set(reviewed,{news,labels});return reviewed;
}
/** D supplies authenticated owner ID or null for guest and already selected
 * street's live log0/log1 bytes. No archive log2, raw unauthorized rows,
 * arbitrary actor selection, or disk/auth authority in this projection. */
export function describeOriginalStreetNews({reviewed,shops,ownerId=null,live,nowSeconds,eventState,mobile=false,topic=false,mode=0,keyword='',target='',page=0}){
 const review=streetReviews.get(reviewed);
 if(!review||!Array.isArray(shops)||!Number.isSafeInteger(nowSeconds)||nowSeconds<0||
    typeof mobile!=='boolean'||typeof topic!=='boolean'||ownerId!==null&&(!Number.isSafeInteger(ownerId)||ownerId<1)||
    ![0,1,2,3].includes(mode)||typeof keyword!=='string'||typeof target!=='string'||!Number.isSafeInteger(page)||
    !eventState||typeof eventState!=='object'||Array.isArray(eventState))fail('trusted source street news input');
 const ids=new Set();
 for(const s of shops){
  if(!s||s.status!==1||!Number.isSafeInteger(s.id)||s.id<1||ids.has(s.id)||typeof s.shopname!=='string'||!s.shopname)fail('active same-street news shops');
  ids.add(s.id);
 }
 const owner=ownerId===null?null:shops.find(s=>s.id===ownerId);
 if(ownerId!==null&&!owner||topic&&!owner)fail('authenticated news owner');
 const rows=[];
 for(const name of ['log0.cgi','log1.cgi']){
  const bytes=live?.[name]?.bytes;
  if(typeof bytes!=='string')fail('source live log files');
  for(const wire of bytes.split('\n')){
   if(!wire)continue;
   const m=/^(\d+)\t(\d+)\t(\d+)\t([^\r\n\t]*)$/.exec(wire);
   if(!m)fail('source log row');
   const [timestamp,mode,id]=m.slice(1,4).map(Number);
   if(![timestamp,mode,id].every(Number.isSafeInteger)||timestamp>nowSeconds)fail('source log values');
   // Guest CheckUserPass(1) has id=-1: never treat public id 0 as private.
   if(id!==0&&id!==ownerId)continue;
   rows.push({timestamp,mode,id,private:id!==0&&id===ownerId,message:m[4],wire,timeLabel:timeLabel(timestamp,review.news.timezoneSeconds)});
  }
 }
 const eventMessages=[];
 for(const code of Object.keys(eventState)){
  if(!Object.hasOwn(review.news.infos,code))fail('unknown active EVENT');
  if(review.news.infos[code])eventMessages.push(review.news.infos[code]);
 }
 eventMessages.sort();
 const labels=review.labels,pageRows=topic?10:mobile?5:25;
 const q=topic?{mode:0,keyword:'',target:owner.shopname,page:0}:{mode,keyword,target,page};
 const filtered=queryOriginalNews({rows,pageRows},q);
 function publicRow({timestamp,mode,private:own,message,timeLabel}){
  const kind=own?'private':mode===1?'important':mode===2?'info':mode===3?'action':'normal';
  const label=own?labels['秘']:mode===1?labels['重要']:mode===2?labels['情報']:mode===3?labels['行動']:null;
  return {timestamp,mode,private:own,message,timeLabel:mobile||own?null:timeLabel,kind,label,mobilePrefix:mobile?(own?label+':':mode===1?'★'+label+':':mode===2?'●'+label+':':mode===3?'○'+label+':':''):null};
 }
 const {rows:found,...paging}=filtered;
 return {source:reviewed.source,title:topic?labels['%1の出来事'].replace('%1',owner.shopname):labels['●新聞：速報'],
  guest:owner===null,mobile,topic,pageRows,...paging,...(topic?{page:0,pageMax:0,pagePrev:0,pageNext:0}:{}),
  pageNumbers:topic||!paging.pageMax?[]:sourcePageNumbers(paging.page,paging.pageMax),
  search:topic?null:{mode:q.mode,keyword:q.keyword,target:q.target,targets:[{name:'',label:labels['全']},...shops.map(s=>({name:s.shopname,label:s.shopname}))],modes:['全','重要','情報','行動'].map((k,value)=>({value,label:labels[k]})),submitLabel:labels['検索']},
  eventMessages:topic?[]:eventMessages,rows:found.map(publicRow),
  emptyRow:found.length?null:publicRow({timestamp:0,mode:0,private:false,message:labels['情報はありません'],timeLabel:'--/--'})};
}
