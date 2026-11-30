/**
 * Source-reviewed CGI Turn() admission only. This is not a time command,
 * scheduler, lock, settlement, RNG authority or durable publication.
 */
import {createHash} from 'node:crypto';
export const R4_TURN_TRIGGER_SOURCE='r4-frozen-inc-func-turn-trigger';
const reviewedTokens=new WeakSet();
const fail=s=>{throw new RangeError('R4 original Turn trigger: '+s)};
const hash=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
export function reviewOriginalR4TurnTrigger({readSource,configSource,writeSource}){
  const pins=[[readSource,'e7a8add7b0291901e71fe797783b664dff1568a0'],[configSource,'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'],[writeSource,'203f33b37511e838800a45b84183af98fcf46e4c']];
  if(pins.some(([s,h])=>typeof s!=='string'||hash(s)!==h))fail('frozen source drift');
  const statements=['$NOW_TIME=time();','sub Turn','$DTlasttime=(stat(GetPath($LASTTIME_FILE)))[9];','return if !$DTlasttime;', "RequireFile('inc-turn.cgi') if $NOW_TIME-$DTlasttime>$UPDATE_TIME;"];
  let offset=-1;
  for(const s of statements){offset=readSource.indexOf(s,offset+1);if(offset<0)fail('source order drift '+s);}
  if(!/\$UPDATE_TIME\s*=\s*60\*5\s*;/.test(configSource)||
     !writeSource.includes('utime($DTlasttime,$DTlasttime,GetPath($LASTTIME_FILE));')||
     !readSource.includes('$DTlasttime=$DATA[$idx++];'))fail('clock source drift');
  const reviewed=Object.freeze({source:R4_TURN_TRIGGER_SOURCE,updateSeconds:300,committable:false});
  reviewedTokens.add(reviewed);
  return reviewed;
}
export function projectOriginalR4TurnTrigger({reviewed,nowSeconds,lasttimeMtime}){
  if(!reviewedTokens.has(reviewed))fail('reviewed source required');
  if(!Number.isSafeInteger(nowSeconds)||nowSeconds<0||
     (lasttimeMtime!==null&&(!Number.isSafeInteger(lasttimeMtime)||lasttimeMtime<0)))fail('exact observed integer seconds required');
  if(!lasttimeMtime)return Object.freeze({due:false,elapsedSeconds:null,reason:'missing-or-zero-lasttime'});
  const elapsedSeconds=nowSeconds-lasttimeMtime;
  return Object.freeze({due:elapsedSeconds>reviewed.updateSeconds,elapsedSeconds,
    reason:elapsedSeconds>reviewed.updateSeconds?'source-turn-required':'source-turn-not-required'});
}
