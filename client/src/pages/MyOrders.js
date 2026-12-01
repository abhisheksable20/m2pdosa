import {useState} from "react";
import {Link} from "react-router-dom";
import {api, hasAccount, money, useLoad} from "../api";
import KeyCard from "../components/KeyCard";
import {Arrow, Plate} from "../components/icons";

const STATUS = {
  pending: ["Waiting", "s-live"], accepted: ["Pay at counter", "s-live"],
  preparing: ["On the tawa", "s-live"], ready: ["Ready", "s-live"],
  served: ["Served", "s-ok"], rejected: ["Not accepted", "s-no"],
};
const PAID = ["preparing", "ready", "served"];

const day = (t) => new Date(t).toLocaleDateString("en-IN", {day: "numeric"});
const month = (t) => new Date(t).toLocaleDateString("en-IN", {month: "short"});
const time = (t) => new Date(t).toLocaleTimeString("en-IN", {hour: "numeric", minute: "2-digit"});
const itemsText = (items) =>
  items.map((i) => `${i.qty > 1 ? `${i.qty} × ` : ""}${i.name}`).join(", ");

// The dish this customer has paid for most often.
const favourite = (orders) => {
  const n = {};
  for (const o of orders) for (const i of o.items) n[i.name] = (n[i.name] || 0) + i.qty;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
};

function OrderRow({o}) {
  const [label, tone] = STATUS[o.status];
  const toRate = o.status === "served" && o.items.some((i) => !o.rated?.[i.id]);
  return (
    <Link to={`/order/${o.id}`} className={`history-row ${o.active ? "is-live" : ""}`}>
      <span className="date-badge"><b>{day(o.createdAt)}</b>{month(o.createdAt)}</span>
      <span className="history-main">
        <span className="history-items">{itemsText(o.items)}</span>
        <span className="history-meta">
          <span className={`pill-status ${tone}`}>{label}</span>
          <span>Token #{o.token} · {time(o.createdAt)}</span>
          {o.hungry && <span>⚡ Priority</span>}
          {toRate && <span className="rate-hint">★ Rate it</span>}
        </span>
      </span>
      <b className="history-total">{money(o.total)}</b>
      <Arrow />
    </Link>
  );
}

export default function MyOrders() {
  const [reload, setReload] = useState(0);
  const {data, error} = useLoad(
    () => hasAccount() ? api("/me") : Promise.resolve(null), [reload]);
  const [newKey, setNewKey] = useState("");
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState("");

  const makeKey = () => api("/recovery/create", {})
    .then((r) => setNewKey(r.recoveryKey), (err) => setMsg(err.message));
  const confirm = async (e) => {
    e.preventDefault();
    try {
      await api("/recovery/confirm", {recoveryKey: typed});
      setNewKey("");
      setReload(reload + 1);
    } catch (err) {
      setMsg(err.message);
    }
  };

  if (error || data === null) {
    return (
      <main className="wrap narrow stack center">
        <Plate size={160} />
        <h1>{error?.status === 401 ? "You were signed out here" : "No orders yet"}</h1>
        <p className="muted">{error?.status === 401
          ? "Use your recovery key to bring your orders back to this device."
          : "Your orders will show up here after your first one. No sign-up needed."}</p>
        <Link to="/menu" className="btn btn-primary">Browse the menu</Link>
        <Link to="/recover">Have a recovery key? Get your account back</Link>
      </main>
    );
  }
  if (!data) return <main className="wrap"><p>Loading…</p></main>;

  const {orders, spent, paidCount, recovery} = data;
  const live = orders.filter((o) => o.active);
  const past = orders.filter((o) => !o.active);
  const fav = favourite(orders.filter((o) => PAID.includes(o.status)));

  return (
    <main className="wrap my-orders">
      <h1>My orders</h1>

      <section className="journey-card" aria-label="Your spending">
        <div>
          <span className="eyebrow-light">Total spent</span>
          <b className="journey-big">{money(spent)}</b>
        </div>
        <dl>
          <div><dt>Paid orders</dt><dd>{paidCount}</dd></div>
          <div><dt>Average</dt><dd>{paidCount ? money(Math.round(spent / paidCount)) : "—"}</dd></div>
          {fav && <div className="fav"><dt>Your favourite</dt><dd>{fav}</dd></div>}
        </dl>
      </section>

      {live.length > 0 && (
        <section className="stack-sm" aria-labelledby="live-h">
          <h2 id="live-h" className="row-tight"><span className="live-dot" />Happening now</h2>
          {live.map((o) => <OrderRow key={o.id} o={o} />)}
        </section>
      )}

      {newKey ? (
        <KeyCard recoveryKey={newKey} title="Your new recovery key">
          <form className="row" onSubmit={confirm}>
            <input className="grow" aria-label="Type the key to confirm"
              placeholder="Type it here to confirm you saved it"
              value={typed} onChange={(e) => setTyped(e.target.value)} />
            <button className="btn btn-plum">Confirm</button>
          </form>
          {msg && <p className="error">{msg}</p>}
        </KeyCard>
      ) : (
        <section className={`key-banner ${recovery.confirmed ? "safe" : ""}`} aria-label="Recovery key">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
            {recovery.confirmed ? <path d="m8.5 12 2.5 2.5 4.5-5" /> : <path d="M12 8v5M12 16h.01" />}
          </svg>
          <p className="grow">
            <b>{recovery.confirmed ? "Your orders are safe" : "Don't lose your orders"}</b>
            {recovery.confirmed ? "You've saved a recovery key for this account."
              : "Save a recovery key in case you change phones or clear your browser."}
          </p>
          <button className={`btn ${recovery.confirmed ? "btn-outline" : "btn-plum"}`} onClick={makeKey}>
            {recovery.exists ? "Make a new key" : "Create a key"}
          </button>
          {msg && <p className="error">{msg}</p>}
        </section>
      )}

      <section className="stack-sm" aria-labelledby="past-h">
        <h2 id="past-h">Past orders</h2>
        {past.length ? past.map((o) => <OrderRow key={o.id} o={o} />)
          : <p className="muted">Nothing here yet.</p>}
      </section>

      <p className="muted small center">On a new phone?{" "}
        <Link to="/recover">Get your account back with your key</Link></p>
    </main>
  );
}
