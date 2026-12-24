import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
import {createPeriodMemoryWorld} from '../src/game-core-contract.mjs';
import {createStableOwnerSessions} from '../src/r4-stable-owner-sessions.mjs';
import {createOwnerCredentialRecord,rebindOwnerCredentialForRename,changeOwnerCredentialPassword,verifyOwnerCredential,createCredentialOwnerAuthenticator,validateCommittedOwnerCredentials,createCommittedOwnerCredentialReader} from '../src/r4-owner-credential-record.mjs';
import {createLifecycleCommandPreflight} from '../src/reviewed-shop-lifecycle-command.mjs';
const read=p=>normalizeLocalSourceText(readFileSync(new URL(p,import.meta.url),'utf8'));
const source={configSource:read('../../_config.cgi'),readSource:read('./original-perl/inc-func.cgi'),loginSource:read('./original-perl/pinned-login.cgi')};
function fixture(){
 let world={...createPeriodMemoryWorld({worldId:'w',streetId:'s',nowSeconds:100000,period:{}}),revision:7,shops:[{id:1,name:'owner',status:1}]},now=50000;
 const binding=()=>({worldId:world.worldId,streetId:world.streetId,shopId:1,ownerName:'owner',revision:world.revision});
 const deps={...source,readWorld:()=>world,authenticateOwner:({request})=>request.verified===true?binding():null,readSessionToken:request=>request.cookie,clock:()=>now};
 const authority=createStableOwnerSessions(deps);
 return {deps,authority,get world(){return world},set world(w){world=w},get now(){return now},set now(n){now=n}};
}
test('LC-D1 session issue/replacement, exact original timeout equality and stable current revision',async()=>{
 const f=fixture(),a=f.authority;
 await assert.rejects(a.issue({verified:false}),/login denied/);
 const first=await a.issue({verified:true}),second=await a.issue({verified:true});
 assert.match(first.token,/^[a-f0-9]{64}$/);assert.notEqual(first.token,second.token);
 const resolve=token=>a.resolveAuthenticatedActor({request:{cookie:token},world:f.world});
 assert.throws(()=>resolve(first.token),/session denied/);
 f.now+=3600;assert.equal(resolve(second.token).revision,7);
 f.world={...f.world,revision:8};f.now+=3600;
 const binding=resolve(second.token);assert.deepEqual(binding,{worldId:'w',streetId:'s',shopId:1,ownerName:'owner',revision:8});
 assert.ok(!JSON.stringify(binding).includes(second.token));
 f.now+=3601;assert.throws(()=>resolve(second.token),/session denied/);
});
test('platform shop restriction applies to issue, resolve and revoke, and fails closed',async()=>{
 const f=fixture();let published=0;
 const restricted=createStableOwnerSessions({...f.deps,readRequiredShopId:r=>typeof r.shop==='function'?r.shop():r.shop,
  publishAuthenticatedLogin:()=>{published++;f.world={...f.world,revision:f.world.revision+1};return {ok:true,world:f.world}}});
 const revoked=()=>{throw Error('master session ended')};
 for(const shop of [2,undefined,'1'])await assert.rejects(restricted.issue({verified:true,shop}),/login denied/);
 await assert.rejects(restricted.issue({verified:true,shop:revoked}),/master session ended/);
 assert.equal(published,0);
 const {token}=await restricted.issue({verified:true,shop:1});assert.equal(published,1);
 const resolve=shop=>restricted.resolveAuthenticatedActor({request:{cookie:token,shop},world:f.world});
 for(const shop of [1,null,()=>1])assert.equal(resolve(shop).shopId,1);
 for(const shop of [2,undefined])assert.throws(()=>resolve(shop),/session denied/);
 assert.throws(()=>resolve(revoked),/master session ended/);
 assert.equal(restricted.revoke({cookie:token,shop:2}),false);assert.equal(resolve(1).shopId,1);
 assert.equal(restricted.revoke({cookie:token,shop:1}),true);assert.throws(()=>resolve(1),/session denied/);
});
test('LC-D1 stable ID prevents original same-name old session alias and plugs into actual preflight',async()=>{
 const f=fixture(),a=f.authority,{token}=await a.issue({verified:true});
 const prepare=createLifecycleCommandPreflight({readWorld:f.deps.readWorld,resolveAuthenticatedActor:a.resolveAuthenticatedActor});
 const request={cookie:token},body={expectedRevision:7,confirmation:'restart'};
 const plan=await prepare({kind:'restart-shop',request,body});assert.equal(plan.actorRef.shopId,1);
 f.world={...f.world,revision:8,shops:[{...f.world.shops[0],foundation:100000}]};
 a.reconcileCommittedWorld();
 assert.equal((await prepare({kind:'restart-shop',request,body:{...body,expectedRevision:8}})).actorRef.shopId,1);
 f.world={...f.world,revision:9,shops:[]};a.reconcileCommittedWorld();
 f.world={...f.world,revision:10,shops:[{id:2,name:'owner',status:1}]};
 await assert.rejects(prepare({kind:'restart-shop',request,body:{...body,expectedRevision:10}}),/authenticated owner/);
 assert.equal(a.revoke(request),false);
});
test('LC-D1 authentication race, credential-bearing binding and source drift reject without issuing',async()=>{
 const f=fixture();
 const race=createStableOwnerSessions({...f.deps,authenticateOwner:()=>{f.world={...f.world,revision:8};return {worldId:'w',streetId:'s',shopId:1,ownerName:'owner',revision:7};}});
 await assert.rejects(race.issue({}),/login denied/);
 const extra=createStableOwnerSessions({...f.deps,authenticateOwner:()=>({worldId:'w',streetId:'s',shopId:1,ownerName:'owner',revision:8,password:'secret'})});
 await assert.rejects(extra.issue({}),/login denied/);
 assert.throws(()=>createStableOwnerSessions({...f.deps,loginSource:source.loginSource+'\n'}),/source drift/);
});

