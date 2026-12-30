// The cards of the open streets on the homepage.
// Presentation only: a card links to a street, the server decides who enters.
// One banner per street, 280 x 80 as in the approved homepage design. Every
// layout shows the whole banner, so a street needs a single picture.
const kinds=Object.freeze({
 'standard-street-source-v1':{name:'標準街',text:'用地圖採集材料，製作藥品、道具、武器和防具。第一次玩建議從這裡開始。',funds:'10 萬',banner:0},
 'uron-street-source-v1':{name:'烏龍麵街',text:'從一輛拖車起步，種田、捕魚、製麵，也能做出自己命名的麵。',funds:'20 萬',banner:2},
 'watlas-street-source-v1':{name:'海商街',text:'造船、組艦隊出海，尋找新城市與寶物，在各地建立商館。',funds:'20 萬',banner:1}
});
export const validStreet=id=>typeof id==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(id);
const states=['unbound','pending','committed','closed'];
/** Public rows carry no registrationState; an account's own rows do. */
export function describeStreets(rows){
 if(!Array.isArray(rows)||!rows.every(row=>validStreet(row?.operatingStreetId)&&(row.registrationState===undefined||states.includes(row.registrationState)))||
    new Set(rows.map(row=>row.operatingStreetId)).size!==rows.length)throw Error('invalid street directory');
 const order=[...rows].sort((a,b)=>Object.keys(kinds).indexOf(a.settingsVersionId)-Object.keys(kinds).indexOf(b.settingsVersionId)||(a.operatingStreetId<b.operatingStreetId?-1:1));
 return order.map(row=>{
  const kind=kinds[row.settingsVersionId]??{name:row.operatingStreetId,text:'',funds:'',banner:0};
  const same=order.filter(other=>other.settingsVersionId===row.settingsVersionId),place=same.indexOf(row);
  return {...kind,shop:row.shop??null,id:row.operatingStreetId,state:row.registrationState??null,paused:row.paused===true,
   name:kind.name+(same.length>1&&Object.hasOwn(kinds,row.settingsVersionId)?' '+(place<26?String.fromCharCode(65+place):place+1):''),
   text:place>0?'玩法和'+kind.name+' A 相同，店主和市場各自獨立。':kind.text};
 });
}
export function streetCard(street){
 const node=(tag,className,text)=>{const made=document.createElement(tag);if(className)made.className=className;if(text!==undefined)made.textContent=text;return made};
 const card=node('article','street-card'),banner=node('img','street-banner street-banner-'+street.banner),body=node('div','street-body'),title=node('div','street-title');
 card.dataset.streetId=street.id;
 banner.src='/platform/p05/street-'+street.banner+'.svg';banner.alt='';banner.width=280;banner.height=80;
 title.append(node('h3','',street.name));
 const owned=street.state==='committed',state=street.paused?'維護中':owned?'已開店':street.state===null?null:'尚未開店';
 if(state)title.append(node('span','street-state'+(owned&&!street.paused?' street-state-own':''),state));
 const shop=owned?street.shop:null;
 body.append(title);
 if(shop){
  const facts=node('dl','street-facts'),fact=(name,text,attention=false)=>{const row=node('div',attention?'street-attention':'');row.append(node('dt','',name),node('dd','',text));facts.append(row)};
  const idle=[shop.emptyShelves?shop.emptyShelves+' 個空著':'',shop.soldOutShelves?shop.soldOutShelves+' 個缺貨':''].filter(Boolean).join('、');
  fact('可用時間',shop.time);fact('資金','¥'+shop.money.toLocaleString('en-US'));
  fact('展示架',idle?shop.shelves+' 個，'+idle:shop.shelves+' 個都有貨',idle!=='');
  body.append(node('p','street-shop',shop.shopName),facts);
 }else body.append(node('p','',street.text));
 if(street.funds&&!owned)body.append(node('p','street-funds','開店資金 '+street.funds));
 if(street.state==='closed'&&!street.paused)body.append(node('p','street-funds','上一家店已經閉店，可以重新開店。'));
 if(street.paused)body.append(node('p','street-funds','暫時不能進入，請稍後再來。'));
 else{const go=node('a','street-go'+(owned?' street-go-own':''),owned?'進入店鋪':'前往街道');go.href='/street/'+street.id+'/';go.setAttribute('aria-label',(owned?'進入店鋪：':'前往街道：')+street.name);body.append(go)}
 card.append(banner,body);return card;
}
