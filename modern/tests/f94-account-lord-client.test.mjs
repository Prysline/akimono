import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url));
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+code.toString('base64'));
const b=(filled)=>({label:filled+'%',filled,empty:100-filled,mobile:false});
const dto=()=>({ok:true,code:'LORD_PUBLIC_VIEW',revision:4,scope:'stable-independent-unled-desktop',guest:true,officeAvailable:false,militaryMutationAvailable:false,committable:false,leader:{kind:'npc',id:null,name:'バルバロス',shopname:'山賊',icon:'bal',dignity:'',comment:'この街はオレの物だ。ぐわっはっは！'},fiscal:{people:50000,trend:'(↓衰退)',purpose:'人民解放',money:'\\0',taxRate:0,taxBar:b(0),income:'\\0',expense:'\\0',develop:b(50),safety:b(50),developmentBudget:'\\0',safetyBudget:'\\0',freeShops:[],doubleShops:[]},military:{guard:{count:2000,label:'2000人',filled:4,empty:96,color:'b',mobile:false},upkeep:'\\0',unitUpkeep:150,status:'平穏',rebel:null,rebelLeader:null},forms:[]});
test('F94 strict lord public client refuses office, rebel, foreign icon and mutation',async()=>{
 const read=v=>createAccountEntryClient(async(url,opts)=>{assert.equal(url,'/api/account/lord/public');assert.equal(opts.method,'GET');return {status:200,json:async()=>v};}).lord({guest:true});
 assert.equal((await read(dto())).kind,'ok');
 for(const mutate of [v=>v.officeAvailable=true,v=>v.forms.push({route:'lord-s'}),v=>v.leader.icon='../secret',v=>v.fiscal.taxRate=1,v=>v.military.rebel={},v=>v.fiscal.money='abc',v=>v.guest=false]){const x=dto();mutate(x);assert.deepEqual(await read(x),{kind:'unknown'});}
});
