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
const [stockSource,marketSource,dsl,readSource,compiler,locale,config]=await Promise.all([
 pin('modern/tests/original-perl/core-stock.cgi','8465b8dd3c0d2ef8c81078b617806fcc9ed469ae'),
 pin('modern/tests/original-perl/market.cgi','1aca77e9b373c25e53e445d64c101a7cc2246825'),
 pin('custom/inc-item-data.cgi','7a18185e98b32aee82ca1ce30d6f3c395157dbcb'),
 pin('modern/tests/original-perl/inc-func.cgi','e7a8add7b0291901e71fe797783b664dff1568a0'),
 pin('modern/tests/original-perl/inc-makeitem.cgi','1da8cce1e76ad6159325a37faec68efaa82c7f69'),
 pin('modern/tests/original-perl/core-news-zh_TW.po','a512f6887cee214e66828769a382ad2b18bcd5b3'),
 pin('_config.cgi','87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0')
]);
assert.match(compiler,/\$g_item->\{popular\}=int\(\$g_item->\{price\} \*2\*6\*6\/10\)/);
assert.match(config,/\$SALE_SPEED\s*=\s*12\s*;/);
const ids=[9,12,14,63,79],itemMeta=Array.from({length:80},()=>({popular:0})),labels={};
const blocks=[...dsl.matchAll(/^@@ITEM\b[^\r\n]*\r?\n([\s\S]*?)(?=^[ \t]*@@|(?![\s\S]))/gmi)];
const types=Array.from({length:11},(_,i)=>dsl.match(new RegExp('^[ \\t]*type'+i+'[ \\t]+([^\\s#]+)','mi'))?.[1]);
assert.ok(types.every(Boolean));
for(const id of ids){
 const matches=blocks.map((m,sort)=>({body:m[1],sort})).filter(({body})=>new RegExp('^[ \\t]*no[ \\t]+'+id+'(?:[ \\t]|\\r?$)','m').test(body));
 assert.equal(matches.length,1);
 const {body,sort}=matches[0],field=k=>body.match(new RegExp('^[ \\t]*'+k+'[ \\t]+([^\\r\\n#]+)','m'))?.[1].trim();
 const price=Number(field('price')),cost=Number(field('cost')??(price?Math.trunc(price/10):0)),limit=Number(field('limit').split('/')[0]),type=types.indexOf(field('type'));
 assert.ok(Number.isSafeInteger(price)&&Number.isSafeInteger(cost)&&Number.isSafeInteger(limit)&&type>0);
 const pop=field('pop');assert.ok(pop===undefined||pop==='0');
 const popular=pop==='0'?0:Math.trunc(price*2*6*6/10);
 itemMeta[id]={no:id,name:field('name'),sort,type,price,cost,limit,popular,flag:field('flag')?.includes('noshowcase')?'s':''};
}
for(const k of ['均衡','飽和','不足','棚']){const marker='msgid '+JSON.stringify(k)+'\nmsgstr ',i=locale.indexOf(marker);assert.ok(i>=0);labels[k]=JSON.parse(locale.slice(i+marker.length).split('\n')[0]);}
const money=readSource.match(/^sub GetMoneyString\r?\n\{\r?\n[\s\S]*?^\}/m);assert.ok(money);
const perl=[
 'use utf8; use JSON::PP; no strict; no warnings; local $/; my $in=decode_json(<STDIN>);',
 'sub l {my($s,@a)=@_;$s=$in->{labels}{$s}//$s;$s=~s/%([12])/$a[$1-1]/ge if @a;return $s}',
 'sub DataRead{} sub CheckUserPass{} sub RequireFile{} sub OutSkin{} sub GetMenuTag{return "[MENU]"} sub GetTagImgKao{return "[HELP]"} sub GetTagImgItemType{return ""}',
 money[0],marketSource,
 '@ITEM=@{$in->{items}}; @DT=@{$in->{shops}}; $DT=$DT[0]; $DTpeople=$in->{population}; $SALE_SPEED=12; $MAX_ITEM=79; @ITEMTYPE=@{$in->{types}}; $Q{tp}=0; $MOBILE=0;',
 '$IMAGE_URL="/original"; $USERPASSURL="TEST"; @term=(chr(92),""); $TB="<table>"; $TR="<ROW>"; $TD="<cell>"; $TDB="<head>"; $TDNW="<cell>"; $TRE="</ROW>"; $TBE="</table>"; $disp="";',
 'GetMarketStatus(); my @metrics; foreach my $id (@{$in->{ids}}){my $x=$ITEM[$id]; push @metrics,{itemId=>$id,displayedStock=>0+$x->{todaystock},marketPrice=>$x->{marketprice}||undef,lowestPrice=>$x->{marketprice}?0+$x->{marketpricelow}:undef,highestPrice=>$x->{marketprice}?0+$x->{marketpricehigh}:undef,supplyPoint=>0+$x->{uppoint}};}',
 'END {print encode_json({html=>$disp,metrics=>[@metrics]})} eval $in->{handler};die $@ if $@;'
].join('\n');
const moneyText=n=>'\\'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
const slots=directory=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
const saved=bytes=>{
 const records=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation);
 assert.ok(records.every(x=>Number.isSafeInteger(x.generation)&&x.generation>0));
 return {generation:records[0].generation,world:JSON.parse(records[0].world)};
};
const secretFields=['ownerCredentials','ownerDirectory','careerProof','passwordHash','remoteaddr','privateWire'];
test('C126 F86 actual owner warehouse versus frozen stock CGI and GetMarketStatus',{timeout:180000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c126-warehouse-'));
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
 await ok('register',{expectedRevision:1,ownerName:'auditowner',shopName:'audit warehouse',icon:3,password:'c119SecretPW',confirmation:'c119SecretPW'});
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});
 const inspect=async stage=>{
  const before=await slots(directory),record=saved(before),world=record.world,s=world.shops[0];
  assert.equal(world.shops.length,1);assert.equal(s.id,100);
  assert.ok(s.item.every((n,i)=>n===0||ids.includes(i+1)),'source-limited legal item domain');
  assert.ok(Object.entries(s.exp??{}).every(([k,v])=>!v||ids.includes(Number(k))));
  assert.ok(Object.entries(s.itemtoday??{}).every(([k,v])=>!v||ids.includes(Number(k))));
  const original=JSON.parse(execFileSync('perl',['-e',perl],{input:JSON.stringify({items:itemMeta,shops:[s],population:world.period.dtPeople,types,ids,labels,handler:stockSource}),encoding:'utf8'}));
  const view=await ok('commerce'),w=view.warehouse;
  assert.equal(view.revision,world.revision);assert.equal(w.source,'r4-frozen-owner-warehouse.v1');assert.equal(w.shopId,s.id);
  assert.equal(w.blocked,false);assert.equal(w.marketItems.length,79);
  assert.deepEqual(w.rows,[...w.storageRows,...w.retailRows]);
  const rowStarts=original.html.split('<ROW><cell>').slice(1);
  const sourceIds=rowStarts.flatMap(part=>ids.filter(id=>part.startsWith(itemMeta[id].name+'<cell>')||part.startsWith('<A HREF="action.cgi?key=item&no='+id+'&bk=s&TEST">'+itemMeta[id].name+'</A><cell>')));
  assert.deepEqual(w.rows.map(r=>r.itemId),sourceIds,'source storage then retail order and membership');
  for(const p of original.metrics){
   const m=w.marketItems.find(r=>r.itemId===p.itemId),meta=itemMeta[p.itemId];
   assert.ok(m);for(const k of ['displayedStock','marketPrice','lowestPrice','highestPrice','supplyPoint'])assert.equal(m[k],p[k],stage+' '+p.itemId+' '+k);
   assert.equal(m.popularSeconds,meta.popular);
  }
  for(const row of w.rows){
   const id=row.itemId,meta=itemMeta[id],p=original.metrics.find(r=>r.itemId===id);
   const part=rowStarts.find(x=>x.startsWith(meta.name+'<cell>')||x.startsWith('<A HREF="action.cgi?key=item&no='+id+'&bk=s&TEST">'+meta.name+'</A><cell>'));
   assert.ok(part);assert.equal(row.name,meta.name);assert.equal(row.typeId,meta.type);assert.equal(row.storage,meta.flag==='s');
   assert.equal(row.count,s.item[id-1]);assert.equal(row.experience,s.exp?.[id]??0);
   assert.equal(row.experiencePercent,row.experience?Math.trunc(row.experience/10):null);
   assert.equal(row.soldToday,s.itemtoday?.[id]??0);assert.equal(row.soldYesterday,s.itemyesterday?.[id]??0);
   assert.equal(row.standardPrice,meta.price);assert.equal(row.compiledCost,meta.cost);assert.equal(row.stockLimit,meta.limit);
   assert.ok(part.includes(moneyText(meta.price)));assert.ok(part.includes(moneyText(meta.cost)));assert.ok(part.includes(row.count+'<small>/'+meta.limit+'</small>'));
   assert.deepEqual(row.itemLink,row.count?{kind:'item',no:id,bk:'s'}:null);
   assert.equal(part.includes('key=item&no='+id+'&bk=s&TEST'),Boolean(row.itemLink));
   assert.deepEqual(row.shelfListings,s.showcase.flatMap((listed,i)=>listed===id?[{shelf:i,number:i+1,price:s.price[i]}]:[]));
   if(!row.storage){
    for(const listing of row.shelfListings)assert.ok(part.includes(labels['棚']+listing.number+moneyText(listing.price)));
    if(row.marketPrice!==null)assert.ok(part.includes(moneyText(row.marketPrice)));
    assert.equal(row.marketPrice,p.marketPrice);assert.equal(row.supplyPoint,p.supplyPoint||10);
    const graph=row.graphDisplay.segments.map(x=>x.kind==='text'?x.text:'<img src="/original/'+x.asset+'" width="'+x.width+'" height="'+x.height+'">').join('');
    assert.ok(part.includes(graph),'source rendered graph '+id);
   }
  }
  assert.equal((await call('commerce',undefined,false)).status,401);
  assert.equal((await call('commerce?owner=999')).status,404);
  assert.deepEqual(await slots(directory),before,'read-only warehouse source and denial');
  console.log('C126_WAREHOUSE '+JSON.stringify({stage,revision:view.revision,generation:record.generation,ids:sourceIds,market:original.metrics.filter(x=>x.displayedStock>0)}));
  return view;
 };
 let v=await inspect('initial');
 assert.equal(v.warehouse.rows.find(r=>r.itemId===79).count,5);
 await ok('showcase',{expectedRevision:v.revision,shelf:0,itemId:79,per:100,priceOverride:10000});
 v=await inspect('first-shelf');
 await ok('use',{expectedRevision:v.revision,itemId:63,useId:1,requestedCount:1});
 v=await inspect('expand');
 await ok('showcase',{expectedRevision:v.revision,shelf:1,itemId:79,per:120,priceOverride:12000});
 v=await inspect('duplicate-shelf');
 assert.equal(v.warehouse.marketItems.find(r=>r.itemId===79).displayedStock,10);
 assert.equal(v.warehouse.marketItems.find(r=>r.itemId===79).marketPrice,11000);
 await ok('gift',{expectedRevision:v.revision,itemId:79,useId:0,requestedCount:1});
 v=await inspect('legal-map-exchange');
 assert.equal(v.warehouse.marketItems.find(r=>r.itemId===79).displayedStock,6);
 assert.ok([9,12,14].every(id=>v.warehouse.storageRows.some(r=>r.itemId===id&&r.count===1)));
 const count=v.warehouse.rows.find(r=>r.itemId===79).count;assert.equal(count,3);
 await ok('discard',{expectedRevision:v.revision,itemId:79,count});
 v=await inspect('sold-out-still-listed');
 assert.equal(v.warehouse.marketItems.find(r=>r.itemId===79).marketPrice,null);
 assert.equal(v.warehouse.marketItems.find(r=>r.itemId===79).shelfListings.length,2);
 await stop();origin=await boot();
 assert.equal((await call('commerce')).status,401);
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});
 v=await inspect('same-version-restart');
 await ok('showcase',{expectedRevision:v.revision,shelf:0,itemId:0,per:100,priceOverride:0});
 v=await inspect('remove-first');
 await ok('showcase',{expectedRevision:v.revision,shelf:1,itemId:0,per:100,priceOverride:0});
 v=await inspect('remove-second');
 await ok('logout',{});assert.equal((await call('commerce')).status,401);
});
