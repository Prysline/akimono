# C109 raw CI evidence (2026-12-02 UTC+8)

Read full C108 handoff https://github.com/Prysline/akimono/pull/26#issuecomment-7318345789 and D98 handoff / supplement. Remote C head e95c450ea1751c883e42c9fe9f048fc9208c8a11, tree 43bf0b3784c946d63de2cbb2306b7e40dc5343ee; A49 8702e90a245783b3c8618add40f9217e199e57cb / f4b091edcf2ecf20e5fec24a515e14c166db6f9e; B 6e237fb9253e742cb463680c7a094c352cb0b135 / ce08255f0e580c965d8f08068603faf62d0f0989; D98 adf5f439721d207ae7e48415521120ac7de3fadd / 1a80df56fbf75ff0d1566ec37e5db229e3b34cfa; F53 0cc0267dad54541d5efcab71103ea4a9621e3c1f / 2f7a3e3a1da7630ac298f423fa15ccf421835115. Baseline 08fdd3b31ff130e66d0337360430fda3d73fdc8d / 9a6c0d5837042c276eda13f78394025016d332b5.

- D97 and D98 offline both fail 0/1 at line 86 before intended MAC check; expected STRICT_ACCOUNT_PAIR_REJECTED, actual PRIVATE_REAL_DIRECTORY_REQUIRED, source privateDir at migrate:125. Likely tampered copy fixture directory mode; actual mode not printed, root cause not yet proven. Do not weaken security/regex or claim positive migration. No observed data loss. D notified https://github.com/Prysline/akimono/pull/27#issuecomment-7350332872. Defer independent positive ACL/CAS/restart until exact fixed offline run succeeds. C101 authentication and C105 historical replay ID1->100 remain separate historical reds.
- C108 raw actual D/B/F pins, source oracles 3+40, exact F 4, independent 2/2 all no fail/skip; controlled transport and DOM only. Artifact 15514351634; no formal HTTP/real human acceptance.
- D98 39+13 source focus green including 301s normal/crossing; noncommittable planner, not live clock publication. B full includes exact 50-shop callback test, not formal target authority. A44/A49 source view and fiscal tests green, not HTTP. P4 natural cow skip remains missing evidence, not product defect nor passed. C94 #30 not rerun, P3 historical red retained.
- C103 merge checkout e4426f1006cc78026ca6aff008375ee43e31dac1 tree 78f439414a12bb9b4a206b896e6d63d9eedd87af; C106 merge 1d01d042d5e7a3be4c2a4d7b1dc3665d81145a40 tree 50c5eca557cfffaf6ccd853c3b416e94cf420f55; C108 merge 4513c4bf19f880bcac3bef8747b36da650b956b0 tree 43bf0b3784c946d63de2cbb2306b7e40dc5343ee; D97 merge 50127879765042b9b5c48a2b8b824542deeec02c tree 1719fb40e40b2f6bd5d969f3308613c22df7595f; A44 merge ad4d18a0ba5c10ac016ce0b9b120270f98de66d7 tree 74af5aecc8f40dd372b4b907c5c3d726d88d9fce; B merge 16600c7b7a9b09f1fcde683506751fcc033f465f tree ce08255f0e580c965d8f08068603faf62d0f0989 (actual Git commit metadata inspected). Full green does not supersede separate red.
- C110 added independent exact B source Perl oracle -> B projection -> F53 controlled DOM test; no formal HTTP, no browser/human; workflow pending until raw CI. No runtime changes.

## Raw executed output excerpts (timestamps retained; excludes ANSI-colored echoed commands)

### C108 source DTO — [run 46695629522, job 142814694093](https://github.com/Prysline/akimono/actions/runs/46695629522/job/142814694093)

