/** E master session authority. D owner sessions remain independent.
 * Tokens are returned only to trusted transport; no token persistence.
 * Process restart revokes every session, not any account or shop binding.
 */
import {createHash,randomBytes} from 'node:crypto';
const fail=code=>{throw Object.assign(new Error(code),{code})};
const tokenFormat=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
const ttl=8*60*60*1000,maxSessions=1024;
export function createMasterSessions({accounts,clock=Date.now}={}){
 if(typeof accounts?.authenticate!=='function'||typeof accounts?.readAccount!=='function'||typeof clock!=='function')throw new TypeError('trusted master account store required');
 const sessions=new Map();let closed=false,last=0;
 function now(){
  const n=clock();
  if(!Number.isSafeInteger(n)||n<0||n>Number.MAX_SAFE_INTEGER-ttl)fail('MASTER_SESSION_CLOCK_INVALID');
  last=Math.max(last,n);return last;
 }
 function prune(at){for(const [key,row] of sessions)if(row.expiresAt<=at)sessions.delete(key)}
 function issue(accountId,at){
  const token=randomBytes(32).toString('hex'),key=digest(token);
  if(sessions.has(key))fail('MASTER_SESSION_COLLISION');
  const row=Object.freeze({accountId,expiresAt:at+ttl});
  sessions.set(key,row);
  return Object.freeze({...row,token});
 }
 async function login(credentials){
  if(closed)fail('MASTER_SESSION_CLOSED');
  const identity=await accounts.authenticate(credentials);
  if(closed)fail('MASTER_SESSION_CLOSED');
  if(!identity)return null;
  const at=now();prune(at);
  if(sessions.size>=maxSessions)fail('MASTER_SESSION_CAPACITY');
  if(!accounts.readAccount(identity.accountId))fail('MASTER_ACCOUNT_MISSING');
  return issue(identity.accountId,at);
 }
 /** Ends every session of the account, on all devices, and gives only the
  * caller a new one. null means that the current password was wrong. */
 async function changePassword(token,{currentPassword,newPassword}={}){
  const identity=resolve(token);
  if(!identity)fail('MASTER_SESSION_REQUIRED');
  const {accountId}=identity;
  if(!await accounts.changePassword({accountId,currentPassword,newPassword},()=>resolve(token)?.accountId===accountId))return null;
  if(closed)fail('MASTER_SESSION_CLOSED');
  endAccount(accountId);
  return issue(accountId,now());
 }
 /** Signs the account out everywhere. */
 function endAccount(accountId){for(const [key,row] of sessions)if(row.accountId===accountId)sessions.delete(key)}
 function resolve(token){
  if(closed||!tokenFormat(token))return null;
  const at=now();prune(at);
  const row=sessions.get(digest(token));
  if(!row||!accounts.readAccount(row.accountId))return null;
  return Object.freeze({accountId:row.accountId});
 }
 function logout(token){return !closed&&tokenFormat(token)?sessions.delete(digest(token)):false}
 function close(){closed=true;sessions.clear()}
 return Object.freeze({login,changePassword,resolve,endAccount,logout,close});
}
