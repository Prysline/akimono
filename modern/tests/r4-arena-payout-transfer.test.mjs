/** Arena money reaches a street world exactly once, wherever the server stops. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaPayoutTransfer as open,readArenaPayments} from '../src/r4-arena-payout-transfer.mjs';
const LIVE='drapay-street_a',TAKEN='drtake-street_a';
/** Shared files that survive a stop; the server dies before write number stopAt. */
function shared(rows){
 const files=new Map([[LIVE,{bytes:rows,mtime:5}]]);let writes=0,stopAt=Infinity;
 return {files,stop(n){writes=0;stopAt=n},port:{streetCode:'street_a',
  read:n=>files.has(n)?{status:'present',...files.get(n)}:{status:'absent'},
  replace(changes){if(++writes>=stopAt)throw new Error('stopped');for(const [n,f] of Object.entries(changes))f===null?files.delete(n):files.set(n,f)}}};
}
const rows='100\t-1000000\n101\t50\n100\t2500000\n149\t7\n';
test('each open shop gets its sum; a closed shop row is read and dropped',()=>{
 const s=shared(rows),got=[];
 const r=open({port:s.port}).settle({revision:3,shopIds:[101,100,102],commit(p){got.push(p);assert.equal(s.files.has(LIVE),false);assert.ok(s.files.has(TAKEN));return {ok:true}}});
 assert.deepEqual([r,got,s.files.size],[{ok:true},[[[101,50],[100,1500000]]],0]);
 open({port:s.port}).settle({revision:4,shopIds:[100],commit(p){assert.equal(p,null);return {ok:true}}});
 const only=shared('149\t7\n');open({port:only.port}).settle({revision:4,shopIds:[100],commit(p){assert.equal(p,null);return {ok:true}}});assert.equal(only.files.size,0);
});
test('a refused settlement keeps every row, also those added meanwhile',()=>{
 const s=shared(rows),t=open({port:s.port});
 assert.deepEqual(t.settle({revision:3,shopIds:[100],commit(){s.files.set(LIVE,{bytes:'101\t9\n',mtime:6});return {ok:false,code:'X'}}}),{ok:false,code:'X'});
 assert.equal(s.files.get(LIVE).bytes,rows+'101\t9\n');assert.equal(s.files.has(TAKEN),false);
});
test('a stop at any point neither loses nor repeats the money',()=>{
 for(const at of ['before-mark','before-commit','after-commit','before-clear']){
  const s=shared(rows),world={revision:3,money:0};
  s.stop(at==='before-mark'?1:at==='before-clear'?2:Infinity);
  const book=p=>{for(const [,n] of p??[])world.money+=n;world.revision++;return {ok:true}};
  const run=commit=>open({port:s.port}).settle({revision:world.revision,shopIds:[100,101],commit});
  assert.throws(()=>run(p=>{if(at==='before-commit')throw new Error('stopped');const r=book(p);if(at==='after-commit')throw new Error('stopped');return r}),/stopped/,at);
  s.stop(Infinity);open({port:s.port}).resolve(world.revision);assert.equal(s.files.has(TAKEN),false,at);
  // Starting twice changes nothing more; the next settlement books what is left.
  open({port:s.port}).resolve(world.revision);run(book);assert.equal(world.money,1500050,at);assert.equal(s.files.size,0,at);
 }
});
test('unreadable rows or marks stop the settlement before anything changes',()=>{
 for(const bad of ['100\t5','100\t1.5\n','x\t5\n','100\t-05\n','\n'])assert.throws(()=>readArenaPayments(bad),RangeError,bad);
 const s=shared('100\tx\n');assert.throws(()=>open({port:s.port}).settle({revision:1,shopIds:[100],commit:assert.fail}),RangeError);assert.equal(s.files.get(LIVE).bytes,'100\tx\n');
 const later=shared(rows);later.files.set(TAKEN,{bytes:JSON.stringify({revision:9,rows}),mtime:5});assert.throws(()=>open({port:later.port}).resolve(3),RangeError);assert.equal(later.files.size,2);
});
