# R4 B reopened external USE source scope — 2026-12-02 (UTC+8)

Parent B 2c5afad2ae00909502f64f3b2361dab13cba2041, tree 4a285e715b56e536e6decafde2cfdb739b6e860e. Frozen Core katelynn620/akimono-core@738d71a2985fd088f2ca90f25145706392ee2365. This is the first bounded source-candidate correction, not a new USE implementation, production authorization or formal player acceptance.

## Source finding
- Standard Street `custom/inc-item-data.cgi` blob 7a18185e98b32aee82ca1ce30d6f3c395157dbcb, lines 1820–1858 (#62/1–2), 2027–2150 (#65/0–2). The positive guild advertisement loops through the complete ordered @DT, including the actor if a member; target effects use the selected DTS. It contains no twelve-shop check.
- Core `inc-func.cgi` blob e7a8add7b0291901e71fe797783b664dff1568a0, DataRead lines 233–299: reads all street records in file order, constructs id2idx, sets status=1. Core `new.cgi` blob 9f0a590a6f1d4e93d2534056a0dc96c4d5c80ba7 line 136 checks MAX_USER at registration; Standard Street `_config.cgi` blob 87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0 line 39 MAX_USER=50. Movement remains disabled per previous inventory.
- Pinned core-item-form.cgi blob 7ec2c01829c20e78feec53a1ed410ad7254b21c7 lines 138–147 displays @DT target options, including self. Pinned core-item-submit.cgi bf895cb9c4672fe984cc9be352d52a856d3ac4e3 lines 5–63 binds the source target index after DataRead/CheckUserPass; pinned use.cgi 1bf4537cc41e344c144d840d43175c4c232765bb consumes time, cost, material before callback then grants EXP. Raw missing target behaviour is not a modern authorization contract.
- The existing B callback-only source module already implements #62/2 and #65/0–2, with the same blob as A43. Its hard-coded 12-shop scope excluded normal 13–50 shop streets. Remove only that callback-size gate, leaving all identity/shape/post-consumption/point/draw checks intact. Do not truncate @DT or pass just guild members; D must provide the complete trusted same-street snapshot in canonical source order. This does not change registration limits or authorize arbitrary worlds.

## Existing source packages and remaining boundary
| USE | Existing source candidate | Remaining boundary |
|---|---|---|
| 62/1 | reviewed-target-advertise-use.mjs (two-shop memory effect), reviewed-local-target-uses.mjs (self refusal after consumption) | D trusted actor/target selection, complete normal USE + publication |
| 62/2 | reviewed-guild-advertise-no-guild-use.mjs; original-r4-target-commerce-callbacks.mjs positive guild projection | D authoritative guild definition/name, member set from same-street state, full ordered successor/log publication |
| 65/0 | existing callback rumor/defensive EXP/self case | D actor, target, consumption, EXP, all affected shops |
| 65/1 | existing callback robot/compensation/stock/safety/self refusal | D atomic signed cash, stock and town successor |
| 65/2 | existing callback shelf/EVENT, local manual event adapter | D authoritative manual event order/expiry/world history |

The source callback output remains committable:false and does not claim full USE, registry, ACL, CAS, persistence or cross-street policy. No fake membership or asset grant is enabled. A owns normal USE/item/EXP; D owns all formal world/actor/authorization/HTTP/CAS/v2/replay and F owns player UI. A43 callback source and B callback source were identical before this change; D latest observed a0d7b79ec0a729cd35f38449462a2fcb999aee0e did not include the callback module by filename. Do not replace A/D shared runtime wholesale.

## Regression
Existing Perl callback oracle and all previous assertions are retained. One new controlled regression exercises 50 active shops, actor/target beyond the previous bound, ordered guild effects and each #65 callback against the existing original Perl oracle. No new gameplay formula or probability. CI pending at submission; do not claim the new candidate green until exact checkout logs verify it. Full USE/HTTP/persistence and C genuine-player acceptance are separate.
