# D110 B street lists integration candidate

B58d0431c70775cd708e28a41f0b6794c530142b4 / tree 6ccb267c535863169b6c10749d561b7450008545 proposed patch cf20c6856a12509baf327161dbacd3794ad5892d. Raw overlay CI 46956883121/job 143733562694: Node v22.23.5, 14/14, no skip/failure on D103.1. The upstream source projector in D is identical to the tested overlay base; B's unrelated pagination export is not required. Integrate only the actual committed read adapter, endpoint, source pins and original full HTTP/restart test, prefix D110 to discover it in D focused CI.

Preserve D108 shared service lifecycle, D105 schedule, D106 managed registration/receipt, D109 clock projection, original single-shop guard. GET /api/account/street-lists is owner-session authenticated, no raw private fields, no mutations and no peer-purchase authority. Source buy intent is a projection only. No UI changes; F owns display and route usage.

Entrypoint blob c54df0094bed6fdc5f3e90670a0848b69e8c85be; D80/D101 offline migration target pin updated for source fingerprint change. No automatic migration of existing D108 saves is authorized. D110 raw CI pending.
