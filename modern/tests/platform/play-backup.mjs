/** Backup and restore of the local trial with real HTTPS, stores and saves. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cpSync,existsSync,mkdirSync,readdirSync,readFileSync,renameSync,statSync,writeFileSync} from 'node:fs';
import {mkdtemp,realpath,rm} from 'node:fs/promises';
import {request} from 'node:https';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {startLocalPlay} from '../../scripts/play-local.mjs';
import {backupPlay,listBackups,restorePlay} from '../../scripts/play-backup.mjs';

test('a save is backed up and restored as a whole, and no save is ever lost',{timeout:300000},async()=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'play-backup-'))),backups=join(root,'backups');let play=null;
 try{
  const probe=createServer();await new Promise(done=>probe.listen(0,'127.0.0.1',done));const port=probe.address().port;await new Promise(done=>probe.close(done));
  const start=async()=>play=await startLocalPlay({root,port}),stop=async()=>{await play.close();play=null};
  let cookies=[];
  const send=(path,body)=>new Promise((done,no)=>{
   const bytes=body===undefined?null:JSON.stringify(body),{cert}=JSON.parse(readFileSync(join(root,'certificate.json'),'utf8'));
   const req=request({host:'127.0.0.1',port,path,ca:cert,agent:false,method:bytes===null?'GET':'POST',headers:{Origin:'https://127.0.0.1:'+port,'User-Agent':'play-backup',Cookie:cookies.join('; '),
    ...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':'1','Content-Length':Buffer.byteLength(bytes)})}},res=>{
    let text='';res.on('data',x=>text+=x);res.on('end',()=>{
     for(const raw of res.headers['set-cookie']??[]){const pair=raw.split(';')[0];cookies=[...cookies.filter(c=>c.split('=')[0]!==pair.split('=')[0]),pair]}
     done({status:res.statusCode,body:JSON.parse(text)});
    });
   });req.on('error',no);req.end(bytes);
  });
  const early={loginName:'earlyplayer',password:'controlled early password'},late={loginName:'lateplayer',password:'controlled late password'},owner={ownerName:'備份店主',password:'pw_backup'};
  const login=async who=>{cookies=[];return (await send('/api/platform/master/login',who)).status};
  const shop=async()=>{
   assert.equal(await login(early),200);
   assert.equal((await send('/api/platform/street/select',{operatingStreetId:'street-a'})).status,200);
   assert.equal((await send('/street/street-a/api/account/login',owner)).status,200);
   return (await send('/street/street-a/api/account/commerce')).body.shop.id;
  };

  await assert.rejects(backupPlay({root}),/還沒有存檔/);
  assert.deepEqual(await listBackups({root}),[]);
  await start();const save=play.save;
  assert.equal((await send('/api/platform/master/register',early)).status,201);
  assert.equal(await login(early),200);
  assert.equal((await send('/api/platform/street/select',{operatingStreetId:'street-a'})).status,200);
  const {expectedRevision}=(await send('/api/platform/shop/registration-revision',{operatingStreetId:'street-a'})).body;
  const made=await send('/api/platform/shop/register',{operatingStreetId:'street-a',registration:{expectedRevision,ownerName:owner.ownerName,shopName:'備份小店',icon:3,password:owner.password,confirmation:owner.password}});
  assert.equal(made.body.state,'committed',JSON.stringify(made.body));
  await assert.rejects(backupPlay({root}),/已經在執行/);
  await assert.rejects(restorePlay({root,from:'20260101-000000'}),/已經在執行/);
  await stop();

  // A crash leaves ownership locks behind; they are not part of the backup.
  mkdirSync(join(save,'masters','.master-accounts-lock'));
  const now=new Date(2026,0,2,3,4,5),{name,folder,files}=await backupPlay({root,now});
  assert.equal(name,'20260102-030405');assert.ok(files>3);assert.equal(existsSync(join(root,'running.json')),false);
  assert.equal(existsSync(join(folder,'save','masters','.master-accounts-lock')),false);assert.equal(existsSync(join(save,'masters','.master-accounts-lock')),true);
  assert.equal((await backupPlay({root,now})).name,'20260102-030406');
  assert.deepEqual((await listBackups({root})).map(row=>[row.name,row.usable,row.damaged]),[['20260102-030406',true,false],['20260102-030405',true,false]]);

  await start();assert.equal(play.resumed,true);
  assert.equal((await send('/api/platform/master/register',late)).status,201);assert.equal(await login(late),200);await stop();
  const master=()=>readFileSync(join(save,'masters','master-accounts.json'),'utf8'),after=master();

  // Nothing is replaced unless the whole backup is intact and loadable.
  const spoil=(target,change)=>{cpSync(folder,join(backups,target),{recursive:true,preserveTimestamps:true});change(join(backups,target))};
  spoil('20250101-000001',at=>writeFileSync(join(at,'save','masters','master-accounts.json'),after));
  spoil('20250101-000002',at=>writeFileSync(join(at,'save','extra.json'),'{}'));
  spoil('20250101-000003',at=>{const file=join(at,'manifest.json');writeFileSync(file,JSON.stringify({...JSON.parse(readFileSync(file,'utf8')),runtime:'0'.repeat(12)}))});
  spoil('20250101-000004',at=>writeFileSync(join(at,'manifest.json'),'{'));
  for(const [from,why] of [['20250101-000001',/內容和備份當時不同/],['20250101-000002',/內容和備份當時不同/],['20250101-000003',/另一個程式版本/],['20250101-000004',/清單遺失或損壞/],['20240101-000000',/找不到備份/],['../save',/找不到備份/]]){
   await assert.rejects(restorePlay({root,from}),why);
   assert.equal(master(),after);assert.equal(readdirSync(root).some(entry=>entry.startsWith('restoring-')),false);
  }
  assert.deepEqual((await listBackups({root})).slice(2).map(row=>[row.usable,row.damaged]),[[false,true],[false,false],[true,false],[true,false]]);

  const restored=await restorePlay({root,from:name,now});assert.equal(restored.save,save);assert.equal(restored.kept,'20260102-030405-before-restore');
  // Loading a street compares these times with the ones recorded in the save.
  for(const file of JSON.parse(readFileSync(join(folder,'manifest.json'),'utf8')).files)
   assert.equal(Math.floor(statSync(join(save,file.path)).mtimeMs/1000),Math.floor(file.mtimeMs/1000),file.path);
  await start();assert.equal(play.resumed,true);assert.equal(play.olderSaves,0);
  assert.equal(await login(late),401);assert.equal(await shop(),made.body.receipt.shopId);await stop();

  // The replaced save comes back the same way.
  await restorePlay({root,from:restored.kept,now});assert.equal(master(),after);
  await start();assert.equal(await login(late),200);assert.equal(await shop(),made.body.receipt.shopId);await stop();

  // Interrupted between setting the old save aside and putting the new one in.
  const aside=join(backups,'20270101-000000-before-restore');mkdirSync(aside);renameSync(save,join(aside,'save'));mkdirSync(join(root,save.split(/[\\/]/).at(-1).replace('save-','restoring-')));
  await assert.rejects(startLocalPlay({root,port}),/還原沒有完成/);assert.equal(existsSync(save),false);
  assert.equal((await restorePlay({root,from:name})).kept,null);
  await start();assert.equal(await login(late),401);assert.equal(await shop(),made.body.receipt.shopId);await stop();
  assert.equal(existsSync(join(aside,'save','ready.json')),true);

  const usage=spawnSync(process.execPath,[fileURLToPath(new URL('../../scripts/play-backup.mjs',import.meta.url)),'restore','--force'],{encoding:'utf8'});
  assert.equal(usage.status,1);assert.match(usage.stderr,/用法/);
 }finally{
  await play?.close().catch(()=>{});
  await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:200});
 }
});
