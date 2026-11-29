/** Original gd-f source forms. UI visibility is never establishment/edit authority. */
import {createHash} from 'node:crypto';
const pins={handler:'4b3b8e2cb117e98aa82449c7943bb498c7ca1590',letter:'53c33a03bfa8023b259ddb822d6ae238c6e1fee4'};
const reviews=new WeakSet(),int=Number.isSafeInteger;
const id=x=>int(x)&&x>0,code=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x),text=x=>typeof x==='string';
const fail=m=>{throw new RangeError('R4 guild office forms: '+m);};
const truth=x=>!!x&&x!=='0';
export function reviewGuildOfficeForms(sources){
  for(const [k,sha] of Object.entries(pins)){
    const s=sources?.[k];
    if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const review=Object.freeze({committable:false});reviews.add(review);return review;
}
const common=[['name',24,30],['shortname',12,12],['dealrate',6,null],['feerate',6,null],['member',6,6],['comment',24,30],['appeal',60,120],['needed',60,120]];
const field=(name,size,maxLength,value)=>({name,type:'text',size,maxLength,value});
// D resolves actor and guild detail, plus ordered public name-only rows from ReadLetterName.
// null rows mean unread/missing source file, [] is a successfully read empty file.
export function projectGuildOfficeForms({review,actor,localShopIds,detail=null,guildLabel='',towns=[]}){
  if(!reviews.has(review)||!actor||!id(actor.id)||!(actor.guild===''||code(actor.guild))||!int(actor.dignity)||!Array.isArray(localShopIds)||!localShopIds.every(id)||new Set(localShopIds).size!==localShopIds.length||!localShopIds.includes(actor.id)||!text(guildLabel)||!Array.isArray(towns))fail('trusted actor snapshot required');
  const editing=truth(actor.guild);
  const denied=reason=>({committable:false,mode:'denied',reason,form:null});
  if(!editing&&actor.dignity<16)return denied('条件を満たしていません');
  if(detail!==null&&(!detail||typeof detail!=='object'||Array.isArray(detail)))fail('guild detail');
  const d=editing?detail??{}:{};
  const leader=d.leader??0;
  if(!int(leader)||leader<0)fail('guild leader');
  // Exact source rendering guard: only blocks a different leader present in the local id2idx.
  // A nonlocal/missing leader is NOT authorization to submit edit.
  if(editing&&localShopIds.includes(leader)&&leader!==actor.id)return denied('ギルドを変更できるのは団長だけです');
  const val=k=>{const v=d[k]??'';if(!text(v))fail('guild text field '+k);return v;};
  const mode=editing?'edit':'make';
  const fields=[editing?{name:'code',type:'hidden',value:actor.guild}:field('code',10,10,''),{name:'upfile',type:'file',size:36,format:'gif',width:32,height:16,required:!editing}];
  if(editing)fields.push(field('url',56,60,truth(val('url'))?val('url'):'http://'));
  for(const [name,size,limit] of common){
    const f=field(name,size,limit,val(name));
    if(name==='dealrate'||name==='feerate')f.rate={scale:10,min:10,max:500};
    fields.push(f);
  }
  const selectors=[],seen=new Set(),columnSize=Math.max(1,Math.trunc(towns.length/2+0.5));
  if(editing)for(let i=0;i<towns.length;i++){
    const t=towns[i];
    if(!t||!code(t.code)||seen.has(t.code)||!text(t.name)||(t.rows!==null&&!Array.isArray(t.rows))||!int(t.representative)||t.representative<0)fail('ordered street name rows required');
    seen.add(t.code);
    const options=[{value:null,label:'－－－－',selected:false,disabled:false}];
    if(t.rows===null)options.push({value:null,label:'',selected:t.representative===0,disabled:true});
    else for(const row of t.rows){
      if(!row||!id(row.id)||!text(row.name))fail('public name row');
      options.push({value:row.id,label:row.name,selected:t.representative===row.id,disabled:false});
    }
    selectors.push({name:t.code,townName:t.name,column:Math.trunc(i/columnSize),options});
  }
  return {committable:false,mode,reason:null,form:{route:'gd-b',mode,encoding:'multipart/form-data',guildLabel:editing?guildLabel:null,fields,selectors,requiredDignity:16,submitLabel:'以上の内容で決定',delayLabel:'反映されるには数分かかります'}};
}
