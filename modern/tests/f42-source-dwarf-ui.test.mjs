import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../local-ui/index.html',import.meta.url),'utf8');
function node(tag){return {tag,textContent:'',children:[],append(...n){this.children.push(...n)},replaceChildren(){this.children=[]},setAttribute(k,v){this[k]=v}};}
const flat=n=>[n,...n.children.flatMap(flat)];
const logic=app.slice(app.indexOf('function sourceDwarfModel('),app.indexOf('function syncSourceDwarf('));
const {sourceDwarfModel,renderSourceDwarf}=new Function('document','mountSourceRaster',logic+';return {sourceDwarfModel,renderSourceDwarf};')({createElement:node},(p,path)=>{const n=node('img');n.src=path;p.append(n)});
const field=(type,name,value=null,size=null)=>({type,name,value,size});
const form=fields=>({action:'action.cgi',route:'dwarf',fields});
const base=()=>({committable:false,view:'list',reason:null,forms:[],incoming:[],outgoing:[],links:[{route:'dwarf'},{route:'dwarf',form:'make'}],remaining:5,capacity:5,taxRate:10,newCount:0});
const row=(no,mode,inbound)=>({no,itemId:1,itemLabel:'<藥草> 1份',referencePrice:'50元',priceLabel:'50元',peerId:101,peerName:'<店舖>',mode,status:mode===1?(inbound?'新着':'受取待ち'):mode===2?'受取済み':'受取拒否',asset:'map/dwfsign'+(mode===1?(inbound?1:4):mode)+'.png',remainingLabel:'あと00秒'});
const list=()=>({...base(),incoming:[row(9,1,true),row(8,2,true)],outgoing:[row(6,1,false),row(5,3,false)],remaining:3,newCount:1,forms:[form([field('hidden','mode','plus'),field('checkbox','act_9','1'),field('submit','ok','代金を払って受け取る'),field('submit','ng','受け取りを断る')]),form([field('hidden','mode','delete'),field('checkbox','del_6','1'),field('checkbox','del_5','1'),field('submit',null,'削除する')])]});
const compose=()=>({...base(),view:'compose',forms:[form([{type:'select',name:'to',size:null,options:[{value:-1,label:'－－宛先選択－－',selected:false},{value:101,label:'乙店',selected:true}]},{...field('checkbox','notice'),checked:true},{type:'select',name:'item',size:1,options:[{value:40,label:'木刀',selected:true},{value:1,label:'藥草',selected:false}]},field('text','num','',7),field('text','price','50',12),{...field('checkbox','unit'),checked:false},field('hidden','form','check'),field('submit',null,'送信確認')])]});
test('F42 B parcel list preserves source order, exact eligible checkboxes, existing sign paths and literal strings',()=>{
 const h=node('div');renderSourceDwarf(h,sourceDwarfModel(list()));const all=flat(h);
 assert.deepEqual(all.filter(x=>x.type==='checkbox').map(x=>x.name),['act_9','del_6','del_5']);
 assert.deepEqual(all.filter(x=>x.tag==='img').map(x=>x.src),['image/map/dwfsign1.png','image/map/dwfsign2.png','image/map/dwfsign4.png','image/map/dwfsign3.png']);
 assert.ok(all.some(x=>x.textContent==='<藥草> 1份'));assert.ok(all.some(x=>x.textContent.includes('<店舖>')));
 assert.ok(all.filter(x=>['input','button'].includes(x.tag)).every(x=>x.disabled));assert.ok(!all.some(x=>x.tag==='form'));
});
test('F42 compose and confirmation use server fields, order and authoritative total; disabled controls',()=>{
 const h=node('div');renderSourceDwarf(h,sourceDwarfModel(compose()));let all=flat(h);
 assert.deepEqual(all.filter(x=>x.tag==='select').map(x=>x.name),['to','item']);assert.deepEqual(all.find(x=>x.name==='item').children.map(x=>x.value),['40','1']);
 assert.equal(all.find(x=>x.name==='num').size,7);assert.equal(all.find(x=>x.name==='price').size,12);assert.equal(all.find(x=>x.name==='notice').checked,true);
 const c={...base(),view:'confirm',preview:{toId:101,toName:'乙店',itemId:1,itemLabel:'藥草 × 20 份',num:20,total:1000,priceLabel:'1,000元',notice:true},forms:[form([field('hidden','to','101'),field('hidden','notice','1'),field('hidden','item','1'),field('hidden','num','20'),field('hidden','price','50'),field('hidden','unit','1'),field('hidden','form','make'),field('submit','ok','送信'),field('submit','ng','再編集')])]};
 renderSourceDwarf(h,sourceDwarfModel(c));all=flat(h);assert.ok(all.some(x=>x.textContent==='貨款：1,000元'));assert.ok(all.filter(x=>x.tag==='button').every(x=>x.disabled));
 const full={...base(),view:'compose',remaining:0,reason:'これ以上の宅配便を出すことはできんぞい。'};
 renderSourceDwarf(h,sourceDwarfModel(full));assert.ok(!flat(h).some(x=>x.tag==='select'||x.tag==='input'));
});
test('F42 rejects unreviewed DTO, wrong selections, remote paths, and enables only source-projected navigation',()=>{
 assert.equal(sourceDwarfModel(null),null);const a=list();a.incoming[0].asset='https://example.com';assert.equal(sourceDwarfModel(a),null);
 const b=list();b.forms[0].fields[1].name='act_8';assert.equal(sourceDwarfModel(b),null);
 const c=compose();c.forms[0].action='https://example.com';assert.equal(sourceDwarfModel(c),null);
 assert.equal(sourceDwarfModel({...base(),committable:true}),null);assert.ok(html.includes('id="dwarf-tab" disabled'));assert.ok(app.includes('syncSourceDwarf(s);'));
});

test('F46 actual dwarf sync keeps both entry points disabled without valid source and clears stale data',()=>{
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,node('div'));return nodes.get(id);};
 const start=app.indexOf('function syncSourceDwarf('),end=app.indexOf('function sourceHouseModel(',start);
 const sync=new Function('$','text','sourceDwarfModel','renderSourceDwarf',app.slice(start,end)+';return syncSourceDwarf;')(get,(id,value)=>get(id).textContent=value,sourceDwarfModel,renderSourceDwarf);
 for(const s of [{},{dwarfView:{...base(),committable:true}},{dwarfView:list()},{}]){
  sync(s);const expected=s.dwarfView?.committable===false;
  assert.equal(get('dwarf-tab').disabled,!expected);assert.equal(get('shop-c-dwarf').disabled,!expected);
  assert.equal(get('dwarf-view').children.length>0,expected);
 }
});
