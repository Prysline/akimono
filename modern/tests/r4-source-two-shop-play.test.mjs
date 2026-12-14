import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewPeriodPlay,serializePeriodPlay,parsePeriodPlay} from '../src/original-r4-period-play-file.mjs';
import {reviewTownFiles} from '../src/original-r4-town-files.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const sources={writeSource:read('./original-perl/write.cgi'),incFuncSource:read('./original-perl/inc-func.cgi'),
  detailSource:read('./original-perl/core-detail.cgi'),configSource:read('../../_config.cgi')};
const townReview=reviewTownFiles({custom:read('./original-perl/pinned-custom.cgi'),read:sources.incFuncSource,write:sources.writeSource});
const reviewed=reviewPeriodPlay(sources,{twoShopSource:true});
const probe=fileURLToPath(new URL('./original-perl/original-r4-data-write-files-probe.pl',import.meta.url));
const oracle=()=>JSON.parse(execFileSync('perl',[probe,'--two-active'],{encoding:'utf8',maxBuffer:8*1024*1024}));
const serialize=world=>serializePeriodPlay({reviewed,townReview,world});
const parse=bytes=>parsePeriodPlay({reviewed,townReview,bytes});

test('R4 isolated two active shops: actual source SortDT, DataWrite, commit and two DataRead reloads',()=>{
  assert.equal(reviewed.committable,false);
  const {cases}=oracle();
  assert.equal(cases.length,2);
  for(const [i,c] of cases.entries()){
    assert.equal(c.staged,c.live);
    assert.equal(c.commitMarkerGone,true);
    assert.equal(c.stagedMoved,true);
    const unchanged=structuredClone(c.input);
    assert.equal(serialize(c.input),c.live,'exact source bytes after sorting both shops');
    assert.deepEqual(c.input,unchanged,'pure wire projection');
    const world=parse(c.live);
    assert.deepEqual(world.shops.map(x=>x.id),i===0?[2,1]:[1,2]);
    assert.equal(world.shops.find(x=>x.id===2).item[78],2);
    assert.equal(world.shops.find(x=>x.id===2).money,23000);
    assert.equal(world.shops.find(x=>x.id===1).guild,'alpha');
    assert.equal(world.shops.find(x=>x.id===2).guild,'beta');
    assert.equal(serialize(world),c.live);
  }
  assert.deepEqual(cases[1].input.shops.map(x=>Number(x.id)),[2,1],
    'second source DataRead loaded the actual sorted prior bytes');
  assert.equal(parse(cases[1].live).shops[0].money,16900);
});

test('R4 two-shop source remains noncommittable, default single-shop gates unchanged',()=>{
  const {input,live}=oracle().cases[0];
  const single=reviewPeriodPlay(sources);
  assert.throws(()=>serializePeriodPlay({reviewed:single,townReview,world:input}),/active shop/);
  assert.throws(()=>parsePeriodPlay({reviewed:single,townReview,bytes:live}),/play layout/);
  assert.throws(()=>reviewPeriodPlay(sources,{twoShopSource:true,crossPeriod:true}),/isolated two-shop/);
  assert.throws(()=>serialize({...input,shops:[input.shops[0],{...input.shops[1],id:input.shops[0].id}]}),/identity/);
  assert.throws(()=>serialize({...input,shops:[input.shops[0],{...input.shops[1],name:input.shops[0].name}]}),/identity/);
  assert.throws(()=>serialize({...input,nextid:2}),/nextid/);
  assert.throws(()=>serialize({...input,shops:[...input.shops,{...input.shops[1],id:3}]}),/active shop/);
});


