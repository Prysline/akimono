/** B-50-specific play wire: explicit full 32/11 fields, one or zero shops.
 * Explicit stable-multi and signed settlement variants review wire only.
 * Older strict one-shop codec is unchanged. This does not authorize CAS.
 */
import {MAX_GOODS_ID,STANDARD_STREET_PROFILE,URON_STREET_PROFILE,WATLAS_STREET_PROFILE,goodsLength,isGoodsCount} from './platform/street-rule-profiles.mjs';
import {reviewR4DataWriteFiles} from './original-r4-data-write-files.mjs';
import {calculateSourceShopPoint} from './original-period-solo-sort.mjs';
import {projectDataReadIdentity} from './b-period-data-read-identity.mjs';
import {parseTownLine,serializeTownLine} from './original-r4-town-files.mjs';
import {parseWorldWholesaleLine} from './world-wholesale-codec.mjs';
import {readFile,writeFile,mkdir,lstat,realpath} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const reviews=new WeakSet(),fail=m=>{throw new RangeError('R4 period play: '+m)};
const textFields=new Set(['name','shopname','pass','comment','remoteaddr','guild','blocklogin','nocheckip']);
const safeText=(v,k)=>{if(typeof v!=='string'||/[\r\n,\t:]/.test(v))fail('invalid text '+k);return v};
function integer(v,k,min=0){
  const n=typeof v==='string'&&/^-?(0|[1-9]\d*)$/.test(v)?Number(v):v;
  if(!Number.isSafeInteger(n)||n<min)fail('invalid integer '+k);
  return n;
}
function decimal(v,crossPeriod=false){
  const s=String(v);
  const pattern=crossPeriod?/^(0|[1-9]\d*)(\.\d{1,20})?(e[+-]?\d{1,3})?$/:/^(0|[1-9]\d*)(\.\d{1,12})?$/;
  if(!pattern.test(s)||!Number.isSafeInteger(Math.trunc(Number(s)))||Number(s)<0)fail('invalid costtoday decimal');
  return s;
}
const fieldMin=(k,signedCash)=>k==='profitstock'||((k==='money'||k==='drmoney')&&signedCash)?-Number.MAX_SAFE_INTEGER:0;
function field(v,k,crossPeriod=false,signedCash=false){
  if(textFields.has(k)||crossPeriod&&k==='job')return safeText(v,k);
  if(k==='rankingyesterday'&&v==='')return '';
  if(k==='costtoday')return decimal(v,crossPeriod);
  return String(integer(v,k,fieldMin(k,signedCash)));
}
// The udon street counts its own noodles and names them. The owner's record is
// the last of the seven parts, so a name may hold a colon (split(/:/,...,7)).
const ownerCounters=new Set(URON_STREET_PROFILE.ownerCounters),ownerNames=new Set(URON_STREET_PROFILE.ownerTexts.filter(k=>k!=='_so_e'));
const segments=row=>{const a=row.split(':');return a.length>7?[...a.slice(0,6),a.slice(6).join(':')]:a;};
const plain=o=>o&&Object.getPrototypeOf(o)===Object.prototype;
function wireMap(m,k,crossPeriod=false){
  if(!plain(m)||Object.keys(m).length>(crossPeriod?MAX_GOODS_ID:1))fail('one-key item/user map '+k);
  return Object.entries(m).flatMap(([id,v])=>{
    if(k==='user'){
      if(crossPeriod&&ownerCounters.has(id)&&Number.isSafeInteger(v)&&v>=0)return [id,String(v)];
      if(crossPeriod&&ownerNames.has(id)&&typeof v==='string'&&v!==''&&!/[\r\n,\t]/.test(v))return [id,v];
      if(crossPeriod&&(!id||!v||['__proto__','constructor','prototype'].includes(id)))fail('invalid user map');
      return [safeText(id,k),safeText(v,k)];
    }
    const n=integer(id,k,1);if(n>MAX_GOODS_ID||crossPeriod&&String(n)!==id)fail('item ID');
    return [String(n),String(integer(v,k))];
  }).join(',');
}
function wireArray(a,k,n){
  if(!Array.isArray(a)||a.length!==n)fail('array size '+k);
  return a.map(v=>integer(v,k)).join(',');
}
// A rebellion can leave these below zero until the next settlement.
const stateMin=k=>k==='develop'||k==='safety'?-Number.MAX_SAFE_INTEGER:0;
const normalEvents=new Set(['boom-posyon','ken-sale','tate-sale','yoroi-sale','tue-sale','plusdown-yakusou','plusup-tetu','plusup-misuriru','plusup-oriharukon','happy','rebel','kill-ken','kill-yoroi','kill-tate','kill-tue']);
// Each street knows only its own EVENTs; the goods count tells the street here.
const streetEvents=new Map([URON_STREET_PROFILE,WATLAS_STREET_PROFILE].map(p=>[p.itemCount,new Set([...p.timedEvents,'rebel'])]));
const eventsOf=goods=>streetEvents.get(goods)??normalEvents;
function eventWire(events,goods){
  const normalEvents=eventsOf(goods);
  if(!plain(events)||Object.keys(events).length>normalEvents.size)fail('known EVENT map required');
  return Object.entries(events).flatMap(([code,until])=>{
    if(!normalEvents.has(code))fail('unreviewed EVENT '+code);
    return [code,String(integer(until,'EVENT expiry',1))];
  }).join(',');
}
function readEvents(line,goods){
  const normalEvents=eventsOf(goods);
  if(line==='')return {};
  const a=line.split(','),out={};if(a.length%2)fail('invalid EVENT pairs');
  for(let i=0;i<a.length;i+=2){if(!normalEvents.has(a[i])||Object.hasOwn(out,a[i]))fail('duplicate or unknown EVENT');out[a[i]]=integer(a[i+1],'EVENT expiry',1);}
  return out;
}
function sparseWire(world){
  const p=parseWorldWholesaleLine(world.wholesaleCsv,goodsLength(world.wholesale));
  if(!Array.isArray(world.wholesale)||!isGoodsCount(world.wholesale.length)||p.stock.some((v,i)=>v!==world.wholesale[i]))fail('sparse wholesale numeric view mismatch');
  return p.originalCsv;
}
export function reviewPeriodPlay(sources,{crossPeriod=false,ordinaryMultiShelf=false,twoShopSource=false,stableSingleSource=false,stableMultiSource=false,signedCash=false}={}){
  // Signed settlement is an explicit wire opt-in, including the separately
  // reviewed stable-multi layout. Neither option grants publication authority.
  if(typeof signedCash!=='boolean'||signedCash&&!crossPeriod)fail('explicit independent signed settlement cash wire review only');
  if(typeof twoShopSource!=='boolean'||twoShopSource&&crossPeriod)fail('isolated two-shop source review only');
  // New candidate is deliberately separate from every live account review.
  // Frozen new.cgi checks MAX_USER; DataWrite orders all active rows.
  // This reviews the source wire only, not registration/time/CAS.
  if(typeof stableMultiSource!=='boolean'||stableMultiSource&&
     (!crossPeriod||!ordinaryMultiShelf||twoShopSource||stableSingleSource))
    fail('explicit isolated stable multi-shop source review only');
  if(stableMultiSource&&!/\$MAX_USER\s*=\s*50;/.test(sources.configSource))
    fail('frozen registration capacity drift');
  // This opt-in only reviews canonical one-store wire with a source-assigned ID.
  // It does not grant registration, lifecycle commands, multi-shop time or CAS.
  if(typeof stableSingleSource!=='boolean'||stableSingleSource&&(!crossPeriod||twoShopSource))fail('isolated stable single-shop source review only');
  if(typeof crossPeriod!=='boolean'||typeof ordinaryMultiShelf!=='boolean'||ordinaryMultiShelf&&!crossPeriod)fail('explicit cross-period wire opt-in');
  // DataWrite joins the actual arrays; DataRead splits both full arrays.
  // This only extends ordinary disk encoding, not the single-shelf time gate.
  if(ordinaryMultiShelf&&(!sources.writeSource.includes('join(",",@{$DT->{showcase}})')||!sources.writeSource.includes('join(",",@{$DT->{price}})')||!sources.incFuncSource.includes('@DT{qw(showcase price)}=map{[split(/,/,$_)]}@list[0,1];')))fail('source showcase wire drift');
  const data=reviewR4DataWriteFiles(sources);
  const r=Object.freeze({shopFields:data.shopFields,stateFields:data.stateFields,committable:false,crossPeriod,ordinaryMultiShelf,...(signedCash?{signedCash:true}:{}),...(twoShopSource?{twoShopSource:true}:{}),...(stableSingleSource?{stableSingleSource:true}:{}),...(stableMultiSource?{stableMultiSource:true}:{})});reviews.add(r);return r;
}
function check(r){if(!reviews.has(r))fail('source review required')}
function sourceOrderedShops(world){
  const ids=new Set(),names=new Set(),nextid=integer(world.nextid,'nextid',1);
  const ranked=world.shops.map(s=>{
    if(!plain(s)||s.status!==1)fail('two-shop source requires active shops');
    const id=integer(s.id,'id',1),name=safeText(s.name,'name');
    if(!name||ids.has(id)||names.has(name)||id>=nextid)fail('ambiguous shop identity or nextid');
    ids.add(id);names.add(name);
    const prior=s.rankingyesterday===''?0:integer(s.rankingyesterday,'rankingyesterday');
    const point=calculateSourceShopPoint(Object.fromEntries(
      ['rank','profitstock','saletoday','taxtoday','paytoday','rankingcount'].map(k=>[k,integer(s[k],k,k==='profitstock'?-Number.MAX_SAFE_INTEGER:0)])));
    return {s,prior:prior!==0,point};
  });
  // SortDT prefers a prior ranking, then descending point. Stable ties retain
  // input row order; no artificial ID tie-break or cached point authority.
  return ranked.sort((a,b)=>Number(b.prior)-Number(a.prior)||b.point-a.point).map(x=>x.s);
}
export function serializePeriodPlay({reviewed,townReview,world}){
  check(reviewed);
  if(!plain(world)||!plain(world.events)||(!reviewed.crossPeriod&&Object.keys(world.events).length!==0)||!Array.isArray(world.shops)||world.shops.length>(reviewed.stableMultiSource?50:reviewed.twoShopSource?2:1))fail(reviewed.stableMultiSource?'reviewed stable multi active shop count required':reviewed.twoShopSource?'explicit empty EVENT and reviewed active shop count required':'explicit empty EVENT and zero/one active shop required');
  const lines=[String(integer(world.lasttime,'lasttime',1)),
    [integer(world.people,'people'),integer(world.nextid,'nextid',1),safeText(world.blockip,'blockip'),integer(world.taxRate,'taxRate'),reviewed.stateFields.map(k=>integer(world.state?.[k],k,stateMin(k))).join(':')].join(','),
    reviewed.crossPeriod?sparseWire(world):wireArray(world.wholesale,'wholesale',goodsLength(world.wholesale)),reviewed.crossPeriod?eventWire(world.events,world.wholesale?.length):'',serializeTownLine({reviewed:townReview,town:world.town}),'//'];
  for(const s of (reviewed.twoShopSource||reviewed.stableMultiSource?sourceOrderedShops(world):world.shops)){
    const shelves=integer(s.showcasecount,'showcasecount',1);
    if((reviewed.stableSingleSource||reviewed.stableMultiSource)&&integer(s.id,'id',1)>=integer(world.nextid,'nextid',1))fail('stable shop ID requires canonical nextid');
    if(s.status!==1||(!reviewed.twoShopSource&&!reviewed.stableSingleSource&&!reviewed.stableMultiSource&&integer(s.id,'id',1)!==1)||(reviewed.stableMultiSource&&integer(s.id,'id',1)<100)||integer(s.foundation,'foundation',1)<1||integer(s.money,'money',fieldMin('money',reviewed.signedCash))>1000000000||shelves>(reviewed.ordinaryMultiShelf?8:1))fail('unreviewed B50 shop');
    lines.push(reviewed.shopFields.map(k=>field(s[k],k,reviewed.crossPeriod,reviewed.signedCash)).join(','));
    lines.push([wireArray(s.showcase,'showcase',shelves),wireArray(s.price,'price',shelves),wireArray(s.item,'item',goodsLength(s.item)),...['itemyesterday','itemtoday','exp','user'].map(k=>wireMap(s[k],k,reviewed.crossPeriod))].join(':'));
  }
  return lines.join('\n')+'\n';
}
function readMap(s,k,crossPeriod=false){
  if(s==='')return {};
  const a=s.split(','),out={};
  if(a.length%2||a.length>(crossPeriod?2*MAX_GOODS_ID:2))fail('invalid map '+k);
  for(let i=0;i<a.length;i+=2){const id=a[i];if(!id||Object.hasOwn(out,id)||['__proto__','constructor','prototype'].includes(id))fail('invalid map '+k);out[id]=k==='user'?a[i+1]:integer(a[i+1],k);}
  wireMap(out,k,crossPeriod);return out;
}
/** The wholesale line may be shorter than the goods list. Its street is known
 * by itemCount, or by the goods of its shops, else it is the standard one. */
