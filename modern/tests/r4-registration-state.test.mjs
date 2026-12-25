import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
import {reviewRegistrationState,projectRegistrationState} from '../src/original-r4-registration-state.mjs';
import {projectRegistrationClock} from '../src/original-r4-lifecycle-header.mjs';
import {firstRegistrationClock,isRegistrationCommand,registrationCommandClock,reviewOriginalRegistrationCommand,projectOriginalRegistrationCommand} from '../src/original-r4-account-registration-command.mjs';
import {appendReviewedWorldHistory,preflightReviewedHistoryLineage} from '../src/reviewed-world-time-history.mjs';
const read=p=>normalizeLocalSourceText(readFileSync(new URL(p,import.meta.url),'utf8'));
const sources={read:read('./original-perl/inc-func.cgi'),write:read('./original-perl/write.cgi'),
  register:read('./original-perl/new.cgi'),membership:read('./original-perl/pinned-membership-user.cgi'),
  compiler:read('./original-perl/inc-makeitem.cgi'),detail:read('./original-perl/core-detail.cgi'),
  dsl:read('../../custom/inc-item-data.cgi'),rebel:read('../../custom/inc-rebel-data.cgi')};
const reviewed=reviewRegistrationState(sources);
const textFields=new Set(['name','shopname','pass','comment','remoteaddr','guild','blocklogin','nocheckip','job','rankingyesterday']);
test('R4 registration state reuses initializer and canonical next ID against actual compiled new.cgi re-registration',()=>{
  const runner=fileURLToPath(new URL('./original-perl/original-r4-shop-lifecycle-wrapper.t',import.meta.url));
  const output=execFileSync('perl',[runner],{encoding:'utf8',env:{...process.env,AKIMONO_D_REGISTRATION_WIRE_ORACLE:'1'}});
  const row=output.split('\n').find(s=>s.startsWith('# D_REGISTRATION_WIRE '));
  assert.ok(row,'actual original registration observation required');
  const p=JSON.parse(row.slice('# D_REGISTRATION_WIRE '.length));
  assert.equal(p.credentialPresent,true);
  assert.equal(Object.keys(p.scalars).length,32);
  const input={reviewed,header:p.before,shops:p.priorShops,nowSeconds:p.now,
    identity:{name:p.scalars.name,shopname:p.scalars.shopname,icon:Number(p.scalars.icon),sourceIp:p.scalars.remoteaddr}};
  const before=JSON.stringify(input);
  const got=projectRegistrationState(input);
  const expected=Object.fromEntries(Object.entries(p.scalars).map(([k,v])=>[k,textFields.has(k)?String(v):Number(v)]));
  Object.assign(expected,{status:1,point:p.point,showcase:p.showcase.map(Number),price:p.price.map(Number),
    item:p.item.map(Number),itemyesterday:{},itemtoday:{},exp:{},user:{}});
  assert.deepEqual(p.mapSizes,[0,0,0,0]);
  // new.cgi initializes this runtime-only scalar, but DataRead does not persist it.
  assert.match(sources.register,/\$DT->\{moneystock\}\s*=\s*0\s*;/);
  const fields=sources.read.match(/@DTindexnamelist=\s*qw\(([\s\S]*?)\)\s*;/)[1].trim().split(/\s+/);
  assert.equal(fields.length,32);
  assert.deepEqual(Object.keys(p.scalars).sort(),[...fields].sort());
  assert.ok(!fields.includes('moneystock'));
  const {moneystock,...persistedShop}=got.shop;
  assert.equal(moneystock,0);
  // Compare every remaining field: do not silently filter unknown extra keys.
  assert.deepEqual(persistedShop,expected);
  assert.equal(got.shop.id,p.before.nextid);
  assert.ok(got.shop.id>1,'distinct source replacement identity');
  assert.deepEqual(got.headerEffect.canonicalReloadHeader,p.reload);
  assert.equal(got.shop.item[62],1);assert.equal(got.shop.item[78],5);
  assert.equal(got.shop.pass,'');assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);
  assert.ok(Object.isFrozen(got.shop.item));
  assert.equal(JSON.stringify(input),before);
  assert.throws(()=>projectRegistrationState({...input,identity:{...input.identity,id:1}}),/registration input/);
  assert.throws(()=>projectRegistrationState({...input,identity:{...input.identity,password:'synthetic'}}),/registration input/);
  assert.throws(()=>projectRegistrationState({...input,shops:[...input.shops,{id:1,status:1,name:input.identity.name,remoteaddr:''}]}),/active owner/);
  assert.throws(()=>projectRegistrationState({...input,header:{...input.header,nextid:1}}),/canonical nextid/);
});
test('R4 registration projection first store uses trusted allocator, not local ID1 and does not grant admission',()=>{
  const got=projectRegistrationState({reviewed,header:{lasttime:50000,nextid:100,blockip:''},shops:[],
    nowSeconds:60000,identity:{name:'owner',shopname:'source shop',icon:3,sourceIp:'192.0.2.6'}});
  assert.equal(got.shop.id,100);assert.equal(got.shop.time,16800);
  assert.deepEqual(got.headerEffect.rawWrittenHeader,{lasttime:60000,nextid:100,blockip:'192.0.2.6'});
  assert.deepEqual(got.headerEffect.canonicalReloadHeader,{lasttime:60000,nextid:101,blockip:'192.0.2.6'});
  assert.equal(got.committable,false);
  assert.throws(()=>reviewRegistrationState({...sources,dsl:sources.dsl+'\n'}),/source drift/);
});

