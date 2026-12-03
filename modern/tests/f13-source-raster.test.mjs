import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const app=await readFile(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../local-ui/index.html',import.meta.url),'utf8');
const start=app.indexOf('function mountSourceRaster('),end=app.indexOf('function sourceShelfItemTarget(',start);
assert.ok(start>=0&&end>start);
function harness(){
  const nodes=new Map();
  function node(){
    const listeners={};
    return {children:[],hidden:false,append(v){this.children.push(v);},
      addEventListener(type,fn){listeners[type]=fn;},
      fire(type){listeners[type]?.();},remove(){this.removed=true;}};
  }
  const $=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
  const functions=new Function('document','$',app.slice(start,end)+';return {mountSourceRaster,initSourceArtwork};')({createElement:node},$);
  return {...functions,$};
}
test('approved image paths only; no external or arbitrary local URL',()=>{
  const {mountSourceRaster,$}=harness(),parent=$('parent');
  for(const path of ['../secret','https://example.org/a.png','image/item-no-80.png','image/item-no-0.png','image/item-no-01.png','logo.gif?x=1'])assert.equal(mountSourceRaster(parent,path),null);
  for(const id of [1,79]){
    const img=mountSourceRaster(parent,'image/item-no-'+id+'.png');
    assert.equal(img.src,'/assets/image/item-no-'+id+'.png');
    assert.equal(img.hidden,true);img.fire('load');assert.equal(img.hidden,false);
  }
  const missing=mountSourceRaster(parent,'logo.gif');missing.fire('error');assert.equal(missing.removed,true);
});
test('logo fallback and scene status change only after actual image load',()=>{
  const {initSourceArtwork,$}=harness();initSourceArtwork();
  const logo=$('street-home-art').children[0],layers=$('shop-c-frame').children;
  assert.equal($('street-home-logo-fallback').hidden,false);
  logo.fire('load');assert.equal($('street-home-logo-fallback').hidden,true);
  assert.equal(layers.length,2);layers[0].fire('load');assert.equal($('shop-c-image-status').hidden,false);
  layers[1].fire('load');assert.equal($('shop-c-image-status').hidden,true);
  for(const id of ['street-home-art','street-home-logo-fallback','shop-c-frame','shop-c-image-status'])assert.ok(html.includes('id="'+id+'"'));
  assert.match(app,/mountSourceRaster\(node,item\.assetPath/);
  assert.match(app,/initSourceArtwork\(\);/);
});
