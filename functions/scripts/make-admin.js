// Gives an existing Firebase Auth user access to the admin panel.
// Usage: node scripts/make-admin.js owner@example.com
const admin = require("firebase-admin");

admin.initializeApp();
const auth = admin.auth();
auth.getUserByEmail(process.argv[2])
    .then((user) => auth.setCustomUserClaims(user.uid, {admin: true}))
    .then(() => {
      console.log(`${process.argv[2]} is now an admin.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
