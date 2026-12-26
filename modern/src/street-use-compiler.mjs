/** Every @@USE of a street, compiled row by row from its rule file the way the
 * frozen inc-makeitem.cgi does it. No table of goods lives here: a street only
 * brings its file and its profile.
 *
 * Uses without a callback, those whose worker may leave afterwards (lostman)
 * and those with the double harvest become rules of the shared USE core. Every
 * other callback is named in `callback` and stays closed (supported:false).
 * No Perl is executed; an unknown field or syntax fails closed.
 */
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
const fail=s=>{throw new RangeError('street USE: '+s);};
const FIELDS=new Set(['time','exptime','exp','price','name','info','scale','action','okmsg','ngmsg','needexp','needjob','needpoint','argmessage','job','use','need','get','func','funcb','param','arg']);
const UNIT={'':1,m:60,h:3600,d:86400,k:1000,'%':10};
const RATES={'1.5':Object.freeze({numerator:2,denominator:3}),'2':Object.freeze({numerator:1,denominator:2})};
const DOUBLE_HARVEST=['return 0 if rand(1000)>50;','my $USE=$_[0];','foreach(@{$USE->{result}->{create}})','{','$_->{count}*=2;','}',
 "$USE->{result}->{message}->{resultok}='本次大豐收<br>獲得了新的田地';",'return 0;'].join('\n');
const LOSTMAN=['my $itemno=$USE->{itemno};','if(rand(1000)<$USE->{param1})','{',
 "UseItem($itemno,1,'<br>工作結束後'.$ITEM[$itemno]->{name}.'默默離去了');",'}','return "";'].join('\n');
