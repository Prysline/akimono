import {parseDsl} from './parse-dsl.mjs';
const fail=m=>{throw new RangeError('street prizes: '+m);};
const prizeReviews=new WeakSet();
/** The four tables of UpdateTodayPrize: places 1, 2, 3, then 10, 20, ... */
export function reviewStreetPrizes({itemDsl,model,limits,sizes}){
 const from=itemDsl.indexOf('my @TOP123=('),to=itemDsl.indexOf('TopGetItem($DT[0]',from);
 if(from<0||to<from||limits?.length!==model.items.length)fail('prize tables');
 const tables=[[]];
 for(const line of itemDsl.slice(from,to).split('\n')){
  if(/^\t{3}\],\s*$/.test(line)){tables.push([]);continue;}
  const m=/^\s*\['([^']+)',\s*\[\[@@ITEMNO "([^"]+)", (\d+)\],/.exec(line);if(!m)continue;
  const item=model.items.find(i=>i.name===m[2]);if(!item)fail('prize goods '+m[2]);
  tables.at(-1).push(Object.freeze({label:m[1],itemId:item.id,itemName:item.name,count:Number(m[3]),limit:limits[item.id-1].limit}));
 }
 tables.pop();
 if(tables.map(t=>t.length).join()!==sizes)fail('prize table sizes');
 const blocks=parseDsl(itemDsl,'custom/inc-item-data.cgi').blocks,common=blocks.find(b=>b.kind==='DEFINE').fields.scale?.at(-1)?.value??'',scales=[];
 for(const b of blocks)if(b.kind==='ITEM')scales[Number(b.fields.no[0].value)-1]=b.fields.scale?.at(-1)?.value??common;
 const review=Object.freeze({tables:Object.freeze(tables.map(Object.freeze)),scales:Object.freeze(scales)});
 prizeReviews.add(review);return review;
}
export const isStreetPrizes=r=>prizeReviews.has(r);
