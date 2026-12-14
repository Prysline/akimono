import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalNewsAwards,describeOriginalNewsAwards} from '../src/original-r4-news-awards.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const sources={
 newsSource:read('./original-perl/core-log-view.cgi'),
 awardSource:read('./original-perl/core-inc-html-ranking-3.cgi'),
 readSource:read('./original-perl/inc-func.cgi'),
 detailSource:read('./original-perl/core-detail.cgi'),
 customSource:read('./original-perl/pinned-custom.cgi'),
 configSource:read('../../_config.cgi'),
 localeSource:read('./original-perl/core-news-zh_TW.po'),
};
const reviewed=reviewOriginalNewsAwards(sources);
const perl=[
 'use utf8;use JSON::PP;no strict;no warnings;',
 'local $/;my $in=decode_json(<STDIN>);',
 'sub l {return $in->{labels}{$_[0]} // $_[0]}',
 // Load original helper bodies without the inc-func.cgi startup I/O.
 'for my $name (qw(GetMoneyString GetTagImgKao)){my ($sub)=$in->{sources}{readSource}=~/(^sub \\Q$name\\E\\n\\{\\n.*?^\\})/ms;die "helper $name" if !$sub;eval $sub;die $@ if $@;}',
 'for my $key (qw(detailSource customSource)){eval $in->{sources}{$key};die $@ if $@;}',
 'my ($terms)=$in->{sources}{configSource}=~/(\\@term=\\([\\s\\S]*?\\);)/;die "term" if !$terms;eval $terms;die $@ if $@;',
 '$MOBILE=$in->{mobile};$IMAGE_URL="/original";$ICON_SIZE="WIDTH=48 HEIGHT=48";',
 '$TB="<table>";$TR="<tr>";$TDNW="<td nowrap>";$TD="<td>";$TRE="</tr>";$disp="";',
 '@DT=@{$in->{shops}};eval $in->{sources}{awardSource};die $@ if $@;',
 'print encode_json($disp);',
].join('\n');
// Compare actual source HTML as an oracle for the DTO (not published HTML).
function oracleHtml(view){
 const img=(kind,width)=>'<img src="/original/'+kind+'.gif" width="'+width+'" height="12">';
 return '<BIG>●'+view.title+'</BIG><br><br><table>'+view.rows.map((row,i)=>{
  const d=row.display;
  let value=d.text;
  if(d.bar){
   const {filled,empty}=d.bar;
   value='<nobr>'+(filled?img(d.kind==='rank'?'b':'r',filled):'')+(empty?img('t',empty):'')+' '+d.text+'</nobr><br>';
  }
  return (i?'</tr>':'')+'<tr><td nowrap><IMG ALT="'+row.ownerName+'" WIDTH=48 HEIGHT=48 BORDER="0" SRC="/original/kao/kao'+row.icon+'.png"><td><SPAN>'+row.label+'</SPAN><br><b>'+row.shopName+'</b><td>'+row.metricLabel+'<br>'+value+'<td>'+row.comment;
 }).join('')+'</td></tr></table>';
}
const shop=(id,fields={})=>({id,status:1,name:'店長'+id,shopname:'店鋪'+id,icon:'0'+id,comment:'評論'+id,
 rankingcount:0,taxyesterday:0,money:0,costyesterday:0,trush:0,rank:0,pass:'NOT-PUBLIC',user:{secret:'NOT-PUBLIC'},...fields});
test('A44 frozen awards: cumulative stable sorting, full reversal, source labels, money and mobile/desktop helper differential',()=>{
 const sets=[
  [shop(4,{rankingcount:4,taxyesterday:10,money:-12345,costyesterday:9000,trush:5000001,rank:5010})],
  [shop(3),shop(1),shop(2)],
  [shop(4,{rankingcount:3,taxyesterday:9,money:5000,costyesterday:7,trush:999999,rank:5010}),
   shop(2,{rankingcount:5,taxyesterday:9,money:5000,costyesterday:7,trush:4000000,rank:5010}),
   shop(1,{rankingcount:5,taxyesterday:1,money:-1500,costyesterday:7,trush:4000000,rank:10000}),
   shop(3,{rankingcount:0,taxyesterday:0,money:-1500,costyesterday:7,trush:0,rank:10000})],
  [shop(9,{rankingcount:'',taxyesterday:'',money:'1000000',costyesterday:'',trush:'',rank:'5010',comment:''}),shop(5,{money:'-1000000',rank:'0'})],
 ];
 assert.deepEqual(describeOriginalNewsAwards({reviewed,shops:sets[1]}).rows.map(r=>r.shopId),[3,3,3,2,2,2,2,3]);
 assert.deepEqual(describeOriginalNewsAwards({reviewed,shops:sets[2]}).rows.map(r=>r.shopId),[2,2,2,3,3,1,1,4]);
 for(const shops of sets)for(const mobile of [false,true]){
  const before=structuredClone(shops);
  const view=describeOriginalNewsAwards({reviewed,shops,mobile});
  assert.equal(view.rows.length,8);
  const actual=JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({sources,shops,mobile,labels:reviewed.labels})}));
  assert.equal(oracleHtml(view),actual);
  assert.deepEqual(shops,before);
  assert.ok(!JSON.stringify(view).includes('NOT-PUBLIC'));
 }
});
test('A44 empty street, invalid rows and frozen source guard',()=>{
 assert.deepEqual(describeOriginalNewsAwards({reviewed,shops:[]}).rows,[]);
 assert.throws(()=>describeOriginalNewsAwards({reviewed,shops:[shop(1),shop(1)]}),/duplicate/);
 for(const fields of [{status:0},{money:NaN},{rank:-1},{icon:'../x'},{shopname:''}]){
  assert.throws(()=>describeOriginalNewsAwards({reviewed,shops:[shop(1,fields)]}),/R4 original news awards/);
 }
 assert.throws(()=>describeOriginalNewsAwards({reviewed:{},shops:[]}),/reviewed/);
 assert.throws(()=>reviewOriginalNewsAwards({...sources,awardSource:sources.awardSource+'\n'}),/source drift/);
});
