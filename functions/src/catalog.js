const {ServerValue} = require("firebase-admin/database");
const {db} = require("./db");

const CHECK_MS = 10 * 1000; // how often to ask whether the menu changed
const RATINGS_MS = 5 * 60 * 1000; // ratings may lag a few minutes
const QUEUE_MS = 10 * 1000;
let menuCache = null;
let menuLoad = null;
let queueCache = null;
let queueUntil = 0;
let queueLoad = null;

// Admin writes add this to their update so every instance reloads the menu.
const CATALOG_CHANGED = {"meta/catalog": ServerValue.increment(1)};

const finalPrice = (item, settings) => {
  const d = Math.max(item.discount || 0,
      (settings.sectionDiscounts || {})[item.category] || 0);
  return Math.round(item.price * (100 - d) / 100);
};

const val = (path) => db.ref(path).get().then((s) => s.val() || {});

// Menu, settings and dish ratings, kept in memory. Every few seconds one tiny
// read of meta/catalog tells whether the admin changed anything; the menu
// itself is downloaded again only then.
const loadCatalog = async () => {
  const now = Date.now();
  const c = menuCache;
  const version = (await db.ref("meta/catalog").get()).val() || 0;
  const changed = !c || version !== c.version;
  const rerate = changed || now - c.ratedAt > RATINGS_MS;
  const [menu, settings, ratings] = await Promise.all([
    changed ? val("menu") : c.menu,
    changed ? val("settings") : c.settings,
    rerate ? val("ratings") : c.ratings,
  ]);
  return {menu, settings, ratings, version, checkedAt: now,
    ratedAt: rerate ? now : c.ratedAt};
};

const catalog = async () => {
  if (menuCache && Date.now() - menuCache.checkedAt < CHECK_MS) {
    return menuCache;
  }
  // Requests arriving together share one load.
  menuLoad ||= loadCatalog().finally(() => {
    menuLoad = null;
  });
  return menuCache = await menuLoad;
};

const clearCatalog = () => {
  menuCache = null;
};

// Cooking order: food already on the tawa, then the rest; oldest first
// within each group.
const STARTED = ["preparing", "ready"];
const rank = (o) => STARTED.includes(o.status) ? 0 : 1;
// Paid orders: only these count toward the wait, as an unpaid one may
// never be cooked.
const paidOnly = (orders) => orders.filter((o) => STARTED.includes(o.status));

// An accepted order must be paid within this time, or it expires.
const PAY_MS = 15 * 60 * 1000;
// Don't expire an order while its customer may be in the UPI app.
const PAYING_MS = 5 * 60 * 1000;
const payBy = (o) => (o.acceptedAt || o.createdAt) + PAY_MS;
const overdue = (o, now) => o.status === "accepted" && !o.paidOnline &&
  now > payBy(o) && !(o.rzpAt && now - o.rzpAt < PAYING_MS);

// A ready order waiting at the counter clears itself this long after it was
// marked ready: it counts as served, so staff needn't tap Served.
const COLLECT_MS = 15 * 60 * 1000;
const clearBy = (o) => (o.readyAt || o.preparingAt || o.createdAt) + COLLECT_MS;
const uncollected = (o, now) => o.status === "ready" && now > clearBy(o);

// Marks a ready order served once its time at the counter is up.
const autoServe = async (id) => {
  await db.ref(`orders/${id}`).transaction((o) => {
    if (o === null) return null; // Not loaded yet; Firebase retries.
    const now = Date.now();
    if (!uncollected(o, now)) return; // Abort: served already, or moved on.
    return {...o, status: "served", active: false, servedAt: now,
      autoServed: true};
  });
};

// Razorpay is asked about an overdue order at most once a minute, so the
// queue doesn't wait on it at every load.
const askedAt = new Map();
const ASK_MS = 60 * 1000;

// Moves one unpaid order out of the queue: "expired", "paid" if Razorpay
// says it was paid after all, or "kept" if that couldn't be checked yet.
const expire = async (id, order) => {
  if (order.rzp) {
    if (Date.now() - (askedAt.get(id) || 0) < ASK_MS) return "kept";
    askedAt.set(id, Date.now());
    if (askedAt.size > 500) askedAt.delete(askedAt.keys().next().value);
    // Required here: razorpay.js needs this file first.
    const paid = await require("./razorpay").confirm(id, order)
        .catch(() => null);
    if (paid !== false) return paid ? "paid" : "kept";
  }
  const {committed} = await db.ref(`orders/${id}`).transaction((o) => {
    if (o === null) return null; // Not loaded yet; Firebase retries.
    if (!overdue(o, Date.now())) return; // Abort: paid or moved on.
    return {...o, status: "expired", active: false, expiredAt: Date.now()};
  });
  return committed ? "expired" : "kept";
};

// Orders still in the kitchen's hands, in cooking order. Unpaid orders past
// their time are expired on the way, and ready orders nobody cleared are
// marked served.
const loadQueue = async () => {
  const snap = await db.ref("orders").orderByChild("active").equalTo(true)
      .get();
  const now = Date.now();
  const list = [];
  const due = [];
  snap.forEach((s) => {
    const o = {id: s.key, ...s.val()};
    (overdue(o, now) || uncollected(o, now) ? due : list).push(o);
  });
  const outcome = await Promise.all(due.map(async (o) => {
    // Served now or already: either way it has left the queue. Kept only if
    // the database couldn't be written, to try again next time.
    if (o.status === "ready") return autoServe(o.id).then(() => null, () => o);
    const done = await expire(o.id, o).catch(() => "kept");
    // Paid after all: it's on the tawa now, so read it as it is.
    if (done === "paid") {
      return {id: o.id, ...(await db.ref(`orders/${o.id}`).get()).val()};
    }
    return done === "kept" && o;
  }));
  list.push(...outcome.filter(Boolean));
  return list.sort((a, b) => rank(a) - rank(b) || a.createdAt - b.createdAt);
};

