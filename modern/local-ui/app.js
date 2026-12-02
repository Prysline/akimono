import {sourcePage,sourcePageNumbers} from '/news-query.js';
const $=id=>document.getElementById(id);
const money=n=>typeof n==='number'?n.toLocaleString('zh-TW')+' G':'—';
let snapshot=null;
let mutationPending=false,stateLoading=false;
let currentTab='shop';
let currentGroup='self';
let selectedItemId=null;
let selectedUseId=null;
let selectedShelfIndex=0,pendingShelfIndex=null,itemBackTab='stock';
let lastPricingItemId=null,lastDiscardItemId=null;
const number=n=>Number.isSafeInteger(n)?n.toLocaleString('zh-TW'):'—';
const sourceProficiency=(shop,itemId)=>{
  if(!shop)return '—';
  const exp=shop.exp?.[String(itemId)]??0;
  return Number.isSafeInteger(exp)&&exp>=0&&exp<=1000?
    (exp/10).toLocaleString('zh-TW')+'%':'—';
};
const sourceUpkeep=raw=>{
  if(typeof raw!=='string'||!/^\d+$/.test(raw))return '—';
  const amount=Number(raw);
  return Number.isSafeInteger(amount)?money(amount):'—';
};
const timeText=seconds=>{
  const t=Math.max(0,Math.floor(seconds));
  return Math.floor(t/3600)+' 小時 '+Math.floor(t%3600/60)+' 分鐘';
};
const conciseTimeText=seconds=>{
  const t=Math.max(0,Math.floor(seconds));
  const hours=Math.floor(t/3600),minutes=Math.floor(t%3600/60),rest=t%60;
  return [hours?hours+' 小時':'',minutes?minutes+' 分鐘':'',
    rest?rest+' 秒':''].filter(Boolean).join(' ')||'0 秒';
};
const tabs=[...document.querySelectorAll('[data-tab]')];
const groups=[...document.querySelectorAll('[data-group]')];
const groupNames={self:'自店',trade:'交易',info:'情報',facility:'施設',social:'交流'};
const tabNames={shop:'店內',stock:'倉庫',market:'市場',survey:'行情調查',
  balance:'收支',sweep:'掃除',library:'圖書館',staff:'開發人員名錄',town:'風景',hometown:'住宅地',postal:'郵局',dwarf:'宅配',church:'教會',request:'委託所',lord:'領主邸',army:'傭兵所',guild:'公會',arena:'競技場',board:'留言板',wis:'私訊',item:'商品明細',use:'操作明細','use-result':'操作結果'};
function syncStatusVisibility(){
  // The short global owner strip is redundant on the shop and balance pages.
  $('status-summary').hidden=!snapshot?.shop||
    currentTab==='shop'||currentTab==='balance';
}
function syncStreetHome(){
  // A missing shop is a local UI condition, not an authenticated street session.
  const visible=!snapshot?.shop&&currentTab==='shop';
  $('street-home').hidden=!visible;
  $('tab-shop').hidden=!snapshot?.shop||currentTab!=='shop';
}
function updateNavigation(){
  $('market-result-actions').hidden=true;
  for(const group of groups){
    const selected=group.dataset.group===currentGroup;
    group.classList.toggle('selected',selected);
    group.setAttribute('aria-pressed',String(selected));
  }
  for(const submenu of document.querySelectorAll('[data-subgroup]')){
    submenu.hidden=submenu.dataset.subgroup!==currentGroup;
  }
  for(const tab of tabs){
    const selected=tab.dataset.tab===currentTab||
      (['item','use','use-result'].includes(currentTab)&&
        tab.dataset.tab==='stock');
    tab.classList.toggle('selected',selected);
    if(selected)tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
    $('tab-'+tab.dataset.tab).hidden=tab.dataset.tab!==currentTab;
  }
  $('tab-item').hidden=currentTab!=='item';
  $('tab-use').hidden=currentTab!=='use';
  $('tab-use-result').hidden=currentTab!=='use-result';
  $('tab-pending').hidden=currentTab!==null;
  if(currentTab===null){
    text('pending-title',groupNames[currentGroup]+'（尚未實作）');
  }
  if(currentTab==='item'&&snapshot)renderItemInfo(snapshot);
  if(currentTab==='use'&&snapshot)renderUseDetail(snapshot);
  text('menu-location',groupNames[currentGroup]+
    (currentTab===null?' > 尚未開放':' > '+tabNames[currentTab]));
  syncStatusVisibility();
  syncStreetHome();
}
function selectTab(name,libraryChapter=null){
  if(!Object.hasOwn(tabNames,name))return;
  if(['town','hometown','postal','dwarf','church','request','lord','army','guild','arena','board','wis'].includes(name)&&$(name+'-tab').disabled)return;
  currentTab=name;
  if(name!=='stock'&&name!=='item')pendingShelfIndex=null;
  currentGroup=['market','survey','request'].includes(name)?'trade':['library','town','staff'].includes(name)?'info':['hometown','church','lord','army','guild','arena'].includes(name)?'facility':['postal','dwarf','board','wis'].includes(name)?'social':'self';
  if(name==='library')void renderLibrary(libraryChapter);
  updateNavigation();
}
function selectGroup(name){
  if(!Object.hasOwn(groupNames,name))return;
  if(name==='self')return selectTab('shop');
  if(name==='trade')return selectTab('market');
  currentGroup=name;
  pendingShelfIndex=null;
  currentTab=null;
  updateNavigation();
}
tabs.forEach(tab=>tab.addEventListener('click',()=>selectTab(tab.dataset.tab)));
groups.forEach(group=>group.addEventListener('click',
  ()=>selectGroup(group.dataset.group)));
function text(id,value){$(id).textContent=String(value);}
let libraryRequest=0;
async function renderLibrary(id=null){
  const request=++libraryRequest;
  $('library-list').replaceChildren();
  $('library-chapter').hidden=true;
  text('library-status','讀取原版說明…');
  try{
    const response=await fetch('/api/library'+(id===null?'':'?t='+id),{cache:'no-store'});
    const data=await response.json();
    if(!response.ok)throw Error(data.error??'讀取失敗');
    if(request!==libraryRequest)return;
    text('library-status','');
    if(id===null){
      for(const chapter of data.chapters){
        const button=document.createElement('button');
        button.type='button';button.className='text-link';button.textContent='● '+chapter.title;
        button.addEventListener('click',()=>void renderLibrary(chapter.id));
        $('library-list').append(button);
      }
    }else{
      text('library-title',data.chapter.title);
      const body=$('library-body');body.replaceChildren();
      for(const part of data.chapter.parts){
        const node=document.createElement(part.heading?'strong':'span');
        node.textContent=part.text;body.append(node);
      }
      $('library-chapter').hidden=false;
    }
  }catch(error){if(request===libraryRequest)text('library-status','無法讀取圖書館：'+error.message);}
}
$('library-back').addEventListener('click',()=>void renderLibrary());
$('owner-help-library').addEventListener('click',()=>{
  const id=snapshot?.ownerHelp?.libraryChapter;
  if(Number.isSafeInteger(id))selectTab('library',id);
});
function renderOwnerHelp(s){
  const help=s.ownerHelp;
  $('owner-help').hidden=!help;
  const art=$('owner-help-art');art.replaceChildren();
  if(help)mountSourceRaster(art,'image/kao/kaohelp.png',{className:'source-owner-portrait'});
  const lines=$('owner-help-lines');lines.replaceChildren();
  text('owner-help-speaker',help?help.speaker+'：':'');
  for(const line of help?.lines??[]){
    const p=document.createElement('div');p.textContent=line;lines.append(p);
  }
  $('owner-help-library').hidden=!Number.isSafeInteger(help?.libraryChapter);
}
const toggle=$('dev-toggle');
toggle.addEventListener('click',()=>{
  const enabled=document.body.classList.toggle('dev-mode');
  toggle.setAttribute('aria-pressed',String(enabled));
  toggle.textContent='開發工具：'+(enabled?'開':'關');
});
$('sweep-form').addEventListener('submit',event=>{
  event.preventDefault();
  $('sweep-result').hidden=true;
  const payload=sweepPayload(snapshot,$('sweep-hours').value,$('sweep-custom').value);
  if(!payload){feedback('請指定有效的清掃時數',null,true);return;}
  call('/api/sweep',payload,'清掃',showSweepReport);
});
$('shop-c-items').addEventListener('click',event=>{
  const button=event.target.closest('button[data-scene-shelf]');
  if(!button)return;
  const target=sourceShelfItemTarget(snapshot,Number(button.dataset.sceneShelf));
  if(target)openItem(target.itemId,target);
});
document.querySelectorAll('[data-go-tab]').forEach(button=>
  button.addEventListener('click',()=>selectTab(button.dataset.goTab)));
