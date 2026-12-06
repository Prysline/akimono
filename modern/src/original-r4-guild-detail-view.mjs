/** gd-o source read projection; no authority to read private files, jump, or transact. */
import {createHash} from 'node:crypto';
import {paginateStreetSource} from './original-r4-street-shop-list.mjs';
const pins={detail:'f3ef00c7c518f9c59d571867303674673db7b889',page:'aa8b04dcec124276cb5b4eeeba650137b4449779',time:'e164091d4dc6de084bb4770e0b9b4bf6005d9f3f',letter:'53c33a03bfa8023b259ddb822d6ae238c6e1fee4'};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('R4 guild detail: '+m);};
const int=Number.isSafeInteger,nat=x=>int(x)&&x>=0,id=x=>nat(x)&&x>0;
const text=x=>typeof x==='string',code=x=>text(x)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x),truth=x=>!!x&&x!=='0';
export function reviewGuildDetail(sources){
  for(const [k,sha] of Object.entries(pins)){
    const s=sources?.[k];
    if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const token=Object.freeze({committable:false});reviews.add(token);return token;
}
// Directory entries are ordered, already read with the original early-return semantics.
// D supplies a trusted public name-only projection, never password/IP data.
export function projectGuildDetail({review,street,guest,guild,detail,shops,catalog,leaderDirectory,townName,now,page=0}){
  if(!reviews.has(review)||!code(street)||typeof guest!=='boolean'||!code(guild)||!detail||!code(detail.leadt)||
     !id(detail.leader)||!nat(detail.representative)||![detail.name,detail.url,detail.appeal,detail.needed,townName].every(text)||
     !nat(now)||!int(page)||!Array.isArray(shops)||!Array.isArray(catalog)||!Array.isArray(leaderDirectory))fail('trusted snapshot required');
  const types=new Map(),ids=new Map();
  for(const i of catalog){if(!i||!nat(i.no)||!nat(i.type)||types.has(i.no))fail('compiled item types required');types.set(i.no,i.type);}
  if(!types.has(0))fail('original item zero required');
  for(const s of shops){
    if(!s||!id(s.id)||ids.has(s.id)||!text(s.guild)||!text(s.shopname))fail('ordered street DT required');
    ids.set(s.id,s);
  }
  for(const e of leaderDirectory){if(!e||!id(e.id)||!text(e.name))fail('ordered public name directory required');}
  const leaderName=detail.leader===1?'(宅配便のお知らせ)':leaderDirectory.find(e=>e.id===detail.leader)?.name??'(不明)';
  const selected=shops.map((s,i)=>({s,rank:i+1})).filter(x=>x.s.guild===guild);
  const pageInfo=paginateStreetSource(page,10,selected.length);
  const [current,,,next,prev,max]=pageInfo;
  const pageLinks=[];
  if(max){
    let start=Math.max(0,current-3),end=Math.min(max,current+3);
    if(end-start<6){if(end===max)start=Math.max(0,end-6);if(start===0)end=Math.min(max,6);}
    const link=(label,page,disabled=false)=>({label,page,disabled,route:'gd-o',guild});
    pageLinks.push(link('≪',0),link('＜',prev,prev<0));
    for(let p=start;p<=end;p++)pageLinks.push(link(p===current?'['+(p+1)+']':String(p+1),p,p===current));
    pageLinks.push(link('＞',next,next<=0),link('≫',max));
  }
  const rows=selected.slice(pageInfo[1],pageInfo[2]+1).map(({s,rank})=>{
    if(![s.name,s.icon,s.title,s.comment].every(text)||![s.rankingyesterday,s.rankingcount,s.foundation,s.showcasecount,s.job,s.dignity].every(nat)||!Number.isFinite(s.point)||!Array.isArray(s.showcase)||s.showcase.length<s.showcasecount)fail('member row required');
    let itemType=-1;const shelves=[];
    for(let slot=0;slot<s.showcasecount;slot++){
      const no=s.showcase[slot];if(!types.has(no))fail('unknown showcase item');
      shelves.push(no);const type=types.get(no);itemType=itemType!==-1&&type!==itemType?0:type;
    }
    const delta=s.rankingyesterday?s.rankingyesterday-rank:null;
    const rankLabel=delta===null?'(新)':delta===0?'( → )':delta<0?'(↓'+(-delta)+')':'(↑'+delta+')';
    const h=Math.trunc((now-s.foundation)/3600),foundedLabel=h<24?h+'時間':Math.trunc(h/24)+'日';
    return {rank,rankDelta:delta,rankLabel,point:s.point,ownerName:s.name,icon:s.icon,job:s.job,title:s.title,
      shopId:s.id,shopName:s.shopname,shopLink:guest?null:{route:'shop-b',shopId:s.id},guild:s.guild,
      rankingCount:s.rankingcount,dignity:s.dignity,itemType:itemType||null,shelves,foundedLabel,comment:truth(s.comment)?s.comment:''};
  });
  return {committable:false,guild,name:detail.name,homepage:truth(detail.url)?{route:'jump',guild}:null,
    leader:{name:leaderName,street:detail.leadt,townName},representative:ids.get(detail.representative)?.shopname??'不在',
    appeal:detail.appeal,needed:detail.needed,pageInfo,pageLinks,rows};
}
