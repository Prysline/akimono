import test from 'node:test';
import assert from 'node:assert/strict';
import {fork,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const root=resolve(process.argv[2]??'target');
const pin=async(path,sha)=>{
 const b=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
 return b.toString('utf8');
};


const pins={
 readSource:['modern/tests/original-perl/inc-func.cgi','e7a8add7b0291901e71fe797783b664dff1568a0'],
 detailSource:['modern/tests/original-perl/core-detail.cgi','9a83d26fb29edee4032958f1e6de837a250f3384'],
 customSource:['modern/tests/original-perl/pinned-custom.cgi','93d7f77df648df0c46e5dca4763afd3d2c48654b'],
 configSource:['_config.cgi','87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'],
 localeSource:['modern/tests/original-perl/core-news-zh_TW.po','a512f6887cee214e66828769a382ad2b18bcd5b3'],
 rankingSource:['modern/tests/original-perl/core-inc-html-ranking.cgi','874c006b7cb51eebd0ace80916b09266d5986154'],
 topSource:['modern/tests/original-perl/core-inc-html-top.cgi','65f531659957370efd0ec367679cfd9ad64fb450'],
 pageSource:['modern/tests/original-perl/core-page.cgi','aa8b04dcec124276cb5b4eeeba650137b4449779'],
 timeSource:['modern/tests/original-perl/core-time.cgi','e164091d4dc6de084bb4770e0b9b4bf6005d9f3f'],
 imageSource:['modern/tests/original-perl/core-img.cgi','052f580fdc420c630bb907187d4e2e1382f0c669'],
 dignitySource:['modern/tests/original-perl/core-inc-html-ranking-2.cgi','d2228182c15278cb73b68617261ae3ba618fdc46'],
 ownerInfoSource:['modern/tests/original-perl/core-inc-html-ownerinfo.cgi','cd05f0a0a65c1d8be7e242d4d92754123ce72b1a'],
 itemDsl:['custom/inc-item-data.cgi','7a18185e98b32aee82ca1ce30d6f3c395157dbcb']
};
const sources=Object.fromEntries(await Promise.all(Object.entries(pins).map(async([k,args])=>[k,await pin(...args)])));
const labels=Object.fromEntries([...sources.localeSource.matchAll(/^msgid ("(?:[^"\\]|\\.)*")\nmsgstr ("(?:[^"\\]|\\.)*")$/gm)].map(m=>[JSON.parse(m[1]),JSON.parse(m[2])]));
const types=Array.from({length:11},(_,i)=>sources.itemDsl.match(new RegExp('^[ \\t]*type'+i+'[ \\t]+([^\\s#]+)','mi'))?.[1]);assert.ok(types.every(Boolean));
const blocks=[...sources.itemDsl.matchAll(/^@@ITEM\b[^\r\n]*\r?\n([\s\S]*?)(?=^[ \t]*@@|(?![\s\S]))/gmi)];
const items=Array.from({length:80},()=>({type:0}));
for(const [,body] of blocks){
 const field=k=>body.match(new RegExp('^[ \\t]*'+k+'[ \\t]+([^\\r\\n#]+)','m'))?.[1].trim();
 const id=Number(field('no')),type=types.indexOf(field('type'));
 assert.ok(Number.isSafeInteger(id)&&id>0&&id<=79&&type>=0);
 items[id]={no:id,name:field('name'),code:field('code'),type,existimage:0};
}
assert.equal(items.filter(x=>x.no).length,79);
const helper=name=>{const m=sources.readSource.match(new RegExp('^sub '+name+'\\n\\{\\n[\\s\\S]*?^\\}','m'));assert.ok(m,name);return m[0];};
const configParts=['term','DIGNITY','DIG_POINT'].map(k=>{const m=sources.configSource.match(new RegExp('(@'+k+'=\\([\\s\\S]*?\\);)'));assert.ok(m,k);return m[0];});
const perl=[
 'use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);',
 'sub l {my ($k,@v)=@_;my $s=$in->{labels}{$k}//$k;$s=~s/%1/$v[0]/g if @v;return $s;}',
 ...['GetMoneyString','GetTagImgKao','GetTagImgJob','GetDTPoint','GetTagA','GetMenuTag','GetTime2HMS','Get02D'].map(helper),
 ...['detailSource','pageSource','timeSource','imageSource','customSource'].map(k=>sources[k]),...configParts,
 '$MAX_STOCK_TIME=72*3600;@DT=@{$in->{shops}};foreach(0..$#DT){$DT[$_]{point}=GetDTPoint($DT[$_]);$id2idx{$DT[$_]{id}}=$_;}$DTusercount=@DT;$DT=$DT[0];',
 '@ITEM=@{$in->{items}};@ITEMTYPE=@{$in->{types}};%JOBTYPE=();%GUILD=();',
 '$IMAGE_URL="/original";$COMMON_URL="/guild";$IMAGE_EXT=".gif";$ICON_SIZE="WIDTH=48 HEIGHT=48";$USERPASSURL="TESTTOKEN";',
 '$TB="<table>";$TR="<ROW>";$TDB="<td>";$TDNW="<td nowrap>";$TD="<td>";$TRE="</ROW>";$TBE="</table>";$TDE="</td>";',
 '$RANKING_PAGE_ROWS=10;$TOP_RANKING_PAGE_ROWS=5;$Q{pg}=$in->{page};$Q{key}="log";$NOW_TIME=$in->{now};$MOBILE=0;$GUEST_USER=$in->{guest};',
 '$disp="";eval $in->{handler};die $@ if $@;print encode_json({html=>$disp,dignityNames=>[@DIGNITY],dignityPoints=>[@DIG_POINT],point=>$DT->{point}});'
].join('\n');
const original=(handler,shop,now,guest,page=0)=>JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({handler:sources[handler],shops:[shop],now,guest,page,items,types,labels})}));
function rowHtml(r,guest,homepage){
 const img=(kind,width)=>'<img src="/original/'+kind+'.gif" width="'+width+'" height="12">';
 const p=r.popularity,bar=p.bar;
 assert.ok(bar);
 const popularity='<nobr>'+(bar.filled?img('b',bar.filled):'')+(bar.empty?img('t',bar.empty):'')+' '+p.text+'</nobr><br>';
 const change=r.rankChange.previousRank===null?r.rankChange.text:'<small>('+r.rankChange.text+')</small>';
 const specialty=r.specialtyTypeId?'<IMG class="s" SRC="/original/item-typesign'+r.specialtyTypeId+'.gif"> ':'';
 const itemList=r.showcase.map(i=>'<IMG class="i" SRC="/original/item-type'+i.typeId+'.gif">').join('')+(r.representative?' '+r.representative.name+' '+r.representative.priceText:'');
 const wins=r.wins?'<IMG class="i" SRC="/original/rank'+r.wins.level+'.gif" ALT="'+r.wins.text+'">':'';
 const money=r.wealth.kind==='debt'?'<font color="#cc2266"><b>'+r.wealth.text+'</b></FONT>':r.wealth.kind==='ceiling'?r.wealth.text.replace(/^(\d+)(.*)$/,'$1<font size="-3">$2</font>'):'';
 const link=guest?'':'<a href="'+(homepage?'shop.cgi?ds=':'action.cgi?key=shop-b&ds=')+r.shopId+'&TESTTOKEN">';
 return '<ROW><td align=right><b>No.'+r.rankPosition+'</b>'+change+'<br>'+r.point+
  '<td nowrap><IMG ALT="'+r.ownerName+'" WIDTH=48 HEIGHT=48 BORDER="0" SRC="/original/kao/kao'+r.icon+'.png">'+
  '<td align=center><IMG ALT="'+r.job.name+'" class="j" SRC="/original/job/job'+r.job.code+'.gif">'+
  '<td>'+link+r.shopName+(guest?'':'</a>')+wins+'<BR>'+popularity+
  '<td nowrap>'+r.salesTodayText+'<td nowrap>'+money+'<td nowrap>'+r.experiencePercent+'%'+
  '<td>'+specialty+itemList+'<BR>【'+r.foundedText+'】'+(r.comment&&r.comment!=='0'?r.comment:'')+'</ROW>';
}
const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
const slots=directory=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
const saved=bytes=>{
 const records=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation);
 assert.ok(records.every(x=>Number.isSafeInteger(x.generation)&&x.generation>0));
 return {generation:records[0].generation,world:JSON.parse(records[0].world)};
};
const secretFields=['ownerCredentials','ownerDirectory','careerProof','passwordHash','remoteaddr','privateWire'];
test('C139 F116 native ranking, dignity, TOP, owner header and served client versus frozen Perl',{timeout:180000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c139-ranking-'));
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
 // The client is retrieved from the actual native server, not a substitute module.
 const served=await fetch(origin+'/account-entry-client.js');
 assert.equal(served.status,200);
 const clientBytes=Buffer.from(await served.arrayBuffer());
 assert.equal(createHash('sha1').update('blob '+clientBytes.length+'\0').update(clientBytes).digest('hex'),'e30889132f1639dd6d8e65d27f033b8a119bb9cc');
 assert.deepEqual(clientBytes,await readFile(join(root,'modern/local-ui/account-entry-client.js')));
 const {createAccountEntryClient}=await import('data:text/javascript;base64,'+clientBytes.toString('base64'));
 const nativeClient=auth=>createAccountEntryClient(async(path,options)=>{
  assert.ok(path.startsWith('/api/account/news-'),path);
  return fetch(origin+path,{...options,headers:{...options.headers,...(auth&&cookie?{cookie}:{})}});
 });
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
 await ok('register',{expectedRevision:1,ownerName:'auditowner',shopName:'audit ranking',icon:3,password:'c119SecretPW',confirmation:'c119SecretPW'});
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});


 const inspect=async stage=>{
  const before=await slots(directory),record=saved(before),world=record.world,s=world.shops[0];
  assert.equal(world.shops.length,1);assert.equal(s.guild,'');assert.equal(s.job,'');
  for(const kind of ['ranking','dignity','top']){
   const path='news-'+kind,owner=await ok(path),visitor=await call(path+'/public',undefined,false);
   assert.equal(visitor.status,200);assert.equal(visitor.json.ok,true);
   assert.equal(owner.revision,world.revision);assert.equal(visitor.json.revision,world.revision);
   assert.equal(owner.guest,false);assert.equal(visitor.json.guest,true);assert.equal(visitor.json.ownerInfo,null);
   // Exact client accepts unmodified native server JSON for both authorized contexts.
   for(const [guest,expected] of [[false,owner],[true,visitor.json]]){
    const actual=await nativeClient(!guest).newsRanking({guest,kind});
    assert.equal(actual.kind,'ok',stage+' '+kind+' guest='+guest);
    assert.equal(actual.revision,expected.revision);
    assert.deepEqual(actual.ranking,expected.ranking);
    assert.deepEqual(actual.ownerInfo,expected.ownerInfo);
    if(kind!=='dignity')assert.equal(actual.ranking.mobile,false);
   }
   assert.deepEqual(await nativeClient(false).newsRanking({guest:false,kind}),{kind:'unknown'});
   assert.deepEqual(await nativeClient(true).newsRanking({guest:true,kind}),{kind:'unknown'});
   const header=original('ownerInfoSource',s,world.nowSeconds,false),info=owner.ownerInfo;
   assert.equal(info.shopId,s.id);assert.equal(info.money,s.money);assert.equal(info.point,header.point);
   assert.equal(info.rankPosition,1);
   for(const v of ['<SPAN>RANK</SPAN> '+info.rankPosition,info.labels.shopName+'：</SPAN>'+info.shopName,info.labels.point+'：</SPAN>'+info.point,info.labels.money+'：</SPAN>'+info.moneyText,info.labels.time+'：</SPAN>'+info.clock.label])assert.ok(header.html.includes(v),v);
   assert.equal(original('ownerInfoSource',s,world.nowSeconds,true).html,'');
   if(kind==='dignity'){
    assert.deepEqual(owner.ranking,visitor.json.ranking);
    const orig=original('dignitySource',s,world.nowSeconds,false),groups=owner.ranking.rows;
    assert.equal(groups.length,orig.dignityPoints.length-1);
    const html=groups.map(g=>{
     assert.equal(g.minimum,Number(orig.dignityPoints[g.level]));assert.equal(g.name,orig.dignityNames[g.level]);
     assert.equal(g.shopNamesText,g.shops.join('， '));
     return '<ROW><td><IMG class="i" SRC="/original/dig'+g.level+'.gif" ALT="'+g.name+'">'+g.name+'<td>'+g.shopNamesText+'</ROW>';
    });
    assert.deepEqual(orig.html.match(/<ROW><td><IMG[\s\S]*?<\/ROW>/g),html);
   }else for(const [guest,v] of [[false,owner.ranking],[true,visitor.json.ranking]]){
    const homepage=kind==='top',orig=original(homepage?'topSource':'rankingSource',s,world.nowSeconds,guest);
    assert.equal(v.rows.length,1);assert.equal(v.total,1);assert.equal(v.pageRows,homepage?5:10);
    const r=v.rows[0];assert.equal(r.shopId,s.id);assert.equal(r.rankPosition,1);assert.equal(r.point,orig.point);
    assert.ok(!Object.hasOwn(r,'money'));assert.equal(r.salesToday,s.saletoday??0);assert.equal(r.guild,null);
    assert.deepEqual(r.showcase.map(x=>x.itemId),s.showcase.filter(Boolean));
    if(guest)assert.equal(r.shopLink,null);
    else assert.equal(r.shopLink.kind,homepage?'unavailable-original-handler':'shop-b');
    assert.ok(orig.html.includes('<BIG>●'+v.title+'</BIG>'));
    assert.deepEqual(orig.html.match(/<ROW><td align=right>[\s\S]*?<\/ROW>/g),[rowHtml(r,guest,homepage)]);
   }
   assert.equal((await call(path,undefined,false)).status,401);
   assert.equal((await call(path+'/public')).status,401);
   assert.equal((await call(path+'/public?ownerId=100',undefined,false)).status,404);
   assert.equal((await call(path+'/public',{},false)).status,404);
  }
  assert.deepEqual(await slots(directory),before);
  console.log('C139_RANKING '+JSON.stringify({stage,revision:world.revision,generation:record.generation,ownerId:s.id}));
  return world.revision;
 };
 let rev=await inspect('registered');
 await ok('showcase',{expectedRevision:rev,shelf:0,itemId:79,per:100,priceOverride:10000});
 rev=await inspect('listed');
 await ok('gift',{expectedRevision:rev,itemId:79,useId:0,requestedCount:1});
 rev=await inspect('gift');
 await ok('discard',{expectedRevision:rev,itemId:79,count:3});
 rev=await inspect('discard');
 await stop();origin=await boot();
 assert.equal((await call('news-ranking')).status,401);
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});
 await inspect('restarted');
 await ok('logout',{});assert.equal((await call('news-ranking')).status,401);
});
