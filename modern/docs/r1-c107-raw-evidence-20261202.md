# C107 — independent raw CI evidence (2026-12-02 UTC+8)

C106 exact 1f8be206707c71d0d6c314c6d0382fcd1587e570 / 50c5eca557cfffaf6ccd853c3b416e94cf420f55. Formal baseline 08fdd3b31ff130e66d0337360430fda3d73fdc8d. Full C106 handoff read: https://github.com/Prysline/akimono/pull/26#issuecomment-7318050140.

## Conclusions
- C105 twice: fixed controlled identity, every tested slot authentication and disk verification pass. D70 before/after 2/2 each, D71 0/2, D71 native 3/3. Each discard-bearing slot fails full-world replay; log row 0 oldOwnerId=1/newOwnerId=100, sameOtherColumns=true. Non-discard gen3 replays. after-discard gen4→3 fallback, after-password gen5→null rejection. Source inventory and slot bytes preserved. This is historical replay incompatibility, independent of C101 actual runtime identity gate; not an audit fixture error. No compatibility acceptance, no downgrade/overwrite authorization. D notified https://github.com/Prysline/akimono/pull/27#issuecomment-7318190838.
- C104 exact D94 4f07d6c24a69e5fbb9ad09c9fa1c9bdb22bc7b08 / 7b3a5592a8c7d3b9cad1925f043a326927a8545e and F49 2b26f1d3b8cbb8b59be250cd541ab315b5162d76 / c39f933094617726d70d2e7cc82b9c7edbae01aa: actual D94 served UI/Chromium, 10 POST, revision10, price14851, shelves2; F49 exact live client reads DTO, not F49 renderer served or human acceptance.
- C106 D95 1166193278b1fe0ae3ca4703340ab547a1aca3a0 / 16335e88ba9f44cc91d916c12fbf138323abdd98, F50 e2f3979af81d3a1e7fff796da92569e74c5a8544 / c2f1990ecd21185fdfb196ceedba066f17f6bb4c: actual D95 server + served client, D95 original 2/2 and byte-identical F50 test copy 2/2, zero skips. Prior D94 red preserved; fixture corrected using legal source acquisitions, not runtime threshold modification.
- Remote snapshot A43 f365dc7222774b54235976901f94ab2ce9059d9f/tree428084eba95dd38fe7500a7b9563a99cb323faa0; B 2c5afad2ae00909502f64f3b2361dab13cba2041/tree4a285e715b56e536e6decafde2cfdb739b6e860e; D97 a0d7b79ec0a729cd35f38449462a2fcb999aee0e/tree1719fb40e40b2f6bd5d969f3308613c22df7595f; F52 d84516a636e54f0d2b5ef79fbf2a0d1da9fd3d90/tree081343c23d759b67b49e12d06467ddf547b64653. D96/97 offline migration source read: fresh history only, same environment, exact old proof and target replay before new MAC in separate destination, refuses divergent replay/compacted history. No actual cross-version success established yet. D97 full queued at lookup; D95 full in progress, F51/52 direct runs absent. C94 no duplicate sample; C87/P3 and F40/P4 historical classifications retained.

## Raw executed-output excerpts (not echoed command source)

### C105 original — [run 46693577325/job 142807309397](https://github.com/Prysline/akimono/actions/runs/46693577325/job/142807309397)