test('LC-D1 actual private credential verifier binds stable identity and plugs into existing session service',async()=>{
 const f=fixture(),newSource=read('./original-perl/new.cgi');
 const binding={worldId:'w',streetId:'s',shopId:1,ownerName:'owner'};
 let record=await createOwnerCredentialRecord({newSource,binding,password:'old_pw'});
 assert.ok(Object.isFrozen(record)&&Object.isFrozen(record.binding));
 assert.ok(!JSON.stringify(record).includes('old_pw'));
 assert.equal(await verifyOwnerCredential({record,binding,password:'wrong_pw'}),false);
 assert.equal(await verifyOwnerCredential({record,binding:{...binding,streetId:'other'},password:'old_pw'}),false);
 assert.equal(await verifyOwnerCredential({record:{...record,hash:'x'},binding,password:'old_pw'}),false);
 assert.equal(await verifyOwnerCredential({record:{...record,hash:record.hash+'\n'},binding,password:'old_pw'}),false);
 assert.equal(await verifyOwnerCredential({record:{...record,salt:record.salt+'\n'},binding,password:'old_pw'}),false);
 assert.equal(await verifyOwnerCredential({record:{...record,binding:{...binding,shopId:2}},binding:{...binding,shopId:2},password:'old_pw'}),false);
 await assert.rejects(createOwnerCredentialRecord({newSource,binding,password:'owner'}),/invalid registration/);
 await assert.rejects(createOwnerCredentialRecord({newSource,binding,password:'x:y'}),/invalid registration/);
 await assert.rejects(createOwnerCredentialRecord({newSource,binding,password:'0'}),/invalid registration/);
 await assert.rejects(createOwnerCredentialRecord({newSource,binding,password:'abc\n'}),/invalid registration/);
 await assert.rejects(createOwnerCredentialRecord({newSource:newSource+' ',binding,password:'old_pw'}),/invalid registration/);
 const authenticateOwner=createCredentialOwnerAuthenticator({
   readCredentials:req=>({ownerName:req.name,password:req.password}),
   // The controlled fixture stands in for the future single committed publisher.
   readCredentialRecord:createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>({world:f.world,ownerCredentials:[record]})}),
 });
 const a=createStableOwnerSessions({...f.deps,authenticateOwner});
 await assert.rejects(a.issue({name:'owner',password:'wrong_pw'}),/login denied/);
 const old=await a.issue({name:'owner',password:'old_pw'});
 const request={cookie:old.token};
 assert.equal(a.resolveAuthenticatedActor({request,world:f.world}).shopId,1);
 f.world={...f.world,revision:8,shops:[{id:2,name:'owner',status:1}]};
 a.reconcileCommittedWorld();
 await assert.rejects(a.issue({name:'owner',password:'old_pw'}),/login denied/);
 assert.throws(()=>a.resolveAuthenticatedActor({request,world:f.world}),/session denied/);
 record=await createOwnerCredentialRecord({newSource,binding:{...binding,shopId:2},password:'new_pw'});
 await assert.rejects(a.issue({name:'owner',password:'old_pw'}),/login denied/);
 const next=await a.issue({name:'owner',password:'new_pw'});
 assert.equal(a.resolveAuthenticatedActor({request:{cookie:next.token},world:f.world}).shopId,2);
 assert.notEqual(old.token,next.token);
});

