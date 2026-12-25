/** Frozen log.cgi t=3 / inc-html-ranking-3.cgi.
 * Input is the owning street's active DataRead rows in persisted order.
 * No SortDT, point recomputation, auth, HTML, mutation or world publication.
 */
import {createHash} from 'node:crypto';
import {STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';

const pins=Object.freeze({
 newsSource:'d499068d1e8df00abbab71e7bcdbb0b1290daaf2',
 awardSource:'1803e4a17be304c20fd0776b13b79c36d489a1fc',
 readSource:'e7a8add7b0291901e71fe797783b664dff1568a0',
 detailSource:'9a83d26fb29edee4032958f1e6de837a250f3384',
 customSource:'93d7f77df648df0c46e5dca4763afd3d2c48654b',
 configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',
 localeSource:'a512f6887cee214e66828769a382ad2b18bcd5b3',
});
const rules=Object.freeze([
 ['most-wins','rankingcount','最多優勝','優勝回数','count'],
 ['top-tax','taxyesterday','納税トップ','前期納税金','money'],
 ['richest','money','大富豪','資金','money'],
 ['poorest','money','貧乏ヒマなし','資金','money',true],
 ['highest-maintenance','costyesterday','維持費かかりすぎ','前期維持費','money'],
 ['most-garbage','trush','掃除サボりすぎ','ごみ','clean'],
 ['most-popular','rank','ただいま大人気','人気','rank'],
 ['least-popular','rank','お客さん来てぇ','人気','rank',true],
].map(Object.freeze));
const cleanLabels=['綺麗','清潔','普通','不潔','汚屋敷'];
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('R4 original news awards: '+m)};
export function reviewOriginalNewsAwards(sources,profile=STANDARD_STREET_PROFILE){
 for(const [key,sha] of Object.entries(pins)){
  const s=sources?.[key];
  if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+key);
 }
 const labels=Object.create(null);
 for(const key of new Set(['新聞：入賞リスト','回',...cleanLabels,...rules.flatMap(r=>r.slice(2,4))])){
  const marker='msgid '+JSON.stringify(key)+'\nmsgstr ';
  const start=sources.localeSource.indexOf(marker);
  if(start<0)fail('source locale '+key);
  const value=sources.localeSource.slice(start+marker.length).split('\n')[0];
  labels[key]=JSON.parse(value);
  if(!labels[key])fail('empty source locale '+key);
 }
 // _config.cgi @term: the street's own sign in front, nothing behind.
 const reviewed=Object.freeze({labels:Object.freeze(labels),moneyPrefix:profile.currencyPrefix,moneySuffix:''});
 reviews.add(reviewed);
 return reviewed;
}
function integer(value,field,{signed=false,empty=false}={}){
 if(empty&&(value===undefined||value===null||value===''))return 0;
 if(typeof value==='string'&&/^[+-]?\d+$/.test(value))value=Number(value);
 if(!Number.isSafeInteger(value)||(!signed&&value<0))fail('invalid '+field);
 return value===0?0:value;
}
function publicText(value,field,empty=false){
 if(empty&&(value===undefined||value===null))return '';
 if(typeof value!=='string'||(!empty&&!value.length))fail('invalid '+field);
 return value;
}
function readShop(row){
 if(!row||typeof row!=='object'||Array.isArray(row)||integer(row.status,'status')!==1)fail('active DataRead shop required');
 const id=integer(row.id,'id');
 if(!id)fail('invalid id');
 const icon=row.icon??'';
 if(!(typeof icon==='string'||Number.isSafeInteger(icon))||!/^[A-Za-z0-9_-]*$/.test(String(icon)))fail('invalid icon key');
 const shop={shopId:id,ownerName:publicText(row.name,'name'),shopName:publicText(row.shopname,'shopname'),
  icon:String(icon),comment:publicText(row.comment,'comment',true)};
 for(const field of new Set(rules.map(r=>r[1])))shop[field]=integer(row[field],field,{signed:field==='money',empty:true});
 return shop;
}
function display(reviewed,kind,value,mobile){
 const {labels}=reviewed;
 if(kind==='count')return {kind,text:String(value)+labels['回']};
 if(kind==='money')return {kind,text:reviewed.moneyPrefix+String(value).replace(/\B(?=(\d{3})+(?!\d))/g,',')+reviewed.moneySuffix};
 if(kind==='rank'){
  const percent=Math.trunc(value/100);
  return {kind,text:percent+'%',percent,bar:mobile?null:{filled:percent,empty:100-percent}};
 }
 const percent=Math.min(100,Math.trunc(value/50000));
 const label=labels[cleanLabels[Math.min(4,Math.trunc(percent/20))]];
 return {kind,text:label,percent,bar:mobile?null:{filled:percent,empty:100-percent}};
}
/** Pure public allowlist; does not return passwords, stock, user data or full DT. */
export function describeOriginalNewsAwards({reviewed,shops,mobile=false}){
 if(!reviews.has(reviewed)||!Array.isArray(shops)||typeof mobile!=='boolean')fail('reviewed source and street rows required');
 const order=shops.map(readShop);
 if(new Set(order.map(r=>r.shopId)).size!==order.length)fail('duplicate shop id');
 const result={source:'r4-frozen-news-awards.v1',title:reviewed.labels['新聞：入賞リスト'],mobile,rows:[]};
 // Empty original @DT dereferences $DT[0]; do not manufacture a fake winner.
 if(!order.length)return result;
 for(const [key,field,label,metricLabel,kind,reverse] of rules){
  // ECMAScript stable sort matches Perl sort. Each sort sees the previous
  // round's order; reverse applies to the complete array, including ties.
  if(reverse)order.reverse();
  else order.sort((a,b)=>a[field]===b[field]?0:a[field]>b[field]?-1:1);
  const {shopId,ownerName,shopName,icon,comment}=order[0];
  const value=order[0][field];
  result.rows.push({key,label:reviewed.labels[label],metric:field,metricLabel:reviewed.labels[metricLabel],
   shopId,ownerName,shopName,icon,comment,value,display:display(reviewed,kind,value,mobile)});
 }
 return result;
}

/** Shared original newspaper formats; source review is still required. */
export function formatOriginalNewsMoney(reviewed,value){
 if(!reviews.has(reviewed))fail('reviewed display source required');
 return display(reviewed,'money',integer(value,'money',{signed:true,empty:true}),false).text;
}
export function describeOriginalNewsPopularity(reviewed,value,mobile=false){
 if(!reviews.has(reviewed)||typeof mobile!=='boolean')fail('reviewed display source required');
 return display(reviewed,'rank',integer(value,'rank',{empty:true}),mobile);
}