```text
2026-12-01T16:40:01.7002174Z HEAD is now at 82a85dc D71 attribute discard source log to actual stable owner ID
2026-12-01T16:40:08.1905547Z HEAD is now at 35046c6 D70 integrate A42 command-local demand carry in reviewed market crossing
2026-12-01T16:40:09.6932382Z ok 1 - D68 stable ID100 source discard requires owner session, preserves source header and replays durable history
2026-12-01T16:40:09.7021779Z # tests 1
2026-12-01T16:40:09.7022256Z # pass 1
2026-12-01T16:40:09.7022513Z # fail 0
2026-12-01T16:40:09.7024006Z # skipped 0
2026-12-01T16:40:09.9778700Z ok 1 - C105 account old save after-discard
2026-12-01T16:40:09.9787261Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-discard","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:09.9788340Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-discard","slot":"world-b.json","generation":3,"authentication":true,"diskVerification":true,"hasDiscard":false,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:09.9789668Z # C105_ACCOUNT_HISTORY {"reader":"D70","sample":"after-discard","classification":"latest-exact","expectedGeneration":4,"loadedGeneration":4,"recoveryWarning":false,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:40:10.1096525Z ok 2 - C105 account old save after-password
2026-12-01T16:40:10.1099295Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-password","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:10.1100791Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-password","slot":"world-b.json","generation":5,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:10.1102469Z # C105_ACCOUNT_HISTORY {"reader":"D70","sample":"after-password","classification":"latest-exact","expectedGeneration":5,"loadedGeneration":5,"recoveryWarning":false,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:40:10.1183653Z # tests 2
2026-12-01T16:40:10.1184376Z # pass 2
2026-12-01T16:40:10.1184713Z # fail 0
2026-12-01T16:40:10.1185578Z # skipped 0
2026-12-01T16:40:10.3946490Z not ok 1 - C105 account old save after-discard
2026-12-01T16:40:10.3953279Z   expected: 'latest-exact'
2026-12-01T16:40:10.3953647Z   actual: 'older-generation-fallback'
2026-12-01T16:40:10.3958157Z # C105_REPLAY_GATE {"reader":"D71","sample":"after-discard","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":false,"reason":"full-world-replay-differs","logDelta":[{"index":0,"oldOwnerId":1,"newOwnerId":100,"sameOtherColumns":true}]}
2026-12-01T16:40:10.3959506Z # C105_REPLAY_GATE {"reader":"D71","sample":"after-discard","slot":"world-b.json","generation":3,"authentication":true,"diskVerification":true,"hasDiscard":false,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:10.3960852Z # C105_ACCOUNT_HISTORY {"reader":"D71","sample":"after-discard","classification":"older-generation-fallback","expectedGeneration":4,"loadedGeneration":3,"recoveryWarning":true,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:40:10.5266791Z not ok 2 - C105 account old save after-password
2026-12-01T16:40:10.5272182Z   expected: 'latest-exact'
2026-12-01T16:40:10.5272459Z   actual: 'load-rejected'
2026-12-01T16:40:10.5275774Z # C105_REPLAY_GATE {"reader":"D71","sample":"after-password","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":false,"reason":"full-world-replay-differs","logDelta":[{"index":0,"oldOwnerId":1,"newOwnerId":100,"sameOtherColumns":true}]}
2026-12-01T16:40:10.5277356Z # C105_REPLAY_GATE {"reader":"D71","sample":"after-password","slot":"world-b.json","generation":5,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":false,"reason":"full-world-replay-differs","logDelta":[{"index":0,"oldOwnerId":1,"newOwnerId":100,"sameOtherColumns":true}]}
2026-12-01T16:40:10.5278899Z # C105_ACCOUNT_HISTORY {"reader":"D71","sample":"after-password","classification":"load-rejected","expectedGeneration":5,"loadedGeneration":null,"recoveryWarning":true,"unreadable":true,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:40:10.5354416Z # tests 2
2026-12-01T16:40:10.5355277Z # pass 0
2026-12-01T16:40:10.5355534Z # fail 2
2026-12-01T16:40:10.5356202Z # skipped 0
2026-12-01T16:40:10.8191558Z ok 1 - C105 account old save after-discard
2026-12-01T16:40:10.8197204Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-discard","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:10.8198429Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-discard","slot":"world-b.json","generation":3,"authentication":true,"diskVerification":true,"hasDiscard":false,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:10.8199896Z # C105_ACCOUNT_HISTORY {"reader":"D70","sample":"after-discard","classification":"latest-exact","expectedGeneration":4,"loadedGeneration":4,"recoveryWarning":false,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:40:10.9521232Z ok 2 - C105 account old save after-password
2026-12-01T16:40:10.9524471Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-password","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:10.9526021Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-password","slot":"world-b.json","generation":5,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:40:10.9527393Z # C105_ACCOUNT_HISTORY {"reader":"D70","sample":"after-password","classification":"latest-exact","expectedGeneration":5,"loadedGeneration":5,"recoveryWarning":false,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:40:10.9610230Z # tests 2
2026-12-01T16:40:10.9610893Z # pass 2
2026-12-01T16:40:10.9611190Z # fail 0
2026-12-01T16:40:10.9611646Z # skipped 0
2026-12-01T16:40:12.1439043Z ok 1 - D67 registration uses source nextid100, private KDF and directory gates, durable replay and stable login/repass
2026-12-01T16:40:13.2355891Z ok 2 - D68 stable ID100 source discard requires owner session, preserves source header and replays durable history
2026-12-01T16:40:14.4278209Z ok 3 - D69 stable ID100 source sweep consumes stored action time and replays owner-authorized discard/sweep
2026-12-01T16:40:14.4361338Z # tests 3
2026-12-01T16:40:14.4362047Z # pass 3
2026-12-01T16:40:14.4362315Z # fail 0
2026-12-01T16:40:14.4362832Z # skipped 0
```

### C105 repeat — [run 46693868971/job 142808362641](https://github.com/Prysline/akimono/actions/runs/46693868971/job/142808362641)

