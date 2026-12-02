import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalOwnerHelp,describeOriginalOwnerHelp,describeOriginalOwnerScene,reviewOriginalStreetOwnerHelp,describeOriginalStreetOwnerHelp,describeOriginalStreetOwnerScene} from '../src/original-r4-owner-help.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),f=p=>read('./original-perl/'+p);
const sources={mainSource:f('core-inc-main.cgi'),letterSource:f('core-letter-read.cgi'),localeSource:f('core-news-zh_TW.po')};
const reviewed=reviewOriginalStreetOwnerHelp(sources),old=reviewOriginalOwnerHelp(sources.mainSource);
const now=500000,shop={id:101,status:1,foundation:now-1,trush:5000000,money:10000000,rank:5499,showcasecount:2,showcase:[40,40],item:Array(79).fill(0)};shop.item[39]=1;
const line=(no,time,fromt,fromid,tot,toid,mode)=>[no,time,fromt,fromid,tot,toid,'title','message',mode,'sender'].join(',')+'\n';
const bytes=[line(7,now-1,'a',102,'a',101,1),line(6,now-172800,'b',1,'a',101,1),line(5,now-172801,'a',102,'a',101,1),line(4,now-1,'a',102,'b',101,1),line(3,now-1,'a',102,'a',999,1),line(2,now-1,'a',101,'a',102,1),line(1,now-1,'a',102,'a',101,0)].join('');
const labels={};for(const key of ['新しい手紙が %1通届いております。','郵便箱を開けてみてください。','お手伝い']){
 const marker='msgid '+JSON.stringify(key)+'\nmsgstr ',i=sources.localeSource.indexOf(marker);assert.ok(i>=0,key);
 labels[key]=JSON.parse(sources.localeSource.slice(i+marker.length).split('\n')[0]);
}
const start=sources.mainSource.indexOf('sub HelpMessage');assert.ok(start>=0);
const perl=[
 'use utf8;use JSON::PP;use File::Temp qw(tempdir);no strict;no warnings;local $/;my $in=decode_json(<STDIN>);$dir=tempdir(CLEANUP=>1);',
 'sub GetPath{return "$dir/box.cgi"} sub GetTagImgKao{""} sub GetMenuTag{$_[1]} sub GetTagImgItemType{"ITEM"}',
 'sub l{my($s,@a)=@_;$s=$in->{labels}{$s}//$s;$s=~s/%1/$a[0]/g if @a;return $s}',
 'open(my $fh,">:encoding(UTF-8)",GetPath()) or die $!;print $fh $in->{bytes};close($fh);',
 'eval $in->{letter};die $@ if $@;eval $in->{helper};die $@ if $@;',
 '$DT=$in->{shop};$NOW_TIME=$in->{now};$BOX_STOCK_TIME=172800;$MYDIR="a";$gold="G";$trush="T";$disp="";',
 'local $/="\\n";ReadLetter();DevelopImage();HelpMessage();print encode_json({count=>$NeverR,html=>$disp});'
].join('\n');
function original(s,raw){
 return JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({shop:s,now,bytes:raw,labels,letter:sources.letterSource,helper:sources.mainSource.slice(start)})}));
}
test('A54 original ReadLetter NeverR has priority over new shop, dirt and empty stock',()=>{
 for(const s of [shop,{...shop,foundation:0},{...shop,foundation:0,item:Array(79).fill(0),trush:0}]){
  const before=structuredClone(s),p=original(s,bytes),args={reviewed,shop:s,nowSeconds:now,unreadIncomingCount:p.count};
  assert.equal(p.count,2);
  const h=describeOriginalStreetOwnerHelp(args),scene=describeOriginalStreetOwnerScene(args);
  assert.equal(h.kind,'new-mail');assert.equal(h.mailSupported,true);assert.equal(h.unreadIncomingCount,2);
  assert.deepEqual(h.lines,['收到2封信件。','請嘗試打開信箱。']);
  for(const text of h.lines)assert.ok(p.html.includes(text));
  const world={shops:[{...s,id:1}],nowSeconds:now};
  const oldScene=describeOriginalOwnerScene({reviewed:old,world});
  assert.deepEqual(scene.customers,oldScene.customers);assert.deepEqual(scene.displayedItems,oldScene.displayedItems);
  assert.deepEqual(scene.links.mailbox,{kind:'letter'});assert.equal(scene.assets.dwarf.path,'map/c-s11.png');
  const empty=original(s,''),noMail=describeOriginalStreetOwnerHelp({...args,unreadIncomingCount:empty.count});
  const oldHelp=describeOriginalOwnerHelp({reviewed:old,world});
  assert.equal(empty.count,0);assert.equal(noMail.kind,oldHelp.kind);assert.deepEqual(noMail.lines,oldHelp.lines);
  assert.deepEqual(s,before);
 }
 assert.throws(()=>describeOriginalStreetOwnerHelp({reviewed,shop,nowSeconds:now}),/actual unread incoming count/);
 assert.throws(()=>reviewOriginalStreetOwnerHelp({...sources,letterSource:sources.letterSource+'\n'}),/source drift/);
});