test('D109 actual first, second and third registration preserve NOW_TIME, DTlasttime and source order',async()=>{
  const {reviewStableRegistrationPlay,projectStableRegistrationPlay,projectStableRegistrationDisk}=await import('../src/original-r4-stable-registration-play.mjs');
  const {R4_INDEPENDENT_DISK,createIndependentDiskProjection}=await import('../src/original-r4-independent-world-disk.mjs');
  const {reviewOriginalSoloSort}=await import('../src/original-period-solo-sort.mjs');
  const {reviewPeriodPlay,serializePeriodPlay,parsePeriodPlay}=await import('../src/original-r4-period-play-file.mjs');
  const {reviewTownFiles}=await import('../src/original-r4-town-files.mjs');
  const config=read('../../_config.cgi'),custom=read('./original-perl/pinned-custom.cgi');
  const token=reviewStableRegistrationPlay({...sources,config,custom});
  const registrationReview=reviewOriginalRegistrationCommand({configSource:config,customSource:custom,
    readSource:sources.read,writeSource:sources.write,newSource:sources.register,membershipSource:sources.membership,
    compilerSource:sources.compiler,detailSource:sources.detail,itemDsl:sources.dsl,rebelDsl:sources.rebel,
    nameSource:read('./original-perl/core-name.cgi'),loginSource:read('./original-perl/pinned-login.cgi'),ipSource:read('./original-perl/pinned-ip.cgi')});
  const codec={reviewed:reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.read,detailSource:sources.detail,configSource:config},{crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true}),
    townReview:reviewTownFiles({custom,read:sources.read,write:sources.write})};
  const runner=fileURLToPath(new URL('./original-perl/original-r4-shop-lifecycle-wrapper.t',import.meta.url));
  const out=execFileSync('perl',[runner],{encoding:'utf8',env:{...process.env,AKIMONO_D109_REGISTRATION_CLOCK_ORACLE:'1'},maxBuffer:8*1024*1024});
  const prefix='# D109_REGISTRATION_CLOCK ';
  const observations=out.split('\n').filter(l=>l.startsWith(prefix)).map(l=>JSON.parse(l.slice(prefix.length)));
  assert.equal(observations.length,3);
  const diskSources={configSource:config,customSource:custom,readSource:sources.read,writeSource:sources.write,
    newSource:sources.register,membershipSource:sources.membership,detailSource:sources.detail,
    itemDsl:sources.dsl,periodSource:read('./original-perl/period.cgi'),logSource:read('./original-perl/pinned-log.cgi'),
    coreLocaleSource:read('./original-perl/pinned-core-zh_TW.po'),localLocaleSource:read('../../locale/zh_TW.po'),
    localeLoaderSource:read('../../custom/inc-locale.cgi')};
  const actualDisk=createIndependentDiskProjection({sources:diskSources,
    sort:reviewOriginalSoloSort(diskSources,{stableSingleSource:true}),street:{reviewedAccountRegistration:true}});
  let previous,priorDisk,projectedWorld;
  const commands=[];
  const anchor={nowSeconds:observations[0].before.lasttime,shops:observations[0].before.shops};
  // Exercise the real append validator with detached native source observations.
  // This is not a full WorldState anchor, authenticated replay or admission.
  let appendProof={anchorKind:'fresh',anchor:JSON.stringify(anchor),commands:[]};
  for(const [i,p] of observations.entries()){
    const beforeBytes=serializePeriodPlay({...codec,world:p.before});
    if(previous)assert.equal(beforeBytes,previous,'next registration reads prior canonical source state');
    const args={reviewed:token,beforeBytes,observedAtSeconds:p.observedAtSeconds,identity:p.identity};
    const result=projectStableRegistrationPlay(args);
    assert.equal(result.committable,false);assert.equal(result.worldStateWritten,false);
    assert.deepEqual(result.rawWrittenHeader,p.rawHeader);
    assert.equal(result.lasttimeMtime,p.lasttimeMtime);
    // D139: compose the real D109 source observations with the shared D112
    // deterministic file projection. Auxiliary files are a controlled
    // fixture, not native D109 log/backup observations or signed saves.
    if(!priorDisk){
      const stamp=p.before.lasttime;
      const members=Object.fromEntries(['log0.cgi','log1.cgi','log2.cgi','guildbal.cgi','play.cgi'].map(n=>[n,{bytes:n==='play.cgi'?beforeBytes:'',mtime:stamp}]));
      priorDisk={source:R4_INDEPENDENT_DISK,live:{...structuredClone(members),'guild.cgi':{bytes:'',mtime:stamp},'lasttime.cgi':{bytes:'',mtime:stamp}},backup:structuredClone(members),generations:[null,null,null]};
    }
    assert.equal(priorDisk.live['play.cgi'].bytes,beforeBytes);
    const untouched=structuredClone(priorDisk);
    const diskArgs={reviewed:token,disk:priorDisk,observedAtSeconds:p.observedAtSeconds,identity:p.identity};
    const candidate=projectStableRegistrationDisk(diskArgs);
    assert.equal(candidate.committable,false);assert.equal(candidate.worldStateWritten,false);
    assert.deepEqual(candidate.play,result);
    assert.deepEqual(priorDisk,untouched);
    const projected=candidate.projectedDisk;
    assert.equal(projected.live['play.cgi'].bytes,result.afterBytes);
    assert.equal(projected.live['play.cgi'].mtime,p.observedAtSeconds);
    assert.equal(projected.live['lasttime.cgi'].mtime,p.lasttimeMtime);
    assert.equal(projected.live['log0.cgi'].mtime,p.observedAtSeconds);
    assert.equal(projected.live['log0.cgi'].bytes,[p.observedAtSeconds,1,0,p.identity.shopname+'開設新商店了。'].join('\t')+'\n'+priorDisk.live['log0.cgi'].bytes);
    assert.deepEqual(projected.backup,priorDisk.backup);
    assert.deepEqual(projected.generations,priorDisk.generations);
    const bad=structuredClone(priorDisk);bad.live['lasttime.cgi'].mtime--;
    assert.throws(()=>projectStableRegistrationDisk({...diskArgs,disk:bad}),/prior lasttime file/);
    assert.throws(()=>projectStableRegistrationDisk({...diskArgs,reviewed:{}}),/source review/);
    priorDisk=projected;
    // Exercise the same source clock contract as the formal first-store
    // command using all three independently observed Perl registrations.
    const clock=projectRegistrationClock({lasttime:p.before.lasttime,activeShopCount:p.before.shops.length,observedAtSeconds:p.observedAtSeconds});
    assert.deepEqual(clock,{observedAtSeconds:p.observedAtSeconds,lasttimeSeconds:p.after.lasttime});
    assert.equal(clock.lasttimeSeconds,p.lasttimeMtime);
    assert.ok(Object.isFrozen(clock));
    // Structural command lineage from the exact native observations.
    // The keyed IP token is a controlled wire value, not real admission.
    commands.push({kind:'register-owner',expectedRevision:1+i,shopId:100+i,
      ownerName:p.identity.name,shopName:p.identity.shopname,icon:p.identity.icon,
      sourceIpToken:'ip-'+'a'.repeat(64),observedAtSeconds:p.observedAtSeconds});
    const lineage=preflightReviewedHistoryLineage({anchor,commands,streetModule:{reviewedAccountRegistration:true,reviewedRegistrationRequestClock:true},isOrdinaryCommand:isRegistrationCommand});
    assert.equal(lineage.nowSeconds,p.after.lasttime);
    assert.deepEqual(lineage.activeShopIds,p.after.shops.map(s=>s.id).sort((a,b)=>a-b));
    const command=commands.at(-1);
    const sourceRows=rows=>rows.map(row=>({...row,remoteaddr:command.sourceIpToken}));
    const before={worldId:'controlled-d109',revision:command.expectedRevision,nowSeconds:p.before.lasttime,
      shops:sourceRows(p.before.shops),period:{settledCount:0}};
    const world={...before,revision:before.revision+1,nowSeconds:p.after.lasttime,shops:sourceRows(p.after.shops)};
    const appendArgs={proof:appendProof,before,command,result:{ok:true,world},
      streetModule:{reviewedAccountRegistration:true,reviewedRegistrationRequestClock:true},
      isOrdinaryCommand:isRegistrationCommand,verifyOrdinaryDraws:()=>true};
    if(i>0){
      const altered=structuredClone(world);altered.shops.find(s=>s.id===before.shops[0].id).money++;
      assert.throws(()=>appendReviewedWorldHistory({...appendArgs,result:{ok:true,world:altered}}),/changed prior shops/);
      const wrongClock=structuredClone(world);wrongClock.shops.find(s=>s.id===command.shopId).foundation++;
      assert.throws(()=>appendReviewedWorldHistory({...appendArgs,result:{ok:true,world:wrongClock}}),/identity or request clock/);
      assert.throws(()=>appendReviewedWorldHistory({...appendArgs,result:{ok:true,world:{...world,nowSeconds:command.observedAtSeconds}}}),/clock not reviewed/);
      assert.throws(()=>appendReviewedWorldHistory({...appendArgs,streetModule:null}),/clock lineage/);
      const {observedAtSeconds,...unclocked}=command;
      assert.throws(()=>appendReviewedWorldHistory({...appendArgs,command:unclocked}),/clock lineage/);
    }
    // Exercise the actual ordinary registration command, not the detached
    // stable registration play projector. Use distinct private address tokens
    // for the original observations; no credentials or admission are minted.
    const ipToken=ip=>'ip-'+Number(ip.split('.').at(-1)).toString(16).padStart(64,'0');
    const commandWire={...command,sourceIpToken:ipToken(p.identity.sourceIp)};
    const tokenized=rows=>rows.map(row=>({...row,remoteaddr:ipToken(row.remoteaddr)}));
    const nativeBefore={...p.before,shops:tokenized(p.before.shops),blockip:p.before.blockip?ipToken(p.before.blockip):''};
    const commandWorld={...before,shops:nativeBefore.shops,period:{...before.period,disk:{live:{'play.cgi':{bytes:serializePeriodPlay({...codec,world:nativeBefore})}}}}};
    const oldWorld=structuredClone(commandWorld);
    assert.deepEqual(registrationCommandClock({world:commandWorld,command:commandWire}),clock);
    const applied=projectOriginalRegistrationCommand({reviewed:registrationReview,world:commandWorld,command:commandWire});
    assert.deepEqual(applied.receipt,{action:'register-owner',shopId:commandWire.shopId});
    assert.deepEqual(applied.shops.slice(0,-1),commandWorld.shops);
    const {point,...persisted}=applied.shops.at(-1);
    assert.ok(Number.isSafeInteger(point));
    assert.deepEqual(persisted,tokenized(p.after.shops).find(s=>s.id===commandWire.shopId));
    assert.deepEqual(commandWorld,oldWorld);
    assert.throws(()=>projectOriginalRegistrationCommand({reviewed:registrationReview,world:commandWorld,command:{...commandWire,shopId:commandWire.shopId+1}}),/reviewed authority/);
    if(i>0){
      const {observedAtSeconds,...legacy}=commandWire;
      assert.throws(()=>projectOriginalRegistrationCommand({reviewed:registrationReview,world:commandWorld,command:legacy}),/reviewed authority/);
      assert.throws(()=>projectOriginalRegistrationCommand({reviewed:registrationReview,world:commandWorld,command:{...commandWire,observedAtSeconds:commandWorld.nowSeconds-1}}),/reviewed authority/);
    }
    // D145 actual independent disk finalizer, with the native observed
    // play input and controlled auxiliary files. This is not CAS/admission.
    if(!projectedWorld){
      const market={wholesale:p.before.wholesale,originalWholesaleCsv:p.before.wholesaleCsv};
      const period={settledCount:0,dtPeople:p.before.people,town:p.before.state,eventState:p.before.events};
      const seed={revision:0,nowSeconds:p.before.lasttime,shops:[],market:null,period};
      const initialized=actualDisk.finalize({before:seed,command:{kind:'initialize-source-market'},applied:{shops:[],market,period}});
      projectedWorld={...seed,revision:1,market:initialized.market,period:initialized.period};
      actualDisk.validate(projectedWorld);
    }
    assert.equal(projectedWorld.period.disk.live['play.cgi'].bytes,serializePeriodPlay({...codec,world:nativeBefore}));
    const originalWorld=structuredClone(projectedWorld);
    const actualApplied=projectOriginalRegistrationCommand({reviewed:registrationReview,world:projectedWorld,command:commandWire});
    const finalized=actualDisk.finalize({before:projectedWorld,command:commandWire,applied:actualApplied});
    const successor={...projectedWorld,revision:projectedWorld.revision+1,shops:finalized.shops,
      nowSeconds:finalized.nowSeconds,period:finalized.period};
    const d=successor.period.disk;
    const nativeAfter={...p.after,shops:tokenized(p.after.shops),blockip:ipToken(p.after.blockip)};
    assert.equal(d.live['play.cgi'].bytes,serializePeriodPlay({...codec,world:nativeAfter}));
    assert.equal(d.live['play.cgi'].mtime,p.observedAtSeconds);
    assert.equal(d.live['lasttime.cgi'].mtime,p.lasttimeMtime);
    assert.equal(d.live['log0.cgi'].mtime,p.observedAtSeconds);
    assert.equal(d.live['log0.cgi'].bytes,[p.observedAtSeconds,1,0,p.identity.shopname+'開設新商店了。'].join('\t')+'\n'+projectedWorld.period.disk.live['log0.cgi'].bytes);
    assert.equal(successor.nowSeconds,p.after.lasttime);
    assert.deepEqual(successor.shops.slice(0,-1),projectedWorld.shops);
    assert.deepEqual(d.backup,projectedWorld.period.disk.backup);
    assert.deepEqual(d.generations,projectedWorld.period.disk.generations);
    assert.deepEqual(projectedWorld,originalWorld);
    if(i===0)actualDisk.validate(successor);
    else{
      assert.throws(()=>actualDisk.validate(successor),/committed multi-shop disk lineage/);
      const altered=structuredClone(actualApplied);altered.shops[0].money++;
      assert.throws(()=>actualDisk.finalize({before:projectedWorld,command:commandWire,applied:altered}),/preserve prior world and shops/);
      const wrong=structuredClone(actualApplied);wrong.shops.at(-1).foundation++;
      assert.throws(()=>actualDisk.finalize({before:projectedWorld,command:commandWire,applied:wrong}),/successor identity or clock/);
      const future=structuredClone(projectedWorld);future.period.disk.live['log0.cgi'].mtime=p.observedAtSeconds+1;
      assert.throws(()=>actualDisk.finalize({before:future,command:commandWire,applied:actualApplied}),/prior file clock/);
    }
    projectedWorld=successor;
    const oldProof=structuredClone(appendProof);
    appendProof=appendReviewedWorldHistory(appendArgs);
    assert.deepEqual(appendProof.commands,commands);
    assert.deepEqual(oldProof.commands,commands.slice(0,-1));
    assert.equal(result.allocatedId,100+i);
    assert.deepEqual(result.sourceOrder,p.after.shops.map(s=>s.id));
    assert.deepEqual(parsePeriodPlay({...codec,bytes:result.afterBytes}),p.after);
    const shop=p.after.shops.find(s=>s.id===100+i);
    assert.equal(shop.foundation,p.observedAtSeconds);assert.equal(shop.lastlogin,p.observedAtSeconds);
    assert.equal(shop.time,p.observedAtSeconds-43200);assert.equal(shop.item[62],1);assert.equal(shop.item[78],5);
    assert.equal(p.after.lasttime,2000000);
    assert.equal(p.observedAtSeconds-p.after.lasttime,61*i);
    assert.throws(()=>projectStableRegistrationPlay({...args,observedAtSeconds:p.before.lasttime-1}),/NOW_TIME/);
    assert.throws(()=>projectStableRegistrationPlay({...args,reviewed:{}}),/source review/);
    previous=result.afterBytes;
  }
  const last=observations.at(-1);
  const seed=last.after.shops[0];
  const full={...last.after,nextid:150,shops:Array.from({length:50},(_,i)=>({...seed,id:100+i,name:'owner'+i,shopname:'shop '+i}))};
  assert.throws(()=>projectStableRegistrationPlay({reviewed:token,beforeBytes:serializePeriodPlay({...codec,world:full}),observedAtSeconds:last.observedAtSeconds,identity:last.identity}),/capacity/);
});


