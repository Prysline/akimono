import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewStreetBoardDateDisplay,describeStreetBoardDateDisplay as run} from '../src/b-street-board-date-display.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={guildView:read('pinned-gd-bbs.cgi'),guildEdit:read('pinned-inc-gd-bbs.cgi'),street:read('pinned-treebbs.cgi'),streetConfig:read('pinned-inc-treebbs.cgi'),streetEdit:read('pinned-inc-treebbs-edit.cgi'),streetView:read('pinned-inc-treebbs-view.cgi'),decoder:read('pinned-inc-dec.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),guildMenu:read('pinned-inc-gd.cgi'),list:read('pinned-inc-treebbs-list.cgi'),all:read('pinned-inc-treebbs-all.cgi')};
Object.assign(sources,{page:read('pinned-street-shop-page.cgi'),time:read('pinned-time.cgi'),wis:{wis:read('pinned-wis.cgi'),menu:read('../../../custom/inc-menu.cgi'),query:read('inc-func.cgi')}});
const review=reviewStreetBoardDateDisplay(sources),now=1735689600;
const times=[0,1,1709218799,1709218800,1735657199,1735657200,now,now+60];
const row=(i,t)=>[20+i,i===0?'no':20,i===0?0:1,'topic','other-town','other-shop','https://example.test/商店<br>https://user@example.test',t,'private-host',20,8,0,''].join('<>')+'\n';
function fixture(view='list',number=20){
 const world={schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'private-owner',shopname:'Shop A'}]};
 const actor={worldId:'w',streetId:'s',revision:7,shopId:100,ownerName:'private-owner'};
 const body={expectedRevision:7,page:0,view,...(view==='list'?{}:{rootNo:20}),...(view==='detail'?{number}:{})};
 const commonScope={namespace:'shared',version:9},bytes='27<>private-addr<>1735689600<>\n'+times.map((t,i)=>row(i,t)).join('');
 const board={worldId:'w',streetId:'s',revision:7,observedAtSeconds:now,namespace:'shared',commonVersion:9,sourceName:'treelog',file:{status:'present',bytes,mtime:now}};
 return {review,world,actor,body,commonScope,board,observedAtSeconds:now};
}
// Execute the exact frozen time routine, with TZ assignment from frozen config.
// Only the known numeric arithmetic assignment is extracted, no full config IO.
const perl=String.raw`use utf8;use JSON::PP;
binmode STDIN,':raw';binmode STDOUT,':raw';
my $j=JSON::PP->new->utf8;my $times=$j->decode(do{local $/;<STDIN>});
open my $cfg,'<:encoding(UTF-8)','../../../_config.cgi' or die $!;
my $s=do{local $/;<$cfg>};close $cfg;
our $TZ_JST;my($expr)=$s=~/\$TZ_JST\s*=\s*([0-9* ]+);/;die 'missing source TZ' unless defined $expr;
$TZ_JST=eval $expr;die $@ if $@;
require './pinned-time.cgi';
print $j->encode([map {GetTime2FormatTime($_)} @$times]);`;
const oracle=()=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,encoding:'utf8',timeout:5000,input:JSON.stringify(times)}));
test('B99 trusted list and articles reuse original full JST date labels at zero, leap, day and year boundaries',()=>{
 const labels=oracle(),list=run(fixture());assert.equal(list.ok,true);
 assert.deepEqual(list.rows.map(r=>r.timeLabel),labels);assert.equal(labels[0],'--/--');
 const thread=run(fixture('thread'));assert.deepEqual(thread.rows.map(r=>r.timeLabel),labels);
 assert.ok(thread.summary.every(r=>!Object.hasOwn(r,'timeLabel')));
 for(const [i,label] of labels.entries()){
  const d=run(fixture('detail',20+i));assert.equal(d.article.timeLabel,label);
  assert.ok(d.related.every(r=>!Object.hasOwn(r,'timeLabel')));
  assert.deepEqual(d.article.messageParts,thread.rows[i].messageParts);
 }
 assert.equal(labels[4],'12/31 23:59');assert.equal(labels[5],'01/01 00:00');
});
test('B99 date bridge retains B98 safe link and text projection, no legacy raw form or authority',()=>{
 const t=run(fixture('thread')),p=t.rows[0].messageParts.filter(x=>x.kind==='source-link');
 assert.equal(p.length,2);assert.equal(p[0].text,'https://example.test/商店');assert.equal(p[0].href,'https://example.test/%E5%95%86%E5%BA%97');assert.equal(p[1].href,null);
 assert.equal(t.submissionAvailable,false);assert.ok(!Object.hasOwn(t,'forms'));assert.ok(!JSON.stringify(t).includes('private-'));
});
test('B99 no date on untrusted or missing scope and no client timezone override',()=>{
 const f=fixture();f.body.tzSeconds=0;assert.throws(()=>run(f));
 const g=fixture();g.board.file={status:'unknown'};assert.equal(run(g).ok,false);
 const h=fixture();h.board.commonVersion=8;assert.throws(()=>run(h));
 const z=fixture();z.board.file={status:'absent'};assert.deepEqual(run(z).rows,[]);
 const o=fixture();o.actor.ownerName='other';assert.throws(()=>run(o));
 assert.throws(()=>reviewStreetBoardDateDisplay({...sources,time:'drift'}));
 assert.throws(()=>reviewStreetBoardDateDisplay({...sources,config:'drift'}));
});
