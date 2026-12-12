import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { reviewGuildCommandForms, projectGuildCommandForms } from '../src/original-r4-guild-command-forms.mjs';
const dir = new URL('./original-perl/', import.meta.url);
const source = readFileSync(new URL('pinned-inc-guild-cmd.cgi',dir),'utf8');
const review = reviewGuildCommandForms(source);
const detail = { leadt:'std',leader:1,representative:2 };
const guild = (code,money,atk=990,d=detail)=>({code,name:code,money,atk,detail:d});
const base = {street:'std',actor:{id:1,status:1,guild:'a',title:'称号',money:200000},stockSeconds:10800,guilds:[guild('a',100),guild('b',101),guild('c',100),guild('d',200)]};
function compare(patch={}) {
  const input={...base,...patch};
  const p=spawnSync('perl',[fileURLToPath(new URL('original-r4-guild-command-forms-probe.pl',dir))],{input:JSON.stringify(input),encoding:'utf8'});
  assert.equal(p.status,0,p.stderr); const {order,...expected}=JSON.parse(p.stdout);
  const snapshot={...input,guilds:order.map(c=>input.guilds.find(g=>g.code===c))}; const before=JSON.stringify(snapshot);
  const actual=projectGuildCommandForms({...snapshot,review});
  assert.deepEqual(actual,{...expected,committable:false}); assert.equal(JSON.stringify(snapshot),before); return actual;
}
test('original donation form threshold, maximum option and equal denomination',()=>{
  for(const money of [199999,200000,200001,1099999,1100000,1100001,2000000])compare({actor:{...base.actor,money}});
  assert.deepEqual(compare().fund.options.map(x=>x.value),[0,1000,10000,100000]);
});
test('original command form title, time, richer targets, rank and attack ceiling',()=>{
  for(const title of ['', '0','称号'])for(const stockSeconds of [10799,10800])compare({actor:{...base.actor,title},stockSeconds});
  for(const id of [1,2,3])for(const street of ['std','other'])compare({actor:{...base.actor,id},street});
  compare({guilds:[guild('a',100,991),guild('b',100)]});
  compare({guilds:[guild('a',100,990,null),guild('b',101)]});
  compare({guilds:[guild('a',-10),guild('b',-9)]});
});
test('forms require reviewed source and headquarters snapshot, not a command authority',()=>{
  assert.throws(()=>reviewGuildCommandForms(source+'\n'));
  for(const patch of [{review:{}},{actor:{...base.actor,guild:'missing'}},{actor:{...base.actor,status:0}},{guilds:[...base.guilds,base.guilds[0]]},{stockSeconds:1.5}])assert.throws(()=>projectGuildCommandForms({...base,review,...patch}));
});
