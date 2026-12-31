/** Goods codes: one permanent name for every kind of goods in the game.
 *
 * The original numbers its goods per street, so the same number is a different
 * thing elsewhere. A code is the set the goods come from and the code their
 * author gave them there, such as `standard:maruta` or `sea:wood`. Saves,
 * requests and rules inside one street keep using its numbers; anything that
 * looks beyond one street (a street mixed from several sets, a rule that can
 * move to another street, trade between streets) uses codes.
 *
 * Goods of the same name in two sets are two kinds: price, limit and uses
 * differ. Whether one may count as the other is for a later rule to decide.
 *
 * Both lists are part of saved data. Never reorder, rename or reuse an entry;
 * goods a street gains later go at the end of a new settings version.
 */
const SETS=Object.fromEntries(Object.entries({
 standard:[ // 1 to 79, ten a line
  'yakusou kemononokawa kinoeda maruta tetu misuriru oriharukon magicstone book-metalsearch book-make',
  'loto book-mtsearch book-work shiire-ken book-tyougou book-kawazaiku book-mokkouzaiku skill-kajiya skill-magic book-ken',
  'book-tate book-yoroi book-tue skill-mekiki mino mino_milk seven_face ramusyu boots posyon',
  'posyon-hi eteru eteru-hi erikusa mino_yogurt mino_cheese book-syugyou skill-kaitai book-kaitai ken-ki',
  'ken-tetu ken-hagane ken-misuriru ken-oriharukon tate-kawa tate-ki tate-tetu tate-hagane tate-misuriru tate-oriharukon',
  'yoroi-kawa yoroi-ki yoroi-tetu yoroi-hagane yoroi-misuriru yoroi-oriharukon tue-ki tue-tetu tue-hagane tue-misuriru',
  'tue-oriharukon cm edit-showcase defence-manbiki badgossip book-sousyoku sousyoku-tetu sousyoku-misuriru sousyoku-oriharukon sousyoku-nayuta',
  'soubiset-kawa soubiset-ki soubiset-tetu soubiset-hagane soubiset-misuriru soubiset-oriharukon party port-exp gift',
 ],
 udon:[ // 1 to 83, ten a line
  'man-free man-nou man-gyo man-ten man-udon man-soba man-benri man-black riku-tamagoa riku-tamagob',
  'riku-age riku-negi riku-komugi riku-soba riku-tougarasi riku-daizu riku-toukibi riku-toryuhu riku-foagura riku-niwatori',
  'riku-gatyou riku-buta umi-ebi umi-wakame umi-kama umi-maruten umi-ebiten umi-suke umi-eso umi-mentai',
  'umi-kyabia umi-katuo umi-tyouzame udon-su udon-wakame udon-kitune udon-maruten udon-ebiten udon-zanmai udon-kyabia',
  'udon-toryuhu udon-foagura udon-hakata udon-origi udon-yami soba-kake soba-wakame soba-kitune soba-maruten soba-ebiten',
  'soba-zanmai soba-kyabia soba-toryuhu soba-foagura soba-hakata soba-origi soba-yami tool-tikara tool-huku tool-udon',
  'tool-soba tool-taihi tool-yogore tool-kirei tool-takara tool-syou tool-hint tool-paintr tool-paintb tool-painto',
  'tool-painty tool-paintg tool-paintp tool-painte tool-paintk tool-hatakea tool-hatakeb tool-hatakec tool-ziten tool-syokki',
  'tool-keihou tool-kuruma tool-neko',
 ],
 sea:[ // 1 to 88, ten a line
  'book-bd jobchange cm edit-showcase ship-a ship-c ship-b ship-d ship-e ship-f',
  'ship-g emerald cacao corn wood cloth silver bread lamb seaman',
  'pumpkin book-help tobacco gift slot convoy-aa convoy-ab convoy-ac convoy-ad convoy-ba',
  'convoy-bb convoy-bc convoy-bd convoy-ca convoy-cb convoy-cc convoy-cd tamato discover-a discover-b',
  'discover-c discover-d discover-e discover-f town-a town-b town-c town-d town-e town-f',
  'coin wine cheese olive woolen stained sculpture gun gold diamond',
  'coral ivory coffee salt tamarindo ironore sulfur honey sugar carpet',
  'hemptext bicornis saltpeter sapphire pepper cinnamon cottonfab printing tortoiseshell pearl',
  'sake greentea silkfab ukiyoe lacquer katana defence-manbiki badgossip',
 ],
}).map(([set,lines])=>[set,Object.freeze(lines.flatMap(l=>l.split(' ')).map(code=>set+':'+code))]));
const fail=m=>{throw new RangeError('street goods: '+m);};
/** Settings version to its goods; number n is entry n-1. */
const tables=new Map([
 ['standard-street-source-v1',SETS.standard],
 ['uron-street-source-v1',SETS.udon],
 ['watlas-street-source-v1',SETS.sea],
]);
const numbers=new Map([...tables].map(([id,codes])=>{
 const byCode=new Map(codes.map((code,i)=>[code,i+1]));if(byCode.size!==codes.length)fail('repeated code in '+id);return [id,byCode];
}));
/** All codes of a street in the order of its numbers. */
export const listStreetGoods=settingsVersionId=>tables.get(settingsVersionId)??fail('settings version '+settingsVersionId);
/** The code of number n in this street, or null. */
export const goodsCodeOf=(settingsVersionId,n)=>(Number.isSafeInteger(n)?listStreetGoods(settingsVersionId)[n-1]:null)??null;
/** The number of a code in this street, or null when the street lacks it. */
export const goodsNumberOf=(settingsVersionId,code)=>(listStreetGoods(settingsVersionId),numbers.get(settingsVersionId).get(code)??null);
/** What a rule needs, as {role: code}. Returns {role: number} for the street,
 * or refuses with the full list of what it lacks. */
export function requireGoods(settingsVersionId,needs){
 const found=Object.entries(needs).map(([role,code])=>[role,goodsNumberOf(settingsVersionId,code),code]),missing=found.filter(([,n])=>n===null);
 if(missing.length)fail(settingsVersionId+' lacks '+missing.map(([role,,code])=>role+' ('+code+')').join(', '));
 return Object.freeze(Object.fromEntries(found.map(([role,n])=>[role,n])));
}
