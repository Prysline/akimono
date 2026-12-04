/** B32: private source effect bridge for D's sole GameCore reducer.
 * No file IO, revision increment, history, authentication or publication.
 * Call only with D's authenticated current committed snapshot; recompute
 * from the command on replay, never deserialize an externally supplied plan.
 */
import {isDeepStrictEqual} from 'node:util';
import {planAccountDwarfLocalMutation} from './b-account-dwarf-read.mjs';

const changedFields=['money','paytoday','saletoday','taxtoday','item'];
const fail=()=>{throw new RangeError('Account dwarf effect: full committed shop rows required');};
export function materializeAccountDwarfLocalEffect(input){
 const shops=input?.world?.shops;
 if(!Array.isArray(shops)||shops.some(s=>!s||!Number.isSafeInteger(s.id)||s.id<=0)||
    new Set(shops.map(s=>s.id)).size!==shops.length)fail();
 const plan=planAccountDwarfLocalMutation(input);
 if(!plan.ok)return plan;
 const {expected,streetWrite,commonWrite}=plan;
 if(commonWrite!==null||!isDeepStrictEqual(expected.shops,shops))fail();
 const active=shops.filter(s=>s.status===1);
 if(streetWrite.shops.length!==active.length)fail();
 const updates=new Map();
 for(let i=0;i<active.length;i++){
   const before=active[i],after=streetWrite.shops[i];
   if(after.id!==before.id||after.status!==1)fail();
   // All non-parcel fields, including identity and shelf state, must survive.
   const restored={...after};
   for(const key of changedFields)restored[key]=before[key];
   if(!isDeepStrictEqual(restored,before))fail();
   if(!streetWrite.dataWrite&&!isDeepStrictEqual(after,before))fail();
   updates.set(before.id,after);
 }
 // Preserve closed and other non-active rows, and the original ordering.
 // DataWrite is an original side-effect flag, not an equality optimization:
 // receive with an empty selection still requires DataWrite.
 const nextShops=structuredClone(shops.map(s=>updates.get(s.id)??s));
 return {ok:true,code:'DWARF_LOCAL_SOURCE_EFFECT',committable:false,
   expected,shops:nextShops,dataWrite:streetWrite.dataWrite,
   dwarfWrite:{bytes:streetWrite.dwarfBytes},commonWrite:null,
   stages:[...streetWrite.stages]};
}
