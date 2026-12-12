# C92 — exact CI reconciliation and raster transport separation (2026-12-01 UTC+8)

Previous handoff: https://github.com/Prysline/akimono/pull/26#issuecomment-7284663338. C-only audit; no runtime edits. Baseline 08fdd3b31ff130e66d0337360430fda3d73fdc8d/tree 9a6c0d5837042c276eda13f78394025016d332b5. C91 a308638fd8d67ccaa786ad7414fb1d629f9fe2ef/tree cb906e6f1e0f247239d16ae60f62dac384962a63.
Ref refresh: A43 f365dc7222774b54235976901f94ab2ce9059d9f/tree 428084eba95dd38fe7500a7b9563a99cb323faa0; B 2c5afad2ae00909502f64f3b2361dab13cba2041/tree 4a285e715b56e536e6decafde2cfdb739b6e860e; D81 d8d5b609cfb7abcd8bf03f8a6d52e6bce86bda47/tree 59a6b91d3695d08fe0b77f87dc44b19dcc2d2e50; F38 704117f784a7515c3fc4ea7a207440778adda3a2/tree 8e09f5fc7a80f0b71ecf72c44755c1d52900658e.

## Actual raw logs read
| Job | Actual checkout/tree | Result |
| --- | --- | --- |
| 141993212137 C87 rerun | b60a9a0a79c9752223d48eab7fdf7f5109f7d73d / cb9f7d65886cc8939b73645d3056b19c9f71b520 | JS 1350/1350, Perl 2456/2456 |
| 141994084803 C89 full | 2182ac469bdd0495036ad367776207da3962036c / 4f4353ab4458895fabc02fdd93fdcd2af7c6a602 | JS 1350/1350, Perl 2456/2456 |
| 141995805441 C90 full | 2570e704e678fd31034e78b6d639d6b7eb8abc27 / 84375d195b4abe1269ef59a16f3a8a5479e545c9 | JS 1350/1350, Perl 2456/2456 |
| 141996988311 C91 full | 92b0abc2e624c630dce1684ce55e9c5d4e7875ab / cb906e6f1e0f247239d16ae60f62dac384962a63 | JS 1350/1350, Perl 2456/2456 |
| 141997221619 F34 full | 72fa88d6b6a04a9fa99a8acc4163876c2c8df06f / e776021f300ce67f85fdb0e8175343b042ab7815 | JS 1554/1554, Perl 2829/2829; D80+F34 merge, NOT exact F34 |

All five full jobs above zero JS fail/cancel/skip/todo; Perl PASS. Historical C87 job 141954451985 remains 1349/1350, P3 #66/3 SOURCE_BOUNDARY_REJECTED; rerun success is non-reproduction, not root-cause fix. C89 repeated job 141996991948 0/1, samples 12 acquired 12 hits 0 boundaryHits 0 incompatible []; no new active-sale evidence. D70→D71+ incompatibility remains unresolved; D79/80 denial guards are not repair. No data-loss or fallback acceptance.

## C90 browser failure: test contract and real integration gap
141995804934 and 141996990253 both F29 exact d18946e571a236f07706cfc6176f917b2ddb5a3d/tree 82134a4eb16da47442e9fe79a8ea8ab2541403ad. Existing source-map unit 4/4, real absent DTO and malformed fixture reached; controlled one raster fails timeout. Source inspected: modern/scripts/dev-local.mjs:580–600 exact static map only /, /app.js, /news-query.js, /style.css; all other non-API paths return 404. Thus C90 wrongly expected an un-intercepted raster from an unavailable HTTP route. Same static map at D81 and F38. F docs explicitly acknowledge missing serving. C92 explicitly checks real F29 HTTP 404, then serves only committed manifest bytes through isolated browser test route for controlled raster phase; checks byte hashes, exact two image results and failed raster label, no mutations. Does not assert real HTTP serving or formal DTO publication. This correction is a candidate pending actual CI. Previous failures retained in Actions history.

## C91 B/F actual source DTO
141996989870 B source tests 7/7; source DTO differential 7/8, only historical built reform=0 fails F29 sourceMapModel (B oracle matches house20.png). F38 source contains F35 exact missingAsset handling, no invented raster, preserves label and disabled link. C92 re-pins differential to exact F38 and asserts historical tile count, 128px fallback, visible label, no image substitution, disabled link. Pending raw CI; not proof of lawful player creating reform=0 or formal integration. F35 source change is visible but not independently certified until execution.

Further: F30–33 raw full and D81/F38 account process and actual asset/DTO serving must be separately verified. C92 does not modify runtime, originals, RNG, save rules, other branches or official baseline. No real player or real user save was tested.
