// UPI payments through Paytm's JS Checkout. The browser only shows Paytm's
// payment window: the amount comes from the order, and an order counts as
// paid only after Paytm's own status API says so, server to server.
const logger = require("firebase-functions/logger");
const {defineSecret} = require("firebase-functions/params");
const PaytmChecksum = require("paytmchecksum");
const {db} = require("./db");
const {clearQueue} = require("./catalog");
const {recordSale} = require("./sales");

const merchantKey = defineSecret("PAYTM_MERCHANT_KEY");
// Paytm for Business Merchant ID (not secret). PAYTM_ENV=stage in
// functions/.env switches to Paytm's test system with test keys.
const MID = process.env.PAYTM_MID || "MUMBAI58507059486729";
const HOST = process.env.PAYTM_ENV === "stage" ?
  "https://securestage.paytmpayments.com" :
  "https://secure.paytmpayments.com";
const WEBSITE = process.env.PAYTM_WEBSITE || "DEFAULT";
const ORDER_ID = /^[-\w]{20}$/;
const MAX_TRIES = 5;
const TOKEN_MS = 15 * 60 * 1000; // A payment window stays open this long.

// Paytm checks a signature of the exact JSON text of the body, so sign the
// string that is sent.
const call = async (path, body) => {
  const key = (merchantKey.value() || "").trim();
  if (key.length !== 16) {
    throw new Error(`PAYTM_MERCHANT_KEY should be 16 characters, it is ` +
      `${key.length}. Set it again with firebase functions:secrets:set.`);
  }
  const text = JSON.stringify(body);
  const signature = await PaytmChecksum.generateSignature(text, key);
  const res = await fetch(`${HOST}${path}`, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: `{"body":${text},"head":{"signature":"${signature}"}}`,
    signal: AbortSignal.timeout(10000),
  });
  const reply = await res.text();
  if (!res.ok) {
    throw new Error(`Paytm ${path} answered ${res.status}: ` +
      reply.slice(0, 300));
  }
  return JSON.parse(reply).body || {};
};

// Paytm order ids are "<our order id>_<try>": a new one for each try.
const ourId = (paytmId) => String(paytmId || "").slice(0, 20);

// Asks Paytm about each recent try. On a successful payment of the full amount
// the order is marked paid and goes on the tawa. Returns true if it's paid.
const confirm = async (id) => {
  const ref = db.ref(`orders/${id}`);
  const o = (await ref.get()).val();
  if (!o || o.paidOnline) return !!o?.paidOnline;
  // Newest try first.
  const tries = Object.entries(o.paytm || {}).sort((a, b) => b[1] - a[1]);
  for (const [orderId] of tries) {
    const r = await call("/merchant-status/api/v1/getPaymentStatus",
        {mid: MID, orderId});
    if (r.resultInfo?.resultStatus !== "TXN_SUCCESS") continue;
    if (Number(r.txnAmount) !== o.total) {
      logger.error("Paytm amount mismatch", {id, orderId, paid: r.txnAmount});
      continue;
    }
    const paid = {orderId, txnId: r.txnId || null,
      bankTxnId: r.bankTxnId || null, at: Date.now()};
    let started = false;
    const {committed, snapshot} = await ref.transaction((cur) => {
      if (cur === null) return null; // Not loaded yet; Firebase retries.
      if (cur.paidOnline) return; // Abort: already recorded.
      cur.paidOnline = paid;
      // Paid before the kitchen moved it on: start cooking now. If it was
      // already rejected or paid at the counter, the money is owed back:
      // the customer and staff both see a refund note.
      started = cur.status === "accepted";
      if (started) {
        Object.assign(cur, {status: "preparing", preparingAt: paid.at,
          pay: "upi"});
      } else {
        cur.refundDue = true;
      }
      return cur;
    });
    if (!committed) return true;
    if (!snapshot.exists()) return false;
    if (started) await recordSale(snapshot.val());
    else logger.warn("Paid online but order wasn't waiting", {id, orderId});
    clearQueue();
    return true;
  }
  return false;
};

