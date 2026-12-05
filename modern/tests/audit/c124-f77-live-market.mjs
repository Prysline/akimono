import test from 'node:test';
import assert from 'node:assert/strict';
import {fork,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const root=resolve(process.argv[2]??'f67');
const pin=async(path,sha)=>{
 const b=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
 return b.toString('utf8');
};
const [whole,dsl,readSource]=await Promise.all([
 pin('modern/tests/original-perl/whole.cgi','778badaf157326bcfd1f8fa1e310d94f94995eb3'),
 pin('custom/inc-item-data.cgi','7a18185e98b32aee82ca1ce30d6f3c395157dbcb'),
 pin('modern/tests/original-perl/inc-func.cgi','e7a8add7b0291901e71fe797783b664dff1568a0')
]);
const itemMeta=Array(80).fill(null);
const blocks=[...dsl.matchAll(/^@@ITEM\b[^\r\n]*\r?\n([\s\S]*?)(?=^[ \t]*@@|(?![\s\S]))/gmi)];
// Parse only the two legally obtained map headers; never use the candidate quote/projector.
for(const id of [9,14]){
 const selected=blocks.map((m,sort)=>({body:m[1],sort})).filter(({body})=>new RegExp('^[ \\t]*no[ \\t]+'+id+'(?:[ \\t]|\\r?$)','m').test(body));
 assert.equal(selected.length,1,'frozen map header '+id);
 const {body,sort}=selected[0];
 const field=name=>{const m=body.match(new RegExp('^[ \\t]*'+name+'[ \\t]+([^\\r\\n#]+)','m'));assert.ok(m,name);return m[1].trim();};
 const [pricebase,pricehalf]=field('base').split('/').map(Number);
 const price=Number(field('price'));
 assert.equal(price,10000);assert.equal(pricebase,50);assert.equal(pricehalf,150);
 itemMeta[id]={name:field('name'),code:field('code'),scale:field('scale'),price,pricebase,pricehalf,sort};
}
const money=readSource.match(/^sub GetMoneyString\r?\n\{\r?\n[\s\S]*?^\}/m);
assert.ok(money);
const perl=[
 'use utf8; use JSON::PP; no strict; no warnings; local $/; my $in=decode_json(<STDIN>); sub l { return $_[0]; }',
 whole,money[0],
 '@ITEM=@{$in->{items}}; @DTwholestore=@{$in->{stock}}; $MAX_ITEM=79; @term=(chr(92),"");',
 'my $s=GetWholeStore(); my @rows; for(my $i=0;$i<$s->{showcasecount};$i++){my $id=$s->{showcase}[$i]; push @rows,{itemId=>$id,shelf=>$i,price=>$s->{price}[$i],priceText=>"@".GetMoneyString($s->{price}[$i]),stock=>$s->{item}[$id-1]};} print encode_json([@rows]);'
].join('\n');
const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
const slots=directory=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
const saved=bytes=>{
 const records=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation);
 assert.ok(records.every(x=>Number.isSafeInteger(x.generation)&&x.generation>0));
 return {generation:records[0].generation,world:JSON.parse(records[0].world)};
};
const secretFields=['ownerCredentials','ownerDirectory','careerProof','passwordHash','remoteaddr','privateWire'];
test('C124 F77 live public wholesale rows versus pinned Perl GetWholeStore',{timeout:180000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c124-market-'));
 let child,exited;
 const stop=async()=>{if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;};
 t.after(async()=>{await stop();await rm(directory,{recursive:true,force:true});});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...safeEnv,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');let out='',timer;
  child.stderr.resume();
  try{return await Promise.race([new Promise((resolve,reject)=>{
   child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
   exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
 }
 let origin=await boot(),cookie='';
 const call=async(path,body,auth=true)=>{
  const response=await fetch(origin+'/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{...(auth&&cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const json=await response.json(),wire=JSON.stringify(json);
  for(const k of secretFields)assert.ok(!wire.includes('"'+k+'"'),'private key '+k);
  assert.ok(!wire.includes('c119SecretPW'),'password privacy');
  const issued=response.headers.get('set-cookie');if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
  return {status:response.status,json};
 };
 const ok=async(path,body)=>{const result=await call(path,body);assert.equal(result.status,200,path+' '+result.json.code);assert.equal(result.json.ok,true);return result.json;};
 assert.equal((await call('commerce',undefined,false)).status,401);
 const empty=await call('market',undefined,false);assert.equal(empty.status,200);assert.equal(empty.json.revision,1);assert.deepEqual(empty.json.market.rows,[]);assert.deepEqual(empty.json.offers,[]);
 await ok('register',{expectedRevision:1,ownerName:'auditowner',shopName:'audit fiscal',icon:3,password:'c119SecretPW',confirmation:'c119SecretPW'});
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});
 const inspect=async(stage,expectedIds)=>{
  const before=await slots(directory),record=saved(before),w=record.world,s=w.shops[0];
  assert.equal(w.shops.length,1);assert.equal(s.id,100);
  const stock=w.market.wholesale;
  assert.equal(stock.length,79);
  assert.ok(stock.every((n,i)=>n===0||itemMeta[i+1]),'only legally seeded source map rows');
  const original=JSON.parse(execFileSync('perl',['-e',perl],{input:JSON.stringify({items:itemMeta,stock}),encoding:'utf8'}));
  assert.deepEqual(original.map(r=>r.itemId),expectedIds);
  const guest=await call('market',undefined,false),owned=await call('market');
  for(const [res,isGuest] of [[guest,true],[owned,false]]){
   assert.equal(res.status,200);const {market,offers,revision,code}=res.json;
   assert.equal(code,'WHOLESALE_MARKET');assert.equal(revision,w.revision);
   assert.equal(market.guest,isGuest);assert.equal(market.pageRows,25);assert.equal(market.total,original.length);
   assert.equal(market.rows.length,original.length);
   for(const [i,p] of original.entries()){
    const row=market.rows[i],meta=itemMeta[p.itemId];
    for(const k of ['itemId','shelf','price','priceText','stock'])assert.equal(row[k],p[k],k);
    assert.equal(row.name,meta.name);assert.equal(row.scale,meta.scale);
    assert.equal(row.owned,isGuest?null:s.item[p.itemId-1]);
    assert.deepEqual(row.purchaseLink,isGuest?null:{kind:'buy',buy:'0!'+p.shelf+'!'+p.itemId,bk:'m!0'});
    if(isGuest)assert.equal(row.ownedText,null);
   }
   if(isGuest)assert.deepEqual(offers,[]);
  }
  assert.equal((await call('market?owner=100')).status,400);
  assert.deepEqual(await slots(directory),before,'market reads and forged queries cannot publish');
  console.log('C124_MARKET '+JSON.stringify({stage,revision:w.revision,generation:record.generation,rows:original}));
  return owned.json;
 };
 await inspect('registered-blank',[]);
 await ok('gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1});
 await ok('discard',{expectedRevision:4,itemId:14,count:1});
 await inspect('map14',[14]);
 await ok('discard',{expectedRevision:5,itemId:9,count:1});
 let v=await inspect('source-sorted-maps',[9,14]);
 const offer=v.offers.find(o=>o.itemId===9);
 assert.ok(offer?.canBuy);assert.equal(offer.price,v.market.rows[0].price);
 const body={expectedRevision:v.revision,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price};
 assert.equal((await call('buy',body,false)).status,401);
 const bought=await ok('buy',body);assert.equal(bought.details.totalPaid,offer.price);
 assert.equal((await call('buy',body)).status,409);
 v=await inspect('bought-map9',[14]);
 await stop();origin=await boot();
 const stale=await call('market');assert.equal(stale.status,401);assert.equal(stale.json.code,'OWNER_SESSION_DENIED');
 const anonymous=await call('market',undefined,false);assert.equal(anonymous.status,200);assert.equal(anonymous.json.market.guest,true);
 assert.deepEqual(anonymous.json.offers,[]);assert.equal(anonymous.json.revision,v.revision);
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});
 await inspect('restart',[14]);
 await ok('logout',{});assert.equal((await call('market')).status,401);
 const after=await call('market',undefined,false);assert.equal(after.status,200);assert.equal(after.json.market.guest,true);assert.deepEqual(after.json.offers,[]);
});
