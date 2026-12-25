/** B50 original log calls (identity locale/money formatter) and actual RenewLog.
 * Explicit isolated source fixture, not a production logging/commit API.
 */
import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {readFile,writeFile,lstat,realpath,rename,open} from 'node:fs/promises';
import {constants as fsConstants} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {reviewStreetLogRenewal,projectStreetLogRenewal} from './b-period-street-log-renewal.mjs';
import {CORE_LOCK_RETRY,projectCheckedRenameAttempts,projectCheckedOpenAttempts} from './world-lock-contract.mjs';
import path from 'node:path';
import os from 'node:os';
const pins={log:'0f9143c49d1552233f27754e3937e1cdc2740f0a',period:'6183e88e9dd69a16606a1064c8084e9a1411dbd5',dsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
const reviews=new WeakSet(),stableReviews=new WeakSet(),streetReviews=new WeakMap();
const fail=m=>{throw new RangeError('R4 period log: '+m)};
export function reviewPeriodLog(sources,{stableSingleSource=false,includeReviewedStreetRenewal=false,profile=STANDARD_STREET_PROFILE}={}){
  if(typeof includeReviewedStreetRenewal!=='boolean')fail('explicit street log source opt-in');
  if(typeof stableSingleSource!=='boolean')fail('explicit stable source log identity');
  for(const [k,sha] of Object.entries(streetSourcePins(pins,profile))){
    const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const scales={};
  for(const block of sources.dsl.split(/^@@ITEM[ \t]*(?:#.*)?\r?\n/mi)){
    const id=block.match(/^\s*no\s+(\d+)\s*(?:#.*)?$/m)?.[1];
    const scale=block.match(/^\s*scale\s+([^\r\n#]+)/m)?.[1]?.trim();
    if(id&&scale)scales[id]=scale;
  }
  const r=Object.freeze({scales:Object.freeze(scales),committable:false});reviews.add(r);if(stableSingleSource)stableReviews.add(r);
  if(includeReviewedStreetRenewal){
    const lock=sources.lock;
    if(typeof lock!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(lock)+'\0').update(lock).digest('hex')!=='84382170f1b7f70348c4e2a91bf30b1d1043b964'||! /\$LOG_EXPIRE_TIME\s*=3600\*36;/.test(sources.config))fail('street renewal lock/expiry source drift');
    streetReviews.set(r,reviewStreetLogRenewal({log:sources.log,dragonLog:sources.dragonLog,turn:sources.turn}));
  }
  return r;
}
function check(r){if(!reviews.has(r))fail('source review required')}
function row(time,mode,id,msg){
  if(!Number.isSafeInteger(time)||time<1||![0,1,2].includes(mode)||!Number.isSafeInteger(id)||id<0||typeof msg!=='string'||/[\r\n\t]/.test(msg))fail('unreviewed log row');
  return [time,mode,id,msg].join('\t')+'\n';
}
/** Exact B50 one-shop/no-leader call order. Formatters are the same explicit
 * identity fixtures as the original probe, not real localization/currency.
 */
export function projectB50PeriodLogRows({reviewed,shop,town,result,nowSeconds,independentPeriod=false}){
  check(reviewed);
  if(result?.source!=='core-original-solo-period-phase-chain-no-world-commit'||result.nonCommittable!==true||(stableReviews.has(reviewed)?(!Number.isSafeInteger(shop?.id)||shop.id<100||(result.shop??result.closedShop)?.id!==shop.id||!independentPeriod):shop?.id!==1)||town.leader!==0||typeof independentPeriod!=='boolean'||(!independentPeriod&&shop.taxtoday!==0)||
     (independentPeriod&&(!Number.isSafeInteger(shop.taxtoday)||shop.taxtoday<0||result.town.in!==shop.taxtoday||(result.actualCloseEffect&&!stableReviews.has(reviewed))||result.dragonLogs!==undefined)))fail('reviewed B50 state required');
  const count=shop.rankingcount+1,p=result.prize,head='本次優勝';
  const scale=reviewed.scales[p.itemId];if(!scale)fail('source prize scale missing');
  const calls=[
    [1,0,'「今期の優勝店は'+shop.shopname+'さんでした。'+(count===1?'初優勝':count+'度目の優勝')+'おめでとうございます」'],
    [1,0,'「点数は'+result.pointsBefore+'点でした」'],
    [2,0,head+shop.shopname+'收到'+(p.index<5?'禮物卷':p.index===5?'機器人':'慶祝用品')],
    [0,shop.id,head+'作為'+p.itemName+'的獎品，獲得'+p.wanted+scale],
  ];
  if(p.discarded)calls.push([0,shop.id,'但是由於超過了最大持有數量，'+p.discarded+scale+'被丟棄了']);
  if(result.actualCloseEffect)calls.push([1,0,shop.shopname+(stableReviews.has(reviewed)?'因為沒有上線所以店鋪被關閉了。':'が経営者不在のため閉店しました。')]);
  calls.push(...(result.dragonLogs??[]));
  if(town.army+town.robina<10000)calls.push([2,0,'街の護衛軍が少ないため，治安が悪化しています。']);
  if(town.money+(independentPeriod?shop.taxtoday:0)-result.town.out<0)calls.push([2,0,'街資金が底をつき，街の護衛軍に給料を支払えないようです。']);
  for(const x of result.postTechLoss?.logs??[])calls.push([x[0],x[1],x[3]]);
  return calls.map(c=>row(nowSeconds,...c));
}
async function regular(p){const s=await lstat(p);if(!s.isFile())fail('regular log file required');return s}
async function maybeEntry(p){try{return await lstat(p)}catch(e){if(e.code==='ENOENT')return null;throw e}}
async function observeLog(p){
  const before=await maybeEntry(p);
  if(before===null)return null;
  if(!before.isFile()||before.nlink!==1||await realpath(p)!==p)fail('regular unlinked log observation required');
  const fd=await open(p,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW??0)|(fsConstants.O_NONBLOCK??0));
  try{
    const same=(a,b)=>a&&b&&['dev','ino','size','mtimeMs','ctimeMs','mode','nlink'].every(k=>a[k]===b[k]);
    if(!same(before,await fd.stat()))fail('log observation changed');
    const data=await fd.readFile();
    if(data.length!==before.size||!same(before,await fd.stat())||!same(before,await maybeEntry(p)))fail('log observation changed');
    return {text:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data),mtime:Math.floor(before.mtimeMs/1000)};
  }finally{await fd.close();}
}
// Only used by the opt-in isolated street adapter. The original checks
// existence after rename and retries failed syscalls, not the whole period.
async function checkedLogRename(from,to){
  const probes=[];
  for(let i=0;i<CORE_LOCK_RETRY.checkedRenameAttempts;i++){
    try{await rename(from,to)}catch{
      probes.push({renamed:false});
      await sleep(CORE_LOCK_RETRY.waitAfterFailedRenameMs);continue;
    }
    const sourceExists=Boolean(await maybeEntry(from)),destinationExists=Boolean(await maybeEntry(to));
    probes.push({renamed:true,sourceExists,destinationExists});
    if(!sourceExists&&destinationExists)return projectCheckedRenameAttempts(probes);
  }
  projectCheckedRenameAttempts(probes);fail('checked log rename failed');
}
async function checkedLogStage(file,bytes){
  const probes=[];let fd=null;
  for(let i=0;i<CORE_LOCK_RETRY.checkedOpenAttempts;i++){
    try{
      fd=await open(file,fsConstants.O_WRONLY|fsConstants.O_CREAT|fsConstants.O_TRUNC|(fsConstants.O_NOFOLLOW??0),0o600);
    }catch{
      probes.push(false);
      if(i+1<CORE_LOCK_RETRY.checkedOpenAttempts)await sleep(CORE_LOCK_RETRY.waitAfterFailedOpenMs);
      continue;
    }
    probes.push(true);break;
  }
  const observed=projectCheckedOpenAttempts(probes);
  if(observed.mode!=='success')fail('checked log stage open failed');
  try{await fd.writeFile(bytes,'utf8')}finally{await fd.close();}
  return observed;
}
async function renewReviewedStreetLog({review,root,stage,rows,nowSeconds}){
  const names=['log0','log1','log2'];
  const live=Object.fromEntries(await Promise.all(names.map(async n=>[n,await observeLog(path.join(root,n+'.cgi'))])));
  const target=path.join(stage,'log0.cgi'),prior=await observeLog(target);
  const effect=projectStreetLogRenewal({review,now:nowSeconds,expireSeconds:129600,live,stagedText:prior?.text??null,queue:rows});
  const observations=[];
  // A later failure never rolls back a completed live rename. No receipt or
  // automatic retry of RenewLog is produced by this isolated adapter.
  for(const op of effect.operations){
    if(op.kind==='rename-live'){
      observations.push({...op,checked:await checkedLogRename(path.join(root,op.from+'.cgi'),path.join(root,op.to+'.cgi'))});
    }else{
      observations.push({kind:op.kind,file:op.file,checked:await checkedLogStage(target,op.text)});
    }
  }
  const actualLive=Object.fromEntries(await Promise.all(names.map(async n=>[n,await observeLog(path.join(root,n+'.cgi'))])));
  const actualStage=await observeLog(target);
  for(const n of names)if(JSON.stringify(actualLive[n])!==JSON.stringify(effect.live[n]))fail('street log live readback mismatch');
  if((actualStage?.text??null)!==effect.stagedText)fail('street log stage readback mismatch');
  return {bytes:effect.stagedText,rotated:effect.rotated,queue:effect.queue,operations:effect.operations,observations,committable:false,worldStateWritten:false,atomic:false};
}
export async function renewPeriodLogDisk({reviewed,directory,rows,nowSeconds}){
  check(reviewed);
  const streetReview=streetReviews.get(reviewed);
  if(!Number.isSafeInteger(nowSeconds)||nowSeconds<1||!Array.isArray(rows)||(!streetReview&&!rows.length)||rows.some(s=>typeof s!=='string'||!/^\d+\t[012]\t\d+\t[^\r\n\t]*\n$/.test(s)))fail('explicit accumulated log rows required');
  const root=await realpath(directory);
  if(path.dirname(root)!==await realpath(os.tmpdir())||!path.basename(root).startsWith('akimono-r4-period-disk-'))fail('isolated sandbox required');
  const stage=path.join(root,'stage');if(!(await lstat(stage)).isDirectory())fail('real stage required');
  for(const n of streetReview?['commit.cgi']:['commit.cgi','stage/log0.cgi']){
    try{await lstat(path.join(root,n));fail('pending log or commit')}catch(e){if(e.code!=='ENOENT')throw e}
  }
  if(streetReview)return renewReviewedStreetLog({review:streetReview,root,stage,rows,nowSeconds});
  const [s0,s1,s2]=[0,1,2].map(n=>path.join(root,'log'+n+'.cgi'));
  await regular(s0);const old=await regular(s1);await regular(s2);
  const rotated=Math.floor(old.mtimeMs/1000)<nowSeconds-129600;
  let bytes=rows.join('');
  if(rotated){
    // Original RenewLog rotates live files BEFORE staging log0.
    await rename(s1,s2);await rename(s0,s1);
  }else bytes+=new TextDecoder('utf-8',{fatal:true}).decode(await readFile(s0));
  await writeFile(path.join(stage,'log0.cgi'),bytes,{flag:'wx'});
  return {bytes,rotated,committable:false};
}

/** Exact chronological calls in a single source command, then unshift as
 * the original PushLog does. No historical locale/hash equivalence. */
export function projectReviewedEventLogRows({reviewed,logs,nowSeconds}){
  check(reviewed);
  return logs.map(call=>{
    if(!Array.isArray(call)||![3,4,5].includes(call.length))fail('unreviewed EVENT log call');
    return row(nowSeconds,call[0],call[1],call.length===5?call[3]:call[2]);
  }).reverse();
}
// Rows of one several-shop Turn: each slice's settlement, then its EVENTs.
// The settlement keeps the Perl message ids so that it can be compared with the
// native run. Files that owners read carry the frozen zh_TW wording of them.
const settlementWording=[
  [/^「今期の優勝店は(.*)さんでした。(?:初優勝|\d+度目の優勝)おめでとうございます」$/,(_,shop)=>'「本次的優勝店鋪為'+shop+'。」'],
  [/^「点数は(-?\d+)点(?:で、2位との差は(-?\d+)点)?でした」$/,(_,point,gap)=>'「點數為'+point+'點'+(gap===undefined?'':'與第2名差了'+gap+'點')+'」'],
  [/^街の護衛軍が少ないため，治安が悪化しています。$/,()=>'由於街上幾乎沒有護衛軍，治安情況正在惡化。'],
  [/^街資金が底をつき，街の護衛軍に給料を支払えないようです。$/,()=>'看來街道資金已經用完了，付不起街道護衛軍的薪水了。'],
];
export function localizeSettlementMessage(text){
  for(const [pattern,words] of settlementWording)if(pattern.test(text))return text.replace(pattern,words);
  return text;
}
export function projectStreetTurnLogRows({reviewed,candidate}){
  check(reviewed);
  if(candidate?.source!=='r4-reviewed-street-turn-candidate.v1'||candidate.committable!==false)fail('street turn candidate required');
  return [...candidate.evidence.slices.flatMap(s=>[...(s.itemTurnLogs??[]),...(s.settlement?.logs??[]).map(([mode,id,text,...rest])=>[mode,id,localizeSettlementMessage(text),...rest]),...s.eventLogs]),...(candidate.guild?.logs??[])]
    .map(c=>row(candidate.nowSeconds,...c)).reverse();
}
export function projectCrossPeriodLogRows({reviewed,candidate}){
  check(reviewed);
  if(candidate?.source!=='r4-reviewed-cross-period-candidate.v1'||candidate.committable!==false||![0,1].includes(candidate.evidence.slices[0]?.dateupdate))fail('cross-period candidate required');
  const calls=[];
  for(const slice of candidate.evidence.slices){
    if(slice.dateupdate===1&&slice.preEvent.settlement){
      const {periodLogInput,settlement}=slice.preEvent;
      calls.push(...projectB50PeriodLogRows({reviewed,...periodLogInput,result:settlement,nowSeconds:candidate.nowSeconds,independentPeriod:true})
        .map(line=>{const [time,mode,id,text]=line.slice(0,-1).split('\t');return row(Number(time),Number(mode),Number(id),localizeSettlementMessage(text))}));
    }
    for(const call of slice.eventLogs){
      if(!Array.isArray(call)||![3,4,5].includes(call.length))fail('unreviewed EVENT log call');
      calls.push(row(candidate.nowSeconds,call[0],call[1],call.length===5?call[3]:call[2]));
    }
  }
  return calls.reverse();
}
