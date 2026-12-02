// Loads the menu from an Excel sheet into the Realtime Database.
// Columns: Sr. No. | Category | Item Name | Price (₹). Rows in the
// "Our Best Seller" category become the home page's best sellers.
//
// Usage (from the functions folder):
//   GOOGLE_APPLICATION_CREDENTIALS=<key.json> \
//     node scripts/import-menu.js [file.xlsx]
//
// Safe to run again: it updates names, sections, prices and order, but keeps
// photos, discounts, prep times and "serves" changed in the admin panel.
// Dishes missing from the sheet are left alone and listed.
const admin = require("firebase-admin");
const readXlsxFile = require("read-excel-file/node");

const BEST = "Our Best Seller";
const PREP = {"Fusion Dosa": 7, "Frankie & Chinese Bhel": 4, "Uttapam": 6};
const SERVES_TWO = ["mumbai-2-pune-special-dosa", "special-pizza-uttapam"];
const DB_URL = "https://mumbaipunedosa-default-rtdb.firebaseio.com";

/**
 * Turns a dish name into its id, e.g. "Sada Dosa" -> "sada-dosa".
 * @param {string} s Dish name.
 * @return {string} Id.
 */
const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Reads the sheet and writes it to the database in one update. */
async function main() {
  const file = process.argv[2] || `${__dirname}/../data/menu.xlsx`;
  const rows = (await readXlsxFile(file))
      .filter((r) => Number.isInteger(r[0]) && r[1] && r[2]);
  if (!rows.length) throw new Error("No dishes found. Check the columns.");

  admin.initializeApp({databaseURL: process.env.DATABASE_URL || DB_URL});
  const db = admin.database();
  const [menu, settings] = (await Promise.all(
      [db.ref("menu").get(), db.ref("settings").get()],
  )).map((s) => s.val() || {});

  const update = {};
  const seen = new Set();
  const bestIds = [];
  let added = 0;
  for (const [, category, name, price] of rows) {
    const id = slug(String(name));
    if (category === BEST) {
      bestIds.push(id);
      continue;
    }
    const p = `menu/${id}/`;
    update[p + "name"] = String(name).trim();
    update[p + "category"] = String(category).trim();
    // Not a number ("N/A") = no price: shown as "Ask at counter".
    update[p + "price"] = Number.isFinite(price) ? price : null;
    update[p + "sort"] = seen.size;
    seen.add(id);
    if (!menu[id]) {
      added++;
      update[p + "prepMin"] = PREP[category] || 5;
      if (SERVES_TWO.includes(id)) update[p + "serves"] = 2;
    }
  }

  const best = bestIds.filter((id) => seen.has(id) || menu[id]).slice(0, 8);
  if (best.length) update["settings/bestIds"] = best;
  if (settings.acceptingOrders === undefined) {
    update["settings/acceptingOrders"] = true;
  }
  if (!settings.tawas) update["settings/tawas"] = 2;
  if (!settings.promotedId) {
    update["settings/promotedId"] = "paneer-lajawab-dosa";
  }

  update["meta/catalog"] = admin.database.ServerValue.increment(1);
  await db.ref().update(update);
  console.log(`Saved ${seen.size} dishes (${added} new), ` +
    `${best.length} best sellers.`);
  const missing = Object.keys(menu).filter((id) => !seen.has(id));
  if (missing.length) {
    console.log(`Not in the sheet, left as is: ${missing.join(", ")}`);
  }
}

main().then(() => process.exit(0), (err) => {
  console.error(err.message);
  process.exit(1);
});
