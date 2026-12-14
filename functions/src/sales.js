const {ServerValue} = require("firebase-admin/database");
const {db, istDay} = require("./db");

const inc = ServerValue.increment;

// Running totals for reports and customers, added once an order is paid.
const recordSale = (o) => {
  const day = istDay(o.createdAt);
  const c = `customers/${o.uid}`;
  const paths = {
    [`stats/${day}/orders`]: inc(1),
    [`stats/${day}/revenue`]: inc(o.total),
    [`stats/${day}/${o.pay}`]: inc(o.total),
  };
  // Counter orders have no customer account to add up.
  if (o.uid) {
    Object.assign(paths, {
      [`${c}/name`]: o.name,
      [`${c}/orders`]: inc(1),
      [`${c}/spent`]: inc(o.total),
      [`${c}/lastAt`]: o.createdAt,
    });
    if (o.phone) paths[`${c}/phone`] = o.phone;
  }
  if (o.packing) paths[`stats/${day}/packing`] = inc(o.packing);
  if (o.hungryFee) {
    paths[`stats/${day}/hungry`] = inc(o.hungryFee);
    paths[`stats/${day}/hungryOrders`] = inc(1);
  }
  const qty = {};
  for (const i of o.items) qty[i.id] = (qty[i.id] || 0) + i.qty;
  for (const i of o.items) {
    const d = `stats/${day}/dishes/${i.id}`;
    paths[`${d}/name`] = i.name;
    paths[`${d}/qty`] = inc(qty[i.id]);
    paths[`${d}/revenue`] = inc(qty[i.id] * i.price);
  }
  return db.ref().update(paths);
};

module.exports = {recordSale};
