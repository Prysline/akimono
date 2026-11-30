# E2.2 — local durable street intent candidate

Parent: 6f9189faec5ba8e6db24350bef4e16e69d252a5b. E owns only platform initialization intent metadata. No world save, account credential, game asset, settlement, or production activation authority is added.

- Explicit create/open of a pre-existing private directory; exclusive store lock and per-street serialized leases; no automatic lock takeover.
- Persist reservation before requesting D initialization. Unique street and world identities; pending/verified states; exact receipt generation and revision. Atomic same-directory rename, file fsync and POSIX directory fsync, exact canonical reload. Fail closed on changed bytes or uncertain publication.
- Pure admission validation avoids poisoning the memory registry on durable reservation failure. Memory registry is not the durable reservation authority.
- SHA-256 checksum detects accidental corruption, not an authenticated record or rollback-proof ledger. No backups or migration policy, multi-host locking, production authentication, or equivalent Windows directory durability claimed. Real write-failure injection after rename is pending. This single-host file adapter is reversible and not a final database decision.
- Local Node 22.16.0: 26/26 targeted tests, no skipped/cancelled/todo (9 E1, 10 controlled E2, 7 disk metadata including one controlled D port). Real metadata reopened; real subprocess termination retains lock. D world operations in these tests are controlled only. The separate D subprocess HTTP test requires complete checkout and CI.
- D coordination: https://github.com/Prysline/akimono/pull/27#issuecomment-7285789448
- Next: verify exact CI, coordinate D authenticated explicit-world factory and recovery receipt contract; review original separate multi-street product specification (not available in current project/file search); no independent login, settlement, or activation authority.
