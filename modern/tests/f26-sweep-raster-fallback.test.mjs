import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const start=app.indexOf('function renderSceneProps(s){');
const end=app.indexOf('\nfunction renderShopScene',start);
assert.ok(start>=0&&end>start);
function render(bags,ready,loaded){
  const make=()=>({children:[],textContent:'',hidden:false,replaceChildren(){this.children=[];},append(v){this.children.push(v);}});
  const nodes=Object.fromEntries(['shop-c-gold','shop-c-bags','shop-garbage','balance-garbage'].map(k=>[k,make()]));
  const run=new Function('$','document','sourceSceneProps','sweepView','mountSourceRaster','text','number',app.slice(start,end)+';return renderSceneProps;');
  const fn=run(k=>nodes[k],{createElement:make},()=>({gold:0,bags}),()=>ready?{}:null,
    (parent,path,options)=>{parent.append({path});if(loaded)options.onLoad?.();},
    (id,value)=>{nodes[id].textContent=value;},String);
  fn({});
  return nodes['shop-c-bags'];
}
test('F26: bag hotspot keeps visible text if raster has not loaded',()=>{
  for(const ready of [false,true]){
    const n=render(3,ready,false);
    assert.equal(n.hidden,false);
    assert.equal(n.disabled,!ready);
    assert.equal(n.children.length,4);
    assert.equal(n.children.at(-1).textContent,'打掃');
    assert.equal(n.children.at(-1).hidden,false);
  }
});
test('F26: successful raster load hides only fallback and no bags means no hotspot',()=>{
  const n=render(6,true,true);
  assert.equal(n.children.length,7);
  assert.equal(n.children.at(-1).hidden,true);
  const empty=render(0,true,false);
  assert.equal(empty.hidden,true);
  assert.equal(empty.children.length,0);
});
