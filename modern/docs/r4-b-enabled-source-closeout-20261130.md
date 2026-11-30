# R4 B enabled-source closeout — 2026-11-30

Inventory of candidate source boundaries, **not** integrated game completion or formal player acceptance. Frozen upstream: `katelynn620/akimono-core@738d71a2985fd088f2ca90f25145706392ee2365`; audited B parent `e5fe1cd4bbefdcee1c09eebcf8404fc1406db965`, tree `315356896f4dde4b7cc3e94ed05668786eea2e3b`. D remains sole auth/HTTP/CAS/v2 publisher, F UI/assets, C independent verification, A commerce. B projections and transaction contracts are noncommittable until integrated by D.

## Standard Street menu accountability

22 player links, 3 guest links (town/log/library, included below). Menu order is the existing source-reviewed projection. This table assigns responsibility, not implementation-complete flags.

| Route | Owners | Source candidate or remaining boundary |
|---|---|---|
| main | A/D/F | Shop gameplay, own-shop view |
| stock | A/D/F | Stock/commerce view |
| sweep | A/D/F | Cleaning; existing commerce |
| balance | A/D/F | A original-r4-balance-view; F17 |
| other | B/D/F | B lifecycle source; D registration/password/publisher |
| index.cgi | D/F | Logout/session and guest landing; do not copy legacy password cookies |
| shop-m | A/D/F | Market; A/D commerce authority |
| shop-a | B/D/F | original-r4-street-shop-list; shop-a/b pins; A/D/F shop-c survey gap |
| req | B/D/F | original-r4-request-board + views |
| palace | B/D/F | original-r4-palace-mission |
| town | B/D/F | original-r4-town-scenery |
| log | A/D/F | A original-r4-news-view; D shared news query |
| action.cgi?key=library | A/D/F | A/D original-library-view |
| lord | B/D/F | original-r4-lord-views + guard/inside/tax-policy; latest CI pending |
| gd | B/D/F | Guild hall/detail/office/member/command forms and existing transactions |
| slime | B/D/F | Dragon public/owner views, five mutations and dispatch; wrapper CI pending |
| army | B/D/F | original-r4-army-view + personnel/conflict |
| hometown | B/D/F | original-r4-shared-house + views |
| letter | B/D/F | original-r4-letter-box + postal-views |
| dwarf | B/D/F | original-r4-dwarf-delivery + views |
| treebbs | B/D/F | original-r4-bulletin-boards + exchange-views |
| wis | B/D/F | original-r4-wis + exchange-views |

Town scenery guest links additionally expose slime/req/shop-m/gd/library and fixed lord/shop-a; player adds army/treebbs. Preserve the existing scenery projection's actual link gating; menu visibility is not authorization.

## Core source pin inventory

Recursive upstream and B trees were compared by Git blob SHA. Scope is the army/bride/dwarf/gd/hometown/letter/lord/palace/req/shop-/slime/town/treebbs/wis families, inc-dr/gd/dwarf/letter/req/treebbs/html-bride and plug army/letter/page/time/detail/custom/dr families ending .cgi. 80 source paths, 76 matching byte-exact test pins, four explicit non-B/disabled exclusions. This is provenance coverage, not 76 independently passed behavioral tests. See machine-readable test for exact hashes.

