/** Files a street keeps beside the shared ones: the seas of a street that
 * sails in the street's own files, fleets and voyages in those of one shop.
 *
 * Rules name them without the ".cgi" the save uses. A street without such
 * files never has one of these names; the save layer checks that by the rule
 * the world names, so no other street can carry them. The names of fleets and
 * voyages end in the number of the fleet goods, which differs by street.
 */
import {SEA_COUNT,readSea,sailingOf} from './street-sailing.mjs';
const fail=m=>{throw new RangeError('street files: '+m);};
const SEA=/^sea[1-6]$/,SHOP=/^([1-9]\d{2,14})-(abi|exp)([1-9]\d{0,2})$/;
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const strip=n=>n.endsWith('.cgi')?n.slice(0,-4):n;
export const keepsStreetFiles=ruleModuleId=>sailingOf(ruleModuleId)!==null;
export const isStreetFileName=n=>SEA.test(strip(n));
/** A name some street could use; ofStreet says whether this one does. */
export const isShopFileName=n=>SHOP.test(strip(n));
const ofStreet=(sailing,name)=>{const m=SHOP.exec(name);return m&&sailing?.fleetIds.includes(Number(m[3]))?m:null;};
function validVoyage(text,trades){
 const v=text.split(',');
 if(!/^\d+$/.test(v[0])||!nat(Number(v[0])))return false;
 if(!trades)return v.length>=3&&v.length<=6&&/^[1-6]$/.test(v[1])&&/^[01]$/.test(v[2])&&v.slice(3).every(x=>/^\d{0,9}$/.test(x));
 return v.length===6&&/^1?$/.test(v[1])&&v[2]!==''&&v.slice(3).every(x=>/^\d{1,15}$/.test(x));
}
function validText(name,text,sailing){
 if(typeof text!=='string'||Buffer.byteLength(text)>2048||/[\r\0]/.test(text))return false;
 try{
  if(SEA.test(name)){readSea(text);return true;}
  const m=ofStreet(sailing,name);if(!m)return false;
  if(m[2]==='exp')return !text.includes('\n')&&validVoyage(text,sailing.goods.tradeFleets.includes(Number(m[3])));
  return sailing.readFleet(text)!==null;
 }catch{return false;}
}
/** One entry of streetLocalFiles, or of subdata. */
export const isStreetFile=(name,f)=>isStreetFileName(name)&&f.status==='present'&&validText(strip(name),f.bytes);
export const isShopFile=(name,f,ruleModuleId)=>isShopFileName(name)&&validText(strip(name),f.bytes,sailingOf(ruleModuleId));
/** What inc-admin-func.cgi writes for a new street, or nothing. */
export const openingStreetFiles=(ruleModuleId,nowSeconds)=>!keepsStreetFiles(ruleModuleId)?{}:
 {'sea1.cgi':{status:'present',bytes:sailingOf(ruleModuleId).openingSea(nowSeconds),mtime:nowSeconds}};
/** name to text, for the rules. */
export function readStreetFiles(world){
 if(!keepsStreetFiles(world?.streetId))return {};
 const disk=world.period?.disk,out={};
 for(const [n,f] of Object.entries(disk?.streetLocalFiles??{}))if(isStreetFileName(n))out[strip(n)]=f.bytes;
 for(const [n,f] of Object.entries(disk?.subdata??{}))if(isShopFileName(n))out[strip(n)]=f.bytes;
 return out;
}
/** The save after a command wrote these files; null deletes one. Files keep
 * the order of their names, so the same content is always the same save. */
export function writeStreetFiles({disk,streetId,written,nowSeconds}){
 if(!plain(written)||!nat(nowSeconds))fail('written files');
 const names=Object.keys(written);if(!names.length)return disk;
 if(!keepsStreetFiles(streetId)||!plain(disk?.streetLocalFiles))fail('street without such files');
 const sailing=sailingOf(streetId),street={...disk.streetLocalFiles},shops={...(disk.subdata??{})};
 for(const name of names){
  const file=name+'.cgi',bytes=written[name],into=SEA.test(name)?street:ofStreet(sailing,name)?shops:fail('name '+name);
  if(bytes===null){if(into===street)fail('a sea is never deleted');delete into[file];}
  else{if(!validText(name,bytes,sailing))fail('content of '+name);into[file]={...(into===street?{status:'present'}:{}),bytes,mtime:nowSeconds};}
 }
 const sorted=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:a>b?1:0));
 const {subdata:unused,...rest}=disk,{streetLocalFiles:replaced,...base}=rest;
 return {...base,...(Object.keys(shops).length?{subdata:sorted(shops)}:{}),streetLocalFiles:street};
}
export {SEA_COUNT};