export function parsePeriodPlay({reviewed,townReview,bytes,itemCount=null}){
  check(reviewed);
  if(typeof bytes!=='string'||!bytes.endsWith('\n'))fail('invalid play bytes');
  const rows=bytes.slice(0,-1).split('\n');
  if(!(reviewed.stableMultiSource?rows.length>=6&&rows.length<=106&&rows.length%2===0:(reviewed.twoShopSource?[6,8,10]:[6,8]).includes(rows.length))||(!reviewed.crossPeriod&&rows[3]!=='')||rows[5]!=='//')fail('unreviewed play layout or EVENT');
  const h=rows[1].split(',');if(h.length!==5)fail('world header');
  const values=h[4].split(':');if(values.length!==11)fail('state fields');
  const goods=itemCount??(rows.length>7?rows[7].split(':')[2]?.split(',').length:STANDARD_STREET_PROFILE.itemCount);
  if(!isGoodsCount(goods))fail('goods count');
  const world={lasttime:integer(rows[0],'lasttime',1),people:integer(h[0],'people'),nextid:integer(h[1],'nextid',1),blockip:h[2],taxRate:integer(h[3],'taxRate'),state:Object.fromEntries(reviewed.stateFields.map((k,i)=>[k,integer(values[i],k,stateMin(k))])),wholesale:reviewed.crossPeriod?[...parseWorldWholesaleLine(rows[2],goods).stock]:rows[2].split(',').map(v=>integer(v,'wholesale')),events:reviewed.crossPeriod?readEvents(rows[3],goods):{},...(reviewed.crossPeriod?{wholesaleCsv:rows[2]}:{}),town:parseTownLine({reviewed:townReview,line:rows[4]}),shops:[]};
  for(let row=6;row<rows.length;row+=2){
    const cols=rows[row].split(',');if(cols.length!==32)fail('shop fields');
    const s=Object.fromEntries(reviewed.shopFields.map((k,i)=>[k,textFields.has(k)||reviewed.crossPeriod&&k==='job'||k==='rankingyesterday'&&cols[i]===''?cols[i]:k==='costtoday'?Number(decimal(cols[i],reviewed.crossPeriod)):integer(cols[i],k,fieldMin(k,reviewed.signedCash))]));
    const parts=segments(rows[row+1]);if(parts.length!==7)fail('shop segments');
    s.status=1;
    for(const [i,k] of ['showcase','price','item'].entries())s[k]=parts[i].split(',').map(v=>integer(v,k));
    for(const [i,k] of ['itemyesterday','itemtoday','exp','user'].entries())s[k]=readMap(parts[i+3],k,reviewed.crossPeriod);
    world.shops.push(s);
  }
  // Validate every parsed field with the same strict writer. Compare wire
  // except town hash ordering (semantic map, never Perl order equivalence).
  const canonical=serializePeriodPlay({reviewed,townReview,world}).split('\n');const raw=bytes.split('\n');
  canonical[4]=raw[4];
  if(reviewed.crossPeriod&&(rows.length===8||reviewed.stableMultiSource)){
    for(let row=6;row<rows.length;row+=2){
    // Numeric hash keys may be emitted in any Perl order; compare semantics,
    // not JS property enumeration order. Validate all pairs above first.
    const cols=canonical[row].split(','),sourceCols=raw[row].split(',');
    cols[reviewed.shopFields.indexOf('costtoday')]=sourceCols[reviewed.shopFields.indexOf('costtoday')];canonical[row]=cols.join(',');
    if(canonical[row]!==raw[row])fail('noncanonical play wire');
    const seg=segments(canonical[row+1]),original=segments(raw[row+1]);
    for(let i=3;i<7;i++)seg[i]=original[i];canonical[row+1]=seg.join(':');
    }
  }
  if(canonical.join('\n')!==bytes)fail('noncanonical play wire');
  return world;
}
async function rootFor(directory){
  const root=await realpath(directory);
  if(path.dirname(root)!==await realpath(os.tmpdir())||!path.basename(root).startsWith('akimono-r4-period-disk-'))fail('isolated sandbox required');
  return root;
}
async function noMarker(root){try{await lstat(path.join(root,'commit.cgi'));fail('pending commit requires recovery')}catch(e){if(e.code!=='ENOENT')throw e}}
export async function stagePeriodPlay({reviewed,townReview,directory,world}){
  const bytes=serializePeriodPlay({reviewed,townReview,world}),root=await rootFor(directory);await noMarker(root);
  const stage=path.join(root,'stage');await mkdir(stage,{recursive:true});if(!(await lstat(stage)).isDirectory())fail('real stage required');
  await writeFile(path.join(stage,'play.cgi'),bytes,{flag:'wx'});
  return {bytes,committable:false,worldStateWritten:false};
}
export async function readPeriodPlay({reviewed,townReview,directory}){
  const root=await rootFor(directory);await noMarker(root);
  const p=path.join(root,'play.cgi');if(!(await lstat(p)).isFile())fail('regular live play required');
  return parsePeriodPlay({reviewed,townReview,bytes:new TextDecoder('utf-8',{fatal:true}).decode(await readFile(p))});
}

/** B91 observation of the same strict, actual live read. Never repairs
 * the header, authorizes identity/allocation or exports the password index.
 * No permissive original parser is installed alongside the strict reader.
 */
export async function readPeriodPlayWithIdentity({identityReview,...args}){
  const world=await readPeriodPlay(args);
  const observedRows=world.shops.map(s=>({
    id:s.id,name:s.name,status:s.status,point:calculateSourceShopPoint(s),
  }));
  const identity=projectDataReadIdentity({review:identityReview,headerNextId:world.nextid,observedRows});
  return {world,identity};
}
