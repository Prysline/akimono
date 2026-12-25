/** B94: server-private, read-only bridge from E's bounded common
 * observation and D's authenticated committed box/directory to B59.
 * All inputs are trusted server evidence, never a client envelope.
 * No authentication, IO, lease, CAS, new clock, publisher or write plan.
 * Comparing observations is NOT a linearizable joint snapshot. D must
 * supply current owner/physical directory evidence and own publication.
 * Inbox is a potentially mutating read and deliberately excluded here.
 */
import {isStreetRule} from './platform/street-rule-profiles.mjs';
import {isDeepStrictEqual} from 'node:util';
import {projectVersionedPostal} from './b-account-postal-scope.mjs';
const fail=m=>{throw new RangeError('Observed postal read: '+m)};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const nonempty=s=>typeof s==='string'&&s.length>0;
const code=s=>typeof s==='string'&&/^[A-Za-z0-9_]+$/.test(s)&&!/[\r\n]/.test(s);
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const memberKeys=['operatingStreetId','worldId','ruleModuleId','lifecycleRevision','sourceStreetCode'];
const member=m=>exact(m,memberKeys)&&nonempty(m.operatingStreetId)&&nonempty(m.worldId)&&isStreetRule(m.ruleModuleId)&&nat(m.lifecycleRevision)&&m.lifecycleRevision>0&&code(m.sourceStreetCode);
function validateObservation(o){
 if(!exact(o,['point','directory','committable'])||o.committable!==false)fail('trusted E observation required');
 const p=o.point,d=o.directory;
 if(!exact(p,['namespace','version','digest'])||!nonempty(p.namespace)||p.namespace.length>128||!nat(p.version)||!hex(p.digest))fail('common publication point');
 if(!exact(d,['source','otherDir','streets','committable'])||d.committable!==false||!member(d.source)||
    !Array.isArray(d.otherDir)||!Array.isArray(d.streets)||d.otherDir.length!==d.streets.length||
    !Array.from(d.otherDir).every(code)||new Set(d.otherDir).size!==d.otherDir.length||
    !Array.from(d.streets).every(member)||new Set(d.streets.map(s=>s.worldId)).size!==d.streets.length||
    new Set(d.streets.map(s=>s.operatingStreetId)).size!==d.streets.length||
    d.streets.some((s,i)=>s.sourceStreetCode!==d.otherDir[i])||
    !d.streets.some(s=>isDeepStrictEqual(s,d.source)))fail('trusted ordered source identity');
 return {p,d};
}
export function projectObservedPostalRead({review,world,actor,body,before,after,committedBox,directory}={}){
 // Only normal source views without common writes. Never call the inbox
 // planner from a GET/read path or return its pre-publication result.
 if(!exact(body,['expectedRevision','command'])||!exact(body.command,body.command?.kind==='unread'||body.command?.kind==='sent'?['kind']:['kind','selection','title','msg'])||
    !['unread','sent','compose','confirm'].includes(body.command.kind))fail('read-only postal command');
 const {p,d}=validateObservation(before);validateObservation(after);
 if(!isDeepStrictEqual(before,after))fail('common observation changed');
 if(!exact(committedBox,['namespace','version','digest','box'])||
    committedBox.namespace!==p.namespace||committedBox.version!==p.version||committedBox.digest!==p.digest)fail('D committed point mismatch');
 if(world?.worldId!==d.source.worldId||actor?.worldId!==d.source.worldId)fail('source world mismatch');
 // D's world.streetId is not the E operating street or CGI MYDIR.
 // Only the observed sourceStreetCode enters the original adapter.
 if(directory?.status==='present'&&(!exact(directory,['status','namespace','version','otherDir','entries'])||
    directory.namespace!==p.namespace||directory.version!==p.version||!isDeepStrictEqual(directory.otherDir,d.otherDir)))fail('D directory observation mismatch');
 const commonScope={namespace:p.namespace,version:p.version,sourceStreetCode:d.source.sourceStreetCode};
 const common={...commonScope,worldId:world.worldId,streetId:world.streetId,revision:world.revision,
    nowSeconds:world.nowSeconds,sourceName:'box',box:committedBox.box,directory};
 const result=projectVersionedPostal({review,world,actor,commonScope,common,body});
 if(Object.hasOwn(result,'commonWrite')||Object.hasOwn(result,'expected')||result.submissionAvailable===true)fail('unexpected write capability');
 return result;
}
