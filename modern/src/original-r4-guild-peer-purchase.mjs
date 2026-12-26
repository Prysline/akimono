/** R4 exact-source normal peer purchase candidate, including global FUNCBUY no-op
 * for a non-market purchase. This never authorizes players, CAS or disk commits.
 * Controlled RNG values are source differential inputs, never runtime evidence.
 */
import {createHash} from 'node:crypto';
import {STANDARD_STREET_PROFILE,isGoodsCount,streetSourcePins,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {loadStandardStreetModel} from './standard-street-model.mjs';
import {quoteUnguildedPurchase} from './economy-model.mjs';
import {compileLiteralItemLimit} from './item-limit-model.mjs';
import {describeOriginalBuyForm} from './original-r4-buy-form.mjs';
const pins=Object.freeze({
  buy:'6ba8df9a733ed16c490389414cd94934fe1185ca',
  calc:'586354a9a300e26d0e12a4efa512fa25760e3197',
  item:'b39400d7dc0ab80062c392ae2bbc923e24ecacf8',
  detail:'9a83d26fb29edee4032958f1e6de837a250f3384',
  guild:'6593aa8a3ae4a1695c2418f12a3776f0053454ac',
  itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',
  rebelDsl:'923634e58a05beca9ab004515fc7669d53a1ba3a',
});
const models=new WeakMap();
const fail=m=>{throw new RangeError('R4 guild peer purchase: '+m)};
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const signed=x=>Number.isSafeInteger(x);
const sameKeys=(a,b)=>Object.keys(a).sort().join(',')===Object.keys(b).sort().join(',');
const ledgerKeys=['money','in','out','atk','def'];
export function reviewGuildPeerPurchase(sources){
  if(!plain(sources)||!sameKeys(sources,pins))fail('exact source set');
  for(const [k,pin] of Object.entries(streetSourcePins(pins,streetProfileOf(pins,sources)))){
    const s=sources[k];
    if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail('source drift '+k);
  }
  const model=loadStandardStreetModel(sources.itemDsl,sources.rebelDsl,streetProfileOf(pins,sources));
  const profile=streetProfileOf(pins,sources),standard=profile===STANDARD_STREET_PROFILE;
  const item=model.items.find(x=>x.id===79);
  if(standard&&(!item||item.price!==10000||item.limitRaw!=='10/0'||item.funcbRaw!==null))fail('ITEM 79 metadata');
  const r=Object.freeze({source:'r4-guild-peer-purchase-candidate.v1',committable:false});
  const eligible=model.items.filter(x=>x.price>0&&!x.flagRaw.split('|').includes('noshowcase')&&x.funcbRaw===null);
  const limits=new Map(eligible.map(x=>[x.id,compileLiteralItemLimit(x.limitRaw).limit]));
  if(limits.size!==profile.peerGoods)fail('frozen normal peer catalog');
  // CheckUserPass requires generated FUNCINIT before the peer buy handler.
  // Source time starts at 20m and applies the buyer's two transport modifiers
  // in original order; unlike wholesale, peer buy does not halve it again.
  const appraiser=model.items.find(x=>x.id===24),{transport}=profile;
  if(!standard&&transport.kind==='explorer'){
    if(!sources.itemDsl.includes("$TIME_SEND_ITEM=int($TIME_SEND_ITEM/2) if $DT->{job} eq 'explore';"))fail('frozen peer FUNCINIT transport');
  }else if(!standard){
    if(transport.kind!=='bicycle-and-car'||!sources.itemDsl.includes('$TIME_SEND_ITEM=int($TIME_SEND_ITEM/4*3) if (($DT->{item}[@@ITEMNO"腳踏車"-1])&&(!$DT->{item}[@@ITEMNO"汽車"-1]));')||
       !sources.itemDsl.includes('$TIME_SEND_ITEM=int($TIME_SEND_ITEM/4) if $DT->{item}[@@ITEMNO"汽車"-1];')||
       model.items[transport.bicycleIndex]?.name!=='腳踏車'||model.items[transport.carIndex]?.name!=='汽車')fail('frozen peer FUNCINIT transport');
  }else if(appraiser?.code!=='skill-mekiki'||appraiser.name!=='行家的精隨'||
     !sources.itemDsl.includes('$TIME_SEND_ITEM=int($TIME_SEND_ITEM/4*3) if $DT->{item}[@@ITEMNO"行家的精隨"-1];')||
     !sources.itemDsl.includes("$TIME_SEND_ITEM=int($TIME_SEND_ITEM/2) if $DT->{job} eq 'peddle';"))fail('frozen peer FUNCINIT transport');
  models.set(r,{model,limits,itemCount:profile.itemCount,transport});return r;
}
export function listReviewedGuildPeerItems(reviewed){
  const review=models.get(reviewed);if(!review)fail('reviewed peer catalog required');
  return Object.freeze([...review.limits].map(([itemId,limit])=>Object.freeze({itemId,limit})).sort((a,b)=>a.itemId-b.itemId));
}
function checkShop(s){
  if(!plain(s)||!int(s.id,1)||s.status!==1||typeof s.guild!=='string'||!signed(s.money)||!signed(s.time)||
     !Array.isArray(s.item)||!isGoodsCount(s.item.length)||!s.item.every(x=>int(x)))fail('explicit active shop');
}
function peerPrice(buyer,seller,definitions,ledgers,baseprice){
  let type=buyer.guild&&seller.guild?(buyer.guild===seller.guild?1:2):0;
  const deal=type?definitions[seller.guild].dealrate:0;
  if(!signed(baseprice*deal))fail('margin overflow');
  let margin=type?Math.trunc(baseprice*deal/1000):0;
  const rate=1000+(type===1?-deal:type===2?deal:0);
  if(type===1&&margin&&ledgers[buyer.guild].money<10000){type=-1;margin=0;}
  const saleprice=baseprice+(type===1?-margin:margin);
  if(!int(saleprice))fail('sale price overflow');
  return {type,rate,margin,saleprice};
}
function peerTransport(review,buyer,sendItemTime){
  let effectiveSendItemTime=sendItemTime;
  const {transport}=review;
  if(transport.kind==='bicycle-and-car')return buyer.item[transport.carIndex]?Math.trunc(sendItemTime/4):buyer.item[transport.bicycleIndex]?Math.trunc(sendItemTime/4*3):sendItemTime;
  if(transport.kind==='explorer')return buyer.job===transport.job?Math.trunc(sendItemTime/2):sendItemTime;
  if(buyer.item[transport.appraiserIndex])effectiveSendItemTime=Math.trunc(effectiveSendItemTime/4*3);
  if(buyer.job==='peddle')effectiveSendItemTime=Math.trunc(effectiveSendItemTime/2);
  return effectiveSendItemTime;
}

/** Read-only peer buy.cgi candidate. Trusted seller/actor selection and bk,
 * auth, ACL and buy-s revalidation belong to the single D runtime.
 * Reuse A/D's exact count-choice and form-gate implementation.
 */
export function describeGuildPeerBuyForm({reviewed,reviewedForm,before,definitions,shelf,itemId,nowSeconds,sendItemTime}){
  const review=models.get(reviewed);
  if(!review||!plain(before)||!plain(definitions)||!plain(before.ledgers)||
     !sameKeys(definitions,before.ledgers)||!int(nowSeconds,259200)||sendItemTime!==1200||
     !int(shelf,0,7)||!int(itemId,1,models.get(reviewed)?.itemCount??0))fail('explicit reviewed peer form context');
  const {buyer,seller,ledgers}=before;
  checkShop(buyer);checkShop(seller);
  if(buyer.id===seller.id)fail('distinct peer form actors');
  if(!int(seller.showcasecount,1,8)||!Array.isArray(seller.showcase)||
     seller.showcase.length!==seller.showcasecount||!Array.isArray(seller.price)||
     seller.price.length!==seller.showcasecount||!seller.price.every(p=>int(p)))fail('reviewed peer form shelves');
  for(const [id,def] of Object.entries(definitions)){
    if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(id)||['constructor','prototype'].includes(id)||
       !plain(def)||!int(def.dealrate,0,1000)||!plain(ledgers[id])||!signed(ledgers[id].money))fail('definition or ledger mismatch');
  }
  for(const s of [buyer,seller])if(s.guild&&!Object.hasOwn(definitions,s.guild))fail('unknown membership');
  const closed=reason=>({source:'r4-peer-buy-form-candidate.v1',committable:false,quote:null,form:{available:false,reason,options:[]},submit:null});
  if(shelf>=seller.showcasecount)return closed('invalid shelf');
  const displayed=seller.showcase[shelf];
  if(!displayed||!seller.item[displayed-1])return closed('empty shelf');
  if(displayed!==itemId)return closed('stale item');
  if(!review.limits.has(itemId))return closed('outside reviewed normal peer catalog');
  const baseprice=seller.price[shelf],limit=review.limits.get(itemId);
  const {type,rate,margin,saleprice}=peerPrice(buyer,seller,definitions,ledgers,baseprice);
  const item=review.model.items.find(x=>x.id===itemId);
  const timeSeconds=Math.trunc(peerTransport(review,buyer,sendItemTime)*Math.max(0.5,Math.min(2,2-baseprice/item.price)));
  const stock=seller.item[itemId-1],owned=buyer.item[itemId-1];
  const quote={sellerId:seller.id,shelf,itemId,baseprice,price:saleprice,type,rate,margin,stock,owned,limit,timeSeconds};
  const form=describeOriginalBuyForm({reviewed:reviewedForm,offer:{canBuy:true,price:saleprice,marketStock:stock,owned,limit,timeSeconds},shop:buyer,nowSeconds});
  const submit=form.available?{key:'buy-s',id:seller.id,pr:saleprice,sc:shelf,it:itemId,countFields:['num1','num2']}:null;
  return {source:'r4-peer-buy-form-candidate.v1',committable:false,quote,form,submit};
}

