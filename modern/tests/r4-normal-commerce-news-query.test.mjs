import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {queryOriginalNews,sourcePage,sourcePageNumbers} from '../src/shared-source-news-query.mjs';
const fixture=(name,sha)=>{
 const path=fileURLToPath(new URL('./original-perl/'+name,import.meta.url)),bytes=readFileSync(path);
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha);
 return path;
};
const log=fixture('pinned-log.cgi','0f9143c49d1552233f27754e3937e1cdc2740f0a');
const page=fixture('core-page.cgi','aa8b04dcec124276cb5b4eeeba650137b4449779');
function perl(script,path,input){
 return JSON.parse(execFileSync('perl',['-e',script,path],{input:JSON.stringify(input),encoding:'utf8'}));
}
const readLog=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);local $/;my $in=decode_json(<STDIN>);$dir=tempdir(CLEANUP=>1);sub GetPath{"$dir/$_[0].cgi"} sub l{$_[0]} require $ARGV[0];for my $n(qw(log0 log1)){open(my $f,'>:encoding(UTF-8)',GetPath($n)) or die $!;print $f $in->{$n};close $f;}local $/="\n";ReadLog(101,$in->{mode},$in->{keyword},$in->{target});print encode_json(\@MESSAGE);`;
test('A55 source ReadLog UTF-8 literal keyword matches whole folded characters, not fragments',()=>{
 const cases=[['Straße','STRASSE',true],['ß','s',false],['ss','ß',true],['Σ','ς',true],['ΟΣ','Σ',true],['İ','i',false],['İ','i\u0307',true],['K','k',true],['ﬃ','ffi',true],['ﬃ','ff',false],['ſ','s',true],['ı','i',false],['Ꭰ','ꭰ',true],['ᾀ','ἀι',true],['e\u0301','é',false],['[a]','[A]',true],['a.b','a.b',true],['abc','0',true],['𐐀','𐐨',true]];
 for(const [message,keyword,matched] of cases){
  const rows=[{mode:0,wire:`1000\t0\t0\t${message}`},{mode:2,wire:`999\t2\t101\t${message}`},{mode:0,wire:'998\t0\t0\t無關'}];
  const log0=rows.map(r=>r.wire+'\n').join('')+`997\t0\t102\t${message}\n`,args={mode:0,keyword,target:''};
  const raw=perl(readLog,log,{log0,log1:'',...args});
  const expected=raw.filter(x=>!x.startsWith('0\t0\t0\t')).map(x=>x.slice(0,-1));
  assert.equal(expected.includes(rows[0].wire),matched,JSON.stringify([message,keyword]));
  assert.ok(!expected.some(x=>x.startsWith('997\t')));
  assert.deepEqual(queryOriginalNews({rows,pageRows:25},args).rows.map(r=>r.wire),expected,JSON.stringify([message,keyword]));
 }
 const rows=[{mode:2,wire:'1000\t2\t0\tStraße'},{mode:1,wire:'999\t1\t101\tSTRASSE'}];
 const log0=rows.map(r=>r.wire+'\n').join('');
 for(const args of [{mode:2,keyword:'STRASSE',target:'Straße'},{mode:2,keyword:'STRASSE',target:'STRASSE'},{mode:1,keyword:'strasse',target:'STRASSE'},{mode:0,keyword:'0',target:'0'}]){
  const expected=perl(readLog,log,{log0,log1:'',...args}).filter(x=>!x.startsWith('0\t0\t0\t')).map(x=>x.slice(0,-1));
  assert.deepEqual(queryOriginalNews({rows,pageRows:25},args).rows.map(r=>r.wire),expected);
 }
});
test('A55 source GetPage and GetPageControl preserve 5/25 rows and exact numeric navigation',()=>{
 const cases=[];for(const n of [1,4,5,6,10,24,25,26,32,47,80,100])for(const rows of [5,25])for(const pg of [-1,0,1,2,3,4,6,99])cases.push([n,rows,pg]);
 const script=String.raw`use utf8;use JSON::PP;require $ARGV[0];local $/;my $cases=decode_json(<STDIN>);sub GetTagA{push @nav,[@_];return $_[0]} $Q{key}='log';my @out;for my $c(@$cases){my($n,$size,$pg)=@$c;my @p=GetPage($pg,$size,$n);@nav=();GetPageControl($p[4],$p[3],'','lpg',$p[5],$p[0]);push @out,{page=>\@p,nav=>[ @nav ]};}print encode_json(\@out);`;
 const results=perl(script,page,cases);
 for(let i=0;i<cases.length;i++){
  const [n,size,pg]=cases[i],v=sourcePage(n,size,pg),o=results[i];
  assert.deepEqual([v.page,v.start,v.end,v.pageNext,v.pagePrev,v.pageMax],o.page);
  assert.deepEqual(v.pageMax?sourcePageNumbers(v.page,v.pageMax):[],o.nav.slice(2,-2).map(x=>Number(x[1].match(/&lpg=(\d+)$/)[1])));
 }
});
