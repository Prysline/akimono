/** The owner page of a street other than the standard one: its name, goods and
 * placeholder pictures, all made from the street's own item file. The page
 * itself carries the standard street and reads these instead when present. */
import {readFileSync} from 'node:fs';
import {parseDsl} from './parse-dsl.mjs';
import {normalizeLocalSourceText} from './local-source-text.mjs';
import {URON_STREET_PROFILE} from './uron-street-profile.mjs';
const streets=[{profile:URON_STREET_PROFILE,itemFile:'../streets/uron/custom/inc-item-data.cgi'}];
const escape=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const colours=['#8a5a44','#5b7f3a','#3a6f96','#a8762a','#6d5a86','#5f6670'];
const picture=(width,height,colour,text)=>{
 const size=Math.floor(Math.min(height*.6,(width-4)/text.length));
 return {type:'image/svg+xml',bytes:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+
  '<rect x=".5" y=".5" width="'+(width-1)+'" height="'+(height-1)+'" rx="3" fill="'+colour+'" stroke="#3b2f25"/>'+
  '<text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="'+size+'" text-anchor="middle" dominant-baseline="central">'+escape(text)+'</text></svg>')};
};
function readStreet({profile,itemFile}){
 const {blocks,issues}=parseDsl(normalizeLocalSourceText(readFileSync(new URL(itemFile,import.meta.url),'utf8')),'custom/inc-item-data.cgi');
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
 return {pictures,data:{rule:profile.ruleModuleId,name:profile.streetName,jobs:jobs.map(j=>j[0]),items:Object.fromEntries(items.map(i=>[i.id,[i.name,i.scale,i.info]]))}};
}
/** html is the approved owner page. Returns one page per street rule and the
 * extra picture routes; a rule without its own page uses html unchanged. */
export function createStreetPages(html){
 const pages=new Map(),pictures=new Map(),source=html.toString('utf8');
 if(!source.includes('<html lang="zh-Hant">'))throw Error('owner page head changed');
 for(const street of streets){
  const {data,pictures:made}=readStreet(street);
  pages.set(data.rule,Buffer.from(source.replace('<html lang="zh-Hant">',()=>'<html lang="zh-Hant" data-street="'+escape(JSON.stringify(data))+'">').replaceAll('標準街',()=>data.name)));
  for(const [route,file] of made)pictures.set(route,file);
 }
 return {pageOf:rule=>pages.get(rule)??html,pictures};
}