export function projectGuildPeerPurchase({reviewed,before,definitions,command,nowSeconds,townTaxRate,sendItemTime,rankDraws=[],rebelActive=false}){
  const review=models.get(reviewed);
  if(!review||!plain(before)||!plain(definitions)||!plain(before.ledgers)||!sameKeys(definitions,before.ledgers)||
     !plain(command)||!int(command.requestedCount)||!int(command.offeredPrice)||!review.limits.has(command.itemId)||!int(command.shelf,0,7)||typeof rebelActive!=='boolean'||
     !int(nowSeconds,259200)||!int(townTaxRate,0,40)||sendItemTime!==1200||
     !Array.isArray(rankDraws)||rankDraws.length>1||!rankDraws.every(x=>int(x,0,999999)))fail('explicit reviewed peer context');
  const {model,limits}=review;
  const {itemId,shelf}=command,index=itemId-1,limit=limits.get(itemId);
  const {buyer,seller,ledgers}=before;
  checkShop(buyer);checkShop(seller);
  if(!int(buyer.paytoday)||!int(seller.rank,0,10000)||![0,1,2].includes(seller.taxmode)||
     !int(seller.trush)||!int(seller.saletoday)||!int(seller.taxtoday)||!plain(seller.itemtoday)||
     !int(seller.itemtoday[itemId]??0)||!int(seller.showcasecount,1,8)||!Array.isArray(seller.showcase)||seller.showcase.length!==seller.showcasecount||
     !Array.isArray(seller.price)||seller.price.length!==seller.showcasecount||!seller.price.every(p=>int(p))||shelf>=seller.showcasecount)fail('reviewed seller fields');
  for(const [id,def] of Object.entries(definitions)){
    const g=ledgers[id];
    if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(id)||['constructor','prototype'].includes(id)||
       !plain(def)||!int(def.dealrate,0,1000)||!plain(g)||Object.keys(g).length!==ledgerKeys.length||
       !signed(g.money)||!ledgerKeys.slice(1).every(k=>int(g[k])))fail('definition or ledger mismatch');
  }
  for(const s of [buyer,seller])if(s.guild&&!Object.hasOwn(definitions,s.guild))fail('unknown membership');
  const refusal=reason=>{
    if(rankDraws.length)fail('unexpected rank draws on refusal');
    return {ok:false,reason,after:structuredClone(before),receipt:null,rankRanges:[],stages:[],committable:false};
  };
  if(buyer.id===seller.id)return refusal('self-purchase');
  let count=Math.min(command.requestedCount,limit-buyer.item[index]);
  if(count<=0)return refusal('quantity');
  const baseprice=seller.price[shelf];
  const {type,rate,margin,saleprice}=peerPrice(buyer,seller,definitions,ledgers,baseprice);
  if(seller.showcase[shelf]!==itemId||command.offeredPrice!==saleprice||!seller.item[index])return refusal('stale quote or stock');
  count=Math.min(count,seller.item[index],saleprice?Math.max(0,Math.trunc(buyer.money/saleprice)):Number.MAX_SAFE_INTEGER);
  if(!count)return refusal('cash or stock');
  if(nowSeconds<buyer.time)return refusal('time debt');
  if(!signed(baseprice*count)||!signed(saleprice*count)||!signed(margin*count))fail('total overflow');
  const effectiveSendItemTime=peerTransport(review,buyer,sendItemTime);
  const q=quoteUnguildedPurchase(model,{...buyer,guild:'',money:baseprice*count},{...seller,guild:''},{
    shelf,itemId,offeredPrice:baseprice,requestedCount:count,itemLimit:limit,
    baseTaxRate:rebelActive||seller.taxmode===1?0:seller.taxmode===2?2*townTaxRate:townTaxRate,sendItemTime:effectiveSendItemTime,
  });
  const after=structuredClone(before),b=after.buyer,s=after.seller;
  b.item[index]+=count;s.item[index]-=count;b.money-=saleprice*count;b.paytoday+=saleprice*count;
  b.time=Math.max(b.time,nowSeconds-259200)+q.timeSeconds;
  s.money+=q.sellerProceeds;s.saletoday+=baseprice*count;s.taxtoday+=q.tax;s.trush+=q.sellerTrashIncrease;
  s.itemtoday[itemId]=(s.itemtoday[itemId]??0)+count;
  const rankRanges=[];
  if(s.item[index]===0&&type!==1&&type!==-1){
    let down=(s.rank/100)**3/1000;
    if(down>0&&down<1){
      if(rankDraws.length!==1)fail('missing fractional rank draw');
      const range=1/down;rankRanges.push(range);
      if(range*rankDraws[0]/1000000<1)down=1;
    }
    s.rank=Math.max(0,s.rank-Math.trunc(down));
  }
  if(rankRanges.length!==rankDraws.length)fail('unused rank draw');
  if(type===1){after.ledgers[buyer.guild].money-=margin*count;after.ledgers[buyer.guild].out+=margin*count;}
  if(type===2){after.ledgers[seller.guild].money+=margin*count;after.ledgers[seller.guild].in+=margin*count;}
  if(![b.money,b.paytoday,b.time,s.money,s.saletoday,s.taxtoday,s.trush,s.itemtoday[itemId],...Object.values(after.ledgers).flatMap(g=>Object.values(g))].every(signed))fail('result overflow');
  // Actual buy-s calls global FUNCBUY after the buy log. For a peer, BUY.whole
  // is false, so the pinned Standard Street callback cannot award vouchers.
  // The reviewed 67 normal listable items have no per-item buy callback. Stage order is a trace, not a commit.
  const stages=['buy-log','item-init','global-funcbuy',...(type>0?['guild-ledger-stage']:[]),'renew-log','data-write','commit-request','unlock'];
  return {ok:true,after,receipt:{type,rate,margin,baseprice,count,saleprice,tax:q.tax,taxrate:q.taxRate,usetime:q.timeSeconds},
    rankRanges,stages,ledgerWriteRequired:type>0,committable:false};
}
