/** Slows down guessing the password of one account. After five wrong answers in
 * a row the account waits a minute, then longer after each further one, up to
 * five minutes. A right answer starts over, and so does a quiet day.
 * An attempt counts before the slow check, so parallel ones gain nothing.
 * While an account waits nothing is checked and nothing is counted: guessing
 * at somebody's name keeps them out for minutes, never for good.
 * Memory only; a restart forgets it. Unknown names wait like known ones. */
const FREE=5,FIRST=60_000,LONGEST=300_000,FORGET=86_400_000,MOST=4096;
export function createPasswordAttempts({clock=Date.now}={}){
 const rows=new Map();let last=0;
 function begin(key){
  const now=last=Math.max(last,clock());
  let row=rows.get(key);
  if(row&&row.at+FORGET<=now)row=undefined;
  if(row?.until>now)return Object.freeze({waitSeconds:Math.ceil((row.until-now)/1000)});
  const failures=(row?.failures??0)+1;
  row={failures,at:now,until:failures<FREE?0:now+Math.min(LONGEST,FIRST*2**Math.min(failures-FREE,10))};
  rows.delete(key);rows.set(key,row);
  if(rows.size>MOST)rows.delete(rows.keys().next().value);
  return Object.freeze({waitSeconds:0,passed(){rows.delete(key)},
   /** The password was never judged, for example because the server is busy. */
   dropped(){const now=rows.get(key);if(now){now.failures--;if(now===row)now.until=0;if(now.failures<=0)rows.delete(key)}}});
 }
 return Object.freeze({begin,clear:key=>{rows.delete(key)}});
}
