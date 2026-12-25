# F66 — D101-based native account integration candidate

F65 cb8f09204fd946fe9cbb042fe368f2978bd6a467 / f995ef355b317dd23f6f2998efd64f28891bf209; D101 c0fc6626e92bb6b2c329cd245e5066722bb79b48 / 3bbd3b1c9701281ee9654aae795fa5b6a8a9a5f8; common ancestor 6440e6b371881be102e21eac0c0552d167d7ef7c. A56 884bf16195586382adfa1dcdf50ca600e8bf1b49; B 8c31736c2797ec0cd48e366280fc3df533f69bed; C115 4fdbed792d84c4b676c657000d7038bd42cb4a7d; E2.7 ae3429c2bed67647852ab1468a2a670dfa021f46. Frozen source 738d71a2985fd088f2ca90f25145706392ee2365. No new A/B/E runtime intake in this slice.

## Construction
Base tree is D101, not F65. Retain all D-only entries; take F-only changes (332 paths including 282 raster, no deletions), six divergent files resolved with F strict account client/renderer plus D85/D92 test assertions restored. F40/F41 fixtures already include trusted server nowSeconds; preserve D source-clock contract, not legacy ID1. F37 missing clock rejection restored; F39 D92 missing/forged clock test restored, strengthened with mismatch and valid control. D account publisher, GameCore, time, ACL, CAS, disk, static allowlist unchanged. F62 test-only scalar preload retained. All F assets remain repository-only except D-approved logo and 25 portraits. No generated asset provenance changed; nine missing facilities/shadows unresolved.

F56 D98 historical isolated browser job kept. Add native F66 job, same browser assertions except path/evidence identity; exact candidate checkout, direct HTTP 3/3 zero skip required, no static overlay, actual native account process with temporary private save, restart, login, browser source bytes and existing denial paths. Full Node and Perl jobs retained. Pending CI; no new native execution or player acceptance asserted.

## Evidence inventory
F62 run46928438439 Node1559/1562 (3 historical skips) Perl2829/2829; F63 run46928726701 Node cancelled, Perl2829/2829; F64 run46929051888 Node1561/1565 fail1 F53 sourceGuildCommandsModel missing, Perl2829/2829; F65 run46929330212 Node1562/1565 fail0 skip3, Perl2829/2829, D98 served actual browser revision10/posts10/paid14851/shelves2, HTTP3/3. Twelve raw jobs inspected. F65 + D98 is not D101 integration.

| Function | Source / authority | F66 entry | Evidence / remaining |
|---|---|---|---|
| Register/login/logout/password | D stable account | / account-entry | prior HTTP and browser; native pending |
| Paid market buy, gift USE, warehouse, item detail, showcase/edit/remove, #63, sweep/discard | D reviewed stable owner routes | same account UI | old D98 HTTP and browser, new native pending; not all positive branches exercised |
| Owner time / balance | D owner clock + independent balance | same account UI | source clock required; A49 full DTO not live |
| Save/restart | D publisher | existing account CLI | prior D98 browser; native pending |
| A49 full owner/showcase | A49 source projector, D authority required | F54/F55 renderer exists | candidate DTO support only, next backend slice |
| Facilities, town, guild, exchange | F source renderers and B candidates | legacy comparison only | no formal route; do not assert playable |
| Multi-street/master account | E plus D reserved IDs/binding/time | not activated | D/E dependency remains |

Run locally in candidate checkout using `cd modern && node scripts/dev-local-account.mjs` with existing CLI save/environment contract; use printed loopback URL only, no public deployment. Formal D intake and C verification pending. No new game rules, no PR merge, no write to D.