```text
2026-12-01T16:53:03.7727631Z 4513c4bf19f880bcac3bef8747b36da650b956b0
2026-12-01T16:53:05.0040025Z a0d7b79ec0a729cd35f38449462a2fcb999aee0e
2026-12-01T16:53:06.1122325Z 2c5afad2ae00909502f64f3b2361dab13cba2041
2026-12-01T16:53:07.2840567Z d84516a636e54f0d2b5ef79fbf2a0d1da9fd3d90
2026-12-01T16:53:07.9032915Z 4513c4bf19f880bcac3bef8747b36da650b956b0
2026-12-01T16:53:07.9033407Z 43bf0b3784c946d63de2cbb2306b7e40dc5343ee
2026-12-01T16:53:07.9045382Z a0d7b79ec0a729cd35f38449462a2fcb999aee0e
2026-12-01T16:53:07.9046027Z 1719fb40e40b2f6bd5d969f3308613c22df7595f
2026-12-01T16:53:07.9062963Z 2c5afad2ae00909502f64f3b2361dab13cba2041
2026-12-01T16:53:07.9063599Z 4a285e715b56e536e6decafde2cfdb739b6e860e
2026-12-01T16:53:07.9077446Z d84516a636e54f0d2b5ef79fbf2a0d1da9fd3d90
2026-12-01T16:53:07.9078008Z 081343c23d759b67b49e12d06467ddf547b64653
2026-12-01T16:53:08.5176668Z # tests 3
2026-12-01T16:53:08.5178293Z # pass 3
2026-12-01T16:53:08.5178494Z # fail 0
2026-12-01T16:53:08.5178819Z # cancelled 0
2026-12-01T16:53:08.5179446Z # skipped 0
2026-12-01T16:53:08.9764074Z # tests 40
2026-12-01T16:53:08.9764467Z # pass 40
2026-12-01T16:53:08.9764925Z # fail 0
2026-12-01T16:53:08.9765125Z # cancelled 0
2026-12-01T16:53:08.9765330Z # skipped 0
2026-12-01T16:53:09.0800797Z # tests 4
2026-12-01T16:53:09.0801577Z # pass 4
2026-12-01T16:53:09.0812637Z # fail 0
2026-12-01T16:53:09.0812986Z # cancelled 0
2026-12-01T16:53:09.0813267Z # skipped 0
2026-12-01T16:53:09.0865153Z # fail 0
2026-12-01T16:53:09.0879116Z # skipped 0
2026-12-01T16:53:09.0890211Z # fail 0
2026-12-01T16:53:09.0900301Z # skipped 0
2026-12-01T16:53:09.0910103Z # fail 0
2026-12-01T16:53:09.0919939Z # skipped 0
2026-12-01T16:53:09.0929621Z # pass 4
2026-12-01T16:53:09.1961592Z # C108_BUY {"name":"normal","available":true,"options":[{"count":1,"label":"1"},{"count":10,"label":"10"},{"count":30,"label":"30（全部）"}],"reason":null}
2026-12-01T16:53:09.1963319Z # C108_BUY {"name":"duplicate","available":true,"options":[{"count":1,"label":"1（全部）"}],"reason":null}
2026-12-01T16:53:09.1964999Z # C108_BUY {"name":"cash","available":false,"options":[],"reason":"資金不足"}
2026-12-01T16:53:09.1966075Z # C108_BUY {"name":"time","available":false,"options":[],"reason":"所需時間不足"}
2026-12-01T16:53:09.1967219Z # C108_BUY {"name":"capacity","available":false,"options":[],"reason":"倉庫已滿"}
2026-12-01T16:53:09.1975960Z # C108_ARMY {"name":"start","unitPrice":1000,"hire":[1000,2500],"fire":[1000,2500],"canStart":true,"canJoin":false,"canDispatch":false,"committable":false}
2026-12-01T16:53:09.1977749Z # C108_ARMY {"name":"rebel","unitPrice":1500,"hire":[1000,2500],"fire":[1000,2500],"canStart":false,"canJoin":true,"canDispatch":true,"committable":false}
2026-12-01T16:53:09.1979475Z # C108_ARMY {"name":"riot","unitPrice":1500,"hire":[1000,2500],"fire":[1000,2500],"canStart":false,"canJoin":false,"canDispatch":false,"committable":false}
2026-12-01T16:53:09.1980451Z # C108_ARMY {"name":"debt","unitPrice":1000,"hire":[],"fire":[],"canStart":false,"canJoin":false,"canDispatch":false,"committable":false}
2026-12-01T16:53:09.1981659Z # C108_ARMY {"name":"zero","unitPrice":1000,"hire":[],"fire":[],"canStart":false,"canJoin":false,"canDispatch":false,"committable":false}
2026-12-01T16:53:09.1982786Z # C108_ARMY {"name":"decayed","unitPrice":1000,"hire":[],"fire":[1000,2000],"canStart":false,"canJoin":false,"canDispatch":false,"committable":false}
2026-12-01T16:53:09.1992806Z # tests 2
2026-12-01T16:53:09.2002554Z # pass 2
2026-12-01T16:53:09.2002755Z # fail 0
2026-12-01T16:53:09.2002980Z # cancelled 0
2026-12-01T16:53:09.2003206Z # skipped 0
2026-12-01T16:53:09.2060182Z # tests 2
2026-12-01T16:53:09.2071474Z # pass 2
2026-12-01T16:53:09.2082328Z # skipped 0
```

