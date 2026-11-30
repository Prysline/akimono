import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [app,html,css]=await Promise.all(['app.js','index.html','style.css'].map(name=>readFile(new URL('../local-ui/'+name,import.meta.url),'utf8')));
const start=app.indexOf('function mountSourceRaster('),end=app.indexOf('function sourceShelfItemTarget(',start);
const nodes=new Map();
function node(){
  const events={};
  return {children:[],hidden:false,classList:{values:[],add(v){this.values.push(v);}},
    append(v){this.children.push(v);},addEventListener(k,fn){events[k]=fn;},fire(k){events[k]?.();},remove(){this.removed=true;}};
}
const $=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
const {initSourceSceneFixtures,mountSourceRaster}=new Function('document','$',app.slice(start,end)+';return {initSourceSceneFixtures,mountSourceRaster};')({createElement:node},$);
test('C fixed fixture art matches three supplied scene states; unavailable links stay disabled',()=>{
  initSourceSceneFixtures();
  const paths={'shop-c-clerk':'characters/c-s0.png','shop-c-mail':'props/mailbox.png','shop-c-news':'props/newspaper.png','shop-c-dwarf':'characters/c-s11.png'};
  for(const [id,path] of Object.entries(paths)){
    const n=$(id),img=n.children[0];
    assert.equal(img.src,'/assets/preview-assets/shop-c/'+path);
    assert.equal(img.hidden,true);img.fire('load');assert.equal(img.hidden,false);
    if(id!=='shop-c-clerk'){
      assert.ok(n.classList.values.includes('has-source-fixture'));
      assert.match(html,new RegExp('<button id="'+id+'"[^>]*disabled'));
    }
  }
  for(const path of ['characters/c-s6.png','props/unknown.png'])assert.equal(mountSourceRaster($('none'),'preview-assets/shop-c/'+path),null);
});
test('scene source geometry and exact stock/sweep/dwarf hotspots; fixed art is not a transaction',()=>{
  const scene=html.match(/<section id="shop-c-view"[\s\S]*?<\/section>/)[0];
  assert.deepEqual([...scene.matchAll(/data-go-tab="([^"]+)"/g)].map(m=>m[1]),['dwarf','stock','sweep']);
  assert.match(scene,/id="shop-c-dwarf"[^>]*data-go-tab="dwarf"[^>]*disabled/);
  assert.match(scene,/id="shop-c-bags"[^>]*data-go-tab="sweep"[^>]*hidden disabled/);
  assert.match(scene,/data-go-tab="stock" aria-label="倉庫"/);
  for(const rule of [/left:133px;top:54px/,/left:247px;right:auto;top:18px;width:47px;height:52px/,/left:309px;bottom:1px/,/left:52px;top:35px/,/left:211px;top:35px/,/left:74px;top:89px;width:156px/])assert.match(css,rule);
  assert.match(css,/\.shop-c-scroll\{overflow-x:auto/);
  assert.doesNotMatch(app.slice(app.indexOf('function initSourceSceneFixtures('),end),/fetch\(|call\(|snapshot|Math\.random/);
});
