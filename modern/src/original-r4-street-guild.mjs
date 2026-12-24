/** Guild side of one street: guild.cgi, guildbal.cgi and what a Turn does to them.
 *
 * Money and the generated name list belong to the street. The definitions are
 * shared by all streets, so a Turn that reads them receives them in its command.
 * Original order: inc-turn.cgi ReadGuild/ReadGuildData, period.cgi, MakeGuildFile,
 * WriteGuildData. Perl hash order is replaced by code order throughout.
 */
import {createHash} from 'node:crypto';
import {reviewR4GuildFee} from './original-r4-guild-period-fee.mjs';
const pins={guildSource:'6593aa8a3ae4a1695c2418f12a3776f0053454ac',guildsubSource:'4dee1edeeedf3b482b8786111e1e5d626095f8d5'};
const fail=m=>{throw new RangeError('R4 street guild: '+m)};
const reviews=new WeakMap();
const PREFIX="use utf8;\n$GUILDIDX_name=0;$GUILDIDX_dealrate=1;$GUILDIDX_feerate=2;%GUILD=(",SUFFIX=');1;';
export const EMPTY_GUILD_FILE=PREFIX+SUFFIX;
export const MAX_GUILDS=100;
export const GUILD_FIELDS=Object.freeze(['money','in','out','atk','def']);
export const isGuildCode=s=>typeof s==='string'&&/^[a-z]{1,10}$/.test(s);
// GetString cannot carry a quote or a backslash; ReadConfig escapes < > ".
export const isGuildShortname=s=>typeof s==='string'&&s!==''&&[...s].length<=60&&!/['"\\<>#\x00-\x1f\x7f]/.test(s)&&s.trim()===s;
const rate=n=>Number.isSafeInteger(n)&&n>=10&&n<=500;
const byCode=(a,b)=>a[0]<b[0]?-1:1;
export function reviewR4StreetGuild(sources){
  for(const [k,sha] of Object.entries(pins)){
    const s=sources?.[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const token=Object.freeze({committable:false});reviews.set(token,{fee:reviewR4GuildFee(sources)});return token;
}
export const isStreetGuildReview=r=>reviews.has(r);
export const guildFeeReview=r=>reviews.get(r)?.fee??null;

/** The definitions as a command carries them: [code,shortname,dealrate,feerate]. */
export function isGuildTurnInput(g){
  return g!==null&&typeof g==='object'&&!Array.isArray(g)&&Object.keys(g).sort().join(',')==='rebuild,rows'&&typeof g.rebuild==='boolean'&&
    Array.isArray(g.rows)&&g.rows.length<=MAX_GUILDS&&g.rows.every((r,i)=>Array.isArray(r)&&r.length===4&&isGuildCode(r[0])&&isGuildShortname(r[1])&&rate(r[2])&&rate(r[3])&&
      (i===0||g.rows[i-1][0]<r[0]));
}
export function parseGuildFile(text){
  if(typeof text!=='string'||!text.startsWith(PREFIX)||!text.endsWith(SUFFIX))fail('generated guild file');
  const rows=new Map();let body=text.slice(PREFIX.length,-SUFFIX.length),last='';
  while(body){
    const m=/^'([a-z]{1,10})'=>\['([^'\\\r\n\t]+)',(\d{2,3}),(\d{2,3}),\],/.exec(body);
    if(!m||m[1]<=last||!isGuildShortname(m[2])||!rate(Number(m[3]))||!rate(Number(m[4])))fail('generated guild row');
    last=m[1];rows.set(m[1],{shortname:m[2],dealrate:Number(m[3]),feerate:Number(m[4])});body=body.slice(m[0].length);
  }
  if(rows.size>MAX_GUILDS||writeGuildFile(rows)!==text)fail('canonical guild file');
  return rows;
}
export const writeGuildFile=rows=>PREFIX+[...rows].sort(byCode).map(([c,g])=>"'"+c+"'=>['"+g.shortname+"',"+g.dealrate+','+g.feerate+',],').join('')+SUFFIX;
/** A field a guild never had stays absent, as in the original hash. */
export function parseGuildLedger(text){
  if(typeof text!=='string'||text!==''&&!text.endsWith('\n'))fail('guild ledger rows');
  const rows=new Map();
  for(const line of text.split('\n').slice(0,-1)){
    const at=line.indexOf('\t'),code=line.slice(0,at),pairs=line.slice(at+1)===''?[]:line.slice(at+1).split('\t'),row={};
    if(at<1||!isGuildCode(code)||rows.has(code)||pairs.length%2)fail('guild ledger row');
    for(let i=0;i<pairs.length;i+=2){
      if(!GUILD_FIELDS.includes(pairs[i])||Object.hasOwn(row,pairs[i])||!/^(0|-?[1-9]\d*)$/.test(pairs[i+1])||!Number.isSafeInteger(Number(pairs[i+1])))fail('guild ledger field');
      row[pairs[i]]=Number(pairs[i+1]);
    }
    rows.set(code,row);
  }
  if(writeGuildLedger(rows,rows.keys())!==text)fail('canonical guild ledger');
  return rows;
}
/** WriteGuildData: one row for every guild that was loaded, no others. */
export const writeGuildLedger=(data,codes)=>[...codes].sort().map(c=>{
  const row=data.get(c)??{};
  return c+'\t'+GUILD_FIELDS.filter(k=>Object.hasOwn(row,k)).flatMap(k=>[k,row[k]]).join('\t')+'\n';
}).join('');
export function validateStreetGuildFiles({definitions,ledger}){
  const guilds=parseGuildFile(definitions),data=parseGuildLedger(ledger);
  return {guilds,data};
}
/** Reads here take shops with or without a guild; anything else is unreviewed. */
export const hasPlainGuildField=s=>s.guild===''||isGuildCode(s.guild);
export const isAbsentGuild=g=>[undefined,null,0,'',false].includes(g);
export function readStreetGuildFiles(world){
  const live=world?.period?.disk?.live;
  if(!live)return {guilds:new Map(),data:new Map()};
  return validateStreetGuildFiles({definitions:live['guild.cgi'].bytes,ledger:live['guildbal.cgi'].bytes});
}
export const streetGuildNames=world=>Object.fromEntries([...readStreetGuildFiles(world).guilds].map(([c,g])=>[c,g.shortname]));
/** The money rows a command leaves behind, checked against the rows before it. */
export function commandGuildFiles({world,ledger}){
  const {guilds}=readStreetGuildFiles(world),codes=[...parseGuildLedger(ledger).keys()];
  if(codes.join(',')!==[...guilds.keys()].sort().join(','))fail('command guild rows');
  return {definitions:null,ledger};
}
/** EditGuildMoney: a guild without a row is not given one. */
export function editGuildMoney(data,code,amount){
  const row=data.get(code);if(!row)return;
  if(amount>0)row.in=(row.in??0)+amount;
  if(amount<0)row.out=(row.out??0)-amount;
  row.money=(row.money??0)+amount;
  if(GUILD_FIELDS.some(k=>row[k]!==undefined&&!Number.isSafeInteger(row[k])))fail('guild money overflow');
}
/** MakeGuildFile. %GUILD keeps the old list until the next request. */
export function makeGuildFile({guilds,details,shops}){
  const logs=[];
  for(const [code,g] of [...guilds].sort(byCode))if(!details.has(code)){
    logs.push([1,0,'商會「'+g.shortname+'」已被消滅。']);
    shops=shops.map(s=>{if(s.guild!==code)return s;const {_so_e:_,...user}=s.user??{};return {...s,guild:'',user};});
  }
  for(const [code,g] of [...details].sort(byCode))if(!guilds.has(code))logs.push([1,0,'商會「'+g.shortname+'」被建立了。']);
  return {shops,logs};
}

/** The guild state of one Turn. input is null when nothing needs the definitions. */
export function beginStreetGuildTurn({reviewed,files,input}){
  if(!reviews.has(reviewed)||input!==null&&!isGuildTurnInput(input))fail('reviewed guild input required');
  const {guilds,data}=validateStreetGuildFiles(files);
  const details=input===null?null:new Map(input.rows.map(([c,shortname,dealrate,feerate])=>[c,{shortname,dealrate,feerate}]));
  const dissolved=new Set();let written=false;
  const make=shops=>{if(!details)fail('guild definitions required');written=true;return makeGuildFile({guilds,details,shops});};
  return Object.freeze({
    /** Head of period.cgi. The shared definition goes now; members learn at the next one. */
    openPeriod(){
      if(guilds.size&&!details)fail('guild definitions required');
      for(const code of guilds.keys()){
        const row=data.get(code)??{};data.set(code,row);row.in=0;row.out=0;
        if((row.money??0)<0)dissolved.add(code);
      }
    },
    /** Membership fee and the decay of attack and defence, once per member. */
    fee(shop){
      if(!shop.guild)return shop;
      // Perl creates the missing %GUILD entry here. The refresh below then finds a
      // new guild already listed, and a guild without a definition nameless.
      if(!guilds.has(shop.guild))guilds.set(shop.guild,{shortname:''});
      const code=shop.guild,amount=Math.trunc(shop.saleyesterday*(guilds.get(code)?.feerate??0)/1000);
      if(!Number.isSafeInteger(amount)||!Number.isSafeInteger(shop.money-amount))fail('membership fee');
      editGuildMoney(data,code,amount);
      const row=data.get(code)??{};data.set(code,row);
      row.atk=Math.trunc((row.atk??0)*24/25);
      row.def=Math.min(1000,Math.trunc((row.def??0)*9/10)+Math.trunc(amount/800));
      return {...shop,money:shop.money-amount};
    },
    closePeriod:shops=>details||guilds.size?make(shops):{shops,logs:[]},
    finish(shops){
      const result=input?.rebuild?make(shops):{shops,logs:[]};
      return {...result,dissolved:[...dissolved].sort(),files:{definitions:written?writeGuildFile(details):null,ledger:writeGuildLedger(data,guilds.keys())}};
    }
  });
}
