const {admin, db} = require("./db");
const {activeOrders, clearQueue, clearCatalog} = require("./catalog");

// Allowed status changes. "preparing" means payment was received.
const NEXT = {
  pending: ["accepted", "rejected"],
  accepted: ["preparing", "rejected"],
  preparing: ["ready"],
  ready: ["served"],
};
const DONE = ["served", "rejected"];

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
  res.json({orders: await activeOrders()});
};

// POST /admin/orders/:id/status {status}
const setStatus = async (req, res) => {
  const {status} = req.body || {};
  if (!/^[-\w]{20}$/.test(req.params.id)) {
    return res.status(404).json({error: "Order not found"});
  }
  const {committed} = await db.ref(`orders/${req.params.id}`)
      .transaction((o) => {
        if (o === null) return null; // Not loaded yet; Firebase retries.
        if (!(NEXT[o.status] || []).includes(status)) return; // Abort.
        return {...o, status, active: !DONE.includes(status),
          [`${status}At`]: Date.now()};
      });
  if (!committed) {
    return res.status(409).json({error: "Order changed. Refresh and retry."});
  }
  clearQueue();
  res.json({status});
};

// POST /admin/settings/open {open}
const setOpen = async (req, res) => {
  await db.ref("settings/acceptingOrders").set(req.body.open === true);
  clearCatalog();
  res.json({open: req.body.open === true});
};

module.exports = {requireAdmin, listOrders, setStatus, setOpen};
