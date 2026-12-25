/** The shared guild definitions (COMMON_DIR/<code>.pl of the original) of all
 * streets, kept in one shared file, and their part in a street's Turn.
 * A Turn that dissolves guilds first leaves a mark naming the world revision it
 * is for. After a stop in between, that revision tells whether it was saved.
 * A founding leaves the same mark: its guild stays only if the founder was saved. */
import {isGuildCode,isGuildShortname,parseGuildFile,parseGuildLedger,MAX_GUILDS} from './original-r4-street-guild.mjs';
export const GUILD_DEFINITIONS_FILE='guilds';
const fail=m=>{throw new RangeError('guild definitions: '+m)};
const plain=o=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype;
const text=(s,max)=>typeof s==='string'&&[...s].length<=max&&!/[\x00-\x1f\x7f]/.test(s);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
/** code -> {mtime,name,shortname,dealrate,feerate,member,comment,appeal,needed,leadt,leader,url,officers} */
export const GUILD_TEXTS=Object.freeze({name:150,shortname:60,member:30,comment:150,appeal:600,needed:600,url:300});
/** The original stores a GIF each guild uploads. The user chose built-in emblems
 * instead (2026-12-25): a guild keeps the number of the one its leader picked.
 * Guilds founded before that have none. */
export const GUILD_EMBLEMS=12;
export const isGuildEmblem=n=>Number.isSafeInteger(n)&&n>=1&&n<=GUILD_EMBLEMS;
export function validateGuildDefinition(code,d){
  if(!isGuildCode(code)||!plain(d)||Object.keys(d).sort().filter(k=>k!=='emblem').join(',')!=='appeal,comment,dealrate,feerate,leader,leadt,member,mtime,name,needed,officers,shortname,url'||Object.hasOwn(d,'emblem')&&!isGuildEmblem(d.emblem)||
     !Object.entries(GUILD_TEXTS).every(([k,max])=>text(d[k],max)&&(k==='url'||d[k]!==''))||!isGuildShortname(d.shortname)||!natural(d.mtime)||
     ![d.dealrate,d.feerate].every(n=>natural(n)&&n>=10&&n<=500)||!/^[a-z0-9_]{1,64}$/.test(d.leadt)||!natural(d.leader)||d.leader<100||
     !plain(d.officers)||!Object.entries(d.officers).every(([street,id])=>/^[a-z0-9_]{1,64}$/.test(street)&&natural(id)&&id>=100))fail('definition '+code);
  return d;
}
export function readGuildDefinitions(port){
  const file=port.read(GUILD_DEFINITIONS_FILE);if(file.status!=='present')return new Map();
  const rows=JSON.parse(file.bytes);if(!plain(rows)||Object.keys(rows).length>MAX_GUILDS)fail('file');
  return new Map(Object.keys(rows).sort().map(code=>[code,validateGuildDefinition(code,rows[code])]));
}
export function guildDefinitionsFile(rows,mtime){
  if(rows.size>MAX_GUILDS)fail('too many guilds');
  return {bytes:JSON.stringify(Object.fromEntries([...rows].sort((a,b)=>a[0]<b[0]?-1:1).map(([c,d])=>[c,validateGuildDefinition(c,d)]))),mtime};
}
export const guildTurnRows=rows=>[...rows].map(([c,d])=>[c,d.shortname,d.dealrate,d.feerate]);
export function createGuildDissolution({port}){
  const mark='gdgone-'+port.streetCode;
  const without=codes=>{
    const rows=readGuildDefinitions(port),had=codes.filter(c=>rows.delete(c));
    return {...(had.length?{[GUILD_DEFINITIONS_FILE]:guildDefinitionsFile(rows,port.read(GUILD_DEFINITIONS_FILE).mtime)}:{}),[mark]:null};
  };
  return Object.freeze({
    resolve(revision){
      const f=port.read(mark);if(f.status!=='present')return;
      const m=JSON.parse(f.bytes);
      if(!plain(m)||!['codes,revision','codes,founded,revision'].includes(Object.keys(m).sort().join(','))||!natural(m.revision)||m.revision>revision||!Array.isArray(m.codes)||!m.codes.every(isGuildCode)||
         Object.hasOwn(m,'founded')&&!isGuildCode(m.founded))fail('dissolution mark');
      port.replace(without(revision>m.revision?m.codes:m.founded?[m.founded]:[]));
    },
    /** What a Turn of this world must be told, and the guilds it will end. */
    plan({world,settles}){
      const live=world.period.disk.live,loaded=parseGuildFile(live['guild.cgi'].bytes),rows=readGuildDefinitions(port);
      // inc-turn.cgi compares file times; a listed guild without a definition is
      // refreshed as the guild hall page does. The original's strict comparison
      // loses a guild founded in the very second of a Turn, so equal times refresh.
      const newest=Math.max(0,...[...rows.values()].map(d=>d.mtime)),rebuild=rows.size>0&&live['guild.cgi'].mtime<=newest||[...loaded.keys()].some(c=>!rows.has(c));
      if(!settles&&!rebuild||!loaded.size&&!rows.size&&!world.shops.some(s=>s.guild))return {input:null,ending:[]};
      const money=parseGuildLedger(live['guildbal.cgi'].bytes);
      return {input:{rows:guildTurnRows(rows),rebuild},ending:settles?[...loaded.keys()].filter(c=>(money.get(c)?.money??0)<0&&rows.has(c)):[]};
    },
    run({revision,ending=[],founded=null,mtime,commit}){
      if(!ending.length&&!founded)return commit();
      port.replace({...(founded?{[GUILD_DEFINITIONS_FILE]:founded.file}:{}),[mark]:{bytes:JSON.stringify({revision,codes:ending,...(founded?{founded:founded.code}:{})}),mtime}});
      const result=commit();
      port.replace(without(result.ok?ending:founded?[founded.code]:[]));
      return result;
    }
  });
}
