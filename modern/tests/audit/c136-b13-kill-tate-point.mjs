// C136 fixed historical B13 source-arithmetic diagnostic, not a replay or new world.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=resolve(process.argv[2]??'target');
const pins={
 'custom/inc-item-data.cgi':'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',
 'modern/tests/original-perl/inc-func.cgi':'e7a8add7b0291901e71fe797783b664dff1568a0',
 'modern/tests/original-perl/use.cgi':'1bf4537cc41e344c144d840d43175c4c232765bb',
 'modern/tests/original-perl/period.cgi':'6183e88e9dd69a16606a1064c8084e9a1411dbd5',
 'modern/tests/r4-normal-commerce-high-point-http.test.mjs':'43eb0b70be7fb0cbcf734c191c5da9f697a45942',
 'modern/tests/support/p3-genuine-v2-player.mjs':'a7c20398b3ee93bd3747ec09b928b4bd1610f6d5'
};
const src={};
for(const [p,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,p));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,p);
 src[p]=bytes.toString('utf8');
}
// Exact JSON from B13 Full run47179275710/job144513655033, test1344 only.
const diagnostics=[
  {
    "point": 9957,
    "rank": 6315,
    "money": 549444,
    "profitstock": 56754,
    "saletoday": 241200,
    "taxtoday": 2387,
    "paytoday": 49007,
    "period": 2,
    "clock": 1796613506,
    "remaining": 52,
    "exp": {
      "9": 209,
      "12": 523,
      "16": 383,
      "17": 494,
      "21": 200,
      "37": 42
    },
    "stock": [
      [
        40,
        105
      ],
      [
        57,
        62
      ],
      [
        45,
        85
      ],
      [
        51,
        129
      ]
    ],
    "book": 0,
    "gross": 617400,
    "tax": 6125,
    "saleCount": 525,
    "steps": 0,
    "bestPoint": 9957
  },
  {
    "point": 8679,
    "rank": 6471,
    "money": 552627,
    "profitstock": 108683,
    "saletoday": 2400,
    "taxtoday": 23,
    "paytoday": 70261,
    "period": 3,
    "clock": 1796634446,
    "remaining": 7215,
    "exp": {
      "9": 192,
      "12": 525,
      "16": 412,
      "17": 535,
      "21": 183,
      "37": 35
    },
    "stock": [
      [
        40,
        92
      ],
      [
        57,
        109
      ],
      [
        45,
        117
      ],
      [
        51,
        87
      ]
    ],
    "book": 1,
    "gross": 742080,
    "tax": 7361,
    "saleCount": 641,
    "steps": 6,
    "bestPoint": 10837
  },
  {
    "point": 13143,
    "rank": 6825,
    "money": 1244856,
    "profitstock": 233777,
    "saletoday": 1860,
    "taxtoday": 18,
    "paytoday": 79808,
    "period": 4,
    "clock": 1796764046,
    "remaining": 72771,
    "exp": {
      "9": 176,
      "12": 827,
      "16": 721,
      "17": 724,
      "21": 168,
      "37": 28
    },
    "stock": [
      [
        40,
        93
      ],
      [
        57,
        114
      ],
      [
        45,
        118
      ],
      [
        51,
        126
      ]
    ],
    "book": 1,
    "gross": 1420860,
    "tax": 14104,
    "saleCount": 1261,
    "steps": 51,
    "bestPoint": 17069
  },
  {
    "point": 14194,
    "rank": 6510,
    "money": 1721177,
    "profitstock": 297070,
    "saletoday": 960,
    "taxtoday": 9,
    "paytoday": 83926,
    "period": 5,
    "clock": 1796893646,
    "remaining": 168447,
    "exp": {
      "9": 161,
      "12": 935,
      "16": 899,
      "17": 902,
      "21": 153,
      "37": 22
    },
    "stock": [
      [
        40,
        70
      ],
      [
        57,
        115
      ],
      [
        45,
        98
      ],
      [
        51,
        82
      ]
    ],
    "book": 1,
    "gross": 1986720,
    "tax": 19717,
    "saleCount": 1769,
    "steps": 94,
    "bestPoint": 18715
  },
  {
    "point": 14328,
    "rank": 6290,
    "money": 2138223,
    "profitstock": 328644,
    "saletoday": 3300,
    "taxtoday": 32,
    "paytoday": 87388,
    "period": 6,
    "clock": 1797023246,
    "remaining": 258600,
    "exp": {
      "9": 147,
      "12": 935,
      "16": 935,
      "17": 935,
      "21": 139,
      "37": 16
    },
    "stock": [
      [
        40,
        83
      ],
      [
        57,
        128
      ],
      [
        45,
        60
      ],
      [
        51,
        83
      ]
    ],
    "book": 1,
    "gross": 2511060,
    "tax": 24918,
    "saleCount": 2249,
    "steps": 137,
    "bestPoint": 18932
  },
  {
    "point": 16865,
    "rank": 7106,
    "money": 2586481,
    "profitstock": 361106,
    "saletoday": 900,
    "taxtoday": 9,
    "paytoday": 89838,
    "period": 7,
    "clock": 1797152846,
    "remaining": 266400,
    "exp": {
      "9": 134,
      "12": 935,
      "16": 935,
      "17": 935,
      "21": 126,
      "37": 11
    },
    "stock": [
      [
        40,
        82
      ],
      [
        57,
        104
      ],
      [
        45,
        122
      ],
      [
        51,
        109
      ]
    ],
    "book": 1,
    "gross": 3054540,
    "tax": 30302,
    "saleCount": 2751,
    "steps": 181,
    "bestPoint": 19309
  },
  {
    "point": 14861,
    "rank": 6272,
    "money": 2983698,
    "profitstock": 373245,
    "saletoday": 2340,
    "taxtoday": 23,
    "paytoday": 98757,
    "period": 8,
    "clock": 1797282446,
    "remaining": 273600,
    "exp": {
      "9": 121,
      "12": 935,
      "16": 935,
      "17": 935,
      "21": 114,
      "37": 6
    },
    "stock": [
      [
        40,
        89
      ],
      [
        57,
        67
      ],
      [
        45,
        64
      ],
      [
        51,
        110
      ]
    ],
    "book": 1,
    "gross": 3555480,
    "tax": 35268,
    "saleCount": 3201,
    "steps": 222,
    "bestPoint": 19862
  },
  {
    "point": 13791,
    "rank": 6042,
    "money": 3316422,
    "profitstock": 364849,
    "saletoday": 2340,
    "taxtoday": 23,
    "paytoday": 101353,
    "period": 9,
    "clock": 1797412046,
    "remaining": 262800,
    "exp": {
      "9": 109,
      "12": 935,
      "16": 935,
      "17": 935,
      "21": 103,
      "37": 1
    },
    "stock": [
      [
        40,
        96
      ],
      [
        57,
        63
      ],
      [
        45,
        73
      ],
      [
        51,
        138
      ]
    ],
    "book": 1,
    "gross": 3993900,
    "tax": 39611,
    "saleCount": 3602,
    "steps": 264,
    "bestPoint": 19862
  },
  {
    "point": 12763,
    "rank": 5813,
    "money": 3634834,
    "profitstock": 354333,
    "saletoday": 0,
    "taxtoday": 0,
    "paytoday": 99218,
    "period": 10,
    "clock": 1797541646,
    "remaining": 273000,
    "exp": {
      "9": 98,
      "12": 935,
      "16": 935,
      "17": 935,
      "21": 92
    },
    "stock": [
      [
        40,
        123
      ],
      [
        57,
        109
      ],
      [
        45,
        103
      ],
      [
        51,
        81
      ]
    ],
    "book": 1,
    "gross": 4415700,
    "tax": 43781,
    "saleCount": 3987,
    "steps": 306,
    "bestPoint": 19862
  },
  {
    "point": 12763,
    "rank": 5987,
    "money": 3957641,
    "profitstock": 346590,
    "saletoday": 2340,
    "taxtoday": 23,
    "paytoday": 97907,
    "period": 11,
    "clock": 1797671246,
    "remaining": 280800,
    "exp": {
      "9": 88,
      "12": 935,
      "16": 935,
      "17": 935,
      "21": 82
    },
    "stock": [
      [
        40,
        86
      ],
      [
        57,
        94
      ],
      [
        45,
        116
      ],
      [
        51,
        95
      ]
    ],
    "book": 1,
    "gross": 4840620,
    "tax": 47987,
    "saleCount": 4380,
    "steps": 347,
    "bestPoint": 19862
  },
  {
    "point": 11824,
    "rank": 5828,
    "money": 4335968,
    "profitstock": 331360,
    "saletoday": 960,
    "taxtoday": 9,
    "paytoday": 100096,
    "period": 12,
    "clock": 1797800846,
    "remaining": 263700,
    "exp": {
      "9": 78,
      "12": 935,
      "16": 935,
      "17": 935,
      "21": 73
    },
    "stock": [
      [
        40,
        109
      ],
      [
        57,
        78
      ],
      [
        45,
        126
      ],
      [
        51,
        123
      ]
    ],
    "book": 1,
    "gross": 5222820,
    "tax": 51764,
    "saleCount": 4732,
    "steps": 389,
    "bestPoint": 19862
  },
  {
    "point": 12053,
    "rank": 5855,
    "money": 4716010,
    "profitstock": 344906,
    "saletoday": 2340,
    "taxtoday": 23,
    "paytoday": 102153,
    "period": 13,
    "clock": 1797930446,
    "remaining": 265800,
    "exp": {
      "9": 69,
      "12": 935,
      "16": 935,
      "17": 935,
      "21": 64
    },
    "stock": [
      [
        40,
        125
      ],
      [
        57,
        96
      ],
      [
        45,
        80
      ],
      [
        51,
        75
      ]
    ],
    "book": 1,
    "gross": 5709840,
    "tax": 56589,
    "saleCount": 5179,
    "steps": 431,
    "bestPoint": 19862
  }
];
const terminal={
  "point": 13498,
  "rank": 5668,
  "money": 4940925,
  "profitstock": 344906,
  "saletoday": 229500,
  "taxtoday": 2268,
  "paytoday": 102153,
  "period": 13,
  "clock": 1798002446,
  "remaining": 290688,
  "exp": {
    "9": 69,
    "12": 1000,
    "16": 1000,
    "17": 1000,
    "21": 64
  },
  "stock": [
    [
      40,
      103
    ],
    [
      57,
      109
    ],
    [
      45,
      94
    ],
    [
      51,
      90
    ]
  ],
  "book": 1,
  "gross": 5937000,
  "tax": 58834,
  "saleCount": 5381,
  "steps": 455,
  "bestPoint": 19862
};
test('C136 B13 frozen GetDTPoint historical ledger and source #65/2 preconditions (conditional solo rankingcount, no new world)',()=>{
 const perl=src['modern/tests/original-perl/inc-func.cgi'].match(/^sub GetDTPoint\r?\n\{[\s\S]*?^\}/m)?.[0];
 assert.ok(perl,'unchanged frozen Perl subroutine');
 const dsl=src['custom/inc-item-data.cgi'];
 const action=dsl.indexOf('散佈關於商品的謠言');
 assert.ok(action>0);
 const use=dsl.slice(dsl.lastIndexOf('@@use',action),dsl.indexOf('@@event',action));
 const time=Number(use.match(/^\s*time\s+(\d+)h\s*$/m)?.[1])*3600;
 const price=Number(use.match(/^\s*price\s+(\d+)\s*$/m)?.[1]);
 const need=Number(use.match(/^\s*needpoint\s+(\d+)\s*$/m)?.[1]);
 assert.equal(time,57600);assert.equal(price,50000);assert.equal(need,20000);
 assert.match(use,/use\s+1\s+禁斷之書/);
 assert.match(use,/8\*60\*60/);
 assert.ok(src['modern/tests/original-perl/use.cgi'].includes('$DT->{point} < $USE->{needpoint}'));
 assert.ok(src['modern/tests/original-perl/period.cgi'].includes('$DT[0]->{rankingcount}++'));
 const harness=src['modern/tests/r4-normal-commerce-high-point-http.test.mjs'];
 assert.ok(harness.includes('maxSteps=700,maxPeriods=12'));
 assert.ok(harness.includes('p.state.world.nowSeconds-startClock<=maxPeriods*129600'));
 assert.ok(harness.indexOf('await ready(2,4*600);')<harness.indexOf('const done=await p.use(65,2);'));
 assert.equal(diagnostics.length,12);assert.equal(terminal.steps,455);
 assert.ok(terminal.steps<700);assert.equal(terminal.bestPoint,19862);
 assert.ok(terminal.bestPoint<need);assert.ok(terminal.point<need);
 assert.equal(terminal.book,1);assert.ok(terminal.money>=price);
 assert.ok(terminal.remaining>=time+4*600);
 // rankingcount is not in the raw snapshot: explicitly test the solo-top
 // hypothesis (one top win per settled period), not a recovered history.
 const rows=[...diagnostics,terminal];
 const input=rows.map(r=>({...r,rankingcount:r.period}));
 const points=JSON.parse(execFileSync('perl',['-MJSON::PP','-e',perl+'\nmy $rows=decode_json(do {local $/; <STDIN>}); print encode_json([map {GetDTPoint($_)} @$rows]);'],{input:JSON.stringify(input),encoding:'utf8',timeout:10000}));
 assert.equal(points.length,rows.length);
 for(let i=0;i<rows.length;i++){
  const r=rows[i];
  console.log('C136_B13_LEDGER '+JSON.stringify({period:r.period,rankingcountHypothesis:r.period,loggedPoint:r.point,perlPoint:points[i],bestPoint:r.bestPoint,book:r.book,remaining:r.remaining}));
  assert.equal(points[i],r.point,'conditional solo rankingcount=period source consistency at '+r.clock);
 }
 console.log('C136_B13_TERMINAL '+JSON.stringify({point:terminal.point,bestPoint:terminal.bestPoint,requiredPoint:need,money:terminal.money,book:terminal.book,remaining:terminal.remaining,requiredSeconds:time+2400,steps:terminal.steps,stepLimit:700,elapsedLimitSeconds:12*129600,activationReached:false,rankingcountDirectlyLogged:false}));
});
