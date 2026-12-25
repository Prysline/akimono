/**
 * Source-reviewed CGI Turn() admission only. This is not a time command,
 * scheduler, lock, settlement, RNG authority or durable publication.
 */
import {streetSourcePins,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {reviewOriginalR4TimeSlices,projectOriginalR4TimeSlices} from './original-r4-time-slices.mjs';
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

// Only these exact entry points have been reviewed here. The dispatch key
// is a source-route identity resolved by the server, not a player clock input.
const requestReviews=new WeakMap();
const directRoutes=Object.freeze({
  index:['508b5cc8794fa9945c2e65a417d150f5fd2a394e',true],
  main:['f4c899ad28eb9a38445a60d3b050048f0a40528b',true],
  item:['9b4db56d6702d6b3475af0331fdcf1a27ed8d3c8',true],
  stock:['8465b8dd3c0d2ef8c81078b617806fcc9ed469ae',false],
  balance:['718143b91788fdc0551dcb974c2ae4a8a47f06e2',false],
  sweep:['720d950c288c44b2ac664193a7c9e96c5a2b18d0',false],
  'sweep-s':['cecf6b31bfb231ca4b98b37082076171b1e9577c',false],
  buy:['79ec6f92d873883dddc5e6442dcb4694638515d2',false],
  'buy-s':['6ba8df9a733ed16c490389414cd94934fe1185ca',false],
  'item-m':['7ec2c01829c20e78feec53a1ed410ad7254b21c7',false],
  'item-s':['bf895cb9c4672fe984cc9be352d52a856d3ac4e3',false],
  'sc-s':['0bada620cff769bed782707d61b87e48cce0a58c',false],
  new:['9f0a590a6f1d4e93d2534056a0dc96c4d5c80ba7',false],
});
const turnPin={turnSource:'b8a4980275f475a952846a8d6072fad45f8dff50'};
export function reviewOriginalR4RequestTurn({readSource,configSource,writeSource,turnSource,actionSource,routeSources}){
  const gate=reviewOriginalR4TurnTrigger({readSource,configSource,writeSource});
  if(typeof actionSource!=='string'||hash(actionSource)!=='4b75cd5dc0eabcd629b186e82c59e9c5e187614d'||
     typeof turnSource!=='string'||hash(turnSource)!==streetSourcePins(turnPin,streetProfileOf(turnPin,{turnSource})).turnSource)
    fail('dispatch or turn source drift');
  const order=['Lock();','DataRead();','ReadGuild();','ReadGuildData();','$now=$NOW_TIME+$TZ_JST-$DATE_REVISE_TIME;'];
  let at=-1;
  for(const marker of order){at=turnSource.indexOf(marker,at+1);if(at<0)fail('locked read order drift');}
  if(!routeSources||Object.keys(routeSources).length!==Object.keys(directRoutes).length)fail('complete reviewed route sources required');
  for(const [route,[pin,direct]] of Object.entries(directRoutes)){
    const source=Object.hasOwn(routeSources,route)?routeSources[route]:null;
    if(typeof source!=='string'||hash(source)!==pin)fail('entry source drift '+route);
    const call=source.indexOf('Turn();');
    if((call>=0)!==direct||(direct&&call>=source.indexOf('DataRead();')))fail('entry order drift '+route);
  }
  const partition=reviewOriginalR4TimeSlices({turnSource,configSource});
  const reviewed=Object.freeze({source:'r4-frozen-request-turn-plan.v1',committable:false});
  requestReviews.set(reviewed,{gate,partition});
  return reviewed;
}
export function projectOriginalR4RequestTurn({reviewed,route,nowSeconds,lasttimeMtime,lockedLastSeconds}){
  const review=requestReviews.get(reviewed);
  if(!review)fail('reviewed entry source required');
  if(typeof route!=='string'||!Object.hasOwn(directRoutes,route))fail('unreviewed entry route');
  if(!Number.isSafeInteger(nowSeconds)||nowSeconds<0)fail('exact observed integer seconds required');
  if(!directRoutes[route][1])return Object.freeze({directTurn:false,due:false,plan:null,committable:false});
  const gate=projectOriginalR4TurnTrigger({reviewed:review.gate,nowSeconds,lasttimeMtime});
  if(!gate.due)return Object.freeze({directTurn:true,due:false,plan:null,committable:false});
  // A stat mtime is NOT the clock read from play.cgi under the lock.
  // The caller must provide the separately observed locked DataRead value.
  // Existing planner intentionally rejects regression and excessive spans.
  const plan=projectOriginalR4TimeSlices({reviewed:review.partition,lastSeconds:lockedLastSeconds,nowSeconds});
  return Object.freeze({directTurn:true,due:true,plan,committable:false});
}
