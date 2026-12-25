/** Original hometown and church/house display only. No transaction authority. */
import {MAX_GOODS_ID,isGoodsCount} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {reviewSharedHouse,parseSharedHouses} from './original-r4-shared-house.mjs';
const reviews=new WeakSet(),fail=m=>{throw new RangeError('R4 house views: '+m);};
const int=Number.isSafeInteger,nat=n=>int(n)&&n>=0,id=n=>nat(n)&&n>0,text=x=>typeof x==='string';
const positions=[100,101,0,102,103,0,104,105,106,107,108,0,109,110,0,0];
export function reviewSharedHouseViews(sources){
  reviewSharedHouse(sources);
  const pins={func:'e7a8add7b0291901e71fe797783b664dff1568a0',time:'e164091d4dc6de084bb4770e0b9b4bf6005d9f3f',detail:'9a83d26fb29edee4032958f1e6de837a250f3384'};
  for(const [k,sha] of Object.entries(pins)){const s=sources?.[k];if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);}
  const review=Object.freeze({committable:false});reviews.add(review);return review;
}
const input=(type,name,value=null,size=null)=>({type,name,value,size});
const hidden=(name,value)=>input('hidden',name,String(value));
const submit=label=>input('submit',null,label);
const select=(name,options,size=null)=>({type:'select',name,size,options});
const form=(fields,extra={})=>({action:'action.cgi',route:'bride',fields,...extra});
const owns=(r,a)=>!!a&&(r.ida===a.id||r.idb===a.id);
const status=r=>!r.mode?'プロポーズ':r.mode===1?'共用倉庫':'一戸建て';
function timeFound(seconds){const h=Math.trunc(seconds/3600);return h<24?h+'時間':Math.trunc(h/24)+'日';}
function moneyBand(amount,unit){
  const rounded=Math.trunc((amount+9999)/10000);
  for(const n of [10,20,50,100,500,1000,5000])if(rounded<=n)return n+'万'+unit+'以下';
  for(const n of [10000,50000,100000])if(rounded<=n)return n/10000+'億'+unit+'以下';
  return '';
}
export function projectSharedHouseView({review,view='church',shops,actorId=null,guest=false,brideBytes=null,nowSeconds,items,terms=['','','',''],city=null,no=null,place=null,divorce=false}){
  if(!reviews.has(review)||!Array.isArray(shops)||!nat(nowSeconds)||typeof guest!=='boolean'||typeof divorce!=='boolean'||!Array.isArray(items)||!isGoodsCount(items.length)||!Array.isArray(terms)||terms.length!==4||!terms.every(text))fail('trusted current street and compiled item context');
  const local=new Map(),catalog=new Map();
  for(const s of shops){if(!s||!id(s.id)||local.has(s.id)||s.status!==1||!text(s.name)||!text(s.shopname)||!int(s.point)||!int(s.money)||!Array.isArray(s.item)||!isGoodsCount(s.item.length)||!s.item.every(nat))fail('canonical shop rows');local.set(s.id,s);}
  for(const i of items){if(!i||!id(i.id)||i.id>MAX_GOODS_ID||catalog.has(i.id)||!text(i.name)||!text(i.flag)||!text(i.scale)||!int(i.sort)||!nat(i.limit))fail('compiled ITEM metadata');catalog.set(i.id,i);}
  const actor=guest?null:local.get(actorId);if(!guest&&!actor)fail('actor not active');
  const raw=parseSharedHouses(brideBytes??''),active=raw.filter(r=>local.has(r.ida)&&local.has(r.idb));
  const married=active.some(r=>owns(r,actor)),isLive=r=>local.has(r.ida)&&local.has(r.idb);
  const money=n=>{if(!int(n))fail('money label overflow');return terms[0]+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+terms[1];};
  const couple=r=>[local.get(r.ida).shopname,local.get(r.idb).shopname];
  const out={committable:false,view,reason:null,messages:[],forms:[],rows:[],links:[]};
  if(view==='town'){
    if(guest||!city||!int(city.develop)||!int(city.safety))fail('authenticated town map context');
    const road=city.develop>6500?3:city.develop>5500?2:1,tree=road===3?2:1;
    const built=new Map();let ownUnbuilt=null;
    for(const r of active){if(r.place)built.set(r.place,r);else if(owns(r,actor))ownUnbuilt=r;}
    out.road=road;out.tree=tree;
    out.tiles=positions.map((code,position)=>{
      if(code===0)return {position,code,label:null,asset:'map/tree'+tree+'.png',link:null};
      if(code===100)return {position,code,label:'教会',asset:'map/house1d.png',link:{route:'bride'}};
      const r=built.get(code);
      if(r)return {position,code,label:local.get(r.ida).name+'&'+local.get(r.idb).name+'宅',asset:'map/house2'+r.reform+'.png',link:owns(r,actor)?{route:'bride',no:r.no}:null};
      // Even a pending proposal gets an empty-lot link in original CheckBride.
      // Existing construction transaction still requires a married unbuilt house.
      return {position,code,label:'住宅用地',asset:'map/housez.png',link:ownUnbuilt?{route:'bride',form:code,idx:ownUnbuilt.no}:null};
    });
    const h=Math.trunc(nowSeconds/3600)%4;
    out.characters=h===1?[{slot:3,id:'a1',message:'わーい わーい'},{slot:3,id:'a2',message:'わーい わーい'}]:h===2?[{slot:0,id:'d1',message:'はやくマイホームを建てないとなぁ・・・'},{slot:0,id:'d2',message:'やっと結婚できたねっ'}]:h===3?[{slot:1,id:'c1',message:'待って～っ'},{slot:1,id:'c2',message:'きゃんきゃんっ'}]:city.safety<4000?[{slot:2,id:'b1',message:'盗っ人め・・・待て！'},{slot:5,id:'b2',message:'この街は警戒がぬるくてラッキー♪'}]:[];
    return out;
  }
  if(guest&&(view==='propose'||view==='construct')){view='church';out.view=view;}
  if(view==='church'){
    out.messages=['結婚についてご存知ですか？','結婚して住宅を建てると，そこに持ち物を置くことができるのですよ。','住宅を持つまでの間は，この教会の持ち物置き場を使ってかまいません。','でも大事なのは，やはり二人の強い絆でしょうね。'];
    if(!guest&&!married)out.links.push({route:'bride',form:'pro'});
    // Preserve sparse original slots in ranking, including invalid closed/moved members.
    const sorted=raw.map((r,index)=>({r,index,live:isLive(r),point:isLive(r)&&r.mode?local.get(r.ida).point+local.get(r.idb).point:0})).sort((a,b)=>b.point-a.point||a.index-b.index);
    out.rows=sorted.flatMap(({r,live,point},index)=>live?[{rank:index+1,no:r.no,point,status:status(r),couple:couple(r),owned:owns(r,actor),ageLabel:timeFound(nowSeconds-r.tm),moneyBand:moneyBand(r.money,terms[2]),storedItemIds:Array.from({length:r.mode},(_,i)=>r.stock[i]||0),link:guest?null:{route:'bride',no:r.no}}]:[]);
    return out;
  }
  if(view==='propose'){
    if(married)return {...out,reason:'bad request'};
    out.messages=['家族を持つことをお望みですか？ それなら次の注意をよく聴いてください。','結婚相手は慎重に選びなさい。その人と助け合っていけるかよく考えるのです。','事前によく話し合いなさい。とつぜんプロポーズをしても相手は困るでしょう。','プロポーズをした側が夫となり，受けた側が妻になります。'];
    out.forms.push(form([hidden('mode','new'),select('tg',shops.map(s=>({value:s.id,label:s.name+' ('+s.shopname+')'}))),submit('誓います')],{title:'プロポーズ',feeEach:5000000}));
    return out;
  }
  if(view==='construct'){
    if(!positions.includes(place)||place<101||!id(no))fail('canonical construction display selection');
    out.messages=['住宅を建てるのですか？ それなら次の注意をよく聴いてください。','一度建てたら場所を移ることはできません。'];
    out.forms.push(form([hidden('mode','con'),hidden('idx',no),hidden('place',place),submit('建築する')],{title:'住宅建築',cost:15000000,requiresMember:true}));
    return out;
  }
  if(view!=='detail')fail('unknown house view');
  const row=active.find(r=>r.no===no);if(!row)return {...out,reason:'指定された情報は存在しません'};
  const member=owns(row,actor),a=local.get(row.ida),b=local.get(row.idb);
  out.house={no:row.no,status:status(row),couple:couple(row),member};
  const basic=(mode,label,extra={})=>form([hidden('mode',mode),hidden('idx',row.no),submit(label)],{requiresMember:true,...extra});
  if(!row.mode){
    if(actor?.id===row.idb){
      out.messages=['プロポーズを受けますか？ それなら次の注意をよく聴いてください。','事前によく話し合いなさい。その人と助け合っていけるかよく考えなさい。','プロポーズをした側が夫となり，受けた側が妻になります。'];
      out.forms.push(basic('agree','誓います',{title:'プロポーズを受ける',fee:5000000}),basic('dis','ごめんなさい',{title:'プロポーズを断る'}));
    }else if(actor?.id===row.ida){
      out.messages=['プロポーズを取りやめるつもりですか。','少し恥ずかしいかもしれませんが仕方ありませんね。'];out.forms.push(basic('end','取りやめます',{title:'プロポーズを取りやめる'}));
    }else out.messages=['今は二人をあたたかく見守ってあげてください。'];
    return out;
  }
  if(divorce){
    // Raw DivCheck has no display member guard. No write authority follows from this view.
    out.messages=['本当に離婚するのですね？'];
    out.forms.push(form([hidden('id',actor?.id??''),hidden('idx',row.no),hidden('mode','divorce'),submit('離婚する')],{requiresMember:true,warning:'備品は全て破棄'}));return out;
  }
  if(!member){out.messages=['結婚すると，マイホームとして二人の共用倉庫がもらえます。','資金や商品を置くことができ，維持費もかかりません。'];return out;}
  out.house.money=row.money;out.house.moneyLimit=row.mode*20000000;out.house.moneyLabel=money(row.money);out.house.moneyLimitLabel=money(out.house.moneyLimit);
  out.house.slots=Array.from({length:row.mode},(_,slot)=>{const itemId=row.stock[slot]||0,count=row.cnt[slot]||0,i=catalog.get(itemId);return {slot,itemId,count,name:i?.name??'',scale:i?.scale??'',limit:i?i.limit*5:0};});
  const offer=[{value:-1,label:'資金('+money(actor.money)+')'}],stored=[{value:-1,label:'資金('+money(row.money)+')'}];
  for(const i of [...catalog.values()].sort((a,b)=>a.sort-b.sort||a.id-b.id)){const count=actor.item[i.id-1];if(count&&!i.flag.includes('r'))offer.push({value:i.id,label:i.name+'('+count+i.scale+')'});}
  for(const s of out.house.slots)if(s.count)stored.push({value:s.slot,label:s.name+'('+s.count+s.scale+')'});
  const prefix=()=>[hidden('id',actor.id),hidden('idx',row.no),hidden('no',row.no)];
  out.forms.push(form([...prefix(),hidden('mode','plus'),select('it',offer,1),input('text','num',null,5),submit('保管する')],{title:'保管',blankMaximum:true,requiresMember:true}));
  out.forms.push(form([...prefix(),hidden('mode','minus'),select('it',stored,1),input('text','num',null,5),submit('取り出す')],{title:'取出',blankMaximum:true,requiresMember:true}));
  if(row.mode>2&&row.mode<7){
    if(row.money>row.mode*10000000)out.forms.push(form([...prefix(),hidden('mode','more'),submit('増築する')],{title:'増築',cost:row.mode*10000000,requiresMember:true}));
    else out.messages.push('資金が足りません');
  }
  out.forms.push(form([hidden('id',actor.id),hidden('no',row.no),hidden('d',1),submit('離婚する')],{title:'離婚',warning:'備品は全て破棄',requiresMember:true}));
  return out;
}