### D97 offline — [run 46694316474, job 142809959721](https://github.com/Prysline/akimono/actions/runs/46694316474/job/142809959721)

```text
2026-12-01T16:56:36.9155414Z a0d7b79ec0a729cd35f38449462a2fcb999aee0e
2026-12-01T16:56:38.0301498Z 721bf5b5ec5b1b2ab46b83c2a2899f0ac0a27e08
2026-12-01T16:56:38.7011344Z a0d7b79ec0a729cd35f38449462a2fcb999aee0e
2026-12-01T16:56:38.7011842Z 1719fb40e40b2f6bd5d969f3308613c22df7595f
2026-12-01T16:56:38.7024854Z 721bf5b5ec5b1b2ab46b83c2a2899f0ac0a27e08
2026-12-01T16:56:38.7025523Z 410b3058771c6bd2e9d27bc12ac9d5713b7fc2e2
2026-12-01T16:56:42.4109339Z not ok 1 - D97 exact D80 paid account fresh history migrates offline only after strict old and current replay
2026-12-01T16:56:42.4119172Z     The input did not match the regular expression /STRICT_ACCOUNT_PAIR_REJECTED/. Input:
2026-12-01T16:56:42.4120256Z     'Error: D96 PRIVATE_REAL_DIRECTORY_REQUIRED'
2026-12-01T16:56:42.4122444Z   error: 'D96 PRIVATE_REAL_DIRECTORY_REQUIRED'
2026-12-01T16:56:42.4127540Z     migrateD80FreshAccount (file:///home/runner/work/akimono/akimono/current/modern/scripts/migrate-d80-fresh-account.mjs:125:9)
2026-12-01T16:56:42.4129544Z     TestContext.<anonymous> (file:///home/runner/work/akimono/akimono/current/modern/tests/offline/d97-d80-migration.test.mjs:86:23)
2026-12-01T16:56:42.4138350Z     async TestContext.<anonymous> (file:///home/runner/work/akimono/akimono/current/modern/tests/offline/d97-d80-migration.test.mjs:86:2)
2026-12-01T16:56:42.4300688Z # tests 1
2026-12-01T16:56:42.4302526Z # pass 0
2026-12-01T16:56:42.4304953Z # fail 1
2026-12-01T16:56:42.4305871Z # cancelled 0
2026-12-01T16:56:42.4306827Z # skipped 0
```

### D98 offline — [run 46695917605, job 142815758406](https://github.com/Prysline/akimono/actions/runs/46695917605/job/142815758406)

```text
2026-12-01T16:57:49.5614496Z adf5f439721d207ae7e48415521120ac7de3fadd
2026-12-01T16:57:50.2746920Z 721bf5b5ec5b1b2ab46b83c2a2899f0ac0a27e08
2026-12-01T16:57:50.8777566Z adf5f439721d207ae7e48415521120ac7de3fadd
2026-12-01T16:57:50.8777943Z 1a80df56fbf75ff0d1566ec37e5db229e3b34cfa
2026-12-01T16:57:50.8787838Z 721bf5b5ec5b1b2ab46b83c2a2899f0ac0a27e08
2026-12-01T16:57:50.8788134Z 410b3058771c6bd2e9d27bc12ac9d5713b7fc2e2
2026-12-01T16:57:54.4797118Z not ok 1 - D97 exact D80 paid account fresh history migrates offline only after strict old and current replay
2026-12-01T16:57:54.4802110Z     The input did not match the regular expression /STRICT_ACCOUNT_PAIR_REJECTED/. Input:
2026-12-01T16:57:54.4803315Z     'Error: D96 PRIVATE_REAL_DIRECTORY_REQUIRED'
2026-12-01T16:57:54.4804481Z   error: 'D96 PRIVATE_REAL_DIRECTORY_REQUIRED'
2026-12-01T16:57:54.4806531Z     migrateD80FreshAccount (file:///home/runner/work/akimono/akimono/current/modern/scripts/migrate-d80-fresh-account.mjs:125:9)
2026-12-01T16:57:54.4807325Z     TestContext.<anonymous> (file:///home/runner/work/akimono/akimono/current/modern/tests/offline/d97-d80-migration.test.mjs:86:23)
2026-12-01T16:57:54.4810149Z     async TestContext.<anonymous> (file:///home/runner/work/akimono/akimono/current/modern/tests/offline/d97-d80-migration.test.mjs:86:2)
2026-12-01T16:57:54.4951729Z # tests 1
2026-12-01T16:57:54.4955001Z # pass 0
2026-12-01T16:57:54.4956040Z # fail 1
2026-12-01T16:57:54.4956666Z # cancelled 0
2026-12-01T16:57:54.4957066Z # skipped 0
```

