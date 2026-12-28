const {admin, db} = require("./db");
const {catalog, activeOrders, clearQueue, clearCatalog, CATALOG_CHANGED,
  payBy, clearBy} = require("./catalog");
const {parseOrder, nextToken} = require("./orders");
const {recordSale} = require("./sales");

const DAY_MS = 24 * 60 * 60 * 1000;
const ID = /^[-\w]{1,40}$/;
const UID = /^[a-f0-9]{32}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[^.#$/[\]]{1,40}$/; // Allowed as a database key.

// Allowed status changes. "preparing" means payment was received.
const NEXT = {
  pending: ["accepted", "rejected"],
  accepted: ["preparing", "rejected"],
  preparing: ["ready"],
  ready: ["served"],
};
const DONE = ["served", "rejected"];

const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const bad = (res, error = "Please check the details.") =>
  res.status(400).json({error});
const notFound = (res) => res.status(404).json({error: "Not found"});
const istStart = (day) => Date.parse(`${day}T00:00:00+05:30`);

// Valid "from"/"to" query dates no more than maxDays apart, or null.
const range = (q, maxDays) => {
  const {from, to} = q;
  if (!DATE.test(from) || !DATE.test(to)) return null;
  const days = (istStart(to) - istStart(from)) / DAY_MS;
  return days >= 0 && days < maxDays ? {from, to} : null;
};

// Only Firebase Auth users with the `admin` custom claim get through.
const requireAdmin = async (req, res, next) => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  const claims = m &&
    await admin.auth().verifyIdToken(m[1]).catch(() => null);
  if (!claims || claims.admin !== true) {
    return res.status(403).json({error: "Admins only"});
  }
  next();
};

// GET /admin/orders: everything the kitchen still has to deal with.
const listOrders = async (req, res) => {
  clearQueue();
  const [orders, {settings}] = await Promise.all([activeOrders(), catalog()]);
  // When each unpaid order expires, and when each ready one clears itself,
  // so the board needn't know the rules.
  res.json({orders: orders.map((o) =>
    o.status === "accepted" ? {...o, payBy: payBy(o)} :
    o.status === "ready" ? {...o, clearBy: clearBy(o)} : o),
  open: settings.acceptingOrders !== false});
};

// POST /admin/orders/:id/status {status}
const setStatus = async (req, res) => {
  const {status} = req.body || {};
  if (!ID.test(req.params.id)) return notFound(res);
  const {committed, snapshot} = await db.ref(`orders/${req.params.id}`)
      .transaction((o) => {
        if (o === null) return null; // Not loaded yet; Firebase retries.
        if (!(NEXT[o.status] || []).includes(status)) return; // Abort.
        const now = Date.now();
        // Dishes served one by one follow the whole order, so none is left
        // with a Ready or Served button that can no longer work.
        const each = o.serve === "each" && ["ready", "served"].includes(status);
        const items = each ? o.items.map((l) => ({...l, ready: l.ready || now,
          ...(status === "served" && {served: l.served || now})})) : o.items;
        return {...o, items, status, active: !DONE.includes(status),
          [`${status}At`]: now};
      });
  if (!committed || !snapshot.exists()) {
    return res.status(409).json({error: "Order changed. Refresh and retry."});
  }
  if (status === "preparing") await recordSale(snapshot.val());
  clearQueue();
  res.json({status});
};

// POST /admin/orders/:id/items/:n {status}: for orders served one by one,
// marks one dish "ready" (cooked) or "served" (handed over). The order is
// ready once every dish is cooked, and served once every dish is handed over.
const setItemStatus = async (req, res) => {
  const {status} = req.body || {};
  const n = Number(req.params.n);
  if (!ID.test(req.params.id) || !int(n, 0, 29)) return notFound(res);
  const {committed, snapshot} = await db.ref(`orders/${req.params.id}`)
      .transaction((o) => {
        if (o === null) return null; // Not loaded yet; Firebase retries.
        const line = o.serve === "each" && o.items[n];
        const ok = line && (status === "ready" ?
          o.status === "preparing" && !line.ready :
          status === "served" && ["preparing", "ready"].includes(o.status) &&
            line.ready && !line.served);
        if (!ok) return; // Abort.
        const now = Date.now();
        const items = o.items.map((l, i) =>
          i === n ? {...l, [status]: now} : l);
        const next = items.every((l) => l.served) ? "served" :
          items.every((l) => l.ready) ? "ready" : o.status;
        return {...o, items, ...(next !== o.status && {status: next,
          active: !DONE.includes(next), [`${next}At`]: now})};
      });
  if (!committed || !snapshot.exists()) {
    return res.status(409).json({error: "Order changed. Refresh and retry."});
  }
  clearQueue();
  res.json({status: snapshot.val().status});
};

