import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewDragonWriteDispatchSources,projectDragonWriteDispatch} from '../src/original-r4-dragon-dispatch.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-slime-s.cgi'),dragon:read('pinned-inc-dragon.cgi')},review=reviewDragonWriteDispatchSources(sources);
const perl=String.raw`use utf8;use JSON::PP;
my $in=decode_json(do{local $/;<STDIN>});
$Q{mode}=$in->{mode};
my @trace;sub CoLock{push @trace,'common-lock'}sub CoUnLock{push @trace,'common-unlock'}
sub DataRead{push @trace,'street-read'}
sub CheckUserPass{die 'unexpected guest parameter' if @_;push @trace,'player-auth';die 'fixture auth refusal' if $in->{deny}}
sub RequireFile{my($n)=@_;$n=~s/\.cgi$//;push @trace,$n;}
sub OutSkin{push @trace,'render'}
my $ok=eval{require './pinned-slime-s.cgi';1};
die $@ if !$ok&&!$in->{deny};
print encode_json({trace=>\@trace,noItem=>$NOITEM?JSON::PP::true:JSON::PP::false,noMenu=>$NOMENU?JSON::PP::true:JSON::PP::false});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
test('actual slime-s wrapper dispatches each frozen normal handler after player auth',()=>{
 for(const mode of ['dredit','jkedit','predit','rcedit','stedit']){
  const got=projectDragonWriteDispatch({review,mode}),want=oracle({mode});
  for(const k of ['trace','noItem','noMenu'])assert.deepEqual(got[k],want[k]);
  assert.equal(got.handler,'inc-dras-'+mode+'.cgi');assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);
 }
 assert.deepEqual(oracle({mode:'dredit',deny:true}).trace,['common-lock','street-read','player-auth']);
 assert.throws(()=>projectDragonWriteDispatch({review,mode:'unknown'}),/normal player/);
 assert.throws(()=>reviewDragonWriteDispatchSources({...sources,wrapper:sources.wrapper+' '}),/source drift/);
});