| Original path | Frozen blob SHA | Candidate pin or exclusion |
|---|---|---|
| army-s.cgi | 6f457b78f530e37aa0ff4074358a57797f5087e2 | modern/tests/original-perl/pinned-army-s.cgi |
| army.cgi | ed89b1213ec236eb224dac048314be4073c30566 | modern/tests/original-perl/pinned-army-view.cgi |
| bride.cgi | 18aa0de78bd75eb3c34c2b83139db457af045624 | modern/tests/original-perl/pinned-bride.cgi |
| dwarf.cgi | fb5bf73f2064647eb6df8759e33aaae4909bb4c9 | modern/tests/original-perl/pinned-dwarf.cgi |
| gd-b.cgi | 712cacab0ce4accdff2f6fc6ff4b5cb71f1678c5 | modern/tests/original-perl/pinned-gd-b.cgi |
| gd-bbs.cgi | 976e620a6370d752d98502d64eeb11273e4a1ada | modern/tests/original-perl/pinned-gd-bbs.cgi |
| gd-e.cgi | 5580c540934d04316ea4f37f9ea80aa213f2d628 | modern/tests/original-perl/pinned-gd-e.cgi |
| gd-f.cgi | 4b3b8e2cb117e98aa82449c7943bb498c7ca1590 | modern/tests/original-perl/pinned-gd-f.cgi |
| gd-i.cgi | 168849940254c5e4939a3bef0f7af84c24a5c9ee | modern/tests/original-perl/pinned-gd-i.cgi |
| gd-m.cgi | b18dd3166709e270e5cb2d525ce404bca80551ca | modern/tests/original-perl/pinned-gd-m.cgi |
| gd-o.cgi | f3ef00c7c518f9c59d571867303674673db7b889 | modern/tests/original-perl/pinned-gd-o.cgi |
| gd-s.cgi | 2b743fdab85b897ba6a621f100df656f884ab29b | modern/tests/original-perl/pinned-gd-s.cgi |
| gd.cgi | 8eea04ea3109a3751186c505e70561dec099c1ff | modern/tests/original-perl/pinned-gd.cgi |
| hometown.cgi | cb1fa718d210d7fae5ef8ee01f9bdc29d276f251 | modern/tests/original-perl/pinned-hometown.cgi |
| inc-dr-edit1.cgi | e1b7319efb20ff56b5a2a04783906ca3b649bf2e | modern/tests/original-perl/pinned-inc-dr-edit1.cgi |
| inc-dr-edit2.cgi | 4085a0743b1a8e59d2d1eb0da62ca5af222f9f75 | modern/tests/original-perl/pinned-inc-dr-edit2.cgi |
| inc-dragon-detail.cgi | 9a551012de3a3f380288010fe402a14e6ce096c0 | modern/tests/original-perl/pinned-dragon-detail.cgi |
| inc-dragon-info.cgi | 5c63865d741f4118659f42590a59ffcc76b9bdec | modern/tests/original-perl/pinned-dragon-info.cgi |
| inc-dragon-jock.cgi | c44c99613f637b704bac7b9dd71907bc330536c1 | modern/tests/original-perl/pinned-dragon-jock.cgi |
| inc-dragon-pr.cgi | 6dd166a653715e3aa24bb303dff399b0299012b1 | modern/tests/original-perl/pinned-dragon-pr.cgi |
| inc-dragon-ranch.cgi | 9880bcc094ff347f4f12b42076c62ac461a59a08 | modern/tests/original-perl/pinned-dragon-ranch.cgi |
| inc-dragon-rd.cgi | 9694f6c4d704382c56f66e3e9ecb09fc44a3c119 | modern/tests/original-perl/pinned-dragon-rd.cgi |
| inc-dragon-stable.cgi | bcc6f2fd82cb16c5c67c8b20f1b89365f8ec96d7 | modern/tests/original-perl/pinned-dragon-stable.cgi |
| inc-dragon.cgi | 76bb00f247733630cbcc374a82f693638f653b71 | modern/tests/original-perl/pinned-inc-dragon.cgi |
| inc-dras-dredit.cgi | 3d995cc43a0c55c35903595ed2eb57805ece1578 | modern/tests/original-perl/pinned-inc-dras-dredit.cgi |
| inc-dras-jkedit.cgi | 15bdb1c3c6d039cb6de6dbbfdc04bd02b1fe91da | modern/tests/original-perl/pinned-inc-dras-jkedit.cgi |
| inc-dras-predit.cgi | 4030330b0a2faf4d45158dbee22df62c91870ca7 | modern/tests/original-perl/pinned-inc-dras-predit.cgi |
| inc-dras-rcedit.cgi | f6a3c3097bcd32cce74d0405c285c521c399668b | modern/tests/original-perl/pinned-inc-dras-rcedit.cgi |
| inc-dras-stedit.cgi | be75e7b69096f1819cf15137b15bd62837e2f484 | modern/tests/original-perl/pinned-inc-dras-stedit.cgi |
| inc-dwarf-edit.cgi | 1903e3099c9973bb645e0e2ab2bc1aebbff83ca7 | modern/tests/original-perl/pinned-inc-dwarf-edit.cgi |
| inc-dwarf-form.cgi | 713fb99d8fa7dd934c2dd47517c5547a37d3010b | modern/tests/original-perl/pinned-inc-dwarf-form.cgi |
| inc-dwarf-trade.cgi | 70abd8d176f88cf5eeaea57ba77b1de77909dc7b | Disabled: trade.cgi absent; no new trade. |
| inc-dwarf.cgi | 8e8326b53a02805edca2043b0113af3c27837575 | modern/tests/original-perl/pinned-inc-dwarf.cgi |
| inc-gd-bbs.cgi | 739f18dc9ca645d3f53da9555496b71c5e95575a | modern/tests/original-perl/pinned-inc-gd-bbs.cgi |
| inc-gd-entry.cgi | f28cdcc1778534cbf1c84195df7ab749519be5a6 | modern/tests/original-perl/pinned-inc-gd-entry.cgi |
| inc-gd.cgi | fc29abc74d79ee282b86a05a5fa56d9ffd35aa2c | modern/tests/original-perl/pinned-inc-gd.cgi |
| inc-html-bride-edit.cgi | faed450880743d798c878377fc99ba8755b93fde | modern/tests/original-perl/pinned-inc-html-bride-edit.cgi |
| inc-html-bride-list.cgi | 6ad71d5e55f771841fb9d5a6bf0e48bd338f34a5 | modern/tests/original-perl/pinned-inc-html-bride-list.cgi |
| inc-html-bride.cgi | ceafe188e2a833f7285582b5562f3df801fb8217 | modern/tests/original-perl/pinned-inc-html-bride.cgi |
| inc-letter-edit.cgi | a0ac79de67a027fc915bba2d1af9cd7031c76c45 | modern/tests/original-perl/pinned-inc-letter-edit.cgi |
| inc-letter-form.cgi | 7293ab673685b0fa9545f43fb2924fb84ebebc9a | modern/tests/original-perl/pinned-inc-letter-form.cgi |
| inc-letter.cgi | 89a5f523c47d9a4c6659a91ebf310dfac662af07 | modern/tests/original-perl/pinned-inc-letter.cgi |
| inc-req.cgi | 29de51b7b519fcfcfbd0810a3c180e7357374d34 | modern/tests/original-perl/pinned-inc-req.cgi |
| inc-treebbs-all.cgi | bcc70d4e7e3ec88c3906622b0a481845fce96e10 | modern/tests/original-perl/pinned-inc-treebbs-all.cgi |
| inc-treebbs-edit.cgi | 406b388c0c2f9a45b2d68dfbdfbe0a660dc9603c | modern/tests/original-perl/pinned-inc-treebbs-edit.cgi |
| inc-treebbs-list.cgi | be119c36717ea8dbc620444970029dd4f27b1d58 | modern/tests/original-perl/pinned-inc-treebbs-list.cgi |
| inc-treebbs-view.cgi | 5b76a9fed1ea370c8873ca7747580e8cf5266563 | modern/tests/original-perl/pinned-inc-treebbs-view.cgi |
| inc-treebbs.cgi | 6fa25ce01d7ada4f9b7135780c52bcd67733d90b | modern/tests/original-perl/pinned-inc-treebbs.cgi |
| letter.cgi | 85f616d09a3bf5a76e36169152eff4245e626565 | modern/tests/original-perl/pinned-letter.cgi |
| lettercheck.cgi | 108a87091dd68f4ceab6a66b8e267646ee3aedd8 | Administrator-only; D authority, not normal player. |
| lord-f.cgi | b96734f54267645c080c86d32aca5e778023b50b | modern/tests/original-perl/pinned-lord-f.cgi |
| lord-s.cgi | 8754dabf130a521aa243fc0568910d5f52523362 | modern/tests/original-perl/pinned-lord-s.cgi |
| lord.cgi | e830d66e520801bd0d75f778a93e17786e7c9fe1 | modern/tests/original-perl/pinned-lord-public.cgi |
| palace-s.cgi | f3a918d6fcffd435e478dce53b812a89c1429ef2 | modern/tests/original-perl/pinned-palace-s.cgi |
| palace.cgi | e197a6f05c6d155e3a38aadebf92682a4b20b565 | modern/tests/original-perl/pinned-palace.cgi |
| plug/army.cgi | cd29bcbfe52bac84794c4c79426bd559d7616d85 | modern/tests/original-perl/pinned-army.cgi |
| plug/custom.cgi | 93d7f77df648df0c46e5dca4763afd3d2c48654b | modern/tests/original-perl/pinned-custom.cgi |
| plug/detail.cgi | 9a83d26fb29edee4032958f1e6de837a250f3384 | modern/tests/original-perl/core-detail.cgi |
| plug/drlog.cgi | e60cda027c87de25585ee59bf64a4cb24b9d1476 | modern/tests/original-perl/pinned-drlog.cgi |
| plug/drreada.cgi | 01110533ae1a223f687f13b02f0aaeebd30c3155 | modern/tests/original-perl/pinned-drreada.cgi |
| plug/drreadb.cgi | 1b13a1a855490c80c88b0fa117676c68b6440753 | modern/tests/original-perl/pinned-drreadb.cgi |
| plug/drreadc.cgi | f363bcdab6022581976b6b99dd5e095b51f5f238 | modern/tests/original-perl/pinned-drreadc.cgi |
| plug/drwrite.cgi | 0abc25f24ea6bd06576d5d1ba31eeb82419a2fee | modern/tests/original-perl/pinned-drwrite.cgi |
| plug/letter.cgi | 53c33a03bfa8023b259ddb822d6ae238c6e1fee4 | modern/tests/original-perl/pinned-plug-letter.cgi |
| plug/page.cgi | aa8b04dcec124276cb5b4eeeba650137b4449779 | modern/tests/original-perl/pinned-street-shop-page.cgi |
| plug/time.cgi | e164091d4dc6de084bb4770e0b9b4bf6005d9f3f | modern/tests/original-perl/pinned-time.cgi |
| req-f.cgi | a89dddc8cde614bfc08092327f6f251f287b6d8b | modern/tests/original-perl/pinned-req-f.cgi |
| req-l.cgi | b4f509eb0066f03b1b3132f802c4a72cd53ec051 | modern/tests/original-perl/pinned-req-l.cgi |
| req-s.cgi | e2fb94dd67755b274d1706de6e2f28087dc121cb | modern/tests/original-perl/pinned-req-s.cgi |
| req.cgi | dc0f5308e49bfab09e2dc70efed26070ded7d390 | modern/tests/original-perl/pinned-req.cgi |
| shop-a.cgi | 31bddddcfacfd91f7d778c3341b8b7f63d1aa6eb | modern/tests/original-perl/pinned-shop-a.cgi |
| shop-b.cgi | 82ee6a3794393608dd99a761f1cbe3b5d99bca33 | modern/tests/original-perl/pinned-shop-b.cgi |
| shop-c.cgi | 2cfdc8acbae1b2259cbf966d8e490b6a6329355f | Commerce survey A/D/F; full source input contract remains open. |
| shop-m.cgi | 0f40e0939c5376deb5257632feef39abfdf7a096 | Commerce market A/D/F; no duplicate B implementation. |
| slime-l.cgi | a1f615108e614196255097c03aff13ea0f09081f | modern/tests/original-perl/pinned-slime-l.cgi |
| slime-s.cgi | 458c594aebb933486531c6234e846cae9e98e29f | modern/tests/original-perl/pinned-slime-s.cgi |
| slime.cgi | 2eccc7ccc5bc493596b51542509c0244795abdd0 | modern/tests/original-perl/pinned-slime.cgi |
| town.cgi | 07cf4cf8fe3b3c9ada166d0f75bdf76c884b8244 | modern/tests/original-perl/pinned-town-scenery.cgi |
| treebbs.cgi | aec953b1c482972d8c524999f3d3043bb87dcb4b | modern/tests/original-perl/pinned-treebbs.cgi |
| wis.cgi | 9cf103e681229dd765c04465a41aa4975d9d7fac | modern/tests/original-perl/pinned-wis.cgi |

