const express = require("express");
const rateLimit = require("express-rate-limit");
const logger = require("firebase-functions/logger");
const {session} = require("./session");
const {getMenu, getKitchen} = require("./catalog");
const orders = require("./orders");
const {feedMe} = require("./feedme");
const recovery = require("./recovery");
const adminApi = require("./admin");
const razorpay = require("./razorpay");

// Cloud Functions doesn't always fill in req.ip.
const clientIp = (req) => req.ip ||
  String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "?";

const limit = (max, minutes) => rateLimit({
  windowMs: minutes * 60 * 1000,
  limit: max,
  keyGenerator: clientIp,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {error: "Too many requests. Please try again later."},
});

const api = express.Router(); // eslint-disable-line new-cap
api.use(limit(300, 15));
// API answers are personal or live: never stored by browsers or the CDN.
api.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
api.get("/menu", getMenu);
api.get("/kitchen", getKitchen);
api.post("/orders", limit(20, 60), session(false), orders.create);
api.get("/orders/:id", session(true), orders.get);
api.post("/orders/:id/rate", limit(60, 60), session(true), orders.rate);
api.post("/orders/:id/pay", limit(20, 60), session(true), razorpay.start);
api.post("/orders/:id/pay/verify", limit(60, 15), session(true),
    razorpay.verify);
api.post("/orders/:id/pay/check", limit(60, 15), session(true),
    razorpay.check);
api.get("/me", session(true), orders.me);
api.post("/feedme", limit(60, 15), session(false), feedMe);
api.post("/recovery/create", limit(10, 60), session(true), recovery.create);
api.post("/recovery/confirm", limit(20, 60), session(true), recovery.confirm);
api.post("/recover", limit(5, 60), recovery.recover);

const adminRoutes = express.Router(); // eslint-disable-line new-cap
adminRoutes.use(adminApi.requireAdmin);
adminRoutes.get("/orders", adminApi.listOrders);
adminRoutes.post("/orders", adminApi.counterOrder);
adminRoutes.get("/orders/history", adminApi.orderHistory);
adminRoutes.post("/orders/:id/status", adminApi.setStatus);
adminRoutes.post("/orders/:id/items/:n", adminApi.setItemStatus);
adminRoutes.post("/settings", adminApi.updateSettings);
adminRoutes.get("/menu", adminApi.getMenu);
adminRoutes.post("/menu", adminApi.saveDish);
adminRoutes.post("/menu/pack", adminApi.packSection);
adminRoutes.put("/menu/:id", adminApi.saveDish);
adminRoutes.delete("/menu/:id", adminApi.deleteDish);
adminRoutes.get("/customers", adminApi.listCustomers);
adminRoutes.get("/customers/:uid", adminApi.getCustomer);
adminRoutes.post("/customers/:uid/block", adminApi.setBlocked);
adminRoutes.get("/reports", adminApi.reports);
api.use("/admin", adminRoutes);

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use("/api", api);
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) logger.error(err);
  res.status(status).json({error: status === 500 ?
    "Something went wrong. Please try again." : "Bad request"});
});

module.exports = app;
