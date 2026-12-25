/** E1 in-memory platform domain candidate; no formal account, save, or game authority. */
import {listStreetRuleProfiles} from './street-rule-profiles.mjs';
export function createPlatformRegistry({authorizeAdministrator} = {}) {
  if (typeof authorizeAdministrator !== 'function') throw new TypeError('trusted administrator authorizer required');
  const fail = code => { const error = new Error(code); error.code = code; throw error; };
  const fields = (value, keys) => value !== null && typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Reflect.ownKeys(value).length === keys.length && keys.every(key => {
      const d = Object.getOwnPropertyDescriptor(value, key);
      return d && Object.hasOwn(d, 'value') && d.enumerable;
    });
  const streetId = value => typeof value === 'string' && /^street-[a-z0-9][a-z0-9-]{0,62}$/.test(value);
  const accountId = value => typeof value === 'string' && /^account-[a-z0-9][a-z0-9-]{0,62}$/.test(value);
  const worldId = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
  const versions = Object.freeze(listStreetRuleProfiles().map(profile => Object.freeze({
    settingsVersionId: profile.settingsVersionId,
    ruleModuleId: profile.ruleModuleId,
    sourceBaseline: profile.sourceBaseline,
    originalCoreCommit: profile.originalCoreCommit,
    contentPins: profile.contentPins,
    status: 'fixed-source-reference',
    initialResources: 'delegated-to-source-game-core',
    settlement: 'delegated-to-source-game-core'
  })));
  const findVersion = id => versions.find(version => version.settingsVersionId === id) ?? null;
  const streets = new Map(), worlds = new Map();
  function requireAdmin(context) {
    if (authorizeAdministrator(context) !== true) fail('PLATFORM_ADMIN_REQUIRED');
  }
  function lookup(id) {
    if (!streetId(id)) fail('INVALID_OPERATING_STREET_ID');
    const row = streets.get(id);
    if (!row) fail('OPERATING_STREET_NOT_FOUND');
    return row;
  }
  function validateStreetRequest(context, request) {
    requireAdmin(context);
    if (!fields(request, ['operatingStreetId', 'settingsVersionId', 'worldId'])) fail('INVALID_STREET_REQUEST');
    const {operatingStreetId, settingsVersionId, worldId: id} = request;
    if (!streetId(operatingStreetId)) fail('INVALID_OPERATING_STREET_ID');
    const version = findVersion(settingsVersionId);
    if (version === null) fail('SETTINGS_VERSION_NOT_FOUND');
    if (!worldId(id)) fail('INVALID_WORLD_ID');
    return Object.freeze({operatingStreetId, settingsVersionId, worldId:id, ruleModuleId:version.ruleModuleId});
  }
  function reserveStreet(context, request) {
    const identity = validateStreetRequest(context,request);
    const {operatingStreetId,settingsVersionId,worldId:id} = identity;
    const prior = streets.get(operatingStreetId);
    if (prior) {
      if (prior.settingsVersionId !== settingsVersionId || prior.worldId !== id) fail('STREET_RESERVATION_CONFLICT');
      return prior;
    }
    if (worlds.has(id)) fail('WORLD_ALREADY_RESERVED');
    const row = Object.freeze({...identity, initializationState: 'reserved'});
    streets.set(operatingStreetId, row);
    worlds.set(id, operatingStreetId);
    return row;
  }
  function beginInitialization(context, id) {
    requireAdmin(context);
    const prior = lookup(id);
    if (prior.initializationState === 'initializing') return prior;
    const next = Object.freeze({...prior, initializationState: 'initializing'});
    streets.set(id, next);
    return next;
  }
  // Candidate constraint check only. No credential, login, shop creation, or durable binding authority.
  // The future D integration must read actual active shops and commit ownership atomically or recoverably.
  function checkActiveBindingCandidates(context, rows) {
    requireAdmin(context);
    if (!Array.isArray(rows)) fail('INVALID_BINDING_CANDIDATES');
    const owners = new Set(), shops = new Set(), result = [];
    for (const row of rows) {
      if (!fields(row, ['accountId', 'operatingStreetId', 'worldId', 'shopId']) ||
          !accountId(row.accountId) || !Number.isSafeInteger(row.shopId) || row.shopId < 100) fail('INVALID_BINDING_CANDIDATE');
      const street = lookup(row.operatingStreetId);
      if (street.worldId !== row.worldId) fail('BINDING_WORLD_MISMATCH');
      const ownerKey = JSON.stringify([row.accountId, row.operatingStreetId]);
      const shopKey = JSON.stringify([row.worldId, row.shopId]);
      if (owners.has(ownerKey)) fail('ACCOUNT_STREET_ALREADY_BOUND');
      if (shops.has(shopKey)) fail('SHOP_ALREADY_BOUND');
      owners.add(ownerKey); shops.add(shopKey);
      result.push(Object.freeze({...row}));
    }
    return Object.freeze(result);
  }
  return Object.freeze({
    getSettingsVersion(id) { return findVersion(id); },
    listSettingsVersions() { return versions; },
    validateStreetRequest, reserveStreet, beginInitialization, checkActiveBindingCandidates,
    getStreet(context, id) { requireAdmin(context); return lookup(id); },
    listStreets(context) { requireAdmin(context); return Object.freeze([...streets.values()]); }
  });
}
