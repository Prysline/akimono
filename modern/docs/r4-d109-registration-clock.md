# D109 isolated stable multi-shop registration clock contract

D108 remains the live account entrypoint. D109 adds a noncommittable source-success transition, reusing the existing reviewed registration initializer, D104 multi-shop wire and source sorting, not a second account service.

- Source new.cgi: the first store initializes DTlasttime to NOW_TIME; subsequent stores retain DTlasttime. All new store foundation, lastlogin and time stock use observed request NOW_TIME.
- Source write.cgi explicitly sets lasttime.cgi mtime to DTlasttime. It does not set it to request NOW_TIME. No Turn or background trigger is inferred.
- Canonical modern allocator is the reloaded effective nextid; raw source writes allocated ID. Existing shops, market, event and town state are preserved; source SortDT controls ordering.
- The native oracle executes frozen new.cgi with the actual compiler-generated FUNCNEW, real DataWrite, commit, reload and lasttime mtime, on isolated fresh street IDs 100/101/102. Passwords are excluded from observation. Presentation and log calls remain existing trace adapters; no claim of full log persistence equivalence.
- This is deliberately not authorization: no public registration expansion, no E duplicate ledger, no new CAS/receipt/history authority. Before live multi-shop enablement, extend durable world clock/history and disk metadata separately, implement source-aware registration admission and source-order/ACL across every consumer, prove multi-owner normal time and replay, then bind D106 receipts through the D108 serving port. Do not simply widen the one-store guard.
- No original source changed. GitHub Actions only; candidate pending until raw exact logs are checked.