test('LC-D1 complete private committed set rejects partial, duplicate, retired or cross-world records',()=>{
 const f=fixture();
 const first={schema:'r4-owner-scrypt.v2',binding:{worldId:'w',streetId:'s',shopId:1,ownerName:'owner'},salt:'a'.repeat(32),hash:'b'.repeat(64)};
 const second={...first,binding:{...first.binding,shopId:2,ownerName:'peer'}};
 const world={...f.world,shops:[...f.world.shops,{id:2,name:'peer',status:1}]};
 const validate=(records,w=world)=>validateCommittedOwnerCredentials({world:w,records});
 const rows=validate([second,first]);assert.deepEqual(rows,[first,second]);
 assert.ok(Object.isFrozen(rows)&&Object.isFrozen(rows[0])&&Object.isFrozen(rows[0].binding));
 assert.notEqual(rows[0],first);assert.notEqual(rows[0].binding,first.binding);
 assert.throws(()=>validate([first]),/invalid registration credential/);
 assert.throws(()=>validate([first,first]),/invalid registration credential/);
 assert.throws(()=>validate([first,{...second,binding:{...second.binding,streetId:'other'}}]),/invalid registration credential/);
 assert.throws(()=>validate([first,{...second,binding:{...second.binding,ownerName:'owner'}}]),/invalid registration credential/);
 assert.throws(()=>validate([first,{...second,hash:second.hash+'\n'}]),/invalid registration credential/);
 assert.throws(()=>validate([first,{...second,password:'synthetic'}]),/invalid registration credential/);
 assert.throws(()=>validate([first,second],{...world,shops:[world.shops[0],{...world.shops[1],status:0}]}),/invalid registration credential/);
 assert.throws(()=>validate([first,second],{...world,shops:[world.shops[0],{...world.shops[1],name:'owner'}]}),/invalid registration credential/);
 assert.throws(()=>validate([first,second],{...world,shops:[world.shops[0],{...world.shops[1],pass:'legacy'}]}),/invalid registration credential/);
 assert.deepEqual(validate([],{...world,shops:[]}),[]);
 assert.throws(()=>validate([first],{...world,shops:[]}),/invalid registration credential/);
 assert.ok(!JSON.stringify(world).includes(first.hash));
});

test('LC-D1 trusted committed reader samples once, refuses same-revision divergence and never retains stale records',()=>{
 const f=fixture(),binding={worldId:'w',streetId:'s',shopId:1,ownerName:'owner'};
 const record={schema:'r4-owner-scrypt.v2',binding:{...binding},salt:'a'.repeat(32),hash:'b'.repeat(64)};
 let committed={world:f.world,ownerCredentials:[record]},reads=0;
 const read=createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>{reads++;return committed;}});
 const old=read({world:f.world,binding});assert.deepEqual(old,record);assert.equal(reads,1);
 record.hash='c'.repeat(64);assert.equal(old.hash,'b'.repeat(64));record.hash='b'.repeat(64);
 assert.equal(read({world:{...f.world,nowSeconds:f.world.nowSeconds+1},binding}),null);
 assert.equal(read({world:{...f.world,revision:f.world.revision+1},binding}),null);
 assert.equal(read({world:f.world,binding:{...binding,worldId:'other'}}),null);
 committed={world:{...f.world,revision:8,shops:[]},ownerCredentials:[]};
 assert.equal(read({world:f.world,binding}),null);
 assert.equal(read({world:committed.world,binding}),null);
 committed={world:f.world,ownerCredentials:[record],extra:true};
 assert.throws(()=>read({world:f.world,binding}),/invalid registration credential/);
 const bad=createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>{throw Error('private read failure');}});
 assert.throws(()=>bad({world:f.world,binding}),/private read failure/);
 assert.throws(()=>createCommittedOwnerCredentialReader({}),/trusted committed reader/);
});

