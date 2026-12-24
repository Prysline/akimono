import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewAccountScenery,projectAccountScenery} from '../src/b-account-scenery-read.mjs';
const file=p=>readFileSync(new URL(p,import.meta.url),'utf8'),review=reviewAccountScenery({town:file('./original-perl/pinned-town-scenery.cgi'),custom:file('../../custom/inc-town.cgi')});
const world=(patch={})=>({revision:3,nowSeconds:14400,shops:[{id:100,name:'甲',shopname:'甲店',lastlogin:14400,money:5}],period:{eventState:{},town:{leader:0,develop:5000,safety:5000,...patch}}});
test('the committed town is shown without private shop rows',()=>{
 const v=projectAccountScenery({review,world:world(),guest:true,observedAtSeconds:14500});
 assert.deepEqual([v.ok,v.revision,v.guest,v.boardMtime,v.activeShops],[true,3,true,0,['甲店']]);assert.equal(v.slots[7].route,null);assert.equal(v.slots[0].assets[1],'house1a.png');assert.equal(JSON.stringify(v).includes('money'),false);assert.equal(Object.hasOwn(v,'committable'),false);
 assert.deepEqual(projectAccountScenery({review,world:world(),guest:false,observedAtSeconds:15001}).activeShops,[]);
});
test('an elected lord, a rebellion or an earlier clock is not shown',()=>{
 const denied={ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'},rebel=world();rebel.period.eventState={rebel:20000};
 assert.deepEqual(projectAccountScenery({review,world:world({leader:100}),guest:true,observedAtSeconds:14500}),denied);
 assert.deepEqual(projectAccountScenery({review,world:rebel,guest:true,observedAtSeconds:14500}),denied);
 assert.throws(()=>projectAccountScenery({review,world:world(),guest:true,observedAtSeconds:14399}),RangeError);
 assert.throws(()=>projectAccountScenery({review:{},world:world(),guest:true,observedAtSeconds:14500}),RangeError);
});
