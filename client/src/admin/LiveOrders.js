import {useCallback, useEffect, useRef, useState} from "react";
import {money} from "../api";
import {adminApi} from "./firebase";
import PageHead from "./ui";
import {Icon, NAV_ICONS} from "../components/icons";
import {Spinner} from "../components/Skeleton";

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

  const urgent = (o) => o.status === "pending" && minutesAgo(o.createdAt) >= 5;

  return (
    <>
      <PageHead title="Live orders" sub="Updates every 10 seconds. New orders beep.">
        {data && (
          <button className={`open-toggle ${data.open ? "is-open" : ""}`} role="switch"
            aria-checked={data.open} disabled={busy === "open"} onClick={toggleOpen}>
            <span className="dot" />{data.open ? "Taking orders" : "Paused"}
          </button>
        )}
      </PageHead>
      {error && <p className="error">{error}</p>}
      {!data ? <Spinner /> : (
        <div className="cols">
          {COLUMNS.map(([status, title]) => {
            const list = data.orders.filter((o) => o.status === status);
            return (
              <section key={status} className={`col col-${status}`} aria-label={title}>
                <h2>{title} <span className="count">{list.length}</span></h2>
                {list.map((o) => (
                  <article key={o.id} className={`ticket ${o.hungry ? "is-hungry" : ""}`}>
                    <div className="ticket-row">
                      <b className="tok">#{o.token}</b>
                      <span className={`age ${urgent(o) ? "late" : ""}`}>{minutesAgo(o.createdAt)} min</span>
                    </div>
                    <div className="ticket-tags">
                      {o.items.some((i) => i.jain) && (
                        <span className="tag tag-jain">JAIN ×{o.items.reduce((n, i) => n + (i.jain ? i.qty : 0), 0)}</span>
                      )}
                      {o.hungry && <span className="tag tag-red">⚡ I'm Hungry</span>}
                      {o.counter && <span className="tag tag-soft">Counter</span>}
                      <span className="tag">
                        {o.mode === "take" ? "Takeaway" : o.table ? `Table ${o.table}` : "Dine-in"}
                      </span>
                      {o.refundDue ? <span className="tag tag-red">Refund ₹{o.total}</span>
                        : o.paidOnline ? <span className="tag tag-green">✓ Paid online</span>
                        : <span className="tag tag-soft">{o.pay === "upi" ? "UPI" : "Cash"}</span>}
                    </div>
                    <p className="ticket-who">{o.name}{o.phone && ` · ${o.phone}`}</p>
                    <ul className="ticket-items">
                      {o.items.map((i) => (
                        <li key={`${i.id}${i.jain ? ":jain" : ""}`} className={i.jain ? "jain-line" : undefined}>
                          <b>{i.qty}×</b> {i.name}{i.jain && <span className="jain-mark">JAIN</span>}
                        </li>
                      ))}
                    </ul>
                    {o.notes && <p className="note small">{o.notes}</p>}
                    {o.packing > 0 && (
                      <div className="ticket-row"><span>Packaging</span><b>{money(o.packing)}</b></div>
                    )}
                    <div className="ticket-row ticket-total"><span>Total</span><b>{money(o.total)}</b></div>
                    <div className="ticket-actions">
                      {status === "ready" && o.phone && (
                        <a className="btn btn-call" href={`tel:+91${o.phone}`}
                          aria-label={`Call ${o.name}`}>
                          <Icon d={NAV_ICONS.phone} size={18} />Call
                        </a>
                      )}
                      {ACTIONS[status].map(([next, label]) => (
                        <button key={next} disabled={busy === o.id}
                          className={`btn ${next === "rejected" ? "btn-ghost" : "btn-primary"}`}
                          onClick={() => move(o.id, next)}>
                          {label || (o.pay === "upi" ? "UPI received" : "Cash received")}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
                {!list.length && <p className="col-empty">Nothing here</p>}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
