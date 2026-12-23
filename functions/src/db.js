const admin = require("firebase-admin");

admin.initializeApp();

// "YYYY-MM-DD" in India time: the restaurant's business day.
const istDay = (t = Date.now()) =>
  new Date(t).toLocaleDateString("en-CA", {timeZone: "Asia/Kolkata"});

const db = admin.database();

// Customer order ids are database push keys.
const ORDER_ID = /^[-\w]{20}$/;

// The order with this id if it belongs to the signed-in customer, else null.
const ownOrder = async (id, uid) => {
  const o = ORDER_ID.test(id) && (await db.ref(`orders/${id}`).get()).val();
  return o && o.uid === uid ? o : null;
};

module.exports = {admin, db, istDay, ORDER_ID, ownOrder};
