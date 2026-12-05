import { createHash } from 'node:crypto';
const pin = 'da98ed860da73f6e4d8853d9dd3971e4c016ed0f';
const reviews = new WeakSet(), int = Number.isSafeInteger;
const fail = () => { throw new Error('unreviewed guild command form snapshot'); };
const code = s => typeof s === 'string' && /^[a-z][a-z0-9_]*$/.test(s);
const truth = s => !!s && s !== '0';
export function reviewGuildCommandForms(source) {
  if (typeof source !== 'string' || createHash('sha1').update('blob ' + Buffer.byteLength(source) + '\0').update(source).digest('hex') !== pin) fail();
  const review = Object.freeze({ committable: false }); reviews.add(review); return review;
}
// Only for the trusted gd headquarters context. guilds uses the observed source key order.
export function projectGuildCommandForms({ review, street, actor, guilds, stockSeconds }) {
  if (!reviews.has(review) || !code(street) || !actor || actor.status !== 1 || !int(actor.id) || actor.id <= 0 || !code(actor.guild) || !int(actor.money) || typeof actor.title !== 'string' || !int(stockSeconds) || !Array.isArray(guilds)) fail();
  const seen = new Set();
  for (const g of guilds) {
    if (!g || !code(g.code) || seen.has(g.code) || typeof g.name !== 'string' || !int(g.money) || !int(g.atk) || (g.detail !== null && (!g.detail || typeof g.detail.leadt !== 'string' || !int(g.detail.leader) || !int(g.detail.representative)))) fail();
    seen.add(g.code);
  }
  const own = guilds.find(g => g.code === actor.guild);
  if (!own || !truth(own.name)) fail();
  const stock = actor.money - 100000;
  if (!int(stock)) fail();
  const fund = { reason: stock < 100000 ? '資金の余裕がありません' : null, options: [] };
  if (!fund.reason) {
    fund.options.push({ value: 0, label: '' });
    let previous = 0;
    for (const value of [1000, 10000, 100000, 1000000, stock].sort((a,b)=>a-b)) {
      if (stock < value || value === previous) break;
      fund.options.push({ value, label: String(value) + (value === stock ? '(最大額)' : '') });
      previous = value;
    }
  }
  const blocked = !truth(actor.title) ? '肩書きがつかないと実行できません' : stockSeconds < 10800 ? '時間が足りません' : null;
  const targets = guilds.filter(g => g.money > own.money).map(g => ({ value: g.code, label: g.name }));
  const br = { reason: blocked || (!targets.length ? '相手がいません' : null), targets: [], timeSeconds: null };
  if (!br.reason) { br.targets = [{ value: '', label: '' }, ...targets]; br.timeSeconds = 10800; }
  const d = own.detail;
  let force = null;
  if (d && ((d.leadt === street && d.leader === actor.id) || d.representative === actor.id)) {
    const reason = blocked || (own.atk > 990 ? '増強の必要がありません' : null);
    force = { reason, timeSeconds: reason ? null : 10800, treasuryDivisor: reason ? null : 4 };
  }
  return { committable: false, fund, break: br, force };
}
