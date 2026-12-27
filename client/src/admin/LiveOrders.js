import {useCallback, useEffect, useState} from "react";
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
// Columns where dishes served one by one get their own Ready/Served buttons.
const COOKING = ["preparing", "ready"];

// While any order needs approval, a two-note chime repeats this often.
const RING_MS = 4000;
// Same as the server: unpaid accepted orders expire after this.
const PAY_MS = 15 * 60 * 1000;

// One shared audio context. Browsers keep it silent until the page is tapped.
let audio = null;
const sound = () => (audio ||= new AudioContext());
const chime = () => {
  const ctx = sound();
  // Blocked: notes would queue up and all play at once on the first tap.
  if (ctx.state !== "running") return;
  [[880, 0], [660, 0.22]].forEach(([hz, at]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain).connect(ctx.destination);
    osc.frequency.value = hz;
    const t = ctx.currentTime + at;
    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.start(t);
    osc.stop(t + 0.35);
  });
};
const minutesAgo = (t) => Math.max(0, Math.round((Date.now() - t) / 60000));
const expiresIn = (o) => Math.max(0,
  Math.ceil(((o.acceptedAt || o.createdAt) + PAY_MS - Date.now()) / 60000));

// Served one by one: cooked dishes still waiting at the counter.
const waiting = (o) => o.serve === "each" ?
  o.items.filter((l) => l.ready && !l.served) : [];


export default function LiveOrders() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [muted, setMuted] = useState(() => sound().state !== "running");

  const load = useCallback(() => adminApi("/orders").then((d) => {
    setData(d);
    setError("");
  }, (err) => setError(err.message)), []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Keep ringing until every new order is accepted or rejected.
  const ringing = !!data?.orders.some((o) => o.status === "pending");
  useEffect(() => {
    if (!ringing) return;
    chime();
    const timer = setInterval(chime, RING_MS);
    return () => clearInterval(timer);
  }, [ringing]);
  // Any tap on the page lets the browser play sound.
  useEffect(() => {
    const unlock = () => sound().resume().then(() => setMuted(false));
    window.addEventListener("pointerdown", unlock);
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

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
  const moveItem = (id, n, status) =>
    run(id, () => adminApi(`/orders/${id}/items/${n}`, "POST", {status}));
  const toggleOpen = () => run("open",
    () => adminApi("/settings", "POST", {acceptingOrders: !data.open}));

  const urgent = (o) => o.status === "pending" && minutesAgo(o.createdAt) >= 5;

  return (
    <>
      <PageHead title="Live orders" sub="Updates every 10 seconds. Rings until new orders are accepted.">
        {data && (
          <button className={`open-toggle ${data.open ? "is-open" : ""}`} role="switch"
            aria-checked={data.open} disabled={busy === "open"} onClick={toggleOpen}>
            <span className="dot" />{data.open ? "Taking orders" : "Paused"}
          </button>
        )}
      </PageHead>
      {muted && (
        <button className="sound-off" onClick={() => sound().resume().then(() => setMuted(false))}>
          🔔 Tap here to turn on the order sound
        </button>
      )}
      {error && <p className="error">{error}</p>}
      {!data ? <Spinner /> : (
        <div className="cols">
          {COLUMNS.map(([status, title]) => {
            // Dishes served one by one also show here as soon as each is cooked.
            const list = data.orders.filter((o) => o.status === status ||
              (status === "ready" && o.status === "preparing" && waiting(o).length));
            return (
              <section key={status} className={`col col-${status}`} aria-label={title}>
                <h2>{title} <span className="count">{list.length}</span></h2>
                {list.map((o) => {
                  const partial = o.status !== status;
                  return (
                  <article key={o.id} className={`ticket ${o.hungry ? "is-hungry" : ""}`}>
                    <div className="ticket-row">
                      <b className="tok">#{o.token}</b>
                      {partial && <span className="tag">Dish {o.items.filter((i) => i.ready).length} of {o.items.length}</span>}
                      {o.status === "accepted" && !partial ? (
                        <span className="age late">Expires in {expiresIn(o)} min</span>
                      ) : <span className={`age ${urgent(o) ? "late" : ""}`}>{minutesAgo(o.createdAt)} min</span>}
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
                      {o.items.map((i, n) => {
                        if (partial && !(i.ready && !i.served)) return null;
                        return (
                          <li key={`${i.id}${i.jain ? ":jain" : ""}`} className={i.jain ? "jain-line" : undefined}>
                            <span className="grow"><b>{i.qty}×</b> {i.name}</span>
                            {i.jain && <span className="jain-mark">JAIN</span>}
                            {o.serve === "each" && COOKING.includes(status) && (i.served ? <span className="tag tag-green">✓ Served</span>
                              : i.ready && status === "preparing" ? <span className="tag">In Ready →</span>
                              : <button className="btn btn-dish" disabled={busy === o.id}
                                  onClick={() => moveItem(o.id, n, i.ready ? "served" : "ready")}>
                                  {i.ready ? "Served" : "Ready"}</button>)}
                          </li>
                        );
                      })}
                    </ul>
                    {!partial && <>
                    {o.notes && <p className="note small">{o.notes}</p>}
                    {o.packing > 0 && (
                      <div className="ticket-row"><span>Packaging</span><b>{money(o.packing)}</b></div>
                    )}
                    <div className="ticket-row ticket-total"><span>Total</span><b>{money(o.total)}</b></div>
                    </>}
                    <div className="ticket-actions">
                      {status === "ready" && o.phone && (
                        <a className="btn btn-call" href={`tel:+91${o.phone}`}
                          aria-label={`Call ${o.name}`}>
                          <Icon d={NAV_ICONS.phone} size={18} />Call
                        </a>
                      )}
                      {!partial && ACTIONS[status].map(([next, label]) => (
                        <button key={next} disabled={busy === o.id}
                          className={`btn ${next === "rejected" ? "btn-ghost" : "btn-primary"}`}
                          onClick={() => move(o.id, next)}>
                          {label || (o.pay === "upi" ? "UPI received" : "Cash received")}
                        </button>
                      ))}
                    </div>
                  </article>
                  );
                })}
                {!list.length && <p className="col-empty">Nothing here</p>}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
