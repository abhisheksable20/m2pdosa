const admin = require("firebase-admin");

admin.initializeApp();

// "YYYY-MM-DD" in India time: the restaurant's business day.
const istDay = (t = Date.now()) =>
  new Date(t).toLocaleDateString("en-CA", {timeZone: "Asia/Kolkata"});

module.exports = {admin, db: admin.database(), istDay};
