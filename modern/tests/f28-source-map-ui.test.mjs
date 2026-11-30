import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../local-ui/index.html',import.meta.url),'utf8');
const manifest=JSON.parse(readFileSync(new URL('../local-ui/assets/manifest.json',import.meta.url),'utf8'));
const logic=app.slice(app.indexOf('function sourceMapAsset('),app.indexOf('function syncSourceMaps('));
const {sourceMapModel,renderSourceMap,sourceBoardTime}=new Function('document',logic+';return {sourceMapModel,renderSourceMap,sourceBoardTime};')({createElement:tag=>node(tag)});
function node(tag){
 return {tag,children:[],style:{},dataset:{},append(...n){this.children.push(...n)},replaceChildren(){this.children=[]},
 setAttribute(k,v){this[k]=v},addEventListener(k,fn){this[k]=fn}};
}
const town=()=>({committable:false,slots:[
 ['競技場',['mapsignslime.png','house1b.png'],'slime'],[null,['tree1.png'],null],
 ['依頼所',['mapsignrequest.png','mapshop.png'],'req'],['市場',['mapsignmarket.png','mapshop.png'],'shop-m'],
 [null,['tree1.png'],null],['ギルド',['mapsignguild.png','house1b.png'],'gd'],[null,['tree1.png'],null],
 ['兵士駐屯所',['mapsignarmy.png','house1b.png'],null],['図書館',['house1c.png'],'action.cgi?key=library'],
 ['掲示板',['mapboard.png'],null]
 ].map(([label,assets,route],index)=>({index,label,assets,route})),
 roadAssets:['maproad1a.png','maproad1b.png','maproad1c.png'],palace:{asset:'consul.png',route:'lord'},
 shoppingStreet:{assets:['mapshop.png','mapshop.png'],route:'shop-a'},activeShops:['<玩家>'],activeText:'<玩家>',
 boardMtime:1,bubbles:[{slot:0,character:'e1',message:'原文 <b>'}]});
const home=()=>({committable:false,view:'town',road:3,tree:2,characters:[{slot:3,id:'a1',message:'わーい'}],
 tiles:[100,101,0,102,103,0,104,105,106,107,108,0,109,110,0,0].map((code,position)=>({
 position,code,label:code===0?null:code===100?'教会':'住宅用地',
 asset:code===0?'map/tree2.png':code===100?'map/house1d.png':'map/housez.png',
 link:code===100?{route:'bride'}:code===101?{route:'bride',form:101,idx:8}:null}))});
const flatten=n=>[n,...n.children.flatMap(flatten)];
test('F28 source scene keeps fixed layout, committed image keys, original bubble/active text and guest links',()=>{
 const m=sourceMapModel('town',town());assert.ok(m);
 const host=node('div'),nav=[];renderSourceMap(host,m,x=>nav.push(x));
 const all=flatten(host);assert.equal(all.filter(n=>n.tag==='tr').length,7);
 for(const n of all.filter(n=>n.tag==='img'))assert.ok(manifest.assets[n.src.slice(8)],n.src);
 assert.ok(all.some(n=>n.textContent==='<玩家>'));
 assert.ok(all.some(n=>n.title==='原文 <b>'));
 const links=all.filter(n=>n.tag==='button'&&!n.disabled);
 assert.equal(links.length,2);links.forEach(n=>n.click());assert.deepEqual(nav,['market','library']);
 assert.ok(all.some(n=>n.tag==='button'&&n.disabled&&n['aria-label']==='領主邸'));
 assert.equal(m.slots[7].route,null);
});
test('F28 source house layout retains lot identity and only source link, without unauthorized navigation',()=>{
 const m=sourceMapModel('hometown',home());assert.ok(m);
 assert.deepEqual(m.tiles[1].route,{route:'bride',form:101,idx:8});
 const host=node('div');renderSourceMap(host,m,()=>assert.fail('house routes not integrated'));
 const all=flatten(host);assert.equal(all.filter(n=>n.tag==='tr').length,7);
 for(const n of all.filter(n=>n.tag==='img'))assert.ok(manifest.assets[n.src.slice(8)],n.src);
 assert.equal(all.filter(n=>n.tag==='button').length,2);
 assert.ok(all.filter(n=>n.tag==='button').every(n=>n.disabled));
});
test('F28 missing/malformed DTO or arbitrary image/route fails closed; existing menus gated',()=>{
 for(const invalid of [undefined,{}, {...town(),committable:true}])assert.equal(sourceMapModel('town',invalid),null);
 const a=town();a.slots[0].assets[1]='../../other.png';assert.equal(sourceMapModel('town',a),null);
 const b=town();b.slots[0].route='https://example.com';assert.equal(sourceMapModel('town',b),null);
 const c=town();c.roadAssets[1]='maproad2b.png';assert.equal(sourceMapModel('town',c),null);
 const d=home();d.tiles[1].link.form=102;assert.equal(sourceMapModel('hometown',d),null);
 for(const kind of ['town','hometown'])assert.match(html,new RegExp('id="'+kind+'-tab" disabled'));
 assert.match(app,/\$\(kind\+'-tab'\)\.disabled=!model/);
 assert.match(app,/syncSourceMaps\(s\);/);
});

