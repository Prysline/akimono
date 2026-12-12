import test from 'node:test';
import assert from 'node:assert/strict';
import {fork,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root=resolve(process.argv[2]??'target');
async function pin(path,sha){
 const b=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
 return b.toString('utf8');
}
const [logSource,pageSource,timeSource,locale,config]=await Promise.all([
 pin('modern/tests/original-perl/pinned-log.cgi','0f9143c49d1552233f27754e3937e1cdc2740f0a'),
 pin('modern/tests/original-perl/core-page.cgi','aa8b04dcec124276cb5b4eeeba650137b4449779'),
 pin('modern/tests/original-perl/core-time.cgi','e164091d4dc6de084bb4770e0b9b4bf6005d9f3f'),
 pin('modern/tests/original-perl/core-news-zh_TW.po','a512f6887cee214e66828769a382ad2b18bcd5b3'),
 pin('_config.cgi','87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0')
]);
assert.match(config,/\$LIST_PAGE_ROWS_PC\s*=\s*25\s*;/);
assert.match(config,/\$MAIN_LOG_PAGE_ROWS\s*=\s*10\s*;/);
assert.match(config,/\$TZ_JST\s*=\s*60\*60\*9\s*;/);
const labels={};
for(const k of ['情報はありません','秘','重要','情報','行動']){
 const marker='msgid '+JSON.stringify(k)+'\nmsgstr ',i=locale.indexOf(marker);
 assert.ok(i>=0,k);labels[k]=JSON.parse(locale.slice(i+marker.length).split('\n')[0]);
}
// One fresh Perl process for every query: original /o regexes must not
// accidentally retain a prior query's interpolation across CGI requests.
const perl=[
 'use utf8;use JSON::PP;use File::Temp qw(tempdir);no strict;no warnings;local $/;my $in=decode_json(<STDIN>);$dir=tempdir(CLEANUP=>1);',
 'sub GetPath{return "$dir/$_[0].cgi"} sub l{my($s)=@_;return $in->{labels}{$s}//$s;}',
 'for my $name(qw(log0 log1)){open(my $fh,">:encoding(UTF-8)",GetPath($name)) or die $!;print $fh $in->{live}{$name};close($fh);}',
 'for my $k(qw(log page time)){eval $in->{$k};die $@ if $@;}',
 '$TZ_JST=9*3600;local $/="\\n";ReadLog($in->{id},$in->{mode},$in->{keyword},$in->{target});',
 'my $empty=@MESSAGE==1 && $MESSAGE[0] eq "0\\t0\\t0\\t".l("情報はありません")."\\n";',
 'my @paging=$in->{topic}?(0,0,9,0,0,0):GetPage($in->{pg},25,scalar(@MESSAGE));',
 'my @rows;for my $i($paging[1]..$paging[2]){next unless defined $MESSAGE[$i] && !$empty;my($ts,$m,$id,$msg)=split(/\\t/,$MESSAGE[$i]);chop($msg);my $own=$id==$in->{id};push @rows,{timestamp=>0+$ts,mode=>0+$m,private=>$own?JSON::PP::true:JSON::PP::false,message=>$msg,timeLabel=>$own?undef:GetTime2FormatTime($ts)};}',
 'print encode_json({rows=>[@rows],total=>$empty?0:scalar(@MESSAGE),paging=>[@paging]});'
].join('\n');
const sourceRead=(world,id,q)=>JSON.parse(execFileSync('perl',['-e',perl],{
 input:JSON.stringify({live:Object.fromEntries(['log0','log1'].map(n=>[n,world.period.disk.live[n+'.cgi'].bytes])),id,labels,...q,log:logSource,page:pageSource,time:timeSource,pg:q.page}),
 encoding:'utf8',timeout:30000
}));
const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
async function session(t){
 const directory=await mkdtemp(join(tmpdir(),'c127-news-'));
 let child,exited,origin,cookie='';
 const stop=async()=>{if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;};
 t.after(async()=>{await stop();await rm(directory,{recursive:true,force:true});});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...safeEnv,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');let out='',timer;child.stderr.resume();
  try{origin=await Promise.race([new Promise((resolve,reject)=>{
   child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
   exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
 }
 await boot();
 // http.request path preserves a terminal '?' in the actual request-target.
 const raw=(path,body,auth=true)=>new Promise((resolve,reject)=>{
  const url=new URL(origin),payload=body===undefined?null:JSON.stringify(body);
  const req=http.request({hostname:url.hostname,port:url.port,path:'/api/account/'+path,method:payload===null?'GET':'POST',
   headers:{...(auth&&cookie?{cookie}:{}),...(payload===null?{}:{origin,'content-type':'application/json','content-length':Buffer.byteLength(payload)})}},res=>{
   const chunks=[];res.on('data',b=>chunks.push(b));res.on('error',reject);res.on('end',()=>{
    try{
     const wire=Buffer.concat(chunks).toString('utf8'),json=JSON.parse(wire);
     for(const k of ['ownerCredentials','ownerDirectory','careerProof','passwordHash','remoteaddr','c127SecretPW'])assert.ok(!wire.includes(k),'private field '+k);
     const issued=res.headers['set-cookie']?.[0];if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
     resolve({status:res.statusCode,json});
    }catch(e){reject(e);}
   });
  });
  req.setTimeout(30000,()=>req.destroy(Error('HTTP timeout '+path)));
  req.on('error',reject);req.end(payload??undefined);
 });
 const ok=async(path,body,auth=true)=>{const r=await raw(path,body,auth);assert.equal(r.status,200,path+' '+r.json.code);return r.json;};
 const bytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8').catch(e=>{if(e.code==='ENOENT')return null;throw e;})));
 return {raw,ok,bytes,stop,boot,origin:()=>origin};
}

test('C127 F95 raw invalid query request-target contract (separate from fetch normalization)',{timeout:120000},async t=>{
 const s=await session(t),before=await s.bytes();
 assert.equal(before.filter(x=>x!==null).length,1,'fresh generation has exactly one committed slot');
 assert.equal(JSON.parse(before.find(x=>x!==null)).generation,1);
 const paths={
  'news/public':['mode=4','page=-1','page=01','page=9007199254740992','keyword=%','keyword=%00','keyword=a&keyword=b','ownerId=100','target=%FF',''],
  'market-survey/public':['page=-1','tp=11','itn=80','tp=1&tp=2','actor=100','page=01','page=9007199254740992','x=0','']
 };
 const failures=[];
 for(const [path,cases] of Object.entries(paths)){
  assert.equal((await s.raw(path,undefined,false)).status,200);
  for(const q of cases){
   const result=await s.raw(path+'?'+q,undefined,false);
   console.log('C127_RAW_QUERY '+JSON.stringify({path,q,status:result.status,code:result.json.code}));
   if(result.status!==404)failures.push({path,q,status:result.status});
  }
  const normalized=await fetch(s.origin()+'/api/account/'+path+'?');
  console.log('C127_FETCH_EMPTY_QUERY '+JSON.stringify({path,status:normalized.status}));
  await normalized.arrayBuffer();
 }
 const quoted=await s.ok('news/public?keyword=O%27Reilly',undefined,false);
 assert.equal(quoted.news.search.keyword,"O'Reilly");
 assert.deepEqual(await s.bytes(),before,'public reads and invalid queries preserve both slots');
 assert.deepEqual(failures,[],'raw request-target rejection, not normalized fetch URL');
});

test('C127 F95 legal committed news vs original Perl ReadLog, GetPage and time labels',{timeout:180000},async t=>{
 const s=await session(t),{raw,ok,bytes}=s;
 assert.equal((await raw('news',undefined,false)).status,401);
 assert.equal((await raw('news/topic',undefined,false)).status,401);
 const initial=await ok('news/public',undefined,false);assert.deepEqual(initial.news.rows,[]);
 await ok('register',{expectedRevision:1,ownerName:'auditowner',shopName:'audit news',icon:3,password:'c127SecretPW',confirmation:'c127SecretPW'});
 await ok('login',{ownerName:'auditowner',password:'c127SecretPW'});
 let v=await ok('commerce');
 async function inspect(stage){
  const before=await bytes();assert.ok(before.every(x=>x!==null),'registered world retains both slots');
  const rec=before.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0],world=JSON.parse(rec.world);
  assert.equal(world.shops.length,1);const shop=world.shops[0];assert.equal(shop.id,100);
  const cases=[
   {guest:true},{guest:false},{guest:false,topic:true},{guest:false,keyword:'禮物卷',page:999},
   {guest:true,keyword:'禮物卷'},{guest:false,mode:3},{guest:false,target:shop.shopname},
   {guest:true,keyword:"O'Reilly"},{guest:false,keyword:'0'},{guest:false,keyword:'[no-match]'}
  ];
  for(const c of cases){
   const q={mode:0,keyword:'',target:'',page:0,topic:false,...c};
   const path=q.topic?'news/topic':q.guest?'news/public':'news';
   const enc=x=>encodeURIComponent(x).replace(/'/g,'%27');
   const query=q.topic?'':'?page='+q.page+'&mode='+q.mode+'&keyword='+enc(q.keyword)+'&target='+enc(q.target);
   const r=await ok(path+query,undefined,!q.guest),dto=r.news;
   assert.equal(r.revision,world.revision);assert.equal(dto.source,'r4-frozen-street-news.v1');
   assert.equal(dto.guest,q.guest);assert.equal(dto.topic,q.topic);assert.equal(dto.pageRows,q.topic?10:25);
   const input=q.topic?{...q,mode:0,keyword:'',target:shop.shopname,page:0}:q;
   const oracle=sourceRead(world,q.guest?-1:shop.id,input);
   const actual=dto.rows.map(({timestamp,mode,private:own,message,timeLabel})=>({timestamp,mode,private:own,message,timeLabel}));
   assert.deepEqual(actual,oracle.rows,stage+' '+JSON.stringify(c));
   assert.equal(dto.total,oracle.total);const [p,,,next,prev,max]=oracle.paging;
   assert.deepEqual([dto.page,dto.pageNext,dto.pagePrev,dto.pageMax],[p,next,prev,max]);
   assert.equal(Boolean(dto.emptyRow),oracle.rows.length===0);
   if(dto.emptyRow)assert.equal(dto.emptyRow.message,labels['情報はありません']);
   if(q.guest)assert.ok(dto.rows.every(r=>!r.private));
   assert.ok(dto.rows.every(r=>!Object.hasOwn(r,'wire')&&!Object.hasOwn(r,'id')));
   if(q.topic)assert.equal(dto.search,null);else assert.equal(dto.search.keyword,q.keyword);
   console.log('C127_NEWS '+JSON.stringify({stage,revision:r.revision,generation:rec.generation,guest:q.guest,topic:q.topic,total:dto.total,rows:dto.rows.length,mode:q.mode,keyword:q.keyword}));
  }
  assert.equal((await raw('news/public')).status,401);
  assert.equal((await raw('news?ownerId=999')).status,404);
  assert.deepEqual(await bytes(),before,'news reads and denials preserve both slots');
 }
 await inspect('initial-owner');
 await ok('showcase',{expectedRevision:v.revision,shelf:0,itemId:79,per:100,priceOverride:10000});
 v=await ok('commerce');await inspect('listed');
 const owner=await ok('news'),guest=await ok('news/public',undefined,false);
 const privateRows=owner.news.rows.filter(r=>r.private);
 assert.ok(privateRows.some(r=>r.message.includes('禮物卷')&&r.message.includes('陳列')),'non-vacuous source private log');
 assert.ok(!guest.news.rows.some(r=>privateRows.some(p=>p.message===r.message)));
 await ok('showcase',{expectedRevision:v.revision,shelf:0,itemId:79,per:110,priceOverride:11000});
 v=await ok('commerce');await inspect('repriced');
 await s.stop();await s.boot();assert.equal((await raw('news')).status,401);
 await ok('login',{ownerName:'auditowner',password:'c127SecretPW'});
 v=await ok('commerce');await inspect('same-version-restart');
 await ok('showcase',{expectedRevision:v.revision,shelf:0,itemId:0,per:100,priceOverride:0});
 await inspect('removed');
 await ok('logout',{});assert.equal((await raw('news')).status,401);
});
