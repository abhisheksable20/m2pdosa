const crypto = require("crypto");
const {ServerValue} = require("firebase-admin/database");
const {db, istDay, ORDER_ID, ownOrder} = require("./db");
const {newSession, setCookie} = require("./session");
const {newKey} = require("./recovery");
const {catalog, activeOrders, clearQueue, finalPrice, waitMinutes, hungryFee} =
  require("./catalog");
const razorpay = require("./razorpay");

const PAID = ["preparing", "ready", "served"];

const text = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : "";
const bad = (res, error) => res.status(400).json({error});
// An order as its customer sees it: without the account id or payment ids.
// eslint-disable-next-line no-unused-vars
const forCustomer = ({uid, rzp, rzpAt, ...o}) => o;

// Checks the order details shared by customer and counter orders. Returns
// {error} or the order's fields and amount (dishes plus any packaging).
const parseOrder = (b, menu, settings) => {
  const name = text(b.name, 40);
  const phone = text(b.phone, 10);
  const items = Array.isArray(b.items) ? b.items : [];
  if (!name || (phone && !/^[6-9]\d{9}$/.test(phone)) ||
      !["dine", "take"].includes(b.mode) || !["cash", "upi"].includes(b.pay) ||
      !items.length || items.length > 30) {
    return {error: "Please check your order details."};
  }
  const lines = [];
  const seen = new Set();
  let packing = 0;
  for (const {id, qty, jain} of items) {
    const m = typeof id === "string" && Object.hasOwn(menu, id) ?
      menu[id] : null;
    // The same dish may come twice: once regular, once Jain.
    const key = `${id}:${jain === true}`;
    if (!m || m.available === false || m.price == null || seen.has(key) ||
        (jain !== undefined && typeof jain !== "boolean") ||
        !Number.isInteger(qty) || qty < 1 || qty > 20) {
      return {error: "Some items are no longer available. Please refresh."};
    }
    if (jain && m.jain !== true) {
      return {error: `${m.name} can't be made Jain any more. Please refresh.`};
    }
    seen.add(key);
    // Boxes and cups: charged per dish, only when it's taken away.
    if (b.mode === "take") packing += qty * (m.pack || 0);
    lines.push({id, name: m.name, qty, price: finalPrice(m, settings),
      prepMin: m.prepMin || 5, ...(jain && {jain: true})});
  }
  const itemTotal = lines.reduce((n, l) => n + l.qty * l.price, 0);
  return {amount: itemTotal + packing, fields: {
    name,
    phone: phone || null,
    mode: b.mode,
    table: b.mode === "dine" && text(b.table, 6) || null,
    notes: text(b.notes, 200) || null,
    pay: b.pay,
    items: lines,
    packing: packing || null,
    // "each": serve every dish as soon as it's cooked, not all together.
    serve: b.serve === "each" && lines.length > 1 ? "each" : null,
  }};
};

// Today's next token number (1, 2, 3… from midnight, India time).
const nextToken = async () => (await db.ref(`counters/${istDay()}`)
    .transaction((n) => (n || 0) + 1)).snapshot.val();

// POST /orders: the first order also creates the account and session.
const create = async (req, res) => {
  const b = req.body || {};
  const {menu, settings} = await catalog();
  if (settings.acceptingOrders === false) {
    return res.status(503).json({error: "We're not taking orders right now."});
  }
  const {error, amount, fields} = parseOrder(b, menu, settings);
  if (error) return bad(res, error);

  // I'm Hungry: charge today's price, and only if the customer saw it.
  let fee = null;
  if (b.hungry === true) {
    fee = hungryFee(waitMinutes(await activeOrders(), settings), settings);
    if (fee === null) {
      return res.status(409).json({error: "The wait is short now, so I'm " +
        "Hungry isn't needed. Please send your order again."});
    }
    if (b.hungryFee !== fee) {
      return res.status(409).json({error: `I'm Hungry now costs ₹${fee}. ` +
        "Please check and send your order again."});
    }
  }

  let uid = req.uid;
  if (uid && (await db.ref(`blocked/${uid}`).get()).exists()) {
    return res.status(403)
        .json({error: "Sorry, we can't take your order right now."});
  }

  const token = await nextToken();
  const now = Date.now();
  const id = db.ref("orders").push().key;
  const paths = {};
  let sess = null;
  let key = null;
  if (!uid) {
    uid = crypto.randomBytes(16).toString("hex");
    sess = newSession(uid);
    key = newKey(uid);
    Object.assign(paths, sess.paths, key.paths,
        {[`users/${uid}/userDetail`]: {createdAt: now}});
  }
  paths[`orders/${id}`] = {
    uid,
    token,
    ...fields,
    hungry: fee !== null || null,
    hungryFee: fee,
    total: amount + (fee || 0),
    status: "pending",
    active: true,
    createdAt: now,
  };
  await db.ref().update(paths);
  clearQueue();
  if (sess) setCookie(res, sess.id);
  res.status(201).json({id, token, recoveryKey: key && key.key});
};

