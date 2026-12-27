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

// Cooking order: food already on the tawa, then I'm Hungry orders, then the
// rest; oldest first within each group.
const STARTED = ["preparing", "ready"];
const rank = (o) => STARTED.includes(o.status) ? 0 : o.hungry ? 1 : 2;

// Orders still in the kitchen's hands, in cooking order.
const loadQueue = async () => {
  const snap = await db.ref("orders").orderByChild("active").equalTo(true)
      .get();
  const list = [];
  snap.forEach((s) => {
    list.push({id: s.key, ...s.val()});
  });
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

// Dishes already handed out one by one need no more cooking.
const cookMinutes = (orders) => orders.reduce((sum, o) =>
  sum + o.items.reduce((n, i) => n + (i.ready ? 0 : i.qty * i.prepMin), 0), 0);

// Cooking still to do for one order: none once it's ready, and less as time
// passes on the tawa.
const minutesLeft = (o, now) => o.status === "ready" ? 0 :
  o.status === "preparing" && o.preparingAt ?
    Math.max(0, cookMinutes([o]) - (now - o.preparingAt) / 60000) :
    cookMinutes([o]);

// Minutes to cook these orders, with the kitchen's tawas working in parallel.
const waitMinutes = (orders, settings, now = Date.now()) => Math.ceil(
    orders.reduce((n, o) => n + minutesLeft(o, now), 0) /
    Math.max(1, settings.tawas || 1));

// I'm Hungry: offered once the normal wait passes `after` minutes. It costs
// `base` rupees, plus `step` more for every further 10 minutes of waiting.
const HUNGRY = {after: 30, base: 20, step: 10};
const hungryFee = (waitMin, settings) => {
  const h = {...HUNGRY, ...settings.hungry};
  if (waitMin <= h.after) return null;
  return h.base + h.step * Math.floor((waitMin - h.after - 1) / 10);
};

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

// GET /kitchen (public): queue size and wait for a new order.
const getKitchen = async (req, res) => {
  const [{settings}, orders] = await Promise.all([catalog(), activeOrders()]);
  const dishes = orders.reduce((n, o) =>
    n + o.items.reduce((m, i) => m + i.qty, 0), 0);
  const waitMin = waitMinutes(orders, settings);
  const fee = hungryFee(waitMin, settings);
  res.json({
    open: settings.acceptingOrders !== false,
    queue: orders.length,
    avgPrepMin: dishes ? Math.round(cookMinutes(orders) / dishes) : null,
    waitMin,
    tawas: Math.max(1, settings.tawas || 1),
    // Wait for the orders a priority order still queues behind.
    hungry: fee === null ? null : {fee, waitMin: waitMinutes(
        orders.filter((o) => rank(o) < 2), settings)},
  });
};

module.exports = {
  catalog, clearCatalog, CATALOG_CHANGED, activeOrders, clearQueue, finalPrice,
  waitMinutes, hungryFee, HUNGRY, ratingOf, getMenu, getKitchen,
};