const code=text=>text.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#')).join('\n');
/** GetNumber: a literal with an optional unit. */
function number(raw,label){
 const m=/^(\d+(?:\.\d+)?)([mhdk%]?)$/i.exec(raw??''),n=m?Number(m[1])*UNIT[m[2].toLowerCase()]:NaN;
 if(!Number.isSafeInteger(n))fail(label+' '+raw);
 return n;
}
const localBody=(block,key)=>new RegExp('^\\s*'+key+'\\s+_local_\\S*[^\\n]*\\n([\\s\\S]*?)^\\s*_local_\\s*$','mi').exec(block.raw)?.[1]??null;
export function compileStreetUses({itemDsl,model,limits,profile}){
 const pin=Object.entries(profile.contentPins).find(([file])=>file.endsWith('/inc-item-data.cgi'))?.[1];
 if(typeof itemDsl!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(itemDsl)+'\0').update(itemDsl).digest('hex')!==pin)fail('source drift');
 if(model?.items?.length!==profile.itemCount||limits?.length!==profile.itemCount)fail('street model and limits');
 const {blocks,issues}=parseDsl(itemDsl,'custom/inc-item-data.cgi'),define=blocks.filter(b=>b.kind==='DEFINE');
 if(issues.length||define.length!==1)fail('DSL');
 const last=(b,k)=>b.fields[k]?.at(-1)?.value;
 if(last(define[0],'itemusetimerate')!=='0.5')fail('ItemUseTimeRate');
 const pairs=key=>new Map((define[0].fields[key]??[]).map(r=>r.value.trim().split(/\s+/)));
 const jobs=new Map([...pairs('job')].map(([id,name])=>[name,id])),rates=pairs('set'),byName=new Map(model.items.flatMap(i=>[[i.code,i.id],[i.name,i.id]]));
 const functions=blocks.filter(b=>b.kind==='FUNCITEM').map(b=>b.raw).join('\n'),lostman=/^sub lostman\s*\n\{\n([\s\S]*?)^\}/m.exec(functions)?.[1];
 const material=(row,kind)=>{
  const [count,name,probability,message]=row.value.trim().split(/\s+/),itemId=/^\d+$/.test(name)?Number(name):byName.get(name);
  if(!Number.isSafeInteger(itemId)||itemId<1||itemId>profile.itemCount)fail('unknown goods '+name+' at '+row.line);
  const probabilityPermille=kind==='need'?0:probability===undefined?1000:number(probability,'probability');
  if(probabilityPermille>1000)fail('probability at '+row.line);
  return {itemId,countPerUse:number(count,'count'),probabilityPermille,message:message??null};
 };
 const jobRule=block=>{
  const rows=block.fields.job??[];if(!rows.length)return null;if(rows.length>1)fail('several jobs at '+block.startLine);
  const m=/^(\S+)\s+times\/(job_[a-z]+_time_rate|1\.5|2)$/.exec(rows[0].value.trim()),job=m&&jobs.get(m[1]),rate=m&&RATES[rates.get(m[2])??m[2]];
  if(!job||!profile.jobs.includes(job)||!rate)fail('job '+rows[0].value);
  return Object.freeze({job,...rate});
 };
 const bare=rows=>Object.freeze(rows.map(({message,...r})=>Object.freeze(r))),output=[];
 for(const item of blocks.filter(b=>b.kind==='ITEM')){
  const itemId=Number(last(item,'no')),uses=blocks.filter(b=>b.kind==='USE'&&b.ownerItemLine===item.startLine),firstJob=uses.length?jobRule(uses[0]):null;
  // ClearBuffer(use) carries these three on to the next use of the same item.
  let exp=0,scale=last(item,'scale')??last(define[0],'scale'),action='';
  for(const [useId,b] of uses.entries()){
   // A price or unit written twice: the later one counts, as in the original.
   for(const [key,rows] of Object.entries(b.fields))if(!FIELDS.has(key)||!['use','need','get'].includes(key)&&rows.length!==1&&!['price','scale'].includes(key))fail('field '+key+' of '+itemId+'/'+useId);
   const opt=(key,fallback)=>last(b,key)===undefined?fallback:number(last(b,key),key);
   exp=opt('exp',exp);scale=last(b,'scale')??scale;action=last(b,'action')??action;
   const time=Math.trunc(opt('time',0)*0.5),trained=Math.trunc(opt('exptime',0)*0.5),exptime=trained||time;
   const consumed=[...(b.fields.use??[]).map(r=>[r,'use']),...(b.fields.need??[]).map(r=>[r,'need'])].sort((x,y)=>x[0].line-y[0].line).map(([r,k])=>material(r,k));
   const created=(b.fields.get??[]).map(r=>material(r,'get')),func=last(b,'func')?.split(/[\s(]/)[0]??null,before=last(b,'funcb')?.split(/[\s(]/)[0]??null;
   const params=(last(b,'param')??'').split(',').filter(Boolean),args=(last(b,'arg')??'').split('|').filter(Boolean),job=jobRule(b);
   const doubles=before!==null&&code(localBody(b,'funcb')??'')===DOUBLE_HARVEST,leaves=func==='lostman'&&params.length===1&&code(lostman??'')===LOSTMAN;
   const supported=(func===null||leaves)&&(before===null||doubles)&&time>0&&!args.includes('target');
   const needJob=last(b,'needjob')===undefined?'':jobs.get(last(b,'needjob').trim());
   if(needJob===undefined||needJob&&!profile.jobs.includes(needJob))fail('needed job at '+b.startLine);
   const uses=bare(consumed),creates=bare(created);
   output.push(Object.freeze({
    supported,itemId,useId,source:'original-street-use-dsl',sourceFile:'custom/inc-item-data.cgi',sourceLine:b.startLine,
    name:last(b,'name'),info:last(b,'info')??'',scale,action,args:Object.freeze(args),params:Object.freeze(params),
    uses,creates,useMessages:Object.freeze(consumed.map(r=>r.message)),createMessages:Object.freeze(created.map(r=>r.message)),
    time,exptime,money:opt('price',0),needExperience:opt('needexp',0),limits,resultOk:last(b,'okmsg')??null,resultNg:last(b,'ngmsg')??null,
    ...(needJob?{needJob}:{}),...(last(b,'needpoint')?{needPoint:number(last(b,'needpoint'),'needpoint')}:{}),...(last(b,'argmessage')?{messageLabel:last(b,'argmessage')}:{}),
    requiresOwnedItem:true,ownedMaximum:limits[itemId-1].limit,marketCodec:'source-sparse',
    ...(job?{jobTimeModifier:job}:{}),...(useId>0&&firstJob&&firstJob.job!==job?.job?{fallbackJobTimeModifier:firstJob}:{}),
    ...(exp>0?{experienceCallback:Object.freeze({kind:'gain-fixed-exp',points:exp})}:{}),
    ...(args.includes('nocount')?{singleUseOnly:true}:{}),
    ...(doubles?{beforeCallback:Object.freeze({kind:'double-create',threshold:50,allowDouble:true,resultOk:'本次大豐收<br>獲得了新的田地'})}:{}),
    ...(leaves?{afterCallback:Object.freeze({kind:'lostman',threshold:number(params[0],'param'),consumedCount:1,allowLoss:true,
     message:'<br>工作結束後'+last(item,'name')+'默默離去了'})}:{}),
    ...(supported?{}:{callback:Object.freeze({func,before})}),
    scope:'street rule file, original USE compiler; shared USE core',
   }));
  }
 }
 if(output.length!==profile.sourceCounts.uses)fail('number of uses');
 return Object.freeze(output);
}
