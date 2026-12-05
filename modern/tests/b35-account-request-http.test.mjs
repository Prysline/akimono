import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewRequestBoardViews,projectRequestBoardView} from '../src/original-r4-request-board-views.mjs';
import {projectAccountRequestHttpResult,dispatchAccountRequestHttp} from '../src/b-account-request-http.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const review=reviewRequestBoardViews(Object.fromEntries(Object.entries({handler:'pinned-req-s.cgi',reader:'pinned-inc-req.cgi',detail:'pinned-req-l.cgi',list:'pinned-req.cgi',form:'pinned-req-f.cgi',calc:'calc.cgi',config:'../../../_config.cgi',itemDsl:'../../../custom/inc-item-data.cgi',rebelDsl:'../../../custom/inc-rebel-data.cgi',action:'../../../action.cgi',func:'inc-func.cgi'}).map(([k,p])=>[k,readFileSync(new URL(p,dir),'utf8')])));
const shop=id=>({id,status:1,shopname:'Shop '+id,item:Array(79).fill(10)});
const items=Array.from({length:79},(_,i)=>({id:i+1,name:'Item'+(i+1),flag:'',scale:'個',price:50,sort:i}));
const owner={token:'owner-session',client:'fixture'},guest={token:null,client:'fixture'};
const requestBytes='1,1172800,100,1,20,-1,1000,0\n';
const privateValue={bytes:'secret',plan:{private:true}};
function result({guest=false,view='list',no=null,actorId=100}={}){
 const p=projectRequestBoardView({review,view,shops:[shop(100),shop(101)],actorId:guest?null:actorId,guest,requestBytes,nowSeconds:1000000,townTaxRate:10,items,terms:['','$','元'],no});
 if(p.rows.length){p.rows[0].privateValue=privateValue;p.rows[0].reward.privateValue=privateValue;if(p.rows[0].link)p.rows[0].link.privateValue=privateValue}
 if(p.forms.length)p.forms[0].privateValue=privateValue;
 return {ok:true,code:'REQUEST_BOARD_VIEW',revision:5,shopId:guest?null:actorId,requestBoard:{...p,privateValue},privateValue};
}
test('B35 public list preserves source rows while excluding links, commands and private data',()=>{
 const dto=projectAccountRequestHttpResult(result({guest:true}),{guest:true});
 assert.equal(dto.shopId,null);assert.equal(dto.requestBoard.rows[0].link,null);
 assert.deepEqual(dto.requestBoard.forms,[]);assert.equal(dto.requestBoard.rows[0].reward.count,20);
 assert.equal(JSON.stringify(dto).includes('privateValue'),false);
 assert.throws(()=>projectAccountRequestHttpResult(result(),{guest:true}));
});
test('B35 owner detail and new form expose only reviewed public fields, never hidden actor or private plan',()=>{
 const detail=projectAccountRequestHttpResult(result({view:'detail',no:1}),{view:'detail'});
 assert.equal(detail.requestBoard.forms[0].fields.find(f=>f.name==='mode').value,'end');
 assert.equal(detail.requestBoard.forms[0].fields.some(f=>f.name==='id'),false);
 const form=projectAccountRequestHttpResult(result({view:'new',actorId:101}),{view:'new'});
 assert.equal(form.requestBoard.forms.length,3);
 assert.equal(form.requestBoard.conditions.limitSeconds,172800);
 assert.equal(form.requestBoard.forms.some(f=>f.fields.some(x=>x.name==='id')),false);
 assert.equal(JSON.stringify(form).includes('privateValue'),false);
 const invalid=result({view:'detail',no:1});invalid.requestBoard.forms[0].fields.push({type:'hidden',name:'world',value:'fake',size:null});
 assert.throws(()=>projectAccountRequestHttpResult(invalid,{view:'detail'}));
});
test('B35 exact read dispatch enforces public token boundary, strict detail and fail-closed method',async()=>{
 const calls=[],publisher={readRequestBoard(x){calls.push(x);return result(x)}};
 assert.equal((await dispatchAccountRequestHttp({method:'GET',path:'/request-board/public',publisher,request:guest})).shopId,null);
 assert.equal(calls[0].request,guest);
 assert.equal((await dispatchAccountRequestHttp({method:'GET',path:'/request-board/public',publisher,request:owner})).code,'OWNER_SESSION_DENIED');
 assert.equal((await dispatchAccountRequestHttp({method:'GET',path:'/request-board/detail/1',publisher,request:owner})).requestBoard.view,'detail');
 assert.equal(calls[1].no,1);assert.equal(calls[1].request,owner);
 assert.equal(await dispatchAccountRequestHttp({method:'GET',path:'/request-board/detail/01',publisher,request:owner}),null);
 assert.equal((await dispatchAccountRequestHttp({method:'GET',path:'/request-board/detail/9007199254740992',publisher,request:owner})).code,'BAD_REQUEST');
 assert.equal((await dispatchAccountRequestHttp({method:'GET',path:'/request-board',publisher:{},request:owner})).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.equal(calls.length,2);
});
test('B35 strict mutation forwards original request once, strips private result, never retries uncertainty',async()=>{
 const body={expectedRevision:5,command:{kind:'plus',no:1}},calls=[];
 const publisher={mutateOwnerRequestBoard(x){calls.push(x);return result({actorId:101})}};
 const x={method:'POST',path:'/request-board/mutate',publisher,request:owner,body};
 assert.equal((await dispatchAccountRequestHttp(x)).shopId,101);
 assert.equal(calls[0].request,owner);assert.deepEqual(calls[0].body,body);
 assert.equal((await dispatchAccountRequestHttp({...x,body:{...body,actorId:101}})).code,'BAD_REQUEST');
 assert.equal(calls.length,1);
 const err=new Error('uncertain');let attempts=0;
 await assert.rejects(()=>dispatchAccountRequestHttp({...x,publisher:{mutateOwnerRequestBoard(){attempts++;throw err}}}),e=>e===err);
 assert.equal(attempts,1);
});