### D98 stable — [run 46695917605, job 142815758527](https://github.com/Prysline/akimono/actions/runs/46695917605/job/142815758527)

```text
2026-12-01T16:59:07.9615272Z adf5f439721d207ae7e48415521120ac7de3fadd
2026-12-01T16:59:08.5447051Z adf5f439721d207ae7e48415521120ac7de3fadd
2026-12-01T16:59:08.5447591Z 1a80df56fbf75ff0d1566ec37e5db229e3b34cfa
2026-12-01T16:59:17.6201513Z ok 38 - D98 stable source normal Turn consumes exact 301 seconds with native Perl parity
2026-12-01T16:59:17.6204638Z ok 39 - D98 stable exact-second crossing retains one native hash and draw sequence
2026-12-01T16:59:17.6206435Z # tests 39
2026-12-01T16:59:17.6206921Z # pass 39
2026-12-01T16:59:17.6207162Z # fail 0
2026-12-01T16:59:17.6207398Z # cancelled 0
2026-12-01T16:59:17.6207647Z # skipped 0
```

### D98 EVENT — [run 46695917605, job 142815757806](https://github.com/Prysline/akimono/actions/runs/46695917605/job/142815757806)

```text
2026-12-01T16:57:46.7885600Z adf5f439721d207ae7e48415521120ac7de3fadd
2026-12-01T16:57:50.0470679Z adf5f439721d207ae7e48415521120ac7de3fadd
2026-12-01T16:57:50.0471401Z 1a80df56fbf75ff0d1566ec37e5db229e3b34cfa
2026-12-01T16:57:52.8206933Z # tests 13
2026-12-01T16:57:52.8207635Z # pass 13
2026-12-01T16:57:52.8208163Z # fail 0
2026-12-01T16:57:52.8208686Z # cancelled 0
2026-12-01T16:57:52.8209168Z # skipped 0
```

### D95 full — [run 46693305038, job 142806331002](https://github.com/Prysline/akimono/actions/runs/46693305038/job/142806331002)

```text
2026-12-01T16:37:06.2510102Z 71b627c24bc09e29db229a8691a6d393860f77a3
2026-12-01T16:48:25.6557033Z ok 645 - P4 actual cow mortality: save before replacing, reload, NEED denial, legal replacement # SKIP No cow death occurred in bounded real player experiment
2026-12-01T16:51:26.8508527Z # tests 1533
2026-12-01T16:51:26.8508685Z # pass 1532
2026-12-01T16:51:26.8508754Z # fail 0
2026-12-01T16:51:26.8508834Z # cancelled 0
2026-12-01T16:51:26.8508903Z # skipped 1
2026-12-01T16:51:48.0497241Z Files=88, Tests=2829, 16 wallclock secs ( 0.26 usr  0.13 sys +  9.51 cusr  1.65 csys = 11.55 CPU)
2026-12-01T16:51:48.0497573Z Result: PASS
```

### C103 full — [run 46693008473, job 142805259918](https://github.com/Prysline/akimono/actions/runs/46693008473/job/142805259918)

