import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewDataWriteRows,projectDataWriteRows} from '../src/b-period-data-write-rows.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={write:read('write.cgi'),detail:read('core-detail.cgi'),read:read('inc-func.cgi')};
const review=reviewDataWriteRows(sources);
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $json=JSON::PP->new->utf8;
my $x=$json->decode(do{local $/;<STDIN>});
our($DATA_DIR,$TEMP_DIR,$BACKUP_DIR,$FILE_EXT,$DATA_FILE,$LASTTIME_FILE,$LOCKED,$NOW_TIME,$BACKUP_TIME,$DTlasttime,$MAX_MONEY,$DTpeople,$DTnextid,$DTblockip,$DTTaxrate,$DTState,$STATE,$DTtown,@STATEnamelist,@DTindexnamelist,@DTwholestore,%DTevent,@DT,%id2idx,%name2idx);
$DATA_DIR=tempdir(CLEANUP=>1);$TEMP_DIR="$DATA_DIR/stage";$BACKUP_DIR="$DATA_DIR/backup";mkdir $TEMP_DIR or die $!;mkdir $BACKUP_DIR or die $!;
$FILE_EXT='.cgi';$DATA_FILE='play';$LASTTIME_FILE='lasttime';$LOCKED='';$NOW_TIME=$x->{nowSeconds};$MAX_MONEY=$x->{maxMoney};$BACKUP_TIME=3600;$DTlasttime=1234;$DTpeople=500000;$DTnextid=99;$DTblockip='';$DTTaxrate=0;$DTtown={};
sub GetPath{return @_==1?"$DATA_DIR/$_[0].cgi":"$_[0]/$_[1].cgi"}
sub put{my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h}$s;close $h or die $!}
sub get{my($p)=@_;open my $h,'<:encoding(UTF-8)',$p or die $!;local $/;return <$h>}
sub WriteErrorLog{die 'unexpected error'} sub l{return $_[0]} sub OutError{die $_[0]}
my $read=get('inc-func.cgi');my $detail=get('core-detail.cgi');
my($names)=$read=~/\@DTindexnamelist=\s*qw\s*\(([^)]*)\)/s;my($state)=$read=~/\@STATEnamelist=\s*qw\s*\(([^)]*)\)/s;
@DTindexnamelist=split /\s+/,$names=~s/^\s+|\s+$//gr;@STATEnamelist=split /\s+/,$state=~s/^\s+|\s+$//gr;
die 'schema drift' unless @DTindexnamelist==32&&@STATEnamelist==11;
my($point)=$read=~/(sub GetDTPoint\n\{.*?)(?=sub CheckUserPass)/s;
my($sort)=$detail=~/(sub SortDT\n\{.*?)(?=sub GetRankMessage)/s;
die 'source block missing' unless $point&&$sort;
my $auto=substr($read,index($read,'package AutoVar;'));
# Do not name this lexical $a or $b: string eval would capture it
# and shadow Perl sort's package comparator variables in frozen SortDT.
for my $sourceBlock($point,$sort,$auto){eval "package main;no strict;no warnings;\n$sourceBlock\n1;" or die $@}
require './write.cgi';require './lock.cgi';
my (@before,@sortInput,@sortOutput);
# Observe exact raw source inputs and the frozen source point function, before
# and after calling SortDT. No mutation or replacement sorting.
sub sortObservation {my($s)=@_;return +{map{$_=>defined($s->{$_})?"$s->{$_}":undef} qw(id status rank rankingcount profitstock saletoday taxtoday paytoday rankingyesterday point)}}
my $original=\&SortDT;
{no warnings 'redefine';*SortDT=sub{@sortInput=map{my $s=$_;+{%{sortObservation($s)},computedPoint=>0+GetDTPoint($s)}} @DT;$original->(@_);@sortOutput=map{sortObservation($_)} @DT;@before=map{my $s=$_;+{id=>0+$s->{id},name=>"$s->{name}",status=>0+$s->{status},point=>0+$s->{point},money=>defined($s->{money})?"$s->{money}":undef,foundation=>defined($s->{foundation})?"$s->{foundation}":undef}} @DT;};}
$STATE={map{$_=>0}@STATEnamelist};@DTwholestore=(0)x79;
for my $in(@{$x->{rows}}){
 my %s=map{$_=>0}@DTindexnamelist;
 @s{keys %$in}=values %$in;
 $s{showcase}=[0];$s{price}=[100];$s{item}=[(0)x79];$s{itemyesterday}={};$s{itemtoday}={};$s{exp}={};$s{user}={};
 push @DT,\%s;
}
put(GetPath($BACKUP_DIR,'play'),'fresh');utime($NOW_TIME,$NOW_TIME,GetPath($BACKUP_DIR,'play')) or die $!;
put(GetPath('lasttime'),'clock');
DataWrite();
my @lines=split /\n/,get(GetPath($TEMP_DIR,'play'));
my @wire;
for(my $i=6;$i<@lines;$i+=2){my @v=split /,/,$lines[$i],-1;die 'row width' unless @v==32;my %v;@v{@DTindexnamelist}=@v;push @wire,{id=>0+$v{id},money=>$v{money},foundation=>$v{foundation}}}
my @after=map{my $s=$_;+{id=>0+$s->{id},name=>"$s->{name}",status=>0+$s->{status},point=>0+$s->{point},money=>defined($s->{money})?"$s->{money}":undef,foundation=>defined($s->{foundation})?"$s->{foundation}":undef}} @DT;
print $json->encode({before=>\@before,after=>\@after,wire=>\@wire,sortInput=>\@sortInput,sortOutput=>\@sortOutput,idToIndex=>\%id2idx,nameToIndex=>\%name2idx});
`;
const oracle=x=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(x),encoding:'utf8'}));
const row=(id,money,foundation,extra={})=>({id,name:'shop-'+id,status:1,money,foundation,rank:100,rankingcount:0,profitstock:0,saletoday:0,taxtoday:0,paytoday:0,rankingyesterday:0,...extra});
const check=(rows,nowSeconds=1000000,maxMoney=1000000000)=>{
 const o=oracle({rows,nowSeconds,maxMoney}),snapshot=JSON.stringify(o.before);
 // B88: retain the original assertions and print only the controlled fixture's
 // source ordering inputs and outputs before assertions; no production data.
 console.log('B88 SORT OBSERVATION '+JSON.stringify({fixture:rows,sortInput:o.sortInput,sortOutput:o.sortOutput,before:o.before,after:o.after,wire:o.wire,idToIndex:o.idToIndex}));
 assert.equal(o.sortInput.length,rows.length);
 assert.deepEqual(o.sortInput.map(x=>Number(x.id)),rows.map(x=>x.id));
 assert.deepEqual(o.sortOutput.map(x=>Number(x.id)),o.before.map(x=>x.id));
 // The original Perl map expression must return hashrefs, not a flattened list.
 assert.equal(o.before.length,rows.filter(r=>r.status===1).length);
 for(const r of [...o.before,...o.after]){assert.equal(Object.getPrototypeOf(r),Object.prototype);assert.equal(typeof r.id,'number');assert.equal(typeof r.status,'number');assert.equal(typeof r.point,'number');}
 const p=projectDataWriteRows({review,sortedRows:o.before,nowSeconds,maxMoney});
 assert.equal(JSON.stringify(o.before),snapshot);
 assert.deepEqual(p.rows.map(({id,name,point,money,foundation})=>({id,name,status:1,point,money:String(money),foundation:String(foundation)})),o.after.map(s=>({...s,money:String(s.money),foundation:String(s.foundation)})));
 assert.deepEqual(p.rows.map(({id,money,foundation})=>({id,money:String(money),foundation:String(foundation)})),o.wire);
 assert.equal(p.committable,false);assert.equal(p.serializationComplete,false);return {o,p};
};
test('B86 original active ordered rows cap only above MAX_MONEY and initialize false foundation',()=>{
 const {o,p}=check([row(1,1000000001,0),row(2,1000000000,50,{rankingyesterday:1}),row(3,-23,'',{rank:200}),row(4,17,null),row(5,123,500,{status:0})]);
 assert.deepEqual(p.rows.map(x=>x.id),[2,3,1,4]);
 assert.deepEqual(p.rows.map(x=>[x.capped,x.initialized]),[[false,false],[false,true],[true,true],[false,true]]);
 assert.deepEqual(o.idToIndex,{'1':2,'2':0,'3':1,'4':3});assert.equal(o.nameToIndex['shop-5'],undefined);
 assert.equal(p.rows[1].money,'-23');assert.equal(p.rows[2].money,1000000000);
});
test('B86 real original stable tied order and zero active shops, no re-sort or closed-row mutation',()=>{
 const {p}=check([row(9,200,1),row(3,300,1),row(2,0,'0')]);
 assert.deepEqual(p.rows.map(x=>x.id),[9,3,2]);assert.equal(p.rows[2].foundation,1000000);
 assert.deepEqual(check([row(1,200,0,{status:0})]).p.rows,[]);
});
test('B86 source-observed row mutations honor explicit cap and clock instead of new authority',()=>{
 const {p}=check([row(1,'26','0'),row(2,'25','7'),row(3,-5,9)],7000,25);
 assert.deepEqual(p.rows.map(x=>[String(x.money),String(x.foundation)]),[['25','7000'],['25','7'],['-5','9']]);
 assert.equal(p.sortRecomputed,false);assert.equal(p.identityMapsRecomputed,false);
});
test('B86 source drift and invalid or absent observation fail closed',()=>{
 assert.throws(()=>reviewDataWriteRows({...sources,write:sources.write+' '}),/source drift/);
 const x={review,sortedRows:[{...row(1,1,1),point:100}],nowSeconds:1,maxMoney:1};
 for(const patch of [{review:{}},{maxMoney:undefined},{nowSeconds:-1},{sortedRows:[{...x.sortedRows[0],status:0}]},{sortedRows:[{...x.sortedRows[0],foundation:undefined}]},{sortedRows:[x.sortedRows[0],x.sortedRows[0]]},{sortedRows:[{...x.sortedRows[0],money:1.2}]}])assert.throws(()=>projectDataWriteRows({...x,...patch}),/DataWrite row mutation/);
});
