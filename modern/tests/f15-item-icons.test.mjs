import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [app,css]=await Promise.all(['app.js','style.css'].map(name=>readFile(new URL('../local-ui/'+name,import.meta.url),'utf8')));
const start=app.indexOf('function mountSourceRaster('),end=app.indexOf('function initSourceArtwork(',start);
function node(){
  const events={};
  return {children:[],hidden:false,append(v){this.children.push(v);v.parent=this;},
    prepend(v){this.children=this.children.filter(x=>x!==v);this.children.unshift(v);v.parent=this;},
    addEventListener(k,fn){events[k]=fn;},fire(k){events[k]?.();},
    remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}};
}
const prependSourceItemIcon=new Function('document',app.slice(start,end)+';return prependSourceItemIcon;')({createElement:node});
test('source 1..79 item icon keeps names, inserts before text, handles missing raster',()=>{
  for(let id=1;id<=79;id++){
    const parent=node();const name={text:'item '+id};parent.append(name);
    const img=prependSourceItemIcon(parent,id);
    assert.equal(img.src,'/assets/image/item-no-'+id+'.png');
    assert.equal(img.alt,'');assert.equal(img.hidden,true);
    assert.equal(parent.children[0],img);assert.equal(parent.children[1],name);
    img.fire('load');assert.equal(img.hidden,false);
    img.fire('error');assert.equal(parent.children.length,1);assert.equal(parent.children[0],name);
  }
  const parent=node();
  for(const id of [0,80,-1,1.5,'1',null,undefined,NaN])assert.equal(prependSourceItemIcon(parent,id),null);
  assert.equal(parent.children.length,0);
});
test('source icons are mounted in actual stock, market, showcase and item detail, without changing actions',()=>{
  for(const pattern of [
    /if\(item\)prependSourceItemIcon\(\$\('item-detail-name'\),item\.itemId\)/,
    /const product=cell\(offer\.name\);\s*prependSourceItemIcon\(product,offer\.itemId\)/,
    /if\(info\)prependSourceItemIcon\(link,itemId\)/,
    /link\.dataset\.openItem=String\(item\.itemId\);\s*link\.textContent=item\.name;\s*prependSourceItemIcon\(link,item\.itemId\)/
  ])assert.match(app,pattern);
  assert.match(css,/\.source-item-icon\{display:inline-block;width:32px;height:32px/);
  assert.match(app,/marketShelf:offer\.shelf,expectedPrice:offer\.price/);
  assert.match(app,/link\.dataset\.shelfAction='detail'/);
  assert.match(css,/\.shop-c-item-image\{display:block;width:16px;height:16px/);
});
