/** Original dwarf local parcel list and make/check forms. No trade or mutations. */
import {MAX_GOODS_ID,isGoodsCount} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {reviewDwarfDelivery,parseDwarfDelivery} from './original-r4-dwarf-delivery.mjs';
const reviews=new WeakSet(),fail=m=>{throw new RangeError('R4 parcel views: '+m);};
const int=Number.isSafeInteger,nat=n=>int(n)&&n>=0,id=n=>nat(n)&&n>0,text=x=>typeof x==='string';
export function reviewDwarfViews(sources){
  const transactionReview=reviewDwarfDelivery(sources);
  const s=sources?.func;
  if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!=='e7a8add7b0291901e71fe797783b664dff1568a0')fail('source drift func');
  const review=Object.freeze({committable:false,transactionReview});reviews.add(review);return review;
}
const field=(type,name,value=null,size=null)=>({type,name,value,size});
const hidden=(name,value)=>field('hidden',name,String(value));
const submit=(label,name=null)=>field('submit',name,label);
const form=fields=>({action:'action.cgi',route:'dwarf',fields});
function hms(tm){
  const s=tm%60,m=(tm-s)%3600,h=(tm-s-m)/3600;
  if(tm<60)return String(s).padStart(2,'0')+'秒';
  if(tm<3600)return m/60+'分';
  if(h<72)return h+'時間'+(m?String(m/60).padStart(2,'0')+'分':'');
  return Math.trunc(h/24)+'日';
}
export function projectDwarfView({review,view='list',shops,actorId,dwarfBytes='',nowSeconds,items,terms=['','','',''],townTaxRate,to=-1,item=0,num='',price='',unit=false,notice=false}){
  if(!reviews.has(review)||!Array.isArray(shops)||!id(actorId)||!nat(nowSeconds)||!nat(townTaxRate)||townTaxRate>40||!Array.isArray(items)||!isGoodsCount(items.length)||!Array.isArray(terms)||terms.length!==4||!terms.every(text)||!int(to)||!nat(item)||!(num===''||int(num))||!(price===''||int(price))||typeof unit!=='boolean'||typeof notice!=='boolean')fail('trusted current street and compiled item context');
  const local=new Map(),catalog=new Map();
  for(const s of shops){if(!s||!id(s.id)||s.id===99||local.has(s.id)||s.status!==1||!text(s.shopname)||!Array.isArray(s.item)||!isGoodsCount(s.item.length)||!s.item.every(nat))fail('canonical shop rows');local.set(s.id,s);}
  for(const i of items){if(!i||!id(i.id)||i.id>MAX_GOODS_ID||catalog.has(i.id)||!text(i.name)||!text(i.flag)||!text(i.scale)||!nat(i.price)||!int(i.sort))fail('compiled item catalog');catalog.set(i.id,i);}
  const actor=local.get(actorId);if(!actor)fail('actor not active');
  const rows=parseDwarfDelivery(dwarfBytes).filter(r=>r.tm+172800>=nowSeconds),incoming=rows.filter(r=>r.to===actorId),outgoing=rows.filter(r=>r.from===actorId);
  const remaining=Math.max(0,5-outgoing.length);
  const money=n=>{if(!int(n))fail('money label overflow');return terms[0]+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+terms[1];};
  const out={committable:false,view,reason:null,forms:[],incoming:[],outgoing:[],links:[{route:'dwarf'},{route:'dwarf',form:'make'}],remaining,capacity:5,taxRate:townTaxRate};
  if(view==='list'){
    const row=(r,inbound)=>{
      const i=catalog.get(r.item),peer=inbound?r.from:r.to;
      if(!i?.name)fail('parcel item unavailable');
      return {no:r.no,itemId:r.item,itemLabel:i.name+' '+r.num+i.scale,referencePrice:money(i.price*r.num),priceLabel:money(r.price),peerId:peer,peerName:local.get(peer)?.shopname??'なし',mode:r.mode,status:r.mode===1?(inbound?'新着':'受取待ち'):r.mode===2?'受取済み':'受取拒否',asset:'map/dwfsign'+(r.mode===1?(inbound?1:4):r.mode)+'.png',remainingLabel:'あと'+hms(r.tm-nowSeconds+172800)};
    };
    out.incoming=incoming.map(r=>row(r,true));out.outgoing=outgoing.map(r=>row(r,false));
    const pending=incoming.filter(r=>r.mode===1);out.newCount=pending.length;
    if(pending.length)out.forms.push(form([hidden('mode','plus'),...pending.map(r=>field('checkbox','act_'+r.no,'1')),submit('代金を払って受け取る','ok'),submit('受け取りを断る','ng')]));
    if(outgoing.length)out.forms.push(form([hidden('mode','delete'),...outgoing.map(r=>field('checkbox','del_'+r.no,'1')),submit('削除する')]));
    return out;
  }
  if(view!=='compose'&&view!=='confirm')fail('unknown view');
  if(!remaining){out.reason='これ以上の宅配便を出すことはできんぞい。';return out;}
  if(view==='confirm'){
    if(to===-1)out.reason='宛先を指定してください。';
    else if(to===actorId){out.reason='自分自身に宅配便を出すことはできません。';return out;}
    else if(to===99)out.reason='貿易がつながっていないので指定できません。';
    else if(!local.has(to))out.reason='存在しない店舗です。';
    else if(!catalog.get(item)?.name||catalog.get(item).flag.includes('r'))out.reason='アイテムの指定が不正です。';
    else{
      num=Math.max(0,Math.min(Number(num)||actor.item[item-1],actor.item[item-1]));
      const i=catalog.get(item),total=Math.max(0,Math.min(Number(price),999999999))*(unit?num:1);
      if(!num)out.reason='アイテムの在庫がありません。';
      else if(!total)out.reason='代金を指定してください。';
      else if(!int(total)||!int(i.price*num))fail('price arithmetic overflow');
      else if(total>i.price*num*2||i.price*num>total*2)out.reason='商品の価値と代金がつりあっていません。';
      else{
        out.preview={toId:to,toName:local.get(to).shopname,itemId:item,itemLabel:i.name+' × '+num+' '+i.scale,num,total,priceLabel:money(total),notice};
        out.forms.push(form([hidden('to',to),hidden('notice',notice?1:0),hidden('item',item),hidden('num',num),hidden('price',price),hidden('unit',unit?1:0),hidden('form','make'),submit('送信','ok'),submit('再編集','ng')]));
        return out;
      }
    }
  }
  const select=(name,options,size=null)=>({type:'select',name,size,options});
  const choices=[...catalog.values()].sort((a,b)=>a.sort-b.sort||a.id-b.id).filter(i=>i.name&&!i.flag.includes('r')&&actor.item[i.id-1]).map(i=>({value:i.id,label:i.name+'('+actor.item[i.id-1]+i.scale+'@'+money(i.price)+')',selected:item===i.id}));
  const recipients=[{value:-1,label:'－－宛先選択－－',selected:false},...shops.map(s=>({value:s.id,label:s.shopname,selected:s.id===to}))];
  out.forms.push(form([select('to',recipients),{...field('checkbox','notice'),checked:!out.reason||notice},select('item',choices,1),field('text','num',String(num),7),field('text','price',String(price),12),{...field('checkbox','unit'),checked:false},hidden('form','check'),submit('送信確認')]));
  return out;
}
