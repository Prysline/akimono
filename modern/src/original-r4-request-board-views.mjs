/** Source-reviewed req.cgi, req-l.cgi and req-f.cgi display projections.
 * Compiled ITEM metadata and authenticated current-street snapshot are supplied
 * by the authoritative caller; never accept these from the HTTP client.
 */
import {MAX_GOODS_ID,isGoodsCount} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {reviewRequestBoard,parseRequestBoard} from './original-r4-request-board.mjs';
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('R4 request views: '+m);};
const nat=n=>Number.isSafeInteger(n)&&n>=0, id=n=>nat(n)&&n>0;
const text=x=>typeof x==='string';
export function reviewRequestBoardViews(sources){
  reviewRequestBoard(sources);
  const s=sources?.func;
  if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!=='e7a8add7b0291901e71fe797783b664dff1568a0')fail('source drift func');
  const review=Object.freeze({committable:false});reviews.add(review);return review;
}
const input=(type,name,value=null,size=null)=>({type,name,value,size});
const hidden=(name,value)=>input('hidden',name,String(value));
const submit=label=>input('submit',null,label);
const select=(name,options)=>({type:'select',name,size:1,options});
const form=(route,fields,extra={})=>({action:'action.cgi',route,fields,...extra});
const pad=n=>String(n).padStart(2,'0');
function timeLabel(tm){
  const s=tm%60;if(tm<60)return pad(s)+'秒';
  const m=(tm-s)%3600;if(tm<3600)return m/60+'分';
  const h=(tm-s-m)/3600;
  return h<72?h+'時間'+(m?pad(m/60)+'分':''):Math.trunc(h/24)+'日';
}
const headers=['依頼品','報酬品','依頼者','状態','期限'];
export function projectRequestBoardView({review,view='list',shops,actorId=null,guest=false,requestBytes=null,nowSeconds,townTaxRate,items,terms=['','',''],no=null}){
  if(!reviews.has(review)||!Array.isArray(shops)||!nat(nowSeconds)||!nat(townTaxRate)||townTaxRate>40||typeof guest!=='boolean'||!Array.isArray(items)||!isGoodsCount(items.length)||!Array.isArray(terms)||terms.length!==3||!terms.every(text))fail('trusted current-street and compiled item context required');
  const local=new Map();
  for(const s of shops){
    if(!s||!id(s.id)||s.status!==1||local.has(s.id)||!text(s.shopname)||!Array.isArray(s.item)||!isGoodsCount(s.item.length)||!s.item.every(nat))fail('canonical active shop rows');
    local.set(s.id,s);
  }
  const catalog=new Map();
  for(const item of items){
    if(!item||!id(item.id)||item.id>MAX_GOODS_ID||catalog.has(item.id)||!text(item.name)||!text(item.flag)||!text(item.scale)||!nat(item.price)||!Number.isSafeInteger(item.sort))fail('compiled ITEM metadata');
    catalog.set(item.id,item);
  }
  const actor=guest?null:local.get(actorId);
  if(!guest&&!actor)fail('actor not active');
  if(!['list','detail','new'].includes(view))fail('unknown view');
  if(guest&&view!=='list')fail('guest list only');
  const active=parseRequestBoard(requestBytes??'').filter(r=>r.tm>=nowSeconds);
  const money=n=>{if(!nat(n))fail('display value overflow');return terms[0]+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+terms[1];};
  const side=(kind,count)=>{
    if(kind===-1)return {kind:'money',id:-1,count,name:'資金',amountLabel:money(count),listPrice:null,listPriceLabel:null};
    const i=catalog.get(kind),price=i.price*count;
    return {kind:'item',id:kind,count,name:i.name,scale:i.scale,amountLabel:count+i.scale,listPrice:price,listPriceLabel:money(price)};
  };
  const display=r=>({no:r.no,ownerId:r.id,ownerName:local.get(r.id)?.shopname??'なし',owned:actor?.id===r.id,fulfilled:local.has(r.mode),fulfillerId:r.mode||null,requested:side(r.prn,r.pr),reward:side(r.itemno,r.num),expiresAt:r.tm,remainingSeconds:r.tm-nowSeconds,remainingLabel:'あと'+timeLabel(r.tm-nowSeconds)});
  const result={committable:false,view,reason:null,heading:'依頼所',headers:[...headers],messages:[],rows:[],forms:[]};
  if(view==='list'){
    result.messages=[active.length?'これだけの依頼が出ているぜ。':'今のところ依頼はないぜ。依頼を出してみるかい？'];
    for(const r of active){
      const row=display(r);
      // req.cgi uses raw nonzero mode for owner thank link, not active fulfiller status.
      row.link=guest?null:r.mode&&row.owned?{route:'req-s',mode:'thank',idx:r.no}:{route:'req-l',no:r.no};
      result.rows.push(row);
    }
    if(!guest&&active.filter(r=>r.id===actor.id).length<1)result.forms.push(form('req-f',[hidden('key','req-f'),submit('新しい依頼書を作成する')]));
    return result;
  }
  if(view==='detail'){
    const r=active.find(row=>row.no===no);
    if(!r)return {...result,reason:'指定された依頼は存在しません'};
    const row=display(r);result.rows.push(row);
    if(row.fulfilled){result.messages.push('この取引はもう達成されてるぜ。またよろしく頼むな。');return result;}
    const mode=row.owned?'end':'plus';
    result.messages.push(row.owned?'この依頼はまだ達成されていないが取り下げるのかい？':'この依頼をいま達成するかい？');
    result.forms.push(form('req-s',[hidden('key','req-s'),hidden('mode',mode),hidden('id',actor.id),hidden('idx',r.no),submit(row.owned?'取り下げる':'達成する')],{title:row.owned?'依頼中止':'依頼達成'}));
    return result;
  }
  const offered=[],wanted=[];
  // Original ReqSet loops numeric ids, stable sorts by compiled sort, uses literal r/o flags.
  for(const i of [...catalog.values()].sort((a,b)=>a.sort-b.sort||a.id-b.id)){
    if(!i.name||i.flag.includes('r'))continue;
    const count=actor.item[i.id-1];
    if(!i.flag.includes('o'))wanted.push({value:i.id,label:i.name+'(@'+money(i.price)+')'});
    if(count)offered.push({value:i.id,label:i.name+'('+count+i.scale+'@'+money(i.price)+')'});
  }
  const prefix=()=>[hidden('key','req-s'),hidden('mode','new'),hidden('id',actor.id)];
  const qty=name=>input('text',name,null,7), unit=()=>input('checkbox','unit');
  result.messages=['新しい依頼書を書くんだな？ それなら注意事項をよく読んでくれ。'];
  result.conditions={capacity:1,limitSeconds:172800,limitLabel:timeLabel(172800),taxRate:townTaxRate,currencyUnit:terms[2]};
  result.forms=[
    form('req-s',[...prefix(),select('prn',wanted),qty('pr'),select('it',offered),qty('num'),submit('作成')],{title:'交換タイプ'}),
    form('req-s',[...prefix(),select('it',offered),qty('num'),qty('pr'),unit(),hidden('prn',-1),submit('作成')],{title:'販売タイプ'}),
    form('req-s',[...prefix(),select('prn',wanted),qty('pr'),qty('num'),hidden('it',-1),unit(),submit('作成')],{title:'買取タイプ'}),
  ];
  return result;
}