const activeOrders = async () => {
  if (queueCache && queueUntil > Date.now()) return queueCache;
  queueLoad ||= loadQueue().finally(() => {
    queueLoad = null;
  });
  queueCache = await queueLoad;
  queueUntil = Date.now() + QUEUE_MS;
  return queueCache;
};

const clearQueue = () => {
  queueCache = null;
};

// An order's lines still to cook: not those made ready one by one.
const uncooked = (o) => o.items.filter((i) => !i.ready);
const cookMinutes = (orders) => orders.flatMap(uncooked)
    .reduce((n, i) => n + i.qty * i.prepMin, 0);

// Plays the orders, in cooking order, through the kitchen's tawas. Each tawa
// cooks one dish at a time, so more tawas don't make a single dish faster.
// Returns the time each tawa is free, and when the last order is done.
const schedule = (orders, settings, now) => {
  const free = Array(Math.max(1, settings.tawas || 1)).fill(0);
  // Each dish goes on the tawa that is free first.
  const put = (l, finish) => {
    let end = 0;
    for (let n = 0; n < l.qty; n++) {
      const k = free.indexOf(Math.min(...free));
      free[k] = finish(free[k]);
      end = Math.max(end, free[k]);
    }
    return end;
  };
  // Finished dishes first: they show when their tawa was free again.
  orders.flatMap((o) => o.items.map((l) =>
    ({qty: l.qty, at: l.ready || (o.status === "ready" && o.readyAt)})))
      .filter((l) => l.at).sort((x, y) => x.at - y.at)
      .forEach((l) => put(l, (from) => Math.max(from, l.at)));
  let done = now;
  for (const o of orders) {
    const since = o.status === "preparing" && o.preparingAt || now;
    // A dish that is late still keeps its tawa busy until now.
    done = o.status === "ready" ? now : Math.max(now, ...uncooked(o).map((l) =>
      put(l, (from) =>
        Math.max(now, Math.max(from, since) + l.prepMin * 60000))));
  }
  return {free, done};
};

// Minutes until the last of these orders is ready.
const waitMinutes = (orders, settings, now = Date.now()) =>
  Math.ceil((schedule(orders, settings, now).done - now) / 60000);

// GET /menu (public)
// ratings/{dishId} holds how many people gave 1..5 stars: {s1, ..., s5}.
const ratingOf = (r = {}) => {
  const dist = [1, 2, 3, 4, 5].map((n) => Math.max(0, r[`s${n}`] || 0));
  const count = dist.reduce((a, b) => a + b, 0);
  const avg = count &&
    Math.round(dist.reduce((a, b, i) => a + b * (i + 1), 0) / count * 10) / 10;
  return {avg, count, dist};
};

const getMenu = async (req, res) => {
  const {menu, settings, ratings} = await catalog();
  const items = Object.entries(menu).map(([id, m]) => ({
    id,
    name: m.name,
    desc: m.desc || null,
    category: m.category,
    price: m.price ?? null,
    finalPrice: m.price == null ? null : finalPrice(m, settings),
    serves: m.serves || 1,
    prepMin: m.prepMin || 5,
    pack: m.pack || 0,
    img: m.img || null,
    available: m.available !== false && m.price != null,
    jain: m.jain === true,
    sort: m.sort ?? 0,
    rating: ratingOf(ratings[id]),
  })).sort((a, b) => a.sort - b.sort);
  // Not cached by browsers or Hosting, so price changes show at once.
  res.set("Cache-Control", "no-cache");
  res.json({
    items,
    bestIds: settings.bestIds || [],
    promotedId: settings.promotedId || null,
  });
};

// New orders are accepted without staff, unless the admin turned that off.
const autoAccept = (settings) => settings.autoAccept !== false;

// GET /kitchen (public): queue size and wait for a new order. Only paid
// orders count: an unpaid one may never be cooked.
const getKitchen = async (req, res) => {
  const [{settings}, queue] = await Promise.all([catalog(), activeOrders()]);
  const orders = paidOnly(queue);
  const dishes = orders.flatMap(uncooked).reduce((n, i) => n + i.qty, 0);
  const now = Date.now();
  // Minutes until each tawa is free, so the basket can add its own dishes.
  const busy = schedule(orders, settings, now).free
      .map((t) => Math.max(0, t - now) / 60000);
  res.json({
    open: settings.acceptingOrders !== false,
    autoAccept: autoAccept(settings),
    queue: orders.length,
    avgPrepMin: dishes ? Math.round(cookMinutes(orders) / dishes) : null,
    waitMin: Math.ceil(Math.min(...busy)),
    tawas: busy.length,
    busy,
  });
};

module.exports = {
  catalog, clearCatalog, CATALOG_CHANGED, activeOrders, clearQueue, finalPrice,
  waitMinutes, ratingOf, getMenu, getKitchen, payBy, paidOnly,
  autoAccept,
  clearBy,
};
