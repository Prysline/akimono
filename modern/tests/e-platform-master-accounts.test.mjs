import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFileMasterAccountStore} from '../src/platform/file-master-account-store.mjs';
import {createMasterSessions} from '../src/platform/master-sessions.mjs';
const credentials=(loginName='first')=>({loginName,password:'test only master password 123'});
function directory(){return fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'akimono-master-')))}
test('E3.7 master registration persists opaque identity, private verifier, uniqueness and restart authentication',async t=>{
 const directoryPath=directory();
 let store;
 t.after(()=>{try{store?.close()}finally{fs.rmSync(directoryPath,{recursive:true,force:true})}});
 store=createFileMasterAccountStore({directory:directoryPath,mode:'create'});
 assert.throws(()=>createFileMasterAccountStore({directory:directoryPath,mode:'open'}),{code:'MASTER_ACCOUNT_STORE_LOCKED'});
 await assert.rejects(store.register({...credentials(),accountId:'account-forged'}),{code:'INVALID_MASTER_CREDENTIALS'});
 const [a,b]=await Promise.all([store.register(credentials()),store.register(credentials('second'))]);
 assert.match(a.accountId,/^account-[a-f0-9]{32}$/);assert.notEqual(a.accountId,b.accountId);
 assert.deepEqual(Object.keys(a).sort(),['accountId','loginName']);
 const attempts=await Promise.allSettled([store.register(credentials('third')),store.register(credentials('third'))]);
 assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(attempts.find(x=>x.status==='rejected').reason.code,'MASTER_LOGIN_UNAVAILABLE');
 const file=join(directoryPath,'master-accounts.json'),raw=fs.readFileSync(file,'utf8');
 assert.ok(!raw.includes(credentials().password));
 const rows=JSON.parse(raw).rows;assert.equal(rows.length,3);
 assert.notEqual(rows[0].salt,rows[1].salt);assert.notEqual(rows[0].verifier,rows[1].verifier);
 assert.equal((fs.statSync(file).mode&0o077),0);
 assert.deepEqual(await store.authenticate(credentials()),{accountId:a.accountId});
 assert.equal(await store.authenticate({...credentials(),password:'wrong password 123'}),null);
 assert.equal(await store.authenticate(credentials('absent')),null);
 assert.equal(fs.readFileSync(file,'utf8'),raw);
 // Login remains valid when another account commits during its KDF.
 const [fourth,authenticated]=await Promise.all([store.register(credentials('fourth')),store.authenticate(credentials())]);
 assert.ok(fourth.accountId);assert.deepEqual(authenticated,{accountId:a.accountId});
 const afterConcurrent=fs.readFileSync(file,'utf8');
 store.close();
 store=createFileMasterAccountStore({directory:directoryPath,mode:'open'});
 assert.deepEqual(store.readAccount(a.accountId),a);
 assert.deepEqual(await store.authenticate(credentials()),{accountId:a.accountId});
 assert.equal(fs.readFileSync(file,'utf8'),afterConcurrent);
});
test('E3.7 master session has independent opaque tokens, expiry, logout and restart revocation',async t=>{
 const d=directory();let accounts;
 t.after(()=>{try{accounts?.close()}finally{fs.rmSync(d,{recursive:true,force:true})}});
 accounts=createFileMasterAccountStore({directory:d,mode:'create'});
 const a=await accounts.register(credentials()),b=await accounts.register(credentials('second'));
 let now=1000;
 const sessions=createMasterSessions({accounts,clock:()=>now});
 const [s1,s2]=await Promise.all([sessions.login(credentials()),sessions.login(credentials('second'))]);
 assert.match(s1.token,/^[a-f0-9]{64}$/);assert.notEqual(s1.token,s2.token);
 assert.deepEqual(sessions.resolve(s1.token),{accountId:a.accountId});
 assert.deepEqual(sessions.resolve(s2.token),{accountId:b.accountId});
 assert.equal(sessions.resolve(a.accountId),null);assert.equal(sessions.resolve({accountId:a.accountId}),null);
 assert.equal(sessions.logout(s1.token),true);assert.equal(sessions.resolve(s1.token),null);
 assert.deepEqual(sessions.resolve(s2.token),{accountId:b.accountId});
 now=s2.expiresAt;assert.equal(sessions.resolve(s2.token),null);
 now=1000;assert.equal(sessions.resolve(s2.token),null);
 const s3=await sessions.login(credentials());assert.ok(s3.expiresAt>now);
 const fresh=createMasterSessions({accounts});assert.equal(fresh.resolve(s3.token),null);
 sessions.close();assert.equal(sessions.resolve(s3.token),null);fresh.close();
});
test('a master password change replaces one verifier, ends every session of the account and survives a restart',async t=>{
 const d=directory();let accounts;
 t.after(()=>{try{accounts?.close()}finally{fs.rmSync(d,{recursive:true,force:true})}});
 accounts=createFileMasterAccountStore({directory:d,mode:'create'});
 const file=join(d,'master-accounts.json'),read=()=>JSON.parse(fs.readFileSync(file,'utf8'));
 const a=await accounts.register(credentials()),b=await accounts.register(credentials('second'));
 const sessions=createMasterSessions({accounts}),currentPassword=credentials().password,newPassword='another test password 456';
 const here=await sessions.login(credentials()),elsewhere=await sessions.login(credentials()),other=await sessions.login(credentials('second'));
 const before=read();
 assert.equal(await sessions.changePassword(here.token,{currentPassword:'wrong password 123',newPassword}),null);
 await assert.rejects(sessions.changePassword(here.token,{currentPassword,newPassword:currentPassword}),{code:'MASTER_PASSWORD_UNCHANGED'});
 for(const bad of ['short','x'.repeat(129),undefined])await assert.rejects(sessions.changePassword(here.token,{currentPassword,newPassword:bad}),{code:'INVALID_MASTER_PASSWORD_CHANGE'});
 await assert.rejects(sessions.changePassword('0'.repeat(64),{currentPassword,newPassword}),{code:'MASTER_SESSION_REQUIRED'});
 // Logging out while the slow derivations run cancels the change.
 const leaving=await sessions.login(credentials()),cancelled=sessions.changePassword(leaving.token,{currentPassword,newPassword});
 sessions.logout(leaving.token);await assert.rejects(cancelled,{code:'MASTER_PASSWORD_CHANGE_CONFLICT'});
 assert.deepEqual(read(),before);assert.ok(sessions.resolve(elsewhere.token));
 const renewed=await sessions.changePassword(here.token,{currentPassword,newPassword});
 assert.deepEqual(sessions.resolve(renewed.token),{accountId:a.accountId});
 assert.equal(sessions.resolve(here.token),null);assert.equal(sessions.resolve(elsewhere.token),null);
 assert.deepEqual(sessions.resolve(other.token),{accountId:b.accountId});
 const after=read();
 assert.equal(after.revision,before.revision);assert.deepEqual(after.rows[1],before.rows[1]);
 assert.equal(after.rows[0].accountId,a.accountId);assert.notEqual(after.rows[0].salt,before.rows[0].salt);assert.notEqual(after.rows[0].verifier,before.rows[0].verifier);
 // Two changes at once: only one can win.
 const third='a third test password 789',results=await Promise.allSettled([third,third+'0'].map(p=>accounts.changePassword({accountId:a.accountId,currentPassword:newPassword,newPassword:p})));
 assert.deepEqual(results.map(r=>r.status).sort(),['fulfilled','rejected']);
 const won=results[0].status==='fulfilled'?third:third+'0';
 accounts.close();accounts=createFileMasterAccountStore({directory:d,mode:'open'});
 assert.equal(await accounts.authenticate(credentials()),null);
 assert.deepEqual(await accounts.authenticate({...credentials(),password:won}),{accountId:a.accountId});
 assert.deepEqual(await accounts.authenticate(credentials('second')),{accountId:b.accountId});
});
test('E3.7 master ledger refuses dirty creation and fences modified bytes without rewriting',async t=>{
 const d=directory();let store;
 t.after(()=>{try{store?.close()}finally{fs.rmSync(d,{recursive:true,force:true})}});
 fs.writeFileSync(join(d,'unknown'),'keep',{mode:0o600});
 assert.throws(()=>createFileMasterAccountStore({directory:d,mode:'create'}),{code:'MASTER_ACCOUNT_DIRECTORY_NOT_EXPECTED'});
 assert.equal(fs.readFileSync(join(d,'unknown'),'utf8'),'keep');
 fs.unlinkSync(join(d,'unknown'));
 store=createFileMasterAccountStore({directory:d,mode:'create'});
 const a=await store.register(credentials());
 const file=join(d,'master-accounts.json'),raw=fs.readFileSync(file,'utf8')+' ';
 fs.writeFileSync(file,raw);
 assert.throws(()=>store.readAccount(a.accountId),{code:'MASTER_ACCOUNT_RECOVERY_REQUIRED'});
 await assert.rejects(store.register(credentials('second')),{code:'MASTER_ACCOUNT_RECOVERY_REQUIRED'});
 assert.equal(fs.readFileSync(file,'utf8'),raw);
 store.close();
 assert.throws(()=>createFileMasterAccountStore({directory:d,mode:'open'}),{code:'INVALID_MASTER_ACCOUNT_STORE'});
 assert.equal(fs.readFileSync(file,'utf8'),raw);
});