$('back-to-stock').addEventListener('click',()=>selectTab(itemBackTab));
$('back-to-item').addEventListener('click',()=>selectTab('item'));
$('result-back-to-item').addEventListener('click',()=>selectTab('item'));
const catalogItem=(data,id)=>(data?.itemCatalog??[]).find(row=>row.itemId===id)??null;
function showcaseSlotDescription(s,index){
  const shop=s?.shop;
  if(!shop||!Array.isArray(shop.showcase)||
     !Number.isSafeInteger(index)||index<0||
     index>=shop.showcasecount)return '—';
  const itemId=shop.showcase[index]??0;
  return itemId===0?'空架':
    catalogItem(s,itemId)?.name??'未知商品';
}
// F13: only fixed approved source rasters or original item IDs, never a server-supplied URL.
// F28: consume B's noncommittable, source-reviewed map DTO only.
function sourceMapAsset(name){
  if(typeof name!=='string')return null;
  const key=name.startsWith('map/')?name.slice(4):name;
  const dimensions={
    'house1a.png':[112,80],'house1b.png':[112,80],'house1c.png':[112,80],'house1d.png':[112,80],
    'house2a.png':[128,80],'house2b.png':[128,80],'housez.png':[128,80],
    'tree1.png':[128,80],'tree2.png':[128,80],'mapshop.png':[96,80],
    'consul.png':[240,80],'consul2.png':[240,80],'mapboard.png':[32,32],
    'mapsignslime.png':[16,64],'mapsignrequest.png':[16,64],'mapsignmarket.png':[16,64],
    'mapsignguild.png':[16,64],'mapsignarmy.png':[16,64],
  };
  const size=Object.hasOwn(dimensions,key)?dimensions[key]:
    /^c-(?:a[abcde]|b[abcd])[12]\.png$/.test(key)?[24,32]:null;
  return size?{path:'image/map/'+key,width:size[0],height:size[1]}:null;
}
// plug/time.cgi GetTime2FormatTime(mtime,1), with trusted server clock.
// Missing or invalid server time never falls back to Date.now().
function sourceBoardTime(mtime,nowSeconds){
  if(mtime===0)return '--/--';
  if(!Number.isSafeInteger(mtime)||mtime<0||!Number.isSafeInteger(nowSeconds)||nowSeconds<0)return null;
  const jst=9*3600;
  const date=new Date((mtime+jst)*1000);
  if(!Number.isFinite(date.getTime()))return null;
  const pad=n=>String(n).padStart(2,'0');
  return mtime>nowSeconds-12*3600||Math.trunc((mtime+jst)/86400)===Math.trunc((nowSeconds+jst)/86400)?
    pad(date.getUTCHours())+':'+pad(date.getUTCMinutes()):pad(date.getUTCMonth()+1)+'/'+pad(date.getUTCDate());
}
function sourceMapBubbleSpacing(kind,slot,group){
  const id=b=>b.asset.path.match(/c-[ab]([a-e][12])\.png$/)?.[1];
  const ids=group.map(id).join(',');
  if(kind==='town'){
    if(slot===0&&ids==='e1')return [0,96];
    if(slot===4&&ids==='e2')return [16,0];
    if(slot===7&&ids==='b2,b1')return [96,16,0];
    if(slot===4&&ids==='c2')return [48,0];
    if(slot===6&&ids==='c1')return [0,16];
  }else{
    if(slot===3&&ids==='a1,a2')return [0,32,16];
    if(slot===0&&ids==='d1,d2')return [0,0,128];
    if(slot===1&&ids==='c1,c2')return [64,32,0];
  }
  return Array(group.length+1).fill(0);
}
function sourceMapModel(kind,v,nowSeconds=null){
  if(!v||v.committable!==false)return null;
  const list=(x,n)=>Array.isArray(x)&&x.length===n;
  const str=x=>typeof x==='string';
  const bubble=(b,limit,prefix,idKey)=>b&&Number.isSafeInteger(b.slot)&&b.slot>=0&&b.slot<limit&&
    str(b[idKey])&&str(b.message)&&sourceMapAsset('c-'+prefix+b[idKey]+'.png');
  if(kind==='town'){
    const labels=['競技場',null,'依頼所','市場',null,'ギルド',null,'兵士駐屯所','図書館','掲示板'];
    const routes=['slime',null,'req','shop-m',null,'gd',null,'army','action.cgi?key=library','treebbs'];
    const localized=['競技場',null,'委託所','市場',null,'商會',null,'傭兵所','圖書館','留言板'];
    if(!list(v.slots,10)||!list(v.roadAssets,3)||!Array.isArray(v.bubbles)||
       !Array.isArray(v.activeShops)||!v.activeShops.every(str)||!str(v.activeText)||
       !Number.isSafeInteger(v.boardMtime)||v.boardMtime<0||
       v.palace?.route!=='lord'||!['consul.png','consul2.png'].includes(v.palace.asset)||
       v.shoppingStreet?.route!=='shop-a'||!list(v.shoppingStreet.assets,2)||
       !v.shoppingStreet.assets.every(a=>a==='mapshop.png'))return null;
    const stage=[1,2,3].find(n=>v.roadAssets.every((a,i)=>a==='maproad'+n+'abc'[i]+'.png'));
    if(!stage||!v.bubbles.every(b=>bubble(b,8,'a','character')))return null;
    const slots=v.slots.map((s,i)=>{
      if(!s||s.index!==i||s.label!==labels[i]||
         !(s.route===null||s.route===routes[i])||!Array.isArray(s.assets))return null;
      const a=s.assets,tree=x=>['tree1.png','tree2.png'].includes(x),
        house=x=>['house1a.png','house1b.png'].includes(x);
      const valid=[0,5,7].includes(i)?list(a,2)&&a[0]===({0:'mapsignslime.png',5:'mapsignguild.png',7:'mapsignarmy.png'})[i]&&house(a[1]):
        [2,3].includes(i)?list(a,2)&&a[0]===(i===2?'mapsignrequest.png':'mapsignmarket.png')&&a[1]==='mapshop.png':
        list(a,1)&&([1,4,6].includes(i)?tree(a[0]):a[0]===(i===8?'house1c.png':'mapboard.png'));
      return valid?{label:localized[i]??'',sourceLabel:s.label,assets:a.map(sourceMapAsset),route:s.route,
        leadingSpace:[2,3,8].includes(i)?16:0,boardTime:i===9?sourceBoardTime(v.boardMtime,nowSeconds):null}:null;
    });
    if(slots.some(s=>!s))return null;
    return {kind,stage,slots,palace:{label:'領主邸',assets:[sourceMapAsset(v.palace.asset)],route:'lord',shadow:'consul'},
      shoppingStreet:{label:'商店街',assets:v.shoppingStreet.assets.map(sourceMapAsset),route:'shop-a'},
      bubbles:v.bubbles.map(b=>({slot:b.slot,message:b.message,asset:sourceMapAsset('c-a'+b.character+'.png')})),
      activeText:v.activeText,boardMtime:v.boardMtime};
  }
  if(kind==='hometown'){
    const codes=[100,101,0,102,103,0,104,105,106,107,108,0,109,110,0,0];
    if(v.view!=='town'||![1,2,3].includes(v.road)||v.tree!==(v.road===3?2:1)||
       !list(v.tiles,16)||!Array.isArray(v.characters)||
       !v.characters.every(b=>bubble(b,9,'b','id')))return null;
    const tiles=v.tiles.map((t,i)=>{
      if(!t||t.position!==i||t.code!==codes[i])return null;
      const code=t.code,link=t.link,positive=n=>Number.isSafeInteger(n)&&n>0;
      if(code===0){
        if(t.label!==null||t.asset!=='map/tree'+v.tree+'.png'||link!==null)return null;
      }else if(code===100){
        if(t.label!=='教会'||t.asset!=='map/house1d.png'||link?.route!=='bride'||
           Object.keys(link).length!==1)return null;
      }else{
        if(!str(t.label)||!['map/housez.png','map/house2a.png','map/house2b.png','map/house20.png'].includes(t.asset))return null;
        if(link!==null&&(!link||link.route!=='bride'||(t.asset==='map/housez.png'?
           link.form!==code||!positive(link.idx)||Object.keys(link).length!==3:
           !positive(link.no)||Object.keys(link).length!==2)))return null;
      }
      return {label:code===100?'教會':t.label==='住宅用地'?'住宅用地':t.label??'',
        sourceLabel:t.label,assets:t.asset==='map/house20.png'?[]:[sourceMapAsset(t.asset)],
        missingAsset:t.asset==='map/house20.png'?t.asset:null,route:link,leadingSpace:code===100?16:0};
    });
    if(tiles.some(t=>!t))return null;
    return {kind,stage:v.road,tiles,bubbles:v.characters.map(b=>({slot:b.slot,message:b.message,
      asset:sourceMapAsset('c-b'+b.id+'.png')}))};
  }
  return null;
}
function renderSourceMap(parent,model,navigate,churchAvailable=false,requestAvailable=false,lordAvailable=false,armyAvailable=false,guildAvailable=false,arenaAvailable=false,boardAvailable=false){
  parent.replaceChildren();
  if(!model)return;
  const el=(tag,cls='')=>{const n=document.createElement(tag);n.className=cls;return n;};
  const table=el('table','source-map-scene'),body=el('tbody');
  table.append(body);
  const row=()=>{const tr=el('tr');body.append(tr);return tr;};
  const cell=(tr,span=1)=>{const td=el('td');td.colSpan=span;tr.append(td);return td;};
  const picture=(host,a,label='',onLoad=()=>{})=>{
    if(!a)return;
    const img=el('img','source-map-image');img.width=a.width;img.height=a.height;
    img.alt=label;img.title=label;
    img.addEventListener('load',onLoad,{once:true});
    host.append(img);img.src='/assets/'+a.path;
  };
  const spacer=(host,width)=>{
    if(!width)return;
    const n=el('span','source-map-spacer');n.style.width=width+'px';n.setAttribute('aria-hidden','true');host.append(n);
  };
  const tile=(td,t)=>{
    const isLink=t.route!==null&&t.route!==undefined;
    const tab=t.route==='shop-m'?'market':t.route==='action.cgi?key=library'?'library':requestAvailable&&t.route==='req'?'request':lordAvailable&&t.route==='lord'?'lord':armyAvailable&&t.route==='army'?'army':guildAvailable&&t.route==='gd'?'guild':arenaAvailable&&t.route==='slime'?'arena':boardAvailable&&t.route==='treebbs'?'board':churchAvailable&&t.route?.route==='bride'&&Object.keys(t.route).length===1?'church':null;
    const host=el(isLink?'button':'span','source-map-tile');
    if(isLink){host.type='button';host.disabled=!tab;host.setAttribute('aria-label',t.label);
      if(tab)host.addEventListener('click',()=>navigate(tab));
      else host.title=t.label+'（待正式介面接線）';
    }else host.title=t.label;
    if(t.sourceLabel)host.dataset.sourceLabel=t.sourceLabel;
    // Original historical built reform=0 names house20.png, which is not in
    // the approved asset manifest. Preserve this tile without inventing art.
    if(t.missingAsset==='map/house20.png'){
      host.dataset.missingAsset=t.missingAsset;
      host.style.minWidth='128px';
    }
    // Original names are tooltips; retain a visible label until every raster loads.
    // A partial or failed request must never erase the facility's identity.
    const caption=t.label?el('span','source-map-label'):null;
    if(caption){caption.textContent=t.label;host.append(caption);}
    let loaded=0;
    spacer(host,t.leadingSpace);
    for(const a of t.assets){
      // The new archive pairs only these committed palace sprites with this
      // shadow. Other facility shadows wait for their matching images.
      const palaceShadow=t.shadow==='consul'&&t.assets.length===1&&
        ['image/map/consul.png','image/map/consul2.png'].includes(a.path);
      const layer=palaceShadow?el('span','source-map-palace-shadow'):host;
      if(palaceShadow)host.append(layer);
      picture(layer,a,t.label,()=>{
        if(palaceShadow)layer.className='source-map-palace-shadow source-map-palace-shadow-ready';
        if(++loaded===t.assets.length&&caption)caption.hidden=true;
      });
    }
    if(t.boardTime!==undefined&&t.boardTime!==null){
      const stamp=el('span','source-map-board-time');stamp.textContent=t.boardTime;host.append(stamp);
    }
    td.append(host);
  };
  const road=(td,type,slot=null)=>{
    td.className='source-map-road source-map-road-'+type;
    td.style.backgroundImage='url("/assets/image/map/maproad'+model.stage+type+'.png")';
    const group=model.bubbles.filter(b=>b.slot===slot);
    const spacing=sourceMapBubbleSpacing(model.kind,slot,group);
    const vertical=model.kind==='town'&&slot===5&&group.length===2&&group.every(b=>b.asset.path.endsWith('c-ad1.png'));
    for(const [i,b] of group.entries()){
      spacer(td,spacing[i]);if(vertical&&i>0)td.append(el('br'));
      picture(td,b.asset,b.message);
    }
    spacer(td,spacing[group.length]);
  };
  const roadRow=(left,right)=>{
    const tr=row(),leftCell=cell(tr,2);
    road(leftCell,'a',left);leftCell.style.textAlign='right';
    road(cell(tr),'c');const rightCell=cell(tr,2);road(rightCell,'a',right);rightCell.style.textAlign='left';
  };
  const four=(items,slot)=>{
    const tr=row();tile(cell(tr),items[0]);tile(cell(tr),items[1]);
    road(cell(tr),'b',slot);tile(cell(tr),items[2]);tile(cell(tr),items[3]);
  };
  if(model.kind==='town'){
    const tr=row();tile(cell(tr),model.slots[0]);tile(cell(tr,3),model.palace);tile(cell(tr),model.slots[1]);
    roadRow(0,1);four(model.slots.slice(2,6),2);roadRow(3,4);
    four(model.slots.slice(6,10),5);roadRow(6,7);
    const last=row();tile(cell(last,2),model.shoppingStreet);
    const active=cell(last,3),heading=el('strong');heading.textContent='現在活動中的店舖';
    const names=el('div');names.textContent=model.activeText;active.append(heading,names);
  }else{
    four(model.tiles.slice(0,4),null);
    for(let i=0;i<3;i++){roadRow(i*3,i*3+1);four(model.tiles.slice(4+i*4,8+i*4),i*3+2);}
  }
  parent.append(table);
}
function syncSourceMaps(s){
  // DTO envelope names proposed to D; absent data is deliberately not synthesized.
  for(const [kind,view] of [['town',s?.townScenery],['hometown',s?.hometownView]]){
    const model=sourceMapModel(kind,view,s?.world?.nowSeconds??view?.nowSeconds??null);
    $(kind+'-tab').disabled=!model;
    if(kind==='town'){
      $('home-town-link').disabled=!model;
      $('home-town-link').title=model?'':'尚未取得原版伺服器地圖資料。';
    }
    text(kind+'-status',model?'':'尚未取得原版伺服器地圖資料。');
    renderSourceMap($(kind+'-map'),model,selectTab,sourceHouseModel(s?.houseView)?.view==='church',sourceRequestModel(s?.requestView)?.view==='list',Boolean(sourceLordModel(s?.lordView)?.fiscal),Boolean(sourceArmyModel(s?.armyView)),Boolean(sourceGuildModel(s?.guildView)),Boolean(sourceArenaModel(s?.arenaView)),Boolean(sourceStreetBoardModel(s?.streetBoardView)));
  }
}
// B postal view projection. Only D may supply authorized mailbox data,
// and must publish the inbox read transaction before returning its pre-read view.
function sourcePostalModel(v){
  const str=x=>typeof x==='string',id=x=>Number.isSafeInteger(x)&&x>0;
  const peer=p=>p&&str(p.street)&&/^[A-Za-z0-9_]+$/.test(p.street)&&id(p.id)&&str(p.name)&&str(p.townLabel);
  const views=['inbox','sent','compose','confirm'];
  if(!v||v.committable!==false||!views.includes(v.view)||v.capacity!==5||
     v.retentionSeconds!==172800||!Number.isSafeInteger(v.remaining)||v.remaining<0||v.remaining>5||
     !Array.isArray(v.rows)||!Array.isArray(v.forms)||!Array.isArray(v.links)||
     !(v.reason===null||str(v.reason)))return null;
  const list=v.view==='inbox'||v.view==='sent',inbox=v.view==='inbox';
  if(v.links.length!==3||v.links[0]?.route!=='letter'||v.links[1]?.route!=='letter'||
     v.links[1]?.old!=='list'||v.links[2]?.route!=='letter'||v.links[2]?.form!=='make')return null;
  const field=f=>f&&['hidden','checkbox','submit','text','select'].includes(f.type)&&
    (f.name===null||str(f.name))&&
    (f.type==='select'?str(f.name)&&str(f.townLabel)&&Number.isSafeInteger(f.column)&&f.column>=0&&
      Array.isArray(f.options)&&f.options.every(o=>o&&Number.isSafeInteger(o.value)&&
        (o.value===-1||o.value>0)&&str(o.label)&&typeof o.selected==='boolean'):
      (f.value===null||str(f.value)))&&
    (f.size===null||Number.isSafeInteger(f.size)&&f.size>0);
  // Form definitions are presentation only. No raw action URL or native form submission.
  if(!v.forms.every(f=>f&&f.action==='action.cgi'&&f.route==='letter'&&
      Array.isArray(f.fields)&&f.fields.every(field)))return null;
  if(list){
    if(v.count!==v.rows.length||!Number.isSafeInteger(v.unread)||v.unread<0||
       v.unread!==v.rows.filter(x=>x?.unread===true).length||
       v.forms.length!==(v.rows.length?1:0))return null;
    const seen=new Set();
    for(const row of v.rows){
      if(!row||!id(row.no)||seen.has(row.no)||typeof row.unread!=='boolean'||
         row.status!==(row.unread?'未読':inbox?'受信':'送信')||!str(row.timeLabel)||
         !peer(row.peer)||!str(row.title)||!str(row.msg))return null;
      seen.add(row.no);
      if(inbox){
        if(row.reply?.route!=='letter'||row.reply.form!=='make'||
           row.reply.selection?.[row.peer.street]!==row.peer.id)return null;
      }else if(row.reply!==null)return null;
    }
    if(inbox?v.readCommand?.kind!=='read':v.readCommand!==null||
        v.sharedDeletionWarning!=='相手のところからも削除されます')return null;
    if(v.forms.length){
      const f=v.forms[0].fields,checks=f.filter(x=>x.type==='checkbox');
      if(checks.length!==v.rows.length||checks.some((x,i)=>x.name!=='del_'+v.rows[i].no||x.value!=='1')||
         !f.some(x=>x.type==='hidden'&&x.name==='mode'&&x.value==='delete')||
         !f.some(x=>x.type==='submit'&&x.value==='選択した手紙を削除'))return null;
    }
  }else{
    if(v.rows.length||v.forms.length>1)return null;
    if(v.preview){
      if(v.view!=='confirm'||!peer(v.preview.recipient)||!str(v.preview.title)||!str(v.preview.msg)||
         v.forms.length!==1)return null;
    }else if(v.forms.length){
      const fields=v.forms[0].fields,selects=fields.filter(x=>x.type==='select');
      const rowsPerColumn=Math.max(1,Math.floor(selects.length/2+0.5));
      if(!selects.length||v.recipientColumns!==rowsPerColumn||new Set(selects.map(x=>x.name)).size!==selects.length||
         selects.some((x,i)=>fields[i]!==x||! /^[A-Za-z0-9_]+$/.test(x.name)||x.column!==Math.floor(i/rowsPerColumn))||
         fields.length!==selects.length+4)return null;
      const [title,msg,hidden,submit]=fields.slice(selects.length);
      if(title.type!=='text'||title.name!=='title'||title.size!==40||
         msg.type!=='text'||msg.name!=='msg'||msg.size!==60||
         hidden.type!=='hidden'||hidden.name!=='form'||hidden.value!=='check'||
         submit.type!=='submit'||submit.name!==null||submit.value!=='送信確認')return null;
    }
  }
  return v;
}
function renderSourcePostal(parent,v){
  parent.replaceChildren();if(!v)return;
  const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
  const disabledButton=(label)=>{
    const b=el('button',label,'text-link');b.type='button';b.disabled=true;b.title='待正式郵局介面接線';return b;
  };
  const nav=el('div','','postal-nav');
  for(const [view,label] of [['inbox','收信箱'],['sent','寄信箱'],['compose','寫信']]){
    if(v.view===view||v.view==='confirm'&&view==='compose')nav.append(el('strong','［'+label+'］'));
    else nav.append(disabledButton('［'+label+'］'));
  }
  parent.append(nav,el('hr'));
  if(v.reason)parent.append(el('p',v.reason,'postal-source-error'));
  if(v.view==='inbox'||v.view==='sent'){
    const inbox=v.view==='inbox';
    const summary=inbox?(v.count?'目前有 '+v.count+' 封信，其中 '+v.unread+' 封未讀。':'目前沒有收到信件。')+
      ' 信件超過 48 小時會消失。':v.count?'已寄出 '+v.count+' 封信，其中 '+v.unread+' 封對方尚未閱讀。':
      '目前沒有已寄出的信件，最多可寄出 '+v.capacity+' 封。';
    parent.append(el('p',summary,'help-text'));
    for(const row of v.rows){
      const box=el('article','','postal-letter'),head=el('div','','postal-letter-head');
      const check=el('input');check.type='checkbox';check.name='del_'+row.no;check.value='1';check.disabled=true;
      check.setAttribute('aria-label','選擇信件 '+row.no);
      head.append(check,el(row.unread?'strong':'span',(row.unread?'未讀':inbox?'收信':'寄信')+'：'+row.timeLabel+
        ' … '+(inbox?'from：':'to：')+row.peer.name+'（'+row.peer.townLabel+'）'));
      if(inbox)head.append(disabledButton('［回信］'));
      const body=el('div','','postal-letter-body');
      body.append(el('div','「'+row.title+'」'),el('div',row.msg));
      box.append(head,body);parent.append(box,el('hr'));
    }
    if(v.rows.length){
      parent.append(disabledButton('刪除所選信件'));
      if(!inbox)parent.append(el('p','（'+v.sharedDeletionWarning+'）','muted'));
    }
    return;
  }
  if(v.preview){
    const p=v.preview;
    parent.append(el('p','請確認以下寄信內容。','help-text'));
    const body=el('div','','postal-letter-body');
    body.append(el('div','收件者：'+p.recipient.name+'（'+p.recipient.townLabel+'）'),
      el('div','標題：「'+p.title+'」'),el('div','內容：'+p.msg));parent.append(body);
  }else if(v.forms.length){
    parent.append(el('p','還可以寄出 '+v.remaining+' 封信。請遵守禮儀，站在收信人的立場著想。','help-text'));
  }else if(v.remaining===0){
    parent.append(el('p','請刪除已寄出的信件。','help-text'));
  }
  const fields=v.forms.flatMap(x=>x.fields);
  // NewLform groups ordered streets into two columns, then title/message
  // each spans both columns. The DTO supplies grouping, not the client.
  const recipients=fields.filter(x=>x.type==='select');
  const formLayout=recipients.length?el('table','','postal-compose-table'):null;
  const tbody=formLayout?el('tbody'):null;
  const columns=[];
  if(formLayout){
    const row=el('tr'),heading=el('th','收件者（任選一個）');
    heading.scope='row';row.append(heading);
    for(let i=0;i<2;i++){const column=el('td','','postal-recipient-column');columns.push(column);row.append(column);}
    tbody.append(row);formLayout.append(tbody);parent.append(formLayout);
  }
  for(const f of fields){
    if(f.type==='hidden')continue;
    if(f.type==='submit'){parent.append(disabledButton(f.value));continue;}
    const label=el('label',f.type==='select'?f.townLabel:f.name==='title'?'標題（40 字以內）':'內容（400 字以內）','postal-field');
    const field=el(f.type==='select'?'select':'input');
    field.disabled=true;field.name=f.name;
    if(f.type==='select')for(const o of f.options){
      const opt=el('option',o.label);opt.value=String(o.value);opt.selected=o.selected;field.append(opt);
    }else{field.type='text';field.value=f.value??'';field.size=f.size;}
    if(f.type==='select'&&formLayout){
      label.append(field);columns[f.column].append(label);
    }else if(formLayout){
      const row=el('tr'),heading=el('th',label.textContent),cell=el('td');
      heading.scope='row';cell.colSpan=2;field.setAttribute('aria-label',label.textContent);
      cell.append(field);row.append(heading,cell);tbody.append(row);
    }else{label.append(field);parent.append(label);}
  }
}
function syncSourcePostal(s){
  const model=sourcePostalModel(s?.postalView);
  $('postal-tab').disabled=!model;
  text('postal-status',model?'郵局資料由伺服器提供；寫入及切換尚待正式介面。':'尚未取得原版伺服器郵局資料。');
  renderSourcePostal($('postal-view'),model);
}
// B's reviewed local-street parcel projection only; no client transaction authority.
function sourceDwarfModel(v){
  const str=x=>typeof x==='string',id=x=>Number.isSafeInteger(x)&&x>0;
  if(!v||v.committable!==false||!['list','compose','confirm'].includes(v.view)||
     v.capacity!==5||!Number.isSafeInteger(v.remaining)||v.remaining<0||v.remaining>5||
     !Number.isSafeInteger(v.taxRate)||v.taxRate<0||v.taxRate>40||
     !(v.reason===null||str(v.reason))||!Array.isArray(v.incoming)||!Array.isArray(v.outgoing)||
     !Array.isArray(v.forms)||!Array.isArray(v.links)||v.links.length!==2||
     v.links[0]?.route!=='dwarf'||v.links[1]?.route!=='dwarf'||v.links[1]?.form!=='make')return null;
  const field=f=>f&&['hidden','checkbox','submit','text','select'].includes(f.type)&&
    (f.name===null||str(f.name))&&(f.size===null||id(f.size))&&
    (f.type==='select'?Array.isArray(f.options)&&f.options.every(o=>o&&Number.isSafeInteger(o.value)&&
      (o.value===-1||o.value>0&&o.value!==99)&&str(o.label)&&typeof o.selected==='boolean'):
      (f.value===null||str(f.value)));
  if(!v.forms.every(f=>f?.action==='action.cgi'&&f.route==='dwarf'&&Array.isArray(f.fields)&&f.fields.every(field)))return null;
  const is=(f,type,name,value)=>f?.type===type&&f.name===name&&f.value===value;
  if(v.view==='list'){
    const seen=new Set();
    for(const [rows,inbound] of [[v.incoming,true],[v.outgoing,false]])for(const r of rows){
      if(!r||!id(r.no)||seen.has(r.no)||!id(r.itemId)||r.itemId>79||!id(r.peerId)||r.peerId===99||
        ![1,2,3].includes(r.mode)||r.status!==(r.mode===1?(inbound?'新着':'受取待ち'):r.mode===2?'受取済み':'受取拒否')||
        r.asset!=='map/dwfsign'+(r.mode===1?(inbound?1:4):r.mode)+'.png'||
        ![r.itemLabel,r.referencePrice,r.priceLabel,r.peerName,r.remainingLabel].every(str))return null;
      seen.add(r.no);
    }
    const pending=v.incoming.filter(r=>r.mode===1);
    if(v.preview||v.newCount!==pending.length||v.remaining!==Math.max(0,5-v.outgoing.length)||
       v.forms.length!==Number(pending.length>0)+Number(v.outgoing.length>0))return null;
    let i=0;
    if(pending.length){
      const f=v.forms[i++].fields;
      if(f.length!==pending.length+3||!is(f[0],'hidden','mode','plus')||
         pending.some((r,j)=>!is(f[j+1],'checkbox','act_'+r.no,'1'))||
         !is(f.at(-2),'submit','ok','代金を払って受け取る')||!is(f.at(-1),'submit','ng','受け取りを断る'))return null;
    }
    if(v.outgoing.length){
      const f=v.forms[i].fields;
      if(f.length!==v.outgoing.length+2||!is(f[0],'hidden','mode','delete')||
         v.outgoing.some((r,j)=>!is(f[j+1],'checkbox','del_'+r.no,'1'))||!is(f.at(-1),'submit',null,'削除する'))return null;
    }
  }else{
    if(v.incoming.length||v.outgoing.length||v.forms.length>1)return null;
    if(v.remaining===0)return v.forms.length===0&&!v.preview&&str(v.reason)?v:null;
    if(v.forms.length!==1)return null;
    const f=v.forms[0].fields;
    if(v.preview){
      const p=v.preview;
      if(v.view!=='confirm'||!id(p.toId)||p.toId===99||!id(p.itemId)||p.itemId>79||!id(p.num)||!id(p.total)||
         typeof p.notice!=='boolean'||![p.toName,p.itemLabel,p.priceLabel].every(str)||f.length!==9||
         !is(f[0],'hidden','to',String(p.toId))||!is(f[1],'hidden','notice',p.notice?'1':'0')||
         !is(f[2],'hidden','item',String(p.itemId))||!is(f[3],'hidden','num',String(p.num))||
         f[4].type!=='hidden'||f[4].name!=='price'||!/^\d+$/.test(f[4].value)||
         f[5].type!=='hidden'||f[5].name!=='unit'||!['0','1'].includes(f[5].value)||
         !is(f[6],'hidden','form','make')||!is(f[7],'submit','ok','送信')||!is(f[8],'submit','ng','再編集'))return null;
    }else{
      if(f.length!==8||f[0].type!=='select'||f[0].name!=='to'||f[0].size!==null||f[0].options[0]?.value!==-1||
         f[0].options.slice(1).some(o=>!id(o.value))||
         !is(f[1],'checkbox','notice',null)||typeof f[1].checked!=='boolean'||
         f[2].type!=='select'||f[2].name!=='item'||f[2].size!==1||f[2].options.some(o=>!id(o.value)||o.value>79)||
         f[3].type!=='text'||f[3].name!=='num'||f[3].size!==7||
         f[4].type!=='text'||f[4].name!=='price'||f[4].size!==12||
         !is(f[5],'checkbox','unit',null)||f[5].checked!==false||
         !is(f[6],'hidden','form','check')||!is(f[7],'submit',null,'送信確認'))return null;
    }
  }
  return v;
}
function renderSourceDwarf(parent,v){
  parent.replaceChildren();if(!v)return;
  const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
  const captions={'新着':'新到貨','受取待ち':'等待收取','受取済み':'已收取','受取拒否':'拒絕收取',
    '代金を払って受け取る':'支付貨款並收取','受け取りを断る':'拒絕收取','削除する':'刪除',
    '送信':'寄出','再編集':'重新編輯','送信確認':'確認寄送'};
  const button=label=>{const b=el('button',label,'text-link');b.type='button';b.disabled=true;return b;};
  const nav=el('div','','postal-nav');
  nav.append(v.view==='list'?el('strong','［宅配清單］'):button('［宅配清單］'),
    v.view==='list'?button('［寄送宅配］'):el('strong','［寄送宅配］'));
  parent.append(nav,el('p','可寄送 '+v.remaining+'／'+v.capacity+' 件；街道稅率 '+v.taxRate+'%。'));
  if(v.reason)parent.append(el('p',v.reason,'postal-source-error'));
  if(v.view==='list'){
    for(const [rows,inbound] of [[v.incoming,true],[v.outgoing,false]]){
      parent.append(el('h3',inbound?'收取宅配（新到貨 '+v.newCount+' 件）':'寄出宅配','sub-title'));
      if(!rows.length)parent.append(el('p','目前沒有宅配。'));
      for(const r of rows){
        const box=el('article','','postal-letter'),head=el('div','','postal-letter-head');
        if(!inbound||r.mode===1){
          const c=el('input');c.type='checkbox';c.name=(inbound?'act_':'del_')+r.no;c.value='1';c.disabled=true;
          c.setAttribute('aria-label','選擇宅配 '+r.no);head.append(c);
        }
        mountSourceRaster(head,'image/'+r.asset,{alt:''});
        head.append(el('strong',captions[r.status]));
        box.append(head,el('p',r.itemLabel),el('p','參考價格：'+r.referencePrice+'　貨款：'+r.priceLabel),
          el('p',(inbound?'寄件店舖：':'收件店舖：')+r.peerName+'　'+r.remainingLabel));
        parent.append(box);
      }
      const action=v.forms.find(f=>f.fields[0]?.value===(inbound?'plus':'delete'));
      if(action)for(const f of action.fields.filter(f=>f.type==='submit'))parent.append(button(captions[f.value]));
    }
    return;
  }
  if(v.preview){
    const p=v.preview;
    parent.append(el('p','收件店舖：'+p.toName),el('p',p.itemLabel),el('p','貨款：'+p.priceLabel),
      el('p',p.notice?'寄送通知：是':'寄送通知：否'));
  }
  const labels={to:'收件店舖',notice:'寄送通知',item:'商品',num:'數量',price:'價格',unit:'單價'};
  for(const f of v.forms.flatMap(f=>f.fields)){
    if(f.type==='hidden')continue;
    if(f.type==='submit'){parent.append(button(captions[f.value]));continue;}
    const label=el('label',labels[f.name],'postal-field'),input=el(f.type==='select'?'select':'input');
    input.name=f.name;input.disabled=true;
    if(f.type==='select'){
      if(f.size!==null)input.size=f.size;
      for(const o of f.options){const opt=el('option',o.label);opt.value=String(o.value);opt.selected=o.selected;input.append(opt);}
    }else{input.type=f.type;if(f.type==='checkbox')input.checked=f.checked;else{input.value=f.value??'';input.size=f.size;}}
    label.append(input);parent.append(label);
  }
}
function syncSourceDwarf(s){
  const model=sourceDwarfModel(s?.dwarfView);
  $('dwarf-tab').disabled=!model;
  $('shop-c-dwarf').disabled=!model;
  $('shop-c-dwarf').title=model?'矮人宅急便':'矮人宅急便（待接線）';
  $('shop-c-dwarf').setAttribute('aria-label',$('shop-c-dwarf').title);
  text('dwarf-status',model?'宅配資料由伺服器提供；寫入及切換尚待正式介面。':'尚未取得原版伺服器宅配資料。');
  renderSourceDwarf($('dwarf-view'),model);
}
// B church / shared-house source views. Forms remain inert until D supplies
// authorized reads and separately reviewed write endpoints.
function sourceHouseModel(v){
  const str=x=>typeof x==='string',nat=x=>Number.isSafeInteger(x)&&x>=0,id=x=>nat(x)&&x>0;
  const status=x=>['プロポーズ','共用倉庫','一戸建て'].includes(x);
  const couple=x=>Array.isArray(x)&&x.length===2&&x.every(str);
  if(!v||v.committable!==false||!['church','propose','construct','detail'].includes(v.view)||
    !(v.reason===null||str(v.reason))||!Array.isArray(v.messages)||!v.messages.every(str)||
    !Array.isArray(v.rows)||!Array.isArray(v.links)||!Array.isArray(v.forms))return null;
  if(v.view==='church'){
    if(v.forms.length||v.house||v.links.length>1||v.links.some(l=>l?.route!=='bride'||l.form!=='pro'||Object.keys(l).length!==2))return null;
    const seen=new Set();let rank=0;
    for(const r of v.rows){
      if(!r||!id(r.no)||seen.has(r.no)||!id(r.rank)||r.rank<=rank||!Number.isSafeInteger(r.point)||
         !status(r.status)||!couple(r.couple)||typeof r.owned!=='boolean'||!str(r.ageLabel)||!str(r.moneyBand)||
         !Array.isArray(r.storedItemIds)||r.storedItemIds.length>7||r.storedItemIds.some(i=>!nat(i)||i>79)||
         !(r.link===null||r.link?.route==='bride'&&r.link.no===r.no&&Object.keys(r.link).length===2))return null;
      seen.add(r.no);rank=r.rank;
    }
    return v;
  }
  if(v.rows.length||v.links.length)return null;
  const field=f=>f&&['hidden','select','text','submit'].includes(f.type)&&(f.name===null||str(f.name))&&
    (f.size===null||id(f.size))&&(f.type==='select'?Array.isArray(f.options)&&f.options.every(o=>o&&Number.isSafeInteger(o.value)&&o.value>=-1&&str(o.label)):
      f.value===null||str(f.value));
  const modes=['new','con','agree','dis','end','divorce','plus','minus','more'];
  for(const f of v.forms){
    if(!f||f.action!=='action.cgi'||f.route!=='bride'||!Array.isArray(f.fields)||!f.fields.every(field)||
       !str(f.title??'')||['feeEach','fee','cost'].some(k=>f[k]!==undefined&&!nat(f[k]))||
       f.warning!==undefined&&!str(f.warning)||f.requiresMember!==undefined&&f.requiresMember!==true)return null;
    const hidden=f.fields.filter(x=>x.type==='hidden'),mode=hidden.find(x=>x.name==='mode');
    if(hidden.some(x=>!['id','idx','no','place','mode','d'].includes(x.name))||
       mode&&!modes.includes(mode.value)||!mode&&!hidden.some(x=>x.name==='d'&&x.value==='1')||
       f.fields.at(-1)?.type!=='submit'||f.fields.filter(x=>x.type==='submit').length!==1||
       f.fields.some(x=>x.type==='select'&&!['tg','it'].includes(x.name)||x.type==='text'&&(x.name!=='num'||x.size!==5)))return null;
    if(v.view==='propose'&&mode?.value!=='new'||v.view==='construct'&&mode?.value!=='con'||
       v.view==='detail'&&['new','con'].includes(mode?.value))return null;
  }
  if(v.view==='detail'&&v.house){
    const h=v.house;
    if(!id(h.no)||!status(h.status)||!couple(h.couple)||typeof h.member!=='boolean')return null;
    if(h.slots!==undefined){
      if(!h.member||!Array.isArray(h.slots)||h.slots.length>7||!nat(h.money)||!nat(h.moneyLimit)||!str(h.moneyLabel)||!str(h.moneyLimitLabel)||
         h.slots.some((s,i)=>!s||s.slot!==i||!nat(s.itemId)||s.itemId>79||!nat(s.count)||!str(s.name)||!str(s.scale)||!nat(s.limit)))return null;
    }
  }else if(v.house)return null;
  return v;
}
function renderSourceHouse(parent,v){
  parent.replaceChildren();if(!v)return;
  const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
  const button=label=>{const b=el('button',label,'text-link');b.type='button';b.disabled=true;return b;};
  const labels={'プロポーズ':'求婚','共用倉庫':'共用倉庫','一戸建て':'獨棟住宅','誓います':'我願意',
    '建築する':'興建住宅','ごめんなさい':'拒絕求婚','取りやめます':'取消求婚','離婚する':'離婚',
    '保管する':'存入','取り出す':'取出','増築する':'擴建'};
  const translate=s=>labels[s]??s;
  const messages={
    '結婚についてご存知ですか？':'您知道結婚的事情嗎？',
    '結婚して住宅を建てると，そこに持ち物を置くことができるのですよ。':'結婚並建造住宅後，可以將物品存放在住宅裡。',
    '住宅を持つまでの間は，この教会の持ち物置き場を使ってかまいません。':'在擁有住宅以前，可以使用教會的物品存放處。',
    'でも大事なのは，やはり二人の強い絆でしょうね。':'不過，最重要的仍然是兩人堅定的羈絆。'
  };
  if(v.reason)parent.append(el('p',v.reason,'postal-source-error'));
  for(const s of v.messages)parent.append(el('p',messages[s]??s));
  if(v.view==='church'){
    if(v.links.length)parent.append(button('［求婚］'));
    parent.append(el('h3','夫婦名錄','sub-title'));
    const table=el('table','','warehouse-table'),head=el('tr');
    for(const s of ['順位','店舖','狀態','點數','時間','共有資金','保管物品'])head.append(el('th',s));
    table.append(head);
    for(const r of v.rows){
      const row=el('tr');
      const names=el('td');names.append(r.link?button(r.couple.join(' ＆ ')):el('span',r.couple.join(' ＆ ')));
      row.append(el('td',String(r.rank)),names,el('td',translate(r.status)),el('td',String(r.point)),el('td',r.ageLabel),el('td',r.moneyBand));
      const items=el('td');
      for(const id of r.storedItemIds){if(id)mountSourceRaster(items,'image/item-no-'+id+'.png',{alt:'商品 '+id});else items.append(el('span','空')); }
      row.append(items);table.append(row);
    }
    parent.append(table);return;
  }
  if(v.house){
    const h=v.house;
    parent.append(el('h3',h.couple.join(' ＆ ')+'　'+translate(h.status),'sub-title'));
    if(h.slots){
      parent.append(el('p','共有資金：'+h.moneyLabel+'／'+h.moneyLimitLabel));
      for(const s of h.slots)parent.append(el('p','倉位 '+(s.slot+1)+'：'+(s.itemId?s.name+' '+s.count+s.scale+'／'+s.limit:'空')));
    }
  }
  for(const f of v.forms){
    const box=el('section','','postal-letter');
    if(f.title)box.append(el('h3',translate(f.title)));
    for(const [key,label] of [['feeEach','每人費用'],['fee','費用'],['cost','費用']])if(f[key]!==undefined)box.append(el('p',label+'：'+String(f[key])));
    if(f.warning)box.append(el('p',f.warning,'postal-source-error'));
    for(const field of f.fields){
      if(field.type==='hidden')continue;
      if(field.type==='submit'){box.append(button(translate(field.value)));continue;}
      const label=el('label',field.name==='tg'?'對象':field.name==='it'?'資金／商品':'數量','postal-field');
      const input=el(field.type==='select'?'select':'input');input.disabled=true;input.name=field.name;
      if(field.size!==null)input.size=field.size;
      if(field.type==='select')for(const o of field.options){const opt=el('option',o.label);opt.value=String(o.value);input.append(opt);}
      else{input.type='text';input.value=field.value??'';}
      label.append(input);box.append(label);
    }
    parent.append(box);
  }
}
function syncSourceHouse(s){
  const model=sourceHouseModel(s?.houseView);
  $('church-tab').disabled=!model;
  text('church-status',model?'教會及住宅資料由伺服器提供；寫入及切換尚待正式介面。':'尚未取得原版伺服器教會資料。');
  renderSourceHouse($('church-view'),model);
}
// B request-board views. This is an inert rendering contract, not a request transaction.
function sourceRequestModel(v){
 const str=x=>typeof x==='string',nat=x=>Number.isSafeInteger(x)&&x>=0,id=x=>nat(x)&&x>0;
 const side=s=>s&&id(s.count)&&str(s.name)&&str(s.amountLabel)&&
  (s.kind==='money'?s.id===-1&&s.listPrice===null&&s.listPriceLabel===null:
   s.kind==='item'&&id(s.id)&&s.id<=79&&str(s.scale)&&nat(s.listPrice)&&str(s.listPriceLabel));
 if(!v||v.committable!==false||!['list','detail','new'].includes(v.view)||v.heading!=='依頼所'||
  !Array.isArray(v.headers)||v.headers.join('|')!=='依頼品|報酬品|依頼者|状態|期限'||
  !(v.reason===null||str(v.reason))||!Array.isArray(v.messages)||!v.messages.every(str)||
  !Array.isArray(v.rows)||!Array.isArray(v.forms))return null;
 const seen=new Set();
 for(const r of v.rows){
  if(!r||!id(r.no)||seen.has(r.no)||!id(r.ownerId)||!str(r.ownerName)||
   typeof r.owned!=='boolean'||typeof r.fulfilled!=='boolean'||!(r.fulfillerId===null||id(r.fulfillerId))||
   !side(r.requested)||!side(r.reward)||!nat(r.expiresAt)||!nat(r.remainingSeconds)||!str(r.remainingLabel))return null;
  if(v.view==='list'&&r.link!==null){
   const l=r.link;
   if(!l||(r.owned&&r.fulfillerId?l.route!=='req-s'||l.mode!=='thank'||l.idx!==r.no||Object.keys(l).length!==3:
    l.route!=='req-l'||l.no!==r.no||Object.keys(l).length!==2))return null;
  }
  seen.add(r.no);
 }
 const field=f=>f&&['hidden','text','checkbox','select','submit'].includes(f.type)&&
  (f.name===null||str(f.name))&&(f.size===null||id(f.size))&&
  (f.type==='select'?f.size===1&&Array.isArray(f.options)&&f.options.every(o=>o&&id(o.value)&&o.value<=79&&str(o.label)):
   f.value===null||str(f.value));
 if(!v.forms.every(f=>f&&f.action==='action.cgi'&&['req-f','req-s'].includes(f.route)&&Array.isArray(f.fields)&&f.fields.every(field)))return null;
 const is=(f,type,name,value)=>f?.type===type&&f.name===name&&f.value===value;
 if(v.view==='list'){
  if(v.forms.length>1)return null;
  if(v.forms.length){const f=v.forms[0];if(f.route!=='req-f'||f.fields.length!==2||!is(f.fields[0],'hidden','key','req-f')||!is(f.fields[1],'submit',null,'新しい依頼書を作成する'))return null;}
 }else if(v.view==='detail'){
  if(v.rows.length>1||v.forms.length>1||(!v.rows.length&&!v.reason))return null;
  if(v.forms.length){
   const r=v.rows[0],f=v.forms[0],a=f.fields;
   if(!r||r.fulfilled||f.route!=='req-s'||a.length!==5||!is(a[0],'hidden','key','req-s')||
    !is(a[1],'hidden','mode',r.owned?'end':'plus')||a[2].type!=='hidden'||a[2].name!=='id'||!/^\d+$/.test(a[2].value)||
    !is(a[3],'hidden','idx',String(r.no))||!is(a[4],'submit',null,r.owned?'取り下げる':'達成する'))return null;
  }
 }else{
  const c=v.conditions;
  if(v.rows.length||v.forms.length!==3||!c||c.capacity!==1||c.limitSeconds!==172800||!str(c.limitLabel)||
   !nat(c.taxRate)||c.taxRate>40||!str(c.currencyUnit))return null;
  const titles=['交換タイプ','販売タイプ','買取タイプ'];
  const tails=[['select:prn','text:pr','select:it','text:num'],['select:it','text:num','text:pr','checkbox:unit','hidden:prn'],['select:prn','text:pr','text:num','hidden:it','checkbox:unit']];
  for(const [i,f] of v.forms.entries()){
   const a=f.fields,tail=a.slice(3,-1);
   if(f.route!=='req-s'||f.title!==titles[i]||!is(a[0],'hidden','key','req-s')||!is(a[1],'hidden','mode','new')||
    a[2]?.type!=='hidden'||a[2].name!=='id'||!/^\d+$/.test(a[2].value)||!is(a.at(-1),'submit',null,'作成')||
    tail.map(x=>x.type+':'+x.name).join('|')!==tails[i].join('|')||
    tail.some(x=>x.type==='text'&&x.size!==7||x.type==='hidden'&&x.value!=='-1'||x.type==='checkbox'&&x.value!==null))return null;
  }
 }
 return v;
}
function renderSourceRequest(parent,v){
 parent.replaceChildren();if(!v)return;
 const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
 const button=label=>{const b=el('button',label,'text-link');b.type='button';b.disabled=true;return b;};
 const labels={'新しい依頼書を作成する':'建立新委託書','取り下げる':'撤回委託','達成する':'完成委託','作成':'建立','交換タイプ':'交換型','販売タイプ':'販賣型','買取タイプ':'收購型'};
 if(v.reason)parent.append(el('p',v.reason,'postal-source-error'));
 for(const s of v.messages)parent.append(el('p',s));
 if(v.rows.length){
  const table=el('table','','warehouse-table'),head=el('tr');
  for(const s of ['委託品','報酬品','委託者','狀態','期限'])head.append(el('th',s));table.append(head);
  const renderSide=s=>{
   const td=el('td');if(s.kind==='item')mountSourceRaster(td,'image/item-no-'+s.id+'.png',{alt:''});
   td.append(el('span',s.name+' '+s.amountLabel));if(s.listPriceLabel!==null)td.append(el('small','（'+s.listPriceLabel+'）'));return td;
  };
  for(const r of v.rows){
   const tr=el('tr'),status=el('td',r.fulfilled?'已達成':'未達成');
   if(r.link)status.append(button(r.link.route==='req-s'?'致謝':'詳細'));
   tr.append(renderSide(r.requested),renderSide(r.reward),el('td',r.ownerName),status,el('td',r.remainingLabel));table.append(tr);
  }
  parent.append(table);
 }
 if(v.conditions){
  const c=v.conditions;
  parent.append(el('p','委託上限 '+c.capacity+' 件；期限 '+c.limitLabel+'；稅率 '+c.taxRate+'%。'));
 }
 for(const f of v.forms){
  const box=el('section','','postal-letter');
  if(f.title)box.append(el('h3',labels[f.title]??f.title));
  const title=f.title;
  for(const field of f.fields){
   if(field.type==='hidden')continue;
   if(field.type==='submit'){box.append(button(labels[field.value]??field.value));continue;}
   const caption=field.name==='prn'?'委託品':field.name==='it'?'報酬品':field.name==='pr'?(title==='販売タイプ'?'貨款':'委託數量'):field.name==='num'?(title==='買取タイプ'?'貨款':'報酬數量'):'單價';
   const label=el('label',caption,'postal-field'),input=el(field.type==='select'?'select':'input');
   input.disabled=true;input.name=field.name;if(field.size!==null)input.size=field.size;
   if(field.type==='select')for(const o of field.options){const opt=el('option',o.label);opt.value=String(o.value);input.append(opt);}
   else{input.type=field.type;input.value=field.value??'';}
   label.append(input);box.append(label);
  }
  parent.append(box);
 }
}
function syncSourceRequest(s){
 const model=sourceRequestModel(s?.requestView);
 $('request-tab').disabled=!model;
 text('request-status',model?'委託資料由伺服器提供；切換及交易尚待正式介面。':'尚未取得原版伺服器委託資料。');
 renderSourceRequest($('request-view'),model);
}
// B public lord and office views. No authority follows from an inert form.
function sourceLordModel(v){
 const str=x=>typeof x==='string',nat=x=>Number.isSafeInteger(x)&&x>=0,id=x=>nat(x)&&x>0;
 const portrait=p=>p&&[p.name,p.shopname,p.dignity,p.comment].every(str)&&
  (p.kind==='npc'?p.id===null&&p.icon==='bal':p.kind==='player'&&id(p.id)&&nat(p.icon));
 const bar=b=>b&&str(b.label)&&nat(b.filled)&&Number.isSafeInteger(b.empty)&&b.empty===100-b.filled&&typeof b.mobile==='boolean';
 const army=b=>bar(b)&&nat(b.count)&&['b','r'].includes(b.color);
 const field=f=>f&&['hidden','text','select','submit'].includes(f.type)&&(f.name===null||str(f.name))&&
  (f.type==='select'?Array.isArray(f.options)&&f.options.every(o=>o&&(nat(o.value)||str(o.value))&&str(o.label)&&
   (o.selected===undefined||typeof o.selected==='boolean')):(f.size===null||id(f.size))&&(f.value===null||str(f.value)));
 const is=(f,type,name,value)=>f?.type===type&&f.name===name&&f.value===value;
 if(!v||v.committable!==false||!Array.isArray(v.forms)||!v.forms.every(f=>f?.action==='action.cgi'&&Array.isArray(f.fields)&&f.fields.every(field)))return null;
 if(v.fiscal){
  const f=v.fiscal,m=v.military;
  if(v.quote||!portrait(v.leader)||!nat(f.people)||!['(↑発展)','(→停滞)','(↓衰退)'].includes(f.trend)||
   !['人民解放','軍事重視','内政重視'].includes(f.purpose)||![f.money,f.income,f.expense,f.developmentBudget,f.safetyBudget].every(str)||
   !nat(f.taxRate)||f.taxRate>40||!bar(f.taxBar)||!bar(f.develop)||!bar(f.safety)||
   ![f.freeShops,f.doubleShops].every(a=>Array.isArray(a)&&a.every(str))||!m||!army(m.guard)||m.guard.color!=='b'||
   !str(m.upkeep)||!Number.isSafeInteger(m.unitUpkeep)||!['平穏','反乱'].includes(m.status)||
   (m.status==='反乱'?(!army(m.rebel)||m.rebel.color!=='r'||!portrait(m.rebelLeader)):(m.rebel!==null||m.rebelLeader!==null))||
   v.forms.length>1)return null;
  if(v.forms.length){const f=v.forms[0],a=f.fields;if(f.route!=='lord-f'||a.length!==3||!is(a[0],'hidden','key','lord-f')||!is(a[1],'hidden','form','plus')||!is(a[2],'submit',null,'政務を執り行う'))return null;}
  return v;
 }
 const q=v.quote;
 if(!q||q.source!=='r4-lord-guard-source-candidate.v1'||q.committable!==false||
  !['taxForecast','taxRate','devem','safem','army','regularArmy','volunteerArmy'].every(k=>nat(q[k]))||q.taxRate>40||
  !['money','unitUpkeep','upkeep'].every(k=>Number.isSafeInteger(q[k]))||
  !['canExpose','canHire','canFire'].every(k=>typeof q[k]==='boolean')||
  !Array.isArray(q.targets)||!q.targets.every(id)||!Array.isArray(v.messages)||!v.messages.every(str))return null;
 const modes=['inside','taxside','treset',...(q.canExpose?['expose']:[]),...(q.canHire?['outside']:[]),...(q.canFire?['outdel']:[])];
 const tails={inside:['text:taxrate','text:devem','text:safem'],taxside:['select:tg','select:md'],treset:[],expose:['select:tg'],outside:['select:cnt1','text:cnt2'],outdel:['select:cnt1','text:cnt2']};
 const submit={inside:'以上の内容で決定',taxside:'設定する',treset:'リセットする',expose:'取り締まる',outside:'増強する',outdel:'解雇する'};
 if(v.forms.length!==modes.length)return null;
 for(const [i,f] of v.forms.entries()){
  const mode=modes[i],a=f.fields,tail=a.slice(2,-1);
  if(f.route!=='lord-s'||!is(a[0],'hidden','key','lord-s')||!is(a[1],'hidden','mode',mode)||
   !is(a.at(-1),'submit',null,submit[mode])||tail.map(x=>x.type+':'+x.name).join('|')!==tails[mode].join('|'))return null;
  for(const x of tail){
   if(x.name==='tg'&&(x.options.length!==q.targets.length||x.options.some((o,j)=>o.value!==q.targets[j])))return null;
   if(x.name==='md'&&x.options.map(o=>o.value).join('|')!=='normal|free|double')return null;
   if(x.type==='text'&&x.size!==({taxrate:5,devem:10,safem:10,cnt2:7})[x.name])return null;
  }
  if(mode==='expose'&&f.cost!==1000000||mode==='outside'&&f.unitCost!==1200||mode==='outdel'&&f.unitCost!==0)return null;
 }
 return v;
}
function renderSourceLord(parent,v){
 parent.replaceChildren();if(!v)return;
 const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
 const button=label=>{const b=el('button',label,'text-link');b.type='button';b.disabled=true;return b;};
 const labels={'人民解放':'人民解放','軍事重視':'重視軍事','内政重視':'重視內政','平穏':'平穩','反乱':'叛亂',
 '政務を執り行う':'執行政務','以上の内容で決定':'確定以上內容','設定する':'設定','リセットする':'重設','取り締まる':'取締','増強する':'增強兵力','解雇する':'解雇'};
 const tr=s=>labels[s]??s;
 const showPortrait=(p,label)=>{
  const row=el('div','','postal-letter');
  const path=p.kind==='npc'?'image/kao/kaobal.png':p.icon>=1&&p.icon<=25?'image/kao/kao'+p.icon+'.png':null;
  if(path)mountSourceRaster(row,path,{alt:''});
  row.append(el('strong',label+'：'+p.name+' '+p.dignity+'（'+p.shopname+'）'),el('p','>> '+p.comment));parent.append(row);
 };
 const graph=(b,color)=>{
  const host=el('span','','source-market-graph');
  // Actual original b/r/t.gif segments. Negative source spacer is not rendered.
  if(!b.mobile)for(const [kind,width] of [[color,b.filled],['t',b.empty]])if(width>0){
   const image=mountSourceRaster(host,'image/'+kind+'.gif',{alt:''});
   if(image){image.width=width;image.height=12;}
  }
  host.append(el('span',b.label));return host;
 };
 const table=(heading,rows)=>{
  parent.append(el('h3',heading,'sub-title'));
  const t=el('table','','warehouse-table');
  for(const [name,value] of rows){const row=el('tr'),td=el('td');if(typeof value==='string')td.textContent=value;else td.append(value);row.append(el('th',name),td);t.append(row);}
  parent.append(t);
 };
 if(v.fiscal){
  const f=v.fiscal,m=v.military;
  showPortrait(v.leader,'領主');
  table('內政狀況', [['人口',f.people+'人 '+f.trend],['方針',tr(f.purpose)],['街道資金',f.money],['稅率',graph(f.taxBar,'r')],
   ['前期稅收',f.income],['前期歲出',f.expense],['開拓',graph(f.develop,'b')],['開拓對策費',f.developmentBudget],
   ['治安',graph(f.safety,'b')],['治安對策費',f.safetyBudget],['免稅店',f.freeShops.join('， ')],['倍稅店',f.doubleShops.join('， ')]]);
  table('軍事狀況',[['護衛軍',graph(m.guard,'b')],['兵力維持費',m.upkeep],['叛亂軍',m.rebel?graph(m.rebel,'r'):'不明'],['狀態',tr(m.status)]]);
  if(m.rebelLeader)showPortrait(m.rebelLeader,'叛亂首領');
 }else{
  const q=v.quote;
  table('政務資訊',[['預計稅收',String(q.taxForecast)],['街道資金',String(q.money)],['稅率',q.taxRate+'%'],
   ['護衛軍',q.army+'人'],['正規兵',q.regularArmy+'人'],['義勇兵',q.volunteerArmy+'人'],['兵力維持費',String(q.upkeep)]]);
  for(const message of v.messages)parent.append(el('p',message,'postal-source-error'));
 }
 const titles={inside:'內政',taxside:'個別稅率',treset:'稅率重設',expose:'取締',outside:'招募兵士',outdel:'解雇兵士'};
 const fields={taxrate:'稅率',devem:'開拓對策費',safem:'治安對策費',tg:'店舖',md:'稅率模式',cnt1:'數量選擇',cnt2:'自訂數量'};
 for(const f of v.forms){
  const box=el('section','','postal-letter'),mode=f.fields.find(x=>x.name==='mode')?.value;
  if(mode)box.append(el('h3',titles[mode]));
  if(f.cost!==undefined)box.append(el('p','費用：'+f.cost));if(f.unitCost!==undefined)box.append(el('p','每人費用：'+f.unitCost));
  for(const field of f.fields){
   if(field.type==='hidden')continue;
   if(field.type==='submit'){box.append(button(tr(field.value)));continue;}
   const label=el('label',fields[field.name],'postal-field'),input=el(field.type==='select'?'select':'input');input.disabled=true;input.name=field.name;
   if(field.type==='select')for(const o of field.options){const opt=el('option',o.label);opt.value=String(o.value);if(o.selected!==undefined)opt.selected=o.selected;input.append(opt);}
   else{input.type='text';input.value=field.value??'';input.size=field.size;}
   label.append(input);box.append(label);
  }
  parent.append(box);
 }
}
function syncSourceLord(s){
 const model=sourceLordModel(s?.lordView);
 $('lord-tab').disabled=!model;
 text('lord-status',model?'領主資料由伺服器提供；政務操作尚待正式介面。':'尚未取得原版伺服器領主資料。');
 renderSourceLord($('lord-view'),model);
}
// B independent facility and optional conflict projections. No native form or action.
function sourceArmyModel(v){
 const nat=n=>Number.isSafeInteger(n)&&n>=0, bool=x=>typeof x==='boolean';
 const q=v?.facility,c=v?.conflict;
 if(!q||q.source!=='r4-frozen-army-facility-view.v1'||q.committable!==false||
    !['dignity','maximum','count','hireMaximum','fireMaximum'].every(k=>nat(q[k]))||
    !['riot','rebellion','canHire','canFire'].every(k=>bool(q[k]))||
    !Number.isSafeInteger(q.stockTimeSeconds)||q.stockTimeSeconds>259200||
    q.hireTimeSeconds!==2400||q.fireTimeSeconds!==600||q.unitPrice!==(q.rebellion?1500:1000)||
    q.maximum!==q.dignity*1000||q.fireMaximum!==q.count||
    ![null,'dignity-capacity','funds','time'].includes(q.hireReason)||
    ![null,'no-army','time'].includes(q.fireReason)||
    q.canHire!==(q.hireReason===null)||q.canFire!==(q.fireReason===null))return null;
 const options=(a,max,enabled)=>Array.isArray(a)&&(!enabled?a.length===0:
   a.every((n,i)=>nat(n)&&n>0&&n<=max&&(i===0||n>a[i-1])));
 if(!options(q.hireOptions,q.hireMaximum,q.canHire)||!options(q.fireOptions,q.fireMaximum,q.canFire))return null;
 if(c!==undefined&&c!==null&&(
    c.source!=='r4-frozen-army-conflict-command-candidate.v1'||c.committable!==false||
    !['canStart','canJoin','canDispatch','isLeader'].every(k=>bool(c[k]))||
    c.armyCount!==q.count||c.riot!==q.riot||c.rebellion!==q.rebellion||
    c.stockTimeSeconds!==q.stockTimeSeconds||c.canJoin!==c.canDispatch||
    (c.canStart&&(c.rebellion||c.isLeader||q.count<2500||q.stockTimeSeconds<1800))||
    (c.canJoin&&(!c.rebellion||c.riot||q.count===0||q.stockTimeSeconds<1200))))return null;
 return {facility:q,conflict:c??null};
}
function renderSourceArmy(parent,v){
 parent.replaceChildren();if(!v)return;
 const q=v.facility,c=v.conflict;
 const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
 const guide=el('div','','postal-letter');mountSourceRaster(guide,'image/kao/kaoarmy.png',{alt:''});
 guide.append(el('p','案內人：矮人兵士聚集在這裡尋找雇主。集合兵士發動叛亂，或保護領主，取決於雇主。'));parent.append(guide);
 const t=el('table','','warehouse-table');
 for(const [label,value] of [['爵位經驗',q.dignity+'pt'],['雇用最大數',q.maximum+'人'],['雇用費用','@'+q.unitPrice+' G'],['雇用數',q.count+'人'],['狀態',q.riot?'叛亂':'待機']]){
  const tr=el('tr');tr.append(el('th',label),el('td',value));t.append(tr);
 }
 parent.append(t);
 const button=label=>{const b=el('button',label);b.type='button';b.disabled=true;return b;};
 const reasons={'dignity-capacity':'雇用兵士需要提升爵位。',funds:'資金不足。',time:'時間不足。','no-army':'沒有兵士。'};
 function personnel(title,available,reason,options,seconds,label){
  const section=el('section','','postal-letter');section.append(el('h3',title));
  if(!available)section.append(el('p',reasons[reason]));
  else{
   const select=el('select');select.name='cnt1';select.disabled=true;
   for(const n of [0,...options]){const op=el('option',n?String(n):'');op.value=String(n);select.append(op);}
   const input=el('input');input.name='cnt2';input.type='text';input.size=7;input.disabled=true;
   section.append(select,el('span','人，或'),input,el('span','人'),button(label),el('p','消耗時間：'+seconds/60+'分鐘'));
  }
  parent.append(section);
 }
 personnel('兵士雇用',q.canHire,q.hireReason,q.hireOptions,q.hireTimeSeconds,'雇用');
 if(q.count>0)personnel('兵士解雇',q.canFire,q.fireReason,q.fireOptions,q.fireTimeSeconds,'解雇');
 if(!c){parent.append(el('p','武裝蜂起／加勢／護衛協力的來源資格尚未接線。'));return;}
 function conflict(title,label,seconds,command){
  const section=el('section','','postal-letter');section.append(el('h3',title));
  if(command){const input=el('input');input.name='cmd';input.type='text';input.size=10;input.disabled=true;section.append(input,el('span','（輸入 rebel）'));}
  section.append(button(label),el('p','消耗時間：'+seconds/60+'分鐘'));parent.append(section);
 }
 if(c.canStart)conflict('武裝蜂起','開始',1800,true);
 if(c.canJoin)conflict('叛亂加勢','呼應',1200,true);
 if(c.canDispatch)conflict('護衛協力','派遣',1200,false);
}
function syncSourceArmy(s){
 const model=sourceArmyModel(s?.armyView);
 $('army-tab').disabled=!model;
 text('army-status',model?'原版傭兵資料；全部操作尚待正式介面。':'尚未取得原版伺服器傭兵資料。');
 renderSourceArmy($('army-view'),model);
}
// B inc-gd-command: source-ordered, read-only form preview; no authority or CGI action.
function sourceGuildCommandsModel(q){
 const keys=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
 const integer=Number.isSafeInteger;
 const reasons={'資金の余裕がありません':'資金不足','肩書きがつかないと実行できません':'請輸入頭銜','時間が足りません':'所需時間不足','相手がいません':'沒有對象','増強の必要がありません':'沒有提高的必要性'};
 if(!keys(q,'break,committable,force,fund')||q.committable!==false)return null;
 const f=q.fund,b=q.break,a=q.force;
 if(!keys(f,'options,reason')||!Array.isArray(f.options)||
   (f.reason!==null?(f.reason!=='資金の余裕がありません'||f.options.length!==0):
     (f.options.length<2||f.options.length>6||f.options.some((o,i)=>!keys(o,'label,value')||!integer(o.value)||
       (i===0?(o.value!==0||o.label!==''):(o.value<=f.options[i-1].value||
       ![String(o.value),String(o.value)+'(最大額)'].includes(o.label)))))))return null;
 const blocked=['肩書きがつかないと実行できません','時間が足りません'];
 if(!keys(b,'reason,targets,timeSeconds')||!Array.isArray(b.targets)||
   (b.reason!==null?(![...blocked,'相手がいません'].includes(b.reason)||b.timeSeconds!==null||b.targets.length!==0):
     (b.timeSeconds!==10800||b.targets.length<2||new Set(b.targets.map(t=>t?.value)).size!==b.targets.length||
     b.targets.some((t,i)=>!keys(t,'label,value')||typeof t.label!=='string'||(i===0?t.value!==''||t.label!=='':typeof t.value!=='string'||!/^[a-z][a-z0-9_]*$/.test(t.value))))))return null;
 if(a!==null&&(!keys(a,'reason,timeSeconds,treasuryDivisor')||
   (a.reason!==null?(![...blocked,'増強の必要がありません'].includes(a.reason)||a.timeSeconds!==null||a.treasuryDivisor!==null):
     a.timeSeconds!==10800||a.treasuryDivisor!==4)))return null;
 return {fund:{reason:f.reason===null?null:reasons[f.reason],options:f.options.map(o=>({value:o.value,label:o.label.replace('(最大額)','(最大值)')}))},
  break:{reason:b.reason===null?null:reasons[b.reason],targets:b.targets.map(t=>({value:t.value,label:t.label})),timeSeconds:b.timeSeconds},
  force:a===null?null:{reason:a.reason===null?null:reasons[a.reason],timeSeconds:a.timeSeconds,treasuryDivisor:a.treasuryDivisor}};
}
function renderSourceGuildCommands(parent,v,guildName){
 const el=(tag,value='')=>{const n=document.createElement(tag);n.textContent=value;return n;};
 const section=(title,reason)=>{const s=el('div');s.className='postal-letter';s.append(el('h4','●'+title));if(reason!==null)s.append(el('p',reason));parent.append(s);return s;};
 const select=(rows,label)=>{const s=el('select');s.disabled=true;s.setAttribute('aria-label',label);for(const row of rows){const o=el('option',row.label);o.value=String(row.value);s.append(o);}return s;};
 const button=label=>{const n=el('button',label);n.type='button';n.disabled=true;return n;};
 const time=seconds=>el('span','（消耗時間：'+seconds+' 秒）');
 const fund=section('商會捐款',v.fund.reason);
 if(v.fund.reason===null){const input=el('input');input.disabled=true;input.size=7;input.setAttribute('aria-label','自訂捐款金額');
  fund.append(select(v.fund.options,'捐款金額'),el('span',' 或 '),input,button('捐款'));}
 const br=section('商會對抗戰',v.break.reason);
 if(v.break.reason===null)br.append(select(v.break.targets,'對抗戰目標'),el('span','為目標'),button('攻擊'),time(v.break.timeSeconds));
 if(v.force!==null){const a=section('加強軍備',v.force.reason);if(v.force.reason===null)a.append(el('span','將'+guildName+'的攻擊力'),button('強化'),el('span','（消耗4分之1商會資金）'),time(v.force.timeSeconds));}
 parent.append(el('p','來源指令表單；尚未開放正式提交。'));
}

