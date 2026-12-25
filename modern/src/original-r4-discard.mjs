/** Frozen item-t.cgi, ordinary independent no-guild branch.
 * Caller supplies only requested count; all prices/caps/flags are reviewed sources.
 * No external guild money or account authentication is manufactured. */
import {MAX_GOODS_ID,wholeStoreShape} from './platform/street-rule-profiles.mjs';
import {isAbsentGuild,isGuildCode,readStreetGuildFiles,editGuildMoney,writeGuildLedger} from './original-r4-street-guild.mjs';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {createHash} from 'node:crypto';
import {selectOriginalOwnerReadShop} from './original-r4-owner-read-scope.mjs';
import {reviewNormalCommerceItems} from './reviewed-normal-commerce-items.mjs';
import {validateSourceSparseMarket} from './original-admin-world-bootstrap.mjs';
const pins={formSource:'714e623b9fd1f40ce7c51b89503d2a801330f1bb',submitSource:'ded6d1efc44003b000e4f76562c6eb4ddcda4b29',calcSource:'586354a9a300e26d0e12a4efa512fa25760e3197',readSource:'e7a8add7b0291901e71fe797783b664dff1568a0',writeSource:'203f33b37511e838800a45b84183af98fcf46e4c',logSource:'0f9143c49d1552233f27754e3937e1cdc2740f0a'};
const reviews=new WeakSet();
const fail=s=>{throw new RangeError('R4 original discard: '+s)};
const safe=n=>Number.isSafeInteger(n)&&n>=0;
export function reviewOriginalDiscard(sources,{stableSingleSource=false}={}){
  if(typeof stableSingleSource!=='boolean')fail('explicit stable shop review');
  for(const [k,sha] of Object.entries(pins)){
    const s=sources[k];
    if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('frozen source drift '+k);
  }
  const numeric=reviewNormalCommerceItems(sources);
  const items=numeric.items.map((row,i)=>{
    const meta=sources.catalog.items.find(x=>x.id===row.id),limit=sources.limits[i];
    if(!meta||typeof meta.name!=='string'||typeof meta.scaleRaw!=='string'||!Number.isFinite(limit?.wslimit))fail('source ITEM metadata');
    return Object.freeze({...row,name:meta.name,scale:meta.scaleRaw,wslimit:limit.wslimit});
  });
  if(items.length!==sources.limits.length)fail('source ITEM count');
  const reviewed=Object.freeze({items:Object.freeze(items),...(stableSingleSource?{stableSingleSource:true}:{})});reviews.add(reviewed);return reviewed;
}
const validShopId=(reviewed,id)=>reviewed.stableSingleSource===true?Number.isSafeInteger(id)&&id>=100:id===1;
export function listOriginalDiscardOffers({reviewed,world,ownerId=null}){
  if(!reviews.has(reviewed))fail('source review required');
  if(ownerId!==null&&reviewed.stableSingleSource!==true)return [];
  const shop=selectOriginalOwnerReadShop({world,ownerId});
  if(shop?.status!==1||!validShopId(reviewed,shop.id))return [];
  return reviewed.items.filter(item=>safe(shop.item?.[item.id-1])&&shop.item[item.id-1]>0&&!item.flag.includes('t')).map(item=>{
    const owned=shop.item[item.id-1],human=item.flag.includes('h'),options=[];
    let prior=0;
    for(const n of [1,10,100,1000,10000,owned].sort((a,b)=>a-b)){
      if(n>owned||n===prior)break;
      options.push({count:n,label:n===owned?n+(human?'（全員）':'（全部）'):String(n)});
      prior=n;
    }
    return {itemId:item.id,owned,human,options};
  });
}
/** Clocked multi-owner command is an internal source-history shape, never an HTTP body. */
export function isReviewedMultiDiscardCommand(c){
  return c!==null&&typeof c==='object'&&Object.getPrototypeOf(c)===Object.prototype&&
    Object.keys(c).sort().join(',')==='count,expectedRevision,itemId,kind,observedAtSeconds,shopId'&&
    c.kind==='discard-item'&&safe(c.expectedRevision)&&safe(c.observedAtSeconds)&&
    safe(c.shopId)&&c.shopId>=100&&safe(c.itemId)&&c.itemId>=1&&c.itemId<=MAX_GOODS_ID&&safe(c.count)&&c.count>0;
}
export function projectOriginalDiscard({reviewed,world,command}){
  const multi=world.shops?.length>1;
  if(!reviews.has(reviewed)||command.kind!=='discard-item'||!validShopId(reviewed,command.shopId)||(multi?(!reviewed.stableSingleSource||!isReviewedMultiDiscardCommand(command)||command.expectedRevision!==world.revision||
       world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)):
       (world.shops?.length!==1||Object.hasOwn(command,'observedAtSeconds')))||
     !Number.isSafeInteger(command.itemId)||command.itemId<1||command.itemId>MAX_GOODS_ID||!safe(command.count)||!command.count||
     !validateSourceSparseMarket(world.market))fail('independent source discard command');
  const shop=multi?selectOriginalOwnerReadShop({world,ownerId:command.shopId}):world.shops[0],i=command.itemId-1,item=reviewed.items[i];
  const observedAtSeconds=multi?command.observedAtSeconds:world.nowSeconds;
  if(!shop||(multi&&(observedAtSeconds<world.nowSeconds||observedAtSeconds<shop.foundation||
     observedAtSeconds<shop.lastlogin)))fail('trusted multi-owner discard clock or actor');
  if(shop.id!==command.shopId||shop.status!==1||!isAbsentGuild(shop.guild)&&!(reviewed.stableSingleSource===true&&isGuildCode(shop.guild))||item.flag.includes('t')||
     !safe(shop.item?.[i])||shop.item[i]===0||!safe(shop.trush??0))fail('source discard gate');
  const count=Math.min(command.count,shop.item[i]),human=item.flag.includes('h');
  const next={...shop,item:[...shop.item],lastlogin:observedAtSeconds};
  next.item[i]-=count;
  let market=world.market,waste=0,subsidy=null,guildLedger=null;
  if(!human){
    waste=Math.trunc(item.price*count/5);
    next.trush=(shop.trush??0)+waste;
    if(!safe(next.trush))fail('garbage integer overflow');
    // item-t.cgi uses int(wslimit * shop count), NOT CheckWholeStore's +.99.
    const cap=item.wslimit<0?-item.wslimit:Math.trunc(item.wslimit*world.shops.length);
    const wholesale=[...market.wholesale];
    // Frozen item-t.cgi sums the remaining holding of EVERY store, including
    // the actor's successor. Do not use the old one-shop remaining stock.
    const held=world.shops.reduce((total,row)=>{
      const n=row.id===shop.id?next.item[i]:row.item?.[i];
      if(!safe(n)||!safe(total+n))fail('street stock bound');
      return total+n;
    },0);
    wholesale[i]=Math.max(0,Math.min(wholesale[i]+count,cap-held));
    const positions=[...new Set([...market.sparseWrittenSlots,i])].sort((a,b)=>a-b);
    const present=new Set(positions);
    const last=market.sourceWriteShape===wholeStoreShape(wholesale)?wholesale.length-1:positions.at(-1);
    const originalWholesaleCsv=Array.from({length:last+1},(_,j)=>present.has(j)?String(wholesale[j]):'').join(',');
    market={...market,wholesale,sparseWrittenSlots:positions,originalWholesaleCsv};
    if(!validateSourceSparseMarket(market))fail('source wholesale wire');
    if(shop.guild&&item.price){
      // The guild pays its discount rate back for what a member throws away.
      const {guilds,data}=readStreetGuildFiles(world),fund=data.get(shop.guild)?.money??0;
      subsidy=0;
      if(fund>0){
        subsidy=Math.min(Math.trunc(item.price*(guilds.get(shop.guild)?.dealrate??0)*count/1000),fund);
        editGuildMoney(data,shop.guild,-subsidy);next.money+=subsidy;
        if(!Number.isSafeInteger(next.money))fail('subsidy overflow');
        guildLedger=writeGuildLedger(data,guilds.keys());
      }
    }
  }
  // Frozen upstream locale/zh_TW.po: %1%2%3被丟棄了 / 被解雇了.
  const originalMessage=item.name+count+item.scale+(human?'被解雇了':'被丟棄了')+(guildLedger===null?'':'/商會發給了\\'+subsidy.toLocaleString('en-US'));
  return {shops:world.shops.map(row=>row.id===shop.id?next:row),market,receipt:{action:'discard-item',source:'r4-frozen-item-t-no-guild.v1',
    shopId:shop.id,itemId:item.id,requestedCount:command.count,discardedCount:count,stockAfter:next.item[i],
    timeSpentSeconds:0,garbageAdded:waste,garbageAfter:next.trush??0,wholesaleAfter:market.wholesale[i],originalMessage,...(subsidy===null?{}:{guildSubsidy:subsidy}),...(guildLedger===null?{}:{guildLedger})}};
}