// POST /admin/orders {name, phone?, mode, table?, notes?, pay, items, paid}:
// an order taken at the counter for someone without their phone. It needs
// no approval; when paid now it goes straight onto the tawa.
const counterOrder = async (req, res) => {
  const b = {name: "Walk-in", ...req.body};
  const {menu, settings} = await catalog();
  const {error, amount, fields} = parseOrder(b, menu, settings);
  if (error) return bad(res, error);
  const now = Date.now();
  const status = b.paid === false ? "accepted" : "preparing";
  const order = {
    uid: null,
    counter: true,
    token: await nextToken(),
    ...fields,
    total: amount,
    status,
    active: true,
    createdAt: now,
    acceptedAt: now,
    ...(status === "preparing" && {preparingAt: now}),
  };
  const ref = db.ref("orders").push();
  await ref.set(order);
  if (status === "preparing") await recordSale(order);
  clearQueue();
  res.status(201).json({id: ref.key, token: order.token, total: order.total});
};

// GET /admin/orders/history?from&to (up to 92 days)
const orderHistory = async (req, res) => {
  const r = range(req.query, 92);
  if (!r) return bad(res, "Pick a date range of up to 3 months.");
  const snap = await db.ref("orders").orderByChild("createdAt")
      .startAt(istStart(r.from)).endAt(istStart(r.to) + DAY_MS - 1).get();
  const orders = [];
  snap.forEach((s) => {
    orders.unshift({id: s.key, ...s.val()});
  });
  res.json({orders});
};

// POST /admin/settings: any of the fields below.
const updateSettings = async (req, res) => {
  const b = req.body || {};
  const s = {};
  if ("acceptingOrders" in b) s.acceptingOrders = b.acceptingOrders === true;
  if ("tawas" in b) {
    if (!int(b.tawas, 1, 20)) return bad(res);
    s.tawas = b.tawas;
  }
  if ("promotedId" in b) {
    if (b.promotedId !== null && !ID.test(b.promotedId)) return bad(res);
    s.promotedId = b.promotedId;
  }
  if ("bestIds" in b) {
    const ids = b.bestIds;
    if (!Array.isArray(ids) || ids.length > 8 ||
        !ids.every((x) => typeof x === "string" && ID.test(x))) {
      return bad(res);
    }
    s.bestIds = ids;
  }
  if ("sectionDiscounts" in b) {
    const d = b.sectionDiscounts;
    if (!d || typeof d !== "object" ||
        !Object.entries(d).every(([k, v]) => KEY.test(k) && int(v, 0, 90))) {
      return bad(res);
    }
    s.sectionDiscounts = d;
  }
  const paths = {...CATALOG_CHANGED};
  for (const [k, v] of Object.entries(s)) paths[`settings/${k}`] = v;
  await db.ref().update(paths);
  clearCatalog();
  res.json(s);
};

// GET /admin/menu: every dish with its raw fields, plus settings.
const getMenu = async (req, res) => {
  clearCatalog();
  res.json(await catalog());
};