// GET /orders/:id (signed in): the customer's own order, with queue info.
// Customers poll this, so an order still in the kitchen comes from the cached
// queue; only finished or brand-new orders cost a database read.
const get = async (req, res) => {
  const id = req.params.id;
  const notFound = () => res.status(404).json({error: "Order not found"});
  if (!ORDER_ID.test(id)) return notFound();
  const [{settings}, queue] = await Promise.all([catalog(), activeOrders()]);
  const i = queue.findIndex((q) => q.id === id);
  // Around an online payment the cached copy may be out of date.
  const o = i >= 0 && queue[i].status !== "accepted" ? queue[i] :
    (await db.ref(`orders/${id}`).get()).val();
  if (!o || o.uid !== req.uid) return notFound();
  // Waiting on an online payment: ask Razorpay, then answer with the new state.
  if (await razorpay.recheck(id, o)) return get(req, res);
  // eslint-disable-next-line no-unused-vars
  const {id: _, ...order} = forCustomer(o);
  if (o.status === "accepted") order.payOnline = razorpay.enabled;
  if (o.active) {
    const upToMine = i < 0 ? [...queue, o] : queue.slice(0, i + 1);
    order.ahead = upToMine.length - 1;
    order.waitMin = waitMinutes(upToMine, settings);
    // Earlier orders, not yet cooking, that I'm Hungry put this one ahead of.
    if (o.hungry) {
      order.jumped = queue.filter((q) => !q.hungry &&
        q.createdAt < o.createdAt &&
        ["pending", "accepted"].includes(q.status)).length;
    }
  }
  res.json({id, ...order});
};

// GET /me (signed in): order history, total spent and recovery key status.
const me = async (req, res) => {
  const [snap, rec, rated] = await Promise.all([
    db.ref("orders").orderByChild("uid").equalTo(req.uid).get(),
    db.ref(`users/${req.uid}/recovery`).get(),
    db.ref(`users/${req.uid}/ratings`).get(),
  ]);
  const orders = [];
  snap.forEach((s) => {
    orders.push({id: s.key, ...forCustomer(s.val())});
  });
  orders.sort((a, b) => b.createdAt - a.createdAt);
  const paid = orders.filter((o) => PAID.includes(o.status));
  const r = rec.val();
  res.json({
    orders,
    spent: paid.reduce((n, o) => n + o.total, 0),
    paidCount: paid.length,
    recovery: {exists: !!r, confirmed: !!(r && r.confirmedAt)},
    ratings: rated.val() || {},
  });
};

// POST /orders/:id/rate {dish, stars}: rate a dish from your served order.
// One rating per person per dish; rating it again replaces the old one.
const rate = async (req, res) => {
  const {dish, stars} = req.body || {};
  const id = req.params.id;
  const o = await ownOrder(id, req.uid);
  if (!o) {
    return res.status(404).json({error: "Order not found"});
  }
  if (o.status !== "served" || !o.items.some((l) => l.id === dish) ||
      !Number.isInteger(stars) || stars < 1 || stars > 5) {
    return bad(res, "You can rate dishes once your order is served.");
  }
  let prev = null;
  await db.ref(`users/${req.uid}/ratings/${dish}`).transaction((p) => {
    prev = p;
    return stars;
  });
  const paths = {[`orders/${id}/rated/${dish}`]: stars};
  if (prev !== stars) {
    paths[`ratings/${dish}/s${stars}`] = ServerValue.increment(1);
    if (prev) paths[`ratings/${dish}/s${prev}`] = ServerValue.increment(-1);
  }
  await db.ref().update(paths);
  res.json({ok: true});
};

module.exports = {create, get, me, rate, parseOrder, nextToken};
