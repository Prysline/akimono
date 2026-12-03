import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const app=await readFile(new URL('../local-ui/app.js',import.meta.url),'utf8');
const start=app.indexOf('function sourceSceneProps('),end=app.indexOf('function renderShopScene(',start);
const sourceSceneProps=new Function(app.slice(start,end)+';return sourceSceneProps;')();
test('F18 DevelopImage real Perl gold and bag counts match exact source boundaries',async()=>{
 const source=await readFile(new URL('./original-perl/core-inc-main.cgi',import.meta.url),'utf8');
 assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex'),'5cd020011f6676ec4a8a202ab1bb28b90515ce8d');
 const rows=[-1,0,1,4999999,5000000,29999999,30000000,99999999].flatMap(money=>[0,99999,100000,1099999,1100000,3099999,3100000,5099999,5100000,9999999].map(trush=>({money,trush})));
 const perl='use JSON::PP; no strict; no warnings; local $/; my $p=decode_json(<STDIN>); sub GetMenuTag {$_[1]} eval $p->{source};die $@ if $@;my @out; for my $s (@{$p->{rows}}){$DT={%$s,showcasecount=>0};$gold="G";$trush="T";DevelopImage();push @out,{gold=>scalar(()=$gold=~/G/g),bags=>scalar(()=$trush=~/T/g)};} print encode_json(\\@out);';
 const sub=source.slice(source.indexOf('sub DevelopImage'));
 const actual=JSON.parse(execFileSync('perl',['-e',perl],{input:JSON.stringify({source:sub,rows}),encoding:'utf8'}));
 assert.deepEqual(rows.map(shop=>sourceSceneProps({shop})),actual);
});
test('F18 missing and invalid state produces no props; actual UI renders source counts and gates sweep',()=>{
 assert.deepEqual(sourceSceneProps(null),{gold:0,bags:0});
 assert.deepEqual(sourceSceneProps({shop:{money:'5000000',trush:-1}}),{gold:0,bags:0});
 assert.deepEqual(sourceSceneProps({shop:{money:5000000,trush:100000}}),{gold:1,bags:1});
 assert.match(app,/garbage\.disabled=!sweepView\(s\)/);
 assert.match(app,/renderSceneProps\(s\);/);
});
