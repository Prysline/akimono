/** Frozen shop-m.cgi / GetWholeStore public wholesale list. Read-only.
 * D supplies one authoritative street and optional authenticated owner.
 * No buy authorization, RNG, stock, session or persistence mutation. */
import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {isReviewedNormalCommerceItems} from './reviewed-normal-commerce-items.mjs';
import {calculateSourceWholesalePrice} from './standard-street-market-buy-registry.mjs';
import {sourcePage,sourcePageNumbers} from './shared-source-news-query.mjs';
const pins={marketListSource:'0f40e0939c5376deb5257632feef39abfdf7a096',wholeSource:'778badaf157326bcfd1f8fa1e310d94f94995eb3',pageSource:'aa8b04dcec124276cb5b4eeeba650137b4449779',compilerSource:'1da8cce1e76ad6159325a37faec68efaa82c7f69',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',localeSource:'a512f6887cee214e66828769a382ad2b18bcd5b3',imageSource:'052f580fdc420c630bb907187d4e2e1382f0c669'};
const reviews=new WeakMap(),fail=m=>{throw new RangeError('R4 original wholesale market: '+m)},nat=n=>Number.isSafeInteger(n)&&n>=0;
const field=(b,k)=>b.fields[k]?.at(-1)?.value;
export function reviewOriginalWholesaleMarket(sources,profile=STANDARD_STREET_PROFILE){
 for(const [k,sha] of Object.entries(streetSourcePins(pins,profile))){
  const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
 }
 const p=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi');
 if(p.issues.length||p.counts.items!==profile.itemCount||!/\$LIST_PAGE_ROWS_PC\s*=25\s*;/.test(sources.configSource)||!/\$LIST_PAGE_ROWS_MOBILE\s*=5\s*;/.test(sources.configSource))fail('source list config');
 const def=p.blocks.find(b=>b.kind==='DEFINE'),items=[],labels={};
 for(const b of p.blocks.filter(b=>b.kind==='ITEM')){
  const id=Number(field(b,'no')),name=field(b,'name'),code=field(b,'code'),scale=field(b,'scale')??field(def,'scale'),base=field(b,'base');
  const pair=base===undefined?['0','0']:base.split('/');
  const [priceBase,priceHalf]=pair.map(Number);
  if(!nat(id)||id<1||id>profile.itemCount||!name||!code||!scale||pair.length!==2||!pair.every(s=>/^\d+$/.test(s))||!nat(priceBase)||!nat(priceHalf)||base!==undefined&&!priceHalf)fail('source ITEM display');
  items.push(Object.freeze({id,name,code,scale,priceBase,priceHalf}));
 }
 if(new Set(items.map(x=>x.id)).size!==profile.itemCount)fail('source ITEM order');
 for(const key of ['市場','残%1%2','%1%2所持']){
  const marker='msgid '+JSON.stringify(key)+'\nmsgstr ',i=sources.localeSource.indexOf(marker);
  if(i<0)fail('source locale '+key);
  labels[key]=JSON.parse(sources.localeSource.slice(i+marker.length).split('\n')[0]);
 }
 const reviewed=Object.freeze({source:'r4-frozen-wholesale-market.v1',currencyPrefix:profile.currencyPrefix,items:Object.freeze(items),labels:Object.freeze(labels)});reviews.set(reviewed,true);return reviewed;
}
const format=(s,...v)=>s.replace(/%([12])/g,(_,n)=>String(v[Number(n)-1]));
const money=(prefix,n)=>prefix+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
/** owner is a trusted actor row, never inferred from the first shop or
 * supplied via a public query ID. Guest rows intentionally have no holdings. */
export function describeOriginalWholesaleMarket({reviewed,normalCommerce,wholesale,owner=null,mobile=false,page=0}){
 if(!reviews.has(reviewed)||!isReviewedNormalCommerceItems(normalCommerce)||
    !Array.isArray(wholesale)||wholesale.length!==reviewed.items.length||!wholesale.every(nat)||
    typeof mobile!=='boolean'||!Number.isSafeInteger(page)||
    owner!==null&&(!owner||owner.status!==1||!nat(owner.id)||!owner.id||!Array.isArray(owner.item)||owner.item.length!==reviewed.items.length||!owner.item.every(nat)))fail('trusted source market input');
 const pageRows=mobile?5:25,visible=reviewed.items.filter(x=>wholesale[x.id-1]>0),paging=sourcePage(visible.length,pageRows,page);
 const rows=visible.slice(paging.start,paging.end+1).map((x,i)=>{
  const shelf=paging.start+i,stock=wholesale[x.id-1],item=normalCommerce.items[x.id-1],owned=owner?.item[x.id-1]??0;
  const price=calculateSourceWholesalePrice({basePrice:item.price,marketStock:stock,priceBase:x.priceBase,priceHalf:x.priceHalf});
  return {itemId:x.id,name:x.name,scale:x.scale,typeId:item.type,shelf,price,priceText:'@'+money(reviewed.currencyPrefix,price),stock,stockText:format(reviewed.labels['残%1%2'],stock,x.scale),
   owned:owner===null?null:owned,ownedText:owner!==null&&owned?format(reviewed.labels['%1%2所持'],owned,x.scale):null,
   purchaseLink:owner===null?null:{kind:'buy',buy:'0!'+shelf+'!'+x.id,bk:'m!'+paging.page}};
 });
 return {source:reviewed.source,title:reviewed.labels['市場'],guest:owner===null,mobile,pageRows,total:visible.length,...paging,
  pageNumbers:paging.pageMax?sourcePageNumbers(paging.page,paging.pageMax):[],pageLink:{kind:'shop-m'},rows};
}
