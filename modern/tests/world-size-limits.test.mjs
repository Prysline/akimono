import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_SOURCE_FILE_BYTES,MAX_SOURCE_DISK_BYTES,MAX_WORLD_BYTES,MAX_HISTORY_BYTES,MAX_SAVE_BYTES} from '../src/world-size-limits.mjs';
import {withinIndependentDiskCapacity} from '../src/original-r4-independent-world-disk.mjs';

// Reaching any of these stops the time of a street for good.
test('five generations of the logs of fifty busy shops fit into one save',()=>{
 const actions=50*40,row='1798668950\t0\t149\t'+'店'.repeat(40)+'\n',log=row.repeat(actions),play='1'.repeat(60000);
 assert.ok(Buffer.byteLength(log)<=MAX_SOURCE_FILE_BYTES);
 const files=()=>({'log0.cgi':{bytes:log,mtime:1},'log1.cgi':{bytes:log,mtime:1},'log2.cgi':{bytes:log,mtime:1},'play.cgi':{bytes:play,mtime:1}});
 const disk={live:files(),backup:files(),generations:[files(),files(),files()]};
 assert.equal(withinIndependentDiskCapacity(disk),true);
 // The world holds the files; its history and the save quote it once more each.
 const world=JSON.stringify({period:{disk}});assert.ok(Buffer.byteLength(world)<=MAX_WORLD_BYTES);
 const history=JSON.stringify({anchor:world});assert.ok(Buffer.byteLength(history)<=MAX_HISTORY_BYTES);
 assert.ok(Buffer.byteLength(JSON.stringify({world,careerProof:history}))<=MAX_SAVE_BYTES);
});
test('a damaged save is still refused before it fills the memory',()=>{
 assert.equal(withinIndependentDiskCapacity({live:{'log0.cgi':{bytes:'x'.repeat(MAX_SOURCE_DISK_BYTES),mtime:1}}}),false);
});
