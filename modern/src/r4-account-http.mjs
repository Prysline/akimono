/** Local loopback account HTTP boundary. The publisher remains the ONLY
 * durable authority. No generic commands, raw worlds, reset, UI or proxy trust.
 * Startup owns the account store and wires session readers to request DTOs. */
import {STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
import {BOARD_BODY_LIMIT} from './original-r4-owner-board.mjs';
import {attachCommittedUseResult} from './r4-account-use-result.mjs';
import {isStableOwnerSessionAuthority} from './r4-stable-owner-sessions.mjs';
import {AccountPublicationUncertainError,AccountRecoveryRequiredError} from './local-world-save-store.mjs';
import {parseAccountStreetListFilters} from './b-account-street-lists.mjs';
const cookieName='akimono_owner';
const cookiePrefix=cookieName+'=';
const localCookieAttrs='; Path=/api/account; HttpOnly; SameSite=Strict';
const tokenPattern=/^[a-f0-9]{64}$/;
const exact=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join(',')===keys;
function token(req){
 const raw=req.headers.cookie;
 if(typeof raw!=='string')return null;
 const values=raw.split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookiePrefix));
 if(values.length!==1)return null;
 const value=values[0].slice(cookiePrefix.length);
 return tokenPattern.test(value)?value:null;
}
async function body(req,limit=4096){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))throw new RangeError('JSON required');
 const chunks=[];let length=0;
 for await(const chunk of req){
   length+=chunk.length;if(length>limit)throw new RangeError('body limit');
   chunks.push(chunk);
 }
 const result=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');
 if(!result||Object.getPrototypeOf(result)!==Object.prototype)throw new RangeError('JSON object required');
 return result;
}
function send(res,status,payload,cookie){
 const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
 if(cookie)headers['set-cookie']=cookie;
 res.writeHead(status,headers);res.end(JSON.stringify(payload));
}
const deny=(res,status,code,cookie)=>send(res,status,{ok:false,code},cookie);
const methods=new Map([['/arena/command','submitArena'],['/guild/command','submitGuild'],['/peer/buy','buyFromPeer'],['/board/command','submitBoard'],['/mail/command','submitMail'],['/register','registerOwner'],['/password','changePassword'],['/buy','buyOwnerMarket'],['/discard','discardOwnerItem'],['/sweep','sweepOwnerShop'],['/profile','editOwnerProfile'],['/palace/mission','completeOwnerPalace'],['/request-board/mutate','submitOwnerRequest'],['/army/personnel','changeOwnerArmy'],['/army/conflict','changeOwnerRebellion'],['/dock/command','changeOwnerDock'],['/lord/command','submitOwnerLord'],['/dwarf/command','submitOwnerDwarf'],['/house/command','submitOwnerHouse'],['/showcase','editOwnerShowcase'],['/gift','exchangeOwnerGift'],['/use','useOwnerItem'],['/wis/send','sendOwnerWis'],['/wis/menu','consumeOwnerWis']]);
const receiptFields=new Map([
 ['sendOwnerWis',['shopId','recipientId','sourceMessage','suppressMenu']],
 ['consumeOwnerWis',['shopId','mailboxPresent','display']],
 ['buyOwnerMarket',['shopId','itemId','purchasedCount','unitPrice','totalPaid','tax','timeConsumedSeconds','voucherReward']],
 ['discardOwnerItem',['shopId','itemId','discardedCount','stockAfter','garbageAdded','timeSpentSeconds','guildSubsidy']],
 ['sweepOwnerShop',['shopId','effectiveHours','garbageRemoved','timeSpentSeconds']],
 ['editOwnerProfile',['shopId','mode','moneySpent']],
 ['completeOwnerPalace',['shopId','itemId','consumedCount','dignity']],
 ['submitOwnerRequest',['shopId','request','no','tax']],
 ['submitOwnerHouse',['shopId','house','count']],
 ['submitMail',['shopId','mail','count']],
 ['submitBoard',['shopId','number']],
 ['submitArena',['shopId','done']],
 ['buyFromPeer',['shopId','sellerId','itemId','purchasedCount','unitPrice','totalPaid','timeConsumedSeconds','guildType','guildMargin']],
 ['submitGuild',['shopId','done','count','income']],
 ['submitOwnerDwarf',['shopId','parcel','count','tax']],
 ['changeOwnerRebellion',['shopId','conflict','soldiers','timeSeconds']],
 ['submitOwnerLord',['shopId','office','taxRate']],
 ['changeOwnerDock',['shopId','fleetItemId','ships']],
 ['changeOwnerArmy',['shopId','personnel','count','cost','soldiers']],
 ['editOwnerShowcase',['shopId','shelf','displayedItemId','unitPrice','timeAfterSeconds']],
 ['exchangeOwnerGift',['shopId','itemId','useId','effectiveCount','moneySpent','timeSpentSeconds','originalAddItem','originalUseItem']],
 ['useOwnerItem',['shopId','itemId','useId','effectiveCount','moneySpent','timeSpentSeconds','originalAddItem','originalUseItem','showcaseCountBefore','showcaseCountAfter','originalFunctionReturn','moneyEarned']],
]);
function resultStatus(code){
 if(code==='BAD_REQUEST')return 400;
 if(code==='OWNER_SESSION_DENIED'||code==='OWNER_LOGIN_DENIED')return 401;
 if(code==='ACCOUNT_TRANSITION_NOT_REVIEWED')return 404;
 if(code==='PERSISTENCE_REJECTED')return 503;
 return 409;
}
export function createAccountHttpHandler({publisher,sessions,origin,useResultPresenter=null,library=null}={}){
 if(!isStableOwnerSessionAuthority(sessions)||typeof publisher?.readOwnerCommerce!=='function'||typeof publisher?.status!=='function'||
    typeof origin!=='string'||!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin)||Number(new URL(origin).port)>65535)
   throw new TypeError('trusted local account authority required');
 if(library!==null&&typeof library!=='function')throw new TypeError('trusted library projection required');
 if(useResultPresenter!==null&&typeof useResultPresenter!=='function')throw new TypeError('trusted USE presentation required');
 const localOrigin=origin;
 // The optional third argument is a server-private platform entry. It is
 // passed in process only and never derived from headers, URL or body here.
 return async function handler(req,res,platformEntry=null){
  const origin=platformEntry?platformEntry.publicOrigin:localOrigin,host=new URL(origin).host;
  const url=platformEntry?platformEntry.url:req.url;
  const cookieAttrs=platformEntry?'; Path='+platformEntry.cookiePath+'; Secure; HttpOnly; SameSite=Strict':localCookieAttrs;
  const clearCookie=cookiePrefix+cookieAttrs+'; Max-Age=0';
  try{
   if(req.headers.host!==host||(!platformEntry&&!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)))return deny(res,403,'LOCAL_ORIGIN_REQUIRED');
   if(req.headers.origin!==undefined&&req.headers.origin!==origin)return deny(res,403,'LOCAL_ORIGIN_REQUIRED');
   // Original library is static public guidance, not a main.cgi Turn or owner read.
   if(typeof url==='string'&&(url==='/api/account/library'||url.startsWith('/api/account/library?'))){
     if(!library)return deny(res,404,'NOT_FOUND');
     if(req.method!=='GET')return deny(res,405,'METHOD_NOT_ALLOWED');
     const match=/^\/api\/account\/library(?:\?t=([0-7]))?$/.exec(url);
     if(!match)return deny(res,400,'BAD_REQUEST');
     return send(res,200,library(match[1]===undefined?null:Number(match[1])));
   }
   const client=platformEntry?platformEntry.client:{ip:req.socket.remoteAddress==='::ffff:127.0.0.1'?'127.0.0.1':req.socket.remoteAddress,
     userAgent:typeof req.headers['user-agent']==='string'?req.headers['user-agent'].slice(0,512):'',mobile:false};
   // Explicit desktop loopback candidate. No forwarded IP, UA override,
   // client-controlled mobile bypass, session token in body or generic state.
   const request={token:token(req),client,...(platformEntry?{readPlatformShopId:platformEntry.readShopId}:{})};
   if(!['/api/account/status','/api/account/login','/api/account/logout','/api/account/password'].includes(url)&&publisher.mustChangeOwnerPassword?.(request))
     return deny(res,403,'OWNER_PASSWORD_CHANGE_REQUIRED');
   if(typeof url==='string'&&(url==='/api/account/market'||url.startsWith('/api/account/market?'))){
     if(typeof publisher.readWholesaleMarket!=='function')return deny(res,404,'NOT_FOUND');
     if(req.method!=='GET')return deny(res,405,'METHOD_NOT_ALLOWED');
     const match=/^\/api\/account\/market(?:\?pg=(0|[1-9]\d*))?$/.exec(url);
     if(!match||!Number.isSafeInteger(Number(match[1]??0)))return deny(res,400,'BAD_REQUEST');
     const result=publisher.readWholesaleMarket({request,page:Number(match[1]??0)});
     return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
   }
   const rankingPath=typeof url==='string'?/^\/api\/account\/news-(ranking|dignity|top|udon|soba)(\/public)?(?:\?page=(0|[1-9]\d*))?$/.exec(url):null;
    if(rankingPath){
      if(typeof publisher.readNewsRanking!=='function'||req.method!=='GET')return deny(res,404,'NOT_FOUND');
      const kind=rankingPath[1],guest=Boolean(rankingPath[2]),page=Number(rankingPath[3]??0);
      if(!Number.isSafeInteger(page)||(!['ranking','udon','soba'].includes(kind)&&rankingPath[3]!==undefined))return deny(res,404,'NOT_FOUND');
      if(guest&&typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
      const result=publisher.readNewsRanking({request,guest,kind,page});
      return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
    }
    const awardPath=typeof url==='string'&&/^\/api\/account\/news-awards(?:\/public)?$/.test(url);
   if(awardPath){
     if(typeof publisher.readNewsAwards!=='function'||req.method!=='GET')return deny(res,404,'NOT_FOUND');
     const guest=url.endsWith('/public');
     if(guest&&typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
     const result=publisher.readNewsAwards({request,guest});
     return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
   }
   const newsPath=typeof url==='string'?/^\/api\/account\/(news(?:\/public|\/topic)?)(?:\?([^#]*))?$/.exec(url):null;
   if(newsPath){
     if(typeof publisher.readStreetNews!=='function'||req.method!=='GET')return deny(res,404,'NOT_FOUND');
     const guest=newsPath[1]==='news/public',topic=newsPath[1]==='news/topic';
     if(guest&&typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
     const filters={page:0,mode:0,keyword:'',target:''},seen=new Set();
     if(newsPath[2]!==undefined){
       if(topic||newsPath[2].length>4096)return deny(res,404,'NOT_FOUND');
       for(const pair of newsPath[2].split('&')){
         const match=/^(page|mode|keyword|target)=([^&]*)$/.exec(pair);
         if(!match||seen.has(match[1]))return deny(res,404,'NOT_FOUND');
         const [,key,raw]=match;seen.add(key);
         if(key==='page'||key==='mode'){
           if(!/^(0|[1-9][0-9]*)$/.test(raw)||!Number.isSafeInteger(Number(raw)))return deny(res,404,'NOT_FOUND');
           filters[key]=Number(raw);
         }else{
           let value;try{value=decodeURIComponent(raw);if(encodeURIComponent(value).replace(/'/g,'%27')!==raw)return deny(res,404,'NOT_FOUND');}catch{return deny(res,404,'NOT_FOUND');}
           if(value.length>256||/[\x00-\x1f\x7f]/.test(value))return deny(res,404,'NOT_FOUND');
           filters[key]=value;
         }
       }
     }
     if(filters.mode>3)return deny(res,404,'NOT_FOUND');
     const result=publisher.readStreetNews({request,guest,topic,filters});
     return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
   }
   const surveyPath=typeof url==='string'?/^\/api\/account\/(market-survey(?:\/public)?)(?:\?([^#]*))?$/.exec(url):null;
   if(surveyPath){
     if(typeof publisher.readMarketSurvey!=='function'||req.method!=='GET')return deny(res,404,'NOT_FOUND');
     const guest=surveyPath[1]==='market-survey/public';
     if(guest&&typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
     const filters={page:0,tp:0,itn:0,senditem:0},seen=new Set();
     if(surveyPath[2]!==undefined){
       for(const pair of surveyPath[2].split('&')){
         const match=/^(page|tp|itn|senditem)=(0|[1-9][0-9]*)$/.exec(pair);
         if(!match||seen.has(match[1])||!Number.isSafeInteger(Number(match[2])))return deny(res,404,'NOT_FOUND');
         seen.add(match[1]);filters[match[1]]=Number(match[2]);
       }
     }
     if(filters.tp>10||filters.itn>(publisher.goodsCount??STANDARD_STREET_PROFILE.itemCount))return deny(res,404,'NOT_FOUND');
     const result=publisher.readMarketSurvey({request,guest,filters});
     return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
   }
   const streetPath=typeof url==='string'?/^\/api\/account\/(street-lists(?:\/public)?)(?:\?([^#]*))?$/.exec(url):null;
   if(typeof url!=='string'||!url.startsWith('/api/account/')||(!streetPath&&url.includes('?'))||url.includes('#'))return deny(res,404,'NOT_FOUND');
   const path=streetPath?'/'+streetPath[1]:url.slice('/api/account'.length);
   if(req.method==='GET'){
     if(path==='/status'){
       const menu=publisher.readMenu?.()??null;
       return send(res,200,menu===null?{ok:true,revision:publisher.status().revision}:{ok:true,revision:menu.revision,menu:{settlement:menu.settlement,activeShops:menu.activeShops}});
     }
     if(path==='/wis/form'){
       if(typeof publisher.readOwnerWisForm!=='function')return deny(res,404,'NOT_FOUND');
       const result=publisher.readOwnerWisForm({request});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(path==='/lord'||path==='/lord/public'){
       if(typeof publisher.readLord!=='function')return deny(res,404,'NOT_FOUND');
       const guest=path==='/lord/public';
       if(guest&&typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
       const result=publisher.readLord({request,guest});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(streetPath){
       if(typeof publisher.readStreetLists!=='function')return deny(res,404,'NOT_FOUND');
       const filters=parseAccountStreetListFilters(streetPath[2],publisher.goodsCount??STANDARD_STREET_PROFILE.itemCount);
       if(!filters)return deny(res,404,'NOT_FOUND');
       const guest=path==='/street-lists/public';
       if(guest&&typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
       const result=publisher.readStreetLists(guest||streetPath[2]!==undefined?{request,guest,filters}:{request});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     const board=/^\/request-board(?:\/(public|new|detail\/([1-9]\d{0,14})))?$/.exec(path);
     if(board){
       if(typeof publisher.readRequestBoard!=='function')return deny(res,404,'NOT_FOUND');
       const guest=board[1]==='public';
       if(guest&&typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
       const result=publisher.readRequestBoard({request,guest,view:board[2]?'detail':board[1]==='new'?'new':'list',no:board[2]?Number(board[2]):null});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     // Sea street tradehouse.cgi is open to visitors as well.
     if(path==='/tradehouse/public'){
       if(typeof publisher.readTradeHouse!=='function')return deny(res,404,'NOT_FOUND');
       if(typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
       const result=publisher.readTradeHouse({request,guest:true});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(path==='/house/public'){
       if(typeof publisher.readChurchCouples!=='function')return deny(res,404,'NOT_FOUND');
       if(typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
       const result=publisher.readChurchCouples({request});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(path==='/scenery'||path==='/scenery/public'){
       if(typeof publisher.readScenery!=='function')return deny(res,404,'NOT_FOUND');
       const guest=path==='/scenery/public';
       if(guest&&typeof req.headers.cookie==='string'&&req.headers.cookie.split(';').some(c=>/^\s*akimono_owner(?:\s*=|\s*$)/.test(c)))return deny(res,401,'OWNER_SESSION_DENIED');
       const result=publisher.readScenery({request,guest});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     const post=/^\/board(?:\/page\/(\d{1,4})|\/thread\/([1-9]\d{0,8})|\/article\/([1-9]\d{0,8})\/([1-9]\d{0,8}))?$/.exec(path);
     if(post){
       if(typeof publisher.readBoard!=='function')return deny(res,404,'NOT_FOUND');
       const [,page,thread,root,number]=post,rootNo=Number(thread??root);
       const result=publisher.readBoard({request,selection:thread?{view:'thread',page:0,rootNo}:root?{view:'detail',page:0,rootNo,number:Number(number)}:{view:'list',page:Number(page??0)}});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     const arena=/^\/arena\/([a-z]{1,12})\/(0|[1-9]\d{0,8})$/.exec(path);
     if(arena){
       if(typeof publisher.readArena!=='function')return deny(res,404,'NOT_FOUND');
       const result=publisher.readArena({request,view:arena[1],number:Number(arena[2])});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(path==='/guild/emblems'){
       if(typeof publisher.readGuildMarks!=='function')return deny(res,404,'NOT_FOUND');
       const result=publisher.readGuildMarks();
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     const guild=/^\/guild\/([a-z]{1,8})\/([a-z]{1,10}|\d{1,4})$/.exec(path);
     if(guild){
       if(typeof publisher.readGuild!=='function')return deny(res,404,'NOT_FOUND');
       const result=publisher.readGuild({request,view:guild[1],arg:guild[2]});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     const peer=/^\/peer\/([1-9]\d{0,14})\/([0-7])\/([1-9]\d?)$/.exec(path);
     if(peer){
       if(typeof publisher.readPeerOffer!=='function')return deny(res,404,'NOT_FOUND');
       const result=publisher.readPeerOffer({request,offer:{sellerId:Number(peer[1]),shelf:Number(peer[2]),itemId:Number(peer[3])}});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(path==='/dwarf'||path==='/house'||path==='/mail'||path==='/lord/office'||path==='/dock'||path==='/tradehouse'){
       const name={'/dwarf':'readOwnerDwarf','/house':'readOwnerHouse','/mail':'readMail','/lord/office':'readLordOffice','/dock':'readDock','/tradehouse':'readTradeHouse'}[path];
       if(typeof publisher[name]!=='function')return deny(res,404,'NOT_FOUND');
       const result=publisher[name]({request});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(path==='/army'){
       if(typeof publisher.readArmy!=='function')return deny(res,404,'NOT_FOUND');
       const result=publisher.readArmy({request});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(path==='/palace'){
       if(typeof publisher.readPalace!=='function')return deny(res,404,'NOT_FOUND');
       const result=publisher.readPalace({request});
       return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
     }
     if(path!=='/commerce')return deny(res,404,'NOT_FOUND');
     // The aggregate owner room is the reviewed main.cgi entry in the
     // controlled source-clock mode. Turn precedes DataRead/auth there.
     if(typeof publisher.refreshMainSourceTime==='function'){
       const update=publisher.refreshMainSourceTime();
       if(!update.ok)return deny(res,resultStatus(update.code),update.code);
     }
     const result=publisher.readOwnerCommerce({request});
     return result.ok?send(res,200,result):deny(res,resultStatus(result.code),result.code);
   }
   if(req.method!=='POST')return deny(res,405,'METHOD_NOT_ALLOWED');
   if(req.headers.origin!==origin)return deny(res,403,'LOCAL_ORIGIN_REQUIRED');
   if(!methods.has(path)&&path!=='/login'&&path!=='/logout')return deny(res,404,'NOT_FOUND');
   // Platform shops are opened only through the managed registration port,
   // otherwise a shop would exist without a master account binding.
   if(platformEntry&&path==='/register')return deny(res,404,'NOT_FOUND');
   let payload;try{payload=await body(req,path==='/board/command'?BOARD_BODY_LIMIT:undefined);}catch{return deny(res,400,'BAD_REQUEST');}
   if(path==='/login'){
     if(!exact(payload,'ownerName,password'))return deny(res,400,'BAD_REQUEST');
     if(typeof publisher.refreshMainSourceTime==='function'){
       const update=publisher.refreshMainSourceTime();
       if(!update.ok)return deny(res,resultStatus(update.code),update.code);
     }
     let issued;
     try{issued=await sessions.issue({...request,credentials:payload});}
     catch(error){if(error instanceof AccountPublicationUncertainError||error instanceof AccountRecoveryRequiredError)throw error;
       const {code,reason}=error?.refusal??{};
       return ['LOGIN_BLOCKED','LOGIN_SUSPENDED','LOGIN_OVERLAP'].includes(code)?send(res,403,{ok:false,code,...(code==='LOGIN_BLOCKED'?{reason}:{})}):deny(res,401,'OWNER_LOGIN_DENIED');}
     if(!tokenPattern.test(issued?.token??''))throw new Error('invalid session authority output');
     return send(res,200,{ok:true,code:'OWNER_LOGIN',revision:publisher.status().revision},cookiePrefix+issued.token+cookieAttrs);
   }
   if(path==='/logout'){
     if(!exact(payload,''))return deny(res,400,'BAD_REQUEST');
     return sessions.revoke(request)?send(res,200,{ok:true,code:'OWNER_LOGOUT'},clearCookie):deny(res,401,'OWNER_SESSION_DENIED',clearCookie);
   }
   const method=methods.get(path);
   if(typeof publisher[method]!=='function')return deny(res,404,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   const result=await publisher[method]({request,body:payload});
   if(!result.ok)return deny(res,resultStatus(result.code),result.code);
   const fields=receiptFields.get(method);
   let details=fields?Object.fromEntries(fields.filter(k=>Object.hasOwn(result.details,k)).map(k=>[k,result.details[k]])):undefined;
   if(useResultPresenter&&['useOwnerItem','exchangeOwnerGift'].includes(method))
     details=attachCommittedUseResult(details,result,useResultPresenter);
   return send(res,200,{ok:true,code:result.code,revision:result.world.revision,...(fields?{details}:{})},path==='/password'?clearCookie:undefined);
  }catch(error){
   platformEntry?.observeFault(error);
   if(res.headersSent){res.destroy();return;}
   if(error instanceof AccountPublicationUncertainError)return send(res,503,{ok:false,code:'ACCOUNT_PUBLICATION_UNCERTAIN',retryable:false});
   if(error instanceof AccountRecoveryRequiredError)return send(res,503,{ok:false,code:'ACCOUNT_RECOVERY_REQUIRED',retryable:false});
   return deny(res,500,'ACCOUNT_REQUEST_FAILED');
  }
 };
}
