import {useCallback, useEffect, useState} from "react";
import {money} from "../api";
import {cartKey} from "../cart";
import {tel} from "../site";
import {adminApi, itemsText} from "./firebase";
import PageHead from "./ui";
import {Icon, NAV_ICONS, P} from "../components/icons";
import {Spinner} from "../components/Skeleton";

const POLL_MS = 10000;
// While any order needs approval, a two-note chime repeats this often.
const RING_MS = 4000;
// It rings this many times when a paid order reaches the tawa.
const PAID_RINGS = 3;
// Minutes on the tawa before a ticket turns yellow, then red.
const SLOW_MIN = 10;
const LATE_MIN = 15;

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
// Orders already known to be on the tawa, kept while staff use other admin
// pages. Null until the board first loads, so old orders don't ring.
let onTawa = null;
const newOnTawa = (orders) => {
  const ids = orders.filter((o) => o.status === "preparing" && !o.counter).map((o) => o.id);
  const fresh = !!onTawa && ids.some((id) => !onTawa.has(id));
  onTawa = new Set([...(onTawa || []), ...ids]);
  return fresh;
};
const minutesAgo = (t) => Math.max(0, Math.round((Date.now() - t) / 60000));
const minutesTo = (t) => Math.max(0, Math.ceil((t - Date.now()) / 60000));
const jainQty = (o) => o.items.reduce((n, i) => n + (i.jain ? i.qty : 0), 0);
// The first tap anywhere on the page lets the browser play sound.
const unlock = () => sound().resume();

