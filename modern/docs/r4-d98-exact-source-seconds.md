# D98 — exact-second source candidate

- D91 requires actual seconds, not repeated minute commands. Extend only the stable reviewed pure normal/crossing candidate with exclusive exactSeconds (1..3600, inherited candidate budget).
- Existing minute seed/draw identity stays unchanged; integer-minute seconds normalize to same identity; other durations use ["seconds",n]. This is the existing deterministic local replay strategy, not a claim of original native random seed identity. No probability/range/formula edits.
- Added native Perl parity checks for 301s normal and 300+1s crossing, continuation, immutable input and legacy rejection. CI pending.
- Still noncommittable: no HTTP/player time field, no account-time CAS admission, no new replay proof format, no fallback/rounding for longer idle spans. Production fingerprint remains strict; D97 offline migration reruns against this tree. Source-only single shop inventory scope and resource bounds remain. Next: authenticated server-observed clock and exact-second replay/durable disk proof, longer idle and lifecycle scope before production admission.