```text
2026-12-01T16:35:30.4756019Z e4426f1006cc78026ca6aff008375ee43e31dac1
2026-12-01T16:50:49.5278503Z ok 614 - P4 actual cow mortality: save before replacing, reload, NEED denial, legal replacement # SKIP No cow death occurred in bounded real player experiment
2026-12-01T16:53:53.4257495Z # tests 1350
2026-12-01T16:53:53.4257660Z # pass 1349
2026-12-01T16:53:53.4257740Z # fail 0
2026-12-01T16:53:53.4257825Z # cancelled 0
2026-12-01T16:53:53.4257912Z # skipped 1
2026-12-01T16:54:16.9512618Z Files=85, Tests=2456, 17 wallclock secs ( 0.27 usr  0.12 sys + 11.09 cusr  1.51 csys = 12.99 CPU)
2026-12-01T16:54:16.9513523Z Result: PASS
```

### C106 full — [run 46693869116, job 142808364005](https://github.com/Prysline/akimono/actions/runs/46693869116/job/142808364005)

```text
2026-12-01T16:53:58.1607611Z 1d01d042d5e7a3be4c2a4d7b1dc3665d81145a40
2026-12-01T17:05:28.6463402Z # tests 1350
2026-12-01T17:05:28.6463498Z # pass 1350
2026-12-01T17:05:28.6463543Z # fail 0
2026-12-01T17:05:28.6463595Z # cancelled 0
2026-12-01T17:05:28.6463645Z # skipped 0
2026-12-01T17:05:45.5326318Z Files=85, Tests=2456, 13 wallclock secs ( 0.13 usr  0.09 sys +  6.93 cusr  1.03 csys =  8.18 CPU)
2026-12-01T17:05:45.5326543Z Result: PASS
```

### C108 full — [run 46695628968, job 142814691018](https://github.com/Prysline/akimono/actions/runs/46695628968/job/142814691018)

```text
2026-12-01T16:56:47.0545202Z 4513c4bf19f880bcac3bef8747b36da650b956b0
2026-12-01T17:11:05.6729897Z ok 614 - P4 actual cow mortality: save before replacing, reload, NEED denial, legal replacement # SKIP No cow death occurred in bounded real player experiment
2026-12-01T17:15:03.9059654Z # tests 1350
2026-12-01T17:15:03.9059834Z # pass 1349
2026-12-01T17:15:03.9059927Z # fail 0
2026-12-01T17:15:03.9060024Z # cancelled 0
2026-12-01T17:15:03.9060108Z # skipped 1
2026-12-01T17:15:28.0397374Z Files=85, Tests=2456, 18 wallclock secs ( 0.25 usr  0.17 sys + 10.98 cusr  1.81 csys = 13.21 CPU)
2026-12-01T17:15:28.0398014Z Result: PASS
```

### D97 full — [run 46694335391, job 142810028665](https://github.com/Prysline/akimono/actions/runs/46694335391/job/142810028665)

```text
2026-12-01T16:50:22.2321009Z 50127879765042b9b5c48a2b8b824542deeec02c
2026-12-01T17:05:33.9520356Z # tests 1533
2026-12-01T17:05:33.9520514Z # pass 1533
2026-12-01T17:05:33.9520590Z # fail 0
2026-12-01T17:05:33.9520663Z # cancelled 0
2026-12-01T17:05:33.9520742Z # skipped 0
2026-12-01T17:05:54.4814118Z Files=88, Tests=2829, 15 wallclock secs ( 0.23 usr  0.13 sys +  9.14 cusr  1.54 csys = 11.04 CPU)
2026-12-01T17:05:54.4814466Z Result: PASS
```

### A44 full — [run 46695719403, job 142815022082](https://github.com/Prysline/akimono/actions/runs/46695719403/job/142815022082)

```text
2026-12-01T16:56:45.2107212Z ad4d18a0ba5c10ac016ce0b9b120270f98de66d7
2026-12-01T18:08:02.2566025Z ok 1147 - A44 frozen awards: cumulative stable sorting, full reversal, source labels, money and mobile/desktop helper differential
2026-12-01T18:08:02.2568835Z ok 1148 - A44 empty street, invalid rows and frozen source guard
2026-12-01T18:12:07.1225744Z # tests 1612
2026-12-01T18:12:07.1225889Z # pass 1612
2026-12-01T18:12:07.1225953Z # fail 0
2026-12-01T18:12:07.1226075Z # cancelled 0
2026-12-01T18:12:07.1226189Z # skipped 0
2026-12-01T18:12:27.9736083Z Files=94, Tests=2778, 15 wallclock secs ( 0.23 usr  0.14 sys +  9.42 cusr  1.59 csys = 11.38 CPU)
2026-12-01T18:12:27.9736430Z Result: PASS
```

