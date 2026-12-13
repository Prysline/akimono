/** E2 orchestration candidate. Ports must be server-private and durable in a future production integration. */
export function createStreetInitializationCoordinator({registry,intentStore,worldAdapter} = {}) {
  if (typeof registry?.validateStreetRequest !== 'function' ||
      ['withStreetLease','reserve','complete'].some(key => typeof intentStore?.[key] !== 'function') ||
      ['inspect','initialize'].some(key => typeof worldAdapter?.[key] !== 'function')) {
    throw new TypeError('trusted E registry, durable intent and D world ports required');
  }
  const fail = code => { const error = new Error(code); error.code = code; throw error; };
  const keys = ['operatingStreetId','settingsVersionId','ruleModuleId','worldId'];
  const identity = row => Object.freeze(Object.fromEntries(keys.map(key => [key,row[key]])));
  const same = (a,b) => a && b && keys.every(key => a[key] === b[key]);
  const positive = n => Number.isSafeInteger(n) && n > 0;
  function receipt(row,expected) {
    if (!same(row,expected) || row.state !== 'committed' || row.reloadVerified !== true ||
        !positive(row.generation) || !positive(row.revision)) fail('WORLD_INITIALIZATION_NOT_VERIFIED');
    return Object.freeze({...identity(row),generation:row.generation,revision:row.revision});
  }
  function sameReceipt(a,b) {
    return same(a,b) && positive(a.generation) && positive(a.revision) &&
      a.generation === b.generation && a.revision === b.revision;
  }
  function checkIntent(row,expected) {
    if (!same(row,expected) || !['pending','verified'].includes(row.state) ||
        (row.state === 'pending' ? row.receipt !== null :
          !same(row.receipt,expected) || !positive(row.receipt.generation) || !positive(row.receipt.revision))) {
      fail('STREET_INTENT_CONFLICT');
    }
  }
  function checkInspection(result) {
    if (result?.state === 'recovery-required' || result?.state === 'uncertain') fail('WORLD_RECOVERY_REQUIRED');
    if (result?.state !== 'committed' && result?.state !== 'absent') fail('WORLD_INSPECTION_INVALID');
  }
  async function prepare(context,request) {
    // No storage or world call before the registry's trusted administrator gate.
    // Validation must not create a parallel in-memory reservation before the durable CAS.
    const expected = identity(registry.validateStreetRequest(context,request));
    const requireCurrentAdmin = () => registry.validateStreetRequest(context,{operatingStreetId:expected.operatingStreetId,
      settingsVersionId:expected.settingsVersionId,worldId:expected.worldId});
    return intentStore.withStreetLease(expected.operatingStreetId,async () => {
      // The lease may have queued behind another operation; admission can change meanwhile.
      requireCurrentAdmin();
      // reserve must durably enforce BOTH unique operatingStreetId and unique worldId,
      // including across processes and coordinator restarts, before any game write.
      const intent = await intentStore.reserve(expected);
      checkIntent(intent,expected);
      requireCurrentAdmin();
      async function recheckIntent() {
        requireCurrentAdmin();
        const fresh = await intentStore.reserve(expected);
        checkIntent(fresh,expected);
        if (fresh.state !== intent.state || (fresh.state === 'verified' && !sameReceipt(fresh.receipt,intent.receipt)))
          fail('STREET_INTENT_CONFLICT');
      }
      let observed = await worldAdapter.inspect(expected);
      checkInspection(observed);
      if (observed.state === 'absent') {
        if (intent.state === 'verified') fail('WORLD_RECOVERY_REQUIRED');
        // "absent" must mean proven fresh, not missing/unreadable slots.
        // Any uncertain error is propagated. A later call inspects before retrying.
        await recheckIntent();
        // Recheck in the caller's synchronous segment AFTER the awaited durable check.
        requireCurrentAdmin();
        await worldAdapter.initialize(expected);
        requireCurrentAdmin();
        observed = await worldAdapter.inspect(expected);
        checkInspection(observed);
      }
      await recheckIntent();
      requireCurrentAdmin();
      const verified = receipt(observed,expected);
      if (intent.state === 'verified') {
        if (!sameReceipt(intent.receipt,verified)) fail('STREET_RECEIPT_MISMATCH');
      } else {
        // complete must atomically compare the pending identity and save this receipt.
        const completed = await intentStore.complete(expected,verified);
        checkIntent(completed,expected);
        if (completed.state !== 'verified' || !sameReceipt(completed.receipt,verified)) fail('STREET_INTENT_CONFLICT');
      }
      // No active/open state and no game or account authority is exposed by this candidate.
      requireCurrentAdmin();
      return Object.freeze({state:'initialization-verified',receipt:verified});
    });
  }
  return Object.freeze({prepare});
}
