/** Versioned bounded local time-command entropy, shared by live/replay later.
 * Unit-millionth source samples retain reviewed arithmetic; lottery integer
 * draws use the complete source range. No claim of native Perl PRNG identity.
 */
import {MAX_SOURCE_TURN_SLICES,sourceTimeDuration} from './r4-source-time-duration.mjs';
import {createHash} from 'node:crypto';
import {LOTO_RANGE} from './original-b58-loto-startfunc.mjs';
export const R4_TIME_DRAW_POLICY='akimono.r4.time-draws.v1';
const fail=s=>{throw new RangeError('R4 time RNG: '+s)};
const int=n=>Number.isSafeInteger(n)&&n>=0;
export const R4_CROSS_PERIOD_DRAW_POLICY='akimono.r4.cross-period-draws.v1';
export function createR4TimeDraws(args){
  return createDraws(args,R4_TIME_DRAW_POLICY,221);
}
export function createR4CrossPeriodDraws(args){
  return createDraws(args,R4_CROSS_PERIOD_DRAW_POLICY,225*MAX_SOURCE_TURN_SLICES);
}
// Up to 50 shops: 121 sale draws and one decay each, prizes, city, market and
// EVENT draws, where a lottery alone may take 50 tickets per shop.
export const R4_STREET_DRAW_POLICY='akimono.r4.street-draws.v1';
/** The most any listed street asks for: 175, and 100 lots of the udon street. */
export const MAX_STREET_DRAWS_PER_SHOP=275;
export function createR4StreetDraws(args,drawsPerShop=175){
  if(!int(drawsPerShop)||drawsPerShop>MAX_STREET_DRAWS_PER_SHOP)fail('draws per shop');
  return createDraws(args,R4_STREET_DRAW_POLICY,(50*drawsPerShop+400)*MAX_SOURCE_TURN_SLICES);
}
function createDraws({world,minutes,exactSeconds},policy,budget){
  const duration=sourceTimeDuration({minutes,exactSeconds});
  if(typeof world?.worldId!=='string'||!world.worldId||world.worldId.length>200||!int(world.revision)||!int(world.nowSeconds))fail('bounded server world/command identity');
  const prefix=JSON.stringify([policy,world.worldId,world.revision,world.nowSeconds,duration.identity]);
  const sample=(index,range)=>{
    if(!int(index)||index>=budget||![1000000,LOTO_RANGE].includes(range))fail('source draw index or range');
    const limit=Math.floor(2**48/range)*range;
    for(let nonce=0;nonce<100;nonce++){
      const n=createHash('sha256').update(prefix+'|'+index+'|'+range+'|'+nonce).digest().readUIntBE(0,6);
      if(n<limit)return n%range;
    }
    fail('source draw rejection budget exhausted');
  };
  return Object.freeze({policy,
    unit:index=>sample(index,1000000),
    lottery:index=>Object.freeze({range:LOTO_RANGE,result:sample(index,LOTO_RANGE)})});
}
