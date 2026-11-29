import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewGuildMemberForms,projectGuildMemberForms} from '../src/original-r4-guild-member-forms.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const sources=Object.fromEntries(Object.entries({personnel:'pinned-gd-e.cgi',reader:'pinned-gd-m.cgi',entry:'pinned-inc-gd-entry.cgi',letter:'pinned-plug-letter.cgi',func:'inc-func.cgi'}).map(([k,p])=>[k,readFileSync(new URL(p,dir),'utf8')]));
const review=reviewGuildMemberForms(sources);
const actor={id:2,guild:'g',shopname:'One'};
const definitions={g:{name:'Guild',shortname:'G',leadt:'std',leader:2,representatives:{other:3}},h:{shortname:'H'}};
const shops=[actor,{id:3,guild:'g',shopname:'二店'},{id:4,guild:'h',shopname:'Other'}];
const towns=[{code:'std',name:'Standard',rows:[{id:2,name:'One'},{id:3,name:'二店'},{id:3,name:'Stale'}]},{code:'other',name:'Other',rows:[]},{code:'third',name:'Third',rows:null},{code:'last',name:'Last',rows:[{id:8,name:'Unread'}]}];
const now=100000;
const row=(no,delta,town,id,guild='g')=>[no,now+delta,town,id,guild].join(',')+'\n';
const entryText=row(8,0,'std',3)+row(7,-1,'std',3)+row(6,59,'std',1)+row(5,60,'third',9)+row(4,3661,'last',8)+row(3,259200,'std',2)+row(2,172800,'std',3,'h');
const base={handler:'gd-e',street:'std',actor,definitions,shops,towns,now,guildbattle:false,entryText};
function fields(html){
  return [...html.matchAll(/<form\b[^>]*>(.*?)<\/form>/gis)].map(f=>[...f[1].matchAll(/<input\b([^>]*)>|<select\b([^>]*)>(.*?)<\/select>/gis)].map(m=>{
    const attrs=Object.fromEntries([...(m[1]??m[2]).matchAll(/(\w+)=(?:"([^"]*)"|([^\s>]+))/g)].map(a=>[a[1].toLowerCase(),a[2]??a[3]]));
    if(m[2]!==undefined)return {type:'select',name:attrs.name,size:attrs.size?Number(attrs.size):null,options:[...m[3].matchAll(/<option value="([^"]*)"( selected)?>([^<]*)/gi)].map(o=>({value:o[1]===''?null:Number(o[1]),label:o[3].trimEnd(),selected:!!o[2]}))};
    return {type:attrs.type.toLowerCase(),name:attrs.name??null,value:attrs.value??'',size:attrs.size?Number(attrs.size):null};
  }));
}
function compare(patch={}){
  const input={...base,...patch},before=JSON.stringify(input);
  const got=projectGuildMemberForms({...input,review});
  const p=spawnSync('perl',[fileURLToPath(new URL('original-r4-guild-member-forms-probe.pl',dir))],{input:JSON.stringify(input),encoding:'utf8',timeout:10000});
  assert.equal(p.status,0,p.stderr);const want=JSON.parse(p.stdout);
  assert.equal(got.reason,want.error);assert.equal(got.committable,false);
  assert.deepEqual(got.forms.map(f=>f.fields.map(({type,name,size,value,options})=>type==='select'?{type,name,size,options:options.map(({value,label,selected})=>({value,label,selected}))}:{type,name,size,value})),fields(want.html));
  for(const message of got.messages)assert.ok(want.html.includes(message),message);
  for(const f of got.forms){
    if(f.title)assert.ok(want.html.includes(f.title),f.title);
    if(f.message)assert.ok(want.html.includes(f.message),f.message);
    if(f.confirmationLabel)assert.ok(want.html.includes(f.confirmationLabel));
  }
  let pos=0;for(const e of got.entries){// gd-m interpolates $TDあと as a single undefined Perl variable, so no cell marker or prefix is emitted.
  const needle='|'+e.shopName+'|'+e.townName+e.remainingLabel;const next=want.html.indexOf(needle,pos);assert.ok(next>=pos,needle);pos=next+needle.length;}
  assert.equal(JSON.stringify(input),before);return got;
}
test('gd-e leave default, confirmation, battle form suppression and nonmember rejection',()=>{
  const f=compare().forms[0];assert.equal(f.route,'user');assert.equal(f.confirmation,'leave');
  assert.equal(compare({guildbattle:true}).forms.length,0);
  assert.equal(compare({actor:{...actor,guild:''}}).mode,'denied');
});
test('gd-e personnel source options, title limit, leader and local representative guard',()=>{
  const v=compare({mode:'submit',guildbattle:true});
  assert.equal(v.forms[0].titleLimit,20);
  assert.deepEqual(v.forms[1].fields[1].options.map(o=>o.value),[null,2,3]);
  compare({mode:'submit',street:'other',actor:shops[1]});
  assert.equal(compare({mode:'submit',actor:shops[1]}).mode,'denied');
  assert.equal(compare({mode:'submit',definitions:{}}).mode,'denied');
});
test('gd-m invitations: actor and street matching, expiration equality, order and no-permission states',()=>{
  const guest={...actor,id:3,guild:''};
  const v=compare({handler:'gd-m',actor:guest});
  assert.deepEqual(v.forms.map(f=>f.fields[1].value),['g','h']);
  compare({handler:'gd-m',actor:guest,entryText:null});
  compare({handler:'gd-m',actor:guest,guildbattle:true});
  assert.equal(compare({handler:'gd-m'}).mode,'denied');
});
test('gd-m staff list exact expiry labels, first duplicate name, missing file and selected options',()=>{
  const v=compare({handler:'gd-m',mode:'submit',selections:{std:3}});
  assert.deepEqual(v.entries.map(e=>e.remainingLabel),['00秒','59秒','1分','1時間01分','3日']);
  assert.deepEqual(v.entries.map(e=>e.shopName),['二店','(宅配便のお知らせ)','(不明)','(不明)','One']);
  assert.equal(v.forms[0].fields[0].options.filter(o=>o.selected).length,2);
  assert.equal(v.forms[0].fields[3].options[1].disabled,true);
  compare({handler:'gd-m',mode:'submit',entryText:null});
  compare({handler:'gd-m',mode:'submit',guildbattle:true});
  compare({handler:'gd-m',mode:'submit',actor:shops[1]});
  compare({handler:'gd-m',mode:'submit',street:'other',actor:shops[1]});
});
test('gd-m completion message is noncommittable, and source drift is rejected',()=>{
  assert.equal(compare({handler:'gd-m',mode:'joind'}).forms.length,0);
  assert.equal(compare({handler:'gd-m',mode:'joind',actor:{...actor,guild:''}}).mode,'joind');
  for(const k of Object.keys(sources))assert.throws(()=>reviewGuildMemberForms({...sources,[k]:sources[k]+' '}),/source drift/);
  assert.throws(()=>projectGuildMemberForms({...base,review:{}}),/trusted/);
  assert.throws(()=>projectGuildMemberForms({...base,review,handler:'gd-m',mode:'submit',entryText:'broken\n'}),/entry row/);
});
