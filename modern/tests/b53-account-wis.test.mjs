import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewAccountWis,describeAccountWisForm,materializeAccountWisSend,materializeAccountWisMenuRead} from '../src/b-account-wis.mjs';
const dir=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,dir),'utf8');
const sources={wis:read('pinned-wis.cgi'),menu:read('../../../custom/inc-menu.cgi'),query:read('inc-func.cgi')};
const review=reviewAccountWis(sources);
const world={schema:'akimono.memory-world.v2',worldId:'w',streetId:'standard-street',revision:7,nowSeconds:1000,
 shops:[{id:102,status:1,name:'甲',shopname:'甲店'},{id:104,status:0,name:'closed',shopname:'closed'},
 {id:100,status:1,name:'乙',shopname:'乙店'},{id:101,status:1,name:'丙',shopname:'丙店'}]};
const actor={worldId:world.worldId,streetId:world.streetId,revision:7,shopId:102,ownerName:'甲'};
const base={review,world,actor,observedAtSeconds:1050};
const mailbox=(shopId,file)=>({worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds:1050,shopId,subdataName:shopId+'-wis.cgi',file});
const body=(message='hi',recipientId=100)=>({expectedRevision:7,command:{kind:'send-wis',recipientId,message}});
const send=(message,recipientId=100,file={status:'absent'})=>materializeAccountWisSend({...base,body:body(message,recipientId),mailbox:mailbox(recipientId,file)});
const readMenu=file=>materializeAccountWisMenuRead({...base,mailbox:mailbox(102,file)});
test('B53 exact WIS source form uses current stable actor, source DT order, self and no hidden credentials',()=>{
 const got=describeAccountWisForm(base);
 assert.deepEqual(got.form.recipientOptions,[{value:-1,label:'－－相手選択－－'},{value:102,label:'甲店'},{value:100,label:'乙店'},{value:101,label:'丙店'}]);
 assert.equal(got.form.maxMessageCharacters,72);assert.equal(got.form.messageSize,60);assert.equal(got.submissionAvailable,false);
 assert.throws(()=>reviewAccountWis({...sources,query:sources.query+' '}),/source drift/);
 for(const patch of [{review:{}},{actor:{...actor,ownerName:'乙'}},{actor:{...actor,shopId:104}},{actor:{...actor,revision:6}},
   {world:{...world,shops:[...world.shops,{...world.shops[0],status:0}]}},{observedAtSeconds:999}])
   assert.throws(()=>describeAccountWisForm({...base,...patch}));
});
test('B53 WIS send targets one current scoped subdata file, overwrites unread, suppresses sender menu and never changes play',()=>{
 const file={status:'present',bytes:'prior',mtime:1030};const input={...base,body:body('甲 <乙> & 丙'),mailbox:mailbox(100,file)};
 const before=JSON.stringify(input),r=materializeAccountWisSend(input);
 assert.deepEqual(r.expectedMailbox,input.mailbox);
 assert.deepEqual(r.subdataWrite,{subdataName:'100-wis.cgi',bytes:'<SPAN>甲</SPAN> > <b>甲 &lt;乙&gt; &amp; 丙</b>',overwrite:true});
 assert.equal(r.subdataDelete,null);assert.equal(r.dataWrite,false);assert.deepEqual(r.logCalls,[]);
 assert.equal(r.suppressMenu,true);assert.equal(r.committable,false);assert.equal(r.scope.shopId,102);
 assert.deepEqual(r.responseAfterPublication,{ok:true,code:'WIS_SENT',shopId:102,recipientId:100,sourceMessage:'wis送信しました。'});
 assert.equal(JSON.stringify(input),before);
 assert.equal(send('self',102).subdataWrite.subdataName,'102-wis.cgi');
 assert.equal(send('new',101).expectedMailbox.file.status,'absent');
});
test('B53 wrong recipient, stale revision, forged fields, unknown file and future mtime do not produce effects',()=>{
 const i={...base,body:body(),mailbox:mailbox(100,{status:'absent'})};
 for(const patch of [{body:body('hi',104)},{body:body('hi',999)},{body:body('hi',-1)},{body:{...i.body,expectedRevision:6}},
  {body:{...i.body,shopId:102}},{body:{...i.body,command:{...i.body.command,bytes:'x'}}},{mailbox:mailbox(101,{status:'absent'})},
  {mailbox:{...i.mailbox,revision:6}},{mailbox:{...i.mailbox,worldId:'other'}},{mailbox:{...i.mailbox,subdataName:'102-wis.cgi'}},
  {mailbox:mailbox(100,{status:'present',bytes:'x',mtime:1051})}])
  assert.throws(()=>materializeAccountWisSend({...i,...patch}));
 for(const file of [undefined,mailbox(100,{status:'unknown'})])assert.deepEqual(materializeAccountWisSend({...i,mailbox:file}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 for(const message of ['', '0','甲'.repeat(73),'\x00\n'])assert.throws(()=>send(message),/72/);
 assert.equal(send('甲'.repeat(72)).subdataWrite.bytes,'<SPAN>甲</SPAN> > <b>'+'甲'.repeat(72)+'</b>');
});
test('B53 WIS menu read consumes present empty or populated own file only after publication, text never HTML',()=>{
 const r=readMenu({status:'present',bytes:'<SPAN>乙</SPAN> > <b>&amp;lt; &lt;script&gt; &amp;</b>',mtime:1030});
 assert.deepEqual(r.subdataDelete,{subdataName:'102-wis.cgi'});assert.equal(r.subdataWrite,null);
 assert.equal(r.dataWrite,false);assert.equal(r.committable,false);
 assert.deepEqual(r.responseAfterPublication.display,{kind:'wis',sender:'乙',text:'&lt; <script> &'});
 const e=readMenu({status:'present',bytes:'',mtime:1030});
 assert.deepEqual(e.responseAfterPublication.display,{kind:'source-text',text:''});
 assert.equal(e.responseAfterPublication.mailboxPresent,true);assert.equal(e.subdataDelete.subdataName,'102-wis.cgi');
 const a=readMenu({status:'absent'});assert.equal(a.responseAfterPublication.mailboxPresent,false);
 assert.equal(a.responseAfterPublication.display,null);assert.equal(a.subdataDelete,null);
 assert.deepEqual(readMenu({status:'unknown'}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 assert.throws(()=>materializeAccountWisMenuRead({...base,mailbox:mailbox(100,{status:'absent'})}));
 const old=readMenu({status:'present',bytes:'<script>x</script>',mtime:1000});
 assert.deepEqual(old.responseAfterPublication.display,{kind:'source-text',text:'<script>x</script>'});
});
test('B53 actual original GetQuery then WisWrite: escaped text and source character limit, self and overwrite',()=>{
 const perl=String.raw`use utf8;use JSON::PP;use Encode qw(decode_utf8);use File::Temp qw(tempdir);
my $in=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our(@DT,$DT,%id2idx,%Q,$SUBDATA_DIR,$disp,$NOMENU);
open my $source,'<:encoding(UTF-8)','inc-func.cgi' or die $!;my $s=do{local $/;<$source>};close $source;
my ($query)=$s=~/(^sub GetQuery\n\{[\s\S]*?^\})/m;die 'missing GetQuery' unless $query;
eval "$query\n1;" or die $@;
$ENV{REQUEST_METHOD}='GET';$ENV{QUERY_STRING}=$in->{query};$ENV{CONTENT_TYPE}='';
GetQuery();
$SUBDATA_DIR=tempdir(CLEANUP=>1);$DT={id=>102,name=>'甲'};@DT=map{{id=>$_}}(102,100,101);%id2idx=map{($DT[$_]{id}=>$_)}0..$#DT;
sub l{$_[0]}sub GetTagImgKao{''}sub GetPath{"$_[0]/$_[1].cgi"}sub OpenAndCheck{open(OUT,'>:encoding(UTF-8)',$_[0]) or die $!}
sub DataRead{}sub CheckUserPass{}sub OutSkin{}sub OutError{die 'SOURCE_REFUSAL'}
my $path=GetPath($SUBDATA_DIR,$Q{to}.'-wis');open my $f,'>:encoding(UTF-8)',$path or die $!;print {$f}'prior';close $f;
my $ok=do './pinned-wis.cgi';
if(!$ok){die "$@ $!" unless $@=~/SOURCE_REFUSAL/;print JSON::PP->new->utf8->encode({ok=>JSON::PP::false});exit;}
open my $m,'<:encoding(UTF-8)',$path or die $!;my $bytes=do{local $/;<$m>};close $m;
print JSON::PP->new->utf8->encode({ok=>JSON::PP::true,bytes=>$bytes,noMenu=>0+$NOMENU});
`;
 for(const [message,to] of [['甲?+ &<>"\x01\',😀',100],['甲'.repeat(72),102],['0',100],['甲'.repeat(73),100]]){
  const query='form=plus&to='+to+'&msg='+encodeURIComponent(message);
  const want=JSON.parse(execFileSync('perl',['-e',perl],{cwd:dir,input:JSON.stringify({query}),encoding:'utf8'}));
  if(want.ok){const r=send(message,to);assert.equal(r.subdataWrite.bytes,want.bytes);assert.equal(r.suppressMenu,want.noMenu===1);}
  else assert.throws(()=>send(message,to));
 }
});
