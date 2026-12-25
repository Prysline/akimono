/** The frozen zh_TW wording of the arena, taken from the original catalogs. */
const unquote=block=>[...block.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(m=>m[1].replace(/\\(.)/g,(_,c)=>c==='n'?'\n':c)).join('');
const GAPS={'ドラゴン「%1」が引退し，%2%3竜入りしました。':'一頭賽龍引退後，成為種龍或繁殖龍。','%1日':'%1天','%1時間':'%1小時','－':'－'};
/** News the reviewed producers write in Japanese; only these are looked up. */
const NEWS=['%1は引退しました。','%1は老朽化により閉鎖しました。','%1は出走竜不足のため開催が見送られました。','%1の出走登録が締め切られました。','出走竜多数のため，抽選が行われました。',
 '新しい牧場「%1」が設立されました。','新しい厩舎「%1」が設立されました。','新しい騎手「%1」がデビューしました。','%1で「%2」が勝ちました。'];
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function createArenaWords(...catalogs){
  const words=new Map(Object.entries(GAPS));
  for(const text of catalogs)for(const m of text.matchAll(/^msgid ((?:"(?:[^"\\]|\\.)*"\s*)+)^msgstr ((?:"(?:[^"\\]|\\.)*"\s*)+)/gm)){
    const key=unquote(m[1]),value=unquote(m[2]);if(key&&value&&!words.has(key))words.set(key,value);
  }
  const say=(key,...args)=>{
    if(!words.has(key))throw new RangeError('R4 arena words: missing '+key);
    return words.get(key).replace(/%([1-9])/g,(_,n)=>String(args[n-1]??''));
  };
  /** A table cell the reviewed views built: a label, an amount or an age. */
  function cell(s){
    if(words.has(s)&&s.trim())return words.get(s);
    let m;
    if(m=/^(\d+)万$/.exec(s))return say('%1万',m[1]);
    if(m=/^(\d+)万毎$/.exec(s))return say('%1万毎',m[1]+say('万'));
    if(m=/^(-?\d+)(日|時間)$/.exec(s))return say('%1'+m[2],m[1]);
    if(m=/^あと (.+)$/.exec(s))return say('あと %1',cell(m[1]));
    if(m=/^(.*)トン$/.exec(s))return say('%1トン',m[1]);
    if(m=/^(繁殖|種)(牡|牝)$/.exec(s))return say(m[1])+say(m[2]);
    if(m=/^次の(.+)変動時刻$/.exec(s))return say('次の%1変動時刻',say(m[1]));
    if(m=/^(次の実況放送は|レース開始時刻は|登録締め切りは) (.+) です。$/.exec(s))return say(m[1]+' %1 です。',m[2]);
    return s.includes(' - ')&&s.includes('万')?s.split(' - ').map(cell).join(' - '):s;
  }
  const patterns=NEWS.map(key=>({key,test:new RegExp('^'+escape(key).replace(/%\d/g,'(.+)')+'$')}));
  function news(s){
    if(words.has(s))return words.get(s);
    for(const {key,test} of patterns){const m=test.exec(s);if(m)return say(key,...m.slice(1).map(v=>words.get(v)??v));}
    return s;
  }
  /** Live commentary as plain pieces. The stored text has the original tags,
   * two of them broken in the catalog; none of it is ever used as HTML. */
  function commentary(text){
    return text.split(/<br>\n?/).map(line=>[...line.matchAll(/<IMG class="i" SRC="[^"]*\/(dragon[1-4][1-5])\.png">|<\/?(?:b|small)>?|([^<]+|<)/g)]
      .flatMap(m=>m[1]?[{image:m[1]}]:m[2]?[{text:m[2].replace('さあ どうか',say('さあ どうか')).replace(/^\((.+)\)$/,(_,s)=>'('+(words.get(s)??s)+')')}]:[]))
      .filter(line=>line.some(p=>p.image||p.text.trim()));
  }
  return Object.freeze({say,cell,news,commentary});
}