test('D131 common registration clock separates observation from simulation without widening formal admission',()=>{
  const clock={lasttime:2000000,activeShopCount:0,observedAtSeconds:2000061};
  assert.deepEqual(projectRegistrationClock(clock),{observedAtSeconds:2000061,lasttimeSeconds:2000061});
  for(const activeShopCount of [1,2,49,50]){
    assert.deepEqual(projectRegistrationClock({...clock,activeShopCount}),{observedAtSeconds:2000061,lasttimeSeconds:2000000});
  }
  assert.deepEqual(projectRegistrationClock({...clock,observedAtSeconds:clock.lasttime}),{observedAtSeconds:2000000,lasttimeSeconds:2000000});
  for(const invalid of [{lasttime:0},{activeShopCount:-1},{activeShopCount:0.5},{observedAtSeconds:1999999},{observedAtSeconds:Infinity}]){
    assert.throws(()=>projectRegistrationClock({...clock,...invalid}),/reviewed registration clock/);
  }
  const world={nowSeconds:clock.lasttime,shops:[],period:{settledCount:0}};
  const command={kind:'register-owner',expectedRevision:1,shopId:100,ownerName:'owner',shopName:'source shop',icon:3,sourceIpToken:'ip-'+'a'.repeat(64),observedAtSeconds:clock.observedAtSeconds};
  assert.equal(firstRegistrationClock({world,command}),clock.observedAtSeconds);
  const {observedAtSeconds,...historical}=command;
  assert.equal(firstRegistrationClock({world,command:historical}),world.nowSeconds);
  assert.equal(firstRegistrationClock({world,command:{kind:'other'}}),world.nowSeconds);
  assert.throws(()=>firstRegistrationClock({world:{...world,shops:[{id:100}]},command}),/reviewed authority/);
  assert.throws(()=>firstRegistrationClock({world:{...world,period:{settledCount:1}},command}),/reviewed authority/);
  assert.throws(()=>firstRegistrationClock({world,command:{...command,observedAtSeconds:world.nowSeconds-1}}),/reviewed authority/);
  assert.throws(()=>firstRegistrationClock({world,command:{...command,untrustedClock:true}}),/reviewed authority/);
});

