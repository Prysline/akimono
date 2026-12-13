import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewGuildOfficeForms,projectGuildOfficeForms} from '../src/original-r4-guild-office-forms.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const sources={handler:readFileSync(new URL('pinned-gd-f.cgi',dir),'utf8'),letter:readFileSync(new URL('pinned-plug-letter.cgi',dir),'utf8')};
const review=reviewGuildOfficeForms(sources);
const actor={id:2,guild:'',dignity:16};
const detail={leader:2,name:'Guild',shortname:'G',dealrate:'300',feerate:'30',member:'member',comment:'comment',appeal:'intro',needed:'rules',url:''};
const towns=[{code:'std',name:'Standard',rows:[{id:2,name:'One'},{id:3,name:'Two'},{id:3,name:'Stale'}],representative:3},{code:'other',name:'Other',rows:[],representative:0},{code:'third',name:'Third',rows:null,representative:0}];
const base={actor,localShopIds:[2,3],detail:null,guildLabel:'',towns:[]};
const edit={actor:{...actor,guild:'g'},detail,guildLabel:'G',towns};
function compare(patch={}){
  const input={...base,...patch},before=JSON.stringify(input);
  // ReadLetterName returns early; subsequent street rows are unread, not empty files.
  let stopped=false;const normalized=input.towns.map(t=>{if(t.rows===null)stopped=true;return {...t,rows:stopped?null:t.rows};});
  const got=projectGuildOfficeForms({...input,towns:normalized,review});
  const p=spawnSync('perl',[fileURLToPath(new URL('original-r4-guild-office-forms-probe.pl',dir))],{input:JSON.stringify(input),encoding:'utf8',timeout:10000});
  assert.equal(p.status,0,p.stderr);const want=JSON.parse(p.stdout);
  assert.equal(got.mode,want.mode);assert.equal(got.reason,want.reason);assert.equal(got.committable,false);
  if(got.form){
    assert.deepEqual(got.form.fields.map(f=>({name:f.name,type:f.type,size:f.size??null,value:f.value??null})),want.fields);
    assert.deepEqual(got.form.selectors.map(s=>({name:s.name,options:s.options.map(({value,label,selected})=>({value,label,selected}))})),want.selectors);
    assert.match(want.html,/enctype="multipart\/form-data"/);assert.ok(want.html.includes(got.form.submitLabel));assert.ok(want.html.includes(got.form.delayLabel));
    assert.match(want.html,/32\*16pt/);assert.match(want.html,/10～500/);
  }
  assert.equal(JSON.stringify(input),before);return got;
}
test('gd-f founding requires original 16 dignity and exact blank common form',()=>{
  assert.equal(compare({actor:{...actor,dignity:15}}).mode,'denied');
  const form=compare().form;assert.equal(form.mode,'make');assert.equal(form.fields[1].required,true);assert.equal(form.fields.some(f=>f.name==='url'),false);
  compare({actor:{...actor,dignity:17}});
});
test('gd-f office source guard, edit fields, existing URL and ordered representative options',()=>{
  const form=compare(edit).form;assert.equal(form.fields[2].value,'http://');assert.equal(form.fields[1].required,false);
  assert.equal(form.selectors[0].options.filter(o=>o.selected).length,2);assert.equal(form.selectors[2].options[1].disabled,true);
  assert.equal(compare({...edit,detail:{...detail,leader:3}}).mode,'denied');
  compare({...edit,detail:{...detail,leader:99,url:'https://example.org'}});compare({...edit,detail:{...detail,leader:99,url:'0'}});
  compare({...edit,detail:null});
  compare({...edit,towns:[{...towns[2],code:'first'},...towns.slice(0,2)]});
});
test('gd-f requires reviewed source and trusted actor; display is noncommittable',()=>{
  assert.throws(()=>reviewGuildOfficeForms({...sources,handler:sources.handler+' '}),/source drift/);
  for(const patch of [{review:{}},{localShopIds:[3]},{localShopIds:[2,2]},{actor:{...actor,dignity:1.5}}])assert.throws(()=>projectGuildOfficeForms({...base,review,...patch}));
});
