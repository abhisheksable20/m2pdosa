// Marks dishes as "Can be made Jain": every dish in a Dosa section except
// Pav Bhaji ones. Without --yes it only lists what it would change.
//
// Usage (from the functions folder, same login as import-menu.js):
//   GOOGLE_APPLICATION_CREDENTIALS=<key.json> node scripts/mark-jain.js
//   GOOGLE_APPLICATION_CREDENTIALS=<key.json> node scripts/mark-jain.js --yes
const admin = require("firebase-admin");

const SECTION = /dosa$/i;
const SKIP = /pav bhaji/i;
const DB_URL = "https://mumbaipunedosa-default-rtdb.firebaseio.com";

/** Lists or applies the change in one update. */
async function main() {
  admin.initializeApp({databaseURL: process.env.DATABASE_URL || DB_URL});
  const db = admin.database();
  const menu = (await db.ref("menu").get()).val() || {};
  const update = {};
  for (const [id, d] of Object.entries(menu)) {
    if (!SECTION.test(d.category || "") || d.jain) continue;
    if (SKIP.test(d.name || "")) {
      console.log(`  skip  ${d.name}`);
      continue;
    }
    update[`menu/${id}/jain`] = true;
    console.log(`  Jain  ${d.name}`);
  }
  const n = Object.keys(update).length;
  if (!n) return console.log("Nothing to change.");
  if (!process.argv.includes("--yes")) {
    return console.log(`\n${n} dishes would be marked Jain. ` +
      "Run again with --yes to save.");
  }
  // Tells the server to reload the menu.
  update["meta/catalog"] = admin.database.ServerValue.increment(1);
  await db.ref().update(update);
  console.log(`\nMarked ${n} dishes as Jain.`);
}

main().then(() => process.exit(0), (err) => {
  console.error(err.message);
  process.exit(1);
});
