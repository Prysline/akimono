/**
 * R2-B: non-evaluating Standard Street wholesale rule registry.
 * All ordinary rules are compiled from frozen ITEM DSL declaration order,
 * compiled LIMIT evidence and fixed Core market/buy source preconditions.
 * BUY callbacks are never evaluated as Perl. Unsupported semantics are
 * discoverable with describe(), and are not silently accepted.
 *
 * Source BASE A/B is a bounded GetWholeStore price policy, not a separate
 * item implementation. The earlier R2-A Oracle did not compile BASE and
 * remains a separate historical fixture, never a production price policy.
 */
import {parseDsl} from './parse-dsl.mjs';
import {STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';

const ITEM_SOURCE='custom/inc-item-data.cgi';
const REBEL_SOURCE='custom/inc-rebel-data.cgi';
function fail(message){throw new RangeError('R2-B market registry: '+message);}
function one(block,key){
  const rows=block.fields[key]??[];
  return rows.length===1?rows[0]:null;
}
function positive(raw,label){
  if(typeof raw!=='string'||!/^[1-9][0-9]*$/.test(raw)||
     !Number.isSafeInteger(Number(raw)))fail('unsupported '+label);
  return Number(raw);
}
export function calculateSourceWholesalePrice({basePrice,marketStock,priceBase=0,priceHalf=0}){
  if(![basePrice,marketStock,priceBase,priceHalf].every(Number.isSafeInteger)||
     basePrice<0||marketStock<=0||priceBase<0||priceHalf<0)
    fail('invalid original market quote');
  let price=basePrice;
  if(priceHalf){
    const denominator=((marketStock-priceBase)/priceHalf)+1;
    if(!Number.isFinite(denominator)||denominator===0)
      fail('original GetWholeStore unsupported zero denominator');
    price=Math.trunc(basePrice/denominator);
    if(price<=0&&basePrice)price=1;
  }
  if(!Number.isSafeInteger(price)||price<0)fail('invalid original market quote');
  return price;
}
/** Source @@FUNCINIT: TIME_SEND_ITEM of this shop before the market halves it. */
function sourceSendItemTime(seconds,transport,shop){
  const held=index=>{
    const n=Array.isArray(shop.item)?shop.item[index]:null;
    if(!Number.isSafeInteger(n)||n<0)fail('invalid zero-price source transport context');
    return n>0;
  };
  if(!transport)fail('invalid zero-price source transport context');
  if(Object.hasOwn(transport,'carIndex')){
    const bicycle=held(transport.bicycleIndex);
    if(held(transport.carIndex))return Math.trunc(seconds/4);
    return bicycle?Math.trunc(seconds/4*3):seconds;
  }
  if(!Object.hasOwn(transport,'appraiserIndex'))return shop.job===transport.job?Math.trunc(seconds/2):seconds;
  let send=held(transport.appraiserIndex)?Math.trunc(seconds/4*3):seconds;
  if(shop.job===transport.job)send=Math.trunc(send/2);
  return send;
}
/** Bind each street's reviewed transport rule to its exact FUNCINIT source. */
function reviewTransport(rule,init,model){
  if(init.length!==1)return null;
  const raw=init[0].raw,named=(index,code,name)=>model.items.some(x=>x.id===index+1&&x.code===code&&x.name===name);
  if(rule.kind==='appraiser-and-peddler')return raw.includes('$TIME_SEND_ITEM=int($TIME_SEND_ITEM/4*3) if $DT->{item}[@@ITEMNO"行家的精隨"-1];')&&
    raw.includes("$TIME_SEND_ITEM=int($TIME_SEND_ITEM/2) if $DT->{job} eq 'peddle';")&&
    named(rule.appraiserIndex,'skill-mekiki','行家的精隨')?
    Object.freeze({appraiserIndex:rule.appraiserIndex,job:rule.job}):null;
  if(rule.kind==='bicycle-and-car')return raw.includes('$TIME_SEND_ITEM=int($TIME_SEND_ITEM/4*3) if (($DT->{item}[@@ITEMNO"腳踏車"-1])&&(!$DT->{item}[@@ITEMNO"汽車"-1]));')&&
    raw.includes('$TIME_SEND_ITEM=int($TIME_SEND_ITEM/4) if $DT->{item}[@@ITEMNO"汽車"-1];')&&
    model.items[rule.bicycleIndex]?.name==='腳踏車'&&model.items[rule.carIndex]?.name==='汽車'?
    Object.freeze({bicycleIndex:rule.bicycleIndex,carIndex:rule.carIndex}):null;
  if(rule.kind==='explorer')return raw.includes("$TIME_SEND_ITEM=int($TIME_SEND_ITEM/2) if $DT->{job} eq 'explore';")&&
    raw.split('$TIME_SEND_ITEM=').length===2?Object.freeze({job:rule.job}):null;
  return null;
}
export function quoteCompiledWholesaleRule(rule,marketStock,shop=null,shopCount=1){
  if(!rule||!['common-static','common-dynamic'].includes(rule.classification))
    fail('unsupported rule cannot be quoted');
  if(!Number.isSafeInteger(marketStock)||marketStock<=0)
    fail('wholesale quote requires source in-stock item');
  const zero=rule.zeroPriceReviewed===true;
  const base=zero?0:positive(String(rule.basePrice),'source compiled PRICE');
  const policy=rule.pricePolicy;
  if(zero&&(rule.basePrice!==0||policy?.kind!=='fixed'||
      !Number.isSafeInteger(rule.wholesaleLimit)||rule.wholesaleLimit<1||
      !Number.isSafeInteger(shopCount)||shopCount<1||shopCount>50||
      !Number.isSafeInteger(rule.wholesaleLimit*shopCount)||marketStock>rule.wholesaleLimit*shopCount))fail('invalid reviewed zero-price source rule or stock');
  if(!policy||!['fixed','original-pricehalf'].includes(policy.kind))
    fail('unsupported source PRICE policy');
  let price=base;
  if(policy.kind==='original-pricehalf'){
    const a=policy.pricebase,b=policy.pricehalf;
    if(!Number.isSafeInteger(a)||a<0||!Number.isSafeInteger(b)||b<=0)
      fail('unreviewed source BASE compilation');
    // Frozen whole.cgi::GetWholeStore, followed by source minimum price.
    price=calculateSourceWholesalePrice({basePrice:base,marketStock,priceBase:a,priceHalf:b});
  }
  if(!Number.isSafeInteger(price)||price<(zero?0:1)||(zero&&price!==0))
    fail('invalid original market quote');
  // Frozen item.cgi::GetTimeDeal(baseprice*num,itemno,num) after
  // buy-s.cgi halves the original 1200s TIME_SEND_ITEM to 600s.
  const multiplier=zero?1:Math.max(0.5,Math.min(2,2-price/base));
  let timeSeconds=Math.trunc(rule.marketTimeSeconds*multiplier);
  // Source FUNCINIT precedes buy-s.cgi's wholesale halving and GetTimeDeal.
  // Full commerce includes the same transport modifiers for positive prices.
  if(shop!==null&&(zero||rule.sourceTransport)){
    const transport=rule.sourceTransport??rule.zeroPriceTransport;
    const originalSend=sourceSendItemTime(rule.marketTimeSeconds*2,transport,shop);
    timeSeconds=Math.trunc(Math.trunc(originalSend/2)*multiplier);
  }
  if(!Number.isSafeInteger(timeSeconds)||timeSeconds<0)
    fail('unsafe original GetTimeDeal time');
  return Object.freeze({price,timeSeconds});
}
function sourceMarker(text,fragment){
  if(typeof text!=='string'||!text.includes(fragment))
    fail('frozen original source drift: '+fragment);
}
export function compileStandardStreetMarketBuyRegistry({
  itemDsl,rebelDsl,model,compiled,compilerSource,buySource,
  wholeSource,itemSource,globalBuyCallback=null,includeReviewedShowcaseTool=false,
  profile=STANDARD_STREET_PROFILE,
}){
  if(typeof includeReviewedShowcaseTool!=='boolean')fail('explicit showcase tool source review');
  if(!Array.isArray(model?.items)||model.items.length!==profile.itemCount||
     !Array.isArray(compiled?.limits)||compiled.limits.length!==profile.itemCount)
    fail(profile.itemCount+' audited items and compiled stock limits required');
  if(!globalBuyCallback||
     globalBuyCallback.key!==profile.wholesaleVoucher.key||
     !Number.isSafeInteger(globalBuyCallback.minTotal)||
     globalBuyCallback.minTotal!==profile.wholesaleVoucher.minTotal||
     !globalBuyCallback.source?.startsWith('custom/inc-item-data.cgi:'))
    fail('source-reviewed global FUNCBUY metadata required');
  for(const [s,fragment] of [
    [compilerSource,'$g_item->{pricebase}=0;'],
    [compilerSource,'$g_item->{pricehalf}=0;'],
    [compilerSource,"if($line =~ s/\\sBASE\\s+(\\S+)\\s*\\/(\\S+)\\s//i)"],
    [compilerSource,'$g_item->{wslimit}=GetNumber($val[1])'],
    [compilerSource,'foreach(0..$#out_item){$out_item[$_]->{sort}=$_;};'],
    [wholeSource,'sort {$sortkey[$a]<=>$sortkey[$b]} @wholelist'],
    [wholeSource,'if($ITEM->{pricehalf})'],
    [wholeSource,'$price=int($price/ ((($stock-$ITEM->{pricebase})/$ITEM->{pricehalf})+1) );'],
    [buySource,'$TIME_SEND_ITEM=int($TIME_SEND_ITEM/2) if !$id;'],
    [buySource,'$DTS=GetWholeStore();'],
    [buySource,'$num=int($DT->{money}/$price) if ($DT->{money}<$num*$price && $price > 0);'],
    [wholeSource,'my $price=$ITEM->{price};'],
    [itemSource,'my $mul=1;'],
    [itemSource,'if $price && $ITEM[$itemno]->{price};'],
    [itemSource,'my $taxrate=$ITEM[$itemno]->{price} && $itemcnt ? ($price/$itemcnt/$ITEM[$itemno]->{price}-1) : 0;'],
    [buySource,'require "$ITEM_DIR/funcbuy.cgi" if $DEFINE_FUNCBUY;'],
    [itemSource,'return int($TIME_SEND_ITEM*$mul);'],
    [itemSource,'$mul=2 - ($price / $itemcount / $ITEM[$itemno]->{price})'],
    [itemSource,'$mul=0.5 if $mul<0.5;'],
  ])sourceMarker(s,fragment);
  const main=parseDsl(itemDsl,ITEM_SOURCE);
  const rebel=parseDsl(rebelDsl,REBEL_SOURCE);
  if(main.issues.length||rebel.issues.length)fail('DSL parse issues');
  const define=main.blocks.filter(b=>b.kind==='DEFINE');
  const send=define.length===1?one(define[0],'timesenditem'):null;
  if(!send||send.value!=='20m')fail('unreviewed source TimeSendItem');
  // Frozen TimeSendItem=20m; market buy halves it and with no price modifier
  // GetTimeDeal(price*num,item,num) has multiplier 1.
  const marketTimeSeconds=600;
  const init=main.blocks.filter(b=>b.kind==='FUNCINIT');
  const zeroTransport=reviewTransport(profile.transport,init,model);
  const itemBlob=Object.entries(profile.contentPins).find(([file])=>file.endsWith('/inc-item-data.cgi'))?.[1];
  if(includeReviewedShowcaseTool&&zeroTransport===null)fail('original FUNCINIT transport review required');
  const sourceItems=[...main.blocks,...rebel.blocks]
    .filter(b=>b.kind==='ITEM');
  if(sourceItems.length!==profile.itemCount)fail('original ITEM count');
  const byId=new Map();
  const entries=sourceItems.map((block,sort)=>{
    const itemId=positive(one(block,'no')?.value,'ITEM number');
    const item=model.items[sort];
    if(!item||item.id!==itemId||item.line!==block.startLine||
       item.source!==block.file||item.name!==one(block,'name')?.value||
       item.code!==one(block,'code')?.value||byId.has(itemId))
      fail('ITEM sort, identity or source line mismatch: '+itemId);
    const limit=compiled.limits[itemId-1];
    const priceRow=one(block,'price');
    const limitRow=one(block,'limit');
    if(!priceRow||!limitRow||priceRow.value!==item.priceRaw||
       limitRow.value!==item.limitRaw||
       limitRow.line!==item.limitSourceLine||
       priceRow.line!==item.priceSourceLine||
       !limit?.code||!Number.isSafeInteger(limit.limit)||
       !Number.isFinite(limit.wslimit))
      fail('original price/LIMIT compilation mismatch: '+itemId);
    const rawBase=one(block,'base')?.value??null;
    const callback=one(block,'funcb');
    const price=Number(priceRow.value);
    // P5 book and explicitly reviewed source #63 tool share one exact
    // fixed-zero buy-s/GetTimeDeal/FUNCINIT path; no blanket zero-price grant.
    const free=profile.freeGoods?.[itemId];
    const zeroIdentity=profile.freeGoods?includeReviewedShowcaseTool&&free!==undefined&&item.code===free.code&&
      one(block,'plus')?.value===free.plus&&one(block,'flag')?.value===free.flag:itemId===13&&item.code==='book-work'&&
      one(block,'plus')?.value==='10h'&&one(block,'flag')?.value==='noshowcase'||
      includeReviewedShowcaseTool&&itemId===63&&item.code==='edit-showcase'&&
      one(block,'plus')?.value==='1d'&&one(block,'flag')?.value==='noshowcase|norequest';
    const zeroPriceReviewed=block.file===ITEM_SOURCE&&zeroIdentity&&
      priceRow.value==='0'&&limitRow.value==='1/1'&&limit.limit===1&&limit.wslimit===1&&
      one(block,'pop')?.value==='0'&&rawBase===null&&!callback&&zeroTransport!==null;
    let reason=null,classification='common-static';
    if(!/^[0-9]+$/.test(priceRow.value)||!Number.isSafeInteger(price))
      reason='unreviewed original PRICE at '+block.file+':'+priceRow.line;
    else if(price===0&&!zeroPriceReviewed)
      reason='zero-price wholesale GetTimeDeal and stock policy not yet reviewed at '+block.file+':'+priceRow.line;
    else if(limit.limit<1)
      reason='nonpositive original LIMIT at '+block.file+':'+limitRow.line;
    else if(limit.wslimit<=0)
      reason='original wholesale cap is zero at '+block.file+':'+limitRow.line+'; source market cannot offer this ITEM';
    else if(callback){
      classification='source-item-callback';
      reason='unreviewed ITEM FUNCB at '+block.file+':'+callback.line;
    }
    let pricePolicy={kind:'fixed'};
    if(rawBase!==null){
      const parts=/^([0-9]+)\/([1-9][0-9]*)$/.exec(rawBase);
      if(!parts||![Number(parts[1]),Number(parts[2])].every(Number.isSafeInteger)){
        classification='unsupported';
        reason='unreviewed source BASE syntax at '+block.file+':'+one(block,'base').line;
      }else{
        pricePolicy={kind:'original-pricehalf',
          pricebase:Number(parts[1]),pricehalf:Number(parts[2]),
          sourceFile:block.file,sourceLine:one(block,'base').line};
        if(reason===null)classification='common-dynamic';
      }
    }
    if(reason&&classification==='common-static')classification='unsupported';
    const source=block.file+':'+block.startLine+
      ' @ GitBlob '+itemBlob+'; fixed buy-s.cgi/whole.cgi/item.cgi';
    const entry={
      itemId,itemName:item.name,itemCode:item.code,
      shopIndex:itemId-1,wholesaleIndex:itemId-1,
      sort,source,sourceFile:block.file,sourceLine:block.startLine,
      basePrice:Number.isSafeInteger(price)?price:null,
      sourceBaseRaw:rawBase,
      pricePolicy:Object.freeze(pricePolicy),
      stockLimit:limit.limit,wholesaleLimit:limit.wslimit,
      marketTimeSeconds,
      ...(includeReviewedShowcaseTool?{sourceTransport:zeroTransport}:{}),
      ...(zeroPriceReviewed?{zeroPriceReviewed:true,zeroPriceTransport:zeroTransport}:{}),
      callbackSource:callback?block.file+':'+callback.line:null,
      globalBuyCallback,classification,reason,
    };
    byId.set(itemId,entry);
    return Object.freeze(entry);
  });
  const order=Object.freeze(entries.map(e=>Object.freeze({
    itemId:e.itemId,wholesaleIndex:e.wholesaleIndex,
  })));
  return Object.freeze({
    entries:Object.freeze(entries),
    order,
    describe(itemId){return byId.get(itemId)??null;},
    quote({rule,marketStock,shop=null,shopCount=1}){
      return quoteCompiledWholesaleRule(rule,marketStock,shop,shopCount);
    },
    getRule(itemId){
      const e=byId.get(itemId);
      if(!e||!['common-static','common-dynamic'].includes(e.classification))
        return null;
      return Object.freeze({
        itemId:e.itemId,shopIndex:e.shopIndex,
        wholesaleIndex:e.wholesaleIndex,
        unitPrice:e.basePrice,basePrice:e.basePrice,
        classification:e.classification,pricePolicy:e.pricePolicy,
        stockLimit:e.stockLimit,
        ...(e.zeroPriceReviewed?{zeroPriceReviewed:true,wholesaleLimit:e.wholesaleLimit,
          zeroPriceTransport:e.zeroPriceTransport}:{}),
        ...(e.sourceTransport?{sourceTransport:e.sourceTransport}:{}),
        marketTimeSeconds:e.marketTimeSeconds,
        source:e.source,
        scope:e.classification==='common-static'?
          'R2-B source-compiled static wholesale rule, no item FUNCB':
          'R2-B source-compiled original BASE pricehalf wholesale rule, no item FUNCB',
        buyCallback:null,
        globalBuyCallback:e.globalBuyCallback,
      });
    },
  });
}
