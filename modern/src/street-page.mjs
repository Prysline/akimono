/** The owner page of a street other than the standard one: its name, goods and
 * pictures, made from the street's own item file. Goods are drawn as plain
 * placeholders unless the street has an art folder; largeArt says its category
 * marks, signs and jobs are larger than the standard street's. The page
 * itself carries the standard street and reads these instead when present. */
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {normalizeLocalSourceText} from './local-source-text.mjs';
import {URON_STREET_PROFILE,WATLAS_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
const streets=[{profile:URON_STREET_PROFILE,itemFile:'../streets/uron/custom/inc-item-data.cgi',art:'../streets/uron/art/',page:page=>noodlePage(page)},
 {profile:WATLAS_STREET_PROFILE,itemFile:'../streets/watlas/custom/inc-item-data.cgi',art:'../streets/watlas/art/',largeArt:true,page:page=>seaPage(page)}];
const escape=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const colours=['#8a5a44','#5b7f3a','#3a6f96','#a8762a','#6d5a86','#5f6670'];
const picture=(width,height,colour,text)=>{
 const size=Math.floor(Math.min(height*.6,(width-4)/text.length));
 return {type:'image/svg+xml',bytes:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+
  '<rect x=".5" y=".5" width="'+(width-1)+'" height="'+(height-1)+'" rx="3" fill="'+colour+'" stroke="#3b2f25"/>'+
  '<text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="'+size+'" text-anchor="middle" dominant-baseline="central">'+escape(text)+'</text></svg>')};
};
/** Every listed picture must be the recorded file. */
function readArt(folder){
 const at=name=>new URL(folder+name,import.meta.url),pictures=new Map();
 for(const [name,{sha256}] of Object.entries(JSON.parse(readFileSync(at('manifest.json'),'utf8')).pictures)){
  const bytes=readFileSync(at(name));if(createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error('street picture changed: '+name);
  pictures.set(name,{type:name.endsWith('.gif')?'image/gif':'image/png',bytes});
 }
 return pictures;
}
function readStreet({profile,itemFile,art=null,largeArt=false}){
 const text=normalizeLocalSourceText(readFileSync(new URL(itemFile,import.meta.url),'utf8'));
 const {blocks,issues}=parseDsl(text,'custom/inc-item-data.cgi');
 const define=blocks.find(b=>b.kind==='DEFINE').fields,value=(b,k)=>b.fields[k]?.[0]?.value;
 const types=Array.from({length:profile.typeCount},(_,i)=>define['type'+(i+1)][0].value),jobs=define.job.map(j=>j.value.trim().split(/\s+/));
 const items=blocks.filter(b=>b.kind==='ITEM').map(b=>({id:Number(value(b,'no')),name:value(b,'name'),scale:value(b,'scale')??define.scale[0].value,info:(value(b,'info')??'').replace(/<[^>]*>/g,''),type:types.indexOf(value(b,'type'))+1}));
 if(issues.length||items.length!==profile.itemCount||items.some(i=>!i.name||!i.type)||jobs.map(j=>j[0]).sort().join()!==[...profile.jobs].sort().join())throw Error('street page source: '+profile.ruleModuleId);
 const pictures=new Map(),base='/assets/streets/'+profile.ruleModuleId+'/',colour=type=>colours[(type-1)%colours.length];
 for(const i of items)pictures.set(base+'item-no-'+i.id+'.png',picture(32,32,colour(i.type),i.name.slice(0,2)));
 types.forEach((name,i)=>{
  pictures.set(base+'item-type'+(i+1)+'.png',picture(16,16,colour(i+1),name[0]));
  pictures.set(base+'item-typesign'+(i+1)+'.png',picture(32,16,colour(i+1),name.slice(0,2)));
 });
 for(const [code,name] of jobs)pictures.set(base+'job/job'+code+'.gif',picture(32,48,'#7a4b3a',name.slice(0,2)));
 if(art){
  const made=readArt(art);
  for(const route of pictures.keys())if(!made.has(route.slice(base.length)))throw Error('street picture missing: '+route);
  for(const [name,file] of made)pictures.set(base+name,file);
 }
 // The names a voyage may report, by sea, for the picture beside the report.
 const found=profile.sailing?reviewSeaDiscoveries(text):null;
 return {pictures,data:{rule:profile.ruleModuleId,name:profile.streetName,...(largeArt?{largeArt:true}:{}),...(found?{discoveries:found}:{}),jobs:jobs.map(j=>j[0]),items:Object.fromEntries(items.map(i=>[i.id,[i.name,i.scale,i.info]]))}};
}
function reviewSeaDiscoveries(text){
 const from=text.indexOf('my @DISCOVER=('),to=text.indexOf('my @MYDIS=@{$DISCOVER',from),names={};
 const seas=from<0||to<0?[]:text.slice(from,to).split(/^\t{2}\[$/m).slice(1).map(part=>[...part.matchAll(/^\t{2}\['([^']+)','[^']+',\d+\],/gm)].map(m=>m[1]));
 seas.forEach((row,i)=>row.forEach((name,k)=>{names[name]=(i+1)+'-'+(k+1)}));
 if(seas.map(row=>row.length).join()!=='8,8,8,8,8,8'||Object.keys(names).length!==48)throw Error('sea discoveries');
 return names;
}
/** html is the approved owner page. Returns one page per street rule and the
 * extra picture routes; a rule without its own page uses html unchanged. */
// custom/inc-menu.cgi lists a hall after the news; custom/staff.cgi credits
// the makers of the udon street's rules and characters.
const replaceOnce=(page,from,to)=>{if(page.split(from).length!==2)throw Error('owner page changed: '+from.slice(0,60));return page.replace(from,()=>to)};
const noodlePage=page=>[
 ['［新聞］</button><button type="button" data-account-owner-target="account-library-open"','［新聞］</button><button type="button" data-account-owner-target="account-hall-open">［殿堂］</button><button type="button" data-account-owner-target="account-library-open"'],
 ['<div data-account-page="homes">','<div data-account-page="hall"><h3 class="section-title">● 殿堂</h3><button id="account-hall-open" type="button" disabled>殿堂</button>\n<section id="account-hall-panel" hidden aria-live="polite"></section></div>\n<div data-account-page="homes">'],
 ['MUTOYS</a>，商品アイコン：NAYUTA 様</dd>','MUTOYS</a></dd>\n<dt>烏龍麵蕎麥麵版本原作</dt><dd>ルミコ 様 ... <a href="http://rumiko.cside.tv/index.htm" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">SOLD OUT 番外地</a></dd>'],
 ['REFMAP 様 ... <a href="http://www.mogunet.net/~fsm/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">FIRST SEED MATERIAL</a>','みゎこ 様 ... <a href="http://sweetpunch.or.tv/akimono1/index.html" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Ｓｗｅｅｔ Ｐｕｎｃｈ</a>'],
].reduce((p,[from,to])=>replaceOnce(p,from,to),page);
// custom/inc-menu.cgi of the sea street adds a trade house and a dock: every
// street that sails has them.
const pane=(page,name)=>'<div data-account-page="'+page+'"><h3 class="section-title">● '+name+'</h3><button id="account-'+page+'-open" type="button" disabled>'+name+'</button>\n<section id="account-'+page+'-panel" hidden aria-live="polite"></section></div>\n';
const sailingPage=page=>[
 ['data-guest-shortcut="account-guest-church-open">［教堂］</button>','data-guest-shortcut="account-guest-church-open">［教堂］</button><button type="button" class="text-link" data-guest-shortcut="account-guest-tradehouse-open">［商館］</button>'],
 ['<button id="account-guest-church-open" type="button" disabled>教堂</button>','<button id="account-guest-church-open" type="button" disabled>教堂</button>\n<button id="account-guest-tradehouse-open" type="button" disabled>商館</button>'],
 ['<div id="account-guest-lord-page" hidden>','<div id="account-guest-tradehouse-page" hidden><h3 class="section-title">● 商館</h3><section id="account-guest-tradehouse-panel" hidden aria-live="polite"></section></div>\n<div id="account-guest-lord-page" hidden>'],
 ['data-account-owner-target="account-palace-open">［皇宮］</button>','data-account-owner-target="account-palace-open">［皇宮］</button><button type="button" data-account-owner-target="account-tradehouse-open">［商館］</button>'],
 ['data-account-owner-target="account-army-open">［傭兵所］</button>','data-account-owner-target="account-army-open">［傭兵所］</button><button type="button" data-account-owner-target="account-dock-open">［碼頭］</button>'],
 ['<div data-account-page="homes">',pane('tradehouse','商館')+pane('dock','碼頭')+'<div data-account-page="homes">'],
].reduce((p,[from,to])=>replaceOnce(p,from,to),page);
// custom/staff.cgi of the sea street credits its own makers.
const seaPage=page=>[
 ['MUTOYS</a>，商品アイコン：NAYUTA 様</dd>','MUTOYS</a></dd>\n<dt>圖示（商品）</dt><dd>みゎこ 様 ... <a href="http://www.momo.dyndns.org/~sweetpunch/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Ｓｗｅｅｔ Ｐｕｎｃｈ</a></dd>\n<dt>圖示（種類、專門店）</dt><dd>YOU 様 ... <a href="http://foryou.cside.com/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Net-you\'s Homepage</a></dd>'],
].reduce((p,[from,to])=>replaceOnce(p,from,to),page);
export function createStreetPages(html){
 const pages=new Map(),pictures=new Map(),source=html.toString('utf8');
 if(!source.includes('<html lang="zh-Hant">'))throw Error('owner page head changed');
 for(const street of streets){
  const {data,pictures:made}=readStreet(street);
  pages.set(data.rule,Buffer.from(street.page(street.profile.sailing?sailingPage(source):source).replace('<html lang="zh-Hant">',()=>'<html lang="zh-Hant" data-street="'+escape(JSON.stringify(data))+'">').replaceAll('標準街',()=>data.name)));
  for(const [route,file] of made)pictures.set(route,file);
 }
 return {pageOf:rule=>pages.get(rule)??html,pictures};
}
