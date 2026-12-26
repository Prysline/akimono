/** Every street serves a finished picture, not a placeholder, at its own size. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createStreetPages} from '../src/street-page.mjs';
const made=createStreetPages(readFileSync(new URL('../local-ui/account-entry.html',import.meta.url)));
const size=({type,bytes})=>type==='image/gif'?[bytes.readUInt16LE(6),bytes.readUInt16LE(8)]:[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
for(const [rule,goods,types,jobs,sizes] of [['uron-street',83,6,7,{'item-no-':[32,32],'item-type':[16,16],'item-typesign':[32,16],'job/job':[32,48]}],
 ['watlas-street',88,9,5,{'item-no-':[32,32],'item-type':[32,32],'item-typesign':[64,32],'job/job':[48,64]}]])test(rule+' has all its pictures',()=>{
 const count={};
 for(const [route,file] of made.pictures){
  const name=route.split('/assets/streets/'+rule+'/')[1],kind=/^(item-no-|item-typesign|item-type|job\/job)/.exec(name??'')?.[1];if(!kind)continue;
  assert.match(file.type,/^image\/(png|gif)$/,name);assert.deepEqual(size(file),sizes[kind],name);count[kind]=(count[kind]??0)+1;
 }
 assert.deepEqual(count,{'item-no-':goods,'item-type':types,'item-typesign':types,'job/job':jobs});
 // Only a street with larger pictures asks the page for larger places.
 assert.equal(made.pageOf(rule).toString('utf8').includes('largeArt'),rule==='watlas-street');
});
