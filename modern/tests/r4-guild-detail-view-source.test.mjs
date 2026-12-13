import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewGuildDetail,projectGuildDetail} from '../src/original-r4-guild-detail-view.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const paths={detail:'pinned-gd-o.cgi',page:'pinned-street-shop-page.cgi',time:'pinned-time.cgi',letter:'pinned-plug-letter.cgi'};
const sources=Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,readFileSync(new URL(p,dir),'utf8')]));
const review=reviewGuildDetail(sources);
const now=200000;
const shops=Array.from({length:26},(_,i)=>({id:i+2,guild:i%2?'g':'x',shopname:'Shop'+i,name:'Owner'+i,icon:'icon',title:i%3?'title':'',comment:i%3?'comment':'0',job:2,dignity:3,rankingcount:i%3,rankingyesterday:i%4===0?0:i%4===1?i+1:i%4===2?i+3:i,foundation:now-[86399,86400,3599,3600][i%4],point:1000-i,showcasecount:i%5,showcase:[1,1,2,0,1]}));
const base={street:'std',guest:false,guild:'g',detail:{name:'Guild',url:'https://example.org',appeal:'intro',needed:'rules',leadt:'other',leader:9,representative:2},shops,catalog:[{no:0,type:0},{no:1,type:1},{no:2,type:2}],leaderDirectory:[{id:9,name:'Old'},{id:9,name:'New'}],townName:'Other',now,page:0};
function compare(patch={}){
  const input={...base,...patch};const before=JSON.stringify(input);
  const got=projectGuildDetail({...input,leaderDirectory:input.missingBefore?[]:input.leaderDirectory,review});
  const p=spawnSync('perl',[fileURLToPath(new URL('original-r4-guild-detail-probe.pl',dir))],{input:JSON.stringify(input),encoding:'utf8',timeout:10000});
  assert.equal(p.status,0,p.stderr);const want=JSON.parse(p.stdout);
  assert.deepEqual(got.pageInfo,want.pageInfo);
  assert.deepEqual(got.pageLinks.map(({label,page,disabled})=>({label,page,disabled})),want.links);
  assert.deepEqual(want.head,[`|正式名称|<b>G${got.guild}:${got.name}</b>${got.homepage?` <a target="_blank" href="action.cgi?key=jump&guild=${got.guild}">[HP]</a>`:''}`,`|団長|${got.leader.name} (${got.leader.townName})`,`|街の軍師|${got.representative}`,`|活動紹介|${got.appeal}`,`|入団条件|${got.needed}`]);
  assert.deepEqual(want.rows,got.rows.map(r=>`<td align=right><b>No.${r.rank}</b>${r.rankDelta===null?r.rankLabel:`<small>${r.rankLabel}</small>`}<br>${r.point}|K${r.ownerName}:${r.icon}<td align=center>J${r.job}:${r.icon}|${r.title?`<SPAN>${r.title}</SPAN><br>`:''}${r.shopLink?`<a href="action.cgi?key=shop-b&ds=${r.shopId}&">`:''}G${r.guild}:${r.shopName}${r.shopLink?'</a>':''}${r.rankingCount?'T'+r.rankingCount:''}D${r.dignity}|${r.itemType?'C'+r.itemType+' ':''}${r.shelves.filter(Boolean).map(n=>'I'+n).join('')}<BR>【${r.foundedLabel}】${r.comment}`));
  assert.equal(JSON.stringify(input),before);assert.equal(got.committable,false);return got;
}
test('gd-o keeps street rank, member filter, ten rows, rank arrows and exact showcase iteration',()=>{
  const first=compare();assert.deepEqual(first.rows.map(r=>r.rank),[2,4,6,8,10,12,14,16,18,20]);
  assert.deepEqual(compare({page:1}).rows.map(r=>r.rank),[22,24,26]);
  for(const page of [-1,100])compare({page});
  compare({shops:[]});compare({shops:shops.filter(s=>s.guild==='x')});
  compare({shops:Array.from({length:100},(_,i)=>({...shops[i%26],id:100+i,guild:'g'})),page:5});
  const one=compare({shops:[{...shops[0],guild:'g',rankingyesterday:0,showcasecount:0}]});assert.equal(one.rows[0].itemType,-1);
  const up=compare({shops:[{...shops[2],guild:'g',rankingyesterday:5,showcasecount:2}]});assert.equal(up.rows[0].rankDelta,4);assert.equal(up.rows[0].itemType,1);
  compare({shops:[{...shops[0],guild:'g',foundation:now+3600,showcasecount:1,showcase:[0]}]});
});
test('gd-o cross-street first directory match, early missing file, courier and representative',()=>{
  assert.equal(compare().leader.name,'Old');assert.equal(compare({missingBefore:true}).leader.name,'(不明)');
  assert.equal(compare({detail:{...base.detail,leader:1}}).leader.name,'(宅配便のお知らせ)');
  assert.equal(compare({detail:{...base.detail,representative:999,url:'0'},guest:true}).representative,'不在');
  compare({detail:{...base.detail,leader:999,url:''}});
});
test('gd-o rejects drift and malformed trusted snapshots; does not authorize jump/shop actions',()=>{
  assert.throws(()=>reviewGuildDetail({...sources,detail:sources.detail+' '}),/source drift/);
  for(const patch of [{review:{}},{detail:null},{shops:[shops[0],shops[0]]},{catalog:[]},{page:1.5}])assert.throws(()=>projectGuildDetail({...base,review,...patch}));
});
