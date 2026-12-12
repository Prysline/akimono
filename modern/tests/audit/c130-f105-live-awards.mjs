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

const [award,readSource,detail,custom,config,locale,logSource]=await Promise.all([
 pin('modern/tests/original-perl/core-inc-html-ranking-3.cgi','1803e4a17be304c20fd0776b13b79c36d489a1fc'),
 pin('modern/tests/original-perl/inc-func.cgi','e7a8add7b0291901e71fe797783b664dff1568a0'),
 pin('modern/tests/original-perl/core-detail.cgi','9a83d26fb29edee4032958f1e6de837a250f3384'),
 pin('modern/tests/original-perl/pinned-custom.cgi','93d7f77df648df0c46e5dca4763afd3d2c48654b'),
 pin('_config.cgi','87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'),
 pin('modern/tests/original-perl/core-news-zh_TW.po','a512f6887cee214e66828769a382ad2b18bcd5b3'),
 pin('modern/tests/original-perl/core-log-view.cgi','d499068d1e8df00abbab71e7bcdbb0b1290daaf2')
]);
const labels=Object.fromEntries([...locale.matchAll(/^msgid ("(?:[^"\\]|\\.)*")\nmsgstr ("(?:[^"\\]|\\.)*")$/gm)].map(m=>[JSON.parse(m[1]),JSON.parse(m[2])]));
const helper=name=>{const m=readSource.match(new RegExp('^sub '+name+'\\n\\{\\n[\\s\\S]*?^\\}','m'));assert.ok(m,name);return m[0];};
const terms=config.match(/(@term=\([\s\S]*?\);)/);assert.ok(terms);
const perl=[
 'use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);',
 'sub l {return $in->{labels}{$_[0]} // $_[0]}',
 helper('GetMoneyString'),helper('GetTagImgKao'),detail,custom,terms[0],
 '$MOBILE=0;$IMAGE_URL="/original";$ICON_SIZE="WIDTH=48 HEIGHT=48";',
 '$TB="<table>";$TR="<tr>";$TDNW="<td nowrap>";$TD="<td>";$TRE="</tr>";$disp="";',
 '@DT=@{$in->{shops}};eval $in->{award};die $@ if $@;print encode_json($disp);'
].join('\n');
const rules=[['most-wins','rankingcount','count'],['top-tax','taxyesterday','money'],['richest','money','money'],['poorest','money','money'],['highest-maintenance','costyesterday','money'],['most-garbage','trush','clean'],['most-popular','rank','rank'],['least-popular','rank','rank']];
const htmlFor=view=>{
 const img=(kind,width)=>'<img src="/original/'+kind+'.gif" width="'+width+'" height="12">';
 return '<BIG>●'+view.title+'</BIG><br><br><table>'+view.rows.map((r,i)=>{
  const d=r.display;let value=d.text;
  if(d.bar){const {filled,empty}=d.bar;value='<nobr>'+(filled?img(d.kind==='rank'?'b':'r',filled):'')+(empty?img('t',empty):'')+' '+d.text+'</nobr><br>';}
  return (i?'</tr>':'')+'<tr><td nowrap><IMG ALT="'+r.ownerName+'" WIDTH=48 HEIGHT=48 BORDER="0" SRC="/original/kao/kao'+r.icon+'.png"><td><SPAN>'+r.label+'</SPAN><br><b>'+r.shopName+'</b><td>'+r.metricLabel+'<br>'+value+'<td>'+r.comment;
 }).join('')+'</td></tr></table>';
};
const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
const slots=directory=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
const saved=bytes=>{
 const records=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation);
 assert.ok(records.every(x=>Number.isSafeInteger(x.generation)&&x.generation>0));
 return {generation:records[0].generation,world:JSON.parse(records[0].world)};
};
const secretFields=['ownerCredentials','ownerDirectory','careerProof','passwordHash','remoteaddr','privateWire'];
test('C130 F105 native awards versus frozen original ranking HTML',{timeout:180000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c130-awards-'));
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
 await ok('register',{expectedRevision:1,ownerName:'auditowner',shopName:'audit awards',icon:3,password:'c119SecretPW',confirmation:'c119SecretPW'});
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});

 const inspect=async stage=>{
  const before=await slots(directory),record=saved(before),world=record.world,s=world.shops[0];
  assert.equal(world.shops.length,1);
  const owner=await ok('news-awards'),guest=await call('news-awards/public',undefined,false);
  assert.equal(guest.status,200);assert.equal(guest.json.ok,true);
  assert.equal(owner.revision,world.revision);assert.equal(guest.json.revision,world.revision);
  assert.equal(owner.guest,false);assert.equal(guest.json.guest,true);assert.deepEqual(owner.awards,guest.json.awards);
  const v=owner.awards;assert.equal(v.source,'r4-frozen-news-awards.v1');assert.equal(v.mobile,false);
  assert.equal(v.rows.length,8);
  assert.deepEqual(v.rows.map(r=>[r.key,r.metric,r.display.kind]),rules);
  for(const r of v.rows){
   assert.equal(r.shopId,s.id);assert.equal(r.ownerName,s.name);assert.equal(r.shopName,s.shopname);
   assert.equal(r.icon,String(s.icon));assert.equal(r.comment,s.comment??'');assert.equal(r.value,Number(s[r.metric]??0));
   assert.deepEqual(Object.keys(r).sort(),['key','metric','label','metricLabel','shopId','ownerName','shopName','icon','comment','value','display'].sort());
  }
  const original=JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({shops:[s],award,labels})}));
  assert.equal(htmlFor(v),original,'frozen award CGI HTML semantic projection '+stage);
  assert.equal((await call('news-awards',undefined,false)).status,401);
  assert.equal((await call('news-awards/public')).status,401);
  assert.equal((await call('news-awards/public?ownerId=100',undefined,false)).status,404);
  assert.equal((await call('news-awards/public',{},false)).status,404);
  assert.deepEqual(await slots(directory),before,'read/denial purity '+stage);
  console.log('C130_AWARDS '+JSON.stringify({stage,revision:world.revision,generation:record.generation,rows:v.rows.map(r=>({key:r.key,value:r.value,display:r.display}))}));
  return owner.revision;
 };
 let rev=await inspect('registered');
 await ok('showcase',{expectedRevision:rev,shelf:0,itemId:79,per:100,priceOverride:10000});
 rev=await inspect('listed');
 await ok('gift',{expectedRevision:rev,itemId:79,useId:0,requestedCount:1});
 rev=await inspect('gift');
 await ok('discard',{expectedRevision:rev,itemId:79,count:3});
 rev=await inspect('discard');
 await stop();origin=await boot();
 assert.equal((await call('news-awards')).status,401);
 await ok('login',{ownerName:'auditowner',password:'c119SecretPW'});
 await inspect('restarted');
 await ok('logout',{});assert.equal((await call('news-awards')).status,401);
});
