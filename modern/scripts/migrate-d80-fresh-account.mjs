/** D96: offline, fresh-history-only D80 account migration candidate.
 * Not an HTTP route, server fallback, or general checkpoint importer.
 * The operator must stop both runtimes and use a private destination parent.
 */
import fs,{constants as c} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const D80='721bf5b5ec5b1b2ab46b83c2a2899f0ac0a27e08';
const D80_TREE='410b3058771c6bd2e9d27bc12ac9d5713b7fc2e2';
const OLD_ENTRY='2792d86321d325056ba68c5165b979132ddbb4c2';
const D101='c0fc6626e92bb6b2c329cd245e5066722bb79b48';
const D101_TREE='3bbd3b1c9701281ee9654aae795fa5b6a8a9a5f8';
const D101_ENTRY='7d2f0883914418cb0a4894cbdd9c52ab4c3aaa00';
// D138: exact reviewed V2 private source-time entry. Historical inputs unchanged.
const NEW_ENTRY='3dfaab8290325918be623bc28daa22f4e20bc324';
const targetRoot=fileURLToPath(new URL('../../',import.meta.url));
const fail=code=>{throw new Error('D96 '+code)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const slotNames=['world-a.json','world-b.json'];
const rootNames=[...slotNames,'reviewed-history-v1','reviewed-period-files-v1'].sort();
const exists=p=>{try{fs.lstatSync(p);return true}catch(e){if(e.code==='ENOENT')return false;throw e}};
function privateDir(p){
 const st=fs.lstatSync(p);
 if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0)fail('PRIVATE_REAL_DIRECTORY_REQUIRED');
 return fs.realpathSync(p);
}
function contained(a,b){const rel=path.relative(a,b);return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel))}
function syncDir(p){const fd=fs.openSync(p,c.O_RDONLY|(c.O_DIRECTORY??0));try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function readTree(root){
 const entries=[];let total=0;
 function visit(relative){
  if(entries.length>=4096)fail('SNAPSHOT_FILE_LIMIT');
  const p=path.join(root,relative),st=fs.lstatSync(p);
  if(st.isDirectory()&&!st.isSymbolicLink()){
   if((st.mode&0o077)!==0)fail('NONPRIVATE_SOURCE_DIRECTORY');
   const names=fs.readdirSync(p).sort();
   if(relative===''&&JSON.stringify(names)!==JSON.stringify(rootNames))fail('UNSUPPORTED_OR_ACTIVE_SOURCE_LAYOUT');
   if(relative==='reviewed-history-v1'&&JSON.stringify(names)!=='["key"]')fail('COMPACTED_OR_UNKNOWN_HISTORY_UNSUPPORTED');
   entries.push({relative,kind:'directory',mode:st.mode&0o777,mtime:Math.floor(st.mtimeMs/1000)});
   for(const n of names)visit(path.join(relative,n));
   return;
  }
  if(!st.isFile()||st.nlink!==1||(st.mode&0o077)!==0||st.size>2200000)fail('UNSAFE_SOURCE_FILE');
  const fd=fs.openSync(p,c.O_RDONLY|(c.O_NOFOLLOW??0)|(c.O_NONBLOCK??0));
  try{
   const before=fs.fstatSync(fd);
   if(!before.isFile()||before.nlink!==1||before.dev!==st.dev||before.ino!==st.ino||before.size!==st.size||before.mode!==st.mode||before.mtimeMs!==st.mtimeMs)fail('SOURCE_CHANGED');
   const bytes=fs.readFileSync(fd),after=fs.fstatSync(fd);
   if(bytes.length!==st.size||after.size!==st.size||after.mtimeMs!==st.mtimeMs||after.ctimeMs!==before.ctimeMs)fail('SOURCE_CHANGED');
   total+=bytes.length;if(total>64*1024*1024)fail('SNAPSHOT_BYTE_LIMIT');
   entries.push({relative,kind:'file',mode:st.mode&0o777,mtime:Math.floor(st.mtimeMs/1000),sha:sha(bytes),bytes});
  }finally{fs.closeSync(fd)}
 }
 visit('');return entries;
}
const manifest=rows=>JSON.stringify(rows.map(({bytes,...rest})=>rest));
function copyTree(rows,stage){
 for(const row of rows){
  const p=path.join(stage,row.relative);
  if(row.kind==='directory'){if(row.relative!=='')fs.mkdirSync(p,{mode:row.mode});continue}
  const fd=fs.openSync(p,c.O_WRONLY|c.O_CREAT|c.O_EXCL|(c.O_NOFOLLOW??0),row.mode);
  try{fs.fchmodSync(fd,row.mode);fs.writeFileSync(fd,row.bytes);fs.futimesSync(fd,row.mtime,row.mtime);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 }
 for(const row of [...rows].reverse())if(row.kind==='directory')syncDir(path.join(stage,row.relative));
}
function git(root,...args){return execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}
async function runtime(root,old,entryPin){
 const entrypoint=path.join(root,'modern/scripts/dev-local-account.mjs');
 const entry=fs.readFileSync(entrypoint);
 if(blob(entry)!==entryPin)fail('UNREVIEWED_ACCOUNT_ENTRYPOINT');
 // Read only the source-path literal from the exact pinned entrypoint.
 // Do not execute the entrypoint (which starts HTTP and writes saves).
 const block=/const sourcePaths=\{([\s\S]*?)\n\};/.exec(entry.toString('utf8'))?.[1];
 if(!block)fail('SOURCE_PATHS_REQUIRED');
 const pairs=[...block.matchAll(/([A-Za-z][A-Za-z0-9]*):'([^']+)'/g)];
 if(!pairs.length||block.replace(/[A-Za-z][A-Za-z0-9]*:'[^']+'/g,'').replace(/[\s,]/g,'')!=='')fail('UNREVIEWED_SOURCE_PATHS');
 const load=name=>import(pathToFileURL(path.join(root,'modern/src',name)).href);
 const [normal,env,street,seed,core,history,checkpoint,ordinary,save,disk,credentials,directory]=await Promise.all([
  'local-source-text.mjs','runtime-environment.mjs','standard-street-module.mjs','original-period-world-seed.mjs','game-core-contract.mjs',
  'reviewed-world-time-history.mjs','reviewed-history-checkpoint-store.mjs','reviewed-ordinary-command-policy.mjs','local-world-save-store.mjs',
  'r4-independent-period-disk-store.mjs','r4-owner-credential-record.mjs','r4-owner-directory-record.mjs'].map(load));
 const native=env.checkRuntimeEnvironment();
 const sources=Object.fromEntries(pairs.map(([,key,p])=>[key,normal.normalizeLocalSourceText(fs.readFileSync(path.join(root,p),'utf8'))]));
 const streetModule=street.createStandardStreetModule({...sources,expectedNativeInterpreter:native.interpreter,
  enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedMarketCommerce:true,
  enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,
  enableReviewedDiscard:true,enableReviewedSweep:true,enableReviewedStableGiftVariants:true,
  ...(old?{}:{enableReviewedStableShowcaseResize:true,enableReviewedStableBookWork:true}),
  ...(entryPin===NEW_ENTRY?{enableReviewedStableSourceTime:true}:{})});
 if(streetModule.capabilities.includes('open-shop')||!['initialize-source-market','market-buy','edit-showcase','use-item'].every(x=>streetModule.capabilities.includes(x)))fail('ACCOUNT_CAPABILITIES');
 const reviewed=seed.reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,
  readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
 const createInitialWorld=({worldId,nowSeconds})=>core.createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:seed.createOriginalPeriodSeed(reviewed)});
 const identity=checkpoint.fingerprintReviewedCheckpointRuntime({sourceDirectory:path.join(root,'modern/src'),entrypoint,sources:['D80-account-local.v1',...Object.values(sources)]});
 if(identity.interpreter!==native.interpreter)fail('INTERPRETER_CHANGED');
 const policy={streetModule,createInitialWorld,isOrdinaryCommand:x=>ordinary.isReviewedOrdinaryCommand(x,streetModule),verifyOrdinaryDraws:(_w,x)=>!Object.hasOwn(x,'randomDraws')};
 return {identity,open(dir){
  const checkpointStore=checkpoint.createReviewedHistoryCheckpointStore({directory:dir,...identity,crossPeriod:true});
  const periodDiskStore=disk.createIndependentPeriodDiskStore({directory:dir});
  const verify=({world,proof,generation})=>history.verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...policy});
  const store=save.createLocalWorldSaveStore({directory:dir,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify}});
  return {store,checkpointStore,periodDiskStore,verify,core,credentials,directory};
 }};
}
function exactPair(authority,stage){
 const status=authority.store.status();
 if(!status.available||status.recoveryWarning||status.unreadable)fail('STRICT_ACCOUNT_PAIR_REJECTED');
 const records=slotNames.map((n,i)=>{
  const record=JSON.parse(fs.readFileSync(path.join(stage,n),'utf8'));
  if(record.generation%2!==i)fail('SLOT_GENERATION');
  authority.checkpointStore.verifyAccountRecord(record);
  const proof=JSON.parse(record.careerProof);
  if(proof.anchorKind!=='fresh')fail('COMPACTED_HISTORY_UNSUPPORTED');
  return {name:n,record,proof};
 });
 const gens=records.map(x=>x.record.generation).sort((a,b)=>a-b);
 if(gens[1]!==gens[0]+1||gens[1]!==status.generation)fail('NONCONSECUTIVE_ACCOUNT_PAIR');
 authority.store.loadCommittedAccountState(); // replay both again; no status-cache authority
 return records;
}
async function migrateFreshAccount({oldRoot,source,destination},predecessor){
 if(process.platform==='win32')fail('POSIX_DIRECTORY_DURABILITY_REQUIRED');
 if([oldRoot,source,destination].some(p=>typeof p!=='string'||!p.trim()))fail('EXPLICIT_PATHS_REQUIRED');
 oldRoot=fs.realpathSync(oldRoot);
 const fromD80=predecessor===D80;
 const oldTree=fromD80?D80_TREE:D101_TREE;
 if(git(oldRoot,'rev-parse','HEAD')!==predecessor||git(oldRoot,'rev-parse','HEAD^{tree}')!==oldTree||
    git(oldRoot,'status','--porcelain','--untracked-files=all')!=='')fail(fromD80?'EXACT_CLEAN_D80_CHECKOUT_REQUIRED':'EXACT_CLEAN_D101_CHECKOUT_REQUIRED');
 source=privateDir(source);
 const requested=path.resolve(destination),parent=privateDir(path.dirname(requested));
 destination=path.join(parent,path.basename(requested));
 if(contained(source,destination)||contained(destination,source)||contained(oldRoot,destination)||contained(targetRoot,destination)||
    contained(oldRoot,source)||contained(targetRoot,source)||exists(destination))fail('SEPARATE_UNUSED_DESTINATION_REQUIRED');
 const old=await runtime(oldRoot,fromD80,fromD80?OLD_ENTRY:D101_ENTRY),current=await runtime(targetRoot,false,NEW_ENTRY);
 if(old.identity.sourceFingerprint===current.identity.sourceFingerprint||old.identity.interpreter!==current.identity.interpreter)fail('DISTINCT_COMPATIBLE_RUNTIMES_REQUIRED');
 const lease=destination+'.migration-lock';
 const lock=fs.openSync(lease,c.O_WRONLY|c.O_CREAT|c.O_EXCL|(c.O_NOFOLLOW??0),0o600);
 let stage;
 try{
  if(exists(destination))fail('DESTINATION_EXISTS');
  const original=readTree(source),originalManifest=manifest(original);
  stage=fs.mkdtempSync(path.join(parent,'.akimono-migration-'));
  copyTree(original,stage);
  if(manifest(readTree(source))!==originalManifest)fail('SOURCE_CHANGED');
  const records=exactPair(old.open(stage),stage);
  const target=current.open(stage);
  // Full target replay and private canonical validation of BOTH authenticated
  // old slots precede ANY target MAC. No replacement anchor, command or key.
  for(const {record,proof} of records){
   const world=target.core.decodeMemorySnapshot(record.world);
   if(target.core.encodeMemorySnapshot(world)!==record.world||
      target.core.encodeMemorySnapshot(target.verify({world,proof,generation:record.generation}))!==record.world)fail('TARGET_REPLAY_DIFFERS');
   target.periodDiskStore.verify(world);
   if(JSON.stringify(target.credentials.validateCommittedOwnerCredentials({world,records:JSON.parse(record.ownerCredentials)}))!==record.ownerCredentials||
      JSON.stringify(target.directory.validateOwnerDirectory(JSON.parse(record.ownerDirectory)))!==record.ownerDirectory)fail('TARGET_PRIVATE_WIRE_DIFFERS');
  }
  for(const {name,record} of records){
   const next={...record,checkpointAuth:target.checkpointStore.accountRecordAuth(record)};
   const temp=path.join(stage,'.slot-'+randomUUID());
   const fd=fs.openSync(temp,c.O_WRONLY|c.O_CREAT|c.O_EXCL,0o600);
   try{fs.writeFileSync(fd,JSON.stringify(next)+'\n');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
   fs.renameSync(temp,path.join(stage,name));
  }
  syncDir(stage);
  const checked=exactPair(current.open(stage),stage);
  for(let i=0;i<records.length;i++){
   const {checkpointAuth:a,...before}=records[i].record,{checkpointAuth:b,...after}=checked[i].record;
   if(a===b||JSON.stringify(before)!==JSON.stringify(after))fail('MIGRATED_SLOT_DIFFERS');
  }
  if(manifest(readTree(source))!==originalManifest||exists(destination))fail('SOURCE_OR_DESTINATION_CHANGED');
  // Same private parent; cooperating migrations hold the exclusive lease.
  // Operator must exclude other writers, including a server pointed here.
  fs.renameSync(stage,destination);stage=undefined;syncDir(parent);
  return {generation:Math.max(...records.map(x=>x.record.generation)),slots:2,history:'fresh',sourcePreserved:true};
 }finally{
  if(stage!==undefined)fs.rmSync(stage,{recursive:true,force:true});
  fs.closeSync(lock);fs.unlinkSync(lease);syncDir(parent);
 }
}
export async function migrateD80FreshAccount(options){return migrateFreshAccount(options,D80)}
export async function migrateD101FreshAccount(options){return migrateFreshAccount(options,D101)}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),fromD101=args[0]==='--from-d101';
 if(fromD101)args.shift();
 const [oldRoot,source,destination,...extra]=args;
 try{
  if(extra.length)fail('USAGE');
  const result=await (fromD101?migrateD101FreshAccount:migrateD80FreshAccount)({oldRoot,source,destination});
  console.log('D96_MIGRATED '+JSON.stringify(result));
 }catch(error){
  // Underlying parser/replay errors can contain private wire data.
  console.error('D96_MIGRATION_REFUSED_OR_PUBLICATION_UNCERTAIN: '+(error.message.startsWith('D96 ')?error.message:'strict verification or filesystem failure'));
  process.exitCode=1;
 }
}
