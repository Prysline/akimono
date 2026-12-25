// Settlement lines that owners read use the frozen zh_TW wording.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {localizeSettlementMessage as words} from '../src/original-r4-period-log-disk.mjs';

test('settlement announcements follow the original language file',async()=>{
 const po=await readFile(new URL('./original-perl/pinned-core-zh_TW.po',import.meta.url),'utf8');
 const say=id=>{const i=po.indexOf('msgid "'+id+'"');assert.ok(i>=0,id);return po.slice(i).match(/msgstr "(.*)"/)[1]};
 const winner='「今期の優勝店は%1さんでした。%2おめでとうございます」',shop='$&さんでした。';
 for(const count of ['初優勝','12度目の優勝'])assert.equal(words(winner.replace('%1',()=>shop).replace('%2',count)),say(winner).replace('%1',()=>shop));
 const point='「点数は%1点',gap='で、2位との差は%1点',end='でした」';
 assert.equal(words(point.replace('%1',4852)+end),say(point).replace('%1',4852)+say(end));
 assert.equal(words(point.replace('%1',4852)+gap.replace('%1',7)+end),say(point).replace('%1',4852)+say(gap).replace('%1',7)+say(end));
 for(const id of ['街の護衛軍が少ないため，治安が悪化しています。','街資金が底をつき，街の護衛軍に給料を支払えないようです。'])assert.equal(words(id),say(id));
 assert.equal(words('本次優勝第一小店收到禮物卷'),'本次優勝第一小店收到禮物卷');
});