```text
2026-12-01T16:42:43.9725552Z HEAD is now at 82a85dc D71 attribute discard source log to actual stable owner ID
2026-12-01T16:42:50.4646367Z HEAD is now at 35046c6 D70 integrate A42 command-local demand carry in reviewed market crossing
2026-12-01T16:42:51.9611291Z ok 1 - D68 stable ID100 source discard requires owner session, preserves source header and replays durable history
2026-12-01T16:42:51.9702946Z # tests 1
2026-12-01T16:42:51.9705568Z # pass 1
2026-12-01T16:42:51.9705858Z # fail 0
2026-12-01T16:42:51.9706492Z # skipped 0
2026-12-01T16:42:52.2489132Z ok 1 - C105 account old save after-discard
2026-12-01T16:42:52.2491314Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-discard","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:52.2492693Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-discard","slot":"world-b.json","generation":3,"authentication":true,"diskVerification":true,"hasDiscard":false,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:52.2494542Z # C105_ACCOUNT_HISTORY {"reader":"D70","sample":"after-discard","classification":"latest-exact","expectedGeneration":4,"loadedGeneration":4,"recoveryWarning":false,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:42:52.3837211Z ok 2 - C105 account old save after-password
2026-12-01T16:42:52.3843574Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-password","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:52.3845469Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-password","slot":"world-b.json","generation":5,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:52.3847758Z # C105_ACCOUNT_HISTORY {"reader":"D70","sample":"after-password","classification":"latest-exact","expectedGeneration":5,"loadedGeneration":5,"recoveryWarning":false,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:42:52.3921713Z # tests 2
2026-12-01T16:42:52.3922233Z # pass 2
2026-12-01T16:42:52.3922476Z # fail 0
2026-12-01T16:42:52.3922998Z # skipped 0
2026-12-01T16:42:52.6721097Z not ok 1 - C105 account old save after-discard
2026-12-01T16:42:52.6728186Z   expected: 'latest-exact'
2026-12-01T16:42:52.6728591Z   actual: 'older-generation-fallback'
2026-12-01T16:42:52.6732698Z # C105_REPLAY_GATE {"reader":"D71","sample":"after-discard","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":false,"reason":"full-world-replay-differs","logDelta":[{"index":0,"oldOwnerId":1,"newOwnerId":100,"sameOtherColumns":true}]}
2026-12-01T16:42:52.6734805Z # C105_REPLAY_GATE {"reader":"D71","sample":"after-discard","slot":"world-b.json","generation":3,"authentication":true,"diskVerification":true,"hasDiscard":false,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:52.6736978Z # C105_ACCOUNT_HISTORY {"reader":"D71","sample":"after-discard","classification":"older-generation-fallback","expectedGeneration":4,"loadedGeneration":3,"recoveryWarning":true,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:42:52.8021069Z not ok 2 - C105 account old save after-password
2026-12-01T16:42:52.8026481Z   expected: 'latest-exact'
2026-12-01T16:42:52.8026750Z   actual: 'load-rejected'
2026-12-01T16:42:52.8030017Z # C105_REPLAY_GATE {"reader":"D71","sample":"after-password","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":false,"reason":"full-world-replay-differs","logDelta":[{"index":0,"oldOwnerId":1,"newOwnerId":100,"sameOtherColumns":true}]}
2026-12-01T16:42:52.8031722Z # C105_REPLAY_GATE {"reader":"D71","sample":"after-password","slot":"world-b.json","generation":5,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":false,"reason":"full-world-replay-differs","logDelta":[{"index":0,"oldOwnerId":1,"newOwnerId":100,"sameOtherColumns":true}]}
2026-12-01T16:42:52.8033311Z # C105_ACCOUNT_HISTORY {"reader":"D71","sample":"after-password","classification":"load-rejected","expectedGeneration":5,"loadedGeneration":null,"recoveryWarning":true,"unreadable":true,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:42:52.8106931Z # tests 2
2026-12-01T16:42:52.8107378Z # pass 0
2026-12-01T16:42:52.8107591Z # fail 2
2026-12-01T16:42:52.8119534Z # skipped 0
2026-12-01T16:42:53.0834626Z ok 1 - C105 account old save after-discard
2026-12-01T16:42:53.0837957Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-discard","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:53.0839976Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-discard","slot":"world-b.json","generation":3,"authentication":true,"diskVerification":true,"hasDiscard":false,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:53.0841853Z # C105_ACCOUNT_HISTORY {"reader":"D70","sample":"after-discard","classification":"latest-exact","expectedGeneration":4,"loadedGeneration":4,"recoveryWarning":false,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:42:53.2142037Z ok 2 - C105 account old save after-password
2026-12-01T16:42:53.2145651Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-password","slot":"world-a.json","generation":4,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:53.2147293Z # C105_REPLAY_GATE {"reader":"D70","sample":"after-password","slot":"world-b.json","generation":5,"authentication":true,"diskVerification":true,"hasDiscard":true,"replayOk":true,"reason":null,"logDelta":[]}
2026-12-01T16:42:53.2148790Z # C105_ACCOUNT_HISTORY {"reader":"D70","sample":"after-password","classification":"latest-exact","expectedGeneration":5,"loadedGeneration":5,"recoveryWarning":false,"unreadable":false,"slotBytesPreserved":true,"sourceInventoryPreserved":true,"formalCompatibilityDecision":false}
2026-12-01T16:42:53.2246081Z # tests 2
2026-12-01T16:42:53.2246754Z # pass 2
2026-12-01T16:42:53.2247050Z # fail 0
2026-12-01T16:42:53.2247708Z # skipped 0
2026-12-01T16:42:54.4123089Z ok 1 - D67 registration uses source nextid100, private KDF and directory gates, durable replay and stable login/repass
2026-12-01T16:42:55.5010565Z ok 2 - D68 stable ID100 source discard requires owner session, preserves source header and replays durable history
2026-12-01T16:42:56.6878469Z ok 3 - D69 stable ID100 source sweep consumes stored action time and replays owner-authorized discard/sweep
2026-12-01T16:42:56.6971304Z # tests 3
2026-12-01T16:42:56.6971903Z # pass 3
2026-12-01T16:42:56.6972129Z # fail 0
2026-12-01T16:42:56.6972610Z # skipped 0
```

