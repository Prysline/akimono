/** Seas, fleets and voyages of the sea street.
 *
 * The original keeps them as small text files, and so does the port:
 *   sea1 .. sea6            "Civ,Pir,Pro" and one line per trading town
 *   <shop>-abi<fleet goods> the ships of a fleet and what it can do
 *   <shop>-exp<fleet goods> a voyage under way; its fate is drawn at departure
 * A missing sea file reads as an unexplored sea. Nothing here has side effects.
 */
const fail=m=>{throw new RangeError('sea street: '+m);};
const int=Math.trunc;
export const SEA_COUNT=6;
export const SEA_NAMES=Object.freeze(['','歐洲','非洲','中東','印度','亞洲','新大陸']);
export const seaFile=n=>'sea'+n;
export const fleetFile=(shopId,itemId)=>shopId+'-abi'+itemId;
export const voyageFile=(shopId,itemId)=>shopId+'-exp'+itemId;

/** ReadSea: towns keep the order of the file. */
export function readSea(bytes){
 if(bytes===null||bytes===undefined)return {civ:0,pir:0,pro:0,towns:[]};
 const lines=bytes.split('\n');if(lines.pop()!==''||!lines.length)fail('sea file');
 const [civ,pir,pro]=lines[0].split(',').map(Number);
 const towns=lines.slice(1).map(line=>{
  const v=line.split(',');if(v.length!==6)fail('town row');
  return {until:Number(v[0]),name:v[1],finder:Number(v[2]),itemId:Number(v[3]),price:Number(v[4]),fleets:Number(v[5])};
 });
 if([civ,pir,pro].some(n=>!Number.isSafeInteger(n)||n<0||n>100)||towns.length>10||
  towns.some(t=>!t.name||[t.until,t.finder,t.itemId,t.price,t.fleets].some(n=>!Number.isSafeInteger(n)||n<0)))fail('sea values');
 return {civ,pir,pro,towns};
}
export const writeSea=({civ,pir,pro,towns})=>civ+','+pir+','+pro+'\n'+
 towns.map(t=>[t.until,t.name,t.finder,t.itemId,t.price,t.fleets].join(',')+'\n').join('');

/** Ability in the six seas, then bread, rum and seamen, for goods 5 to 11. */
const SHIPS=Object.freeze({
 5:[20,8,0,0,0,0,6,3,6],6:[12,20,8,0,0,0,10,5,10],7:[0,12,20,8,0,0,12,6,12],8:[0,0,12,20,8,0,14,7,14],
 9:[0,0,0,12,20,8,16,8,16],10:[0,0,0,0,12,20,18,9,18],11:[0,0,0,0,20,20,20,10,20]});
const FIRST_FLEET=Object.freeze({explore:26,trader:30,pirate:34,pros:34});
export const fleetGoods=job=>FIRST_FLEET[job]?[0,1,2,3].map(n=>FIRST_FLEET[job]+n):[];
export function readFleet(bytes){
 if(bytes===null||bytes===undefined)return null;
 const v=bytes.split(','),slots=v.slice(0,5),cut=slots.indexOf(''),numbers=v.slice(5).map(Number);
 const ships=(cut<0?slots:slots.slice(0,cut)).map(Number);
 if(v.length!==14||!ships.length||slots.slice(ships.length).some(x=>x!=='')||ships.some(s=>!SHIPS[s])||numbers.some(n=>!Number.isSafeInteger(n)||n<0))fail('fleet file');
 return {ships,ability:numbers.slice(0,6),bread:numbers[6],rum:numbers[7],seamen:numbers[8]};
}
/** inc-dock.cgi. picks counts the chosen ships by goods number.
 * Deliberate deviation, approved by the user on 2026-12-26: the original file
 * does not compile (a misplaced bracket) and counts the chosen ships in a
 * variable it never declares. This is what it was meant to do: a fleet at sea
 * cannot be changed, and a fleet has at most five ships. */
export class DockRefusal extends Error{constructor(code){super(code);this.code=code;}}
export function formFleet({shop,slot,picks,fleet,atSea}){
 const itemId=fleetGoods(shop.job)[slot];if(itemId===undefined)throw new DockRefusal('DOCK_JOB_REQUIRED');
 if(atSea)throw new DockRefusal('DOCK_FLEET_AT_SEA');
 const item=[...shop.item],ships=[],sums=Array(9).fill(0);
 for(const id of fleet?.ships??[])item[id-1]++;
 for(let id=5;id<=11;id++){
  const n=picks[id]??0;if(!Number.isSafeInteger(n)||n<0)fail('chosen ships');
  if(ships.length+n>5)throw new DockRefusal('DOCK_TOO_MANY_SHIPS');
  for(let k=0;k<n;k++){ships.push(id);SHIPS[id].forEach((v,i)=>{sums[i]+=v;});}
  item[id-1]-=n;if(item[id-1]<0)throw new DockRefusal('DOCK_SHIPS_NOT_OWNED');
 }
 item[itemId-1]=ships.length?1:0;
 if(!ships.length)return {itemId,item,bytes:null};
 if(['pirate','pros'].includes(shop.job)){sums[6]*=2;sums[7]*=4;sums[8]*=2;}
 return {itemId,item,bytes:[...Array.from({length:5},(_,i)=>ships[i]??''),...sums].join(',')};
}
/** inc-atlas.cgi: after each settlement the sea is forgotten a little, and
 * towns that ran out of goods close. A sea without towns stays as it is. */
export function settleSeas({files,nowSeconds,rand}){
 const logs=[],changed={};
 for(let n=1;n<=SEA_COUNT;n++){
  const sea=readSea(files[seaFile(n)]);if(!sea.towns.length)continue;
  sea.civ=Math.max(0,int(sea.civ-sea.civ/12-rand(5)));sea.pro=Math.max(0,int(sea.pro-sea.pro/12-rand(5)));
  sea.towns=sea.towns.filter(t=>{
   if(t.until>nowSeconds)return true;
   logs.push([2,0,'城市 '+t.name+' 產品見底了並失去了貿易價值。']);return false;
  });
  changed[seaFile(n)]=writeSea(sea);
 }
 return {files:changed,logs};
}
