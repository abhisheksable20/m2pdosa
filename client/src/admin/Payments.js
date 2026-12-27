import {useState} from "react";
import {Link} from "react-router-dom";
import {money, useLoad} from "../api";
import {adminApi, itemsText, today, when} from "./firebase";
import PageHead from "./ui";
import {Spinner} from "../components/Skeleton";

const PAID = ["preparing", "ready", "served"];
const STATUS = {pending: "Waiting", accepted: "Unpaid", preparing: "Cooking",
  ready: "Ready", served: "Served", rejected: "Rejected",
  expired: "Expired"};

export default function Payments() {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [pay, setPay] = useState("all");
  const [dish, setDish] = useState("");
  const {data, error} = useLoad(
    () => adminApi(`/orders/history?from=${from}&to=${to}`), [from, to]);

  const orders = (data?.orders || []).filter((o) =>
    (pay === "all" || o.pay === pay) &&
    (!dish || o.items.some((i) => i.id === dish)));
  const dishes = new Map((data?.orders || []).flatMap((o) =>
    o.items.map((i) => [i.id, i.name])));
  // With a dish picked, count only that dish's share of each order.
  const amount = (o) => dish
    ? o.items.filter((i) => i.id === dish).reduce((n, i) => n + i.qty * i.price, 0)
    : o.total;
  const paid = orders.filter((o) => PAID.includes(o.status));
  const sum = (list) => list.reduce((n, o) => n + amount(o), 0);

  return (
    <>
      <PageHead title="Orders & payments" sub="Every order in a date range, and how it was paid." />
      <div className="a-filters">
        <label>From<input type="date" value={from} max={to}
          onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} min={from} max={today()}
          onChange={(e) => setTo(e.target.value)} /></label>
        <label>Paid by
          <select value={pay} onChange={(e) => setPay(e.target.value)}>
            <option value="all">All</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
          </select>
        </label>
        <label>Dish
          <select value={dish} onChange={(e) => setDish(e.target.value)}>
            <option value="">All dishes</option>
            {[...dishes].map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="error">{error.message}</p>}
      {!data && !error && <Spinner />}
      <div className="stats">
        <div className="card stat"><span>Paid orders</span><b>{paid.length}</b></div>
        <div className="card stat dark"><span>Collected</span><b>{money(sum(paid))}</b></div>
        <div className="card stat"><span>UPI</span>
          <b>{money(sum(paid.filter((o) => o.pay === "upi")))}</b></div>
        <div className="card stat"><span>Cash</span>
          <b>{money(sum(paid.filter((o) => o.pay === "cash")))}</b></div>
      </div>
      <div className="table-box">
        <table>
          <thead>
            <tr><th>Date &amp; time</th><th>Token</th><th>Customer</th>
              <th>Items</th><th className="num">Amount</th><th>Paid by</th>
              <th>Status</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>{when(o.createdAt)}</td>
                <td>#{o.token}</td>
                <td>{o.uid ? <Link to={`/admin/customers?uid=${o.uid}`}>{o.name}</Link>
                  : <>{o.name} <span className="tag tag-soft">Counter</span></>}</td>
                <td>{itemsText(o.items)}</td>
                <td className="num">{money(amount(o))}</td>
                <td>{o.pay === "upi" ? "UPI" : "Cash"}
                  {o.paidOnline && <> <span className="tag tag-green">Online</span></>}
                  {o.refundDue && <> <span className="tag tag-red">Refund due</span></>}</td>
                <td>{STATUS[o.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !orders.length && <p className="muted center">No orders.</p>}
      </div>
    </>
  );
}