// A clean dish record from input, or null if any field is invalid.
const dish = (b, sort) => {
  const d = {
    name: typeof b.name === "string" ? b.name.trim() : "",
    // What's in it, in a line or two, shown on the menu.
    desc: typeof b.desc === "string" ? b.desc.trim() : "",
    category: typeof b.category === "string" ? b.category.trim() : "",
    price: b.price ?? null,
    discount: b.discount ?? 0,
    prepMin: b.prepMin ?? 5,
    serves: b.serves ?? 1,
    pack: b.pack ?? 0, // Packaging ₹ for each one taken away.
    available: b.available !== false,
    // Can also be made Jain: no onion, garlic, potato or root vegetables.
    jain: b.jain === true,
    img: b.img || null,
    sort,
  };
  const ok = d.name && d.name.length <= 60 && d.desc.length <= 160 &&
    KEY.test(d.category) &&
    (d.price === null || int(d.price, 1, 5000)) && int(d.discount, 0, 90) &&
    int(d.prepMin, 1, 60) && int(d.serves, 1, 10) && int(d.pack, 0, 100) &&
    // A full https URL, or a path on this site such as /dishes/x.jpg.
    (d.img === null ||
      /^(https:\/\/|\/(?!\/))[^\s"'()<>\\]{1,490}$/.test(d.img));
  return ok ? d : null;
};

// POST /admin/menu (new dish) and PUT /admin/menu/:id (edit dish)
const saveDish = async (req, res) => {
  const id = req.params.id || db.ref("menu").push().key;
  if (!ID.test(id)) return notFound(res);
  const ref = db.ref(`menu/${id}`);
  const old = req.params.id ? (await ref.get()).val() : {sort: Date.now()};
  if (!old) return notFound(res);
  const d = dish({...old, ...req.body}, old.sort);
  if (!d) return bad(res);
  await db.ref().update({[`menu/${id}`]: d, ...CATALOG_CHANGED});
  clearCatalog();
  res.json({id, ...d});
};

// POST /admin/menu/pack {category, pack}: one packaging charge for every
// dish in a section.
const packSection = async (req, res) => {
  const {category, pack} = req.body || {};
  if (typeof category !== "string" || !int(pack, 0, 100)) return bad(res);
  const {menu} = await catalog();
  const paths = {};
  for (const [id, m] of Object.entries(menu)) {
    if (m.category === category) paths[`menu/${id}/pack`] = pack;
  }
  const count = Object.keys(paths).length;
  if (!count) return notFound(res);
  await db.ref().update({...paths, ...CATALOG_CHANGED});
  clearCatalog();
  res.json({count});
};

// DELETE /admin/menu/:id, also removing it from the home page.
const deleteDish = async (req, res) => {
  const id = req.params.id;
  if (!ID.test(id)) return notFound(res);
  const {settings} = await catalog();
  const paths = {[`menu/${id}`]: null, [`ratings/${id}`]: null,
    ...CATALOG_CHANGED};
  if (settings.promotedId === id) paths["settings/promotedId"] = null;
  if ((settings.bestIds || []).includes(id)) {
    paths["settings/bestIds"] = settings.bestIds.filter((x) => x !== id);
  }
  await db.ref().update(paths);
  clearCatalog();
  res.json({ok: true});
};

// GET /admin/customers: everyone who has paid for an order.
const listCustomers = async (req, res) => {
  const [customers, blocked] = await Promise.all([
    db.ref("customers").get(), db.ref("blocked").get(),
  ]);
  const b = blocked.val() || {};
  const list = Object.entries(customers.val() || {})
      .map(([uid, c]) => ({uid, ...c, blocked: !!b[uid]}))
      .sort((x, y) => y.spent - x.spent);
  res.json({customers: list});
};

// GET /admin/customers/:uid: every order by one customer.
const getCustomer = async (req, res) => {
  const uid = req.params.uid;
  if (!UID.test(uid)) return notFound(res);
  const [snap, blocked] = await Promise.all([
    db.ref("orders").orderByChild("uid").equalTo(uid).get(),
    db.ref(`blocked/${uid}`).get(),
  ]);
  const orders = [];
  snap.forEach((s) => {
    orders.push({id: s.key, ...s.val()});
  });
  orders.sort((a, b) => b.createdAt - a.createdAt);
  res.json({orders, blocked: blocked.exists()});
};

// POST /admin/customers/:uid/block {blocked}
const setBlocked = async (req, res) => {
  const uid = req.params.uid;
  if (!UID.test(uid)) return notFound(res);
  const blocked = (req.body || {}).blocked === true;
  await db.ref(`blocked/${uid}`).set(blocked || null);
  res.json({blocked});
};

// GET /admin/reports?from&to (up to a year): totals and sales per dish.
const reports = async (req, res) => {
  const r = range(req.query, 366);
  if (!r) return bad(res, "Pick a date range of up to a year.");
  const snap = await db.ref("stats").orderByKey().startAt(r.from).endAt(r.to)
      .get();
  const t = {revenue: 0, orders: 0, upi: 0, cash: 0, hungry: 0,
    hungryOrders: 0, packing: 0};
  const dishes = {};
  snap.forEach((day) => {
    const v = day.val();
    for (const k of Object.keys(t)) t[k] += v[k] || 0;
    for (const [id, x] of Object.entries(v.dishes || {})) {
      const a = dishes[id] ||= {id, name: x.name, qty: 0, revenue: 0};
      a.qty += x.qty || 0;
      a.revenue += x.revenue || 0;
    }
  });
  res.json({...t, dishes: Object.values(dishes).sort((a, b) => b.qty - a.qty)});
};

module.exports = {
  requireAdmin, listOrders, counterOrder, setStatus, setItemStatus,
  orderHistory,
  updateSettings, getMenu, saveDish, packSection,
  deleteDish, listCustomers, getCustomer, setBlocked, reports,
};
