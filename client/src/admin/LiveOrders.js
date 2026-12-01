import {useCallback, useEffect, useRef, useState} from "react";
import {money} from "../api";
import {adminApi, itemsText} from "./firebase";

const COLUMNS = [
  ["pending", "Needs approval"], ["accepted", "Waiting for payment"],
  ["preparing", "On the tawa"], ["ready", "Ready to serve"],
];
// Buttons per status: [next status, label].
const ACTIONS = {
  pending: [["accepted", "Accept"], ["rejected", "Reject"]],
  accepted: [["preparing", null], ["rejected", "Reject"]],
  preparing: [["ready", "Mark ready"]],
  ready: [["served", "Served"]],
};
const POLL_MS = 10000;

const beep = () => {
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  osc.connect(ctx.destination);
  osc.frequency.value = 880;
  osc.start();
  osc.stop(ctx.currentTime + 0.3);
};
const minutesAgo = (t) => Math.max(0, Math.round((Date.now() - t) / 60000));

export default function LiveOrders() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const pending = useRef(null);

  const load = useCallback(() => adminApi("/orders").then((d) => {
    const n = d.orders.filter((o) => o.status === "pending").length;
    if (pending.current !== null && n > pending.current) beep();
    pending.current = n;
    setData(d);
    setError("");
  }, (err) => setError(err.message)), []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  const run = async (key, call) => {
    setBusy(key);
    try {
      await call();
      await load();
    } catch (err) {
      setError(err.message);
    }
    setBusy("");
  };
  const move = (id, status) => {
    if (status === "rejected" && !window.confirm("Reject this order?")) return;
    run(id, () => adminApi(`/orders/${id}/status`, "POST", {status}));
  };
  const toggleOpen = () => run("open",
    () => adminApi("/settings", "POST", {acceptingOrders: !data.open}));

  return (
    <>
      <div className="row between">
        <h1>Live orders</h1>
        {data && (
          <button className={`btn ${data.open ? "btn-outline" : "btn-plum"}`}
            disabled={busy === "open"} onClick={toggleOpen}>
            {data.open ? "● Accepting orders" : "Paused · tap to open"}
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      {!data ? <p>Loading…</p> : (
        <div className="cols">
          {COLUMNS.map(([status, title]) => {
            const list = data.orders.filter((o) => o.status === status);
            return (
              <section key={status} className="col" aria-label={title}>
                <h2>{title} <span className="count">{list.length}</span></h2>
                {list.map((o) => (
                  <article key={o.id} className="card ticket">
                    <div className="row between">
                      <b className="tok">#{o.token}</b>
                      {o.hungry && <span className="tag tag-red">⚡ I'm Hungry</span>}
                      <span className="tag">
                        {o.mode === "take" ? "Takeaway" : o.table ? `Table ${o.table}` : "Dine-in"}
                      </span>
                    </div>
                    <small className="muted">
                      {o.name}{o.phone && ` · ${o.phone}`} · {minutesAgo(o.createdAt)} min ago
                    </small>
                    <p>{itemsText(o.items)}</p>
                    {o.notes && <p className="note small">Note: {o.notes}</p>}
                    <p className="row between">
                      <b>{money(o.total)}</b>
                      <span className="small">{o.pay === "upi" ? "UPI" : "Cash"}</span>
                    </p>
                    <div className="row">
                      {ACTIONS[status].map(([next, label]) => (
                        <button key={next} disabled={busy === o.id}
                          className={`btn grow ${next === "rejected" ? "btn-outline" : "btn-primary"}`}
                          onClick={() => move(o.id, next)}>
                          {label || (o.pay === "upi" ? "UPI received" : "Cash received")}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
                {!list.length && <p className="muted small center">Nothing here.</p>}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
