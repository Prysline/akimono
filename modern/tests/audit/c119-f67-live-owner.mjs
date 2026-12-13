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
const [readSource,itemSource,detailSource,dsl]=await Promise.all([
 pin('modern/tests/original-perl/inc-func.cgi','e7a8add7b0291901e71fe797783b664dff1568a0'),
 pin('modern/tests/original-perl/item.cgi','b39400d7dc0ab80062c392ae2bbc923e24ecacf8'),
 pin('modern/tests/original-perl/core-detail.cgi','9a83d26fb29edee4032958f1e6de837a250f3384'),
 pin('custom/inc-item-data.cgi','7a18185e98b32aee82ca1ce30d6f3c395157dbcb')
]);
const get=(src,name)=>{
 const match=src.match(new RegExp('^sub '+name+'\\r?\\n\\{\\r?\\n[\\s\\S]*?^\\}','m'));
 assert.ok(match,'pinned function '+name);return match[0];
};
const base=Number(dsl.match(/^\s*no\s+79\s*\r?\n(?:(?!\s*@@)[^\n]*\n)*?\s*price\s+(\d+)/m)?.[1]);
assert.equal(base,10000);
const costs=new Map([...dsl.matchAll(/^\s*CostShowcase(\d+)\s+(\d+)\s*(?:#.*)?$/gmi)].map(m=>[Number(m[1]),Number(m[2])]));
assert.equal(costs.size,8);
const oracleCode=[
 'use JSON::PP; no strict; no warnings; local $/; my $in=decode_json(<STDIN>);',
 get(readSource,'GetDTPoint'),get(itemSource,'GetSaleTax'),get(detailSource,'GetUserTaxRate'),
 'my $s=$in->{shop}; $DTevent{rebel}=$in->{rebel}; $ITEM[79]={price=>$in->{base}}; my $tax=GetUserTaxRate($s,$in->{townTax});',
 'my @rows; for(my $i=0;$i<$s->{showcasecount};$i++){my $id=$s->{showcase}[$i]; if(!$id){push @rows,{shelf=>$i,itemId=>0};next;} die "unexpected displayed item" if $id!=79; my($rate,$amount)=GetSaleTax($id,1,$s->{price}[$i],$tax); push @rows,{shelf=>$i,itemId=>$id,taxRate=>$rate,tax=>$amount,stock=>$s->{item}[$id-1],soldToday=>0+$s->{itemtoday}{$id},soldYesterday=>0+$s->{itemyesterday}{$id}};}',
 'print encode_json({point=>GetDTPoint($s),baseTaxRate=>$tax,rows=>\\@rows});'
].join('\n');
const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
const slots=directory=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
const saved=bytes=>{
 const records=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation);
 assert.ok(records.every(x=>Number.isSafeInteger(x.generation)&&x.generation>0));
 return {generation:records[0].generation,world:JSON.parse(records[0].world)};
};
const secretFields=['ownerCredentials','ownerDirectory','careerProof','passwordHash','remoteaddr','privateWire'];
test('C119 F67 opt-in real committed owner fiscal and shelf reads versus frozen Perl',{timeout:180000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c119-owner-'));
 let child,exited;
 const stop=async()=>{if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;};
 t.after(async()=>{await stop();await rm(directory,{recursive:true,force:true});});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...safeEnv,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0',AKIMONO_REVIEWED_OWNER_INFORMATION:'1'},stdio:['ignore','pipe','pipe','ipc']});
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
 await ok('register',{expectedRevision:1,ownerName:'auditowner',shopName:'audit fiscal',icon:3,password:'c119SecretPW',confirmation:'c119SecretPW'});
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});
 const inspect=async(stage)=>{
  const before=await slots(directory),record=saved(before),w=record.world;
  const view=await ok('commerce'),b=view.balance,sc=view.showcase;
  assert.equal(view.revision,w.revision);
  assert.equal(w.shops.length,1);const s=w.shops[0];assert.equal(s.id,100);
  assert.equal(view.shop.id,s.id);
  assert.equal(b.source,'r4-frozen-inc-info-owner.v1');assert.equal(sc.source,'r4-frozen-inc-sc-owner.v1');
  assert.equal(b.shopId,s.id);assert.equal(sc.shopId,s.id);assert.equal(b.ownerName,s.name);assert.equal(b.shopName,s.shopname);
  assert.equal(b.money,s.money);assert.equal(b.rankPosition,1);assert.equal(b.guildFee,null);
  assert.equal(view.nowSeconds,w.nowSeconds);assert.deepEqual(b.clock,view.ownerClock);
  assert.equal(b.clock.remainingSeconds,w.nowSeconds-s.time);
  assert.equal(b.accruedMaintenance,Math.trunc(s.costtoday));assert.equal(b.shelfMaintenance,costs.get(s.showcasecount));
  for(const [field,source] of [['salesToday','saletoday'],['salesYesterday','saleyesterday'],['payToday','paytoday'],['payYesterday','payyesterday'],['taxToday','taxtoday'],['previousTax','taxyesterday'],['previousMaintenance','costyesterday']])assert.equal(b[field],s[source]??0,field);
  assert.equal(s.guild??'','');
  const townTax=Number(w.market.originalBootstrapMeta.split(',')[3]);assert.equal(townTax,0);
  // Stable account candidate has no rebellion. Assert this exact scope from the actual source world.
  assert.ok(!w.period.eventState.rebel,'only no-rebel stable scope');
  const p=JSON.parse(execFileSync('perl',['-e',oracleCode],{encoding:'utf8',input:JSON.stringify({shop:s,townTax,rebel:0,base})}));
  assert.equal(b.point,p.point);assert.equal(b.baseTaxRate,p.baseTaxRate);
  assert.equal(sc.showcaseCount,s.showcasecount);assert.equal(sc.rows.length,p.rows.length);
  for(const expected of p.rows){
   const row=sc.rows[expected.shelf];assert.equal(row.shelf,expected.shelf);assert.equal(row.itemId,expected.itemId);
   if(!row.itemId){assert.equal(row.itemLink,null);assert.equal(row.removeLink,null);continue;}
   for(const key of ['taxRate','tax','stock','soldToday','soldYesterday'])assert.equal(row[key],expected[key],key);
   assert.equal(row.price,s.price[row.shelf]);assert.equal(row.standardPrice,base);
   assert.deepEqual(row.removeLink,{kind:'sc-s',item:0,no:row.shelf,bk:'sc'});
   assert.deepEqual(row.itemLink,row.stock?{kind:'item',no:79,sc:row.shelf+1,pr:row.price,bk:'sc'}:null);
  }
  assert.equal((await call('commerce',undefined,false)).status,401);
  assert.equal((await call('commerce?shopId=100')).status,404);
  assert.equal((await ok('status')).revision,view.revision);
  assert.deepEqual(await slots(directory),before,'read, guest denial and forbidden query must not publish');
  console.log('C119_OWNER '+JSON.stringify({stage,revision:view.revision,generation:record.generation,point:b.point,shelves:sc.showcaseCount,tax:sc.rows.map(x=>x.tax??null)}));
  return view;
 };
 let v=await inspect('initial');
 assert.equal(v.warehouse.rows.find(x=>x.itemId===79).count,5);
 for(const per of [100,120]){
  const result=await ok('showcase',{expectedRevision:v.revision,shelf:0,itemId:79,per,priceOverride:0});
  assert.equal(result.details.unitPrice,base*per/100);
  v=await inspect('listed-'+per);assert.equal(v.shop.prices[0],base*per/100);
 }
 assert.equal(v.showcase.rows[0].taxRate,1);assert.equal(v.showcase.rows[0].tax,120);
 await ok('use',{expectedRevision:v.revision,itemId:63,useId:1,requestedCount:1});
 v=await inspect('expanded');assert.equal(v.shop.showcaseCount,2);
 // The existing voucher stock is legally discarded; no direct save editing.
 const count=v.warehouse.rows.find(x=>x.itemId===79).count;assert.ok(count>0);
 await ok('discard',{expectedRevision:v.revision,itemId:79,count});
 v=await inspect('sold-out-stock');assert.equal(v.showcase.rows[0].itemId,79);assert.equal(v.showcase.rows[0].stock,0);assert.equal(v.showcase.rows[0].itemLink,null);
 const generation=saved(await slots(directory)).generation;
 await stop();origin=await boot();
 assert.equal((await call('commerce')).status,401);
 assert.equal((await ok('status')).revision,v.revision);
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});
 const after=await inspect('restart');
 assert.deepEqual(after.balance,v.balance);assert.deepEqual(after.showcase,v.showcase);
 assert.ok(saved(await slots(directory)).generation>generation);
 await ok('showcase',{expectedRevision:after.revision,shelf:0,itemId:0,per:100,priceOverride:0});
 const removed=await inspect('removed-after-restart');assert.equal(removed.showcase.rows[0].itemId,0);
 await ok('logout',{});assert.equal((await call('commerce')).status,401);
});
