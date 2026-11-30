import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewOriginalR4TurnTrigger,projectOriginalR4TurnTrigger} from '../src/original-r4-turn-trigger.mjs';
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