test('LC-D1 immutable KDF keeps password through a committed rename and rejects old alias and cross-ID rebind',async()=>{
 const f=fixture(),newSource=read('./original-perl/new.cgi'),membershipSource=read('./original-perl/pinned-membership-user.cgi');
 const binding={worldId:'w',streetId:'s',shopId:1,ownerName:'owner'},nextBinding={...binding,ownerName:'renamed'};
 let record=await createOwnerCredentialRecord({newSource,binding,password:'old_pw'});
 const oldRecord=record;
 const authenticateOwner=createCredentialOwnerAuthenticator({
   readCredentials:req=>({ownerName:req.name,password:req.password}),
   readCredentialRecord:createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>({world:f.world,ownerCredentials:[record]})}),
 });
 const a=createStableOwnerSessions({...f.deps,authenticateOwner});
 const old=await a.issue({name:'owner',password:'old_pw'});
 const rename=overrides=>rebindOwnerCredentialForRename({membershipSource,record,binding,nextBinding,...overrides});
 assert.throws(()=>rename({nextBinding:{...nextBinding,shopId:2}}),/invalid registration credential/);
 assert.throws(()=>rename({nextBinding:{...nextBinding,worldId:'foreign'}}),/invalid registration credential/);
 assert.throws(()=>rename({binding:{...binding,ownerName:'stale'}}),/invalid registration credential/);
 assert.throws(()=>rename({membershipSource:membershipSource+' '}),/invalid registration credential/);
 record=rename({});
 assert.equal(record.hash,oldRecord.hash);assert.equal(record.salt,oldRecord.salt);
 assert.equal(oldRecord.binding.ownerName,'owner');
 assert.equal(await verifyOwnerCredential({record,binding:nextBinding,password:'old_pw'}),true);
 assert.equal(await verifyOwnerCredential({record,binding,password:'old_pw'}),false);
 assert.equal(await verifyOwnerCredential({record:{...record,schema:'r4-owner-scrypt.v1'},binding:nextBinding,password:'old_pw'}),false);
 assert.throws(()=>validateCommittedOwnerCredentials({world:f.world,records:[record]}),/invalid registration credential/);
 f.world={...f.world,revision:8,shops:[{...f.world.shops[0],name:'renamed'}]};
 a.reconcileCommittedWorld();
 assert.throws(()=>a.resolveAuthenticatedActor({request:{cookie:old.token},world:f.world}),/session denied/);
 await assert.rejects(a.issue({name:'owner',password:'old_pw'}),/login denied/);
 const fresh=await a.issue({name:'renamed',password:'old_pw'});
 assert.equal(a.resolveAuthenticatedActor({request:{cookie:fresh.token},world:f.world}).shopId,1);
});

test('LC-D1 source repass accepts zero and current name but never registration-only or stale metadata shortcuts',async()=>{
 const f=fixture(),newSource=read('./original-perl/new.cgi'),membershipSource=read('./original-perl/pinned-membership-user.cgi');
 const binding={worldId:'w',streetId:'s',shopId:1,ownerName:'owner'};
 let record=await createOwnerCredentialRecord({newSource,binding,password:'old_pw'});
 const change=(password,confirmation=password,overrides={})=>changeOwnerCredentialPassword({membershipSource,record,binding,password,confirmation,...overrides});
 for(const password of ['', 'x:y','abc\n','1234567890123'])await assert.rejects(change(password),/invalid registration credential/);
 await assert.rejects(change('0','1'),/invalid registration credential/);
 await assert.rejects(change('0','0',{binding:{...binding,ownerName:'stale'}}),/invalid registration credential/);
 await assert.rejects(change('0','0',{membershipSource:membershipSource+' '}),/invalid registration credential/);
 const old=record;record=await change('0');
 assert.notEqual(record.salt,old.salt);assert.notEqual(record.hash,old.hash);
 assert.equal(await verifyOwnerCredential({record,binding,password:'old_pw'}),false);
 assert.equal(await verifyOwnerCredential({record,binding,password:'0'}),true);
 const authenticateOwner=createCredentialOwnerAuthenticator({
   readCredentials:req=>({ownerName:req.name,password:req.password}),
   readCredentialRecord:createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>({world:f.world,ownerCredentials:[record]})}),
 });
 const a=createStableOwnerSessions({...f.deps,authenticateOwner});
 const zero=await a.issue({name:'owner',password:'0'});
 assert.equal(a.resolveAuthenticatedActor({request:{cookie:zero.token},world:f.world}).shopId,1);
 record=await change('owner');f.world={...f.world,revision:8};
 // Controlled post-commit revocation; no durable publisher is implemented here.
 assert.equal(a.revoke({cookie:zero.token}),true);
 assert.throws(()=>a.resolveAuthenticatedActor({request:{cookie:zero.token},world:f.world}),/session denied/);
 await assert.rejects(a.issue({name:'owner',password:'0'}),/login denied/);
 const fresh=await a.issue({name:'owner',password:'owner'});
 assert.equal(a.resolveAuthenticatedActor({request:{cookie:fresh.token},world:f.world}).shopId,1);
});
