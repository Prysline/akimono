import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewDwarfViews,projectDwarfView} from '../src/original-r4-dwarf-views.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8'),config=read('../../../_config.cgi');
const review=reviewDwarfViews({wrapper:read('pinned-dwarf.cgi'),edit:read('pinned-inc-dwarf-edit.cgi'),form:read('pinned-inc-dwarf-form.cgi'),view:read('pinned-inc-dwarf.cgi'),calc:read('calc.cgi'),config,itemDsl:read('../../../custom/inc-item-data.cgi'),rebelDsl:read('../../../custom/inc-rebel-data.cgi'),func:read('inc-func.cgi'),letterSources:{wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config}});
const items=Array.from({length:79},(_,i)=>({id:i+1,name:'Item'+(i+1),price:100,sort:100,scale:'個',flag:''}));
Object.assign(items[0],{name:'藥草',price:50,sort:20,scale:'份'});
Object.assign(items[1],{name:'不可',sort:0,flag:'r'});
Object.assign(items[39],{name:'木刀',price:1200,sort:10,scale:'把'});
const shop=(id,shopname)=>({id,status:1,shopname,item:Array.from({length:79},(_,i)=>i===0?100:i===1?1:i===39?5:0)});
const shops=[shop(100,'甲店'),shop(101,'乙店'),shop(102,'丙店')],nowSeconds=1000000;
const row=(no,tm,from,to,item,num,price,mode)=>[no,tm,from,to,item,num,price,mode,''].join(',')+'\n';
const dwarfBytes=row(9,nowSeconds,101,100,1,20,1000,1)+row(8,nowSeconds-172800,102,100,40,2,2400,1)+row(7,nowSeconds-172801,101,100,1,1,50,1)+row(6,nowSeconds,100,101,1,1,50,2)+row(5,nowSeconds,100,999,1,1,50,3)+row(4,nowSeconds,101,102,1,1,50,1);
const base={view:'list',shops,actorId:100,nowSeconds,dwarfBytes,items,terms:['','$','元','赤字'],townTaxRate:10,to:-1,item:0,num:'',price:'',notice:false,unit:false};
const oracle=input=>JSON.parse(execFileSync('perl',[fileURLToPath(new URL('original-r4-dwarf-views-probe.pl',cwd))],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
function forms(html){return [...html.matchAll(/<form\b[^>]*>(.*?)<\/form>/gis)].map(f=>[...f[1].matchAll(/<input\b([^>]*)>|<select\b([^>]*)>(.*?)<\/select>/gis)].map(m=>{
 const a=Object.fromEntries([...(m[1]??m[2]).matchAll(/(\w+)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(a=>[a[1].toLowerCase(),a[2]??a[3]??a[4]]));
 if(m[2]!==undefined)return {type:'select',name:a.name,size:a.size?Number(a.size):null,options:[...m[3].matchAll(/<option value="([^"]*)"( SELECTED)?>([^<]*)/gi)].map(o=>({value:Number(o[1]),label:o[3].trimEnd(),selected:!!o[2]}))};
 const field={type:a.type.toLowerCase(),name:a.name??null,value:a.value??null,size:a.size?Number(a.size):null};
 if(field.type==='checkbox'&&field.value===null)field.checked=/\bchecked\b/i.test(m[1]);return field;
}));}
function compare(patch={}){
 const input={...base,...patch},before=JSON.stringify(input),got=projectDwarfView({...input,review}),want=oracle(input);
 assert.deepEqual(got.forms.map(f=>f.fields),forms(want.html??''));
 if(got.reason)assert.ok((want.html??'').includes(got.reason)||want.reason===got.reason,got.reason);
 for(const r of [...got.incoming,...got.outgoing])for(const label of [r.itemLabel,r.referencePrice,r.priceLabel,r.peerName,r.status,r.asset,r.remainingLabel])assert.ok(want.html.includes(label),label);
 if(got.preview)for(const label of [got.preview.toName,got.preview.itemLabel,got.preview.priceLabel])assert.ok(want.html.includes(label),label);
 assert.equal(JSON.stringify(input),before);return got;
}
test('local parcel list original status and eligible checkbox rows, boundary and missing peer',()=>{
 const p=compare();assert.deepEqual(p.incoming.map(r=>r.no),[9,8]);assert.deepEqual(p.outgoing.map(r=>r.no),[6,5]);assert.equal(p.newCount,2);assert.equal(p.incoming[1].remainingLabel,'あと00秒');assert.equal(p.outgoing[1].peerName,'なし');
 compare({dwarfBytes:''});compare({actorId:101});
});
test('parcel compose source stock order and no trade option',()=>{
 const p=compare({view:'compose',to:101,item:1});assert.deepEqual(p.forms[0].fields[2].options.map(x=>x.value),[40,1]);assert.ok(!p.forms[0].fields[0].options.some(x=>x.value===99));
});
test('parcel confirm unit price, blank or capped stock and original error redisplay',()=>{
 const p=compare({view:'confirm',to:101,item:1,num:20,price:50,unit:true,notice:true});assert.equal(p.preview.total,1000);
 assert.equal(compare({view:'confirm',to:101,item:1,num:'',price:50,unit:true}).preview.num,100);
 assert.equal(compare({view:'confirm',to:101,item:1,num:101,price:50,unit:true}).preview.num,100);
 compare({view:'confirm',to:100,item:1,num:1,price:50});compare({view:'confirm',to:99});compare({view:'confirm',to:999});compare({view:'confirm',to:101,item:2});
 compare({view:'confirm',to:101,item:1,num:1,price:0});compare({view:'confirm',to:101,item:1,num:1,price:200});
});
test('parcel capacity and source review',()=>{
 const full=Array.from({length:5},(_,i)=>row(i+1,nowSeconds,100,101,1,1,50,1)).join('');
 assert.equal(compare({view:'compose',dwarfBytes:full}).forms.length,0);
 assert.throws(()=>projectDwarfView({...base,review:{}}),/trusted/);
});
