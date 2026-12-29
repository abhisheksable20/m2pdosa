// UPI payments through Razorpay Standard Checkout. The browser only shows
// Razorpay's payment window: the amount comes from the order, and an order
// counts as paid only after Razorpay's own API says the full amount arrived.
const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const {defineSecret} = require("firebase-functions/params");
const {db, ownOrder} = require("./db");
const {clearQueue} = require("./catalog");
const {recordSale} = require("./sales");

const keySecret = defineSecret("RAZORPAY_KEY_SECRET");
const secret = () => keySecret.value().trim();
// Public Key ID (not secret), set in functions/.env.mumbaipunedosa.
const KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const OPEN_MS = 30 * 60 * 1000; // How long a payment is looked for.
// Orders a payment can still start cooking: waiting, or expired meanwhile.
const PAYABLE = ["accepted", "expired"];

const call = async (path, body) => {
  const auth = Buffer.from(`${KEY_ID}:${secret()}`)
      .toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: {"Authorization": `Basic ${auth}`,
      "Content-Type": "application/json"},
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(res.status === 401 ?
      "Razorpay rejected the keys: check RAZORPAY_KEY_ID and the " +
      "RAZORPAY_KEY_SECRET secret." :
      `Razorpay ${path} answered ${res.status}: ` +
      (data.error?.description || ""));
  }
  return data;
};

// The signed-in customer's own order, or null.
const mine = (req) => ownOrder(req.params.id, req.uid);

// Asks Razorpay whether order `o` (just read by the caller) was paid in full.
// If so, the order is marked paid and goes on the tawa. Returns true if paid.
const confirm = async (id, o) => {
  const ref = db.ref(`orders/${id}`);
  if (o.paidOnline || !o.rzp) return !!o.paidOnline;
  const {items = []} = await call(`/orders/${o.rzp}/payments`);
  const p = items.find((x) => x.status === "captured");
  if (!p) return false;
  if (p.amount !== o.total * 100) {
    logger.error("Razorpay amount mismatch", {id, paid: p.amount});
    return false;
  }
  const paid = {orderId: o.rzp, paymentId: p.id, method: p.method || null,
    at: Date.now()};
  let started = false;
  const {committed, snapshot} = await ref.transaction((cur) => {
    if (cur === null) return null; // Not loaded yet; Firebase retries.
    if (cur.paidOnline) return; // Abort: already recorded.
    cur.paidOnline = paid;
    // Paid before the kitchen moved it on: start cooking now. If it was
    // already rejected or paid at the counter, the money is owed back:
    // the customer and staff both see a refund note.
    // An order that expired while the customer was paying still counts.
    started = PAYABLE.includes(cur.status);
    if (started) {
      Object.assign(cur, {status: "preparing", preparingAt: paid.at,
        pay: "upi", active: true});
    } else {
      cur.refundDue = true;
    }
    return cur;
  });
  if (!committed) return true;
  if (!snapshot.exists()) return false;
  if (started) await recordSale(snapshot.val());
  else logger.warn("Paid online but order wasn't waiting", {id});
  clearQueue();
  return true;
};

const safeConfirm = (id, o) => confirm(id, o).catch((err) => {
  logger.error("Razorpay status check failed", err);
  return false;
});

// POST /orders/:id/pay (signed in): a Razorpay order for the exact total.
// One per order, so every try in the window is found later.
const start = async (req, res) => {
  const o = await mine(req);
  if (!o) return res.status(404).json({error: "Order not found"});
  if (!KEY_ID || o.status !== "accepted" || o.paidOnline) {
    return res.status(409)
        .json({error: "This order can't be paid online right now."});
  }
  const amount = o.total * 100; // paise
  if (!Number.isInteger(amount) || amount < 100) {
    return res.status(400).json({error: "Please pay at the counter."});
  }
  const id = req.params.id;
  let rzp = o.rzp;
  try {
    if (!rzp) {
      const r = await call("/orders", {amount, currency: "INR", receipt: id,
        notes: {order: id, token: String(o.token)}});
      // Two taps at once: keep whichever was saved first.
      rzp = (await db.ref(`orders/${id}/rzp`).transaction((cur) =>
        cur || r.id)).snapshot.val();
    }
    // Every try renews the time: the order isn't expired while its customer
    // is paying, and the payment is looked for long enough.
    await db.ref(`orders/${id}/rzpAt`).set(Date.now());
  } catch (err) {
    logger.error("Razorpay payment couldn't be started", err);
    return res.status(500).json({error: "Online payment isn't " +
      "working right now. Please pay at the counter."});
  }
  res.json({key: KEY_ID, orderId: rzp, amount, currency: "INR"});
};

// POST /orders/:id/pay/verify (signed in): Razorpay's success answer. The
// signature proves it came from Razorpay; the order is still marked paid only
// after Razorpay's API confirms the captured amount.
const verify = async (req, res) => {
  const {razorpay_order_id: orderId, razorpay_payment_id: paymentId,
    razorpay_signature: signature} = req.body || {};
  if (![orderId, paymentId, signature].every((v) => typeof v === "string")) {
    return res.status(400).json({error: "Missing payment details."});
  }
  const o = await mine(req);
  if (!o) return res.status(404).json({error: "Order not found"});
  const expected = crypto.createHmac("sha256", secret())
      .update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (orderId !== o.rzp || a.length !== b.length ||
      !crypto.timingSafeEqual(a, b)) {
    logger.warn("Razorpay signature mismatch", {id: req.params.id});
    return res.status(400).json({error: "Payment couldn't be verified."});
  }
  res.json({paid: await safeConfirm(req.params.id, o)});
};

// POST /orders/:id/pay/check (signed in): after the window closes without a
// success answer, in case the payment went through anyway.
const check = async (req, res) => {
  const o = await mine(req);
  if (!o) return res.status(404).json({error: "Order not found"});
  res.json({paid: await safeConfirm(req.params.id, o)});
};

// Whether an online payment may still arrive for this order.
const mayArrive = (o) => PAYABLE.includes(o.status) && !o.paidOnline &&
  !!o.rzp && Date.now() - (o.rzpAt || 0) <= OPEN_MS;

// Called by GET /orders/:id while a customer waits, so a payment is noticed
// even if the window was closed early. At most every 15 s per order.
const lastCheck = new Map();
const recheck = async (id, o) => {
  if (!mayArrive(o) ||
      Date.now() - (lastCheck.get(id) || 0) < 15000) return false;
  lastCheck.set(id, Date.now());
  if (lastCheck.size > 500) lastCheck.delete(lastCheck.keys().next().value);
  return safeConfirm(id, o);
};

module.exports = {keySecret, enabled: !!KEY_ID, start, verify, check,
  recheck, mayArrive, confirm};