### C104 — [run 46693339869/job 142806455698](https://github.com/Prysline/akimono/actions/runs/46693339869/job/142806455698)

```text
2026-12-01T16:42:14.6745857Z HEAD is now at 4f07d6c D94 regress C101 runtime identity authentication without migration bypass
2026-12-01T16:42:15.3104198Z HEAD is now at 2b26f1d F49 require consistent D85 owner clock in stable account commerce
2026-12-01T16:43:01.8045851Z C104 ACTUAL_COMMERCE_HTTP {"revision":10,"posts":10,"positivePrice":14851,"shelves":2,"staticTransport":"actual-D94-http","formalStaticServing":true,"exactF49LiveClient":true,"formalPlayerAcceptance":false}
2026-12-01T16:43:02.8344492Z Artifact c104-f49-d94-account-browser.zip successfully finalized. Artifact ID 15512334057
2026-12-01T16:43:02.8345423Z Artifact c104-f49-d94-account-browser has been successfully uploaded! Final size is 303 bytes. Artifact ID is 15512334057
```

### C106 — [run 46693869083/job 142808362646](https://github.com/Prysline/akimono/actions/runs/46693869083/job/142808362646)

```text
2026-12-01T16:41:19.5847568Z HEAD is now at 1166193 D95 correct legal sweep setup and assert original discard clamp
2026-12-01T16:41:20.8655370Z HEAD is now at e2f3979 F50 preserve D93 HTTP regression and correct D92 source sweep setup
2026-12-01T16:41:23.5607195Z ok 1 - D92 served F39 client uses real account HTTP sweep, receipt, stale revision and source clock
2026-12-01T16:41:25.4152128Z ok 2 - D93 served F40/F41 client uses real account market, USE, warehouse and showcase contracts
2026-12-01T16:41:25.4235162Z # tests 2
2026-12-01T16:41:25.4237176Z # pass 2
2026-12-01T16:41:25.4240649Z # fail 0
2026-12-01T16:41:25.4241559Z # skipped 0
2026-12-01T16:41:27.1147054Z ok 1 - F50 corrected D92 served F39 client uses real account HTTP sweep, receipt, stale revision and source clock
2026-12-01T16:41:28.5098315Z ok 2 - F50 preserved D93 served F40/F41 client uses real account market, USE, warehouse and showcase contracts
2026-12-01T16:41:28.5193053Z # tests 2
2026-12-01T16:41:28.5194101Z # pass 2
2026-12-01T16:41:28.5194528Z # fail 0
2026-12-01T16:41:28.5195801Z # skipped 0
2026-12-01T16:41:28.5346472Z # tests 2
2026-12-01T16:41:28.5357478Z # pass 2
2026-12-01T16:41:28.5368339Z # fail 0
2026-12-01T16:41:28.5379826Z # skipped 0
2026-12-01T16:41:28.5412560Z # tests 2
2026-12-01T16:41:28.5423588Z # pass 2
2026-12-01T16:41:28.5434345Z # fail 0
2026-12-01T16:41:28.5445335Z # skipped 0
2026-12-01T16:41:29.9800421Z Artifact c106-d95-f50-real-account.zip successfully finalized. Artifact ID 15511592647
2026-12-01T16:41:29.9801232Z Artifact c106-d95-f50-real-account has been successfully uploaded! Final size is 806 bytes. Artifact ID is 15511592647
```
