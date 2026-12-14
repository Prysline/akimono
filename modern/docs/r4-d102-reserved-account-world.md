# D102 — reserved source world initialization

This is a server-private candidate; no public HTTP initialization, no new E activation policy.
The CLI and E factory share the existing StandardStreetModule, source bootstrap, GameCore initialize-source-market,
authenticated v2 account save, private history/HMAC, independent period disk and exclusive .account-server-lock.
Normal CLI still selects a UUID only for its own fresh namespace; existing account routes and time mode are unchanged.

`getAccountWorldRuntimePin()` returns settingsVersionId, ruleModuleId, sourceFingerprint and interpreter.
The trusted deployment must pin that exact value for its standard-street-source-v1 settings version before E calls
`prepareReservedAccountWorld({directory,worldId,runtimePin,initialize})` (both exports from modern/scripts/dev-local-account.mjs).
E maps a durable reservation to a canonical absolute namespace within a private real parent and holds its own street lease.
No user path, source or pin input. initialize:false returns null only for an absent or empty namespace; otherwise authenticates
the actual committed save and verifies disk and history. initialize:true is idempotent for the same world, refuses a different
World ID, incompatible runtime pin, partial namespace, competing process or corrupt save; it never repairs or recreates a save.
Receipt: worldId, ruleModuleId, settingsVersionId, generation, revision, reloadVerified:true.
E supplies operatingStreetId from its verified intent, not from arbitrary caller data.
Receipt reflects the locked reload, not authority to activate or mutate after release. E must independently inspect again before
completing its durable intent. No owner binding, second shop or scheduler added.

The entrypoint changes the conservative runtime fingerprint. No automatic re-signing or fallback. Existing D80 exact fresh
history-only offline migration target entrypoint pin is updated; the original strict replay, two slot, source preservation and
HMAC checks remain. D101 exact clean source checkout is additionally supported by the named fresh-pair offline candidate
`migrateD101FreshAccount` or `node modern/scripts/migrate-d80-fresh-account.mjs --from-d101 OLD_CHECKOUT SOURCE NEW_DESTINATION`.
Both paths verify old HMAC and exact dual slots, replay against the actual current runtime, preserve original bytes,
and only sign the independently replayed copy. A distinct CI job tests D101 paid assets, restart and reserved-world inspect.
Not a migration for arbitrary historical or compacted saves, lone-generation saves, or controlled D101 source-clock histories.
No production compatibility claim before exact CI.
This candidate adds two real store/CLI tests for idempotent reload, source pin, wrong world, two worlds, lock, HTTP registration,
new generation, partial directory, symlink and damaged slot refusal. No fixture RNG or clock, no human acceptance.
