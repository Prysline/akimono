import test from 'node:test';
import assert from 'node:assert/strict';
import {createPasswordAttempts} from '../src/platform/password-attempts.mjs';

test('an account waits after five wrong passwords, longer each time, and no other account does',()=>{
 let now=1_000_000;const attempts=createPasswordAttempts({clock:()=>now}),wait=key=>attempts.begin(key).waitSeconds;
 for(let i=0;i<5;i++)assert.equal(wait('a'),0);
 const waits=[];
 for(let i=0;i<5;i++){const seconds=wait('a');waits.push(seconds);assert.equal(wait('b'),0);attempts.clear('b');now+=seconds*1000-1;assert.equal(wait('a'),1);now++;assert.equal(wait('a'),0)}
 assert.deepEqual(waits,[60,120,240,300,300]);
 // Trying while it waits neither counts nor makes it longer.
 for(let i=0;i<100;i++)assert.ok(wait('a')>0);
 now+=300_000;const right=attempts.begin('a');assert.equal(right.waitSeconds,0);right.passed();
 for(let i=0;i<5;i++)assert.equal(wait('a'),0);assert.equal(wait('a'),60);
 now+=86_400_000;for(let i=0;i<5;i++)assert.equal(wait('a'),0);assert.equal(wait('a'),60);
 attempts.clear('a');assert.equal(wait('a'),0);
});
test('attempts that were never judged do not count, parallel ones do, and a clock set back changes nothing',()=>{
 let now=5_000_000;const attempts=createPasswordAttempts({clock:()=>now});
 for(let i=0;i<20;i++){const attempt=attempts.begin('a');assert.equal(attempt.waitSeconds,0);attempt.dropped()}
 const open=Array.from({length:8},()=>attempts.begin('a'));assert.deepEqual(open.map(a=>a.waitSeconds),[0,0,0,0,0,60,60,60]);
 now-=3_600_000;assert.equal(attempts.begin('a').waitSeconds,60);
 open[4].dropped();assert.equal(attempts.begin('a').waitSeconds,0);assert.equal(attempts.begin('a').waitSeconds,60);
});