test('D134 structural history preflight tracks first and later observed clocks without granting admission',()=>{
  const anchor={nowSeconds:2000000,shops:[]};
  const streetModule={reviewedAccountRegistration:true,reviewedRegistrationRequestClock:true};
  const command={kind:'register-owner',expectedRevision:1,shopId:100,ownerName:'owner',shopName:'source shop',icon:3,sourceIpToken:'ip-'+'a'.repeat(64),observedAtSeconds:2000061};
  const later={...command,expectedRevision:2,shopId:101,ownerName:'owner2',shopName:'other shop',observedAtSeconds:2000122};
  const inspect=(commands,other={})=>preflightReviewedHistoryLineage({anchor,commands,streetModule,isOrdinaryCommand:isRegistrationCommand,...other});
  assert.deepEqual(inspect([command,later]),{nowSeconds:2000061,activeShopIds:[100,101]});
  const {observedAtSeconds,...historical}=command;
  assert.deepEqual(inspect([historical,later]),{nowSeconds:2000000,activeShopIds:[100,101]});
  const checkpointAnchor={nowSeconds:2000061,shops:[{id:100,status:1}]};
  assert.deepEqual(inspect([later],{anchor:checkpointAnchor}),{nowSeconds:2000061,activeShopIds:[100,101]});
  assert.throws(()=>inspect([command,{...later,shopId:100}]),/registration shop lineage/);
  assert.throws(()=>inspect([{...command,shopId:102},later]),/registration shop lineage/);
  const {observedAtSeconds:laterObservation,...unclockedLater}=later;
  assert.throws(()=>inspect([command,unclockedLater]),/registration clock lineage/);
  assert.throws(()=>inspect([command,{...later,observedAtSeconds:2000060}]),/registration clock lineage/);
  assert.throws(()=>inspect([command],{streetModule:{...streetModule,reviewedRegistrationRequestClock:false}}),/registration clock lineage/);
  assert.throws(()=>inspect([later],{anchor:{nowSeconds:2000061,shops:[{id:100,status:0}]}}),/active shop lineage/);
  assert.throws(()=>inspect([later],{anchor:{nowSeconds:2000061,shops:Array.from({length:50},(_,i)=>({id:200+i,status:1}))}}),/registration shop lineage/);
  // The first-store admission/finalizer clock still denies a later account command.
  assert.throws(()=>firstRegistrationClock({world:{...checkpointAnchor,period:{settledCount:0}},command:later}),/reviewed authority/);
});