// POST /orders/:id/pay (signed in): opens a Paytm payment for the order.
const start = async (req, res) => {
  const id = req.params.id;
  const o = ORDER_ID.test(id) && (await db.ref(`orders/${id}`).get()).val();
  if (!o || o.uid !== req.uid) {
    return res.status(404).json({error: "Order not found"});
  }
  if (!MID || o.status !== "accepted" || o.paidOnline) {
    return res.status(409)
        .json({error: "This order can't be paid online right now."});
  }
  if (Object.keys(o.paytm || {}).length >= MAX_TRIES) {
    return res.status(429).json({error: "Please pay at the counter."});
  }
  // A new Paytm order id for every try, even two taps at once.
  const n = (await db.ref(`orders/${id}/payTries`)
      .transaction((t) => (t || 0) + 1)).snapshot.val();
  const orderId = `${id}_${n}`;
  const tryRef = db.ref(`orders/${id}/paytm/${orderId}`);
  // Saved first, so a payment on this try is always looked for.
  await tryRef.set(Date.now());
  const host = /^[a-z0-9.-]+(:\d+)?$/i.test(req.get("x-forwarded-host")) ?
    req.get("x-forwarded-host") : req.hostname;
  const amount = o.total.toFixed(2);
  // A try Paytm never opened doesn't count towards the limit.
  const failed = async () => {
    await tryRef.remove();
    res.status(502).json({error: "Online payment isn't " +
      "working right now. Please pay at the counter."});
  };
  const r = await call(`/theia/api/v1/initiateTransaction?mid=${MID}` +
      `&orderId=${orderId}`, {
    requestType: "Payment",
    mid: MID,
    websiteName: WEBSITE,
    orderId,
    callbackUrl: `https://${host}/api/paytm/callback`,
    txnAmount: {value: amount, currency: "INR"},
    userInfo: {custId: req.uid},
    enablePaymentMode: [{mode: "UPI"}],
  }).catch((err) => {
    logger.error("Paytm payment couldn't start", err);
    return null;
  });
  if (!r) return failed();
  if (r.resultInfo?.resultStatus !== "S" || !r.txnToken) {
    logger.error("Paytm didn't start the payment", r.resultInfo);
    return failed();
  }
  res.json({mid: MID, host: HOST, orderId, token: r.txnToken, amount});
};

// POST /orders/:id/pay/check (signed in): after the payment window closes.
const check = async (req, res) => {
  const id = req.params.id;
  const o = ORDER_ID.test(id) && (await db.ref(`orders/${id}`).get()).val();
  if (!o || o.uid !== req.uid) {
    return res.status(404).json({error: "Order not found"});
  }
  res.json({paid: await confirm(id).catch((err) => {
    logger.error("Paytm status check failed", err);
    return false;
  })});
};

// Called by GET /orders/:id while a customer waits, so a payment is noticed
// even if the window was closed early. At most every 15 s per order.
const lastCheck = new Map();
const recheck = async (id, o) => {
  const tries = Object.values(o.paytm || {});
  if (o.status !== "accepted" || o.paidOnline || !tries.length ||
      Date.now() - Math.max(...tries) > TOKEN_MS + 5 * 60000 ||
      Date.now() - (lastCheck.get(id) || 0) < 15000) return false;
  lastCheck.set(id, Date.now());
  if (lastCheck.size > 500) lastCheck.delete(lastCheck.keys().next().value);
  return confirm(id).catch((err) => {
    logger.error(err);
    return false;
  });
};

// Paytm's server-to-server notice, and the page it may send the browser back
// to. What they say isn't trusted: they only prompt a status check.
const fromPaytm = (redirect) => async (req, res) => {
  const b = req.body || {};
  const id = ourId(b.ORDERID || b.orderId);
  if (ORDER_ID.test(id)) {
    await confirm(id).catch((err) => logger.error(err));
  }
  if (redirect) {
    return res.redirect(303, ORDER_ID.test(id) ? `/order/${id}` : "/");
  }
  res.json({ok: true});
};

module.exports = {merchantKey, enabled: !!MID, start, check, recheck,
  notify: fromPaytm(false), callback: fromPaytm(true)};
