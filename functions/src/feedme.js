const {db} = require("./db");
const {catalog, finalPrice, ratingOf} = require("./catalog");

const SIDES = ["Frankie & Chinese Bhel"]; // shared sides, not one per person
const PAID = ["preparing", "ready", "served"];

// Small seeded random numbers, so "Suggest something different" reshuffles.
const rng = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Why we picked a dish: [kind, words]; kind picks the tag colour.
const reason = (d, times, best) =>
  times > 1 ? ["mine", `You've ordered it ${times} times`] :
  times === 1 ? ["mine", "You've had it before"] :
  d.rating.count >= 3 && d.rating.avg >= 4.5 ?
    ["rated", `Rated ${d.rating.avg}★`] :
  best ? ["best", "Best seller"] :
  d.serves > 1 ? ["share", `Serves ${d.serves}`] : ["pick", "Chef's pick"];

// Dish ids the client sends back: kept lines (with their qty) and dishes to
// leave out. Anything malformed is ignored rather than refused.
const ids = (a, n) => Array.isArray(a) ?
  a.slice(0, n).filter((x) => typeof x === "string" && x.length <= 40) : [];
const kept = (a) => Array.isArray(a) ? a.slice(0, 20).filter((l) =>
  l && typeof l.id === "string" && l.id.length <= 40 &&
  Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= 20) : [];

// POST /feedme {budget, people, noCheese, jain, seed, swap, keep, avoid}: a
// basket that fits the budget, one main per person plus sides, built from the
// customer's own history when they have one and from best sellers and
// ratings otherwise. To swap one dish the client sends its id as swap, the
// other lines as keep [{id, qty}] and the dishes swapped out so far as avoid
// [id]; only that dish is replaced.
const feedMe = async (req, res) => {
  const b = req.body || {};
  const budget = Number.isInteger(b.budget) ? b.budget : 0;
  const people = Number.isInteger(b.people) ? b.people : 0;
  if (budget < 50 || budget > 20000 || people < 1 || people > 20) {
    return res.status(400).json({error: "Pick a budget and how many people."});
  }

  const [{menu, settings, ratings}, history] = await Promise.all([
    catalog(),
    req.uid ? db.ref("orders").orderByChild("uid").equalTo(req.uid).get() :
      null,
  ]);

  // How often this customer has paid for each dish and each section.
  const times = {};
  const sectionLove = {};
  let pastOrders = 0;
  history?.forEach((s) => {
    const o = s.val();
    if (!PAID.includes(o.status)) return;
    pastOrders++;
    for (const l of o.items) {
      times[l.id] = (times[l.id] || 0) + l.qty;
      const cat = menu[l.id]?.category;
      if (cat) sectionLove[cat] = (sectionLove[cat] || 0) + l.qty;
    }
  });

  const best = new Set(settings.bestIds || []);
  const random = rng(((b.seed | 0) % 1000 + 1) * 7919);
  const dishes = Object.entries(menu)
      .filter(([, m]) => m.available !== false && m.price != null &&
        !(b.noCheese && /cheese/i.test(m.name)) &&
        !(b.jain === true && m.jain !== true))
      .map(([id, m]) => {
        const d = {id, name: m.name, category: m.category,
          serves: m.serves || 1, price: finalPrice(m, settings),
          img: m.img || null, rating: ratingOf(ratings[id])};
        const r = d.rating;
        d.score = 3 * Math.min(times[id] || 0, 5) + (best.has(id) ? 2 : 0) +
          (r.count ? (r.avg - 3) * Math.min(r.count, 20) / 10 : 0) +
          Math.min(sectionLove[m.category] || 0, 6) * 0.3 + random() * 2.5;
        [d.kind, d.why] = reason(d, times[id] || 0, best.has(id));
        return d;
      })
      .sort((x, y) => y.score - x.score);

  const side = (d) => SIDES.includes(d.category);
  const avoid = new Set(ids(b.avoid, 50));
  const fresh = (d) => !avoid.has(d.id);
  // Without a fresh dish that fits, a swap may bring an avoided one back.
  const mains = dishes.filter((d) => !side(d));
  const mainsFresh = mains.filter(fresh);
  const sides = [...dishes.filter((d) => side(d) && fresh(d)),
    ...dishes.filter((d) => side(d) && !fresh(d))];
  const cheapest = Math.min(...mains.map((d) => d.price));
  const picked = new Map();
  let left = budget;
  let fed = 0;
  let extra = 0;
  const add = (d) => {
    const p = picked.get(d.id) || {id: d.id, name: d.name, price: d.price,
      img: d.img, why: d.why, kind: d.kind, side: side(d), qty: 0};
    p.qty++;
    picked.set(d.id, p);
    left -= d.price;
    if (side(d)) extra++;
    else fed += d.serves;
  };

  // Lines the customer kept stay, as long as they still fit.
  const byId = new Map(dishes.map((d) => [d.id, d]));
  for (const l of kept(b.keep)) {
    const d = byId.get(l.id);
    for (let i = 0; d && i < l.qty && d.price <= left; i++) add(d);
  }

  // One main per person, keeping enough back to feed everyone else.
  while (fed < people) {
    const room = (d) => d.serves <= people - fed;
    const fits = (d) => room(d) &&
      d.price <= left - cheapest * Math.max(0, people - fed - d.serves);
    const qty = (x) => picked.get(x.id)?.qty || 0;
    // A new dish first, then a second of one, then the cheapest that fits.
    const pick = (list) => list.find((x) => fits(x) && !qty(x)) ||
      list.find((x) => fits(x) && qty(x) < 2) ||
      list.filter((x) => room(x) && x.price <= left)
          .sort((x, y) => x.price - y.price)[0];
    const d = pick(mainsFresh) || pick(mains);
    if (!d) break;
    add(d);
  }
  // Then up to one side for every two people, if money is left. A swap
  // replaces a side only when the dish swapped out was one.
  const swapped = typeof b.swap === "string" && menu[b.swap];
  const most = !swapped ? Math.ceil(people / 2) :
    extra + (SIDES.includes(swapped.category) ? 1 : 0);
  for (const d of sides) {
    if (extra >= most) break;
    if (d.price <= left && !picked.has(d.id)) add(d);
  }

  const lines = [...picked.values()];
  res.json({
    lines,
    total: budget - left,
    left,
    fed: Math.min(fed, people),
    pastOrders,
  });
};

module.exports = {feedMe};
