# C90 candidate CI provenance and map browser evidence (2026-12-01 UTC+8)

A43 raw 46075735795/job140762903184 actual 5f02dbe6459f526bef5198ec0a02e5819049c05b exact A43 tree 428084eba95dd38fe7500a7b9563a99cb323faa0, JS1610/1610 Perl2778/2778(94), zero fail/skip/cancel/todo.
F28 raw 46447881864/job141950075263 actual e2b8b3944178585c4a4bdf1391f9f858fbb91e73 tree b38a09531c5d46fbbb9f99d0c1ee85ce1950a102 (NOT F28 exact tree 75af774688d48646f367490832076badcaac6d54), merged D79; JS1544/1544 Perl2829/2829(88).
F29 raw 46448702792/job141952968951 actual e7f9e81c5b3539ec60eb9767d91cba6ee27565ed tree 76b2ed7d6f910de937001f6b18b0eb18a25d1d9e (NOT F29 exact tree 82134a4eb16da47442e9fe79a8ea8ab2541403ad), merged D80; JS1547/1547 Perl2829/2829(88). Both zero fail/skip/cancel/todo, F29 mock DOM four tests in full CI. No exact-tree full or real Chromium map claim from these merges.

C90 adds independent exact F29 job alongside unchanged F27 job. Real F29 HTTP absent townScenery/hometownView is expected to gate both tabs; no backend DTO integration claimed. Reuse unchanged F28 test DTO fixtures in isolated browser GET interception, distinguish malformed, partial asset failure and healthy states; real Chromium load events, label fallback, seven rows each, authorized UI navigation only, asset HTTP bytes against committed manifest SHA256, text escaping, no POST or state mutation. Screenshot/log artifact. Candidate only until raw CI. No runtime change. B/D source DTO actual integration is still pending.

C89 commit fd83bf1dbcc10a1ca1830d6f51414073791e7ef7 tree 4f4353ab4458895fabc02fdd93fdcd2af7c6a602 pushed; run 46460220916 job141994084263 controlled active sale in_progress at last read. C87 historical full rerun 46449113056 job141993212137 in_progress. 
Recurrent historical C89 CI reds confirmed raw:
- C74 B guild old b541dfe run46460220912/job141994083909 1/2, original own missing-detail rank/rows mismatch. Historical pin, not a new regression of B latest.
- D40 old 6530714 run46460221057/job141994085076 original source pin mismatch expected 87e4fd4eefba063d982e3b79aa7cfa6565e1a0 (38 chars), actual 87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0; original JS0/1, corrected isolated copy JS1/1. Preserve red.
- D45 old 64af1d2 run46460221015/job141994083481 original JS2/3 sparse wholesale numeric view mismatch; normalized isolated copy JS3/3. Preserve red.
No repeated historical candidate fixes or runtime modifications; no claim these are newly introduced by C89.