## Remaining source boundaries

- Optional manor not present in enabled menu; inc-manor.cgi absent. MOVETOWN_ENABLE=0. trade.cgi absent. Do not introduce or simulate these disabled options.
- Guest landing/index.cgi, logout/session, registration cap MAX_USER=50, Turn and cookies: D/F. Do not copy original plaintext password cookie. No B alternative authority.
- BGM: original bgm.cgi frames midi and current mode, custom/midi.cgi references midi.mid; no midi.mid in inspected B tree. D must enforce route allowlist; F needs original asset/provenance and presentation. No fabricated audio. Mobile menu/common skin, credits via custom/staff.cgi and skin.pl (source staff refuses Q{u}): D/F; preserve visible credits.
- Shop-c survey is not a completed B contract: F25 consumes existing trusted survey rows; exact original survey input/search behavior and integrated multi-shop behavior still A/D/F. Shop-m market stays A/D/F. No duplicate gameplay engine.
- Prior B view differentials: dwarf fixed 34/34 at e4fa983, exchange 41/41 at 5fa85c2; lord view and slime-s wrapper submitted with CI pending at audit time. Full regression and C genuine-player evidence separately tracked. Do not infer complete acceptance from pin inventory, targeted tests or a later success after historical failure.
- No new game balancing, trade, MOVETOWN, random outcome changes, or production authority introduced in this closeout.
