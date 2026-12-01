const {db} = require("./db");

const TTL = 10 * 1000;
let menuCache = null;
let menuUntil = 0;
let queueCache = null;
let queueUntil = 0;

const finalPrice = (item, settings) => {
  const d = Math.max(item.discount || 0,
      (settings.sectionDiscounts || {})[item.category] || 0);
  return Math.round(item.price * (100 - d) / 100);
};

// Menu, settings and dish ratings, cached for a few seconds per instance.
const catalog = async () => {
  if (menuCache && menuUntil > Date.now()) return menuCache;
  const [menu, settings, ratings] = await Promise.all([
    db.ref("menu").get(), db.ref("settings").get(), db.ref("ratings").get(),
  ]);
  menuCache = {menu: menu.val() || {}, settings: settings.val() || {},
    ratings: ratings.val() || {}};
  menuUntil = Date.now() + TTL;
  return menuCache;
};

const clearCatalog = () => {
  menuCache = null;
};

// Cooking order: food already on the tawa, then I'm Hungry orders, then the
// rest; oldest first within each group.
const STARTED = ["preparing", "ready"];
const rank = (o) => STARTED.includes(o.status) ? 0 : o.hungry ? 1 : 2;

// Orders still in the kitchen's hands, in cooking order.
const activeOrders = async () => {
  if (queueCache && queueUntil > Date.now()) return queueCache;
  const snap = await db.ref("orders").orderByChild("active").equalTo(true)
      .get();
  const list = [];
  snap.forEach((s) => {
    list.push({id: s.key, ...s.val()});
  });
  list.sort((a, b) => rank(a) - rank(b) || a.createdAt - b.createdAt);
  queueCache = list;
  queueUntil = Date.now() + TTL;
  return list;
};

const clearQueue = () => {
  queueCache = null;
};

const cookMinutes = (orders) => orders.reduce((sum, o) =>
  sum + o.items.reduce((n, i) => n + i.qty * i.prepMin, 0), 0);

// Minutes to cook these orders, with the kitchen's tawas working in parallel.
const waitMinutes = (orders, settings) =>
  Math.ceil(cookMinutes(orders) / Math.max(1, settings.tawas || 1));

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
    category: m.category,
    price: m.price ?? null,
    finalPrice: m.price == null ? null : finalPrice(m, settings),
    serves: m.serves || 1,
    prepMin: m.prepMin || 5,
    img: m.img || null,
    available: m.available !== false && m.price != null,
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
  catalog, clearCatalog, activeOrders, clearQueue, finalPrice, waitMinutes,
  hungryFee, HUNGRY, ratingOf, getMenu, getKitchen,
};
