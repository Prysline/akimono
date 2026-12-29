/** E browser transport. A trusted HTTPS ingress forwards the configured Host
 * to this loopback-only listener; it must not expose D private origins.
 * No D session issuance. Owner requests under /street/<id>/ are handed to the
 * street's own D handler in process; source time is delegated to D.
 */
import {createServer} from 'node:http';
import {isIP} from 'node:net';
import {isStreetSettingsVersion} from './street-rule-profiles.mjs';
import {createPasswordAttempts} from './password-attempts.mjs';
const cookie='__Host-akimono-master';
const fail=(status,code)=>{throw Object.assign(new Error(code),{status,publicCode:code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const street=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const selection=o=>{if(!exact(o,['operatingStreetId'])||!street(o.operatingStreetId))fail(400,'INVALID_STREET_SELECTION');return o};
function readCookie(req){
 const pairs=(req.headers.cookie??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookie+'='));
 if(pairs.length!==1)return null;
 const token=pairs[0].slice(cookie.length+1);
 return /^[a-f0-9]{64}$/.test(token)?token:null;
}
const setCookie=(res,token)=>res.setHeader('Set-Cookie',cookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(token?28800:0));
const inputError=new Set(['INVALID_MASTER_CREDENTIALS','INVALID_MASTER_PASSWORD_CHANGE','MASTER_PASSWORD_UNCHANGED','INVALID_STREET_SELECTION','INVALID_PLATFORM_REGISTRATION_BODY','INVALID_STREET_OPEN_REQUEST','INVALID_STREET_SERVE_REQUEST','INVALID_STREET_ACTIVATION_REQUEST','INVALID_STREET_TIME_REQUEST']);
const unavailable=new Set(['MASTER_AUTH_BUSY','MASTER_SESSION_CAPACITY','D_MANAGED_REGISTRATION_UNAVAILABLE','PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED','D_MANAGED_SERVER_PORTS_UNAVAILABLE','D_MANAGED_TIME_UNAVAILABLE','PLATFORM_OWNER_ENTRY_UNAVAILABLE','PLATFORM_LIVE_PORT_REVOKED']);
const conflict=new Set(['MASTER_LOGIN_UNAVAILABLE','MASTER_PASSWORD_CHANGE_CONFLICT','PLATFORM_REGISTRATION_INTENT_MISSING','PLATFORM_STREET_ALREADY_SERVING','STREET_INITIALIZATION_REQUIRED','STREET_NOT_ACTIVE','PLATFORM_SHOP_ALREADY_BOUND','PLATFORM_REGISTRATION_SCOPE_CHANGED']);
const forbidden=new Set(['PLATFORM_ADMIN_REQUIRED','PLATFORM_REGISTRATION_SCOPE_DENIED','PLATFORM_COMMITTED_BINDING_REQUIRED']);
const dRecovery=new Set(['ACCOUNT_PUBLICATION_UNCERTAIN','ACCOUNT_RECOVERY_REQUIRED']);
function safeError(error){
 if(error?.publicCode)return [error.status,error.publicCode];
 const c=error?.code;
 if(c==='MASTER_SESSION_REQUIRED')return [401,c];
 if(dRecovery.has(c))return [503,c];
 if(inputError.has(c))return [400,c];
 if(unavailable.has(c))return [503,c];
 if(conflict.has(c))return [409,c];
 if(forbidden.has(c))return [403,c];
 return [500,'PLATFORM_REQUEST_FAILED'];
}
async function readJson(req){
 if(req.headers['content-type']!=='application/json')fail(415,'JSON_REQUIRED');
 if(req.headers['content-encoding'])fail(415,'UNSUPPORTED_CONTENT_ENCODING');
 const len=req.headers['content-length'];
 if(len!==undefined&&(!/^\d+$/.test(len)||Number(len)>8192))fail(413,'BODY_TOO_LARGE');
 const chunks=[];let total=0;
 for await(const chunk of req){
  total+=chunk.length;
  if(total>8192){ // Do not retain or parse oversized input.
   fail(413,'BODY_TOO_LARGE');
  }
  chunks.push(chunk);
 }
 const bytes=Buffer.concat(chunks),raw=bytes.toString('utf8');
 if(!Buffer.from(raw,'utf8').equals(bytes))fail(400,'INVALID_JSON');
 try{return JSON.parse(raw)}catch{fail(400,'INVALID_JSON')}
}
function send(res,status,data){
 if(res.destroyed||res.writableEnded)return;
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 res.end(JSON.stringify(data));
}
/** F ingress must reserve the raw platform namespace before other routers,
 * with no URL rewriting. Unknown platform paths are rejected by E itself. */
export function isPlatformHttpRequest(req){
 const path=req.url;
 return typeof path==='string'&&(path==='/api/platform'||path.startsWith('/api/platform/')||path.startsWith('/api/platform?'));
}
/** Owner pages and their API live below one exact street prefix, so each
 * street has its own cookie path. Same no-rewriting rule as above. */
export function isPlatformStreetRequest(req){
 return typeof req.url==='string'&&req.url.startsWith('/street/');
}
const streetRoute=/^\/street\/(street-[a-z0-9][a-z0-9-]{0,62})(\/(?:api\/account\/.*)?)$/;
/** One endpoint instance per platform service. The trusted F ingress owns TLS,
 * listener bounds/timeouts and non-platform routing; E owns all platform
 * authentication, admission, dispatch and managed-handle lifecycle. */
export function createPlatformHttpEndpoint({platform,publicOrigin,resolveAdministrator=()=>null,sendOwnerPage=null}={}){
 const origin=new URL(publicOrigin);
 if(origin.protocol!=='https:'||origin.origin!==publicOrigin||typeof resolveAdministrator!=='function'||!platform)throw new TypeError('explicit HTTPS origin and platform required');
 const handles=new Map(),adminBusy=new Set();let inflight=0,closing=false,stopPromise,drained;
 // Bounded fixed-window counters. Never trust forwarded client headers.
 let last=0;
 function createLimit(perClient,total){
  const buckets=new Map();let epoch=0,globalCount=0;
  return ip=>{
   const now=Math.max(last,Date.now());last=now;
   const window=Math.floor(now/60000);
   if(window!==epoch){epoch=window;buckets.clear();globalCount=0}
   const count=buckets.get(ip)??0;
   if(globalCount>=total||count>=perClient||(!buckets.has(ip)&&buckets.size>=256))fail(429,'PLATFORM_RATE_LIMIT');
   buckets.set(ip,count+1);globalCount++;
  };
 }
 // One game action issues several reads, so play has its own larger window
 // and cannot exhaust the master account and administration budget.
 const limit=createLimit(60,240),playLimit=createLimit(300,1200);
 // Separate smaller bound on password KDF admission; shared with all clients.
 const authTimes=[];
 function authLimit(){
  const now=Math.max(last,Date.now());last=now;
  while(authTimes.length&&authTimes[0]<=now-60000)authTimes.shift();
  if(authTimes.length>=20)fail(429,'PLATFORM_AUTH_RATE_LIMIT');
  authTimes.push(now);
 }
 // One account waits after several wrong passwords in a row. Signing in and
 // proving the password again count apart, so a stranger who guesses at the
 // login never stops an administrator who is already signed in.
 const attempts=createPasswordAttempts();
 async function checkPassword(res,key,check){
  const attempt=attempts.begin(key);
  if(attempt.waitSeconds){res.setHeader('Retry-After',String(attempt.waitSeconds));fail(429,'MASTER_PASSWORD_WAIT')}
  let result;
  try{authLimit();result=await check()}catch(error){attempt.dropped();throw error}
  if(result)attempt.passed();
  return result;
 }
 const routes=new Map([
  ['POST /api/platform/master/register','register'],['POST /api/platform/master/login','login'],
  ['GET /api/platform/master','identity'],['POST /api/platform/master/logout','logout'],['POST /api/platform/master/password','password'],
  ['GET /api/platform/streets','streets'],['GET /api/platform/streets/public','public-streets'],['POST /api/platform/street/select','select'],
  ['POST /api/platform/shop/register','shop'],['POST /api/platform/shop/reconcile','reconcile'],
  ['POST /api/platform/shop/registration-revision','registration-revision'],
  ['GET /api/platform/admin/streets','intents'],['GET /api/platform/admin/runtime','runtime'],['POST /api/platform/admin/street/open','open'],
  ['POST /api/platform/admin/street/serve','serve'],['POST /api/platform/admin/street/activate','activate'],
  ['POST /api/platform/admin/street/stop','stop'],['GET /api/platform/admin/due','due'],
  ['POST /api/platform/admin/street/source-time','source-time'],
  ['GET /api/platform/admin/overview','overview'],['GET /api/platform/admin/log','log'],
  ['GET /api/platform/admin/faults','faults'],['POST /api/platform/admin/street/members','members'],
  ['POST /api/platform/admin/master-password','master-password'],['POST /api/platform/admin/street/owner-password','owner-password'],
  ['POST /api/platform/admin/street/restrict','restrict'],
  ['POST /api/platform/admin/street/pause','pause'],['POST /api/platform/admin/street/resume','resume']
 ]);
 const adminRoutes=new Set(['intents','runtime','open','serve','activate','stop','due','source-time','account','overview','log','faults','members','master-password','owner-password','restrict','pause','resume']);
 // Refusals that are part of normal play, not faults of a street.
 const ordinary=new Set(['SOURCE_TURN_NOT_DUE','REVISION_CONFLICT','SOURCE_STREET_VACANT']);
 const pathStreet=url=>/^\/street\/(street-[a-z0-9-]{1,63})\//.exec(url)?.[1]??null;
 // With a record of administrator actions, HTTP offers only the recorded ones.
 const unrecorded=new Set(['open','serve','activate','stop','source-time']),administration=platform.administration??null;
 const pausedMark=row=>administration?.isPaused(row.operatingStreetId)?{...row,paused:true}:row;
 async function confirmed(res,token,accountId,password){
  if(!await checkPassword(res,'confirm '+accountId,()=>platform.confirmMasterPassword(token,password)))fail(403,'ADMIN_PASSWORD_DENIED');
 }
 async function dispatch(req,res){
  if(closing)fail(503,'PLATFORM_STOPPING');
  const ip=req.socket.remoteAddress;
  if(!isIP(ip))fail(403,'CLIENT_REQUIRED');
  limit(ip);
  if(req.headers.host!==origin.host)fail(403,'HOST_DENIED');
  if(req.headers.origin!==undefined&&req.headers.origin!==publicOrigin)fail(403,'ORIGIN_DENIED');
  const route=routes.get(req.method+' '+req.url);
  if(!route)fail(404,'PLATFORM_ROUTE_NOT_FOUND');
  if(req.method==='POST'&&(req.headers.origin!==publicOrigin||req.headers['x-akimono-csrf']!=='1'))fail(403,'CSRF_REQUIRED');
  if(req.method==='GET'&&(req.headers['transfer-encoding']||Number(req.headers['content-length']??0)!==0))fail(400,'UNEXPECTED_BODY');
  const token=readCookie(req);
  if(route==='register'||route==='login'){
   let body=await readJson(req);
   if(!exact(body,['loginName','password']))fail(400,'INVALID_MASTER_CREDENTIALS');
   // Names are kept in small letters; capitals mean the same account.
   if(typeof body.loginName==='string')body={...body,loginName:body.loginName.replace(/[A-Z]/g,c=>c.toLowerCase())};
   if(route==='register'){authLimit();return [201,await platform.registerMaster(body)]}
   // Only a name that can exist is remembered.
   const known=typeof body.loginName==='string'&&/^[a-z][a-z0-9._-]{2,63}$/.test(body.loginName);
   if(!known){authLimit();fail(401,'INVALID_MASTER_LOGIN')}
   const login=await checkPassword(res,'login '+body.loginName,()=>platform.loginMaster(body));
   if(!login)fail(401,'INVALID_MASTER_LOGIN');
   if(token)platform.logoutMaster(token);
   setCookie(res,login.token);
   return [200,{accountId:login.accountId,expiresAt:login.expiresAt}];
  }
  if(route==='public-streets')return [200,platform.listPublicStreets().map(pausedMark)];
  const identity=platform.readMaster(token);
  if(!identity)fail(401,'MASTER_SESSION_REQUIRED');
  const temporary=platform.mustChangeMasterPassword?.(token)===true;
  if(route==='identity')return [200,{...identity,...(administration&&resolveAdministrator(identity.accountId)?{administrator:true}:{}),...(temporary?{passwordChangeRequired:true}:{})}];
  if(temporary&&route!=='password'&&route!=='logout')fail(403,'MASTER_PASSWORD_CHANGE_REQUIRED');
  if(route==='streets')return [200,platform.listStreets(token).map(pausedMark)];
  const body=req.method==='POST'?await readJson(req):null;
  // The body may take time to arrive. Recheck session before acting.
  if(!platform.readMaster(token))fail(401,'MASTER_SESSION_REQUIRED');
  if(route==='logout'){
   if(!exact(body,[]))fail(400,'INVALID_BODY');
   platform.logoutMaster(token);setCookie(res,'');return [200,{loggedOut:true}];
  }
  if(route==='password'){
   if(!exact(body,['currentPassword','newPassword']))fail(400,'INVALID_MASTER_PASSWORD_CHANGE');
   const renewed=await checkPassword(res,'confirm '+identity.accountId,()=>platform.changeMasterPassword(token,body));
   if(!renewed)fail(403,'MASTER_PASSWORD_DENIED');
   setCookie(res,renewed.token);
   return [200,{accountId:renewed.accountId,expiresAt:renewed.expiresAt}];
  }
  if(route==='select')return [200,pausedMark(platform.selectStreet(token,selection(body)))];
  if(route==='reconcile')return [200,await platform.reconcileShop(token,selection(body))];
  // Existing registration preflight: authenticated observation only, never
  // a receipt, admission or a substitute for D's eventual CAS.
  if(['registration-revision','shop'].includes(route)&&administration?.isPaused(body?.operatingStreetId))fail(503,'PLATFORM_STREET_PAUSED');
  if(route==='registration-revision')return [200,platform.readShopRegistrationRevision(token,selection(body))];
  if(route==='shop'){
   if(!exact(body,['operatingStreetId','registration']))fail(400,'INVALID_BODY');
   const userAgent=req.headers['user-agent']??'';
   if(typeof userAgent!=='string'||userAgent.length>512)fail(400,'INVALID_CLIENT');
   return [200,await platform.registerShop(token,selection({operatingStreetId:body.operatingStreetId}),body.registration,
    {ip,userAgent,mobile:/Mobile|Android|iPhone/i.test(userAgent)})];
  }
  if(!adminRoutes.has(route))fail(404,'PLATFORM_ROUTE_NOT_FOUND');
  // Only deployment code maps an authenticated opaque accountId to a
  // trusted administrator context. Request fields cannot select a role.
  const context=resolveAdministrator(identity.accountId);
  if(!context)fail(403,'PLATFORM_ADMIN_REQUIRED');
  if(administration&&unrecorded.has(route))fail(403,'PLATFORM_ADMIN_RECORD_REQUIRED');
  return administer(route,context,body,{accountId:identity.accountId,confirm:password=>confirmed(res,token,identity.accountId,password)});
 }
 // Shared by the HTTP admin routes and the trusted in-process operator, so
 // both use the same admission, handle ownership and shutdown drain.
 // actor is the signed-in administrator; the in-process operator has none.
 async function administer(route,context,body,actor=null){
  if(route==='intents')return [200,platform.listOpeningIntents(context)];
  if(route==='runtime')return [200,platform.listStreetRuntimeStatus(context).map(row=>({...row,ownedByEndpoint:handles.has(row.operatingStreetId)}))];
  if(route==='due'){
   const plan=platform.planDueStreets(context);
   if(!administration)return [200,plan];
   // A paused street has no running time to report as a fault.
   const blocked=plan.blocked.filter(row=>!administration.isPaused(row.operatingStreetId));
   for(const row of blocked)administration.noteFault('time',row.operatingStreetId,{code:row.reason});
   return [200,{...plan,blocked}];
  }
  if(['account','overview','log','faults','members','master-password','owner-password','restrict','pause','resume'].includes(route)){
   if(!administration)fail(404,'PLATFORM_ADMINISTRATION_UNAVAILABLE');
   if(route==='account')return [200,administration.findAccount(context,body)];
   if(route==='faults')return [200,administration.faults(context)];
   if(route==='members')return [200,administration.readMembers(context,selection(body))];
   if(route==='log')return [200,administration.entries(context)];
   if(route==='overview'){
    const rules=new Map(platform.listOpeningIntents(context).map(row=>[row.operatingStreetId,row.settingsVersionId]));
    return [200,platform.listStreetRuntimeStatus(context).map(({operatingStreetId,state,runtimeState})=>
     ({operatingStreetId,settingsVersionId:rules.get(operatingStreetId),state,runtimeState,paused:administration.isPaused(operatingStreetId)}))];
   }
   if(!actor)fail(403,'PLATFORM_ADMIN_REQUIRED');
   if(route==='master-password'){
    if(!exact(body,['loginName','password']))fail(400,'INVALID_BODY');
    await actor.confirm(body.password);
    const target=administration.findAccount(context,body.loginName);
    if(!target)fail(404,'MASTER_ACCOUNT_MISSING');
    // The own password is changed on its own page, with the current one.
    if(target.accountId===actor.accountId)fail(409,'ADMIN_OWN_ACCOUNT');
    const temporaryPassword=await administration.record(context,{accountId:actor.accountId,action:'master-password-reset',target:target.loginName},
     ()=>administration.resetMasterPassword(context,target.accountId));
    // The new password must open the account now, whatever was tried before.
    attempts.clear('login '+target.loginName);attempts.clear('confirm '+target.accountId);
    return [200,{loginName:target.loginName,temporaryPassword}];
   }
   if(route==='restrict'&&(!exact(body,['operatingStreetId','shopId','restriction'])||!Number.isSafeInteger(body.shopId)||!administration.isShopRestriction(body.restriction)))fail(400,'INVALID_BODY');
   if(route==='owner-password'){
    if(!exact(body,['operatingStreetId','shopId','password'])||!Number.isSafeInteger(body.shopId))fail(400,'INVALID_BODY');
    await actor.confirm(body.password);
   }
   if(route==='pause'){
    if(!exact(body,['operatingStreetId','password']))fail(400,'INVALID_BODY');
    await actor.confirm(body.password);
   }
  }
  // Validate before taking a bounded per-street admission slot. Independent
  // streets must remain operable while another street is slow or failing.
  if(route==='open'){
   if(!exact(body,['operatingStreetId','settingsVersionId'])||!street(body.operatingStreetId)||!isStreetSettingsVersion(body.settingsVersionId))fail(400,'INVALID_STREET_OPEN_REQUEST');
  }else if(route==='source-time'){
   if(!exact(body,['operatingStreetId','expectedRevision','expectedGeneration'])||!street(body.operatingStreetId)||
      !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<1||!Number.isSafeInteger(body.expectedGeneration)||body.expectedGeneration<1)fail(400,'INVALID_STREET_TIME_REQUEST');
  }else selection({operatingStreetId:body?.operatingStreetId,...(['pause','owner-password','restrict'].includes(route)?{}:body)});
  const id=body.operatingStreetId;
  if(adminBusy.has(id))fail(409,'PLATFORM_ADMIN_BUSY');
  adminBusy.add(id);
  try{
   if(route==='open'){
    const result=await platform.openStreet(context,body);
    return [200,{state:result.state,operatingStreetId:body.operatingStreetId}];
   }
   if(route==='source-time'){
    const result=await platform.submitStreetSourceTime(context,body);
    if(!result.ok&&!ordinary.has(result.code))administration?.noteFault('time',id,result);
    return [200,result];
   }
   const selected=body;
   if(route==='serve'){
    const handle=await platform.serveStreet(context,selected);
    handles.set(id,handle);
    return [200,{operatingStreetId:id,serving:true}];
   }
   if(route==='activate'){
    const result=await platform.activateStreet(context,selected);
    return [200,{operatingStreetId:id,state:result.state,lifecycleRevision:result.lifecycleRevision}];
   }
   if(route==='owner-password'||route==='restrict'){
    const {shopId,restriction}=body,shop=administration.readMembers(context,{operatingStreetId:id}).shops.find(s=>s.shopId===shopId);
    if(!shop)fail(404,'SHOP_MISSING');
    if(route==='restrict'){
     await administration.record(context,{accountId:actor.accountId,action:'shop-'+restriction.mode,operatingStreetId:id,target:shop.shopName+(restriction.mode==='freeze'?'（'+restriction.reason+'）':'')},async()=>{
      const result=await administration.restrictShop(context,{operatingStreetId:id,shopId,restriction});
      if(!result.ok)fail(409,result.code);
     });
     return [200,{operatingStreetId:id,shopId,mode:restriction.mode}];
    }
    const temporaryPassword=await administration.record(context,{accountId:actor.accountId,action:'owner-password-reset',operatingStreetId:id,target:shop.shopName},async()=>{
     const result=await administration.resetOwnerPassword(context,{operatingStreetId:id,shopId});
     if(!result.ok)fail(409,result.code);
     return result.password;
    });
    return [200,{operatingStreetId:id,shopId,temporaryPassword}];
   }
   if(route==='pause'||route==='resume'){
    const pause=route==='pause',handle=handles.get(id);
    if(!platform.listOpeningIntents(context).some(row=>row.operatingStreetId===id&&row.state==='active'))fail(409,'STREET_NOT_ACTIVE');
    if(pause&&!handle)fail(409,'PLATFORM_STREET_NOT_OWNED');
    if(!pause&&handle)fail(409,'PLATFORM_STREET_ALREADY_SERVING');
    await administration.record(context,{accountId:actor.accountId,action:'street-'+route,operatingStreetId:id},async()=>{
     // Marked before it closes and until it serves again: a street that is
     // stopped halfway stays closed to players after a restart too.
     if(pause){administration.setPaused(context,id,true);await handle.close();handles.delete(id)}
     else{handles.set(id,await platform.serveStreet(context,{operatingStreetId:id}));administration.setPaused(context,id,false)}
    });
    return [200,{operatingStreetId:id,paused:pause}];
   }
   // Check trusted E authority again before closing any owned D handle.
   platform.listOpeningIntents(context);
   const handle=handles.get(id);
   if(!handle)fail(409,'PLATFORM_STREET_NOT_OWNED');
   await handle.close();handles.delete(id);
   return [200,{operatingStreetId:id,serving:false}];
  }finally{adminBusy.delete(id)}
 }
 // Whoever has no shop on the street is a visitor there: the page opens and
 // only these reads answer. The rest needs the current master session and its
 // committed binding; the API reports which of the two is missing.
 const visitorRead=/^\/api\/account\/(?:status|library(?:\?t=[0-7])?|market(?:\?pg=\d+)?|guild\/emblems|(?:street-lists|market-survey|news|news-awards|news-(?:ranking|dignity|top)|lord|scenery|house|tradehouse)\/public(?:\?[^#]*)?)$/;
 function visits(token,input){
  if(!platform.readMaster(token))return true;
  try{platform.readOwnerEntryBinding(token,input);return false}
  catch(error){if(error?.code==='PLATFORM_COMMITTED_BINDING_REQUIRED')return true;throw error}
 }
 async function dispatchStreet(req,res){
  if(closing)fail(503,'PLATFORM_STOPPING');
  const ip=req.socket.remoteAddress;
  if(!isIP(ip))fail(403,'CLIENT_REQUIRED');
  playLimit(ip);
  if(req.headers.host!==origin.host)fail(403,'HOST_DENIED');
  if(req.headers.origin!==undefined&&req.headers.origin!==publicOrigin)fail(403,'ORIGIN_DENIED');
  const match=streetRoute.exec(req.url);
  if(!match||!sendOwnerPage)fail(404,'PLATFORM_ROUTE_NOT_FOUND');
  const input={operatingStreetId:match[1]},url=match[2],token=readCookie(req),paused=administration?.isPaused(match[1])===true;
  const temporary=platform.mustChangeMasterPassword?.(token)===true;
  if(url==='/'){
   if(!['GET','HEAD'].includes(req.method)||req.headers['transfer-encoding']||Number(req.headers['content-length']??0)!==0)fail(405,'METHOD_NOT_ALLOWED');
   let location=null;
   if(temporary)location='/platform/password';
   else if(!platform.listPublicStreets().some(row=>row.operatingStreetId===match[1]))location='/platform/streets';
   if(paused)location??='/platform/streets';
   if(location===null){sendOwnerPage(req,res,platform.readStreetRule(input));return}
   res.writeHead(303,{Location:location,'Content-Length':0,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end();return;
  }
  if(req.method==='POST'){
   if(req.headers.origin!==publicOrigin)fail(403,'CSRF_REQUIRED');
   if(url==='/api/account/login'||url==='/api/account/password')authLimit();
  }
  try{
   if(temporary)fail(403,'MASTER_PASSWORD_CHANGE_REQUIRED');
   const userAgent=typeof req.headers['user-agent']==='string'?req.headers['user-agent'].slice(0,512):'';
   const entry={req,res,url,publicOrigin,cookiePath:'/street/'+match[1]+'/api/account',client:{ip,userAgent,mobile:false}};
   if(req.method==='GET'&&(url==='/api/account/commerce'||visitorRead.test(url))&&visits(token,input)){
    if(paused)fail(503,'PLATFORM_STREET_PAUSED');
    // The page asks for a shop first and shows the street when there is none.
    if(url==='/api/account/commerce'){send(res,401,{ok:false,code:'OWNER_SESSION_DENIED'});return}
    await platform.handleVisitorRequest(input,entry);return;
   }
   if(!platform.readMaster(token))fail(401,'MASTER_SESSION_REQUIRED');
   if(paused)fail(503,'PLATFORM_STREET_PAUSED');
   await platform.handleOwnerRequest(token,input,entry);
  }catch(error){
   const code=error?.publicCode??error?.code;
   if(!res.headersSent&&code==='MASTER_SESSION_REQUIRED')res.setHeader('X-Akimono-Platform-Entry','login');
   else if(!res.headersSent&&(forbidden.has(code)||['PLATFORM_STREET_PAUSED','MASTER_PASSWORD_CHANGE_REQUIRED'].includes(code)))res.setHeader('X-Akimono-Platform-Entry','streets');
   throw error;
  }
 }
 async function admit(req,res,action){
  if(closing){res.setHeader('Connection','close');send(res,503,{code:'PLATFORM_STOPPING'});req.resume();return}
  if(inflight>=16){res.setHeader('Connection','close');send(res,503,{code:'PLATFORM_BUSY'});req.resume();return}
  inflight++;
  try{await action()}
  catch(error){
   const [status,code]=safeError(error);
   if(status===500||dRecovery.has(code))administration?.noteFault('request',pathStreet(req.url),error);
   if(!req.complete){res.setHeader('Connection','close');req.resume()}
   send(res,status,dRecovery.has(code)?{ok:false,code,retryable:false}:{code});
  }finally{inflight--;if(inflight===0&&drained){drained();drained=undefined}}
 }
 const handle=(req,res)=>admit(req,res,async()=>{const [status,data]=await dispatch(req,res);send(res,status,data)});
 const handleStreet=(req,res)=>admit(req,res,()=>dispatchStreet(req,res));
 // Deployment code only. E still authorizes the context on every action.
 async function operate(route,context,body){
  if(closing)fail(503,'PLATFORM_STOPPING');
  if(!adminRoutes.has(route))fail(404,'PLATFORM_ROUTE_NOT_FOUND');
  inflight++;
  try{return (await administer(route,context,body))[1]}
  finally{inflight--;if(inflight===0&&drained){drained();drained=undefined}}
 }
 function beginClose(){closing=true}
 function close(){
  beginClose();
  if(!stopPromise)stopPromise=(async()=>{
   // Socket closure is not proof that asynchronous publication finished.
   // Drain disconnected requests before releasing any D handle or ledger.
   if(inflight)await new Promise(resolve=>{drained=resolve});
   // A failed street close must not prevent other owned streets from closing.
   // Retain the uncertain handle and reject shutdown; never delete its lock.
   // Start all independent closes before awaiting any one street. A slow
   // street must not prevent healthy streets from beginning shutdown.
   const results=await Promise.allSettled([...handles].map(async ([id,handle])=>{
    await handle.close();handles.delete(id);
   }));
   const failures=results.filter(result=>result.status==='rejected').map(result=>result.reason);
   if(failures.length)throw new AggregateError(failures,'PLATFORM_STREET_CLOSE_FAILED');
  })();
  return stopPromise;
 }
 return Object.freeze({handle,handleStreet,operate,beginClose,close});
}

export async function startPlatformHttp(options={}){
 const endpoint=createPlatformHttpEndpoint(options);
 const server=createServer({maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000},endpoint.handle);
 server.setTimeout(15000,socket=>socket.destroy());
 server.keepAliveTimeout=1000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.off('error',reject);resolve()})});
 let stopPromise;
 function close(){
  if(!stopPromise){
   endpoint.beginClose();
   stopPromise=(async()=>{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    await endpoint.close();
   })();
  }
  return stopPromise;
 }
 return Object.freeze({origin:'http://127.0.0.1:'+server.address().port,close});
}

/** Trusted process entry for F: explicit namespace modes and reviewed runtime
 * pin are still required. No automatic directory creation or migration. */
export async function startPlatformServer({serviceOptions,publicOrigin,resolveAdministrator}={}){
 // Loading the transport alone must not import or launch an old D CLI.
 const {createPlatformService}=await import('./platform-service.mjs');
 const platform=createPlatformService(serviceOptions);
 let transport;
 try{transport=await startPlatformHttp({platform,publicOrigin,resolveAdministrator})}
 catch(error){platform.close();throw error}
 let stopping;
 return Object.freeze({origin:transport.origin,close(){
  if(!stopping)stopping=(async()=>{await transport.close();platform.close()})();
  return stopping;
 }});
}
