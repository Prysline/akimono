import test from 'node:test';
import assert from 'node:assert/strict';
import {createGuildDissolution,readGuildDefinitions,guildDefinitionsFile,GUILD_DEFINITIONS_FILE} from '../src/r4-guild-definitions.mjs';
import {writeGuildFile,writeGuildLedger,EMPTY_GUILD_FILE} from '../src/original-r4-street-guild.mjs';
const definition=(over={})=>({mtime:100,name:'紅之商會',shortname:'紅會',dealrate:300,feerate:30,member:'會員',comment:'大家好',appeal:'互相幫助',needed:'寫信',leadt:'south_1',leader:100,url:'',officers:{},...over});
function memory(){
  const files=new Map();let broken=false;
  return {files,stop(){broken=true;},port:{streetCode:'south_1',
    read:n=>files.has(n)?{status:'present',...files.get(n)}:{status:'absent'},
    replace(changes){if(broken)throw new Error('stopped');for(const [n,f] of Object.entries(changes))if(f===null)files.delete(n);else files.set(n,f);}}};
}
const world=({guilds=new Map(),ledger={},mtime=101,shops=[]}={})=>({shops,period:{disk:{live:{
  'guild.cgi':{bytes:writeGuildFile(guilds),mtime},'guildbal.cgi':{bytes:writeGuildLedger(new Map(Object.entries(ledger)),guilds.keys()),mtime}}}}});
const loaded=new Map([['aka',{shortname:'紅會',dealrate:300,feerate:30}]]);
test('a Turn is told the shared definitions only when it refreshes the list',()=>{
  const {port,files}=memory(),d=createGuildDissolution({port}),none={input:null,ending:[]};
  assert.deepEqual(d.plan({world:world(),settles:true}),none);
  files.set(GUILD_DEFINITIONS_FILE,guildDefinitionsFile(new Map([['aka',definition()]]),100));
  const rows=[['aka','紅會',300,30]];
  assert.deepEqual(d.plan({world:world({mtime:101}),settles:false}),none);
  // Founded in the very second of a Turn: still refreshed.
  assert.deepEqual(d.plan({world:world({mtime:100}),settles:false}).input,{rows,rebuild:true});
  assert.deepEqual(d.plan({world:world({mtime:99}),settles:false}).input,{rows,rebuild:true});
  assert.deepEqual(d.plan({world:world({guilds:loaded}),settles:true}).input,{rows,rebuild:false});
  assert.deepEqual(d.plan({world:world({guilds:loaded,ledger:{aka:{money:-1}}}),settles:true}).ending,['aka']);
  assert.deepEqual(d.plan({world:world({guilds:loaded,ledger:{aka:{money:-1}}}),settles:false}),none);
  files.delete(GUILD_DEFINITIONS_FILE);
  assert.deepEqual(d.plan({world:world({guilds:loaded}),settles:false}).input,{rows:[],rebuild:true});
  assert.deepEqual(d.plan({world:world({shops:[{guild:'aka'}]}),settles:true}).input,{rows:[],rebuild:false});
});
test('a dissolved definition goes with the saved settlement, also after a stop',()=>{
  const start=()=>{const m=memory();m.files.set(GUILD_DEFINITIONS_FILE,guildDefinitionsFile(new Map([['aka',definition()],['ao',definition({shortname:'青會'})]]),100));return {...m,d:createGuildDissolution({port:m.port})};};
  const codes=m=>[...readGuildDefinitions(m.port).keys()],args={revision:7,ending:['aka'],mtime:200};
  let m=start();assert.equal(m.d.run({...args,commit:()=>({ok:true})}).ok,true);assert.deepEqual(codes(m),['ao']);assert.equal(m.files.size,1);
  m=start();m.d.run({...args,commit:()=>({ok:false})});assert.deepEqual(codes(m),['aka','ao']);assert.equal(m.files.size,1);
  for(const [revision,left] of [[8,['ao']],[7,['aka','ao']]]){
    m=start();assert.throws(()=>m.d.run({...args,commit:()=>{throw new Error('power');}}),/power/);
    m.d.resolve(revision);assert.deepEqual(codes(m),left);assert.equal(m.files.size,1);
    m.d.resolve(revision);assert.deepEqual(codes(m),left);
  }
  m=start();assert.throws(()=>m.d.run({...args,commit:()=>{throw new Error('power');}}));assert.throws(()=>m.d.resolve(6),/mark/);
});
test('a founded guild stays only when its founder was saved',()=>{
  const file=guildDefinitionsFile(new Map([['aka',definition()]]),100),args={revision:7,founded:{code:'aka',file},mtime:200};
  const codes=m=>[...readGuildDefinitions(m.port).keys()],start=()=>{const m=memory();return {...m,d:createGuildDissolution({port:m.port})};};
  let m=start();m.d.run({...args,commit:()=>{assert.deepEqual(codes(m),['aka']);return {ok:true};}});assert.deepEqual([codes(m),m.files.size],[['aka'],1]);
  m=start();m.d.run({...args,commit:()=>({ok:false})});assert.deepEqual(codes(m),[]);
  for(const [revision,left] of [[8,['aka']],[7,[]]]){
    m=start();assert.throws(()=>m.d.run({...args,commit:()=>{throw new Error('power');}}),/power/);
    m.d.resolve(revision);assert.deepEqual(codes(m),left);assert.equal(m.files.has('gdgone-south_1'),false);
  }
});
test('definitions outside the reviewed shape are refused',()=>{
  for(const over of [{dealrate:9},{feerate:501},{shortname:"a'b"},{shortname:''},{leader:1},{url:'a\nb'},{officers:{'../x':100}},{extra:1}])
    assert.throws(()=>guildDefinitionsFile(new Map([['aka',definition(over)]]),1),/definition/);
  assert.throws(()=>guildDefinitionsFile(new Map([['Aka',definition()]]),1),/definition/);
  assert.equal(writeGuildFile(new Map()),EMPTY_GUILD_FILE);
});
