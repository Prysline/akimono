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
test('an elected lord and a rebellion are shown, an earlier clock is not',()=>{
 const rebel=world();rebel.period.eventState={rebel:20000};const show=(w,at)=>projectAccountScenery({review,world:w,guest:true,observedAtSeconds:at});
 assert.equal(show(world(),14500).palace.asset,'consul.png');const v=show(rebel,14500);assert.equal(v.palace.asset,'consul2.png');assert.equal(v.bubbles.length,4);
 // The third hour of four on an unsafe street: the people name their lord.
 assert.equal(show(world({leader:100,safety:3000}),25200).bubbles[0].message,'甲の暴政に断固ハンターイ！');
 // A lord who closed the shop is nobody's name any more.
 assert.equal(show(world({leader:101,safety:3000}),25200).bubbles[0].message,'バルバロスの暴政に断固ハンターイ！');
 const other=world();other.period.eventState={guildbattle:20000};assert.deepEqual(show(other,14500),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 assert.throws(()=>show(world(),14399),RangeError);
 assert.throws(()=>projectAccountScenery({review:{},world:world(),guest:true,observedAtSeconds:14500}),RangeError);
});
