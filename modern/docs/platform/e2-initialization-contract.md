# E2.1 — street initialization orchestration candidate and real D isolation control

Parent E1 d4b08559e3637cf9a714677e2ce95f4e3f36bc97 / 09dd2c2d5b5f16f0f03246cdba274bf84a1b3858; D dependency remains exact D81 (no reset/sync to unverified D candidate). No shared files or game rules changed.

## Initialization boundary

createStreetInitializationCoordinator is a server-private candidate, not yet an HTTP route. It reuses E1 registry admission and requires two trusted ports:

- intentStore.withStreetLease(operatingStreetId, action): mutually exclusive across every coordinator/process for that street; release safely on completion, no automatic unsafe stale lock takeover.
- intentStore.reserve(identity): atomic/durable reservation of both unique operatingStreetId and unique worldId before D writes. Exact same identity is idempotent; conflicting identity/world rejected. Return identity + pending/verified state + null/committed receipt.
- intentStore.complete(identity, receipt): durable CAS from pending; exact same identity, preserves generation/revision of D reload. A post-write uncertainty is not reported as a rollback.
- worldAdapter.inspect(identity): absent only if namespace proven fresh, committed only after real D authenticated save reload with exact operatingStreetId, worldId, ruleModuleId, settingsVersionId, positive generation/revision and reloadVerified:true. Recovery-required/uncertain means preserve all data and refuse creation. No caller-supplied asset, RNG or clock.
- worldAdapter.initialize(identity): invoke D source initialization for exact reserved World ID; no success claim until independent inspect. D must own world CAS and guard concurrent creation. The adapter needs trusted namespace/setting binding; never accept a client path or assertion.

Retry after D publication but before metadata completion inspects first, so it does not initialize again. Verified receipt cannot silently change or be recreated if world disappears. There is deliberately NO activation, production storage backend, account association mutation, or real D adapter. The controlled in-memory port in the test is not a durable implementation and does not simulate actual economic assets.

## Test classification and evidence

- e-platform-street-initialization.test.mjs: nine controlled adapter tests (recreation of coordinator using retained memory, not disk restart); two streets, race, admin refusal, reserve failure, D failure before/after write, metadata completion before/after write, wrong identity, recovery, duplicate world and lost verified world. No formal activation.
- e-platform-d-world-isolation.test.mjs: one actual D subprocess + HTTP control, two private temp directories and separate loopback endpoints, legal source registration/login, same numeric shop ID in two worlds, cross-cookie denial, positive source buy after gift/discard, unaffected B market/warehouse, D v2 restart/relogin. No master account; same name in two worlds is not identity linking. E mapping is diagnostic after D independently chose random UUID, not a formal E open-street path. No fixed RNG, injected funds, or modified core.
- E1 dedicated and full CI initially queued; E2 tests not yet run by Node or verified CI. Any direct JavaScript checks separately recorded in handoff. Existing historical save compatibility and true player acceptance unchanged.

## Next

D coordination is required for reusable source initialization with explicit World ID and trusted namespace, safe account authority handoff, and settlement command. E should build concrete durable metadata storage after reviewing missing product planning document, with failure injection, backup/restart, and transaction fence; then replace controlled ports. No second game state, no new credentials, no production claims. F receives actual API after authorization and wiring. C may independently verify the exact actual D isolation candidate; do not treat E tests as C or human acceptance.
