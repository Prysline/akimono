/** Full commerce EXP tie policy: frozen DataRead reconstructs the hash,
 * UseItem updates one key then sorts keys by value. Use actual native Perl
 * tie order with a command-derived local replay seed; not historical PRNG
 * or historical CGI process hash identity. No client-provided permutation.
 */
import {MAX_GOODS_ID} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readNativePerlInterpreter} from './runtime-environment.mjs';
export const R4_USE_EXP_HASH_POLICY='akimono.r4.use-exp-hash-replay.v1';
const fail=s=>{throw new RangeError('R4 EXP hash: '+s)};
const reviewed=new WeakSet();
const pin=(text,sha)=>typeof text==='string'&&createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex')===sha;
export function reviewUseExpHash({useSource,readSource}){
  if(!pin(useSource,'1bf4537cc41e344c144d840d43175c4c232765bb')||
     !pin(readSource,'e7a8add7b0291901e71fe797783b664dff1568a0'))fail('frozen source drift');
  if(!useSource.includes('my @key=sort { $DT->{exp}{$a} <=> $DT->{exp}{$b} }keys(%{$DT->{exp}});')||
     !readSource.includes('@DT{qw(itemyesterday itemtoday exp)}=map{{split(/,/,$_)}}@list[3,4,5];'))fail('source hash semantics');
  const r=Object.freeze({policy:R4_USE_EXP_HASH_POLICY,committable:false});
  reviewed.add(r);return r;
}
const validInt=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function r4UseExpHashSeed({world,command}){
  if(typeof world?.worldId!=='string'||!world.worldId||world.worldId.length>200||
     !validInt(world.revision,0,Number.MAX_SAFE_INTEGER)||!validInt(world.nowSeconds,0,Number.MAX_SAFE_INTEGER)||
     command?.kind!=='use-item'||command.expectedRevision!==world.revision||
     !validInt(command.shopId,1,100)||!validInt(command.itemId,1,MAX_GOODS_ID)||
     !validInt(command.useId,0,100)||!validInt(command.requestedCount,1,Number.MAX_SAFE_INTEGER))fail('command identity');
  return '0x'+createHash('sha256').update(JSON.stringify([R4_USE_EXP_HASH_POLICY,world.worldId,world.revision,world.nowSeconds,command.shopId,command.itemId,command.useId,command.requestedCount])).digest('hex').slice(0,32);
}
const perl=[
  'use strict;use warnings;use JSON::PP;use Config;',
  'local $/;my $in=decode_json(<STDIN>);',
  'my %exp=split(/,/,join(",",map{@$_}@{$in->{entries}}));',
  'if(defined $in->{callbackAssignment}){$exp{62}=$in->{callbackAssignment};}',
  '$exp{$in->{target}}=$in->{value};',
  'print encode_json({interpreter=>"$^V/$Config{archname}",order=>[map{0+$_}sort{$exp{$a}<=>$exp{$b}}keys(%exp)]});',
].join('\n');
export function resolveR4UseExpOrder({review,world,command,records,exp,itemId,expectedInterpreter=null}){
  if(!reviewed.has(review)||itemId!==command.itemId)fail('source-reviewed order');
  const entries=Object.entries(records),keys=Object.keys(exp);
  if(entries.length>MAX_GOODS_ID||keys.length>MAX_GOODS_ID||entries.some(([k,v])=>!validInt(Number(k),1,MAX_GOODS_ID)||String(Number(k))!==k||!validInt(v,0,1000))||
     !validInt(exp[itemId],0,1000)||keys.some(k=>Number(k)!==itemId&&exp[k]!==records[k])||
     entries.some(([k,v])=>Number(k)!==itemId&&exp[k]!==v))fail('bounded EXP hash input');
  // For a self-target rumor failure, source writes #62 BEFORE the EXP
  // tail updates #65. Preserve that insertion order in the native hash,
  // rather than reconstructing a fresh hash from the post-callback map.
  let initialEntries=entries,callbackAssignment=null;
  if(command.itemId===65&&command.useId===0&&command.targetShopId===command.shopId){
    const before=world.shops?.find(s=>s.id===command.shopId)?.exp;
    if(!before||typeof before!=='object'||Array.isArray(before))fail('local target source EXP record');
    initialEntries=Object.entries(before);
    if(initialEntries.some(([k,v])=>!validInt(Number(k),1,MAX_GOODS_ID)||String(Number(k))!==k||!validInt(v,0,1000))||
       initialEntries.some(([k,v])=>k!=='62'&&records[k]!==v)||
       entries.some(([k,v])=>k!=='62'&&before[k]!==v))fail('local target callback changed unrelated EXP');
    if(records[62]!==before[62]){
      if(records[62]!==Math.max(0,(before[62]??0)-100))fail('local rumor defense EXP source effect');
      callbackAssignment=records[62];
    }
  }
  // D's current immutable play projection serializes numeric EXP keys
  // in Object.entries order; never silently substitute an unrelated wire.
  // Future multi-shop/native-wire formats must supply their own review.
  if(world.period?.disk){
    const rows=world.period.disk.live?.['play.cgi']?.bytes?.split('\n');
    const segment=rows?.[7]?.split(':')?.[5];
    if(world.shops?.length!==1||world.shops[0].id!==command.shopId||
       rows?.length!==9||segment!==initialEntries.flat().join(','))
      fail('canonical live EXP wire mismatch');
  }
  const interpreter=expectedInterpreter??readNativePerlInterpreter();
  const env={...process.env};
  for(const key of Object.keys(env))if(/^PERL/i.test(key))delete env[key];
  Object.assign(env,{PERL_HASH_SEED:r4UseExpHashSeed({world,command}),PERL_PERTURB_KEYS:'0'});
  let native;
  try{native=JSON.parse(execFileSync('perl',['-e',perl],{input:JSON.stringify({entries:initialEntries,callbackAssignment,target:itemId,value:exp[itemId]}),encoding:'utf8',env,timeout:3000,maxBuffer:4096,stdio:['pipe','pipe','pipe']}));}
  catch{fail('native Perl EXP helper unavailable');}
  if(native?.interpreter!==interpreter)fail('interpreter fingerprint mismatch');
  const order=native.order;
  if(!Array.isArray(order)||order.length!==keys.length||new Set(order).size!==keys.length||
     order.some((k,i)=>!validInt(k,1,MAX_GOODS_ID)||!Object.hasOwn(exp,k)||i>0&&exp[order[i-1]]>exp[k]))fail('invalid native EXP key order');
  return order.map(String);
}
