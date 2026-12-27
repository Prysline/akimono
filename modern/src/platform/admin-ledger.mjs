/** Which streets an administrator paused, what administrators did, and which
 * faults the platform met. Kept in
 * its own private directory with the same checked single-file store as the
 * shared street files. No password, address or game state belongs in here. */
import {createFileCommonStore} from './file-common-store.mjs';
const NAME='administration',KEEP=2000,KEEP_FAULTS=100,FAULT_PAUSE=300;
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join()===[...keys].sort().join();
const street=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const text=(s,max)=>typeof s==='string'&&s.isWellFormed()&&s.length<=max;
const entryKeys=['id','at','administrator','action','operatingStreetId','target','outcome','code'];
const validEntry=e=>exact(e,entryKeys)&&Number.isSafeInteger(e.id)&&e.id>0&&Number.isSafeInteger(e.at)&&e.at>=0&&
 text(e.administrator,64)&&/^[a-z][a-z-]{0,31}$/.test(e.action)&&(e.operatingStreetId===null||street(e.operatingStreetId))&&
 (e.target===null||text(e.target,128))&&['started','done','failed','unknown'].includes(e.outcome)&&(e.code===null||text(e.code,96));
const validFault=f=>exact(f,['source','operatingStreetId','code','firstAt','lastAt'])&&['request','street','time'].includes(f.source)&&
 (f.operatingStreetId===null||street(f.operatingStreetId))&&/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(f.code)&&[f.firstAt,f.lastAt].every(n=>Number.isSafeInteger(n)&&n>=0);
function check(state){
 if(!exact(state,['nextId','paused','entries','faults'])||!Array.isArray(state.faults)||state.faults.length>KEEP_FAULTS||!state.faults.every(validFault)||!Number.isSafeInteger(state.nextId)||!Array.isArray(state.paused)||!state.paused.every(street)||
    new Set(state.paused).size!==state.paused.length||!Array.isArray(state.entries)||state.entries.length>KEEP||!state.entries.every(validEntry)||
    state.entries.some((e,i)=>e.id>=state.nextId||(i>0&&e.id<=state.entries[i-1].id)))fail('INVALID_ADMIN_LEDGER');
 return state;
}
export function createAdminLedger({directory,mode,clock=()=>Math.floor(Date.now()/1000)}={}){
 const store=createFileCommonStore({directory,mode});
 let state;
 const save=next=>{store.write(NAME,{bytes:JSON.stringify(check(next)),mtime:clock()});state=next};
 try{
  if(mode==='create')save({nextId:1,paused:[],entries:[],faults:[]});
  else{
   const file=store.read(NAME);
   if(file.status!=='present')fail('INVALID_ADMIN_LEDGER');
   state=check(JSON.parse(file.bytes));
   // The process ended in the middle of these: nobody saw how they went.
   if(state.entries.some(e=>e.outcome==='started'))
    save({...state,entries:state.entries.map(e=>e.outcome==='started'?{...e,outcome:'unknown'}:e)});
  }
 }catch(error){try{store.close()}catch{/* keep the first reason */}throw error}
 const finish=(id,outcome,code=null)=>save({...state,entries:state.entries.map(e=>e.id===id?{...e,outcome,code}:e)});
 return Object.freeze({
  isPaused:id=>state.paused.includes(id),
  setPaused(id,paused){
   if(!street(id))fail('INVALID_STREET_SELECTION');
   const rest=state.paused.filter(s=>s!==id);save({...state,paused:paused?[...rest,id]:rest});
  },
  /** Newest first. */
  entries:()=>state.entries.map(e=>({...e})).reverse(),
  /** Written before the action starts, so none can happen without a trace. */
  async record({administrator,action,operatingStreetId=null,target=null},run){
   const id=state.nextId;
   save({...state,nextId:id+1,entries:[...state.entries,{id,at:clock(),administrator,action,operatingStreetId,target,outcome:'started',code:null}].slice(-KEEP)});
   let result;
   try{result=await run()}
   catch(error){const code=error?.publicCode??error?.code;finish(id,'failed',typeof code==='string'?code.slice(0,96):'PLATFORM_REQUEST_FAILED');throw error}
   finish(id,'done');return result;
  },
  /** Last seen first. */
  faults:()=>state.faults.map(f=>({...f})).sort((a,b)=>b.lastAt-a.lastAt),
  /** One row per kind of fault, written again only after a while: a fault that
   * repeats must not become load of its own. Only the code is kept, never the
   * message, which may name files. Noting must not fail what it watches. */
  noteFault(source,id,error){
   try{
    const code=[error?.code,error?.name].find(s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(s))??'UNKNOWN',now=clock();
    const operatingStreetId=street(id)?id:null,same=f=>f.source===source&&f.operatingStreetId===operatingStreetId&&f.code===code,old=state.faults.find(same);
    if(old&&now-old.lastAt<FAULT_PAUSE)return;
    save({...state,faults:[...state.faults.filter(f=>!same(f)),{source,operatingStreetId,code,firstAt:old?.firstAt??now,lastAt:now}].slice(-KEEP_FAULTS)});
   }catch{/* the action itself reports its own outcome */}
  },
  close:()=>store.close()
 });
}
