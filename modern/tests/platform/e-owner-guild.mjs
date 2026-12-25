/** Guilds over the real platform: founded in one street, joined from two,
 * with titles, money, a break, a war room, a settlement and restarts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';

// New shops start with a title and money: both take days of play to earn.
let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return text.replace('  return {','  const shop={').concat('\n  return {...shop,dignity:20,money:30000000};')})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('owners found, join, run and fight guilds',{timeout:600000},()=>{
 assert.equal(raised,1);
 return withStreet(async({advance,player,saves,restart,commonFile})=>{
  const one=player(1),two=player(2),far=player(2,'street-b'),bytes=()=>readFile(commonFile,'utf8'),files=async()=>JSON.parse(await bytes()).files;
  const last=async()=>(await saves()).at(-1),shop=async p=>(await last()).shops.find(s=>s.name===p.owner.ownerName);
  const view=async(p,name,arg)=>{const v=await p.pages.guild(name,arg);assert.equal(v.kind,'ok',name);return v};
  const submit=async(p,command,code)=>{
   const {revision}=(await p.game('commerce')).body,before=await bytes(),r=await p.pages.submitGuild({expectedRevision:revision,command});
   if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal(await bytes(),before);assert.equal((await p.game('commerce')).body.revision,revision)}
   else assert.equal(r.kind,'ok',command.kind+JSON.stringify(r));return r.details;
  };
  const fields={name:'紅之商會',shortname:'紅會',dealrate:'300',feerate:'30',member:'同伴',comment:'大家好',appeal:'互相<幫助>&合作',needed:'寫信給會長'};
  await one.open();await two.open();await far.open();await advance(301);assert.equal(await one.enter(),200);assert.equal(await two.enter(),200);assert.equal(await far.enter(),200);
  assert.deepEqual((await view(one,'list')).tables[0].rows,[]);assert.match((await view(one,'join')).messages.at(-1),/沒有任何商會/);assert.equal((await view(one,'found')).forms[0].kind,'found');
  // Founding: every refusal leaves both the street and the shared files alone.
  await submit(one,{kind:'found',emblem:3,code:'Aka',fields},'GUILD_CODE');await submit(one,{kind:'found',emblem:3,code:'aka',fields:{...fields,comment:''}},'GUILD_FIELDS');
  await submit(one,{kind:'found',emblem:3,code:'aka',fields:{...fields,dealrate:'9'}},'GUILD_RATE');await submit(one,{kind:'found',emblem:3,code:'aka',fields:{...fields,shortname:"a'b"}},'GUILD_CHARACTERS');
  await submit(one,{kind:'leave'},'GUILD_NONE');await submit(one,{kind:'found',emblem:3,code:'aka',fields});await submit(two,{kind:'found',emblem:3,code:'aka',fields},'GUILD_TAKEN');await submit(one,{kind:'found',emblem:3,code:'ki',fields},'GUILD_MEMBER');
  assert.equal((await shop(one)).guild,'aka');assert.deepEqual(Object.keys(await files()).filter(n=>/guild|gdgone/.test(n)),['guilds']);assert.match((await view(one,'list')).messages[0],/正在組建/);await submit(one,{kind:'fund',amount:1000},'GUILD_FORMING');
  await advance(301);assert.match((await view(one,'list')).title,/紅會 本部/);assert.deepEqual((await view(two,'list')).tables[0].rows[0].cells.slice(0,3),['No.1','紅會','￥0']);
  const facts=(await view(two,'detail','aka')).facts;assert.deepEqual(facts.map(f=>f.value).slice(0,4),['紅之商會','第一小店（street-a）','沒有','互相<幫助>&合作']);
  const [member]=(await view(two,'detail','aka')).tables[0].rows,seller=await shop(one);assert.deepEqual([member.member.shopId,member.member.icon,member.member.goods.map(g=>g.itemId)],[100,1,seller.showcase.slice(0,seller.showcasecount).filter(Boolean)]);
  assert.match(member.cells[0],new RegExp('^No\\.\\d.*\\n'+seller.point+'$'));assert.deepEqual([member.cells[1],member.cells[2],member.cells[3]],['第一店主','自由業','\n第一小店']);
  // The chosen emblem is public; one outside the built-in set is refused.
  const emblems=async p=>{const v=await p.pages.guildEmblems();assert.equal(v.kind,'ok');return v.emblems};
  assert.deepEqual(await emblems(two),[{name:'紅會',emblem:3}]);assert.deepEqual(await emblems(far),[{name:'紅會',emblem:3}]);
  for(const emblem of [0,13,'3',undefined])assert.equal((await one.game('guild/command',{expectedRevision:(await one.game('commerce')).body.revision,command:{kind:'edit',emblem,fields:{...fields,url:''},officers:{}}})).status,400);
  // Invitations reach another street and are used up.
  await submit(two,{kind:'join',code:'aka'},'GUILD_UNINVITED');await submit(two,{kind:'grant',street:'street_a',shopId:101},'GUILD_NONE');
  await submit(one,{kind:'grant',street:'street_a',shopId:101});await submit(one,{kind:'grant',street:'street_a',shopId:101},'GUILD_INVITED');await submit(one,{kind:'grant',street:'street_b',shopId:100});await submit(one,{kind:'grant',street:'street_b',shopId:109},'GUILD_GONE');
  assert.equal((await view(one,'permit')).tables[0].rows.length,2);await submit(two,{kind:'join',code:'aka'});await submit(far,{kind:'join',code:'aka'});assert.equal((await files()).guildentry.bytes,'');
  assert.equal((await saves('street-b')).at(-1).shops[0].guild,'aka');await submit(two,{kind:'edit',emblem:5,fields:{...fields,url:''},officers:{}},'GUILD_STAFF');await submit(two,{kind:'title',targetId:100,title:'x'},'GUILD_STAFF');
  // Titles, officers and money.
  await submit(one,{kind:'force'},'GUILD_TITLE');await submit(one,{kind:'title',targetId:100,title:'a:b'},'GUILD_CHARACTERS');await submit(one,{kind:'title',targetId:101,title:'軍師大人'});assert.deepEqual((await shop(two)).user,{_so_e:'軍師大人'});await submit(one,{kind:'title',targetId:100,title:'會長'});
  await submit(one,{kind:'edit',emblem:5,fields:{...fields,url:'https://example.com/',feerate:'50'},officers:{street_a:101}});assert.deepEqual(await emblems(one),[{name:'紅會',emblem:5}]);assert.equal((await view(one,'office')).forms[0].fields.find(f=>f.name==='emblem').value,'5');assert.equal((await view(two,'staff')).forms.length,2);await submit(two,{kind:'fire',targetId:100},'GUILD_LEADER');
  await submit(one,{kind:'leave'},'GUILD_LEADER');await submit(one,{kind:'fund',amount:1e9},'GUILD_FUNDS');
  const rich=(await shop(one)).money;assert.equal((await submit(one,{kind:'fund',amount:8000000})).count,8000000);assert.equal((await shop(one)).money,rich-8000000);
  assert.equal((await submit(two,{kind:'force'})).count,2000000);
  // Members are paid for what they throw away.
  let market=(await one.game('commerce')).body;const good=market.marketOffers.find(o=>o.canBuy&&o.price>0&&!/師傅|工|夫|便利屋|小弟/.test(o.itemName??o.name));assert.ok(good,JSON.stringify(market.marketOffers[0]));
  const bought=await one.pages.buy({expectedRevision:market.revision,itemId:good.itemId,requestedCount:1,marketShelf:good.shelf,expectedPrice:good.price});assert.equal(bought.kind,'ok',JSON.stringify(bought));
  const cash=(await shop(one)).money,fund=async()=>Number(/^aka\t.*?money\t(-?\d+)/m.exec((await last()).period.disk.live['guildbal.cgi'].bytes)[1]),had=await fund();
  const thrown=await one.pages.discard({expectedRevision:(await one.game('commerce')).body.revision,itemId:good.itemId,count:1});assert.equal(thrown.kind,'ok');
  const paid=thrown.details.guildSubsidy;assert.equal(paid,Math.trunc(good.basePrice*300/1000));assert.equal((await shop(one)).money,cash+paid);assert.equal(await fund(),had-paid);
  for(const p of [one,two])for(const [name,arg] of [['list'],['detail','aka'],['info'],['room'],['leave']])await view(p,name,arg);
  // One war room for both streets, closed to everybody else.
  await submit(far,{kind:'post',message:'  '},'GUILD_EMPTY');await submit(far,{kind:'post',message:'集合<了>'});await submit(far,{kind:'post',message:'集合<了>'},'GUILD_REPEAT');
  const post=(await view(one,'room')).posts[0];assert.deepEqual([post.message,post.shopName,post.street],['集合<了>','第二小店','street-b']);
  // The other shop leaves, founds its own guild and is broken into.
  await submit(one,{kind:'fire',targetId:101});assert.deepEqual([(await shop(two)).guild,(await shop(two)).user],['',{}]);assert.match((await view(two,'room')).messages[0],/沒有加入/);
  await submit(two,{kind:'found',emblem:3,code:'ao',fields:{...fields,name:'青之商會',shortname:'青會'}});await advance(301);await submit(two,{kind:'fund',amount:20000000});await submit(one,{kind:'break',target:'aka'},'GUILD_TARGET');
  const broke=await submit(one,{kind:'break',target:'ao'});assert.ok(broke.count>0&&broke.income>1000);assert.match((await view(two,'list')).tables[0].rows.map(r=>r.cells.join()).join('\n'),/青會/);
  // Settlements collect the fees; ordinary work and pages go on for members.
  await restart();for(const p of [one,two,far])assert.equal(await p.enter(),200);
  for(let i=0;i<5;i++)await advance(9*3600);for(const p of [one,two,far])assert.equal(await p.enter(),200);
  const ledger=(await last()).period.disk.live['guildbal.cgi'].bytes;assert.match(ledger,/^ao\t.*money\t\d+/m);assert.match((await last()).period.disk.live['guild.cgi'].bytes,/'aka'=>\['紅會',300,50,\]/);
  // Lists and rankings name the guilds; the hall tells this period's fee.
  assert.match((await view(one,'list')).messages.at(-1),/本期會費.*銷售額的 5%/);
  for(const guest of [false,true]){
   // A signed-in browser is refused as a visitor, so the visitor signs out first.
   if(guest)await one.visit();
   const lists=await one.pages.streetLists({guest,filters:{ds:101}}),ranking=await one.pages.newsRanking({guest});assert.equal(lists.kind,'ok');assert.equal(ranking.kind,'ok');
   assert.equal(lists.groups[0]?.guildName,'青會',JSON.stringify(lists.groups));assert.deepEqual(ranking.ranking.rows.map(r=>r.guild?.name).sort(),['紅會','青會'].sort());
   for(const kind of ['dignity','top'])assert.equal((await one.pages.newsRanking({guest,kind})).kind,'ok',kind);
  }
  await one.enter();
  // A titled member sweeps, renames and starts over; the guild is left behind.
  for(const [name,body] of [['sweep',{requestedHours:1}],['profile',{mode:'comment',value:'商會會員'}],['profile',{mode:'restart',value:'restart'}]]){const {revision}=(await one.game('commerce')).body,r=await one.pages[name]({expectedRevision:revision,...body});assert.equal(r.kind,'ok',name+JSON.stringify(r))}
  assert.deepEqual([(await shop(one)).guild,(await shop(one)).user],['',{}]);
  for(const name of ['palace','army','requestBoard','commerce'])assert.equal((await one.pages[name]()).kind,'ok',name);
  for(const body of [{},{expectedRevision:1},{expectedRevision:1,command:{kind:'x'}},{expectedRevision:1,command:{kind:'leave'},shopId:100}])assert.equal((await one.game('guild/command',body)).status,400);
  assert.equal((await one.game('guild/detail/0')).status,400);assert.equal((await one.game('guild/list/x')).status,400);
  await far.visit();assert.equal((await far.game('guild/list/0')).status,401);assert.equal((await far.game('guild/command',{expectedRevision:(await saves('street-b')).at(-1).revision,command:{kind:'leave'}})).status,401);
  // A guild member closes the own shop: the guild and the street go on.
  assert.equal(await two.enter(),200);assert.notEqual((await shop(two)).guild,'');
  const bye=await two.pages.profile({expectedRevision:(await two.game('commerce')).body.revision,mode:'close',value:'closeshop'});assert.equal(bye.kind,'ok',JSON.stringify(bye));
  assert.equal(await shop(two),undefined);await restart();
  for(let i=0;i<5;i++)await advance(9*3600);
  assert.equal(await one.enter(),200);assert.equal(await far.enter(),200);
  for(const p of [one,far])for(const name of ['commerce','streetLists','newsRanking'])assert.equal((await p.pages[name]()).kind,'ok',name);
  assert.equal((await one.game('guild/list/0')).status,200);
 },{streets:['street-a','street-b']});
});