// B's public guild hall projection; never publish repair intentions or authorize actions.
function sourceGuildModel(v){
 const q=v?.hall, int=Number.isSafeInteger,nat=n=>int(n)&&n>=0,str=x=>typeof x==='string',
  code=x=>str(x)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x),bool=x=>typeof x==='boolean';
 if(v?.detail!==undefined||v?.board!==undefined||!q||q.committable!==false||!['list','headquarters','forming'].includes(q.mode)||
  q.commandsVisible!==(q.mode==='headquarters')||!Array.isArray(q.menu)||!Array.isArray(q.rows))return null;
 const query={gd:[''], 'gd-m':['','&mode=submit'],'gd-f':[''],'gd-bbs':[''],'gd-i':['&cmd=info'],'gd-e':['&mode=submit','&mode=leave']};
 if(q.menu.length===0||q.menu[0]?.route!=='gd'||q.menu.some(m=>!m||!str(m.label)||!str(m.route)||
  !Object.hasOwn(query,m.route)||!query[m.route].includes(m.query)))return null;
 const menu=q.menu.map(m=>({route:m.route,label:m.label,query:m.query}));
 if(q.mode==='forming'){
  if(!str(q.actorShopName)||q.guildName!==null||q.battleSeconds!==null||q.pageInfo!==null||q.rows.length)return null;
  return {mode:q.mode,menu,actorShopName:q.actorShopName,guildName:null,battleSeconds:null,pageInfo:null,rows:[],commandsVisible:false};
 }
 if(q.actorShopName!==null||(q.mode==='headquarters'?!str(q.guildName):q.guildName!==null)||
  !(q.battleSeconds===null||int(q.battleSeconds))||!Array.isArray(q.pageInfo)||q.pageInfo.length!==6||
  !q.pageInfo.every(int))return null;
 const [page,start,end,next,prev,max]=q.pageInfo;
 if(!nat(page)||!nat(start)||end<start-1||!nat(max)||page>max||
  next!==(page<max?page+1:0)||prev!==(page>0?page-1:-1)||q.rows.length>Math.max(0,end-start+1))return null;
 const seen=new Set(),rows=[];
 for(let i=0;i<q.rows.length;i++){
  const r=q.rows[i];
  if(!r||r.rank!==start+i+1||!code(r.code)||seen.has(r.code)||!str(r.name)||!bool(r.dominion)||
   !int(r.money)||r.deficit!==(r.money<0)||!int(r.attackWidth)||r.attackWidth>100||
   !int(r.defenseWidth)||r.defenseWidth>100||!int(r.income)||!int(r.outgo)||
   !Number.isFinite(r.dealPercent)||!Number.isFinite(r.feePercent)||!str(r.member)||!nat(r.memberCount)||
   !bool(r.homepage)||!str(r.comment))return null;
  seen.add(r.code);
  const {rank,code:group,name,dominion,money,deficit,attackWidth,defenseWidth,income,outgo,dealPercent,feePercent,member,memberCount,homepage,comment}=r;
  rows.push({rank,code:group,name,dominion,money,deficit,attackWidth,defenseWidth,income,outgo,dealPercent,feePercent,member,memberCount,homepage,comment});
 }
 return {mode:q.mode,menu,actorShopName:null,guildName:q.guildName,battleSeconds:q.battleSeconds,pageInfo:[...q.pageInfo],rows,commandsVisible:q.commandsVisible,commands:q.mode==='headquarters'?sourceGuildCommandsModel(v.commands):null};
}
function renderSourceGuild(parent,v){
 parent.replaceChildren();if(!v)return;
 const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
 const btn=label=>{const n=el('button',label);n.type='button';n.disabled=true;return n;};
 const menu=el('div','','postal-letter');for(const m of v.menu)menu.append(btn(m.label));parent.append(menu);
 const guide=el('div','','postal-letter');mountSourceRaster(guide,'image/kao/kaoguild.png',{alt:''});
 if(v.mode==='forming'){
  guide.append(el('p','公會接待處：'+v.actorShopName+'的公會目前正在成立中。'),el('p','成立後立即捐贈可能尚無效果。'));parent.append(guide);return;
 }
 guide.append(el('p',v.mode==='headquarters'?'公會接待處：'+v.guildName+'本部。':'公會接待處：目前的公會一覽。'));parent.append(guide);
 if(v.battleSeconds!==null)parent.append(el('p','公會對抗戰結束剩餘時間（來源秒數）：'+v.battleSeconds));
 const [page,,,next,prev,max]=v.pageInfo;
 function pages(){
  if(max===0)return;
  const p=el('div','','postal-letter');p.append(btn('≪'),btn('＜'),el('span',(page+1)+' / '+(max+1)),btn('＞'),btn('≫'));parent.append(p);
 }
 function bar(cell,icon,width,label){
  const p=el('div');mountSourceRaster(p,icon,{alt:label});
  // Keep the source value, but never turn negative or oversized widths into CSS.
  if(width>0){const img=mountSourceRaster(p,'image/b.gif',{alt:''});if(img){img.width=width;img.height=12;}}
  if(width!==100){const w=100-width;if(Number.isSafeInteger(w)&&w>0&&w<=100){const img=mountSourceRaster(p,'image/t.gif',{alt:''});if(img){img.width=w;img.height=12;}}}
  p.append(el('span',label+' '+width));cell.append(p);
 }
 pages();
 const t=el('table','','warehouse-table'),head=el('tr');
 for(const label of ['名次','公會／資金','攻擊／防禦','收入／支出','折扣增率／會費率','會員／評語'])head.append(el('th',label));t.append(head);
 for(const r of v.rows){
  const tr=el('tr'),name=el('td'),stats=el('td'),members=el('td');
  name.append(btn(r.name));if(r.dominion)mountSourceRaster(name,'image/guildprize.png',{alt:'支配公會'});
  name.append(el('p','資金 '+r.money+' G'+(r.deficit?'（赤字）':'')));
  bar(stats,'image/guild-a.png',r.attackWidth,'攻擊');bar(stats,'image/guild-b.png',r.defenseWidth,'防禦');
  members.append(el('p',r.member+' '+r.memberCount+'名'));if(r.homepage)members.append(btn('[HP]'));members.append(el('p',r.comment));
  tr.append(el('td','No.'+r.rank),name,stats,el('td',r.income+' G / '+r.outgo+' G'),el('td',r.dealPercent+'% / '+r.feePercent+'%'),members);t.append(tr);
 }
 parent.append(t);pages();
 if(v.commandsVisible){if(v.commands)renderSourceGuildCommands(parent,v.commands,v.guildName);else parent.append(el('p','公會指令尚待正式來源表單與權限介面。'));}
}
// B gd-o: street ranks and source page links, not a new guild ranking.
function sourceGuildDetailModel(v){
 const q=v?.detail,nat=x=>Number.isSafeInteger(x)&&x>=0,id=x=>nat(x)&&x>0,str=x=>typeof x==='string',
  code=x=>str(x)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x);
 if(v?.hall!==undefined||v?.board!==undefined||!q||q.committable!==false||!code(q.guild)||
    ![q.name,q.representative,q.appeal,q.needed].every(str)||!q.leader||
    !str(q.leader.name)||!str(q.leader.townName)||!code(q.leader.street)||
    !(q.homepage===null||(q.homepage?.route==='jump'&&q.homepage.guild===q.guild&&Object.keys(q.homepage).length===2))||
    !Array.isArray(q.pageInfo)||q.pageInfo.length!==6||!q.pageInfo.every(Number.isSafeInteger)||
    !Array.isArray(q.pageLinks)||!Array.isArray(q.rows))return null;
 const [page,start,end,next,prev,max]=q.pageInfo;
 if(!nat(page)||start!==page*10||end<start-1||end>start+9||!nat(max)||page>max||
    next!==(page<max?page+1:0)||prev!==(page>0?page-1:-1)||q.rows.length!==Math.max(0,end-start+1))return null;
 if(max===0?q.pageLinks.length!==0:q.pageLinks.length<5)return null;
 const links=q.pageLinks.map(l=>l&&str(l.label)&&Number.isSafeInteger(l.page)&&typeof l.disabled==='boolean'&&
   l.route==='gd-o'&&l.guild===q.guild&&(l.disabled?l.page>=-1&&l.page<=max:l.page>=0&&l.page<=max)?
   {label:l.label,page:l.page,disabled:l.disabled}:null);
 if(links.some(l=>!l))return null;
 const seen=new Set(),rows=[];
 for(const r of q.rows){
  if(!r||!id(r.rank)||r.rank<=(rows.at(-1)?.rank??0)||!(r.rankDelta===null||Number.isSafeInteger(r.rankDelta))||
     !str(r.rankLabel)||!Number.isFinite(r.point)||!id(r.shopId)||seen.has(r.shopId)||r.guild!==q.guild||
     ![r.ownerName,r.icon,r.title,r.shopName,r.foundedLabel,r.comment].every(str)||
     ![r.job,r.rankingCount,r.dignity].every(nat)||!(r.itemType===null||r.itemType===-1||nat(r.itemType))||
     !Array.isArray(r.shelves)||r.shelves.some(n=>!nat(n)||n>79)||
     !(r.shopLink===null||(r.shopLink?.route==='shop-b'&&r.shopLink.shopId===r.shopId&&Object.keys(r.shopLink).length===2)))return null;
  seen.add(r.shopId);
  const {rank,rankDelta,rankLabel,point,ownerName,icon,job,title,shopId,shopName,rankingCount,dignity,itemType,shelves,foundedLabel,comment}=r;
  rows.push({rank,rankDelta,rankLabel,point,ownerName,icon,job,title,shopId,shopName,rankingCount,dignity,itemType,shelves:[...shelves],foundedLabel,comment,hasShopLink:r.shopLink!==null});
 }
 return {guild:q.guild,name:q.name,homepage:q.homepage!==null,leader:{name:q.leader.name,townName:q.leader.townName},
  representative:q.representative,appeal:q.appeal,needed:q.needed,pageInfo:[...q.pageInfo],links,rows};
}
function renderSourceGuildDetail(parent,v,catalog=[]){
 parent.replaceChildren();if(!v)return;
 const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
 const btn=label=>{const n=el('button',label);n.type='button';n.disabled=true;return n;};
 const info=el('table','','warehouse-table'),name=el('span',v.name);
 if(v.homepage)name.append(btn('[HP]'));
 for(const [label,value] of [['正式名稱',name],['團長',v.leader.name+'（'+v.leader.townName+'）'],['街道軍師',v.representative],['活動介紹',v.appeal],['入團條件',v.needed]]){
  const tr=el('tr'),td=el('td');if(typeof value==='string')td.textContent=value;else td.append(value);
  tr.append(el('th',label),td);info.append(tr);
 }
 parent.append(info);
 const pages=()=>{if(v.links.length){const p=el('nav','','postal-letter');for(const l of v.links)p.append(btn(l.label));parent.append(p);}};
 pages();const t=el('table','','warehouse-table'),h=el('tr');
 for(const label of ['名次／點數','店長','職業（來源編號）','稱號／店名','商品／創業／評語'])h.append(el('th',label));t.append(h);
 for(const r of v.rows){
  const tr=el('tr'),owner=el('td'),shop=el('td'),wares=el('td');
  if(/^(?:[1-9]|1[0-9]|2[0-5])$/.test(r.icon))mountSourceRaster(owner,'image/kao/kao'+r.icon+'.png',{alt:''});
  owner.append(el('span',r.ownerName));
  if(r.title)shop.append(el('p',r.title));
  shop.append(r.hasShopLink?btn(r.shopName):el('span',r.shopName));
  shop.append(el('p','優勝 '+r.rankingCount+' 次；爵位經驗 '+r.dignity+'pt'));
  if(Number.isSafeInteger(r.itemType)&&r.itemType>=1&&r.itemType<=10)mountSourceRaster(wares,'image/item-type'+r.itemType+'.png',{alt:''});
  for(const id of r.shelves.filter(Boolean)){
   const item=catalog.find(c=>c?.itemId===id&&typeof c.name==='string');
   wares.append(el('span',item?.name??'#'+id));
  }
  wares.append(el('p','【'+r.foundedLabel+'】'+r.comment));
  tr.append(el('td','No.'+r.rank+r.rankLabel+'／'+r.point),owner,el('td',String(r.job)),shop,wares);t.append(tr);
 }
 parent.append(t);pages();
}
function syncSourceGuild(s){
 const model=sourceGuildModel(s?.guildView),detail=sourceGuildDetailModel(s?.guildView),board=sourceGuildBoardModel(s?.guildView);
 $('guild-tab').disabled=!model&&!detail&&!board;
 text('guild-status',model||detail||board?'原版公會資料；頁面切換及操作尚待正式介面。':'尚未取得原版伺服器公會資料。');
 if(board)renderSourceExchange($('guild-view'),board);
 else if(detail)renderSourceGuildDetail($('guild-view'),detail,Array.isArray(s?.itemCatalog)?s.itemCatalog:[]);
 else renderSourceGuild($('guild-view'),model);
}
// B public slime-l and rd: no source HTML execution or request dispatch.
const arenaColumns=Object.freeze({
 dra:['名稱','年齡','性別','速度','勝負','瞬發','力量','體調','體重','距離適性','總獎金','成績'],
 pr:['名稱','年齡','性別','速度','勝負','瞬發','力量','健康','柔軟','距離適性','現役獎金','現役成績'],
 rc:['名稱','所屬','創立','平均獎金','總獎金','成績'],
 st:['名稱','方針','調教','體調','體重','賽道','併龍','坡道','泥地','溫泉','繫養','成績'],
 jk:['姓名','年資','逃先','差追','成績','特殊能力','出走'],
 rd:['名稱','年齡','性別','速度','勝負','瞬發','力量','體調','體重','距離適性'],
 status:['枠番','姓名','年齡','性別','讓賽','牧場','龍舍','騎手','總獎金','腳質','人氣','通過時間'],
 sche:['名稱','等級','讓賽','場地種類','坡道','距離','第一名獎金','第二名獎金','第三名獎金','定員']
});
const arenaTitles=Object.freeze({dra:'競賽龍一覽',pr:'退役龍一覽',rc:'牧場一覽',st:'龍舍一覽',jk:'騎手一覽',rd:'出走龍詳細',status:'賽況',sche:'賽程'});
function sourceArenaModel(v){
 const q=v?.public,str=x=>typeof x==='string',nat=x=>Number.isSafeInteger(x)&&x>=0;
 if(!q||q.committable!==false||typeof q.mode!=='string'||!Object.hasOwn(arenaColumns,q.mode))return null;
 const rows=(a,len,images=false)=>Array.isArray(a)&&a.every(r=>r&&Array.isArray(r.cells)&&r.cells.length===len&&r.cells.every(str)&&
  (images?str(r.imageKey)&&/^dragon[1-4][1-5]$/.test(r.imageKey):r.imageKey===null))?
  a.map(r=>({cells:[...r.cells],imageKey:r.imageKey})):null;
 if(q.mode==='sche'){
  const clockRows=rows(q.clockRows,2);
  if(!clockRows||![0,3].includes(clockRows.length)||!Array.isArray(q.raceGroups)||q.raceGroups.length!==2)return null;
  const groups=q.raceGroups.map(g=>g&&str(g.term)&&Array.isArray(g.rows)&&g.rows.length===12?{term:g.term,rows:rows(g.rows,10)}:null);
  if(groups.some(g=>!g||!g.rows))return null;
  return {mode:q.mode,clockRows,raceGroups:groups};
 }
 const rs=rows(q.rows,arenaColumns[q.mode].length,['dra','pr','rd','status'].includes(q.mode));
 if(!rs)return null;
 if(q.mode==='rd')return {mode:q.mode,rows:rs};
 if(q.mode==='status'){
  const r=q.race,d=q.detail;
  if(![q.term,q.statusLabel,q.nextTimeLabel,q.nextLabel].every(str)||!['running','scheduled','registration'].includes(q.phase)||
   !r||![r.name,r.rank,r.field,r.handicapLabel,r.prizeLabel].every(str)||!nat(r.distance)||!nat(r.capacity)||
   !str(q.weatherImageKey)||!/^dragonw[12]$/.test(q.weatherImageKey)||
   !d||d.route!=='slime-l'||d.mode!=='rd'||![0,1].includes(d.rcode)||d.target!=='_blank'||d.width!==760||d.height!==580||
   !(q.sourceCommentary===null||str(q.sourceCommentary)))return null;
  return {mode:q.mode,term:q.term,phase:q.phase,statusLabel:q.statusLabel,nextLabel:q.nextLabel,
   race:{name:r.name,rank:r.rank,field:r.field,distance:r.distance,capacity:r.capacity,handicapLabel:r.handicapLabel,prizeLabel:r.prizeLabel},
   weatherImageKey:q.weatherImageKey,rows:rs,sourceCommentary:q.sourceCommentary};
 }
 if(q.pageParam!=='pg'||!Array.isArray(q.pageInfo)||q.pageInfo.length!==6||!q.pageInfo.every(Number.isSafeInteger))return null;
 const [page,start,end,next,prev,max]=q.pageInfo;
 if(!nat(page)||!nat(start)||end<start-1||!nat(max)||page>max||next!==(page<max?page+1:0)||prev!==(page>0?page-1:-1)||
    rs.length>Math.max(0,end-start+1)||q.pageControlCopies!==(max?(['dra','pr'].includes(q.mode)?1:2):0))return null;
 return {mode:q.mode,rows:rs,pageInfo:[...q.pageInfo],pageControlCopies:q.pageControlCopies};
}
function renderSourceArena(parent,v){
 parent.replaceChildren();if(!v)return;
 const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
 const btn=label=>{const n=el('button',label);n.type='button';n.disabled=true;return n;};
 parent.append(el('h3','龍賽：'+arenaTitles[v.mode]));
 const table=(headers,rows,iconColumn=0)=>{
  const t=el('table','','warehouse-table');
  if(headers.length){const h=el('tr');for(const label of headers)h.append(el('th',label));t.append(h);}
  for(const r of rows){
   const tr=el('tr');
   for(const [i,value] of r.cells.entries()){
    const td=el('td');if(i===iconColumn&&r.imageKey)mountSourceRaster(td,'image/'+r.imageKey+'.png',{alt:''});
    td.append(el('span',value));tr.append(td);
   }
   t.append(tr);
  }
  parent.append(t);
 };
 if(v.mode==='sche'){
  table([],v.clockRows);
  for(const g of v.raceGroups){parent.append(el('h4',g.term+'開催日程'));table(arenaColumns.sche,g.rows);}
  return;
 }
 if(v.mode==='status'){
  const r=v.race,guide=el('div','','postal-letter');mountSourceRaster(guide,'image/kao/kaoslime2.png',{alt:''});
  guide.append(el('p',v.term),el('p',v.statusLabel),el('p',v.nextLabel));parent.append(guide);
  const meta=el('div','','postal-letter');meta.append(el('p',r.name+'（'+r.rank+'） '+r.field+r.distance+'km'));
  mountSourceRaster(meta,'image/'+v.weatherImageKey+'.png',{alt:''});
  meta.append(el('p','定員 '+r.capacity+'　讓賽 '+r.handicapLabel));
  mountSourceRaster(meta,'image/guildprize.png',{alt:''});meta.append(el('p','獎金 '+r.prizeLabel),btn('出走龍詳細'));parent.append(meta);
  table(arenaColumns.status,v.rows,1);
  if(v.sourceCommentary!==null){const p=el('div','','postal-letter');mountSourceRaster(p,'image/kao/kaoslime6.png',{alt:''});
   p.append(el('h4','實況轉播'),el('pre',v.sourceCommentary));parent.append(p);}
  return;
 }
 const page=()=>{const [p,,,,,max]=v.pageInfo;if(max){const nav=el('nav','','postal-letter');
  nav.append(btn('≪'),btn('＜'),el('span',(p+1)+' / '+(max+1)),btn('＞'),btn('≫'));parent.append(nav);}};
 if(v.pageControlCopies)page();
 table(arenaColumns[v.mode],v.rows);
 if(v.pageControlCopies===2)page();
}
function syncSourceArena(s){
 const model=sourceArenaModel(s?.arenaView);
 $('arena-tab').disabled=!model;
 text('arena-status',model?'原版競技場公開資料；切換、育成及交易待正式介面。':'尚未取得原版伺服器競技場資料。');
 renderSourceArena($('arena-view'),model);
}
// B treebbs/gd-bbs/wis source views. Only source text and reviewed visible
// fields are rendered; hidden fields and game submit routes are never mounted.
function sourceExchangeForm(f,kind){
 const str=x=>typeof x==='string',nat=x=>Number.isSafeInteger(x)&&x>=0;
 const route={street:'treebbs',guild:'gd-bbs',wis:'wis'}[kind];
 if(!f||f.action!=='action.cgi'||f.route!==route||!Array.isArray(f.fields))return null;
 const visible=f.fields.filter(x=>x?.type!=='hidden');
 if(f.fields.some(x=>!x||typeof x.type!=='string'||(x.type==='hidden'&&(!str(x.name)||!str(x.value)))))return null;
 const txt=(x,n,size)=>x?.type==='text'&&x.name===n&&x.size===size&&(x.value===null||str(x.value));
 const submit=x=>x?.type==='submit'&&x.name===null&&str(x.value);
 const options=x=>x?.type==='select'&&Array.isArray(x.options)&&x.options.every(o=>o&&Number.isSafeInteger(o.value)&&str(o.label));
 if(kind==='street'){
  if(visible.length===1&&submit(visible[0])&&['前ページ','次ページ'].includes(visible[0].value))return {fields:visible.map(x=>({type:x.type,value:x.value}))};
  const [sub,msg,cat,button]=visible;
  const labels=['(選択)','連絡','質問','回答','参考','依頼','意見','感想','取引','解決','その他'];
  if(visible.length!==4||f.enctype!=='multipart/form-data'||!txt(sub,'sub',38)||
     msg?.type!=='textarea'||msg.name!=='message'||msg.rows!==10||msg.cols!==62||msg.wrap!=='soft'||!str(msg.value)||
     !options(cat)||cat.name!=='smail'||cat.options.length!==labels.length||
     cat.options.some((o,i)=>o.value!==i||o.label!==labels[i])||!submit(button)||button.value!==' 記事を投稿する ')return null;
 }else if(kind==='guild'){
  if(visible.length!==2||!txt(visible[0],'msg',50)||!submit(visible[1])||visible[1].value!=='書込'||f.maxCharacters!==180)return null;
 }else{
  const [to,msg,button]=visible;
  if(visible.length!==3||!options(to)||to.name!=='to'||to.options.length<2||to.options[0].value!==-1||
     to.options.slice(1).some(o=>!nat(o.value)||o.value===0)||new Set(to.options.map(o=>o.value)).size!==to.options.length||
     !txt(msg,'msg',60)||!submit(button)||button.value!=='送信'||f.maxCharacters!==72)return null;
 }
 return {fields:visible.map(x=>({type:x.type,name:x.name,value:x.value,size:x.size,
   ...(x.type==='textarea'?{rows:x.rows,cols:x.cols,wrap:x.wrap}:{}),
   ...(x.type==='select'?{options:x.options.map(o=>({value:o.value,label:o.label}))}:{})})),maxCharacters:f.maxCharacters??null};
}
function sourceStreetBoardModel(q){
 const nat=n=>Number.isSafeInteger(n)&&n>=0,id=n=>nat(n)&&n>0,str=x=>typeof x==='string';
 if(!q||q.committable!==false||!['list','msgview','allread','formview'].includes(q.mode)||!nat(q.page)||
    !(q.reason===null||str(q.reason))||!Array.isArray(q.rows)||!Array.isArray(q.articles)||!Array.isArray(q.forms))return null;
 function row(r,article=false){
  if(!r||!id(r.no)||!id(r.rootNo)||!(r.parentNo===null||nat(r.parentNo))||!nat(r.depth)||!nat(r.category)||
    ![r.subject,r.name,r.town,r.timeLabel,r.categoryLabel].every(str)||typeof r.new!=='boolean'||typeof r.admin!=='boolean')return null;
  const out={no:r.no,rootNo:r.rootNo,parentNo:r.parentNo,depth:r.depth,subject:r.subject,name:r.name,town:r.town,timeLabel:r.timeLabel,
   categoryLabel:r.categoryLabel,new:r.new,admin:r.admin,selected:r.selected===true,threadLink:r.threadLink?.route==='treebbs'&&r.threadLink.mode==='allread'&&r.threadLink.no===r.no};
  if(article){
   if(!Array.isArray(r.body)||r.body.some(t=>!t||!(t.type==='break'||t.type==='text'&&str(t.text)||t.type==='link'&&str(t.text)&&str(t.url)&&t.text===t.url&&/^https?:\/\//.test(t.url))))return null;
   out.body=r.body.map(t=>t.type==='break'?{type:'break'}:t.type==='text'?{type:'text',text:t.text}:{type:'link',text:t.text,url:t.url});
  }
  return out;
 }
 const rows=q.rows.map(r=>row(r)),articles=q.articles.map(r=>row(r,true)),forms=q.forms.map(f=>sourceExchangeForm(f,'street'));
 if([...rows,...articles,...forms].some(r=>!r))return null;
 if(q.mode==='list'&&(!nat(q.topicCount)||!Array.isArray(q.pages)||
    q.pages.some((p,i)=>!p||p.label!==i+1||p.page!==i*10||p.selected!==(p.page===q.page)||p.link?.route!=='treebbs'||p.link.page!==p.page)))return null;
 if(q.mode==='list'&&articles.length||q.mode==='formview'&&(rows.length||articles.length)||q.mode==='allread'&&forms.length)return null;
 return {kind:'street',mode:q.mode,page:q.page,reason:q.reason,rows,articles,forms,
  pages:q.mode==='list'?q.pages.map(p=>({label:String(p.label),selected:p.selected})):[]};
}
function sourceGuildBoardModel(v){
 const q=v?.board,nat=n=>Number.isSafeInteger(n)&&n>=0,str=x=>typeof x==='string';
 if(v?.hall!==undefined||v?.detail!==undefined||!q||q.committable!==false||!(q.reason===null||str(q.reason))||
    !Array.isArray(q.rows)||!Array.isArray(q.forms)||!Array.isArray(q.pages))return null;
 if(q.reason!==null)return q.rows.length||q.forms.length||q.pages.length?null:{kind:'guild',reason:q.reason,rows:[],forms:[],pages:[]};
 if(!nat(q.page)||!str(q.guild)||!str(q.guildName)||!(q.error===null||str(q.error))||q.rows.length>10||
    q.rows.some(r=>!r||!nat(r.no)||!nat(r.icon)||![r.town,r.shopname,r.name,r.timeLabel,r.message].every(str))||
    q.forms.length!==1||q.pages.some(p=>!p||!str(p.label)||!nat(p.page)||typeof p.disabled!=='boolean'||
     (p.disabled?p.link!==null:p.link?.route!=='gd-bbs'||p.link.lpg!==p.page)))return null;
 const form=sourceExchangeForm(q.forms[0],'guild');if(!form)return null;
 return {kind:'guild',reason:null,guildName:q.guildName,error:q.error,
  rows:q.rows.map(({no,icon,town,shopname,name,timeLabel,message})=>({no,icon,town,shopname,name,timeLabel,message})),
  forms:[form],pages:q.pages.map(p=>({label:p.label,selected:p.disabled}))};
}
function sourceWisModel(q){
 if(!q||q.committable!==false||!Array.isArray(q.messages)||q.messages.some(m=>typeof m!=='string')||
    !Array.isArray(q.forms)||q.forms.length!==1)return null;
 const form=sourceExchangeForm(q.forms[0],'wis');return form?{kind:'wis',messages:[...q.messages],forms:[form]}:null;
}
function renderSourceExchange(parent,v){
 parent.replaceChildren();if(!v)return;
 const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;n.className=cls;return n;};
 const btn=label=>{const n=el('button',label);n.type='button';n.disabled=true;return n;};
 if(v.reason!==undefined&&v.reason!==null){parent.append(el('p',v.reason));return;}
 const pages=()=>{if(v.pages?.length){const nav=el('nav','','postal-letter');
  for(const p of v.pages)nav.append(p.selected?el('strong',v.kind==='street'?'['+p.label+']':p.label):btn(p.label));parent.append(nav);}};
 const renderForm=f=>{
  const section=el('section','','postal-letter');
  for(const field of f.fields){
   if(field.type==='submit'){section.append(btn(field.value));continue;}
   const label=el('label',({sub:'標題',message:'內容',smail:'分類',msg:'訊息',to:'對象'})[field.name]??field.name,'postal-field');
   const input=el(field.type==='select'?'select':field.type==='textarea'?'textarea':'input');input.disabled=true;input.name=field.name;
   if(field.type==='select')for(const o of field.options){const opt=el('option',o.label);opt.value=String(o.value);input.append(opt);}
   else{input.value=field.value??'';if(field.type==='textarea'){input.rows=field.rows;input.cols=field.cols;input.wrap=field.wrap;}else{input.type='text';input.size=field.size;}}
   label.append(input);section.append(label);
  }
  if(f.maxCharacters!==null&&f.maxCharacters!==undefined)section.append(el('p','來源字數上限：'+f.maxCharacters));
  parent.append(section);
 };
 const article=r=>{
  const a=el('article','','postal-letter');a.id='source-board-article-'+r.no;
  a.append(el('h4','■ '+r.subject),el('p','發言者：'+r.name+'（'+r.town+'）'),el('p','發言日：'+r.timeLabel));
  const body=el('blockquote');
  for(const t of r.body){
   if(t.type==='break'){body.append(el('br'));continue;}
   // Only source HTTP(S) tokens with a simple host and no credentials can open.
   if(t.type==='link'&&/^https?:\/\/[A-Za-z0-9.-]+(?::[0-9]{1,5})?(?:[/?#][\w.~\-\/?&=;#:%+@]*)?$/.test(t.url)){
    const link=el('a',t.text);link.href=t.url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';body.append(link);
   }else body.append(el('span',t.text));
  }
  a.append(body);parent.append(a);
 };
 const related=()=>{
  if(!v.rows.length)return;
  const list=el('div','','postal-letter');list.append(el('h4',v.mode==='allread'?'▼ 全部回覆':'▼ 相關發言'));
  for(const r of v.rows){
   const line=el('p');line.append(el('span','　'.repeat(Math.min(r.depth,50))));
   if(v.mode==='allread'&&v.articles.some(a=>a.no===r.no)){
    const anchor=el('a',r.subject);anchor.href='#source-board-article-'+r.no;line.append(anchor);
   }else{if(r.threadLink)line.append(btn('◆'));line.append(btn(r.subject));}
   line.append(el('span',' - '+r.name+' '),el(r.selected?'strong':'span','No.'+r.no));list.append(line);
  }
  parent.append(list);
 };
 if(v.kind==='street'){
  const nav=el('nav','','postal-letter');nav.append(btn('留言一覽'),btn('發表文章'));parent.append(nav);
  if(v.mode==='list'){
   const table=el('table','','warehouse-table'),header=el('tr');
   for(const label of ['No.','標題','姓名','街道','日期','分類'])header.append(el('th',label));table.append(header);
   for(const r of v.rows){
    const tr=el('tr'),title=el('td');
    if(r.depth===0){if(r.threadLink)title.append(btn('◆'));}
    else title.append(el('span',(r.depth===1?'├':'│　└')+'◇'));
    title.append(btn(r.subject));if(r.new)title.append(el('span',' NEW'));
    tr.append(el(r.admin?'th':'td',String(r.no)),title,el('td',r.name),el('td',r.town),el('td',r.timeLabel),el('td',r.categoryLabel));table.append(tr);
   }
   parent.append(table);
   for(const f of v.forms)renderForm(f);
   pages();return;
  }
  if(v.mode==='allread'){related();for(const r of v.articles)article(r);return;}
  if(v.mode==='msgview'){for(const r of v.articles)article(r);related();parent.append(el('h4','回覆表單'));}
  else{
   const guide=el('div','','postal-letter');mountSourceRaster(guide,'image/kao/kaoguide.png',{alt:''});
   guide.append(el('p','標題請讓人了解內容。'),el('p','提問前請先到圖書館查閱。'));parent.append(guide);
  }
  for(const f of v.forms)renderForm(f);
 }else if(v.kind==='guild'){
  const guide=el('div','','postal-letter');mountSourceRaster(guide,'image/kao/kaoguild.png',{alt:''});
  guide.append(el('p',v.guildName+'作戰室：這裡是會員的留言。'));parent.append(guide);
  if(v.error!==null)parent.append(el('p',v.error));
  for(const f of v.forms)renderForm(f);
  pages();
  for(const r of v.rows){const a=el('article','','postal-letter');
   if(r.icon>=1&&r.icon<=25)mountSourceRaster(a,'image/kao/kao'+r.icon+'.png',{alt:''});
   a.append(el('p','No.'+r.no+' '+r.shopname+'（'+r.town+'） -'+r.timeLabel),el('p',r.message));parent.append(a);}
  pages();
 }else{
  const guide=el('div','','postal-letter');mountSourceRaster(guide,'image/kao/kaohelp.png',{alt:''});
  for(const m of v.messages.slice(0,2))guide.append(el('p',m));parent.append(guide);
  for(const f of v.forms){
   // The source usage warnings follow recipient/message fields, before Send.
   const before=f.fields.slice(0,-1),after=f.fields.slice(-1);
   renderForm({fields:before,maxCharacters:null});
   for(const m of v.messages.slice(2))parent.append(el('p',m));
   renderForm({fields:after,maxCharacters:f.maxCharacters});
  }
 }
}
function syncSourceExchange(s){
 const board=sourceStreetBoardModel(s?.streetBoardView),wis=sourceWisModel(s?.wisView);
 $('board-tab').disabled=!board;$('wis-tab').disabled=!wis;
 text('board-status',board?'原版留言板來源；發文與切換待正式介面。':'尚未取得原版留言板資料。');
 text('wis-status',wis?'原版私訊來源；送信待正式介面。':'尚未取得原版私訊資料。');
 renderSourceExchange($('board-view'),board);renderSourceExchange($('wis-view'),wis);
}
function mountSourceRaster(parent,path,{className='',alt='',onLoad=()=>{}}={}){
  const allowed=path==='logo.gif'|| /^image\/dragon(?:[1-4][1-5]|w[12])\.png$/.test(path)|| ['image/kao/kaoslime2.png','image/kao/kaoslime6.png'].includes(path)||['image/kao/kaoarmy.png','image/kao/kaoguild.png','image/guild-a.png','image/guild-b.png','image/guildprize.png'].includes(path)|| /^image\/map\/dwfsign[1-4]\.png$/.test(path)||
    path==='preview-assets/shop-c/scene/shop-c-background.png'||
    path==='preview-assets/shop-c/scene/shop-c-counter-front.png'||
    ['preview-assets/shop-c/characters/c-s0.png',
      'preview-assets/shop-c/characters/c-s11.png',
      'preview-assets/shop-c/props/mailbox.png',
      'preview-assets/shop-c/props/newspaper.png',
      'preview-assets/shop-c/props/gold.png',
      'preview-assets/shop-c/props/garbage.png'].includes(path)||
    /^image\/item-no-(?:[1-9]|[1-7][0-9])\.png$/.test(path)||
    /^image\/item-type(?:[1-9]|10)\.png$/.test(path)||['image/b.gif','image/r.gif','image/t.gif','image/kao/kaohelp.png','image/kao/kaoguide.png','image/kao/kaobal.png'].includes(path)||
    /^image\/kao\/kao(?:[1-9]|1[0-9]|2[0-5])\.png$/.test(path)||
    /^image\/job\/job(?:armor|book|cow|drug|material|peddle|tool|weapon)?\.gif$/.test(path);
  if(!allowed)return null;
  const img=document.createElement('img');
  img.className=className;
  img.alt=alt;
  img.hidden=true;
  img.addEventListener('load',()=>{img.hidden=false;onLoad();},{once:true});
  img.addEventListener('error',()=>img.remove(),{once:true});
  parent.append(img);
  img.src='/assets/'+path;
  return img;
}
// Decorative product icons use the same frozen 1..79 item IDs as the scene.
// The name always stays visible, including on a failed image request.
function prependSourceItemIcon(parent,itemId){
  if(!Number.isSafeInteger(itemId)||itemId<1||itemId>79)return null;
  const img=mountSourceRaster(parent,'image/item-no-'+itemId+'.png',{
    className:'source-item-icon',alt:''
  });
  if(img)parent.prepend(img);
  return img;
}
// The original GetTagImgKao/GetTagImgJob read committed icon/job fields.
// Never select a random portrait in the browser or trust a path from state.
function sourceOwnerArtwork(s){
  const shop=s?.shop;if(!shop)return {portrait:null,job:null};
  const icon=shop.icon,job=shop.job??'';
  return {portrait:Number.isSafeInteger(icon)&&icon>=1&&icon<=25?'image/kao/kao'+icon+'.png':null,
    job:typeof job==='string'&&['','armor','book','cow','drug','material','peddle','tool','weapon'].includes(job)?
      'image/job/job'+job+'.gif':null};
}
function renderIdentityArtwork(s){
  const art=sourceOwnerArtwork(s);
  for(const id of ['owner-portrait','balance-portrait']){
    const parent=$(id);parent.replaceChildren();
    const fallback=document.createElement('span');fallback.className='portrait-placeholder';fallback.textContent='店';
    fallback.setAttribute('aria-hidden','true');parent.append(fallback);
    if(art.portrait)mountSourceRaster(parent,art.portrait,{
      className:'source-owner-portrait',alt:'',onLoad:()=>{fallback.hidden=true;}
    });
  }
  for(const id of ['header-job-art','balance-job-art']){
    const parent=$(id);parent.replaceChildren();
    if(art.job)mountSourceRaster(parent,art.job,{className:'source-owner-job',alt:''});
  }
}
function initSourceArtwork(){
  mountSourceRaster($('staff-guide'),'image/kao/kaoguide.png',{className:'source-owner-portrait',alt:'案內人'});
  mountSourceRaster($('street-home-art'),'logo.gif',{
    className:'street-home-logo',alt:'標準街店面',
    onLoad:()=>{$('street-home-logo-fallback').hidden=true;}
  });
  let ready=0;
  const onLoad=()=>{if(++ready===2)$('shop-c-image-status').hidden=true;};
  const frame=$('shop-c-frame');
  mountSourceRaster(frame,'preview-assets/shop-c/scene/shop-c-background.png',{
    className:'shop-c-background',onLoad:()=>{
      onLoad();const stock=frame.querySelector?.('.shop-c-stock');
      stock?.classList.add('has-source-background');
    }
  });
  mountSourceRaster(frame,'preview-assets/shop-c/scene/shop-c-counter-front.png',{
    className:'shop-c-counter',onLoad
  });
}
// Fixed decorative art from all three C preview states; not a player/NPC identity.
// Mail, news and parcel controls stay disabled until D supplies their real routes.
function initSourceSceneFixtures(){
  mountSourceRaster($('shop-c-clerk'),'preview-assets/shop-c/characters/c-s0.png',{
    className:'shop-c-fixture-image',alt:''
  });
  for(const [id,path] of [
    ['shop-c-mail','preview-assets/shop-c/props/mailbox.png'],
    ['shop-c-news','preview-assets/shop-c/props/newspaper.png'],
    ['shop-c-dwarf','preview-assets/shop-c/characters/c-s11.png']
  ]){
    const button=$(id);
    mountSourceRaster(button,path,{className:'shop-c-fixture-image',alt:'',
      onLoad:()=>{button.classList.add('has-source-fixture');}});
  }
}
function sourceShelfItemTarget(s,shelf){
  const shop=s?.shop;
  if(!shop||!Number.isSafeInteger(shelf)||shelf<0||shelf>=shop.showcasecount||!Array.isArray(shop.showcase)||!Array.isArray(shop.price)||!Array.isArray(shop.item))return null;
  const itemId=shop.showcase[shelf],price=shop.price[shelf];
  if(!Number.isSafeInteger(itemId)||itemId<1||!Number.isSafeInteger(shop.item[itemId-1])||shop.item[itemId-1]<=0||
     !Number.isSafeInteger(price)||price<1)return null;
  return {itemId,shelf,price};
}
// Scene items use existing one-based ITEM IDs, never asset array position.
function sourceSceneItems(s){
  const shop=s?.shop;
  const count=shop?.showcasecount;
  if(!Number.isSafeInteger(count)||count<1||count>8||
     !Array.isArray(shop.showcase)||shop.showcase.length!==count||
     !Array.isArray(shop.item)||!Array.isArray(s.itemCatalog))return [];
  const result=[];
  for(let shelf=0;shelf<count;shelf++){
    const itemId=shop.showcase[shelf];
    if(!Number.isSafeInteger(itemId)||itemId<1||itemId>79||
       !Number.isSafeInteger(shop.item[itemId-1])||shop.item[itemId-1]<=0)continue;
    const item=s.itemCatalog.find(row=>row.itemId===itemId);
    if(!item||typeof item.name!=='string')continue;
    result.push({shelf,itemId,name:item.name,assetPath:'image/item-no-'+itemId+'.png',
      target:sourceShelfItemTarget(s,shelf)});
  }
  return result;
}
// Frozen core-inc-main.cgi DevelopImage: count only visual props, not currency,
// garbage or time mutations. The scene reads the committed shop snapshot.
function sourceSceneProps(s){
  const money=s?.shop?.money,trush=s?.shop?.trush;
  const gold=Number.isSafeInteger(money)?Math.max(0,Math.min(6,Math.trunc(money/5000000))):0;
  const bags=Number.isSafeInteger(trush)&&trush>=0?Math.min(6,Math.trunc(0.9+trush/1000000)):0;
  return {gold,bags};
}
function renderSceneProps(s){
  const {gold,bags}=sourceSceneProps(s);
  const coins=$('shop-c-gold'),garbage=$('shop-c-bags');
  coins.replaceChildren();garbage.replaceChildren();
  for(let i=0;i<gold;i++){
    mountSourceRaster(coins,'preview-assets/shop-c/props/gold.png',{className:'shop-c-gold-image'});
  }
  garbage.hidden=bags===0;
  garbage.disabled=!sweepView(s);
  garbage.title=garbage.disabled?'待伺服器清掃投影':'打掃';
  if(bags>0){
    const fallback=document.createElement('span');
    fallback.className='shop-c-bag-fallback';
    fallback.textContent='打掃';
    for(let i=0;i<bags;i++){
      mountSourceRaster(garbage,'preview-assets/shop-c/props/garbage.png',{
        className:'shop-c-bag-image',onLoad:()=>{fallback.hidden=true;}
      });
    }
    garbage.append(fallback);
  }
  text('shop-garbage',Number.isSafeInteger(s?.sweep?.garbageKg)&&s.sweep.garbageKg>=0&&
    typeof s.sweep.cleanLabel==='string'?number(s.sweep.garbageKg)+' kg（'+s.sweep.cleanLabel+'）':'—');
  text('balance-garbage',$('shop-garbage').textContent);
}
function renderShopScene(s){
  const items=sourceSceneItems(s);
  const container=$('shop-c-items');
  container.replaceChildren();
  $('shop-c-empty').hidden=items.length!==0;
  for(const item of items){
    const node=document.createElement(item.target?'button':'span');
    const fallback=document.createElement('span');
    fallback.textContent=item.name;
    node.append(fallback);
    node.dataset.assetPath=item.assetPath;
    if(item.target)node.setAttribute('aria-label',item.name);
    mountSourceRaster(node,item.assetPath,{
      className:'shop-c-item-image',alt:item.target?'':item.name,
      onLoad:()=>{fallback.hidden=true;node.classList.add('has-source-raster');}
    });
    if(item.target){
      node.type='button';node.className='text-link';
      node.dataset.sceneShelf=String(item.shelf);
      node.title='第 '+(item.shelf+1)+' 架｜'+money(item.target.price);
    }
    container.append(node);
  }
}
function openItem(itemId,shelfTarget=null){
  if(!Number.isSafeInteger(itemId)||itemId<1)return;
  selectedItemId=itemId;
  selectedUseId=null;
  itemBackTab=shelfTarget?'shop':'stock';
  text('back-to-stock',shelfTarget?'［返回店內］':'［返回倉庫］');
  selectedShelfIndex=shelfTarget?.shelf??pendingShelfIndex??0;
  pendingShelfIndex=null;
  lastPricingItemId=null;
  selectTab('item');
  // The original item link includes the actual shelf price.
  if(shelfTarget)$('shelf-price-direct').value=String(shelfTarget.price);
}
// Original inc-item-throw.cgi: count choices are presentation of owned stock,
// not an authorization or client-side execution of discard.
function sourceDiscardPresentation(item,owned){
  const flags=item?.flagRaw?.split('|')??[];
  const human=flags.includes('human'),prohibited=flags.includes('notrash');
  const stock=Number.isSafeInteger(owned)&&owned>0?owned:0;
  const verb=human?'解雇':'丟棄';
  const options=[{count:0,label:'請選擇'}];
  if(!prohibited&&stock>0){
    for(const count of [...new Set([1,10,100,1000,10000,stock])].sort((a,b)=>a-b)){
      if(count>stock)break;
      options.push({count,label:count===stock?count+'（'+(human?'全員':'全部')+'）':String(count)});
    }
  }
  return {verb,prohibited,options};
}
// D64 provides the exact source choices and authorizes server-side clipping.
function discardView(s,item){
  const owned=s?.shop&&item?s.shop.item?.[item.itemId-1]:0;
  const base=sourceDiscardPresentation(item,owned);
  const available=Boolean(item&&s?.shop&&Number.isSafeInteger(owned)&&owned>0&&!base.prohibited);
  if(!Object.hasOwn(s??{},'discardOffers'))return {...base,available,reviewed:false,owned};
  const offers=Array.isArray(s.discardOffers)?s.discardOffers:[];
  const row=offers.find(v=>v?.itemId===item?.itemId);
  if(!available||!row||row.owned!==owned||typeof row.human!=='boolean'||
     !Array.isArray(row.options)||!row.options.length||
     !row.options.every((v,i)=>Number.isSafeInteger(v?.count)&&v.count>0&&v.count<=owned&&
       (i===0||v.count>row.options[i-1].count)&&typeof v.label==='string'))
    return {...base,options:[base.options[0]],available:false,reviewed:true,owned};
  return {...base,verb:row.human?'解雇':'丟棄',options:[base.options[0],...row.options],available:true,reviewed:true,owned};
}
function discardPayload(s,item,count){
  const v=discardView(s,item);
  if(!v.available||!Number.isSafeInteger(count)||count<1||
     (!v.reviewed&&count>v.owned)||!Number.isSafeInteger(s?.world?.revision))return null;
  return {expectedRevision:s.world.revision,itemId:item.itemId,count};
}
function renderDiscardPresentation(item,shop,canDiscard,s){
  const owned=shop&&item?shop.item[item.itemId-1]:0;
  const {verb,prohibited,options,reviewed,available}=discardView(s,item);
  canDiscard=canDiscard&&available;
  const form=$('discard-form'),select=$('discard-options'),input=$('discard-count');
  form.hidden=!shop||!item||prohibited;
  $('discard-title').hidden=!shop||!item||prohibited;
  $('discard-note').hidden=!shop||!item;
  text('discard-title',verb==='解雇'?verb:verb+'商品');
  text('discard-choice-caption',verb+'數量');
  text('discard-submit',verb);
  $('discard-submit').disabled=!canDiscard;
  const sameItem=lastDiscardItemId===item?.itemId,oldChoice=select.value;
  select.replaceChildren();
  for(const choice of options){
    const option=document.createElement('option');
    option.value=String(choice.count);option.textContent=choice.label;select.append(option);
  }
  select.value=sameItem&&options.some(x=>String(x.count)===oldChoice)?oldChoice:'0';
  if(reviewed)input.removeAttribute('max');else input.max=String(owned);
  if(!sameItem){input.value='';lastDiscardItemId=item?.itemId;}
  text('discard-note',prohibited?'※'+item.name+'是無法'+verb+'的':
    !canDiscard?'此商品不可'+verb+'或沒有持有數量。':
    '不消耗行動時間；'+verb+'後無法復原。');
}
// D62 market graph uses exact server-projected widths. Source point 0..9
// can produce a negative left spacer; only invalid CSS length is bounded.
function sourceMarketGraphSegments(row){
  const g=row?.graph,b=row?.balance;
  if(!g||![0,1,2].includes(g.type)||
     ![g.left,g.bar,g.right].every(Number.isSafeInteger)||g.left< -5||g.left>50||
     g.right<0||g.right>50||g.bar<0||g.bar>55||
     !['飽和','不足','平衡'].includes(b?.label)||
     !(b.percent===null||Number.isSafeInteger(b.percent)&&b.percent>=0))return null;
  if(g.type===0&&(g.left!==50||g.right!==50||g.bar!==0||b.label!=='平衡')||
     g.type===1&&(g.left!==50||g.bar+g.right!==50||b.label!=='飽和')||
     g.type===2&&(g.right!==50||g.left+g.bar!==50||b.label!=='不足'))return null;
  const segments=[],img=(kind,width)=>{if(width>0)segments.push({kind,width});};
  img('t',g.left);
  if(g.type===0)segments.push({label:'均衡'});
  else if(g.type===1){segments.push({label:'飽和'});img('b',g.bar);}
  else{img('r',g.bar);segments.push({label:'不足'});}
  img('t',g.right);
  return segments;
}
function renderSourceMarketGraph(parent,row){
  const segments=sourceMarketGraphSegments(row);
  if(!segments)return false;
  parent.replaceChildren();
  const graph=document.createElement('span');
  graph.className='source-market-graph';
  graph.setAttribute('aria-label',row.balance.label+(row.balance.percent===null?'':' '+number(row.balance.percent)+'%'));
  for(const s of segments){
    if(s.label){const label=document.createElement('span');label.textContent=s.label;graph.append(label);}
    else{const image=mountSourceRaster(graph,'image/'+s.kind+'.gif',{className:'source-market-bar'});
      if(image){image.width=s.width;image.height=12;}}
  }
  parent.append(graph);return true;
}
function sourceItemMarketView(s,itemId){
  const rows=s?.warehouse?.marketItems,shop=s?.shop;
  if(!shop||!Array.isArray(rows)||rows.length!==79||
     !Number.isSafeInteger(itemId)||itemId<1||itemId>79)return null;
  const matches=rows.filter(row=>row?.itemId===itemId);
  if(matches.length!==1)return null;
  const row=matches[0];
  if(typeof row.storage!=='boolean'||row.count!==shop.item?.[itemId-1]||
     !Number.isSafeInteger(row.typeId)||row.typeId<0||row.typeId>10||
     !Number.isSafeInteger(row.compiledCost)||
     !['standardPrice','stockLimit','count','displayedStock'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)||
     !['marketPrice','lowestPrice','highestPrice'].every(k=>row[k]===null||Number.isSafeInteger(row[k])&&row[k]>=0)||
     ![null,'not-listable','no-sales','rare-sales'].includes(row.saleWarning)||
     (!row.storage&&!sourceMarketGraphSegments(row)))return null;
  return row;
}
function renderItemMarketView(s,item){
  const row=sourceItemMarketView(s,item?.itemId);
  const show=Boolean(row&&!row.storage);
  $('item-market-price-row').hidden=!show;
  $('item-market-low-row').hidden=!show||!row.marketPrice;
  $('item-market-high-row').hidden=!show||!row.marketPrice;
  $('item-market-graph-row').hidden=!show;
  text('item-market-price',show?(row.marketPrice?money(row.marketPrice):'沒有販售店舖'):'—');
  text('item-market-low',show&&row.marketPrice?money(row.lowestPrice):'—');
  text('item-market-high',show&&row.marketPrice?money(row.highestPrice):'—');
  text('item-market-graph','—');
  if(show)renderSourceMarketGraph($('item-market-graph'),row);
  const messages={'not-listable':'此商品無法販售。','no-sales':'此商品即使陳列也不會售出。','rare-sales':'此商品即使陳列也幾乎不會售出。'};
  const warning=row?.saleWarning?messages[row.saleWarning]:'';
  $('item-sale-warning').hidden=!warning;text('item-sale-warning',warning);
  if(row){
    text('item-detail-owned',number(row.count)+(typeof item.scale==='string'?' '+item.scale:''));
    text('item-detail-price',money(row.standardPrice));
    text('item-detail-cost',money(row.compiledCost));
    text('item-detail-limit',number(row.stockLimit));
    if(row.typeId>0)mountSourceRaster($('item-detail-name'),'image/item-type'+row.typeId+'.png',{className:'source-item-icon'});
  }
}
function renderItemInfo(s){
  const item=catalogItem(s,selectedItemId);
  const shop=s.shop;
  text('item-detail-name',item?.name??'請從倉庫選擇商品');
  if(item)prependSourceItemIcon($('item-detail-name'),item.itemId);
  text('item-detail-owned',shop&&item?number(shop.item[item.itemId-1]):'—');
  text('item-detail-price',item?.basePrice===null||!item?'—':money(item.basePrice));
  text('item-detail-type',item?.type??'—');
  text('item-detail-cost',sourceUpkeep(item?.costRaw));
  text('item-detail-info',item?.info??'—');
  text('item-detail-limit',item?number(item.stockLimit):'—');
  renderItemMarketView(s,item);
  const displayed=shop&&item?shop.showcase.flatMap((id,index)=>
    id===item.itemId?['第 '+(index+1)+' 架（'+money(shop.price[index])+'）']:[]):[];
  text('item-detail-shelf',item?
    (displayed.join('、')||'未陳列'):'—');
  const shelfPicker=$('showcase-shelf');
  shelfPicker.replaceChildren();
  const shelfCount=Number.isSafeInteger(shop?.showcasecount)?
    Math.min(shop.showcasecount,8):0;
  for(let index=0;index<shelfCount;index++){
    const option=document.createElement('option');
    option.value=String(index);
    const listed=shop.showcase[index]>0?
      '｜'+money(shop.price[index]):'';
    option.textContent='架'+(index+1)+'（'+
      showcaseSlotDescription(s,index)+listed+'）';
    shelfPicker.append(option);
  }
  if(selectedShelfIndex>=shelfCount)selectedShelfIndex=0;
  shelfPicker.value=String(selectedShelfIndex);
  shelfPicker.title=shelfPicker.selectedOptions[0]?.textContent??'';
  if(lastPricingItemId!==selectedItemId){
    lastPricingItemId=selectedItemId;
    $('shelf-price-per').value='100';
    $('shelf-price-custom').value='100';
    syncShelfCustomRatio();
    syncShelfCalculatedPrice();
  }
  text('showcase-time-cost',
    Number.isSafeInteger(s.showcaseEditTimeSeconds)?
      conciseTimeText(s.showcaseEditTimeSeconds):'—');
  // This page already represents the chosen item. The one shelf picker
  // shows occupancy; clearing a shelf is handled in the shop overview.
  const offer=(s.showcaseOffers??[]).find(x=>x.itemId===selectedItemId);
  const canEdit=Boolean(item&&shop&&
    (offer||shop.showcase?.includes(selectedItemId)));
  $('showcase-form').hidden=!canEdit;
  $('set-showcase').disabled=!shop||!canEdit;
  const canDiscard=Boolean(shop&&item&&
    shop.item[item.itemId-1]>0&&
    !item.flagRaw.split('|').includes('notrash'));
  renderDiscardPresentation(item,shop,canDiscard,s);
  const useList=$('use-offers');
  useList.replaceChildren();
  const useOffers=(s.useOffers??[]).filter(row=>row.itemId===selectedItemId);
  // Only hide products with no source USE at all. Disabled or
  // material-blocked USEs still show their original eligibility reasons.
  $('use-section').hidden=useOffers.length===0;
  if(!useOffers.length)return;
  for(const row of useOffers){
    const li=document.createElement('li');
    const timeSuffix=Number.isSafeInteger(row.timePerUseSeconds)?
      '（每次 '+conciseTimeText(row.timePerUseSeconds)+'）':'';
    if(row.canUse){
      const button=document.createElement('button');
      button.type='button';button.className='text-link use-action-link';
      button.dataset.openUse=String(row.useId);
      button.dataset.useItem=String(row.itemId);
      button.textContent=row.useName+(row.firstUseOnly?'（限首次）':'')+timeSuffix;
      li.append(button);
    }else{
      const label=document.createElement('span');
      label.className='use-unavailable';
      label.textContent=row.useName+(row.firstUseOnly?'（限首次）':'')+timeSuffix;
      li.append(label);
      const reason=document.createElement('small');
      reason.className='muted';
      reason.textContent='（'+(row.reason??'目前不可執行')+'）';
      li.append(reason);
      if(Number.isSafeInteger(row.missingMaterialId)){
        const debug=document.createElement('small');
        debug.className='dev-panel dev-raw-value';
        debug.textContent='缺少材料 ID #'+row.missingMaterialId;
        li.append(debug);
      }
    }
    useList.append(li);
  }
}
$('use-offers').addEventListener('click',event=>{
  const button=event.target.closest('button[data-open-use]');
  if(!button||button.disabled)return;
  const itemId=Number(button.dataset.useItem);
  const useId=Number(button.dataset.openUse);
  const offer=snapshot?.useOffers?.find(row=>
    row.itemId===itemId&&row.useId===useId);
  if(!offer?.canUse||selectedItemId!==itemId)return;
  selectedUseId=useId;
  $('use-count').value='';
  $('use-count-presets').value='';
  selectTab('use');
});
function renderUseDetail(s){
  const offer=(s.useOffers??[]).find(row=>
    row.itemId===selectedItemId&&row.useId===selectedUseId);
  const catalog=s.itemCatalog??[];
  const nameFor=id=>catalog.find(row=>row.itemId===id)?.name??'商品 #'+id;
  text('use-detail-name',offer?.useName??'請返回商品明細選擇操作');
  text('use-detail-item',offer?nameFor(offer.itemId):'—');
  text('use-detail-owned',offer?number(offer.owned):'—');
  text('use-detail-materials',offer?
    (offer.materials?.length?offer.materials.map(row=>
      nameFor(row.itemId)+' × '+number(row.count)+'（持有 '+
      number(s.shop?.item?.[row.itemId-1])+ '）').join('、'):'不需材料'):'—');
  text('use-detail-money',offer?money(offer.moneyPerUse):'—');
  text('use-detail-time',offer?conciseTimeText(offer.timePerUseSeconds):'—');
  const maximum=offer?.maxUseCount??0;
  const limitName=offer?.maxUseCountReason??'可執行上限';
  text('use-detail-limit',offer?
    (maximum>0?'最多 '+number(maximum)+' 次（'+limitName+'）':
      (offer.reason??'目前不可執行')):'—');
  const form=$('use-action-form');
  form.hidden=!offer;
  const presets=$('use-count-presets');
  const previous=Number(presets.value);
  presets.replaceChildren();
  const choices=[1,2,3,5,maximum].filter((n,i,all)=>
    n>0&&n<=maximum&&all.indexOf(n)===i);
  for(const n of choices){
    const option=document.createElement('option');
    option.value=String(n);
    option.textContent=n===maximum&&maximum>1?
      n+'（'+limitName+'）':String(n);
    presets.append(option);
  }
  presets.disabled=!offer?.canUse||!choices.length;
  presets.value=choices.includes(previous)?String(previous):String(choices[0]??'');
  const count=$('use-count');
  count.max=offer?.firstUseOnly?'1':'';
  $('perform-use').disabled=!offer?.canUse||maximum<=0;
  text('use-detail-note',!offer?'沒有可執行的操作':
    offer.canUse?'執行前請確認材料、資金與可用行動時間。':
      (offer.reason??'目前無法執行'));
  updateUseEstimate();
}
function selectedUseCount(){
  const manual=$('use-count').value.trim();
  return Number(manual!==''?manual:$('use-count-presets').value);
}
function updateUseEstimate(){
  const offer=snapshot?.useOffers?.find(row=>
    row.itemId===selectedItemId&&row.useId===selectedUseId);
  const requested=selectedUseCount();
  if(!offer?.canUse||!Number.isSafeInteger(requested)||requested<1){
    text('use-estimated-time','本次預估行動時間：—');
    return;
  }
  const available=Math.min(requested,offer.maxUseCount??0);
  const seconds=available*offer.timePerUseSeconds;
  if(!Number.isSafeInteger(seconds)||available<=0){
    text('use-estimated-time','本次預估行動時間：—');
    return;
  }
  text('use-estimated-time','本次預估行動時間：'+
    conciseTimeText(seconds)+'（'+number(available)+' 次）'+
    (requested>available?'；超出可執行上限的次數將由來源裁切':''));
}
function renderUseResult(data,offer,catalog){
  const nameFor=id=>catalog.find(row=>row.itemId===id)?.name??'商品 #'+id;
  const tuples=rows=>(Array.isArray(rows)?rows:[])
    .filter(row=>Array.isArray(row)&&row.length>=2&&row[1]>0)
    .map(([id,count])=>nameFor(id)+' × '+number(count)).join('、')||'無';
  text('use-result-name',offer.useName);
  text('use-result-count',number(data.effectiveCount));
  text('use-result-money',money(data.moneySpent));
  text('use-result-time',conciseTimeText(data.timeSpentSeconds));
  text('use-result-consumed',tuples(data.originalUseItem));
  text('use-result-acquired',tuples(data.originalAddItem));
  const resultMessage=(typeof data.originalFunctionReturn==='string'&&data.originalFunctionReturn)||
    data.originalResultOk||'操作已完成。';
  text('use-result-message',Number.isSafeInteger(data.moneyEarned)&&data.moneyEarned>0?
    '收入 '+money(data.moneyEarned)+'；'+resultMessage:resultMessage);
}
$('inventory').addEventListener('click',event=>{
  const button=event.target.closest('[data-open-item]');
  if(button)openItem(Number(button.dataset.openItem));
});
$('storage-inventory').addEventListener('click',event=>{
  const button=event.target.closest('[data-open-item]');
  if(button)openItem(Number(button.dataset.openItem));
});
let surveyPage=0;
function sourceSurveyView(s){
  const rows=s?.warehouse?.survey;
  if(!s?.shop||!Array.isArray(rows)||!Number.isSafeInteger(s.marketPageRows)||s.marketPageRows<1)return null;
  const seen=new Set(),entries=[];
  for(const candidate of rows){
    const row=sourceItemMarketView(s,candidate?.itemId);
    const item=catalogItem(s,candidate?.itemId);
    if(!row||!item||seen.has(row.itemId)||row.displayedStock<1||
      !['soldToday','soldYesterday'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)||
      !['displayedStock','marketPrice','lowestPrice','highestPrice','soldToday','soldYesterday','standardPrice','supplyPoint'].every(k=>row[k]===candidate[k]))return null;
    seen.add(row.itemId);entries.push({...row,name:item.name});
  }
  return entries;
}
function renderMarketSurvey(s){
  const rows=sourceSurveyView(s),tab=$('survey-tab'),body=$('survey-rows');
  tab.disabled=rows===null;tab.title=rows===null?'待原版行情投影':'原版行情調查（目前已審閱的單機範圍）';
  body.replaceChildren();
  const page=rows?sourcePage(rows.length,s.marketPageRows,surveyPage):null;
  surveyPage=page?.page??0;
  for(const id of ['survey-page-top','survey-page-bottom']){
    const nav=$(id);nav.replaceChildren();nav.hidden=!page||page.pageMax===0;
    if(nav.hidden)continue;
    const link=(label,target,disabled=false)=>{
      const button=document.createElement('button');button.type='button';button.className='text-link';button.textContent=label;button.disabled=disabled;
      button.addEventListener('click',()=>{surveyPage=target;renderMarketSurvey(snapshot);});nav.append(button);
    };
    link('≪',0);link('＜',page.pagePrev,page.pagePrev<0);
    for(const n of sourcePageNumbers(page.page,page.pageMax))link(n===page.page?'['+(n+1)+']':String(n+1),n,n===page.page);
    link('＞',page.pageNext,page.pageNext===0);link('≫',page.pageMax);
  }
  if(!rows?.length){
    const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=7;
    td.textContent=rows?'目前沒有陳列且有庫存的商品':'行情資料尚未接線。';tr.append(td);body.append(tr);return;
  }
  for(const row of rows.slice(page.start,page.end+1)){
    const tr=document.createElement('tr');
    const cell=value=>{const td=document.createElement('td');td.textContent=value;tr.append(td);return td;};
    const name=cell(row.name);prependSourceItemIcon(name,row.itemId);
    cell(number(row.soldToday)+'／'+number(row.soldYesterday));
    for(const price of [row.lowestPrice,row.highestPrice,row.marketPrice])cell(row.marketPrice?money(price):'');
    cell(money(row.standardPrice));
    const graph=cell(row.balance.label);renderSourceMarketGraph(graph,row);
    body.append(tr);
  }
}
let marketPage=0;
function renderMarketOffers(s){
  if(!s)return;
  const w=s.world,shop=s.shop,offers=s.marketOffers??[];
  const marketBody=$('market-offers');
  marketBody.replaceChildren();
  const page=s.marketPageRows?sourcePage(offers.length,s.marketPageRows,marketPage):null;
  marketPage=page?.page??0;
  const visible=page?offers.slice(page.start,page.end+1):offers;
  for(const id of ['market-page-top','market-page-bottom']){
    const nav=$(id);nav.replaceChildren();nav.hidden=!page||page.pageMax===0;
    if(!page||page.pageMax===0)continue;
    const link=(label,target,disabled=false)=>{const button=document.createElement('button');button.type='button';button.className='text-link';button.textContent=label;button.disabled=disabled;button.addEventListener('click',()=>{marketPage=target;renderMarketOffers(snapshot);});nav.append(button);};
    link('≪',0);link('＜',page.pagePrev,page.pagePrev<0);
    for(const n of sourcePageNumbers(page.page,page.pageMax))link(n===page.page?'['+(n+1)+']':String(n+1),n,n===page.page);
    link('＞',page.pageNext,page.pageNext===0);link('≫',page.pageMax);
  }
  if(!visible.length){
    const tr=document.createElement('tr'),td=document.createElement('td');
    td.colSpan=6;td.textContent=w?'目前市場沒有商品':'請先建立商店或載入存檔';
    tr.append(td);marketBody.append(tr);
  }else for(const offer of visible){
    const tr=document.createElement('tr');
    tr.dataset.marketItemId=String(offer.itemId);
    const cell=value=>{
      const td=document.createElement('td');
      td.textContent=String(value);tr.append(td);
      return td;
    };
    const product=cell(offer.name);
    prependSourceItemIcon(product,offer.itemId);
    if(offer.detail){
      const d=offer.detail,details=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='進貨明細';details.append(summary);
      const row=(label,value)=>{const el=document.createElement('div');el.textContent=label+'：'+value;details.append(el);};
      row('店名',d.shopName);row(d.nameLabel,d.name);
      const info=document.createElement('div');
      // The only frozen ITEM info markup is B; never inject arbitrary HTML.
      let bold=false;
      for(const part of d.info.split(/(<\/?B>)/i)){
        if(/^<B>$/i.test(part)){bold=true;continue;}
        if(/^<\/B>$/i.test(part)){bold=false;continue;}
        const span=document.createElement(bold?'strong':'span');span.textContent=part;info.append(span);
      }
      details.append(info);
      row('價格','@'+money(d.price));row('販售庫存數',number(d.marketStock)+d.scale);row('自店持有數',number(d.owned)+d.scale);
      if(d.saleWarning){const warning=document.createElement('div');warning.textContent=d.saleWarning==='no-sales'?'※這個產品即使陳列了也無法販售':'※這個產品即使陳列了也很難販售';details.append(warning);}
      product.append(details);
    }
    cell(offer.price===null?'—':money(offer.price));
    cell(offer.marketStock);
    cell(offer.owned+'／'+offer.limit);
    cell(Number.isSafeInteger(offer.timeSeconds)?
      conciseTimeText(offer.timeSeconds):'—');
    const tdAction=document.createElement('td');
    const actions=document.createElement('div');
    actions.className='market-actions';
    const count=document.createElement('input');
    count.type='number';count.min='1';count.step='1';count.value=offer.form?'':'1';
    count.setAttribute('aria-label','#'+offer.itemId+' 購買數量');
    count.dataset.marketCount=String(offer.itemId);
    const available=offer.form?offer.form.available:offer.canBuy;
    count.disabled=!available;
    if(offer.form){
      const presets=document.createElement('select');presets.dataset.marketPreset=String(offer.itemId);presets.setAttribute('aria-label',offer.name+' 進貨數量選項');
      for(const choice of offer.form.options){const option=document.createElement('option');option.value=String(choice.count);option.textContent=choice.label;presets.append(option);}
      presets.disabled=!available;
      presets.addEventListener('change',()=>{count.value='';});
      actions.append(presets);
      count.placeholder='自訂';
    }
    const button=document.createElement('button');
    button.type='button';button.className='primary';
    button.dataset.marketBuy=String(offer.itemId);
    button.textContent=available?(offer.detail?.actionLabel??'購買'):offer.form?.reason??(offer.reason?'不支援':'暫不可買');
    button.disabled=!available;
    button.title=offer.form?.reason??offer.reason??(offer.marketStock===0?'市場缺貨':
      !shop?'請先開店':'來源市場或持有上限暫不可交易');
    actions.append(count,button);tdAction.append(actions);tr.append(tdAction);
    marketBody.append(tr);
  }
}
// D58/D74 reviewed sweep projection. No browser calculation of rules or effects.
function sweepView(s){
  const v=s?.sweep;
  if(!s?.shop||!v||!Number.isSafeInteger(v.garbageKg)||v.garbageKg<0||
     !Number.isSafeInteger(v.estimatedHours)||v.estimatedHours<0||
     !Number.isSafeInteger(v.availableHours)||v.availableHours<0||
     typeof v.canSweep!=='boolean'||!Array.isArray(v.options))return null;
  const options=v.options.filter(o=>Number.isSafeInteger(o?.hours)&&o.hours>0&&typeof o.label==='string');
  return {garbageKg:v.garbageKg,estimatedHours:v.estimatedHours,availableHours:v.availableHours,
    canSweep:v.canSweep,options};
}
function sweepPayload(s,preset,custom){
  if(sweepView(s)?.canSweep!==true||!Number.isSafeInteger(s?.world?.revision))return null;
  const requestedHours=Number(custom.trim()!==''?custom:preset);
  if(!Number.isSafeInteger(requestedHours)||requestedHours<1)return null;
  return {expectedRevision:s.world.revision,requestedHours};
}
function renderSweep(s){
  const v=sweepView(s),tab=$('sweep-tab'),form=$('sweep-form'),select=$('sweep-hours');
  tab.disabled=!v;
  tab.title=v?'':'待伺服器清掃投影';
  $('sweep-result').hidden=true;
  form.hidden=v?.canSweep!==true;
  select.replaceChildren();
  const placeholder=document.createElement('option');
  placeholder.value='0';placeholder.textContent='請選擇';select.append(placeholder);
  $('sweep-custom').value='';
  if(!v){text('sweep-status','清掃尚未接線。');return;}
  for(const row of v.options){
    const option=document.createElement('option');
    option.value=String(row.hours);option.textContent=row.label;select.append(option);
  }
  const description=v.garbageKg===0?'清潔人員：目前沒有明顯垃圾。':
    '清潔人員：目前有相當於 '+number(v.garbageKg)+' kg 的垃圾。大概需要 '+number(v.estimatedHours)+' 小時才可以全部打掃完。';
  text('sweep-status',description+(v.garbageKg>0&&v.availableHours===0?' 行動時間不足。':''));
}
function showSweepReport(data){
  const receipt=data?.details;
  if(data?.ok!==true||receipt?.source!=='r4-frozen-sweep-s.v1'||currentTab!=='sweep')return;
  const values=[receipt.effectiveHours,receipt.timeSpentSeconds,receipt.garbageBeforeKg,receipt.garbageRemovedKg,receipt.garbageAfterKg];
  if(!values.every(v=>Number.isSafeInteger(v)&&v>=0))return;
  text('sweep-effective',number(values[0])+' 小時');
  text('sweep-spent',conciseTimeText(values[1]));
  text('sweep-before',number(values[2])+' kg');
  text('sweep-removed',number(values[3])+' kg');
  text('sweep-after',number(values[4])+' kg');
  $('sweep-result').hidden=false;
}
// Source D63 projection is a read view, never a second ledger.
function balanceView(s){
  const v=s?.balance;
  if(!s?.shop||v?.source!=='r4-frozen-inc-info-independent.v1')return null;
  const numbers=['foundedSeconds','accruedMaintenance','shelfMaintenance','previousMaintenance','previousTax','baseTaxRate','totalExperiencePercent','dignity','rankingCount'];
  const strings=['foundedLabel','taxModeLabel','jobName','dignityName'];
  if(!numbers.every(k=>Number.isSafeInteger(v[k])&&v[k]>=0)||
     !strings.every(k=>typeof v[k]==='string'))return null;
  return v;
}
function renderBalanceProjection(s){
  const v=balanceView(s),prior=Boolean(s?.world?.period?.settledCount>0);
  text('balance-job',v?.jobName??'—');
  text('balance-point',number(s?.shopSummary?.point));
  text('balance-dignity',v?v.dignityName+'（經驗值 '+number(v.dignity)+'pt）':'—');
  text('balance-experience',v?number(v.totalExperiencePercent)+'%':'—');
  text('balance-base-tax',v?number(v.baseTaxRate)+'%'+v.taxModeLabel:'—');
  text('balance-rank-count',v?number(v.rankingCount)+' 回':'—');
  text('balance-prev-cost',v&&prior?money(v.previousMaintenance):v?'尚未決算':'—');
  text('balance-prev-tax',v&&prior?money(v.previousTax):v?'尚未決算':'—');
  text('shop-shelf-maintenance',v?money(v.shelfMaintenance):'—');
  if(v){
    text('balance-founded',v.foundedLabel);
    text('balance-cost',money(v.accruedMaintenance)+' + '+money(v.shelfMaintenance));
  }
}
// D62 frozen inc-sc view: shelf index AND item identity are required.
// Prices and tax amounts are server read projections, not browser calculations.
let warehouseType=0;
// D62 read projection preserves source order, recorded sales/EXP-only rows,
// and the original blocked state. Only the older no-projection base falls back.
function warehousePresentation(s){
  const shop=s?.shop,catalog=Array.isArray(s?.itemCatalog)?s.itemCatalog:[];
  if(!shop)return {reviewed:false,valid:true,blocked:false,types:[],entries:[]};
  if(!Object.hasOwn(s,'warehouse')){
    const entries=shop?catalog.filter(item=>shop.item[item.itemId-1]>0)
      .map(item=>({...item,count:shop.item[item.itemId-1]})):[];
    return {reviewed:false,valid:true,blocked:false,types:[],entries};
  }
  const v=s.warehouse,bad={reviewed:true,valid:false,blocked:false,types:[],entries:[]};
  if(!v||typeof v.blocked!=='boolean'||!Array.isArray(v.types)||v.types.length!==10||
     !v.types.every((t,i)=>t?.id===i+1&&typeof t.name==='string')||!Array.isArray(v.rows))return bad;
  if(v.blocked)return {...bad,valid:v.rows.length===0,blocked:true,types:v.types};
  const entries=[],seen=new Set();
  for(const row of v.rows){
    const item=catalog.find(x=>x.itemId===row?.itemId);
    if(!item||seen.has(row.itemId)||!Number.isSafeInteger(row.itemId)||row.itemId<1||row.itemId>79||
       typeof row.storage!=='boolean'||!Number.isSafeInteger(row.typeId)||row.typeId<0||row.typeId>10||
       !['count','experience','soldToday','soldYesterday','stockLimit','standardPrice'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)||
       !Number.isSafeInteger(row.compiledCost)||row.count!==shop.item?.[row.itemId-1]||
       !(row.marketPrice===null||Number.isSafeInteger(row.marketPrice)&&row.marketPrice>=0)||
       !['不足','飽和','平衡'].includes(row.balance?.label)||
       !(row.balance.percent===null||Number.isSafeInteger(row.balance.percent)&&row.balance.percent>=0))return bad;
    seen.add(row.itemId);entries.push({...item,...row,basePrice:row.standardPrice});
  }
  return {reviewed:true,valid:true,blocked:false,types:v.types,entries};
}
function renderWarehouse(s){
  const shop=s?.shop,v=warehousePresentation(s);
  const entries=v.entries;
  $('stock-blocked').hidden=!v.blocked;
  $('stock-sweep').disabled=!sweepView(s);
  $('stock-tables').hidden=v.blocked||!v.valid;
  text('stock-projection-status',v.valid?'':'倉庫資料投影不完整，請重新整理。');
  const filters=$('warehouse-categories');filters.replaceChildren();filters.hidden=!v.reviewed||!v.valid||v.blocked;
  if(!v.reviewed||!v.types.some(t=>t.id===warehouseType))warehouseType=0;
  if(!filters.hidden)for(const t of [{id:0,name:'全'},...v.types]){
    const button=document.createElement('button');
    button.type='button';button.className='text-link';button.textContent=t.id===warehouseType?'［'+t.name+'］':t.name;
    button.setAttribute('aria-pressed',String(t.id===warehouseType));
    if(t.id>0){const image=mountSourceRaster(button,'image/item-type'+t.id+'.png',{className:'source-item-icon'});if(image)button.prepend(image);}
    button.addEventListener('click',()=>{warehouseType=t.id;renderWarehouse(snapshot);});
    filters.append(button);
  }
  const storageBody=$('storage-inventory'),sellingBody=$('inventory');
  storageBody.replaceChildren();sellingBody.replaceChildren();
  const addEmpty=(body,colspan,message)=>{
    const tr=document.createElement('tr'),td=document.createElement('td');
    td.colSpan=colspan;td.textContent=message;tr.append(td);body.append(tr);
  };
  const addCell=(tr,value)=>{
    const td=document.createElement('td');td.textContent=value;
    tr.append(td);return td;
  };
  const addProficiency=(tr,item)=>{
    const td=addCell(tr,v.reviewed?(item.experience?number(Math.trunc(item.experience/10))+'%':''):sourceProficiency(shop,item.itemId));
    const raw=shop?.exp?.[String(item.itemId)]??0;
    const dev=document.createElement('small');
    dev.className='dev-panel dev-raw-value';
    dev.textContent=Number.isSafeInteger(raw)&&raw>=0&&raw<=1000?
      'EXP '+number(raw)+'/1000':'EXP 不合法';
    td.append(dev);
  };
  const addName=(tr,item)=>{
    const td=document.createElement('td');
    if(item.count>0){
      const link=document.createElement('button');
      link.type='button';link.className='text-link item-link';
      link.dataset.openItem=String(item.itemId);
      link.textContent=item.name;
      prependSourceItemIcon(link,item.itemId);
      td.append(link);
    }else{
      td.textContent=item.name;prependSourceItemIcon(td,item.itemId);
    }
    tr.append(td);
  };
  const storage=entries.filter(item=>v.reviewed?item.storage:item.flagRaw.includes('s'));
  const selling=entries.filter(item=>(v.reviewed?!item.storage:!item.flagRaw.includes('s'))&&
    (warehouseType===0||item.typeId===warehouseType));
  const upkeep=item=>v.reviewed?money(item.compiledCost):sourceUpkeep(item.costRaw);
  if(!storage.length)addEmpty(storageBody,5,'目前沒有保管商品');
  for(const item of storage){
    const tr=document.createElement('tr');addName(tr,item);
    for(const value of [money(item.basePrice),upkeep(item),number(item.count)+'／'+number(item.stockLimit)])addCell(tr,value);
    addProficiency(tr,item);storageBody.append(tr);
  }
  if(!selling.length)addEmpty(sellingBody,9,'目前沒有販售商品');
  for(const item of selling){
    const tr=document.createElement('tr');addName(tr,item);
    for(const value of [money(item.basePrice),upkeep(item),number(item.count)+'／'+number(item.stockLimit)])addCell(tr,value);
    addCell(tr,v.reviewed&&(item.soldToday||item.soldYesterday)?number(item.soldToday)+'／'+number(item.soldYesterday):'—');
    addProficiency(tr,item);
    const shelves=shop.showcase.flatMap((id,index)=>id===item.itemId?['第 '+(index+1)+' 架｜'+money(shop.price[index])]:[]);
    addCell(tr,shelves.join('、')||'—');
    addCell(tr,v.reviewed&&item.marketPrice?money(item.marketPrice):'—');
    const graphCell=addCell(tr,v.reviewed?item.balance.label+(item.balance.percent===null?'':' '+number(item.balance.percent)+'%'):'—');
    if(v.reviewed)renderSourceMarketGraph(graphCell,item);
    sellingBody.append(tr);
  }
}
function showcaseTaxView(s){
  const v=s?.showcaseView,shop=s?.shop;
  if(!shop||v?.source!=='r4-frozen-inc-sc.v1'||!Array.isArray(v.rows)||
     !Array.isArray(shop.showcase)||v.rows.length!==shop.showcase.length||
     !['','（免稅）','（倍稅）'].includes(v.taxModeLabel))return null;
  if(!v.rows.every((row,i)=>row?.shelf===i&&row.itemId===shop.showcase[i]&&
      (row.itemId===0?row.tax===null&&row.taxRate===null:
        Number.isSafeInteger(row.tax)&&row.tax>=0&&Number.isSafeInteger(row.taxRate)&&row.taxRate>=0&&row.taxRate<=99)))return null;
  return v;
}
function showcaseTaxText(v,shelf,itemId){
  const row=v?.rows?.[shelf];
  return row&&row.itemId===itemId&&itemId>0?
    money(row.tax)+'（稅率 '+number(row.taxRate)+'%）':'—';
}
function showState(s){
  snapshot=s;
  syncSourceMaps(s);
  syncSourcePostal(s);
  syncSourceDwarf(s);
  syncSourceHouse(s);
  syncSourceRequest(s);
  syncSourceLord(s);
  syncSourceArmy(s);
  syncSourceGuild(s);
  syncSourceArena(s);
  syncSourceExchange(s);
  renderIdentityArtwork(s);
  renderOwnerHelp(s);
  renderShopScene(s);
  renderSweep(s);
  renderSceneProps(s);
  const w=s.world,shop=s.shop,offers=s.marketOffers??[];
  const catalog=s.itemCatalog??[];
  text('world-id',w?.worldId??'尚未建立');
  text('revision',w?.revision??'—');
  const save=s.save??{available:false,generation:0,recoveryWarning:false};
  text('save-status',save.available?
    (save.recoveryWarning?'已有存檔（備援需要檢查）':'已有存檔'):
    (save.unreadable?'存檔無法載入':'尚未儲存'));
  text('save-generation',number(save.generation));
  $('save-world').disabled=!w;
  $('load-world').disabled=Boolean(w)||!save.available;
  $('reset-world').disabled=!w&&!save.available&&!save.unreadable;
  text('now',w?new Date(w.nowSeconds*1000).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):'—');
  text('settlement-status',w?(s.settlementMenu?.label??'決算功能尚未開放'):'');
  $('settlement-status').title=s.settlementMenu?'原版決算顯示時區（UTC+9）':'';
  text('local-mode-note',s.reviewedCrossPeriod?'單機獨立店鋪：跨期決算已啟用，存檔需手動儲存。':'目前為單機測試：存檔需手動儲存；尚未開放跨期決算。');
  const periodState=w?.period??null;
  text('city-seed',periodState?
    (periodState.settledCount?'結算後人口 ':'初始人口 ')+periodState.dtPeople.toLocaleString('zh-TW')+
    '（發展 '+periodState.town.develop+'／治安 '+periodState.town.safety+'）':
    (w?'舊版世界（無期別城市資料）':'—'));
  text('period-count',periodState?
    periodState.settledCount+(s.reviewedCrossPeriod?' 期':' 期（跨期尚未開放）'):'—');
  const evDefs=s.eventDefinitionStatus;
  const eventDefinitionLabel=evDefs?
    '原版 '+evDefs.declared+' 個事件宣告，'+
      evDefs.compilerIncluded+' 個由編譯器納入；'+(s.reviewedTimeMode?'已啟用審閱的獨立店鋪 EVENT。':'效果尚未移植。'):'';
  text('event-state',(!periodState?'舊版世界／尚未取得事件資料':
    periodState.eventState===null?
      '未知：時間推進後尚未實作原版 EVENT 回呼':
      Object.keys(periodState.eventState).length?'目前 EVENT：'+Object.keys(periodState.eventState).join('、'):'目前已知 EVENT 清單為空')+
    (eventDefinitionLabel?' '+eventDefinitionLabel:''));
  text('store-name',shop?.shopname??'未開店');
  text('owner-name',shop?.name??'—');
  text('shop-title','店內');
  text('shop-info-name',shop?.shopname??'尚未開店');
  text('shop-info-money',money(shop?.money));
  text('money',money(shop?.money));
  text('rank',number(s.shopSummary?.rankPosition));
  text('shop-points',number(s.shopSummary?.point));
  const actionSeconds=shop?w.nowSeconds-shop.time:null;
  const actionTime=s.ownerClock?.label??(actionSeconds===null?'—':
    actionSeconds<0?'距可行動還有 '+timeText(-actionSeconds):
      timeText(Math.min(actionSeconds,72*3600)));
  text('time',actionTime);
  text('shop-info-time',actionTime);
  text('shop-info-popularity',Number.isSafeInteger(shop?.rank)?
    Math.trunc(shop.rank/100)+'%':'—');
  text('dev-popularity-raw',Number.isSafeInteger(shop?.rank)?
    number(shop.rank):'—');
  const shelfBody=$('showcase-shelves');
  shelfBody.replaceChildren();
  const shelfCount=shop?.showcasecount??0;
  const taxView=showcaseTaxView(s);
  text('shelf-tax-mode',taxView?.taxModeLabel??'');
  text('shop-shelf-count',Number.isSafeInteger(shelfCount)&&shelfCount>0?number(shelfCount):'—');
  const shelfEditSeconds=s.showcaseEditTimeSeconds;
  text('shop-showcase-time',Number.isSafeInteger(shelfEditSeconds)?
    conciseTimeText(shelfEditSeconds):'—');
  const canEditShelf=Boolean(shop&&w.nowSeconds>=shop.time);
  if(!Number.isSafeInteger(shelfCount)||shelfCount<1||shelfCount>8||
     !Array.isArray(shop?.showcase)||shop.showcase.length!==shelfCount||
     !Array.isArray(shop?.price)||shop.price.length!==shelfCount){
    const tr=document.createElement('tr'),td=document.createElement('td');
    td.colSpan=9;td.textContent=shop?'展示架資料不合法':'尚未開店';
    tr.append(td);shelfBody.append(tr);
  }else for(let index=0;index<shelfCount;index++){
    const itemId=shop.showcase[index]??0,hasItem=itemId>0;
    const info=hasItem?catalog.find(row=>row.itemId===itemId):null;
    const tr=document.createElement('tr');
    const cell=value=>{
      const td=document.createElement('td');
      td.textContent=String(value);tr.append(td);return td;
    };
    cell('第 '+(index+1)+' 架');
    const productCell=cell(hasItem?info?.name??'商品 #'+itemId:'目前空架');
    const target=sourceShelfItemTarget(s,index);
    if(target){
      const link=document.createElement('button');link.type='button';link.className='text-link item-link';
      link.dataset.shelfIndex=String(index);link.dataset.shelfAction='detail';
      link.textContent=productCell.textContent;productCell.textContent='';productCell.append(link);
      if(info)prependSourceItemIcon(link,itemId);
    }else if(hasItem&&info)prependSourceItemIcon(productCell,itemId);
    cell(hasItem?money(shop.price[index]):'—');
    cell(hasItem?money(info?.basePrice):'—');
    cell(showcaseTaxText(taxView,index,itemId));
    cell(hasItem?number(shop.item[itemId-1]):'—');
    cell(hasItem?number(shop.itemtoday?.[itemId]??0):'—');
    cell(hasItem&&w?.period?.settledCount>0?
      number(shop.itemyesterday?.[itemId]??0):'—');
    const td=document.createElement('td');
    const button=document.createElement('button');
    button.type='button';button.className='text-link shelf-action-link';
    button.dataset.shelfIndex=String(index);
    button.dataset.shelfAction=hasItem?'remove':'open';
    button.textContent=hasItem?'下架':'上架';
    button.disabled=hasItem?!canEditShelf:!shop;
    button.title=hasItem?'清空第 '+(index+1)+' 架':'選擇要上架的商品';
    td.append(button);tr.append(td);shelfBody.append(tr);
  }
  text('paid',money(shop?.paytoday));
  text('sales',money(shop?.saletoday));
  text('shop-paid',money(shop?.paytoday));
  text('shop-sales',money(shop?.saletoday));
  text('balance-name',shop?.shopname??'—');
  text('balance-owner',shop?.name??'—');
  text('balance-money',money(shop?.money));
  text('balance-time',actionTime);
  text('balance-popularity',Number.isSafeInteger(shop?.rank)?
    Math.trunc(shop.rank/100)+'%':'—');
  text('balance-founded',shop?.foundation!==undefined?
    new Date(shop.foundation*1000).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):'—');
  text('balance-cost',money(shop?.costtoday));
  text('balance-tax',money(shop?.taxtoday));
  const hasPriorPeriod=Boolean(w?.period?.settledCount>0);
  text('balance-prev-sales',hasPriorPeriod?money(shop?.saleyesterday):'尚未決算');
  text('balance-prev-paid',hasPriorPeriod?money(shop?.payyesterday):'尚未決算');
  renderBalanceProjection(s);
  text('market-source',w?.market?.source??'尚未初始化');
  renderMarketOffers(s);
  renderMarketSurvey(s);
  // Only the selected item's verified USE actions appear in item details.
  // No action is simulated in the browser.
  text('use-boundary','已接入來源審閱的禮物卷交換、劍市地圖重複使用與部分製作配方；尚未審閱的回呼、材料取得及存檔來源可能限制其他製作。');
  text('market-boundary',
    '只顯示原版市場當下實際有貨的商品，依來源宣告順序及即時市價排列；未審閱效果仍拒絕交易。');
  $('setup').hidden=Boolean(shop);
  if(!shop)$('setup').open=true;
  $('initialize').disabled=Boolean(w);
  $('open-shop').querySelector('button[type=submit]').disabled=!w||Boolean(shop);
  $('supply').disabled=!shop||snapshot?.reviewedTimeMode===true;
  if(snapshot?.reviewedTimeMode===true)$('supply').closest('details').hidden=true;
  // Available actions are rendered in the selected original-style item page.
  // Frozen R3 handles one source store, with 1..8 genuine indexed shelves.
  // Multi-shelf following any unknown EVENT is not authorized.
  const sourceSaleSupported=Boolean(shop&&
    shop.showcasecount>=1&&shop.showcasecount<=(snapshot?.reviewedTimeMode===true?1:8)&&
    (shop.showcasecount===1||w?.period?.eventState!==null));
  for(const control of document.querySelectorAll('.quick-time button'))
    control.disabled=!sourceSaleSupported;
  $('advance-time-form').querySelector('button[type=submit]').disabled=
    !sourceSaleSupported;
  text('source-shelf-sale-boundary',shop&&shop.showcasecount>1?
    (w?.period?.eventState===null?
      '多架時間片的 EVENT 後繼尚未完成來源驗證，暫停再次快轉。':
      number(shop.showcasecount)+' 架已接入原版來源審閱的首次自然販售，後續仍須通過 EVENT 驗證。'):'');
  renderWarehouse(s);
  renderItemInfo(s);
  if(currentTab==='use')renderUseDetail(s);
  syncStatusVisibility();
  syncStreetHome();
}
function showMarketResultActions(data){
  // buy-s.cgi offers stock / continue shopping only after a committed purchase.
  if(data?.ok===true&&data.state?.shop&&currentTab==='market'){
    $('market-result-actions').hidden=false;
  }
}
function feedback(message,receipt=null,failed=false){
  $('market-result-actions').hidden=true;
  text('feedback',message);
  const panel=document.querySelector('.feedback');panel.classList.toggle('error',failed);
  const pre=$('receipt');
  $('receipt-details').hidden=!receipt;
  pre.hidden=!receipt;
  pre.textContent=receipt?JSON.stringify(receipt,null,2):'';
}
// A single UI flight is not authorization: every POST still uses server CAS.
function beginMutation(label){
  if(mutationPending)return false;
  if(stateLoading){feedback('正在讀取遊戲狀態，請讀取完成後再操作。');return false;}
  mutationPending=true;
  feedback(label+'處理中…');
  return true;
}
function endMutation(){mutationPending=false;}
function rejectionReason(data){
  const reason=data.details?.reason??data.error??data.code??'未知原因';
  const conflict=[data.code,data.error].some(value=>value==='REVISION_CONFLICT'||value==='RESET_CONFLICT');
  return conflict?reason+'。遊戲狀態已變更，請確認最新畫面後再操作。':reason;
}
// A transport/JSON error is not a transaction receipt. Never infer rejection
// or success from HTTP status alone, and never render an unconfirmed snapshot.
function mutationStateValid(state,allowEmpty=false){
  return state!==null&&typeof state==='object'&&!Array.isArray(state)&&
    (allowEmpty&&state.world===null||
     Number.isSafeInteger(state.world?.revision)&&state.world.revision>=0);
}
function mutationOutcome(res,data,reset=false){
  if(!data||typeof data!=='object'||Array.isArray(data)||res.status>=500)return null;
  if(data.ok===true&&res.ok&&mutationStateValid(data.state,reset)&&
     (!reset||data.state.world===null&&Array.isArray(data.details?.deletedSlots)))return true;
  if(data.ok===false&&!res.ok&&
     (typeof data.code==='string'&&data.code.length>0||
      typeof data.error==='string'&&data.error.length>0)&&
     (data.state==null||mutationStateValid(data.state,true)))return false;
  return null;
}
async function call(path,payload={},label='操作',onSuccess=null){
  if(!beginMutation(label))return false;
  const before=snapshot;
  let outcome=null,responseData=null;
  try{
    const res=await fetch(path,{method:'POST',
      headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
    const data=await res.json();
    responseData=data;
    outcome=mutationOutcome(res,data);
    if(outcome===null)throw Error('伺服器回應缺少有效交易結果');
    if(data.state)showState(data.state);
    if(!outcome){
      feedback(label+'遭拒絕：'+rejectionReason(data),
        {result:data.code??'拒絕',beforeRevision:before?.world?.revision,
         afterRevision:data.state?.world?.revision,
         moneyBefore:before?.shop?.money,moneyAfter:data.state?.shop?.money,
         sourceReceipt:data.details??null},true);
      return false;
    }
    const after=data.state;
    feedback(label+'完成。',
      {sourceReceipt:data.details,
       revision:[before?.world?.revision??null,after.world.revision],
       money:[before?.shop?.money??null,after.shop?.money??null],
       paid:[before?.shop?.paytoday??null,after.shop?.paytoday??null]});
    onSuccess?.(data);
    return true;
  }catch(error){
    if(outcome===true)feedback(label+'已由伺服器確認完成，但畫面更新失敗：'+error.message+'。請重新整理確認狀態。',null,true);
    else if(outcome===false)feedback(label+'遭拒絕：'+rejectionReason(responseData)+'；畫面更新失敗，請重新整理。',null,true);
    else feedback(label+'結果未能確認：'+error.message+'。請重新整理確認狀態，勿直接重試。',null,true);
    return false;
  }finally{endMutation();}
}
$('save-world').addEventListener('click',()=>call('/api/save',{
  expectedRevision:snapshot?.world?.revision,
  expectedGeneration:snapshot?.save?.generation,
},'儲存本機世界'));
$('load-world').addEventListener('click',()=>call('/api/load',{},'載入本機磁碟世界'));
$('reset-world').addEventListener('click',async()=>{
  if(mutationPending||stateLoading)return;
  const before=snapshot;
  if(!before?.world&&!before?.save?.available&&!before?.save?.unreadable)return;
  if(!window.confirm('確定要刪除目前店家及整個測試世界嗎？\n'+
    '兩份本機磁碟存檔也會刪除，無法復原。'))return;
  if(!beginMutation('重置測試世界'))return;
  const button=$('reset-world');
  button.disabled=true;
  let outcome=null,responseData=null;
  try{
    const res=await fetch('/api/reset',{method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify({
        confirm:'RESET_LOCAL_TEST_WORLD',
        expectedWorldId:before.world?.worldId??null,
        expectedRevision:before.world?.revision??null,
        expectedGeneration:before.save?.generation??0,
      }),
    });
    const data=await res.json();
    responseData=data;
    outcome=mutationOutcome(res,data,true);
    if(outcome===null)throw Error('伺服器回應缺少有效重置結果');
    if(data.state)showState(data.state);
    if(!outcome){
      feedback('重置遭拒絕：'+rejectionReason(data),null,true);
      return;
    }
    selectedItemId=null;
    selectedUseId=null;
    lastPricingItemId=null;
    lastDiscardItemId=null;
    pendingShelfIndex=null;
    itemBackTab='stock';
    text('back-to-stock','［返回倉庫］');
    $('setup').open=true;
    selectTab('shop');
    feedback('已重置測試世界（清除 '+data.details.deletedSlots.length+
      ' 份磁碟存檔）。可以重新初始化世界並開店。');
  }catch(error){
    if(outcome===true)feedback('伺服器已確認重置完成，但畫面更新失敗。請重新整理確認狀態。',null,true);
    else if(outcome===false)feedback('重置遭拒絕：'+rejectionReason(responseData)+'；畫面更新失敗，請重新整理。',null,true);
    else feedback('重置結果未能確認：'+error.message+'。請重新整理確認狀態，勿直接重試。',null,true);
  }finally{
    endMutation();
    button.disabled=!snapshot?.world&&!snapshot?.save?.available&&
      !snapshot?.save?.unreadable;
  }
});
$('initialize').addEventListener('click',()=>call('/api/initialize',{},'初始化來源世界'));
$('open-shop').addEventListener('submit',async e=>{
  e.preventDefault();await call('/api/open-shop',{
    expectedRevision:snapshot?.world?.revision,
    ownerName:$('owner').value,shopName:$('shop-name').value,
  },'開店');
});
$('supply').addEventListener('click',()=>call('/api/supply',{
  expectedRevision:snapshot?.world?.revision,
  timespanSeconds:Number($('supply-seconds').value),
},'原版 PLUS 供貨子步驟'));
$('showcase-shelves').addEventListener('click',async event=>{
  const button=event.target.closest('button[data-shelf-index]');
  if(!button||button.disabled||!snapshot?.shop||!snapshot?.world)return;
  const shelf=Number(button.dataset.shelfIndex);
  if(!Number.isSafeInteger(shelf)||shelf<0||
     shelf>=snapshot.shop.showcasecount)return;
  if(button.dataset.shelfAction==='detail'){
    const target=sourceShelfItemTarget(snapshot,shelf);
    if(target)openItem(target.itemId,target);
    return;
  }
  if(button.dataset.shelfAction==='open'){
    selectedShelfIndex=shelf;
    pendingShelfIndex=shelf;
    selectTab('stock');
    return;
  }
  if(button.dataset.shelfAction==='remove'&&
     snapshot.shop.showcase[shelf]>0)
    await call('/api/showcase',{
      expectedRevision:snapshot.world.revision,itemId:0,per:100,shelf,
    },'第 '+(shelf+1)+' 架下架');
});
$('showcase-shelf').addEventListener('change',()=>{
  selectedShelfIndex=Number($('showcase-shelf').value);
  $('showcase-shelf').title=$('showcase-shelf').selectedOptions[0]?.textContent??'';
});
function selectedShelfRatio(){
  const selector=$('shelf-price-per').value;
  const raw=selector==='custom'?
    $('shelf-price-custom').value:selector;
  if(!/^[0-9]+$/.test(raw))return null;
  const n=Number(raw);
  return Number.isSafeInteger(n)&&n>=1&&n<=200?n:null;
}
function syncShelfCustomRatio(){
  $('shelf-custom-ratio').hidden=$('shelf-price-per').value!=='custom';
}
function syncShelfCalculatedPrice(){
  const base=catalogItem(snapshot,selectedItemId)?.basePrice;
  const ratio=selectedShelfRatio();
  const actual=Number.isSafeInteger(base)&&base>0&&ratio!==null?
    Math.trunc(base*ratio/100):null;
  $('shelf-price-direct').value=Number.isSafeInteger(actual)&&actual>0?
    String(actual):'';
}
$('shelf-price-per').addEventListener('change',()=>{
  syncShelfCustomRatio();
  syncShelfCalculatedPrice();
});
$('shelf-price-custom').addEventListener('input',syncShelfCalculatedPrice);
$('discard-options').addEventListener('change',()=>{$('discard-count').value='';});
$('discard-form').addEventListener('submit',async event=>{
  event.preventDefault();
  if(mutationPending||stateLoading)return;
  const itemId=selectedItemId;
  const raw=$('discard-count').value.trim();
  const count=Number(raw===''?$('discard-options').value:raw);
  const item=catalogItem(snapshot,itemId);
  const {verb,reviewed}=discardView(snapshot,item);
  const payload=discardPayload(snapshot,item,count);
  if(!payload){
    feedback(verb+'數量不正確或此商品不可'+verb+'。',null,true);
    return;
  }
  if(!confirm('確定'+verb+' '+item.name+' × '+number(count)+
    '？'+verb+'後無法復原，且不消耗行動時間。'+(reviewed?'實際數量由伺服器確認。':'')))return;
  await call('/api/discard',payload,verb+'：'+item.name,data=>{
    if(selectedItemId===itemId){$('discard-count').value='';$('discard-options').value='0';}
    const receipt=data?.details;
    if(data?.ok===true&&receipt?.source==='r4-frozen-item-t-no-guild.v1'&&receipt.itemId===itemId&&
       Number.isSafeInteger(receipt.discardedCount)&&receipt.discardedCount>0)
      text('feedback',verb+'完成：'+item.name+' × '+number(receipt.discardedCount)+'。');
  });
});
$('showcase-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const itemId=selectedItemId;
  if(!Number.isSafeInteger(itemId)||itemId<1||
     !(snapshot?.showcaseOffers??[]).some(x=>x.itemId===itemId)){
    feedback('此商品目前不可陳列。',null,true);
    return;
  }
  const ratio=selectedShelfRatio();
  const listedRaw=$('shelf-price-direct').value;
  const listedPrice=Number(listedRaw);
  const base=catalogItem(snapshot,itemId)?.basePrice;
  if(ratio===null||!/^[0-9]+$/.test(listedRaw)||
     !Number.isSafeInteger(listedPrice)||listedPrice<1||
     !Number.isSafeInteger(base)||base<1){
    feedback('請輸入 1～200 的整數比例，以及有效的整數售價。',null,true);
    return;
  }
  const computed=Math.trunc(base*ratio/100);
  const priceOverride=listedPrice===computed?0:listedPrice;
  await call('/api/showcase',{
    expectedRevision:snapshot?.world?.revision,
    itemId,per:ratio,
    ...(priceOverride?{priceOverride}:{}),
    shelf:Number($('showcase-shelf').value),
  },'陳列：'+(catalogItem(snapshot,itemId)?.name??'商品'));
});
async function advance(minutes){
  await call(snapshot?.reviewedTimeMode===true?'/api/advance-reviewed-time':'/api/advance-time',{
    expectedRevision:snapshot?.world?.revision,minutes,
  },'原版自然販售／快轉 '+minutes+' 分鐘');
}
document.querySelectorAll('[data-minutes]').forEach(button=>
  button.addEventListener('click',()=>advance(Number(button.dataset.minutes))));
$('advance-time-form').addEventListener('submit',async event=>{
  event.preventDefault();
  await advance(Number($('advance-minutes').value));
});
$('market-offers').addEventListener('click',event=>{
  const button=event.target.closest('button[data-market-buy]');
  if(!button||button.disabled)return;
  const itemId=Number(button.dataset.marketBuy);
  const offer=snapshot?.marketOffers?.find(row=>row.itemId===itemId);
  if(!offer||!offer.canBuy||offer.form?.available===false)return;
  const input=button.closest('tr')?.querySelector('input[data-market-count]');
  const preset=button.closest('tr')?.querySelector('select[data-market-preset]');
  const requested=Number(input?.value)||Number(preset?.value);
  if(!Number.isSafeInteger(requested)||requested<1){feedback('請指定購買數量',null,true);return;}
  call('/api/buy',{
    expectedRevision:snapshot.world.revision,itemId,
    requestedCount:requested,
    marketShelf:offer.shelf,expectedPrice:offer.price,
  },'來源市場進貨 #'+itemId+' '+offer.name,showMarketResultActions);
});
$('use-count-presets').addEventListener('change',()=>{
  $('use-count').value='';
  updateUseEstimate();
});
$('use-count').addEventListener('input',updateUseEstimate);
$('use-action-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const before=snapshot;
  const itemId=selectedItemId,useId=selectedUseId;
  const offer=before?.useOffers?.find(row=>
    row.itemId===itemId&&row.useId===useId);
  if(!offer?.canUse||currentTab!=='use'||!before?.world)return;
  const manual=$('use-count').value.trim();
  const requestedCount=Number(manual!==''?manual:$('use-count-presets').value);
  if(!Number.isSafeInteger(requestedCount)||requestedCount<1||
    (offer.firstUseOnly&&requestedCount!==1)){
    feedback('請輸入有效的執行次數。',null,true);
    return;
  }
  const submit=$('perform-use');
  submit.disabled=true;
  try{
    await call('/api/use',{
      expectedRevision:before.world.revision,itemId,useId,requestedCount,
    },'商品使用／製作：'+offer.useName,data=>{
      if(!data.details||!data.state)return;
      renderUseResult(data.details,offer,before.itemCatalog??[]);
      selectTab('use-result');
    });
  }finally{
    if(currentTab==='use')renderUseDetail(snapshot??before);
  }
});
async function refresh(){
  stateLoading=true;
  try{const res=await fetch('/api/state',{cache:'no-store'});
    if(!res.ok)throw Error('HTTP '+res.status);
    showState(await res.json());}
  catch(error){feedback('無法連線至本機 Node 服務：'+error.message,null,true);}
  finally{stateLoading=false;}
}
initSourceArtwork();
initSourceSceneFixtures();
selectTab(currentTab);refresh();
