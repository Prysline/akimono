import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewOriginalR4TurnTrigger,projectOriginalR4TurnTrigger,reviewOriginalR4RequestTurn,projectOriginalR4RequestTurn} from '../src/original-r4-turn-trigger.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const sources={readSource:read('original-perl/inc-func.cgi'),writeSource:read('original-perl/write.cgi'),configSource:read('../../_config.cgi')};
test('D90 original CGI Turn trigger matches actual Perl stat and strict update condition',()=>{
 const reviewed=reviewOriginalR4TurnTrigger(sources);
 const oracle=JSON.parse(execFileSync('perl',[fileURLToPath(new URL('original-perl/original-r4-turn-trigger-probe.pl',import.meta.url))],{encoding:'utf8'}));
 assert.equal(oracle.updateSeconds,reviewed.updateSeconds);
 assert.equal(oracle.cases.length,8);
 for(const {name,nowSeconds,lasttimeMtime,due} of oracle.cases){
   const result=projectOriginalR4TurnTrigger({reviewed,nowSeconds,lasttimeMtime});
   assert.equal(result.due,due,name);
   assert.equal(result.elapsedSeconds,lasttimeMtime?nowSeconds-lasttimeMtime:null,name);
 }
 assert.equal(projectOriginalR4TurnTrigger({reviewed,nowSeconds:1300,lasttimeMtime:1000}).due,false);
 assert.equal(projectOriginalR4TurnTrigger({reviewed,nowSeconds:1301,lasttimeMtime:1000}).due,true);
 assert.equal(reviewed.committable,false);
});
test('D90 source trigger rejects forged reviews, source drift and noninteger clocks',()=>{
 const reviewed=reviewOriginalR4TurnTrigger(sources);
 for(const key of Object.keys(sources))assert.throws(()=>reviewOriginalR4TurnTrigger({...sources,[key]:sources[key]+'\n'}),/drift/);
 assert.throws(()=>projectOriginalR4TurnTrigger({reviewed:{...reviewed},nowSeconds:1301,lasttimeMtime:1000}),/reviewed source/);
 for(const value of [-1,1.5,undefined,NaN,Infinity,'1000'])assert.throws(()=>projectOriginalR4TurnTrigger({reviewed,nowSeconds:1301,lasttimeMtime:value}),/integer/);
});

const routePaths={index:'../../index.cgi',main:'original-perl/core-main.cgi',item:'original-perl/core-item-detail.cgi',
 stock:'original-perl/core-stock.cgi',balance:'original-perl/core-balance.cgi',sweep:'original-perl/core-sweep.cgi',
 'sweep-s':'original-perl/core-sweep-s.cgi',buy:'original-perl/core-buy-view.cgi','buy-s':'original-perl/buy-s.cgi',
 'item-m':'original-perl/core-item-form.cgi','item-s':'original-perl/core-item-submit.cgi','sc-s':'original-perl/sc-s.cgi',new:'original-perl/new.cgi'};
const requestSources={...sources,turnSource:read('original-perl/inc-turn.cgi'),actionSource:read('../../action.cgi'),
 routeSources:Object.fromEntries(Object.entries(routePaths).map(([k,p])=>[k,read(p)]))};
test('D91 pinned CGI entries distinguish direct Turn from ordinary commerce requests',()=>{
 const reviewed=reviewOriginalR4RequestTurn(requestSources);
 for(const route of Object.keys(routePaths)){
   const direct=['index','main','item'].includes(route);
   const out=projectOriginalR4RequestTurn({reviewed,route,nowSeconds:200000,lasttimeMtime:100000,lockedLastSeconds:199999});
   assert.equal(out.directTurn,direct,route); assert.equal(out.due,direct,route);
   assert.equal(out.committable,false);
   if(direct)assert.deepEqual(out.plan.rawSlices.map(s=>[s.dateupdate,s.timespanSeconds]),[[0,1]]);
   else assert.equal(out.plan,null);
 }
 for(const route of ['unknown','__proto__','constructor','inc-turn'])assert.throws(()=>projectOriginalR4RequestTurn({reviewed,route,nowSeconds:200000}),/unreviewed entry/);
 for(const route of ['index','main','item']){
   for(const lasttimeMtime of [null,0,199700,200001])
     assert.equal(projectOriginalR4RequestTurn({reviewed,route,nowSeconds:200000,lasttimeMtime}).plan,null);
 }
});
test('D91 due request uses locked play clock and original exact multi-period Perl partitions',()=>{
 const reviewed=reviewOriginalR4RequestTurn(requestSources);
 const oracle=JSON.parse(execFileSync('perl',[fileURLToPath(new URL('original-perl/original-r4-time-slices-probe.pl',import.meta.url))],{encoding:'utf8'}));
 assert.equal(oracle.cases.length,9);
 for(const c of oracle.cases){
   const out=projectOriginalR4RequestTurn({reviewed,route:'main',nowSeconds:c.nowSeconds,lasttimeMtime:c.nowSeconds-301,lockedLastSeconds:c.lastSeconds});
   assert.equal(out.due,true,c.name);
   assert.deepEqual(out.plan.rawSlices.map(s=>[s.dateupdate,s.timespanSeconds]),c.rawSlices,c.name);
   assert.deepEqual(out.plan.effectiveSlices.map(s=>[s.dateupdate,s.timespanSeconds]),c.rawSlices.filter(s=>s[1]>0),c.name);
   assert.equal(out.plan.lastTimeAfter,c.lastTimeAfter,c.name);
 }
 for(const lockedLastSeconds of [undefined,-1,200001,1.25])
   assert.throws(()=>projectOriginalR4RequestTurn({reviewed,route:'main',nowSeconds:200000,lasttimeMtime:100000,lockedLastSeconds}));
});
test('D91 request review rejects drift in every entry and copied review tokens',()=>{
 const reviewed=reviewOriginalR4RequestTurn(requestSources);
 for(const route of Object.keys(routePaths))assert.throws(()=>reviewOriginalR4RequestTurn({...requestSources,routeSources:{...requestSources.routeSources,[route]:requestSources.routeSources[route]+'\n'}}),/drift/);
 for(const key of ['turnSource','actionSource'])assert.throws(()=>reviewOriginalR4RequestTurn({...requestSources,[key]:requestSources[key]+'\n'}),/drift/);
 assert.throws(()=>projectOriginalR4RequestTurn({reviewed:{...reviewed},route:'main',nowSeconds:200000}),/reviewed entry/);
});
