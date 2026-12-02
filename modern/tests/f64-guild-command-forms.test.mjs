import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ui=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const fixture=()=>({committable:false,fund:{reason:null,options:[{value:0,label:''},{value:1000,label:'1000'},{value:10000,label:'10000'},{value:100000,label:'100000(最大額)'}]},break:{reason:null,targets:[{value:'',label:''},{value:'z',label:'<script>text</script>'},{value:'a',label:'甲'}],timeSeconds:10800},force:{reason:null,timeSeconds:10800,treasuryDivisor:4}});
const node=(tag)=>({tag,textContent:'',children:[],attributes:{},append(...n){this.children.push(...n)},setAttribute(k,v){this.attributes[k]=v}});
const start=ui.indexOf('function sourceGuildCommandsModel('),end=ui.indexOf('function renderSourceGuild(parent',start);
const {model,render,hall}=new Function('document',ui.slice(start,end)+';return {model:sourceGuildCommandsModel,render:renderSourceGuildCommands,hall:sourceGuildModel};')({createElement:node});
const hallFixture=mode=>({committable:false,mode,commandsVisible:mode==='headquarters',menu:[{route:'gd',query:'',label:'商會'}],rows:[],actorShopName:null,guildName:mode==='headquarters'?'甲會':null,battleSeconds:null,pageInfo:[0,0,-1,0,-1,0]});
test('F64 B exact source command order and reason/role projection, not public listing',()=>{
 const commands=fixture(),v=hall({hall:hallFixture('headquarters'),commands}).commands;
 assert.deepEqual(v.fund.options.map(o=>o.value),[0,1000,10000,100000]);assert.equal(v.fund.options.at(-1).label,'100000(最大值)');
 assert.deepEqual(v.break.targets.map(o=>o.value),['','z','a']);assert.equal(v.force.treasuryDivisor,4);
 assert.equal(hall({hall:hallFixture('list'),commands}).commands,null);
 for(const edit of [x=>x.committable=true,x=>x.fund.options[1].value=0,x=>x.break.targets[1].value='z/evil',x=>x.break.timeSeconds=1,x=>x.force.treasuryDivisor=1]){
  const bad=fixture();edit(bad);assert.equal(model(bad),null);
 }
 const denied={committable:false,fund:{reason:'資金の余裕がありません',options:[]},break:{reason:'肩書きがつかないと実行できません',targets:[],timeSeconds:null},force:null};
 assert.deepEqual(model(denied),{fund:{reason:'資金不足',options:[]},break:{reason:'請輸入頭銜',targets:[],timeSeconds:null},force:null});
});
test('F64 actual renderer only displays disabled source form controls, keeps literal target text and omits absent force',()=>{
 const parent=node('div');render(parent,model(fixture()),'甲會');
 const walk=n=>[n,...n.children.flatMap(walk)],all=walk(parent),controls=all.filter(n=>['button','input','select'].includes(n.tag));
 assert.equal(controls.length,6);assert.ok(controls.every(n=>n.disabled));assert.ok(controls.filter(n=>n.tag==='button').every(n=>n.type==='button'));
 assert.ok(all.every(n=>!['form','a','script'].includes(n.tag)));assert.equal(all.find(n=>n.tag==='option'&&n.value==='z').textContent,'<script>text</script>');
 assert.deepEqual(all.filter(n=>n.tag==='h4').map(n=>n.textContent),['●商會捐款','●商會對抗戰','●加強軍備']);
 const second=node('div'),v=fixture();v.force=null;render(second,model(v),'甲會');assert.equal(walk(second).filter(n=>n.tag==='h4').length,2);
});
