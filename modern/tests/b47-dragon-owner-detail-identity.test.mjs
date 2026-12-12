import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {reviewDragonOwnerDetailView,projectDragonOwnerDetailView} from '../src/original-r4-dragon-owner-detail-view.mjs';
const file=p=>fileURLToPath(new URL(p,import.meta.url));
const paths={detail:file('./original-perl/pinned-dragon-detail.cgi'),pr:file('./original-perl/pinned-dragon-pr.cgi'),dragon:file('./original-perl/pinned-inc-dragon.cgi'),readA:file('./original-perl/pinned-drreada.cgi'),readB:file('./original-perl/pinned-drreadb.cgi'),time:file('./original-perl/pinned-time.cgi'),config:file('../../_config.cgi')};
const sources=Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,readFileSync(v,'utf8')]));
const review=reviewDragonOwnerDetailView(sources),probe=file('./original-perl/original-r4-dragon-owner-detail-probe.pl');
const now=1700000000,base={now,street:'standard',actorId:1,activeShopIds:[1,2],dr:1,files:{}};
const schemas={dra:'DR',pr:'PR',st:'ST',jk:'JK'};
const wire=(mode,records)=>{const fields=sources.dragon.match(new RegExp('@'+schemas[mode]+'namelist=qw\\(([\\s\\S]*?)\\);'))[1].trim().split(/\s+/);return records.map(r=>fields.map(k=>r[k]??0).join(',')+'\n').join('');};
const dragon=(patch={})=>({no:1,name:'龍甲',town:'standard',owner:1,birth:now-86400*11,fm:1,color:4,stable:4,race:0,apt:1400,sp:100,spp:5,sr:81,srp:8,ag:20,agp:3,pw:0,pwp:0,hl:50,hlp:50,fl:33,flp:10,con:115,wt:50,gr:122,prize:300,g1win:2,g2win:1,g3win:3,sdwin:4,hr:88,preg:0,...patch});
const facility=(patch={})=>({no:4,name:'房甲',town:'standard',owner:2,birth:now-86400,race:0,...patch});
function perl(input){return JSON.parse(execFileSync('perl',[probe,paths[input.mode],paths.dragon,paths.readA,paths.readB,paths.time,paths.config,JSON.stringify(input)],{encoding:'utf8',timeout:10000}));}
function compare(mode,patch={}){const input={...base,mode,...patch},before=JSON.stringify(input),got=projectDragonOwnerDetailView({review,...input});const rendered=structuredClone(got);for(const f of rendered.forms)f.advice=f.advice.map(m=>m.key.replace(/%(\d+)/g,(_,i)=>String(m.args[Number(i)-1])));assert.deepEqual(rendered,perl(input));assert.equal(JSON.stringify(input),before);return got;}
const codes=v=>v.forms.map(f=>f.code);
test('B47 original duplicate target maps to last row, normal private detail refuses ambiguity',()=>{
 for(const mode of ['detail','pr']){
  const key=mode==='detail'?'dra':'pr',rows=[dragon({name:'先龍'}),dragon({name:'後龍'})];
  const input={...base,mode,files:{[key]:wire(key,rows)}},before=structuredClone(input);
  const original=perl(input);assert.equal(original.summary.cells[0],'後龍');
  assert.throws(()=>projectDragonOwnerDetailView({review,...input}),/ambiguous target/);
  assert.deepEqual(input,before);
  // A second row with foreign owner is still an ambiguous global source ID.
  const foreign={...input,files:{[key]:wire(key,[rows[0],{...rows[1],town:'foreign',owner:99}])}};
  assert.deepEqual(perl(foreign),{error:'bad request'});
  assert.throws(()=>projectDragonOwnerDetailView({review,...foreign}),/ambiguous target/);
  const reverse={...input,files:{[key]:wire(key,[{...rows[1],town:'foreign',owner:99},rows[0]])}};
  assert.equal(perl(reverse).summary.cells[0],'先龍');
  assert.throws(()=>projectDragonOwnerDetailView({review,...reverse}),/ambiguous target/);
 }
});
test('B47 unique exact dragon and female parent stay source-identical, missing ID never aliases first',()=>{
 for(const mode of ['detail','pr']){
  const key=mode==='detail'?'dra':'pr',files={[key]:wire(key,[dragon(),dragon({no:2,name:'乙龍'})])};
  const a=compare(mode,{dr:2,files});assert.equal(a.summary.cells[0],'乙龍');
  const input={...base,mode,files,dr:99};
  assert.throws(()=>projectDragonOwnerDetailView({review,...input}),/missing or ambiguous target/);
 }
});
