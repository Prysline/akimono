import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewStreetBoardMessageDisplay,describeStreetBoardMessageDisplay as run} from '../src/b-street-board-message-display.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={guildView:read('pinned-gd-bbs.cgi'),guildEdit:read('pinned-inc-gd-bbs.cgi'),street:read('pinned-treebbs.cgi'),streetConfig:read('pinned-inc-treebbs.cgi'),streetEdit:read('pinned-inc-treebbs-edit.cgi'),streetView:read('pinned-inc-treebbs-view.cgi'),decoder:read('pinned-inc-dec.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),guildMenu:read('pinned-inc-gd.cgi'),list:read('pinned-inc-treebbs-list.cgi'),all:read('pinned-inc-treebbs-all.cgi')};
const review=reviewStreetBoardMessageDisplay(sources),now=1000000;
const samples=[
 'https://example.test/a?x=1&amp;y=2#part plain http://example.test/~a+b%20c',
 'prefix =http://blocked.test ^http://blocked.test "http://blocked.test HTTPS://upper.test',
 '前文 https://example.test/商店_１２é‍ 結尾<br>http://example.test/second.',
 'http://example.test/a,https://example.test/b(http://example.test/c)',
 'before &lt;script&gt;alert(1)&lt;/script&gt; javascript:alert(2) &amp;quot; end',
 'http://%ZZ https://user@example.test http://@ https://example.test/&lt;tag&gt;',
 'http://example.test/ahttps://example.test/b http://example.test/x&amp;quot;',
 'http://example.test/a\u0301 \u0301https://example.test/b',
 ''
];
const line=(i,msg)=>[20+i,i===0?'no':20,i===0?0:1,'topic','other-town','other-shop',msg,now,'private-host',20,8,0,''].join('<>')+'\n';
function fixture(view='thread',number=20){
 const world={schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'private-owner',shopname:'Shop A'}]};
 const actor={worldId:'w',streetId:'s',revision:7,shopId:100,ownerName:'private-owner'};
 const body={expectedRevision:7,page:0,view,...(view==='list'?{}:{rootNo:20}),...(view==='detail'?{number}:{})};
 const commonScope={namespace:'shared',version:9};
 const bytes='29<>private-addr<>1000000<>\n'+samples.map((s,i)=>line(i,s)).join('');
 const board={worldId:'w',streetId:'s',revision:7,observedAtSeconds:now,namespace:'shared',commonVersion:9,sourceName:'treelog',file:{status:'present',bytes,mtime:now}};
 return {review,world,actor,body,commonScope,board,observedAtSeconds:now};
}
const perl=String.raw`use utf8;use JSON::PP;
binmode STDIN,':raw';binmode STDOUT,':raw';
my $j=JSON::PP->new->utf8;my $in=$j->decode(do{local $/;<STDIN>});
open my $fh,'<:encoding(UTF-8)',$in->{source} or die $!;
my $s=do{local $/;<$fh>};close $fh;
my $start=index($s,'sub auto_link');my $end=index($s,'sub cut_subject',$start);
die 'source routine missing' if $start<0||$end<0;
eval substr($s,$start,$end-$start)."\n1;" or die $@;
my @out;for my $msg (@{$in->{messages}}){auto_link($msg);$msg=~s/"/&quot;/g;push @out,$msg}
print $j->encode(\@out);`;
function oracle(source){
 return JSON.parse(execFileSync('perl',['-e',perl],{cwd,encoding:'utf8',timeout:5000,input:JSON.stringify({source,messages:samples})}));
}
const decode=s=>s.replace(/<br>/g,'\n').replace(/&(amp|gt|lt|quot);/g,(_,v)=>({amp:'&',gt:'>',lt:'<',quot:'"'}[v]));
function expected(html){
 const out=[];let end=0;
 for(const m of html.matchAll(/<a href='([^']*)' target='_blank'>(.*?)<\/a>/g)){
  assert.equal(m[1],m[2]);
  if(m.index>end)out.push({kind:'text',text:decode(html.slice(end,m.index))});
  out.push({kind:'source-link',text:decode(m[2])});end=m.index+m[0].length;
 }
 if(end<html.length)out.push({kind:'text',text:decode(html.slice(end))});
 return out;
}
test('B98 original allread and Msgview auto_link exact stored matching, entities, Unicode and boundary order',()=>{
 const all=oracle('pinned-inc-treebbs-all.cgi'),detail=oracle('pinned-inc-treebbs-view.cgi');
 assert.deepEqual(all,detail);
 const t=run(fixture());assert.equal(t.ok,true);assert.equal(t.rows.length,samples.length);
 for(const [i,r] of t.rows.entries()){
  const p=expected(all[i]);assert.deepEqual(r.messageParts.map(({kind,text})=>({kind,text})),p);
  assert.equal(r.messageParts.map(x=>x.text).join(''),r.messageText);
  const d=run(fixture('detail',20+i));assert.deepEqual(d.article.messageParts,r.messageParts);
 }
 assert.equal(t.rows[0].messageParts.filter(x=>x.kind==='source-link').length,2);
 assert.equal(t.rows[1].messageParts.filter(x=>x.kind==='source-link').length,0);
});
test('B98 source link labels remain plain text; invalid or credential links never navigate',()=>{
 const t=run(fixture());const safe=t.rows[0].messageParts.filter(x=>x.kind==='source-link');
 assert.equal(safe[0].href,'https://example.test/a?x=1&y=2#part');
 for(const r of t.rows)for(const p of r.messageParts){
  if(p.kind==='text'){assert.deepEqual(Object.keys(p).sort(),['kind','text']);continue}
  assert.equal(p.target,'_blank');assert.equal(p.rel,'noopener noreferrer');
  if(p.href!==null){const u=new URL(p.href);assert.ok(['http:','https:'].includes(u.protocol));assert.ok(!u.username&&!u.password)}
 }
 const bad=t.rows[5].messageParts.filter(x=>x.kind==='source-link');assert.equal(bad.length,4);
 assert.deepEqual(bad.slice(0,3).map(p=>p.href),[null,null,null]);
 assert.ok(t.rows[4].messageText.includes('<script>'));
 assert.equal(t.rows[4].messageParts.every(p=>p.kind==='text'),true);
 assert.ok(!JSON.stringify(t).includes('private-'));
});
test('B98 trusted detail and thread only; no scope widening, list linkification or source drift',()=>{
 const list=run(fixture('list'));assert.ok(list.rows.every(r=>!Object.hasOwn(r,'messageParts')));
 const stale=fixture();stale.board.commonVersion=8;assert.throws(()=>run(stale));
 const unknown=fixture();unknown.board.file={status:'unknown'};assert.equal(run(unknown).ok,false);
 const wrong=fixture('detail',999);assert.equal(run(wrong).ok,false);
 const forged=fixture();forged.body.message='http://forged.test';assert.throws(()=>run(forged));
 const owner=fixture();owner.actor.ownerName='wrong';assert.throws(()=>run(owner));
 assert.throws(()=>reviewStreetBoardMessageDisplay({...sources,all:'changed'}));
 assert.throws(()=>reviewStreetBoardMessageDisplay({...sources,streetView:'changed'}));
});
