# F82 — F81 Chromium CAS/ACL oracle correction

F81 exact CI 47090387982, native job 144197465451, raw failure at registration-publication test line 200: expected 401, actual 409. Earlier browser steps (legal source PLUS, purchase, USE 11, job and result/log assertions) reached the denial assertion. No formal player acceptance or final reload proof claimed from that failed run.

The existing publisher exchangeGiftInternal checks revision before resolving the session actor. F81 replayed the old revision 5 after revision 6 had committed, without a cookie. 409 REVISION_CONFLICT is therefore the actual current contract. F82 separates current revision anonymous ACL (401 before and after USE), stale anonymous CAS (409), and real authenticated Chromium stale replay (409); verifies unchanged publisher generation/revision and encoded world before/after denial, retains original acquisition/result/reload/history assertions and adds the deliberate replay to the exact POST trace. No runtime or source pins changed. Await exact CI.

Historical F76 empty-market failure and F79 P5 expenditure failure remain recorded; no weakening of those tests.
