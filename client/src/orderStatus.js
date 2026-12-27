// Customer-facing name and colour tone for each order status.
export const STATUS = {
  pending: ["Waiting", "s-live"], accepted: ["Pay at counter", "s-live"],
  preparing: ["On the tawa", "s-live"], ready: ["Ready", "s-live"],
  served: ["Served", "s-ok"], rejected: ["Not accepted", "s-no"],
  expired: ["Expired", "s-no"],
};
export const PAID = ["preparing", "ready", "served"];

export const itemsText = (items) =>
  items.map((i) => `${i.qty > 1 ? `${i.qty} × ` : ""}${i.name}${i.jain ? " (Jain)" : ""}`).join(", ");