// Every dish still to cook across the tawa, most first, so the cook can
// make the same dosas together.
const cookNow = (orders) => {
  const all = new Map();
  for (const o of orders) {
    for (const l of o.items.filter((x) => !x.ready)) {
      const key = cartKey(l.id, l.jain);
      const c = all.get(key) || {key, name: l.name, jain: !!l.jain, qty: 0};
      c.qty += l.qty;
      all.set(key, c);
    }
  }
  return [...all.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
};

const CallLink = ({o}) => o.phone ? (
  <a className="icon-btn" href={tel(o.phone)} aria-label={`Call ${o.name}`} title={`Call ${o.name}`}>
    <Icon d={NAV_ICONS.phone} size={20} />
  </a>
) : null;

const Tags = ({o}) => (
  <div className="ticket-tags">
    {jainQty(o) > 0 && <span className="tag tag-jain">JAIN ×{jainQty(o)}</span>}
    {o.counter && <span className="tag tag-soft">Counter</span>}
    <span className="tag">{o.mode === "take" ? "Takeaway" : o.table ? `Table ${o.table}` : "Dine-in"}</span>
    {o.refundDue ? <span className="tag tag-red">Refund {money(o.total)}</span>
      : o.paidOnline ? <span className="tag tag-green">✓ Paid</span>
      : <span className="tag tag-soft">{o.pay === "upi" ? "UPI" : "Cash"}</span>}
  </div>
);

// A full ticket: who, what and notes, then its buttons as children. dishEnd
// draws what follows a dish, such as its Ready button.
const Ticket = ({o, age, tone, dishEnd, children}) => (
  <article className="ticket">
    <div className="ticket-row">
      <b className="tok">#{o.token}</b>
      <span className={`age ${tone}`}>{age} min</span>
    </div>
    <Tags o={o} />
    <p className="ticket-who">{o.name}{o.phone && ` · ${o.phone}`}</p>
    <ul className={`ticket-items ${dishEnd ? "lo-items" : ""}`}>
      {o.items.map((i, n) => (
        <li key={cartKey(i.id, i.jain)} className={i.jain ? "jain-line" : undefined}>
          <span className="grow"><b>{i.qty}×</b> {i.name}</span>
          {i.jain && <span className="jain-mark">JAIN</span>}
          {dishEnd?.(i, n)}
        </li>
      ))}
    </ul>
    {o.notes && <p className="note small">{o.notes}</p>}
    {children}
  </article>
);

export default function LiveOrders() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [arrivals, setArrivals] = useState(0); // times a paid order came in
  const [muted, setMuted] = useState(() => sound().state !== "running");

  const load = useCallback(() => adminApi("/orders").then((d) => {
    setData(d);
    if (newOnTawa(d.orders)) setArrivals((n) => n + 1);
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
  useEffect(() => {
    if (!arrivals) return undefined;
    chime();
    let left = PAID_RINGS - 1;
    const timer = setInterval(() => left-- > 0 ? chime() : clearInterval(timer), RING_MS);
    return () => clearInterval(timer);
  }, [arrivals]);
  // A phone call or another app can put sound on hold: offer the button again.
  useEffect(() => {
    const ctx = sound();
    const follow = () => setMuted(ctx.state !== "running");
    ctx.addEventListener("statechange", follow);
    return () => ctx.removeEventListener("statechange", follow);
  }, []);
  useEffect(() => {
    if (!muted) return undefined;
    window.addEventListener("pointerdown", unlock);
    return () => window.removeEventListener("pointerdown", unlock);
  }, [muted]);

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
    // Moved by this phone: no need to ring for it.
    if (status === "preparing") onTawa?.add(id);
    run(id, () => adminApi(`/orders/${id}/status`, "POST", {status}));
  };
  const dishReady = (id, n) =>
    run(id, () => adminApi(`/orders/${id}/items/${n}`, "POST", {status: "ready"}));
  const toggleOpen = () => run("open",
    () => adminApi("/settings", "POST", {acceptingOrders: !data.open}));
  const toggleAuto = () => run("auto",
    () => adminApi("/settings", "POST", {autoAccept: !data.autoAccept}));

  const of = (status) => data?.orders.filter((o) => o.status === status) || [];
  const fresh = of("pending");
  const paying = of("accepted");
  const cooking = of("preparing");
  const counter = of("ready").sort((a, b) => (a.readyAt || 0) - (b.readyAt || 0));
  const dishes = cookNow(cooking);
  const jump = (id) => document.getElementById(id)?.scrollIntoView({behavior: "smooth"});
  const JUMPS = [["lo-new", "New", fresh, "pending"], ["lo-pay", "Payment", paying, "accepted"],
    ["lo-tawa", "Tawa", cooking, "preparing"], ["lo-counter", "Counter", counter, "ready"]];

  return (
    <>
      <PageHead title="Live orders" sub={data?.autoAccept ? "Updates every 10 seconds. Rings when a paid order comes in."
        : "Updates every 10 seconds. Rings until new orders are accepted."}>
        {data && (
          <button className={`open-toggle ${data.open ? "is-open" : ""}`} role="switch"
            aria-checked={data.open} disabled={busy === "open"} onClick={toggleOpen}>
            <span className="dot" />{data.open ? "Taking orders" : "Paused"}
          </button>
        )}
      </PageHead>
      {muted && (
        <button className="sound-off" onClick={unlock}>
          🔔 Tap here to turn on the order sound
        </button>
      )}
      {error && <p className="error">{error}</p>}
      {!data ? <Spinner /> : (
        <div className="lo">
          <nav className="lo-jump" aria-label="Jump to">
            {JUMPS.map(([id, label, list, status]) => (
              <button key={id} type="button" className={`col-${status} ${id === "lo-new" && list.length ? "hot" : ""}`}
                onClick={() => jump(id)}>
                <b>{list.length}</b>{label}
              </button>
            ))}
          </nav>

          <div className="lo-board">
            <section id="lo-new" className="col col-pending lo-sec" aria-label="New orders">
              <h2>{data.autoAccept && !fresh.length ? "New orders" : "Needs approval"}
                <span className="count">{fresh.length}</span></h2>
              <label className="switch-row auto-row">
                <span><b>Accept automatically</b>
                  <small className="muted">{data.autoAccept ? "Customers can pay straight away"
                    : "You accept or reject each order"}</small></span>
                <input type="checkbox" role="switch" className="switch" checked={!!data.autoAccept}
                  disabled={busy === "auto"} onChange={toggleAuto} />
              </label>
              {fresh.map((o) => {
                const age = minutesAgo(o.createdAt);
                return (
                  <Ticket key={o.id} o={o} age={age} tone={age >= 5 ? "late" : "slow"}>
                    {o.packing > 0 && (
                      <div className="ticket-row"><span>Packaging</span><b>{money(o.packing)}</b></div>
                    )}
                    <div className="ticket-row ticket-total"><span>Total</span><b>{money(o.total)}</b></div>
                    <div className="ticket-actions">
                      <button className="btn btn-ghost" disabled={busy === o.id}
                        onClick={() => move(o.id, "rejected")}>Reject</button>
                      <button className="btn btn-primary" disabled={busy === o.id}
                        onClick={() => move(o.id, "accepted")}>Accept</button>
                    </div>
                  </Ticket>
                );
              })}
              {!fresh.length && !data.autoAccept && <p className="col-empty">No new orders</p>}
            </section>

            <section id="lo-pay" className="col col-accepted lo-sec" aria-label="Waiting for payment">
              <h2>Waiting for payment <span className="count">{paying.length}</span></h2>
              {paying.map((o) => (
                <article key={o.id} className="ticket lo-pay">
                  <div className="ticket-row">
                    <b className="tok">#{o.token}</b>
                    <span className="age late">{minutesTo(o.payBy)} min left</span>
                  </div>
                  <p className="ticket-who">{o.name} · {itemsText(o.items)}</p>
                  <div className="ticket-row ticket-total"><span>To collect</span><b>{money(o.total)}</b></div>
                  <div className="ticket-actions">
                    <button className="btn btn-ghost" disabled={busy === o.id}
                      onClick={() => move(o.id, "rejected")}>Reject</button>
                    <button className="btn btn-primary" disabled={busy === o.id}
                      onClick={() => move(o.id, "preparing")}>
                      {o.pay === "upi" ? "UPI received" : "Cash received"}
                    </button>
                  </div>
                </article>
              ))}
              <p className="col-hint">UPI orders move on by themselves once paid.</p>
            </section>

            <section id="lo-tawa" className="col col-preparing lo-sec" aria-label="On the tawa">
              <h2>On the tawa <span className="count">{cooking.length}</span></h2>
              {dishes.length > 0 && (
                <div className="cook-now">
                  <span className="cook-label">Cook now</span>
                  <div className="cook-chips">
                    {dishes.map((d) => (
                      <span key={d.key} className={`cook-chip ${d.jain ? "is-jain" : ""}`}>
                        <b>{d.qty}</b>{d.name}{d.jain && " · Jain"}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="tawa-grid">
                {cooking.map((o) => {
                  const each = o.serve === "each";
                  const age = minutesAgo(o.preparingAt || o.createdAt);
                  return (
                    <Ticket key={o.id} o={o} age={age}
                      tone={age >= LATE_MIN ? "late" : age >= SLOW_MIN ? "slow" : ""}
                      dishEnd={(i, n) => each && (i.ready ? (
                        <span className="at-counter"><Icon d={P.check} size={14} /> At counter</span>
                      ) : (
                        <button className="btn btn-dish" disabled={busy === o.id}
                          onClick={() => dishReady(o.id, n)}>Ready</button>
                      ))}>
                      <div className="ticket-actions">
                        <CallLink o={o} />
                        <button className={`btn ${each ? "btn-soft" : "btn-primary"}`} disabled={busy === o.id}
                          onClick={() => move(o.id, "ready")}>{each ? "All ready" : "Ready"}</button>
                      </div>
                    </Ticket>
                  );
                })}
              </div>
              {!cooking.length && <p className="col-empty">Nothing cooking</p>}

              <div id="lo-counter" className="counter-box col-ready lo-sec">
                <h3>At the counter <span className="count">{counter.length}</span>
                  <small>Clears itself after 15 min</small></h3>
                {counter.map((o) => (
                  <div key={o.id} className="counter-row">
                    <b className="tok">#{o.token}</b>
                    <span className="grow">
                      {o.name} · {itemsText(o.items)}
                      {o.refundDue && <> <span className="tag tag-red">Refund {money(o.total)}</span></>}
                      <small>Ready {minutesAgo(o.readyAt || o.createdAt)} min ago
                        {o.clearBy && ` · clears in ${minutesTo(o.clearBy)} min`}</small>
                    </span>
                    <CallLink o={o} />
                    <button className="icon-btn is-done" disabled={busy === o.id}
                      aria-label={`Collected: clear #${o.token} now`} title="Collected: clear it now"
                      onClick={() => move(o.id, "served")}>
                      <Icon d={P.check} size={20} />
                    </button>
                  </div>
                ))}
                {!counter.length && <p className="col-empty">Nothing waiting</p>}
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
