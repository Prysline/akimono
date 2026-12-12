import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewDataReadIdentity,projectDataReadIdentity} from '../src/b-period-data-read-identity.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const source=readFileSync(new URL('inc-func.cgi',cwd),'utf8');
const review=reviewDataReadIdentity(source);
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $json=JSON::PP->new->utf8;
my $x=$json->decode(do{local $/;<STDIN>});
our($DATA_DIR,$DATA_FILE,$MAX_ITEM,$ITEM_DIR,$DTlasttime,$DTpeople,$DTnextid,$DTblockip,$DTTaxrate,$DTState,$STATE,$DTtown,$DTusercount,@STATEnamelist,@DTindexnamelist,@DTwholestore,@DT,%DTevent,%id2idx,%name2idx,%name2pass);
$DATA_DIR=tempdir(CLEANUP=>1);$DATA_FILE='play';$ITEM_DIR='unused';$MAX_ITEM=79;
sub GetPath{die 'unexpected dynamic event' unless @_==1;return "$DATA_DIR/$_[0].cgi"}
sub OutError{die $_[0]}
open my $sourceFile,'<:encoding(UTF-8)','inc-func.cgi' or die $!;
my $sourceText=do{local $/;<$sourceFile>};close $sourceFile;
my($names)=$sourceText=~/\@DTindexnamelist=\s*qw\s*\(([^)]*)\)/s;
my($state)=$sourceText=~/\@STATEnamelist=\s*qw\s*\(([^)]*)\)/s;
@DTindexnamelist=split /\s+/,$names=~s/^\s+|\s+$//gr;@STATEnamelist=split /\s+/,$state=~s/^\s+|\s+$//gr;
die 'schema drift' unless @DTindexnamelist==32&&@STATEnamelist==11;
my($dataRead)=$sourceText=~/(sub DataRead\n\{.*?)(?=sub GetDTPoint)/s;
my($point)=$sourceText=~/(sub GetDTPoint\n\{.*?)(?=sub CheckUserPass)/s;
my $auto=substr($sourceText,index($sourceText,'package AutoVar;'));
die 'source block missing' unless $dataRead&&$point;
for my $sourceBlock($dataRead,$point,$auto){eval "package main;no strict;no warnings;\n$sourceBlock\n1;" or die $@}
my @lines=('1234',join(',',500000,$x->{nextId},0,0,join(':',(0)x11)),join(',',(0)x79),'','//');
for my $in(@{$x->{rows}}){
 my %s=map{$_=>0}@DTindexnamelist;
 @s{keys %$in}=values %$in;
 # Synthetic fixture only; never expose or project the source password index.
 $s{pass}='synthetic-fixture';
 push @lines,join(',',map{$s{$_}}@DTindexnamelist),'0:100:0::::';
}
open my $fh,'>:encoding(UTF-8)',GetPath($DATA_FILE) or die $!;
print {$fh} join("\n",@lines)."\n" or die $!;close $fh or die $!;
# Preseed stale maps to verify original resets rather than merges identities.
@DT=({id=>999,name=>'stale'});%id2idx=(999=>0);%name2idx=(stale=>0);%name2pass=(stale=>'synthetic-old');
local $SIG{ALRM}=sub{die 'guarded DataRead timeout'};
alarm 2;DataRead();alarm 0;
my @rows=map{my $s=$_;+{id=>0+$s->{id},name=>"$s->{name}",status=>0+$s->{status},point=>0+$s->{point}}}@DT;
print $json->encode({rows=>\@rows,nextId=>0+$DTnextid,userCount=>0+$DTusercount,idToIndex=>\%id2idx,nameToIndex=>\%name2idx,stalePassPresent=>exists($name2pass{stale})?1:0});
`;

const row=(id,name,rank=100)=>({id,name,rank,rankingcount:0,profitstock:0,saletoday:0,taxtoday:0,paytoday:0});
function run(nextId,rows){
  const o=JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify({nextId,rows}),encoding:'utf8',timeout:5000}));
  const snapshot=JSON.stringify(o.rows);
  const p=projectDataReadIdentity({review,headerNextId:nextId,observedRows:o.rows});
  for(const key of ['rows','nextId','userCount','idToIndex','nameToIndex'])assert.deepEqual(p[key],o[key]);
  assert.equal(JSON.stringify(o.rows),snapshot);assert.equal(o.stalePassPresent,0);
  assert.equal(p.committable,false);assert.equal(p.identityAuthorized,false);assert.equal(p.allocationAuthorized,false);assert.equal(p.pointRecomputed,false);assert.equal(p.credentialIndexProduced,false);
  return p;
}
test('B91 original DataRead retains file order, computes point and increases nextid without sorting',()=>{
  const p=run(2,[row(9,'nine',100),row(3,'three',200),row(7,'seven',50)]);
  assert.deepEqual(p.rows.map(r=>[r.id,r.point,r.status]),[[9,100,1],[3,200,1],[7,50,1]]);
  assert.equal(p.nextId,10);assert.deepEqual(p.idToIndex,{'9':0,'3':1,'7':2});assert.equal(p.ambiguous,false);
});
test('B91 original nextid stays high; empty rows reset identity maps',()=>{
  assert.equal(run(50,[row(9,'nine')]).nextId,50);
  const p=run(50,[]);assert.equal(p.nextId,50);assert.equal(p.userCount,0);assert.deepEqual(p.idToIndex,{});assert.deepEqual(p.nameToIndex,{});
});
test('B91 original duplicate identity is last-index wins while all source rows remain, never authorized',()=>{
  const p=run(9,[row(9,'same'),row(3,'other'),row(9,'other')]);
  assert.equal(p.userCount,3);assert.equal(p.nextId,10);assert.deepEqual(p.idToIndex,{'9':2,'3':1});assert.deepEqual(p.nameToIndex,{same:0,other:2});
  assert.deepEqual(p.duplicateIds,[{id:9,priorIndex:0,index:2}]);assert.deepEqual(p.duplicateNames,[{name:'other',priorIndex:1,index:2}]);assert.equal(p.ambiguous,true);
});
test('B91 canonical observation boundary rejects unknown review or unsupported input',()=>{
  assert.throws(()=>reviewDataReadIdentity(source+' '),/source drift/);
  const x={review,headerNextId:1,observedRows:[{id:1,name:'a',status:1,point:100}]};
  for(const patch of [{review:{}},{headerNextId:'1'},{observedRows:[] .concat([null])},{observedRows:[{...x.observedRows[0],id:'01'}]},{observedRows:[{...x.observedRows[0],id:Number.MAX_SAFE_INTEGER}]},{observedRows:[{...x.observedRows[0],status:0}]},{observedRows:[{...x.observedRows[0],point:undefined}]}])assert.throws(()=>projectDataReadIdentity({...x,...patch}),/DataRead identity observation/);
});
