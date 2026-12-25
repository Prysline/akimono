/** Public-state half of original membership/user.cgi repass.
 * CheckUserPass sets lastlogin; Standard Street FUNCINIT only adjusts the
 * transient purchase-time variable. Password, KDF and session are private
 * publisher effects. The command has no secret or client identity fields. */
import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
const reviewedTokens=new WeakSet();
const fail=()=>{throw new RangeError('R4 repass: exact reviewed active owner command required');};
const blob=s=>typeof s==='string'?createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex'):null;
export function reviewOriginalAccountPasswordChange({membershipSource,readSource,itemDsl}={},profile=STANDARD_STREET_PROFILE){
 if(blob(membershipSource)!=='8e817c535d4cd17e68d65f0e2f67846a344b5094'||
    blob(readSource)!=='e7a8add7b0291901e71fe797783b664dff1568a0'||
    blob(itemDsl)!==streetSourcePins({itemDsl:null},profile).itemDsl)fail();
 const token=Object.freeze({});reviewedTokens.add(token);return token;
}
export function isPasswordChangeCommand(command){
 const clocked=command&&Object.hasOwn(command,'observedAtSeconds');
 return command&&Object.keys(command).sort().join(',')===(clocked?'expectedRevision,kind,observedAtSeconds,shopId':'expectedRevision,kind,shopId')&&
   command.kind==='change-owner-password'&&Number.isSafeInteger(command.expectedRevision)&&command.expectedRevision>=0&&
   Number.isSafeInteger(command.shopId)&&command.shopId>=1&&
   (!clocked||(command.shopId>=100&&Number.isSafeInteger(command.observedAtSeconds)&&command.observedAtSeconds>=43200));
}
export function passwordChangeCommandClock({world,command}){
 if(!isPasswordChangeCommand(command)||command.expectedRevision!==world.revision||!Array.isArray(world.shops)||world.shops.length<1||world.shops.length>50)fail();
 const multi=world.shops.length>1,shop=world.shops.find(s=>s.id===command.shopId&&s.status===1);
 if(!shop||(!multi&&Object.hasOwn(command,'observedAtSeconds')))fail();
 if(multi&&(!Object.hasOwn(command,'observedAtSeconds')||command.observedAtSeconds<world.nowSeconds||
    command.observedAtSeconds<shop.foundation||command.observedAtSeconds<shop.lastlogin||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length||
    world.shops.some(s=>!Number.isSafeInteger(s.id)||s.id<100||s.status!==1||s.pass!=='')))fail();
 return {lasttimeSeconds:world.nowSeconds,observedAtSeconds:multi?command.observedAtSeconds:world.nowSeconds};
}
export function projectOriginalAccountPasswordChange({reviewed,world,command}={}){
 if(!reviewedTokens.has(reviewed))fail();
 const clock=passwordChangeCommandClock({world,command});
 const shops=world.shops.map(s=>s.id===command.shopId?{...s,lastlogin:clock.observedAtSeconds}:s);
 return {shops,receipt:{action:'change-owner-password',shopId:command.shopId}};
}