test('R4 stable single-store cross-period wire preserves source ID100, canonical allocator, and two shelves',()=>{
  const {cases}=JSON.parse(execFileSync('perl',[probe,'--stable-single'],{encoding:'utf8',maxBuffer:8*1024*1024}));
  assert.equal(cases.length,2);
  const stable=reviewPeriodPlay(sources,{crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true});
  const legacy=reviewPeriodPlay(sources,{crossPeriod:true,ordinaryMultiShelf:true});
  const write=world=>serializePeriodPlay({reviewed:stable,townReview,world});
  const read=bytes=>parsePeriodPlay({reviewed:stable,townReview,bytes});
  assert.equal(stable.committable,false);
  assert.equal(cases[0].input.nextid,100);
  assert.equal(cases[1].input.nextid,101,'actual original reread repairs allocator');
  for(const c of cases){
    assert.equal(c.staged,c.live);assert.equal(c.commitMarkerGone,true);assert.equal(c.stagedMoved,true);
    const rows=c.live.split('\n');
    const before=structuredClone(c.input);
    // Original registration writes allocated ID; modern canonical wire uses
    // the effective allocator after DataRead, as independently proved in D38.
    // DataRead uses Perl split, so the second JSON observation contains
    // decimal strings rather than the JS runtime's canonical numeric stock.
    // Normalize only the oracle boundary, not the production sparse guard.
    assert.equal(c.input.wholesale.length,79);
    const wholesale=c.input.wholesale.map((v,i)=>{
      assert.match(String(v),/^(0|[1-9]\d*)$/,'source wholesale cell '+(i+1));
      const n=Number(v);assert.ok(Number.isSafeInteger(n));return n;
    });
    assert.equal(wholesale[9],7);assert.equal(wholesale[78],2);
    const world={...c.input,nextid:101,wholesale,wholesaleCsv:rows[2]};
    const header=rows[1].split(',');header[1]='101';rows[1]=header.join(',');
    const canonical=rows.join('\n');
    assert.equal(write(world),canonical);
    const loaded=read(canonical);
    assert.equal(loaded.shops[0].id,100);assert.equal(loaded.shops[0].showcasecount,2);
    assert.equal(loaded.nextid,101);assert.equal(loaded.blockip,'192.0.2.6');
    assert.equal(write(loaded),canonical);
    assert.deepEqual(loaded.wholesale,wholesale);
    const wrongStock=[...wholesale];wrongStock[9]++;
    assert.throws(()=>write({...world,wholesale:wrongStock}),/sparse wholesale numeric view mismatch/);
    const stringStock=wholesale.map(String);
    assert.throws(()=>write({...world,wholesale:stringStock}),/sparse wholesale numeric view mismatch/);
    assert.deepEqual(c.input,before);
    assert.throws(()=>serializePeriodPlay({reviewed:legacy,townReview,world}),/unreviewed B50 shop/);
    assert.throws(()=>parsePeriodPlay({reviewed:legacy,townReview,bytes:canonical}),/unreviewed B50 shop/);
    assert.throws(()=>write({...world,nextid:100}),/canonical nextid/);
    assert.throws(()=>write({...world,shops:[world.shops[0],{...world.shops[0],id:99}]}),/active shop/);
  }
  assert.throws(()=>read(cases[0].live),/canonical nextid/);
  assert.throws(()=>reviewPeriodPlay(sources,{stableSingleSource:true}),/isolated stable single-shop/);
  assert.throws(()=>reviewPeriodPlay(sources,{stableSingleSource:true,crossPeriod:true,twoShopSource:true}),/isolated two-shop/);
});


test('D104 stable multi-shop source wire: native sorted ID100/101, sparse market, EVENT and multiple shelves',()=>{
 const {cases}=JSON.parse(execFileSync('perl',[probe,'--stable-multi'],{encoding:'utf8',maxBuffer:8*1024*1024}));
 const multi=reviewPeriodPlay(sources,{crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true});
 const single=reviewPeriodPlay(sources,{crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true});
 const write=world=>serializePeriodPlay({reviewed:multi,townReview,world});
 const read=bytes=>parsePeriodPlay({reviewed:multi,townReview,bytes});
 assert.equal(multi.committable,false);assert.equal(cases.length,2);
 for(const [i,c] of cases.entries()){
  assert.equal(c.staged,c.live);assert.equal(c.commitMarkerGone,true);assert.equal(c.stagedMoved,true);
  const before=structuredClone(c.input);
  const world={...c.input,wholesale:c.input.wholesale.map(Number),wholesaleCsv:c.live.split('\n')[2]};
  assert.equal(world.nextid,102);
  assert.equal(write(world),c.live);
  const loaded=read(c.live);
  assert.deepEqual(loaded.shops.map(s=>s.id),i===0?[101,100]:[100,101]);
  assert.equal(loaded.shops.find(s=>s.id===100).showcasecount,2);
  assert.equal(loaded.shops.find(s=>s.id===101).item[78],2);
  assert.equal(loaded.events.happy,2000000);
  assert.deepEqual(loaded.wholesale,world.wholesale);assert.equal(write(loaded),c.live);
  assert.deepEqual(c.input,before);
  assert.throws(()=>parsePeriodPlay({reviewed:single,townReview,bytes:c.live}),/play layout/);
  assert.throws(()=>write({...world,shops:[world.shops[0],{...world.shops[1],id:world.shops[0].id}]}),/identity/);
  assert.throws(()=>write({...world,shops:[world.shops[0],{...world.shops[1],name:world.shops[0].name}]}),/identity/);
  assert.throws(()=>write({...world,nextid:101}),/nextid/);
  const rows=c.live.trimEnd().split('\n');
  const reversed=[...rows.slice(0,6),...rows.slice(8,10),...rows.slice(6,8)].join('\n')+'\n';
  assert.throws(()=>read(reversed),/noncanonical/);
 }
 const base=read(cases[1].live),seed=base.shops[0];
 // Capacity representation boundary; not 50 formal owner registrations.
 const shops=Array.from({length:50},(_,i)=>({...seed,id:100+i,name:'owner'+i,shopname:'source shop '+i,
  itemtoday:{10:1,79:2},costtoday:1.25}));
 const fifty={...base,nextid:150,shops},bytes=write(fifty);
 assert.deepEqual(read(bytes).shops.map(s=>s.id),shops.map(s=>s.id));
 assert.deepEqual(read(bytes).shops.at(-1).itemtoday,{10:1,79:2});
 assert.equal(write(read(bytes)),bytes);
 assert.throws(()=>write({...fifty,nextid:151,shops:[...shops,{...seed,id:150,name:'extra'}]}),/active shop/);
 assert.throws(()=>reviewPeriodPlay(sources,{crossPeriod:true,stableMultiSource:true}),/isolated stable multi/);
 assert.throws(()=>reviewPeriodPlay(sources,{crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,stableMultiSource:true}),/isolated stable multi/);
});