### A49 full — [run 46794736728, job 143165911619](https://github.com/Prysline/akimono/actions/runs/46794736728/job/143165911619)

```text
2026-12-02T02:24:09.0571577Z 6bc1015869da83f7e2a00a5996c7091646da3a92
2026-12-02T03:26:04.8366248Z ok 1136 - A47 same-street market matches real Perl aggregation across shelves and shop rows
2026-12-02T03:26:04.8373249Z ok 1137 - A47 source ordering and 5/25 row pages are independent of product selector
2026-12-02T03:26:04.8385908Z ok 1138 - A48 original shop-c handler selectors, complete table rows, graph and pagination
2026-12-02T03:26:04.8393004Z ok 1139 - A48 exact GetMarketStatusGraph desktop, mobile and noimage boundary parity
2026-12-02T03:33:22.6562876Z ok 1151 - A44 frozen awards: cumulative stable sorting, full reversal, source labels, money and mobile/desktop helper differential
2026-12-02T03:33:22.6565524Z ok 1152 - A44 empty street, invalid rows and frozen source guard
2026-12-02T03:33:22.6568705Z ok 1153 - A45 ranking and source homepage preserve DataRead order, page bounds, source HTML and privacy
2026-12-02T03:33:22.6571244Z ok 1154 - A46 dignity uses descending source groups, persisted order, and omits zero
2026-12-02T03:33:22.6574071Z ok 1155 - A46 owner desktop rank, signed cash and available time match source header
2026-12-02T03:33:22.6586133Z ok 1159 - A49 inc-info authenticated fiscal read projection matches original owner HTML
2026-12-02T03:33:22.6588942Z ok 1160 - A49 inc-sc owner rows use original effective tax and stock/link gates
2026-12-02T03:34:33.9570993Z # tests 1621
2026-12-02T03:34:33.9571143Z # pass 1621
2026-12-02T03:34:33.9571216Z # fail 0
2026-12-02T03:34:33.9571295Z # cancelled 0
2026-12-02T03:34:33.9571362Z # skipped 0
2026-12-02T03:34:55.0921496Z Files=94, Tests=2778, 16 wallclock secs ( 0.23 usr  0.14 sys +  9.49 cusr  1.60 csys = 11.46 CPU)
2026-12-02T03:34:55.0921908Z Result: PASS
```

### B full — [run 46695603630, job 142814601052](https://github.com/Prysline/akimono/actions/runs/46695603630/job/142814601052)

```text
2026-12-01T16:51:18.0685059Z 16600c7b7a9b09f1fcde683506751fcc033f465f
2026-12-01T17:37:46.6312921Z ok 1529 - R4 target callbacks preserve complete standard-street shop order and targets past the old 12-shop scope
2026-12-01T17:37:46.6762451Z # tests 1796
2026-12-01T17:37:46.6762626Z # pass 1796
2026-12-01T17:37:46.6762713Z # fail 0
2026-12-01T17:37:46.6762803Z # cancelled 0
2026-12-01T17:37:46.6762886Z # skipped 0
2026-12-01T17:38:13.9037040Z Files=98, Tests=3273, 19 wallclock secs ( 0.40 usr  0.19 sys + 13.17 cusr  2.07 csys = 15.83 CPU)
2026-12-01T17:38:13.9037497Z Result: PASS
```

### B focused — [run 46695603689, job 142814601619](https://github.com/Prysline/akimono/actions/runs/46695603689/job/142814601619)

```text
2026-12-01T16:51:00.4825794Z 6e237fb9253e742cb463680c7a094c352cb0b135
2026-12-01T16:51:01.2082599Z 6e237fb9253e742cb463680c7a094c352cb0b135
2026-12-01T16:51:01.2094116Z ce08255f0e580c965d8f08068603faf62d0f0989
2026-12-01T16:51:05.5912878Z # tests 50
2026-12-01T16:51:05.5913578Z # pass 50
2026-12-01T16:51:05.5913920Z # fail 0
2026-12-01T16:51:05.5914257Z # cancelled 0
2026-12-01T16:51:05.5914613Z # skipped 0
```
