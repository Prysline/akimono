// C138: F106 captured native TOP wire, exact F114 client, controlled transport diagnostic.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
const root=resolve(process.argv[2]??'target');
const readPin=async(path,sha)=>{
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
 return bytes;
};
const clientBytes=await readPin('modern/local-ui/account-entry-client.js','48bd10cebb86b70796ab05beebdae86b637a06df');
await readPin('modern/src/original-r4-news-ranking.mjs','6bd01d9aaa520659aebc5199e7ffcb8af4f89eab');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+clientBytes.toString('base64'));
// Exact JSON from F106 native 47194027265/job144566997288; not manufactured live HTTP.
const historical={
  "ok": true,
  "code": "NEWS_RANKING",
  "revision": 2,
  "guest": true,
  "kind": "top",
  "ranking": {
    "source": "r4-frozen-top-ranking.v1",
    "mobile": false,
    "guest": true,
    "title": "排名前5的店舖",
    "pageRows": 5,
    "total": 1,
    "page": 0,
    "pageMax": 0,
    "start": 0,
    "end": 0,
    "pagePrev": -1,
    "pageNext": 0,
    "pageNumbers": [],
    "headings": [
      "點數",
      "店長",
      "職業",
      "店名　人氣",
      "本期銷售",
      "資金",
      "熟練",
      "商品 【創業時間】 評論"
    ],
    "mobileLabels": {},
    "detailLink": {
      "kind": "news-ranking",
      "t": 4
    },
    "rows": [
      {
        "shopId": 100,
        "rankPosition": 1,
        "rankChange": {
          "previousRank": null,
          "delta": null,
          "text": "(新)"
        },
        "point": 5010,
        "ownerName": "f56owner",
        "shopName": "f56 source shop",
        "icon": "3",
        "job": {
          "code": "",
          "name": "自由業"
        },
        "guild": null,
        "popularity": {
          "kind": "rank",
          "text": "50%",
          "percent": 50,
          "bar": {
            "filled": 50,
            "empty": 50
          }
        },
        "salesToday": 0,
        "salesTodayText": "\\0",
        "wealth": {
          "kind": "ceiling",
          "ceiling": 100000,
          "text": "10萬円以下"
        },
        "experiencePercent": 0,
        "showcase": [],
        "specialtyTypeId": null,
        "specialtyTypeName": null,
        "representative": null,
        "foundedText": "0小時",
        "comment": "",
        "wins": null,
        "shopLink": null
      }
    ]
  },
  "ownerInfo": null
};
const keys=Object.keys(historical.ranking.rows[0]).sort();
const decode=async wire=>{
 let calls=0;
 const client=createAccountEntryClient(async(path,options)=>{
  calls++;
  assert.equal(path,'/api/account/news-top/public');
  assert.equal(options.method,'GET');
  return new Response(JSON.stringify(wire),{status:200,headers:{'content-type':'application/json'}});
 });
 const result=await client.newsRanking({guest:true,kind:'top'});
 assert.equal(calls,1);
 return result;
};
test('C138 historical F106 TOP wire reproduces the exact F114 client rejection; one-field diagnostic is separate',async()=>{
 assert.equal(historical.ranking.mobile,false);
 assert.equal(Object.hasOwn(historical.ranking.rows[0],'mobile'),false);
 assert.equal(historical.ranking.rows[0].point,5010);
 const original=JSON.stringify(historical);
 const before=await decode(historical);
 assert.deepEqual(before,{kind:'unknown'});
 const diagnostic=structuredClone(historical);
 diagnostic.ranking.rows[0].mobile=false;
 const after=await decode(diagnostic);
 console.log('C138_DIAGNOSTIC '+JSON.stringify({historicalKeys:keys,actual:before.kind,oneFieldDiagnostic:after.kind}));
 assert.equal(after.kind,'ok','if still rejected, another gate also differs; do not weaken or invent a correction');
 assert.equal(after.revision,historical.revision);
 assert.deepEqual(after.ranking,diagnostic.ranking);
 assert.equal(after.ownerInfo,null);
 assert.equal(JSON.stringify(historical),original);
 const extra=structuredClone(diagnostic);extra.ranking.rows[0].unexpected=true;
 assert.deepEqual(await decode(extra),{kind:'unknown'});
 const wrong=structuredClone(diagnostic);wrong.ranking.rows[0].mobile=true;
 assert.deepEqual(await decode(wrong),{kind:'unknown'});
});