test('E3.7.54 master: replacement after final descriptor stat cannot return an authenticated identity',async t=>{
 const d=directory(),outside=directory();let store;
 t.after(()=>{try{store?.close()}finally{fs.rmSync(d,{recursive:true,force:true});fs.rmSync(outside,{recursive:true,force:true})}});
 store=createFileMasterAccountStore({directory:d,mode:'create'});
 const a=await store.register(credentials()),file=join(d,'master-accounts.json');
 const before=fs.readFileSync(file),kept=join(outside,'original'),foreign=join(outside,'replacement');
 fs.writeFileSync(foreign,'foreign registry',{mode:0o600});
 const stat=fs.fstatSync;let calls=0,swapped=false;
 const m=t.mock.method(fs,'fstatSync',(fd,...args)=>{
  const result=stat(fd,...args);
  // Authenticate checks the ledger twice, before and after the KDF.
  // Exchange only after the final descriptor stat of the second read.
  if(++calls===4){fs.renameSync(file,kept);fs.renameSync(foreign,file);swapped=true}
  return result;
 });
 try{await assert.rejects(store.authenticate(credentials()),{code:'MASTER_ACCOUNT_RECOVERY_REQUIRED'})}
 finally{m.mock.restore()}
 assert.equal(swapped,true);assert.deepEqual(fs.readFileSync(kept),before);
 assert.equal(fs.readFileSync(file,'utf8'),'foreign registry');
 assert.throws(()=>store.readAccount(a.accountId),{code:'MASTER_ACCOUNT_RECOVERY_REQUIRED'});
 await assert.rejects(store.register(credentials('second')),{code:'MASTER_ACCOUNT_RECOVERY_REQUIRED'});
 assert.equal(fs.readFileSync(file,'utf8'),'foreign registry');
});
