/** Forming fleets, compared with the corrected original inc-dock.cgi. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {DockRefusal,sailingOf} from '../src/street-sailing.mjs';
const {fleetGoods,formFleet,readFleet}=sailingOf('watlas-street');
const script=fileURLToPath(new URL('./original-perl/original-watlas-dock.pl',import.meta.url));
const REASONS={DOCK_FLEET_AT_SEA:/出港中/,DOCK_TOO_MANY_SHIPS:/5個以上/,DOCK_SHIPS_NOT_OWNED:/所持数/};
let seed=20050106;const next=n=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return Math.trunc(seed/4294967296*n)};
test('fleets, stock and refusals equal those of the corrected original',()=>{
 const runs=[];
 for(let k=0;k<1200;k++){
  const job=['explore','trader','pirate','pros'][k%4],slot=next(4),itemId=fleetGoods(job)[slot];
  const shop={id:100+next(5),job,item:Array.from({length:88},()=>next(6))};shop.item[itemId-1]=0;
  let file=null;
  if(k%3===0){const made=formFleet({shop:{...shop,item:shop.item.map(()=>5)},slot,picks:{[5+next(7)]:1+next(2),11:next(3)},fleet:null,atSea:false});file=made.bytes;shop.item[itemId-1]=1}
  const picks={};if(k%7){for(let n=next(5)+(k%11===0?3:1);n>0;n--){const id=5+next(7);picks[id]=Math.min(5,(picks[id]??0)+1)}}
  runs.push({shop,slot,itemId,file,picks,atSea:k%13===5});
 }
 const original=JSON.parse(execFileSync('perl',[script.replaceAll('\\','/')],{input:JSON.stringify(runs.map(r=>({shop:r.shop,fleet:r.itemId,file:r.file,atSea:r.atSea,
  boxes:Object.entries(r.picks).flatMap(([id,n])=>Array.from({length:n},(_,i)=>id+'_'+(i+1)))}))),encoding:'utf8',maxBuffer:1<<26}));
 const seen={formed:0,apart:0};
 runs.forEach((r,k)=>{
  let mine;try{mine=formFleet({shop:r.shop,slot:r.slot,picks:r.picks,fleet:readFleet(r.file),atSea:r.atSea})}catch(error){if(!(error instanceof DockRefusal))throw error;mine={code:error.code}}
  if(original[k].refused){assert.match(original[k].refused,REASONS[mine.code]??/(?!)/,String(k));seen[mine.code]=(seen[mine.code]??0)+1;return}
  assert.deepEqual({item:mine.item,file:mine.bytes},original[k],String(k));seen[mine.bytes===null?'apart':'formed']++;
 });
 for(const k of ['formed','apart',...Object.keys(REASONS)])assert.ok(seen[k]>=10,k+' '+seen[k]);
});
