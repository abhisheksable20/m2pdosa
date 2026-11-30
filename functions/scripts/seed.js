// Loads the menu and default settings into the Realtime Database.
// Usage: DATABASE_URL=https://<db>.firebasedatabase.app node scripts/seed.js
// Against the emulator, also set FIREBASE_DATABASE_EMULATOR_HOST.
const admin = require("firebase-admin");
const {menu, settings} = require("../data/menu.json");

admin.initializeApp({databaseURL: process.env.DATABASE_URL});
admin.database().ref().update({menu, settings})
    .then(() => {
      console.log(`Saved ${Object.keys(menu).length} dishes.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