test('F29 original tooltip labels remain visible during partial or failed image loading',()=>{
 const host=node('div');renderSourceMap(host,sourceMapModel('town',town()),()=>{});
 const all=flatten(host),arena=all.find(n=>n.dataset.sourceLabel==='競技場');
 assert.ok(arena);
 const caption=arena.children.find(n=>n.className==='source-map-label');
 const images=arena.children.filter(n=>n.tag==='img');
 assert.equal(images.length,2);
 assert.ok(!caption.hidden);
 images[0].load();
 assert.ok(!caption.hidden,'second request not yet loaded; failure retains label');
 images[1].load();
 assert.equal(caption.hidden,true);
 assert.ok(arena['aria-label']);
});

test('F32 board time follows frozen UTC+9 and strict 12-hour/same-day conditions without browser clock',()=>{
 const utc=(d,h,m=0)=>Date.UTC(2026,10,d,h,m)/1000;
 assert.equal(sourceBoardTime(0,null),'--/--');
 assert.equal(sourceBoardTime(utc(30,0),null),null);
 assert.equal(sourceBoardTime(utc(29,18),utc(30,6)),'03:00','same JST day even exactly 12h');
 assert.equal(sourceBoardTime(utc(29,17),utc(30,5)),'02:00');
 assert.equal(sourceBoardTime(utc(29,14),utc(30,2)),'11/29','exact 12h crosses JST midnight');
 assert.equal(sourceBoardTime(utc(29,14,1),utc(30,2)),'23:01');
 const v=town();v.boardMtime=0;
 const m=sourceMapModel('town',v);
 assert.equal(m.slots[9].boardTime,'--/--');
 const host=node('div');renderSourceMap(host,m,()=>{});
 assert.ok(flatten(host).some(n=>n.className==='source-map-board-time'&&n.textContent==='--/--'));
 assert.ok(flatten(host).some(n=>n.className==='source-map-spacer'&&n.style.width==='96px'));
 assert.equal(m.slots[2].leadingSpace,16);
 assert.equal(sourceMapModel('hometown',home()).tiles[0].leadingSpace,16);
});

test('F33 palace shadow is the only paired committed shadow; source normal/rebel sprite remains authoritative',()=>{
 for(const name of ['consul.png','consul2.png']){
   const v=town();v.palace.asset=name;
   const model=sourceMapModel('town',v);
   const host=node('div');renderSourceMap(host,model,()=>{});
   const all=flatten(host),layers=all.filter(n=>n.className==='source-map-palace-shadow');
   assert.equal(layers.length,1);
   const image=layers[0].children[0];assert.equal(image.src,'/assets/image/map/'+name);
   assert.ok(manifest.assets['image/map/'+name]);assert.ok(manifest.assets['preview-assets/map/shadows/consul.png']);
   assert.equal(layers[0].className,'source-map-palace-shadow');
   image.load();
   assert.equal(layers[0].className,'source-map-palace-shadow source-map-palace-shadow-ready');
   assert.ok(all.filter(n=>n.className?.includes('source-map-palace-shadow')).length===1);
 }
 assert.equal(sourceMapModel('town',{...town(),palace:{route:'lord',asset:'other.png'}}),null);
});

test('F35 historical built reform zero keeps only that tile in source-name fallback',()=>{
 const v=home();v.tiles[1]={position:1,code:101,label:'甲&乙宅',asset:'map/house20.png',link:{route:'bride',no:8}};
 const m=sourceMapModel('hometown',v);assert.ok(m);
 assert.deepEqual(m.tiles[1].route,{route:'bride',no:8});
 assert.deepEqual(m.tiles[1].assets,[]);
 assert.equal(m.tiles[1].missingAsset,'map/house20.png');
 const host=node('div');renderSourceMap(host,m,()=>assert.fail('not connected'));
 const all=flatten(host),tile=all.find(n=>n.dataset.missingAsset==='map/house20.png');
 assert.ok(tile);assert.equal(tile.style.minWidth,'128px');assert.equal(tile.disabled,true);
 const caption=tile.children.find(n=>n.className==='source-map-label');
 assert.equal(caption.textContent,'甲&乙宅');assert.ok(!caption.hidden);
 assert.equal(all.filter(n=>n.tag==='tr').length,7);
 assert.ok(!all.some(n=>n.src?.endsWith('/house20.png')));
 for(const n of all.filter(n=>n.tag==='img'))assert.ok(manifest.assets[n.src.slice(8)]);
 v.tiles[1].link={route:'bride',form:101,idx:8};assert.equal(sourceMapModel('hometown',v),null);
 v.tiles[1].link=null;assert.ok(sourceMapModel('hometown',v));
 v.tiles[1].asset='map/house2evil.png';assert.equal(sourceMapModel('hometown',v),null);
});
